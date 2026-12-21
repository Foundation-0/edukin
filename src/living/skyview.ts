// The sky view and the small HUD dial. Both draw one picture: a glass dome over the valley, seen from the
// north looking south, the way you turn to watch the midday Sun. East is on the left and west on the right,
// so the Sun crosses from left to right, and the Sun's whole path stands clear of the ground behind it.
//
// Simplifications, collected for docs/science.md:
// - The dome is an orthographic picture. A point of the sky at some azimuth and elevation is drawn where that
//   direction meets a half sphere, looked at from the north from 14 degrees above the ground. North is
//   toward the viewer, so the picture is turned half a circle from the map (where north is up).
// - The Moon is a flat symbol on the dome. Its lit edge is turned along the great circle that runs from the
//   Moon to the Sun, which is where the light comes from.
// - The North Star is drawn exactly at the sky's pole. The real star sits very close to it, not on it.
// - The outlook reads the almanac's own weather curve, so it is always right. A real forecast is not.
// - Wind names follow the Beaufort scale in whole knots (1 knot is 0.514 m/s).
// - The temperature is the air in the shade at the height where the player stands.
import './skyview.css'
import { ArrowUp, createElement, Gauge, Thermometer, X, type IconNode } from 'lucide'
import { icon } from '../art/icons'
import { painter, type Ctx } from '../art/pixel'
import type { Game } from '../game'
import {
  airTemperature,
  clockText,
  dateText,
  nextTime,
  rainSince,
  shadowOf,
  skyAt,
  snowing,
  weatherAt,
  type SkyEvent,
} from './almanac'
import type { BookHooks } from './fieldbook'
import { ALPHA } from '../flags'
import { instruments, pending } from './kit'
import { heightAt, PLACES, placeAt } from '../curiosity/geography'
import { seenWonders } from '../curiosity/mapbook'
import { WONDERS } from '../curiosity/wonders'
import type { Place, WonderId } from '../curiosity/types'
import { altitudeAt } from './specimens'
import {
  DAY,
  LATITUDE,
  type Bearing,
  type CloudGenus,
  type Living,
  type Minutes,
  type Season,
  type Sky,
  type SkyState,
} from './types'

const RAD = Math.PI / 180
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const mod = (a: number, n: number) => ((a % n) + n) % n
const smooth = (x: number) => x * x * (3 - 2 * x)

export const esc = (text: string | number) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export const svg = (i: IconNode, size = 22) =>
  createElement(i, { width: size, height: size, 'stroke-width': 2.8, 'aria-hidden': 'true' }).outerHTML
export const closeIcon = svg(X)

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** The nearest of the eight compass points to a bearing in degrees clockwise from north. */
export const compassName = (azimuth: number) => POINTS[Math.round(mod(azimuth, 360) / 45) % 8]
const degrees = (x: number) => `${Math.round(x)}°`

// ---------- the dome's geometry ----------

/** The dome is seen from the north, looking south, from this many degrees above the ground. */
const DOME_TILT = 14
const SIN_T = Math.sin(DOME_TILT * RAD),
  COS_T = Math.cos(DOME_TILT * RAD)
type Vec = [number, number, number]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** A direction in the sky as a unit vector: east, north, up. */
export function direction({ azimuth, elevation }: Bearing): Vec {
  const az = azimuth * RAD,
    el = elevation * RAD
  return [Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el)]
}
/** Where a vector lands in the picture, in dome radii from the middle of the ground: x to the right, y up. */
export const project = ([e, n, u]: Vec): [number, number] => [-e, u * COS_T - n * SIN_T]
/** True for a point of the dome on the half that faces the viewer. */
const facing = ([, n, u]: Vec) => u * SIN_T + n * COS_T > 0

/**
 * Which way the Moon's lit edge faces, as an angle anticlockwise from "right". Sunlight reaches the Moon
 * along the great circle from the Moon to the Sun, so that is the way the bright side points. With `eye`
 * the angle is as you see it from the ground, looking up at the Moon. Without, it is the angle in the dome
 * picture.
 */
function limbAngle(moon: Bearing, sun: Bearing, eye = false): number {
  const m = direction(moon),
    s = direction(sun),
    along = dot(m, s)
  const toSun: Vec = [s[0] - along * m[0], s[1] - along * m[1], s[2] - along * m[2]]
  if (eye) {
    const az = moon.azimuth * RAD,
      el = moon.elevation * RAD
    // Looking at the Moon, azimuth grows to your right and the zenith is up.
    const right: Vec = [Math.cos(az), -Math.sin(az), 0]
    const up: Vec = [-Math.sin(el) * Math.sin(az), -Math.sin(el) * Math.cos(az), Math.cos(el)]
    return Math.atan2(dot(toSun, up), dot(toSun, right))
  }
  const [x, y] = project(toSun)
  return Math.atan2(y, x)
}

/** The Sun's positions from sunrise to sunset on a whole day, straight from the almanac. */
function sunPath(day: number, steps = 48): Bearing[] {
  const noon = skyAt(day * DAY + 720, 0)
  const rise = day * DAY + noon.sunrise * 60,
    set = day * DAY + noon.sunset * 60
  return Array.from({ length: steps + 1 }, (_, i) => skyAt(rise + ((set - rise) * i) / steps, 0).sun)
}

// ---------- colours ----------

type RGB = [number, number, number]
const mix = (a: RGB, b: RGB, k: number): RGB => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
]
const css = ([r, g, b]: RGB) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`
const INK = '#1d2941'

/** Sky and ground colours for the moment: blue by day, warm at the edges of the day, grey under cloud. */
function tones(sky: Sky) {
  const el = sky.sun.elevation,
    w = sky.weather
  const day = smooth(clamp((el + 6) / 12, 0, 1))
  let top = mix([14, 20, 48], [70, 146, 220], day),
    low = mix([36, 46, 92], [166, 214, 244], day)
  const glow = (1 - w.cover) * clamp(1 - Math.abs(el) / 9, 0, 1)
  low = mix(low, [248, 170, 96], glow * 0.75)
  top = mix(top, [112, 108, 168], glow * 0.3)
  const greyDay: RGB =
    w.state === 'storm' ? [92, 100, 116] : w.state === 'rain' ? [128, 138, 150] : [162, 172, 182]
  const grey = mix([30, 34, 50], greyDay, day)
  top = mix(top, grey, w.cover * 0.92)
  low = mix(low, mix(grey, [255, 255, 255], 0.2), w.cover * 0.92)
  if (w.fog) {
    top = mix(top, [196, 202, 204], 0.7)
    low = mix(low, [214, 218, 216], 0.8)
  }
  const ground = mix([26, 54, 56], [104, 168, 86], clamp((sky.light - 0.18) / 0.82, 0, 1))
  return { top, low, ground, night: day < 0.35 }
}

// ---------- painting ----------

/** A Moon symbol: the lit part faces `angle` and covers the fraction `lit` of the disc. */
function paintMoon(ctx: Ctx, cx: number, cy: number, r: number, lit: number, angle: number, dark: string) {
  const edge = 1 - 2 * lit,
    cos = Math.cos(angle),
    sin = Math.sin(angle)
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > (r + 0.4) ** 2) continue
      // Canvas y runs down, so the angle's "up" is minus dy.
      const toward = dx * cos - dy * sin,
        across = dx * sin + dy * cos
      const bright =
        lit > 0.985 || (lit > 0.015 && toward > edge * Math.sqrt(Math.max(0, r * r - across * across)))
      // Three grey patches stand for the dark plains on the big picture.
      const fleck =
        r > 8 &&
        [
          [-0.3, -0.25, 0.24],
          [0.28, 0.1, 0.2],
          [-0.12, 0.42, 0.16],
        ].some(([px, py, pr]) => (dx - px * r) ** 2 + (dy - py * r) ** 2 < (pr * r) ** 2)
      ctx.fillStyle = bright ? (fleck ? '#e6d9a4' : '#fff5cc') : dark
      ctx.fillRect(cx + dx, cy + dy, 1, 1)
    }
}

function disc(ctx: Ctx, cx: number, cy: number, r: number, colour: string) {
  ctx.fillStyle = colour
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt((r + 0.4) ** 2 - dy * dy))
    ctx.fillRect(cx - half, cy + dy, 2 * half + 1, 1)
  }
}

/** The North Star shows once the sky is dark and mostly clear. */
const starShows = (sky: Sky) => sky.sun.elevation < -6 && sky.weather.cover < 0.5 && !sky.weather.fog

/** Two labels closer than this many canvas pixels would run into each other on a phone. */
const LABEL_GAP = 16

interface DomeMark {
  /** Position in canvas pixels. */
  x: number
  y: number
  text: string
  kind: 'compass' | 'hour' | 'ring' | 'star'
}

/**
 * Paints the dome with its centre of ground at (cx, cy) and radius R. The full version adds the grid, the
 * solstice paths, the hour marks, the stick and its shadow, and returns where the labels go.
 */
function paintDome(ctx: Ctx, sky: Sky, cx: number, cy: number, R: number, full: boolean): DomeMark[] {
  const { box, line } = painter(ctx)
  const tone = tones(sky),
    ground = css(tone.ground),
    b = R * SIN_T
  const at = (v: Vec): [number, number] => {
    const [x, y] = project(v)
    return [Math.round(cx + x * R), Math.round(cy - y * R)]
  }
  const spot = (v: Vec, colour: string, alpha = 1, size = 1) => {
    const [x, y] = at(v)
    ctx.globalAlpha = alpha
    box(x - (size >> 1), y - (size >> 1), size, size, colour)
    ctx.globalAlpha = 1
  }
  const marks: DomeMark[] = []
  const rings: DomeMark[] = []

  // Sky: the half sphere's outline is a half circle. Bands keep the pixel look.
  const bands = full ? 10 : 4
  for (let y = -R; y <= 0; y++) {
    const half = Math.round(Math.sqrt(R * R - y * y))
    const step = Math.min(bands - 1, Math.floor(((y + R) / R) * bands))
    box(cx - half, cy + y, 2 * half + 1, 1, css(mix(tone.top, tone.low, step / (bands - 1))))
  }
  // Ground: the horizon circle becomes an ellipse.
  for (let y = -Math.floor(b); y <= Math.floor(b); y++) {
    const half = Math.round(R * Math.sqrt(1 - (y / b) ** 2))
    box(cx - half, cy + y, 2 * half + 1, 1, ground)
  }
  const groundLine = css(mix(tone.ground, [16, 34, 40], 0.3))
  const rim = css(mix(tone.ground, [16, 34, 40], 0.62))
  if (full) {
    line(...at([0, 1, 0]), ...at([0, -1, 0]), groundLine)
    line(...at([-1, 0, 0]), ...at([1, 0, 0]), groundLine)
  }
  for (let az = 0; az < 360; az += 2) {
    const v = direction({ azimuth: az, elevation: 0 })
    spot(v, facing(v) ? INK : rim, 1, facing(v) && full ? 2 : 1)
  }
  for (let a = 0; a <= 180; a += full ? 1 : 3)
    box(Math.round(cx + R * Math.cos(a * RAD)), Math.round(cy - R * Math.sin(a * RAD)), 1, 1, INK)
  if (full) {
    for (let az = 0; az < 360; az += 45) {
      const [e, n] = direction({ azimuth: az, elevation: 0 })
      line(...at([e * 0.9, n * 0.9, 0]), ...at([e, n, 0]), rim)
    }
    // Rings of equal height above the horizon, 30 and 60 degrees.
    for (const elevation of [30, 60]) {
      for (let az = 0; az < 360; az += 5) {
        const v = direction({ azimuth: az, elevation })
        spot(v, '#ffffff', 0.4)
      }
      // Each ring touches the dome's outline at its east end. Its label sits just outside the glass there.
      const [x, y] = at(direction({ azimuth: 90, elevation }))
      box(x - 4, y, 3, 1, INK)
      rings.push({ x: x - 13, y, text: `${elevation}°`, kind: 'ring' })
    }
    const year = sky.day - sky.dayOfYear
    for (const day of [171, 354]) for (const p of sunPath(year + day, 60)) spot(direction(p), '#fff2b0', 0.8)
  }

  // Today's path of the Sun, sunrise to sunset.
  const path = sunPath(sky.day, full ? 72 : 24).map((p) => direction(p))
  const gold = tone.night ? '#c9a94e' : '#ffc61f'
  for (let i = 1; i < path.length; i++) {
    if (full) {
      const [x0, y0] = at(path[i - 1]),
        [x1, y1] = at(path[i])
      line(x0, y0 + 1, x1, y1 + 1, tone.night ? '#6a5a2c' : '#c8791c')
      line(x0, y0, x1, y1, gold)
    } else spot(path[i], gold)
  }
  if (full) {
    for (let h = Math.ceil(sky.sunrise); h <= Math.floor(sky.sunset); h++) {
      const v = direction(skyAt(sky.day * DAY + h * 60, 0).sun)
      if (v[2] < 0.02) continue
      spot(v, '#8a4a12', 1, 3)
      spot(v, '#fff2b0')
      const [x, y] = at(v)
      if (h % 3 === 0) marks.push({ x, y: y - 8, text: String(h), kind: 'hour' })
    }
    // A one metre stick in the middle. Its shadow is to scale with the stick and points away from the Sun.
    const stick = 0.17,
      shadow = shadowOf(1, sky)
    if (shadow) {
      const reach = Math.min(stick * shadow.length, 0.95),
        bearing = shadow.bearing * RAD
      const [x, y] = at([Math.sin(bearing) * reach, Math.cos(bearing) * reach, 0])
      // Softer under fair cloud, as on the map.
      const depth = sky.weather.cover > 0.25 ? 0.3 : 0.5
      line(cx - 1, cy - 1, x - 1, y - 1, css(mix(tone.ground, [14, 34, 52], depth)), 3)
    }
    const tall = Math.round(stick * R * COS_T)
    box(cx - 1, cy - tall, 3, tall + 1, '#5a3520')
    box(cx, cy - tall + 1, 1, tall - 1, '#d79a55')
  }

  // The altitude lines: along the ground to the body's compass direction, then straight up the dome to it.
  const sight = (body: Bearing, colour: string) => {
    const [e, n] = direction({ azimuth: body.azimuth, elevation: 0 })
    for (let k = 0.08; k < 1; k += 0.07) spot([e * k, n * k, 0], colour, 0.9)
    for (let el = 3; el < body.elevation - 3; el += 3)
      spot(direction({ azimuth: body.azimuth, elevation: el }), colour, 0.9)
  }
  const moon = sky.moon,
    sun = sky.sun
  if (moon.elevation > 0) {
    if (full) sight(moon, '#e6ecff')
    const [x, y] = at(direction(moon)),
      r = full ? 6 : 2
    disc(ctx, x, y, r + 1, tone.night ? '#0c1230' : '#3d5d86')
    paintMoon(ctx, x, y, r, moon.lit, limbAngle(moon, sun), css(mix(tone.top, [70, 84, 120], 0.55)))
  }
  if (sun.elevation > 0) {
    if (full) sight(sun, '#fff2b0')
    const [x, y] = at(direction(sun)),
      r = full ? 6 : 2
    if (full)
      for (let a = 0; a < 360; a += 45) {
        const c = Math.cos(a * RAD),
          s = Math.sin(a * RAD)
        line(x + c * (r + 3), y + s * (r + 3), x + c * (r + 5), y + s * (r + 5), '#ffb52e')
      }
    disc(ctx, x, y, r + 1, '#d9761a')
    disc(ctx, x, y, r, '#ffd84a')
    if (full) disc(ctx, x - 2, y - 2, 2, '#fff3b0')
  }
  // An hour of the Sun's path matters more than a ring's height: where the two labels would touch, the hour stays.
  marks.push(...rings.filter((a) => !marks.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < LABEL_GAP)))
  // The North Star marks the pole of the sky: as many degrees up as the valley's latitude.
  if (full && starShows(sky)) {
    const [x, y] = at(direction({ azimuth: 0, elevation: LATITUDE }))
    box(x - 2, y, 5, 1, '#cfd8ff')
    box(x, y - 2, 1, 5, '#cfd8ff')
    box(x, y, 1, 1, '#ffffff')
    marks.push({ x, y: y - 9, text: 'North Star', kind: 'star' })
  }
  if (full) {
    const edge = (az: number, k: number) => at([Math.sin(az * RAD) * k, Math.cos(az * RAD) * k, 0])
    const [nx, ny] = edge(0, 1),
      [ex, ey] = edge(90, 1),
      [sx, sy] = edge(180, 1),
      [wx, wy] = edge(270, 1)
    marks.push(
      { x: nx, y: ny + 9, text: 'N', kind: 'compass' },
      { x: ex - 10, y: ey, text: 'E', kind: 'compass' },
      { x: sx, y: sy - 9, text: 'S', kind: 'compass' },
      { x: wx + 10, y: wy, text: 'W', kind: 'compass' },
    )
  }
  return marks
}

// A five by seven pixel face for the dial's clock, so it needs no font to be loaded.
const DIGITS = [
  '01110100011001110101110011000101110',
  '00100011000010000100001000010001110',
  '01110100010000100010001000100011111',
  '11110000010000101110000010000111110',
  '00010001100101010010111110001000010',
  '11111100001111000001000011000101110',
  '00110010001000011110100011000101110',
  '11111000010001000100010000100001000',
  '01110100011000101110100011000101110',
  '01110100011000101111000010001001100',
]
function clockFace(ctx: Ctx, text: string, x: number, y: number, colour: string) {
  for (const ch of text) {
    if (ch === ':') {
      ctx.fillStyle = colour
      ctx.fillRect(x, y + 2, 1, 1)
      ctx.fillRect(x, y + 4, 1, 1)
      x += 3
      continue
    }
    const rows = DIGITS[Number(ch)]
    ctx.fillStyle = colour
    for (let i = 0; i < 35; i++) if (rows[i] === '1') ctx.fillRect(x + (i % 5), y + Math.floor(i / 5), 1, 1)
    x += 6
  }
}

interface GlyphLook {
  state: SkyState
  cloud: CloudGenus
  fog: boolean
  day: boolean
}
/** A small weather picture, 16 by 14 pixels: what is in the sky, by the sky's state. */
function paintGlyph(ctx: Ctx, x: number, y: number, look: GlyphLook) {
  const { box, line } = painter(ctx)
  const cloud = (cx: number, cy: number, body: string, shade: string) => {
    box(cx + 4, cy, 5, 1, body)
    box(cx + 2, cy + 1, 9, 1, body)
    box(cx + 1, cy + 2, 12, 1, body)
    box(cx, cy + 3, 14, 3, body)
    box(cx + 1, cy + 6, 12, 1, shade)
  }
  const light = (cx: number, cy: number) => {
    if (look.day) {
      for (const [dx, dy] of [
        [0, -5],
        [0, 5],
        [-5, 0],
        [5, 0],
        [-4, -4],
        [4, -4],
        [-4, 4],
        [4, 4],
      ])
        box(cx + dx, cy + dy, 1, 1, '#ffb52e')
      disc(ctx, cx, cy, 3, '#d9761a')
      disc(ctx, cx, cy, 2, '#ffd84a')
    } else {
      // A star stands for a clear night. The Moon has its own true picture on the dome.
      box(cx - 2, cy, 5, 1, '#cfd8ff')
      box(cx, cy - 2, 1, 5, '#cfd8ff')
      box(cx, cy, 1, 1, '#ffffff')
    }
  }
  if (look.fog) {
    for (const [dx, dy] of [
      [1, 3],
      [3, 6],
      [1, 9],
    ])
      box(x + dx, y + dy, 12, 1, '#dfe6e4')
    return
  }
  if (look.state === 'clear') {
    light(x + 8, y + 6)
    if (look.cloud === 'cirrus') {
      line(x + 1, y + 3, x + 6, y + 1, '#f4f7fb')
      line(x + 9, y + 12, x + 15, y + 10, '#f4f7fb')
    }
  } else if (look.state === 'fair') {
    light(x + 5, y + 5)
    cloud(x + 2, y + 6, '#f4f7fb', '#c4cfdd')
  } else if (look.state === 'overcast') {
    cloud(x + 2, y + 1, '#9aa4b4', '#7c8698')
    cloud(x, y + 5, '#c6ced9', '#9aa4b4')
  } else {
    const storm = look.state === 'storm'
    cloud(x + 1, y, storm ? '#667086' : '#9aa4b4', storm ? '#4a5266' : '#7c8698')
    for (const dx of storm ? [3, 12] : [3, 7, 11]) line(x + dx, y + 9, x + dx - 1, y + 12, '#7cc4ff')
    if (storm) {
      line(x + 9, y + 6, x + 6, y + 9, '#ffe14a')
      line(x + 6, y + 9, x + 9, y + 9, '#ffe14a')
      line(x + 9, y + 9, x + 6, y + 13, '#ffe14a')
    }
  }
}

const glyphs = new Map<string, string>()
function glyphUrl(look: GlyphLook): string {
  const key = `${look.state}|${look.cloud}|${look.fog}|${look.day}`
  let url = glyphs.get(key)
  if (!url) {
    const canvas = document.createElement('canvas')
    canvas.width = 16
    canvas.height = 14
    paintGlyph(canvas.getContext('2d')!, 0, 0, look)
    url = canvas.toDataURL()
    glyphs.set(key, url)
  }
  return url
}
const lookOf = (sky: Sky): GlyphLook => ({
  state: sky.weather.state,
  cloud: sky.weather.cloud,
  fog: sky.weather.fog,
  day: sky.daylight,
})

// ---------- words ----------

/** The state's name; falling rain is called snow when it is cold enough. */
const stateWord = (state: SkyState, snow: boolean) =>
  snow && (state === 'rain' || state === 'storm') ? 'Snow' : STATE[state]
const STATE: Record<SkyState, string> = {
  clear: 'Clear sky',
  fair: 'Fair',
  overcast: 'Overcast',
  rain: 'Rain',
  storm: 'Thunderstorm',
}
// Looks and weather as the NOAA JetStream cloud chart describes each kind.
const CLOUD: Record<CloudGenus, [string, string]> = {
  none: ['No cloud', 'Nothing hides the sky.'],
  cirrus: ['Cirrus', 'Thin white wisps of ice crystals, very high up.'],
  cumulus: ['Cumulus', 'Separate heaped clouds with sharp edges.'],
  stratus: ['Stratus', 'A low grey layer with a flat base.'],
  nimbostratus: ['Nimbostratus', 'A dark grey layer, thick enough to hide the Sun, that brings steady rain.'],
  cumulonimbus: ['Cumulonimbus', 'The thunderstorm cloud, towering up like a mountain.'],
}
// Beaufort scale: the highest whole knots for each name, and what you see on land (US National Weather
// Service).
const BEAUFORT: [number, string, string][] = [
  [0, 'Calm', 'smoke rises straight up'],
  [3, 'Light air', 'smoke drifts with the wind'],
  [6, 'Light breeze', 'leaves rustle and you feel it on your face'],
  [10, 'Gentle breeze', 'leaves and small twigs keep moving'],
  [16, 'Moderate breeze', 'small branches move'],
  [21, 'Fresh breeze', 'small leafy trees begin to sway'],
  [27, 'Strong breeze', 'large branches move'],
  [33, 'Near gale', 'whole trees move'],
]
const KNOT = 0.514444
function windName(speed: number): { name: string; sign: string } {
  const knots = Math.round(speed / KNOT)
  const [, name, sign] = BEAUFORT.find(([most]) => knots <= most) ?? BEAUFORT[BEAUFORT.length - 1]
  return { name, sign }
}

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']
const capital = (text: string) => text[0].toUpperCase() + text.slice(1)
const day0 = (t: Minutes) => Math.floor(t / DAY)
const shortDate = (t: Minutes) => dateText(t).split(',')[0]
const hourText = (day: number, hour: number) => clockText(day * DAY + Math.round(hour * 60))

/** "today at 18:00", "tomorrow at 06:02", or a date with the days to wait. */
function whenText(now: Minutes, t: Minutes): string {
  const days = day0(t) - day0(now)
  if (days === 0) return `today at ${clockText(t)}`
  if (days === 1) return `tomorrow at ${clockText(t)}`
  return `${shortDate(t)} at ${clockText(t)}, in ${days} days`
}

/** One sentence for people who cannot see the picture. */
export function spokenSky(sky: Sky): string {
  const body = (name: string, b: Bearing) =>
    b.elevation > 0
      ? `The ${name} is ${degrees(b.elevation)} up in the ${compassName(b.azimuth)}.`
      : `The ${name} is below the horizon.`
  return `${clockText(sky.t)}. ${body('Sun', sky.sun)} ${body('Moon', sky.moon)} ${STATE[sky.weather.state]}${sky.weather.fog ? ', with fog' : ''}.`
}

// ---------- the HUD dial ----------

const DIAL_W = 78,
  DIAL_H = 38

/**
 * The small HUD dial: the dome with the Sun or Moon on it, the clock time and a weather picture. It sets the
 * canvas to 78 by 38 pixels; show it at a whole multiple of that with `image-rendering: pixelated`.
 */
export function paintDial(canvas: HTMLCanvasElement, sky: Sky): void {
  if (canvas.width !== DIAL_W) canvas.width = DIAL_W
  if (canvas.height !== DIAL_H) canvas.height = DIAL_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, DIAL_W, DIAL_H)
  paintDome(ctx, sky, 22, 29, 21, false)
  const time = clockText(sky.t)
  clockFace(ctx, time, 48, 4, '#101a30')
  clockFace(ctx, time, 48, 3, '#fff7dc')
  paintGlyph(ctx, 53, 16, lookOf(sky))
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', spokenSky(sky))
}

// ---------- the outlook ----------

interface Outlook {
  day: number
  look: GlyphLook
  word: string
  rain: number
  /** True when most of the day's precipitation falls at the meadow as snow. */
  snow: boolean
  high: number
  low: number
  sunHours: number
}
/** What one whole day holds, read from the almanac: sky by daylight, rain and temperature over 24 hours. */
function outlookFor(day: number, seed: number): Outlook {
  const noon = skyAt(day * DAY + 720, seed)
  const tally: Record<SkyState, number> = { clear: 0, fair: 0, overcast: 0, rain: 0, storm: 0 }
  let sunny = 0,
    n = 0
  for (let m = Math.ceil(noon.sunrise * 60); m <= noon.sunset * 60; m += 20) {
    const sky = skyAt(day * DAY + m, seed)
    tally[sky.weather.state]++
    if (sky.sunny) sunny++
    n++
  }
  let high = -Infinity,
    low = Infinity,
    wetHours = 0,
    snowHours = 0
  for (let h = 0; h < 24; h++) {
    const c = airTemperature(day * DAY + h * 60, seed, { altitude: 0 })
    high = Math.max(high, c)
    low = Math.min(low, c)
    if (weatherAt(day * DAY + h * 60, seed).rain > 0) {
      wetHours++
      if (snowing(day * DAY + h * 60, seed, 0)) snowHours++
    }
  }
  let fogAtDawn = false
  for (let m = Math.round((noon.sunrise - 1) * 60); m <= (noon.sunrise + 1.5) * 60; m += 10)
    if (weatherAt(day * DAY + m, seed).fog) fogAtDawn = true
  const snow = snowHours * 2 > wetHours
  const rainTotal = rainSince((day + 1) * DAY, seed, 24)
  const wet = tally.rain + tally.storm
  const dry = (['clear', 'fair', 'overcast'] as const).reduce((a, b) => (tally[b] > tally[a] ? b : a))
  const state: SkyState = tally.storm ? 'storm' : wet ? 'rain' : dry
  const sort = snow ? 'snow' : 'rain'
  const base = tally.storm
    ? 'Thunderstorms'
    : wet * 2 >= n
      ? snow
        ? 'Snowy'
        : 'Rainy'
      : wet
        ? `Some ${sort}`
        : dry === 'overcast'
          ? 'Cloudy'
          : capital(dry)
  // Rain that falls only while the Sun is down still shows in the totals, so say so.
  const word = `${base}${!wet && rainTotal >= 0.05 ? `, ${sort} at night` : ''}${fogAtDawn ? ', fog at dawn' : ''}`
  const cloud: CloudGenus =
    state === 'storm'
      ? 'cumulonimbus'
      : state === 'rain'
        ? 'nimbostratus'
        : state === 'overcast'
          ? 'stratus'
          : state === 'fair'
            ? 'cumulus'
            : 'none'
  return {
    day,
    look: { state, cloud, fog: false, day: true },
    word,
    rain: rainTotal,
    snow,
    high,
    low,
    sunHours: Math.round((sunny * 20) / 30) / 2,
  }
}

// ---------- the panel ----------

const W = 240,
  H = 162,
  CX = 120,
  CY = 120,
  R = 100

const fact = (picture: string, title: string, lines: string[]) =>
  `<section class="sv-fact"><span class="sv-pic" aria-hidden="true">${picture}</span><div><h2>${title}</h2>${lines
    .filter(Boolean)
    .map((l) => `<p>${l}</p>`)
    .join('')}</div></section>`

function facts(g: Game, living: Living, sky: Sky): string {
  const w = sky.weather,
    sun = sky.sun,
    moon = sky.moon
  const where = (b: Bearing) =>
    b.elevation > 0
      ? `${degrees(b.elevation)} above the horizon, toward the ${compassName(b.azimuth)} (${degrees(b.azimuth)} from north).`
      : 'Below the horizon.'
  const light = Math.round(sky.sunset * 60) - Math.round(sky.sunrise * 60)
  const top = skyAt(sky.day * DAY + 720, living.seed).sun.elevation
  const sunLines = [
    where(sun),
    `Rises at ${hourText(sky.day, sky.sunrise)} and sets at ${hourText(sky.day, sky.sunset)}. Daylight lasts ${Math.floor(light / 60)} h ${light % 60} min.`,
    `Highest today: ${degrees(top)} at 12:00.`,
  ]
  const moonLines = [
    `${moon.name}. ${Math.round(moon.lit * 100)}% of its face is lit.`,
    where(moon),
    moon.elevation > 0 && moon.lit > 0.03 && moon.lit < 0.97 ? 'Its lit side faces the Sun.' : '',
  ]
  const [genus, looks] = CLOUD[w.cloud]
  const altitude = Math.round(altitudeAt('valley', g.position.x, g.position.y))
  const snow = snowing(living.t, living.seed, altitude)
  const cloudLines = [
    w.fog
      ? 'Fog: cloud resting on the ground.'
      : `${stateWord(w.state, snow)}. ${w.cloud === 'none' ? looks : `${genus}: ${looks.toLowerCase()}`}`,
    w.fog ? 'The air has cooled almost to its dew point. Above the fog the sky is clear.' : '',
    w.cover > 0 ? `Cloud covers about ${Math.round(w.cover * 100)}% of the sky.` : '',
    w.rain > 0
      ? snow
        ? `Snow is falling. Melted, it would be ${w.rain.toFixed(1)} mm of water an hour.`
        : `Rain is falling at ${w.rain.toFixed(1)} mm an hour.`
      : '',
    w.thunder ? 'Thunder and lightning.' : '',
  ]
  const wind = windName(w.windSpeed)
  const windLines = [
    `From the ${compassName(w.windFrom)} (${degrees(w.windFrom)} from north) at ${w.windSpeed.toFixed(1)} m/s.`,
    `${wind.name}: ${wind.sign}.`,
  ]
  const change = Math.round((w.pressure - weatherAt(living.t - 180, living.seed).pressure) * 10) / 10
  const trend =
    Math.abs(change) < 0.5
      ? 'steady'
      : `${change > 0 ? 'rising' : 'falling'}${Math.abs(change) >= 1.5 ? ' quickly' : ''}`
  const pressureLines = [
    `${w.pressure.toFixed(1)} hPa and ${trend}.`,
    Math.abs(change) < 0.5
      ? 'About the same as three hours ago.'
      : `${Math.abs(change).toFixed(1)} hPa ${change > 0 ? 'higher' : 'lower'} than three hours ago.`,
    change <= -0.5
      ? 'Falling pressure often brings cloud and rain.'
      : change >= 0.5
        ? 'Rising pressure often brings clearer skies.'
        : '',
  ]
  const air = airTemperature(living.t, living.seed, { altitude })
  const airLines = [
    `${air.toFixed(1)} °C in the shade where you stand.`,
    altitude > 0 ? `You are ${altitude} m above the meadow floor.` : 'You are on the meadow floor.',
  ]
  const arrow = `<i class="sv-arrow" style="transform:rotate(${Math.round(w.windFrom + 180)}deg)">${svg(ArrowUp, 26)}</i>`
  return `<div class="sv-facts">
    ${fact(icon('sun'), 'Sun', sunLines)}
    ${fact('<canvas class="sv-moon" width="27" height="27"></canvas>', 'Moon', moonLines)}
    ${fact(`<img class="pixel" alt="" src="${glyphUrl(lookOf(sky))}">`, 'Cloud', cloudLines)}
    ${fact(arrow, 'Wind', windLines)}
    ${fact(svg(Gauge, 30), 'Pressure', pressureLines)}
    ${fact(svg(Thermometer, 30), 'Temperature', airLines)}
  </div>`
}

function rests(living: Living, sky: Sky, almanac: boolean): { key: string; label: string; until: Minutes }[] {
  const t = living.t,
    next = (event: SkyEvent) => nextTime(t, living.seed, event)
  const list = [{ key: 'hour', label: 'Wait one hour', until: t + 60 }]
  // A plain sleep, for a child who has no almanac yet: in the evening or the dark, wait for the morning.
  if (!almanac)
    return sky.hour >= 15 || sky.hour < sky.sunrise
      ? [...list, { key: 'morning', label: 'Sleep until morning', until: next('sunrise') }]
      : list
  const season = SEASONS[(SEASONS.indexOf(sky.season) + 1) % 4]
  return [
    ...list,
    { key: 'sunrise', label: 'Rest until sunrise', until: next('sunrise') },
    { key: 'noon', label: 'Rest until noon', until: next('noon') },
    { key: 'sunset', label: 'Rest until the Sun is low in the west', until: next('dusk') },
    { key: 'rain', label: 'Rest until the next rain', until: next('rain') },
    { key: 'full-moon', label: 'Rest until the full Moon rises', until: next('full-moonrise') },
    { key: 'season', label: `Rest until ${season} begins`, until: next(season) },
  ]
}

function outlook(living: Living, sky: Sky): string {
  // After sunset today's daylight is spent, so the outlook starts with tomorrow.
  const first = sky.hour >= sky.sunset ? sky.day + 1 : sky.day
  const rows = [0, 1, 2].map((i) => {
    const o = outlookFor(first + i, living.seed)
    const gap = o.day - sky.day
    const name = gap === 0 ? 'Today' : gap === 1 ? 'Tomorrow' : shortDate(o.day * DAY)
    return `<li><img class="pixel" alt="" src="${glyphUrl(o.look)}"><div><b>${name}</b><span>${o.word}</span></div>
      <p>${o.rain >= 0.05 ? `${o.rain.toFixed(1)} mm of ${o.snow ? 'snow, melted' : 'rain'}` : 'No rain'} · High ${Math.round(o.high)} °C, low ${Math.round(o.low)} °C · ${
        o.sunHours ? `About ${o.sunHours} h of direct Sun` : 'No direct Sun'
      }</p></li>`
  })
  return `<section class="sv-outlook"><h2>Three-day outlook</h2><ul>${rows.join('')}</ul>
    <p class="sv-small">Temperatures are for the meadow floor, in the shade.</p></section>`
}

// ---------- chances of the wonders you have seen ----------

export interface WonderChance {
  id: WonderId
  name: string
  now: boolean
  /** The next minute it looks likely, found by reading the almanac forward. */
  next?: Minutes
  line: string
}

const SCAN_STEP = 20
/** Short spells (mist, dew webs, the chorus) live near sunrise and sunset, so the scan looks closer there. */
const FINE_STEP = 5
const NEAR_HORIZON = 12 // degrees of Sun or Moon height either side of the horizon (Moon-gated wonders live while it is up)
const SCAN_DAYS = 3
const chanceCache = new WeakMap<object, { key: string; list: WonderChance[] }>()

/** The scan step at a minute: fine near sunrise and sunset, while the Moon is up or about to rise or set, and just before midnight. */
export function scanStep(t: Minutes, seed: number): number {
  const { sun, moon } = skyAt(t, seed)
  // Calendar windows (frogspawn, bluebells) open at midnight, so the step is fine for the last stretch before it too.
  const toMidnight = DAY - (((t % DAY) + DAY) % DAY)
  return Math.abs(sun.elevation) < NEAR_HORIZON || moon.elevation > -NEAR_HORIZON || toMidnight <= SCAN_STEP ? FINE_STEP : SCAN_STEP
}

/**
 * Where to check a wonder: its own place if it has one, else where the player stands. Standing in Echo Cave
 * counts as being outdoors, just outside it, because place-free wonders (dawn chorus, mist) happen outdoors.
 */
function placeFor(g: Game, where: string): Place {
  const own = where in PLACES
  const outside = !own && placeAt(g.position) === 'echo-cave'
  const spot = own ? PLACES[where as keyof typeof PLACES] : outside ? PLACES.waterfall : g.position
  return { x: spot.x, y: spot.y, altitude: Math.max(0, heightAt(spot.x, spot.y)) }
}

/** The words that say which spot a chance is for. */
function spotWords(g: Game, where: string): string {
  if (where in PLACES) return ` at ${PLACES[where as keyof typeof PLACES].name}`
  return placeAt(g.position) === 'echo-cave' ? ' just outside the cave' : ' here'
}

/**
 * For each wonder the player has already seen (never the others): is it happening now, and when is the
 * next chance in the next three days? The almanac is deterministic, so the scan is honest, but the words
 * say "chance". Unseen wonders are not listed and not scanned.
 */
export function wonderChances(g: Game): WonderChance[] {
  const living = g.living
  if (!living || !g.curiosity) return []
  const ids = seenWonders(g.curiosity)
  if (!ids.length) return []
  const now = living.t
  const key = `${Math.floor(now / SCAN_STEP)}|${ids.join()}|${Math.round(g.position.x)},${Math.round(g.position.y)}|${living.seed}`
  const hit = chanceCache.get(g)
  if (hit && hit.key === key) return hit.list
  const list = ids.map((id): WonderChance => {
    const def = WONDERS[id]
    const at = placeFor(g, def.where)
    if (def.strength(now, living.seed, at) > 0)
      return { id, name: def.name, now: true, line: `${def.name}: happening now` }
    const spot = spotWords(g, def.where)
    const end = now + SCAN_DAYS * DAY
    for (let t = now + FINE_STEP; t <= end; ) {
      if (def.strength(t, living.seed, at) > 0)
        return { id, name: def.name, now: false, next: t, line: `${def.name} chance${spot}: ${whenText(now, t).replace(/^(today|tomorrow)/, (w) => `${w} about`)}`.replace(/ at (\d\d:\d\d)/, ' $1') }
      // The last look is exactly at the end of the range, so a window opening in the final step is not missed.
      t = t < end ? Math.min(end, t + scanStep(t, living.seed)) : end + 1
    }
    return { id, name: def.name, now: false, line: `${def.name}: not in the next ${SCAN_DAYS} days${spot}. Look for it: ${def.when}` }
  })
  chanceCache.set(g, { key, list })
  return list
}

function wonderSection(g: Game): string {
  const list = wonderChances(g)
  if (!list.length) return ''
  return `<section class="sv-wonders"><h2>Rare sky events</h2><ul>${list
    .map((w) => `<li class="${w.now ? 'sv-now-on' : ''}">${esc(w.line)}</li>`)
    .join('')}</ul><p class="sv-small">These are chances, not promises. Go and look.</p></section>`
}

// ---------- the sky in three plain sentences ----------

/** How high something stands, in words a child can check by looking. */
export const heightWords = (elevation: number) =>
  elevation < 10
    ? 'low down, near the ground'
    : elevation < 20
      ? 'a little way up'
      : elevation < 27
        ? 'about a quarter of the way up'
        : elevation < 38
          ? 'about a third of the way up'
          : elevation < 53
            ? 'about halfway up'
            : 'high up'
const moonShape = (lit: number) =>
  lit < 0.03 ? 'a new Moon, too dark to see' : lit < 0.4 ? 'a crescent' : lit < 0.6 ? 'a half Moon' : lit < 0.97 ? 'more than half lit' : 'a full Moon'

/** One plain sentence each for the Sun, the Moon and the weather. The exact numbers are kept further down. */
export function plainSky(sky: Sky, snow = false): { sun: string; moon: string; weather: string } {
  const { sun, moon, weather: w } = sky
  const wind = windName(w.windSpeed)
  const hidden = w.fog || w.cover > 0.8
  return {
    sun:
      sun.elevation > 0
        ? `The Sun is in the ${compassName(sun.azimuth)}, ${heightWords(sun.elevation)}${hidden ? `, behind the ${w.fog ? 'fog' : 'cloud'}` : ''}.`
        : sky.hour < 12
          ? `The Sun is not up yet. It rises at ${hourText(sky.day, sky.sunrise)}.`
          : `The Sun has set. It went down at ${hourText(sky.day, sky.sunset)}.`,
    moon:
      moon.elevation > 0
        ? `The Moon is in the ${compassName(moon.azimuth)}: ${moonShape(moon.lit)}.${moon.lit > 0.03 && moon.lit < 0.97 ? ' Its bright side faces the Sun.' : ''}`
        : 'The Moon is down below the edge of the land.',
    weather: `${w.fog ? 'Fog' : stateWord(w.state, snow)}. ${wind.name} from the ${compassName(w.windFrom)}: ${wind.sign}.`,
  }
}

// ---------- pulling the Sun along its path ----------

/** Minutes between the places the Sun can be pulled to, and how far one arrow key moves it. */
const PULL_STEP = 5,
  KEY_STEP = 15
/** How long the Sun stays where a finger let go, so the shadow can be looked at, and how long it takes to go home. */
const LINGER = 1100,
  HOME = 400

/** The day's Sun as a preview: any minute of today with nothing in the way of the light. It never touches the clock. */
export function clearSkyAt(t: Minutes, seed: number): Sky {
  const sky = skyAt(Math.round(t), seed)
  return { ...sky, sunny: sky.sun.elevation > 0, weather: { ...sky.weather, state: 'clear', cloud: 'none', cover: 0, fog: false, rain: 0, thunder: false } }
}
/** The shadow of a stick at that minute, in words: how long beside the stick itself, and which way it points. */
export function shadowWords(sky: Sky): string {
  const shadow = shadowOf(1, sky)
  if (!shadow) return 'no shadow'
  const size = shadow.length < 0.8 ? 'short shadow' : shadow.length < 1.5 ? 'shadow about as long as the stick' : 'long shadow'
  return `${size}, pointing ${compassName(shadow.bearing)}`
}

/**
 * The Sun as something to take hold of. Pull it (or press Left and Right) along today's path and the stick's shadow
 * answers. Let go and it goes back to now by itself. A preview only: the game's clock is never changed.
 */
function pullSun(frame: HTMLElement, line: HTMLElement, g: Game, now: Sky, still: boolean, repaint: (sky: Sky) => void) {
  const seed = g.living!.seed,
    day = now.day * DAY
  const first = Math.ceil((now.sunrise * 60) / PULL_STEP) * PULL_STEP + PULL_STEP,
    last = Math.floor((now.sunset * 60) / PULL_STEP) * PULL_STEP - PULL_STEP
  const clock = now.t - day,
    home = clamp(clock, first, last)
  const spotOf = (m: number) => {
    const [x, y] = project(direction(skyAt(day + Math.round(m), seed).sun))
    return { x: CX + x * R, y: CY - y * R }
  }
  const stops: { m: number; x: number; y: number }[] = []
  for (let m = first; m <= last; m += PULL_STEP) stops.push({ m, ...spotOf(m) })
  const handle = document.createElement('button')
  handle.type = 'button'
  handle.className = 'sv-sun'
  handle.setAttribute('role', 'slider')
  handle.setAttribute('aria-label', 'Pull the Sun along its path')
  handle.setAttribute('aria-valuemin', String(first))
  handle.setAttribute('aria-valuemax', String(last))
  frame.append(handle)
  let at = home,
    raf = 0,
    wait = 0,
    held = false,
    pulled = false
  const words = () => {
    const sky = clearSkyAt(day + at, seed)
    handle.setAttribute('aria-valuenow', String(Math.round(at)))
    handle.setAttribute('aria-valuetext', `${clockText(day + Math.round(at))}, ${shadowWords(sky)}`)
  }
  const place = () => {
    const p = spotOf(at)
    handle.style.left = `${((p.x + 0.5) / W) * 100}%`
    handle.style.top = `${((p.y + 0.5) / H) * 100}%`
    words()
  }
  const show = () => {
    raf = 0
    place()
    repaint(clearSkyAt(day + at, seed))
    frame.classList.add('is-looking')
    const cloudy = !now.sunny && now.sun.elevation > 0
    line.textContent = `Looking ${at >= clock ? 'ahead' : 'back'} to ${clockText(day + Math.round(at))}${cloudy ? ', with no cloud in the way' : ''}`
  }
  const move = (m: number) => {
    at = clamp(m, first, last)
    pulled = true
    if (!raf) raf = requestAnimationFrame(show)
  }
  const rest = () => {
    at = home
    place()
    repaint(now)
    frame.classList.remove('is-looking')
    line.textContent = pulled ? 'When is the shadow shortest? When is it longest?' : 'Pull the Sun along. What does the shadow do?'
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    clearTimeout(wait)
    raf = wait = 0
  }
  const goHome = () => {
    stop()
    if (still) return rest()
    const from = at,
      start = performance.now()
    const step = (t: number) => {
      if (!frame.isConnected) return
      const k = clamp((t - start) / HOME, 0, 1)
      if (k >= 1) return rest()
      at = from + (home - from) * smooth(k)
      show()
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
  }
  /** The place on the path nearest a finger. */
  const nearest = (e: PointerEvent) => {
    const r = frame.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W,
      y = ((e.clientY - r.top) / r.height) * H
    return stops.reduce((a, b) => ((b.x - x) ** 2 + (b.y - y) ** 2 < (a.x - x) ** 2 + (a.y - y) ** 2 ? b : a)).m
  }
  frame.onpointerdown = (e) => {
    if (e.button) return
    // On the Sun itself a finger always pulls. Elsewhere on the dome the Sun comes to the finger, and the page can
    // still be scrolled up and down from there (touch-action in the stylesheet).
    stop()
    held = true
    frame.setPointerCapture(e.pointerId)
    if (e.target !== handle) move(nearest(e))
  }
  frame.onpointermove = (e) => {
    if (held) move(nearest(e))
  }
  frame.onpointerup = frame.onpointercancel = () => {
    if (!held) return
    held = false
    wait = window.setTimeout(goHome, pulled ? LINGER : 0)
  }
  handle.onkeydown = (e) => {
    const by = { ArrowLeft: -KEY_STEP, ArrowDown: -KEY_STEP, ArrowRight: KEY_STEP, ArrowUp: KEY_STEP }[e.key]
    const to = by !== undefined ? at + by : e.key === 'Home' ? first : e.key === 'End' ? last : null
    if (to === null) return
    e.preventDefault()
    stop()
    move(to)
  }
  // With the keys the Sun stays where it was put until the child moves on.
  handle.onblur = () => {
    if (!held && pulled && frame.classList.contains('is-looking')) goHome()
  }
  rest()
}

/** Opens the sky view in a dialog panel. It redraws itself whenever the game clock has moved. */
export function openSky(panel: HTMLElement, g: Game, hooks: BookHooks): void {
  panel.setAttribute('aria-label', 'Sky')
  const head = `<header class="panel-title">${icon('sun')}<h1>Sky</h1>
    <button data-sv="close" aria-label="Close">${closeIcon}</button></header>`
  let shown = NaN,
    note = '',
    exact = false
  panel.onclick = (e) => {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-sv]')
    const living = g.living
    if (!button) return
    if (button.dataset.sv === 'close') return hooks.close()
    if (button.dataset.sv === 'calibrate') return hooks.calibrate?.('almanac')
    if (!living) return
    const until = Number(button.dataset.until)
    if (!Number.isFinite(until) || until <= living.t) return
    hooks.chime('tap')
    hooks.rest(until)
    // The host moves the clock. If it has, say so; if it closed the panel instead, there is nothing to draw.
    if (panel.isConnected && g.living && g.living.t !== shown) {
      note = `You waited. It is now ${clockText(g.living.t)} on ${shortDate(g.living.t)}.`
      draw(button.dataset.sv)
    }
  }
  function draw(focus?: string) {
    const living = g.living
    if (!living) {
      panel.innerHTML = `${head}<div class="panel-body"><p>The sky opens once you step into the valley.</p></div>`
      return
    }
    const sky = skyAt(living.t, living.seed)
    const scroll = panel.querySelector('.panel-body')?.scrollTop ?? 0
    const almanac = living.kit.includes('almanac')
    const plain = plainSky(sky, snowing(living.t, living.seed, Math.round(altitudeAt('valley', g.position.x, g.position.y))))
    const caption = [
      'You are looking south. East is on your left.',
      starShows(sky) ? 'The cross behind you is the North Star. It never moves.' : '',
    ]
    // For whoever wants to know more about the picture. It sits with the exact numbers.
    const more = [
      "The gold line is the Sun's path today, with a mark for each hour. The dotted lines are its paths on the longest and the shortest day.",
      starShows(sky) ? `The North Star is ${LATITUDE}° up, the same number as the valley's latitude.` : '',
    ]
    panel.innerHTML = `${head}<div class="panel-body">
      <p class="sv-now"><b>${clockText(living.t)}</b><span>${dateText(living.t)} · ${capital(sky.season)}</span></p>
      <figure class="sv-dome"><div class="sv-frame"><canvas width="${W}" height="${H}" role="img" aria-label="${esc(
        `Sky dome. ${spokenSky(sky)}`,
      )}"></canvas><div class="sv-marks" aria-hidden="true"></div></div>
        <p class="sv-pull" aria-live="off"></p>
        <figcaption>${caption.filter(Boolean).join(' ')}</figcaption></figure>
      <ul class="sv-plain">
        <li>${icon('sun')}<span>${plain.sun}</span></li>
        <li><canvas class="sv-moon" width="27" height="27"></canvas><span>${plain.moon}</span></li>
        <li><img class="pixel" alt="" src="${glyphUrl(lookOf(sky))}"><span>${plain.weather}</span></li>
      </ul>
      <section class="sv-time"><h2>Pass the time</h2>
        <div class="sv-rest">${rests(living, sky, almanac)
          .map(
            (r) =>
              `<button data-sv="${r.key}" data-until="${r.until}"><b>${r.label}</b><small>${capital(whenText(living.t, r.until))}</small></button>`,
          )
          .join('')}</div>
        <p class="sv-note" role="status">${esc(note)}</p>
        ${
          almanac
            ? ''
            : `<p class="sv-small">${
                pending(g).includes('almanac')
                  ? ALPHA && hooks.calibrate
                    ? 'Your pocket almanac is ready.</p><button class="action" data-sv="calibrate">Answer its question</button><p class="sv-small">It adds a three-day outlook.'
                    : 'Your pocket almanac is ready. Answer its question in your field book, under Kit.'
                  : `A pocket almanac adds a three-day outlook and lets you rest until sunrise, rain or the next full Moon. ${esc(instruments.almanac.earnedBy)}`
              }</p>`
        }
      </section>
      ${almanac ? outlook(living, sky) : ''}
      ${wonderSection(g)}
      <details class="sv-exact" ${exact ? 'open' : ''}><summary>Exact numbers</summary>
        ${more.filter(Boolean).map((l) => `<p class="sv-small">${l}</p>`).join('')}
        ${facts(g, living, sky)}</details>
    </div>`
    const details = panel.querySelector<HTMLDetailsElement>('.sv-exact')!
    details.ontoggle = () => (exact = details.open)
    const canvas = panel.querySelector<HTMLCanvasElement>('.sv-frame canvas')!
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    panel.querySelector('.sv-marks')!.innerHTML = paintDome(ctx, sky, CX, CY, R, true)
      .map(
        (m) =>
          `<span class="sv-${m.kind}" style="left:${((m.x + 0.5) / W) * 100}%;top:${((m.y + 0.5) / H) * 100}%">${m.text}</span>`,
      )
      .join('')
    pullSun(panel.querySelector<HTMLElement>('.sv-frame')!, panel.querySelector<HTMLElement>('.sv-pull')!, g, sky, hooks.reduced(), (view) => {
      ctx.clearRect(0, 0, W, H)
      paintDome(ctx, view, CX, CY, R, true)
    })
    // The Moon as it looks from the ground, turned the way you would see it.
    for (const canvas of panel.querySelectorAll<HTMLCanvasElement>('.sv-moon')) {
      const face = canvas.getContext('2d')!
      disc(face, 13, 13, 13, INK)
      paintMoon(face, 13, 13, 11, sky.moon.lit, limbAngle(sky.moon, sky.sun, true), '#46506e')
    }
    shown = living.t
    panel.querySelector('.panel-body')!.scrollTop = scroll
    // Keep keyboard focus inside the modal after a redraw: the button that was focused, else the close
    // button, else the panel itself. Never let focus fall to the page body behind the dialog.
    const active = document.activeElement
    const wasInside = active instanceof HTMLElement && panel.contains(active)
    const target =
      (focus ? panel.querySelector<HTMLElement>(`[data-sv="${focus}"]`) : null) ??
      (wasInside && active instanceof HTMLElement ? active : null) ??
      panel.querySelector<HTMLElement>('[data-sv="close"]')
    if (target && document.activeElement !== target) target.focus({ preventScroll: true })
  }
  draw()
  // The clock can move while the panel is open. Follow it, and stop once the panel has gone.
  let live = panel.isConnected,
    misses = 0
  const timer = window.setInterval(() => {
    if (!panel.isConnected) {
      if (live || ++misses > 8) window.clearInterval(timer)
      return
    }
    live = true
    if (!g.living || g.living.t === shown) return
    const active = document.activeElement
    note = ''
    draw(active instanceof HTMLElement && panel.contains(active) ? active.dataset.sv : undefined)
  }, 500)
}
