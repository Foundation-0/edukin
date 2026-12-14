import { beanSprite } from './art/valley-lab'
import { freshBeds } from './bean-model'
import { skyship } from './art/sky-world'
import { active, canEncounter, evolved, species, type Game, type Id } from './game'
import { dress, stamp, scenery, STAKE_GAP, type Placed, type Sprite } from './scenery'
import { sites, type Site } from './sites'
import { flag } from './art/flags'
import { projectState } from './fieldwork'
import { creature } from './art/creatures'
import { explorer } from './art/village'
import { painter, rng, sheet } from './art/pixel'
import { silhouette } from './art/specimens'
import { seasonGround } from './art/terrain'
import {
  type Point,
  distance,
  region,
  Trails,
  halfW,
  halfH,
  river,
  riverWidth,
  water,
  bridges,
  wild,
  home,
  sign,
} from './land'
import {
  airTemperature,
  dewPoint,
  rainSince,
  riverFactor,
  skyAt,
  snowing,
  soilMoisture,
} from './living/almanac'
import {
  altitudeAt,
  fruiting,
  specimenName,
  specimensOf,
  trailDistance,
  visitorsIn30s,
} from './living/specimens'
import { taxon } from './living/taxa'
import { MINUTES_PER_SECOND, type Living, type Sky, type Specimen } from './living/types'

const mooring = { x: -55, y: -43, id: 'airship' as const }
const beans = { x: 49, y: 69, id: 'beans' as const }
export type Target = (Point & { id: Id | 'home' | 'sign' | 'airship' | 'beans'; fromProject?: string }) | Site
export const targets: Target[] = [
  ...wild,
  { ...home, id: 'home' },
  { ...sign, id: 'sign' },
  ...sites,
  mooring,
  beans,
]
export function targetName(t: Target) {
  if (t.id === 'beans') return 'Twin bean beds'
  if (t.id === 'airship') return 'Fly to Skybound'
  if (t.id === 'site') return t.project.title
  return t.id === 'home' ? 'Rest at cottage' : t.id === 'sign' ? 'Read sign' : species[t.id].name
}
export const movementKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']

const RAD = Math.PI / 180
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const smooth = (t: number) => t * t * (3 - 2 * t)
const isSpecimen = (t: Target | Specimen): t is Specimen => 'taxon' in t

/** Signed curvature of the river's centre line. Positive means the bend curls toward the east bank. */
function bend(y: number) {
  const d1 = (river(y + 2) - river(y - 2)) / 4,
    d2 = (river(y + 6) - 2 * river(y) + river(y - 6)) / 36
  return d2 / (1 + d1 * d1) ** 1.5
}
/**
 * Surface speed in m/s across the channel, `side` from -1 (west bank) to 1 (east bank): 0.6 on a straight,
 * rising to 0.8 round the outside of a bend and falling to 0.4 on the inside, as the bank specimens record.
 * Simplification: the speed changes evenly from bank to bank.
 */
function flowAt(y: number, side: number) {
  const c = bend(y),
    k = Math.sign(c) * clamp((Math.abs(c) - 0.002) / 0.006, 0, 1)
  return 0.6 - 0.2 * side * k
}

// A cloud's shadow, in three steps of darkness so its edge stays soft at pixel size.
function cloudArt(seed: number) {
  const w = 150,
    h = 92,
    ctx = sheet(w, h),
    R = rng(seed),
    img = ctx.createImageData(w, h)
  const lumps = Array.from({ length: 9 }, () => ({
    x: 30 + R(90),
    y: 28 + R(36),
    r: 17 + R(15),
  }))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let f = 0
      for (const l of lumps)
        f = Math.max(f, 1 - ((x - l.x) ** 2 + ((y - l.y) * 1.45) ** 2) / (l.r * l.r * 2.4))
      const i = (y * w + x) * 4
      img.data[i] = 20
      img.data[i + 1] = 44
      img.data[i + 2] = 66
      img.data[i + 3] = f > 0.5 ? 255 : f > 0.3 ? 170 : f > 0.12 ? 80 : 0
    }
  ctx.putImageData(img, 0, 0)
  return ctx.canvas
}
// Warm light spilling from a window.
function glowArt() {
  const ctx = sheet(64, 64),
    g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
  g.addColorStop(0, '#ffcf7acc')
  g.addColorStop(0.4, '#ff9f4a55')
  g.addColorStop(1, '#ff8a3a00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return ctx.canvas
}
function hull(points: Point[]) {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y),
    cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x),
    out: Point[] = []
  for (const pass of [p, [...p].reverse()]) {
    const start = out.length
    for (const q of pass) {
      while (out.length >= start + 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop()
      out.push(q)
    }
    out.pop()
  }
  return out
}

type Mob = Sprite & { cast?: Placed['cast']; ground?: number }
const runs = new WeakMap<HTMLCanvasElement, Int16Array>()
const solids = new WeakMap<HTMLCanvasElement, { level: number; pad: number; art: HTMLCanvasElement }>()
/**
 * The outline a round thing lays on the ground, drawn so that the same stretch along the Sun's line that
 * turns a flat picture into its shadow turns this into the shadow of the solid.
 *
 * A tree is not a flat card: its crown is as deep as it is wide. Each level slice of a thing is taken as a
 * disc as wide as the picture is there, and a level disc casts a disc of its own size. In the picture's
 * own frame that disc is an oval `tan` times as tall as it is wide, where `tan` is the tangent of the
 * Sun's height. Only the part of a slice that overhangs the foot counts, because the ground under the foot
 * is hidden by the thing itself. So a crown leaves shade round its trunk at midday, when a flat card would
 * hide its own shadow, while a boulder does not darken the grass in front of it. Twigs are thin, so a bare
 * tree still casts its branches.
 */
function solid(art: HTMLCanvasElement, tan: number) {
  const flat = silhouette(art),
    w = flat.width,
    h = flat.height,
    level = Math.round(clamp(tan, 0, 2.6) * 16),
    made = solids.get(art)
  if (made?.level === level) return made
  let spans = runs.get(art)
  if (!spans) {
    const a = flat.getContext('2d')!.getImageData(0, 0, w, h).data,
      found: number[] = []
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (a[(y * w + x) * 4 + 3] < 128) continue
        const from = x
        while (x + 1 < w && a[(y * w + x + 1) * 4 + 3] >= 128) x++
        found.push(y, from, x)
      }
    runs.set(art, (spans = Int16Array.from(found)))
  }
  const k = level / 16
  // Half the width of the foot: the widest the picture is in its two lowest rows that hold anything.
  let left = w,
    right = -1,
    over = 0
  const low = spans.length ? spans[spans.length - 3] - 1 : 0
  for (let i = 0; i < spans.length; i += 3)
    if (spans[i] >= low) {
      left = Math.min(left, spans[i + 1])
      right = Math.max(right, spans[i + 2])
    }
  const foot = Math.max(0, right - left + 1) / 2,
    hang = (i: number) => Math.max(0, (spans[i + 2] - spans[i + 1] + 1) / 2 - foot)
  for (let i = 0; i < spans.length; i += 3) over = Math.max(over, hang(i))
  const pad = Math.ceil(over * k)
  let next = { level, pad: 0, art: flat }
  if (pad > 0) {
    // Each column counts the ovals that start and stop at each row; a running total then fills them in.
    const rows = h + pad * 2,
      edge = new Int16Array((rows + 1) * w)
    for (let i = 0; i < spans.length; i += 3) {
      const y = spans[i] + pad,
        r = (spans[i + 2] - spans[i + 1] + 1) / 2,
        c = (spans[i + 1] + spans[i + 2]) / 2,
        deep = hang(i) * k
      for (let x = spans[i + 1]; x <= spans[i + 2]; x++) {
        const reach = Math.round(deep * Math.sqrt(Math.max(0, 1 - ((x - c) / r) ** 2)))
        edge[(y - reach) * w + x]++
        edge[(y + reach + 1) * w + x]--
      }
    }
    const ctx = sheet(w, rows),
      img = ctx.createImageData(w, rows),
      d = img.data
    for (let x = 0; x < w; x++)
      for (let y = 0, n = 0; y < rows; y++)
        if ((n += edge[y * w + x]) > 0) {
          const i = (y * w + x) * 4
          d[i] = 20
          d[i + 1] = 50
          d[i + 2] = 60
          d[i + 3] = 255
        }
    ctx.putImageData(img, 0, 0)
    next = { level, pad, art: ctx.canvas }
  }
  solids.set(art, next)
  return next
}

type Flier = { bee: boolean; c: string; at?: Placed; to?: Placed; p: number; wait: number; k: number }

export function world(
  canvas: HTMLCanvasElement,
  g: Game & { living: Living },
  events: {
    interact: (t: Target) => void
    paused: () => boolean
    moved: () => void
    changeLocation: (name: string) => void
    proximity: (target?: Target) => void
    message: (s: string) => void
    pet: () => void
    reduced: () => boolean
    /** The player asks for a closer look at a specimen. */
    inspect: (s: Specimen) => void
    /** About once a second while the world runs: game minutes for the caller to add to `g.living.t`. */
    tick: (minutes: number) => void
    /** The specimen E would inspect now, or none. The world draws its own label beside it as well. */
    nearby: (s?: Specimen) => void
  },
) {
  const living = g.living
  let sky = skyAt(Math.floor(living.t), living.seed)
  const { ground, blocks } = scenery(),
    paths = new Trails([...blocks, { x: beans.x, y: beans.y - 7, rx: 27, ry: 6 }])
  const starterBeds = freshBeds()
  const ctx = canvas.getContext('2d', { alpha: false })!,
    { box, oval, line } = painter(ctx)
  // Shadows are gathered on `shade` each frame. `fixed` holds those of things that never move.
  const shade = sheet(1, 1),
    shadePen = painter(shade),
    spare = 64
  let fixed = sheet(1, 1),
    fixedPen = painter(fixed),
    back = sheet(1, 1),
    backPen = painter(back),
    fixedKey = '',
    fixedSize = '',
    fixedAt = { x: 0, y: 0 },
    job:
      | {
          list: Placed[]
          next: number
          key: string
          at: Point
          size: string
          vx: number
          vy: number
          ux: number
          uy: number
        }
      | undefined
  const hero = g.position
  if (!paths.walkable(hero.x, hero.y)) Object.assign(hero, { x: 0, y: 0 })
  const partner = { x: hero.x - 32, y: hero.y + 7 }
  const keys = new Set<string>()
  let facing: 'down' | 'up' | 'right' | 'left' = 'down',
    step = 0,
    walking = false
  let near: Target | undefined,
    hover: Target | undefined,
    route: Point[] = [],
    dest: Target | undefined
  let nearSpec: Specimen | undefined,
    hoverSpec: Specimen | undefined,
    destSpec: Specimen | undefined,
    prompt: (Point & { w: number; h: number; s: Specimen }) | undefined
  let cam = { x: 0, y: 0 },
    previous = '',
    mouse: Point | undefined,
    last = 0,
    clock = 0,
    owed = 0
  const rand = rng(32842)
  // Places on open grass where a wet blade can catch the Sun.
  const sparks = Array.from({ length: 245 }, () => ({
    x: rand(halfW * 2) - halfW,
    y: rand(halfH * 2) - halfH,
    d: rand(10),
  })).filter(({ x, y }) => !water(x, y) && trailDistance(x, y) > 20)

  // ---------- the sky, and everything that follows from it ----------

  let placed: Placed[] = [],
    where = new Map<string, Placed>(),
    inReach: Specimen[] = [],
    dressed = '',
    minute = -1,
    field = ground
  // Per game minute: how hard the river runs, how wet the ground is, and which flowers have visitors.
  let flow = 1,
    wet = 0,
    dewy = 0,
    blooms: { bee: Placed[]; fly: Placed[] } = { bee: [], fly: [] },
    tint = [1, 1, 1],
    grey = 0,
    shadow = 0,
    haze = 0
  const fungi = specimensOf('valley').filter((s) => s.kind === 'fungus')
  const sample = (['flyagaric', 'bracket'] as const).map((id) => fungi.find((s) => s.taxon === id))
  const bridgeSpecs = specimensOf('valley').filter((s) => s.taxon === 'bridge')
  const cottageId = specimensOf('valley').find((s) => s.taxon === 'cottage')?.id ?? ''
  const overview = sheet(halfW * 2, halfH * 2)

  /** A multiply colour and a pull toward grey for the whole scene, from the light and the time of day. */
  function lightOf(s: Sky) {
    const el = s.sun.elevation,
      w = s.weather,
      day = smooth(clamp((el + 6) / 12, 0, 1))
    // Night is dim and blue but stays readable; `light` already includes the Moon and the cloud.
    const bright = 0.36 + 0.64 * ((s.light - 0.18) / 0.82) ** 0.85
    const dull = w.state === 'clear' || w.state === 'fair' ? 0 : w.state === 'overcast' ? 0.6 : 1
    const hue = [0.72 + (0.28 - 0.05 * dull) * day, 0.94 + 0.06 * day, 1.62 - (0.62 - 0.08 * dull) * day]
    // A low Sun in open sky shines through more air, which scatters the blue away and leaves it warm.
    const low = Math.exp(-(((el - 2) / 9) ** 2)) * (dull ? 0.2 : w.fog ? 0.35 : 1)
    const warm = [1, 1 - 0.13 * low, 1 - 0.32 * low]
    return {
      tint: hue.map((h, i) => Math.min(1, bright * h * warm[i])),
      haze: 0.16 * low * day,
      grey: 0.34 * (1 - day) + 0.3 * dull * day + (w.fog ? 0.25 : 0),
      // Crisp in a clear sky, softer and fainter under broken cloud, fading in as the Sun clears the horizon.
      // A low Sun's beam is weak beside the light of the whole sky, so long shadows are also pale ones.
      shadow: s.sunny
        ? (1 - 0.8 * w.cover) *
          smooth(clamp((el - 4) / 4, 0, 1)) *
          clamp(0.4 + 1.2 * Math.sin(el * RAD), 0.4, 1)
        : 0,
    }
  }

  /** Reads the clock. Called every frame; real work happens once a game minute. */
  function look(force = false) {
    const m = Math.floor(living.t),
      seed = living.seed
    if (m === minute && !force) return
    minute = m
    sky = skyAt(m, seed)
    flow = riverFactor(m, seed)
    wet = clamp(rainSince(m, seed, 3) / 3, 0, 1)
    // Dew forms when the night air cools to its dew point. It lingers a couple of hours after sunrise.
    const rise = sky.day * 1440 + Math.round(sky.sunrise * 60),
      since = sky.hour - sky.sunrise
    dewy =
      since > 0 && since < 2.5 && airTemperature(rise, seed, { altitude: 0 }) - dewPoint(rise, seed) < 1.5
        ? 1 - since / 2.5
        : 0
    const moisture = soilMoisture(m, seed),
      picked = Object.values(living.picked)
    const key = [
      sky.day,
      seed,
      ...sample.map((s) => !!s && fruiting(s, moisture, sky.dayOfYear)),
      picked.length,
      picked.reduce((a, b) => a + b, 0),
    ].join(':')
    if (key !== dressed) {
      dressed = key
      placed = dress(living, sky)
      where = new Map()
      for (const p of placed) if (!where.has(p.specimen.id)) where.set(p.specimen.id, p)
      inReach = [...bridgeSpecs, ...[...where.values()].map((p) => p.specimen)].filter(standable)
      field = seasonGround(ground, sky.season)
      overview.setTransform(1, 0, 0, 1, 0, 0)
      overview.drawImage(field, 0, 0)
      overview.translate(halfW, halfH)
      placed.forEach((s) => stamp(overview, s))
    }
    blooms = { bee: [], fly: [] }
    for (const p of placed) {
      const s = p.specimen,
        who = s.kind === 'flower' ? (taxon(s.taxon).flower?.pollinators.join(' ') ?? '') : ''
      if (!who) continue
      const warmth = airTemperature(m, seed, { altitude: s.altitude, inSun: false })
      if (visitorsIn30s(s, sky, warmth) <= 0) continue
      if (/bee|insect/.test(who)) blooms.bee.push(p)
      if (/butterfl|insect/.test(who)) blooms.fly.push(p)
    }
    const next = lightOf(sky)
    if (force || !last) ({ tint, grey, shadow, haze } = next)
    target = next
    seat()
  }
  let target = lightOf(sky)
  // Whether snow, not rain, is falling where the hero stands (the air is colder higher up the valley).
  let snowKey = '',
    snowFlag = false
  function snowNow() {
    const alt = Math.round(altitudeAt('valley', hero.x, hero.y) / 5) * 5,
      key = minute + ':' + alt + ':' + living.seed
    if (key !== snowKey) {
      snowKey = key
      snowFlag = sky.weather.rain > 0 && snowing(minute, living.seed, alt)
    }
    return snowFlag
  }

  // On a phone the goal pill, chips and sky dial cover the top of the screen. The camera may travel past
  // the map's top edge by that much (the strip is painted as ridge forest), so the north stones and anyone
  // standing at them are not under the HUD.
  let inset = 0
  function camera() {
    const x = Math.min(halfW - canvas.width, Math.max(-halfW, hero.x - canvas.width / 2))
    const y = Math.min(halfH - canvas.height, Math.max(-halfH - inset, hero.y - canvas.height / 2 - 13))
    return { x: Math.floor(x), y: Math.floor(y) }
  }
  function resize() {
    const w = canvas.offsetWidth,
      h = canvas.offsetHeight
    // A page laid out with no width or height (a hidden frame) keeps the last good size.
    if (w < 1 || h < 1) return
    const scale = Math.max(w / 810, h / 590, Math.min(Math.max(w / 575, h / 394, 1.55), w / 270, h / 253))
    canvas.width = Math.max(1, Math.floor(w / scale))
    canvas.height = Math.max(1, Math.floor(h / scale))
    inset = w <= 610 ? Math.ceil(150 / scale) : 0
    ctx.imageSmoothingEnabled = false
    shade.canvas.width = canvas.width
    shade.canvas.height = canvas.height
    shade.imageSmoothingEnabled = false
    cam = camera()
  }
  resize()
  window.addEventListener('resize', () => {
    resize()
    draw()
  })
  // Boxes for the things that are not specimens: the cottage door, the bean beds, a creature, a flag.
  const targetAt = (p: Point) =>
    targets.find((t) =>
      t.id === 'home'
        ? Math.abs(p.x - t.x) < 55 && p.y > t.y - 96 && p.y < t.y + 7
        : t.id === 'beans'
          ? Math.abs(p.x - t.x) <= 31 && p.y > t.y - 36 && p.y < t.y + 5
          : t.id === 'airship'
            ? // The hull, not the balloon's whole box, so a rock or bush behind the ship stays tappable.
              Math.abs(p.x - t.x) <= 22 && p.y > t.y - 38 && p.y < t.y + 2
            : Math.abs(p.x - t.x) < 21 && p.y > t.y - 41 && p.y < t.y + 5,
    )
  const landmark = (t: Target) => t.id === 'home' || t.id === 'sign' || t.id === 'beans' || t.id === 'airship'
  const alphas = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>()
  /** Whether a picture has something drawn within `r` pixels of (u, v), counted in the picture's own pixels. */
  function inked(art: HTMLCanvasElement, u: number, v: number, r: number) {
    let a = alphas.get(art)
    if (!a) {
      a = art.getContext('2d')!.getImageData(0, 0, art.width, art.height).data
      alphas.set(art, a)
    }
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = Math.floor(u) + dx,
          y = Math.floor(v) + dy
        if (x >= 0 && y >= 0 && x < art.width && y < art.height && a[(y * art.width + x) * 4 + 3] > 40)
          return true
      }
    return false
  }
  /** Is a drawn pixel of this picture, stood at (x, y) with its feet there, under the world point `p`? */
  function drawnAt(art: HTMLCanvasElement, x: number, y: number, scale: number, p: Point) {
    const w = Math.round(art.width * scale),
      h = Math.round(art.height * scale),
      left = Math.round(x) - Math.floor(w / 2),
      top = Math.round(y) - h
    // Slim and small things get a little give, so a finger can find them.
    const give = w < 24 || h < 24 ? 3 : 1
    if (p.x < left - give || p.x > left + w + give || p.y < top - give || p.y > top + h + give) return false
    return inked(art, ((p.x - left) * art.width) / w, ((p.y - top) * art.height) / h, give)
  }
  /** The front-most specimen whose drawn picture is under the pointer. */
  function specimenAt(p: Point) {
    for (let i = placed.length - 1; i >= 0; i--) {
      const s = placed[i]
      if (!standable(s.specimen)) continue
      if (drawnAt(s.art, s.x, s.y, s.scale, p)) return s
    }
    const b = bridgeSpecs.find((b) => Math.abs(p.x - b.x) < 56 && Math.abs(p.y - b.y) < 20)
    return b && { specimen: b, y: b.y }
  }
  const named = (id: 'home' | 'sign') => targets.find((t) => t.id === id)
  /**
   * What is under the pointer, by what is drawn: a creature or flag first, then whichever of the specimens,
   * the airship and the bean beds is nearest the viewer where a picture is inked, then the old boxes of the
   * cottage, sign and bean beds. The cottage and the signpost are specimens that also act as landmarks.
   */
  function pick(p: Point): { t?: Target; s?: Specimen } {
    const box = targetAt(p)
    if (box && !landmark(box)) return { t: box }
    const hit = specimenAt(p)
    let ship: Target | undefined
    for (const t of [mooring, beans])
      if (
        !ship &&
        (t.id === 'beans'
          ? drawnAt(beanSprite(g.beds ?? starterBeds), t.x, t.y, 0.69, p)
          : drawnAt(skyship(clock * 10), t.x, t.y - 7, 1, p))
      )
        ship = t
    if (ship && (!hit || hit.y <= ship.y)) return { t: ship }
    if (hit) {
      const sp = hit.specimen
      if (sp.taxon === 'cottage') return { t: named('home') }
      if (sp.taxon === 'signpost') return { t: named('sign') }
      return { s: sp }
    }
    return box ? { t: box } : {}
  }
  const toWorld = (e: MouseEvent) => ({
    x: cam.x + ((e.clientX - canvas.offsetLeft) * canvas.width) / canvas.clientWidth,
    y: cam.y + ((e.clientY - canvas.offsetTop) * canvas.height) / canvas.clientHeight,
  })
  const distanceTo = (t: Target) =>
    t.id === 'home' ? Math.hypot(Math.max(0, Math.abs(t.x - hero.x) - 46), t.y - hero.y) : distance(t, hero)
  const closest = () =>
    targets.filter((t) => distanceTo(t) < 35).sort((a, b) => distanceTo(a) - distanceTo(b))[0]
  /** How far someone standing at `at` is from a specimen: from its collision box, its stakes or its spot. */
  function gapFrom(at: Point, s: Specimen) {
    const dx = Math.abs(at.x - s.x),
      dy = at.y - s.y
    if (s.block)
      return Math.hypot(Math.max(0, dx - s.block.rx), Math.max(0, Math.abs(dy - s.block.dy) - s.block.ry))
    return Math.hypot(dx, s.kind === 'water' ? Math.max(0, Math.abs(dy) - STAKE_GAP) : dy)
  }
  const gap = (s: Specimen) => gapFrom(hero, s)
  const reach = (s: Specimen) =>
    s.taxon === 'waterlily' || s.taxon === 'bridge' ? 40 : s.taxon === 'cottage' ? 22 : s.block ? 16 : 24
  // The ground the hero can get to at all, found once from the start by flooding the walking grid.
  const open = new Uint8Array(paths.walls.length)
  {
    const q = [paths.index(hero.x, hero.y)]
    open[q[0]] = 1
    for (let i = 0; i < q.length; i++)
      for (const d of [-1, 1, -paths.cols, paths.cols]) {
        const k = q[i] + d
        if (k >= 0 && k < open.length && !open[k] && !paths.walls[k]) {
          open[k] = 1
          q.push(k)
        }
      }
  }
  /** The reachable spot nearest `from` where the specimen is within reach (less `slack`), if there is one. */
  function stand(s: Specimen, from: Point, slack = 0) {
    const R = reach(s) + (s.block ? Math.max(s.block.rx, Math.abs(s.block.dy) + s.block.ry) : STAKE_GAP) + 8,
      step = Trails.step
    let best: Point | undefined,
      score = Infinity
    for (let y = Math.round((s.y - R) / step) * step; y <= s.y + R; y += step)
      for (let x = Math.round((s.x - R) / step) * step; x <= s.x + R; x += step) {
        if (!paths.walkable(x, y) || !open[paths.index(x, y)]) continue
        const at = { x, y }
        if (gapFrom(at, s) >= reach(s) - slack) continue
        const d = distance(at, from)
        if (d < score) {
          best = at
          score = d
        }
      }
    return best
  }
  // A specimen nobody can get within reach of (the outer rows of the border forest, whose trunks stand past
  // the walkable edge) is scenery: it shows no "?" or name, and a tap on it is a tap on the ground.
  const standing = new Map<string, boolean>()
  function standable(s: Specimen) {
    let ok = standing.get(s.id)
    if (ok === undefined) {
      ok = s.taxon === 'bridge' || !!stand(s, s)
      standing.set(s.id, ok)
    }
    return ok
  }
  // Small things are easy to miss beside a tree, so they win a near tie.
  const small = (s: Specimen) => (s.kind === 'flower' || s.kind === 'fungus' ? 7 : 0)
  function closestSpecimen() {
    let best: Specimen | undefined,
      score = Infinity
    for (const s of inReach) {
      if (Math.abs(s.x - hero.x) > 110 || Math.abs(s.y - hero.y) > 110) continue
      const d = gap(s)
      if (d < reach(s) && d - small(s) < score) {
        best = s
        score = d - small(s)
      }
    }
    return best
  }
  /**
   * What E would act on. Creatures, flags and landmarks come first, with one exception: a stone you are
   * standing on (the centre of the ring, where Horolune also waits) is what you mean.
   */
  function sense() {
    const s = closestSpecimen(),
      onIt = !!s && !s.block && s.kind === 'structure' && s.taxon !== 'bridge' && distance(s, hero) < 9
    let t = onIt ? undefined : closest()
    // A rock or bush right beside the airship, bean beds or sign is what you mean, not the landmark.
    if (
      t &&
      s &&
      landmark(t) &&
      s.taxon !== 'cottage' &&
      s.taxon !== 'signpost' &&
      gap(s) < distanceTo(t) - 12
    )
      t = undefined
    return { t, s: t ? undefined : s }
  }
  const stop = () => {
    keys.clear()
    route = []
    dest = destSpec = undefined
    mouse = hover = hoverSpec = undefined
    canvas.style.cursor = 'crosshair'
  }
  // Where to stand for a close look: the nearest reachable spot within reach of a thing you cannot walk
  // through (on any side of it), or on its spot.
  const beside = (s: Specimen) =>
    s.block ? (stand(s, hero, 2) ?? { x: s.x, y: s.y + s.block.dy + s.block.ry + 5 }) : s
  function walkTo(p: Point, t?: Target | Specimen) {
    stop()
    if (t && isSpecimen(t)) {
      if (gap(t) < reach(t)) return events.inspect(t)
      route = paths.route(hero, beside(t))
      destSpec = t
      return
    }
    // A tap on a target's picture can land where nobody can stand. Then head for the target itself.
    const target = t?.id === 'home' ? { x: t.x - 16, y: t.y + 6 } : t && !paths.walkable(p.x, p.y) ? t : p
    route = paths.route(hero, target)
    dest = t
    if (t && distanceTo(t) < 34) {
      stop()
      events.interact(t)
    }
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    mouse = toWorld(e)
    ;({ t: hover, s: hoverSpec } = pick(mouse))
    canvas.style.cursor = hover || hoverSpec || distance(mouse, partner) < 21 ? 'pointer' : 'crosshair'
  })
  canvas.addEventListener('pointerleave', () => {
    mouse = hover = hoverSpec = undefined
  })
  // Taps act on click, after the finger lifts, so the click of the same touch cannot land on a panel that
  // the tap itself opened.
  canvas.addEventListener('click', (e) => {
    if (events.paused() || e.button !== 0) return
    const p = toWorld(e)
    // The prompt beside a specimen is a button too, for players without a keyboard.
    if (prompt && Math.abs(p.x - prompt.x) <= prompt.w / 2 && Math.abs(p.y - prompt.y) <= prompt.h / 2) {
      const s = prompt.s
      stop()
      events.inspect(s)
      return
    }
    const { t, s } = pick(p)
    if (!t && distance(p, { x: partner.x, y: partner.y - 13 }) < 18) {
      stop()
      events.pet()
      return
    }
    if (s) walkTo(s, s)
    else walkTo(p, t)
  })
  function keyboard(key: string, isDown: boolean) {
    if (isDown) {
      route = []
      dest = destSpec = undefined
      keys.add(key)
    } else keys.delete(key)
  }
  function interact() {
    const { t, s } = sense()
    if (t) {
      stop()
      events.interact(t)
    } else if (s) {
      stop()
      events.inspect(s)
    } else events.message('Walk up to a creature, plant, rock or landmark to take a closer look.')
  }

  // ---------- things that move ----------

  // Glints ride the surface downstream (south, away from the ridge), each at its own place across the
  // channel.
  const glints = Array.from({ length: 200 }, () => ({
    y: rand(halfH * 2 + 40) - halfH - 20,
    side: rand(1.7) - 0.85,
    d: rand(7),
  }))
  // Puddles gather in the dips of the bare soil paths.
  const puddles: (Point & { rx: number; ry: number; d: number })[] = []
  for (let i = 0; i < 2600 && puddles.length < 70; i++) {
    const x = rand(halfW * 2 - 120) - halfW + 60,
      y = rand(halfH * 2 - 110) - halfH + 55
    if (
      trailDistance(x, y) < 13 &&
      !water(x, y) &&
      // Rain runs off between a bridge's planks.
      !bridges.some((b) => Math.abs(y - b) < 30 && Math.abs(x - river(b)) < 62) &&
      puddles.every((p) => distance(p, { x, y }) > 34)
    )
      puddles.push({ x, y, rx: 5 + rand(7), ry: 2 + rand(2), d: rand(6) })
  }
  const clouds = Array.from({ length: 9 }, (_, i) => ({
    x: rand(1300),
    y: rand(1000),
    art: cloudArt(511 + i * 77),
    size: 2.2 + rand(1.2),
  }))
  const drift = { x: 0, y: 0 }
  const glow = glowArt()
  const fliers: Flier[] = [
    ...['#f6864f', '#f9e594', '#fff4bb', '#fc87cc', '#fcd57b', '#ffa57c'].map((c) => ({ bee: false, c })),
    ...Array.from({ length: 6 }, () => ({ bee: true, c: '#ffcf3e' })),
  ].map((f) => ({ ...f, p: 0, wait: rand(4), k: rand(40) }))
  // Each insect rests on a flower patch that has visitors now, then flies to another one nearby.
  // Runs once a game minute, motion or no motion: insects leave patches with no visitors and settle on
  // patches that have some.
  function seat() {
    for (const f of fliers) {
      const open = f.bee ? blooms.bee : blooms.fly
      if (f.at && !open.includes(f.at)) f.at = f.to = undefined
      if (f.at && events.reduced()) f.to = undefined
      if (!f.at && open.length) {
        const local = open.filter((p) => distance(p, hero) < 420)
        f.at = local[Math.floor(rand(local.length))]
        f.to = undefined
        f.wait = 1 + rand(5)
      }
    }
  }
  function flutter(dt: number) {
    seat()
    for (const f of fliers) {
      const open = f.bee ? blooms.bee : blooms.fly
      if (!f.at) continue
      if (f.to) {
        f.p += (dt * 46) / Math.max(30, distance(f.at, f.to))
        if (f.p >= 1) {
          f.at = f.to
          f.to = undefined
          f.wait = 2 + rand(5)
        }
      } else if ((f.wait -= dt) <= 0) {
        const at = f.at,
          choices = open.filter((p) => p !== at && distance(p, at) < 300)
        f.to = choices[Math.floor(rand(choices.length))]
        f.p = 0
        f.wait = 2
      }
    }
  }

  function update(dt: number) {
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    let dx = held('d', 'arrowright') - held('a', 'arrowleft'),
      dy = held('s', 'arrowdown') - held('w', 'arrowup')
    const speed = dt * 104
    if (route.length) {
      const next = route[0]
      dx = next.x - hero.x
      dy = next.y - hero.y
      if (Math.hypot(dx, dy) <= speed + 0.02) route.shift()
    }
    const length = Math.hypot(dx, dy)
    const wasWalking = walking
    walking = length > 0.01
    if (walking) {
      if (Math.abs(dx) > Math.abs(dy)) facing = dx > 0 ? 'right' : 'left'
      else facing = dy > 0 ? 'down' : 'up'
      const m = keys.size ? speed / length : Math.min(1, speed / length)
      step += dt * 9
      if (paths.walkable(hero.x + dx * m, hero.y)) hero.x += dx * m
      if (paths.walkable(hero.x, hero.y + dy * m)) hero.y += dy * m
    } else if (wasWalking) events.moved()
    const space = distance(hero, partner)
    if (space > 32) {
      const follow = (space - 32) / space
      partner.x += (hero.x - partner.x) * follow
      partner.y += (hero.y - partner.y) * follow
    }
    if (dest && (distanceTo(dest) < 29 || !route.length)) {
      const t = dest
      stop()
      if (distanceTo(t) < 36) {
        events.moved()
        events.interact(t)
      } else events.message('Try approaching from the path.')
    }
    if (destSpec && (gap(destSpec) < (destSpec.block ? 5 : 13) || !route.length)) {
      const s = destSpec
      stop()
      events.moved()
      if (gap(s) < reach(s)) events.inspect(s)
      else events.message('You cannot get close enough to that from here.')
    }
    const place = region(hero)
    if (previous !== place) {
      events.changeLocation(place)
      previous = place
    }
    const { t, s } = sense()
    if (t !== near) {
      near = t
      events.proximity(t)
    }
    if (s !== nearSpec) {
      nearSpec = s
      events.nearby(s)
    }
    if (walking) {
      hover = hoverSpec = mouse = undefined
      canvas.style.cursor = 'crosshair'
    }
    cam = camera()
  }
  const visible = (p: Point) =>
    p.x > cam.x - 75 &&
    p.x < cam.x + canvas.width + 75 &&
    p.y > cam.y - 7 &&
    p.y < cam.y + canvas.height + 160
  const bubble = sheet(16, 19)
  {
    const { box } = painter(bubble)
    for (const [c, o] of [
      ['#29223d', 0],
      ['#fff7da', 1],
    ] as const) {
      box(2 + o, o, 12 - o * 2, 15 - o * 2, c)
      box(o, 2 + o, 16 - o * 2, 11 - o * 2, c)
      for (let j = 0; j < 4; j++) box(5 + j, 14 + j - o, 7 - j * 2, 1, c)
    }
    box(7, 3, 3, 6, '#e84936')
    box(7, 10, 3, 2, '#cd382c')
  }
  // A small "?" for a thing nobody has looked at closely yet.
  const query = sheet(9, 12)
  {
    const { box } = painter(query)
    box(1, 0, 7, 10, '#29223d')
    box(0, 1, 9, 8, '#29223d')
    box(3, 10, 3, 1, '#29223d')
    box(4, 11, 1, 1, '#29223d')
    box(1, 1, 7, 8, '#fff7da')
    box(3, 9, 3, 1, '#fff7da')
    for (const [x, y, w] of [
      [3, 2, 3],
      [5, 3, 1],
      [4, 4, 2],
      [4, 5, 1],
      [4, 7, 1],
    ])
      box(x, y, w, 1, '#3c63b0')
  }

  function draw() {
    look()
    const W = canvas.width,
      H = canvas.height,
      el = sky.sun.elevation,
      weather = sky.weather,
      dark = 1 - smooth(clamp((el + 6) / 12, 0, 1)),
      still = events.reduced()
    // Blowing toward: the wind's bearing turned round. East is +x and north is -y.
    const gust = { x: -Math.sin(weather.windFrom * RAD), y: Math.cos(weather.windFrom * RAD) }
    ctx.save()
    ctx.translate(-cam.x, -cam.y)
    ctx.drawImage(field, -halfW, -halfH)
    if (cam.y < -halfH) ctx.drawImage(field, 0, 0, field.width, 1, -halfW, cam.y, halfW * 2, -halfH - cam.y)
    // Falling snow whitens the ground a little.
    const snow = snowNow()
    if (snow) {
      ctx.globalAlpha = 0.2
      ctx.fillStyle = '#f3f8ff'
      ctx.fillRect(cam.x, cam.y, W, H)
      ctx.globalAlpha = 1
    }

    if (wet > 0.1 && !snow)
      for (const p of puddles) {
        if (!visible(p)) continue
        const k = 0.45 + 0.55 * wet
        oval(p.x, p.y, p.rx * k + 1, p.ry * k + 1, '#7d6a4a88')
        oval(p.x, p.y, p.rx * k, p.ry * k, '#9cbfd2')
        box(p.x - p.rx * k * 0.5, p.y - 1, p.rx * k * 0.7, 1, '#dff1f7')
        // Each drop that lands spreads a ring.
        if (weather.rain && !still) {
          const a = (clock * 1.7 + p.d) % 1
          oval(p.x + Math.sin(p.d * 9) * p.rx * 0.4, p.y, 1 + a * 3, a * 1.5, '#ffffff66')
        }
      }
    for (const q of glints) {
      if (q.y < cam.y - 4 || q.y > cam.y + H + 4 || bridges.some((b) => Math.abs(b - q.y) < 28)) continue
      const x = river(q.y) + q.side * (riverWidth(q.y) - 7)
      // The streaks show which way the water runs. Only a Sun in clear sky makes the white glints.
      box(x, q.y, 3 + 2 * Math.sin(clock * 2 + q.d), 1, sky.sunny ? '#cefcff99' : '#9fb4c055')
      if (sky.sunny && Math.sin(q.d * 17 + clock * 4) > 0.92) {
        box(x - 2, q.y, 5, 1, '#ffffff')
        box(x, q.y - 2, 1, 5, '#ffffff')
      }
    }
    if (route.length) {
      for (let i = 0; i < route.length; i += 4) {
        const p = route[i]
        box(p.x - 1, p.y, 3, 2, '#fffddaaf')
      }
      const p = route[route.length - 1]
      oval(p.x, p.y, 5, 3, '#fcffdb')
      oval(p.x, p.y, 3, 2, '#d59842')
    }

    // Shadows: every silhouette laid on the ground, pointing away from the Sun, as long as the thing is tall
    // divided by the tangent of the Sun's height. They are gathered on one layer so that where two overlap
    // the ground is no darker than under one.
    const lit = shadow > 0.004 && sky.sunny
    const stretch = Math.min(4, 1 / Math.tan(Math.max(el, 1) * RAD)),
      away = (sky.sun.azimuth + 180) * RAD
    const vx = Math.sin(away) * stretch,
      vy = -Math.cos(away) * stretch,
      ux = Math.cos(away),
      uy = Math.sin(away)
    // Lays `m`'s shadow on a layer whose top left corner is at world (ox, oy).
    function cast(
      on: typeof shade,
      pen: typeof shadePen,
      ox: number,
      oy: number,
      m: Mob,
      sun = { vx, vy, ux, uy },
    ) {
      const { vx, vy, ux, uy } = sun
      if (m.cast === 'flat') {
        // A patch of flowers or a fungus lies close to the ground: its shadow is a low oval that leans away
        // from the Sun and lengthens as the Sun sinks.
        const w = m.art.width * m.scale,
          h = m.art.height * m.scale
        on.setTransform(1, 0, 0, 1, -ox, -oy)
        pen.oval(
          m.x + vx * h * 0.3,
          m.y + vy * h * 0.3,
          Math.max(3, w * 0.4 + Math.hypot(vx, vy) * h * 0.15),
          Math.max(1.5, h * 0.12),
          '#14323c',
        )
        return
      }
      const gy = m.ground ?? m.y,
        lift = gy - m.y,
        s = m.scale,
        f = m.flip ? -s : s,
        x = m.x - ox + lift * vx,
        y = gy - oy + lift * vy
      if (m.cast === 'box') {
        // A house is a box, not a flat picture: its shadow is the footprint swept along the Sun's line.
        const rise = 62,
          corners = [-47, 47].flatMap((a) => [-46, -2].map((b) => ({ x: m.x + a, y: m.y + b })))
        const edge = hull([...corners, ...corners.map((c) => ({ x: c.x + rise * vx, y: c.y + rise * vy }))])
        on.setTransform(1, 0, 0, 1, -ox, -oy)
        pen.shape('#14323c', ...edge.flatMap((c) => [c.x, c.y]))
        return
      }
      const flat = silhouette(m.art)
      if (m.cast !== 'round') {
        if (m.cast === 'wall') on.setTransform(f, 0, -s * vx, -s * vy, x, y)
        else on.setTransform(f * ux, f * uy, -s * vx, -s * vy, x, y)
        on.drawImage(flat, -flat.width / 2, -flat.height)
        return
      }
      const deep = solid(m.art, 1 / Math.hypot(vx, vy))
      on.setTransform(f * ux, f * uy, -s * vx, -s * vy, x, y)
      on.drawImage(deep.art, -flat.width / 2, -flat.height - deep.pad)
    }
    if (lit) {
      // Things that stand still only need their shadows redrawn when the Sun has moved (once a game
      // minute) or the view has travelled toward the edge of the spare margin kept round it. The redraw is
      // spread over a few frames on a second layer, then the two swap, so no single frame carries it all.
      const key = [minute, dressed, W, H].join('|'),
        off = Math.max(Math.abs(cam.x - fixedAt.x), Math.abs(cam.y - fixedAt.y)),
        usable = fixedKey !== '' && fixedSize === W + '|' + H && off <= spare
      if (!job && (key !== fixedKey || off > spare / 2)) {
        const ox = cam.x - spare,
          oy = cam.y - spare,
          fw = W + spare * 2,
          fh = H + spare * 2
        if (back.canvas.width !== fw || back.canvas.height !== fh) {
          back.canvas.width = fw
          back.canvas.height = fh
          back.imageSmoothingEnabled = false
        }
        back.setTransform(1, 0, 0, 1, 0, 0)
        back.clearRect(0, 0, fw, fh)
        // A bridge deck stands about three metres over the water, so its shadow slips out from under it.
        // The deck itself is in the ground painting, and it does not shade its own top.
        back.setTransform(1, 0, 0, 1, -ox, -oy)
        // Only over the channel: on the banks the deck lies on the ground and has nothing to fall onto.
        for (const b of bridgeSpecs) {
          const w = riverWidth(b.y) + 4,
            x0 = Math.max(b.x - 56 + 6 * vx, river(b.y) - w),
            x1 = Math.min(b.x + 56 + 6 * vx, river(b.y) + w)
          if (x1 > x0) backPen.box(x0, b.y - 20 + 6 * vy, x1 - x0, 42, '#14323c')
        }
        for (const b of bridgeSpecs) back.clearRect(b.x - 56, b.y - 20, 112, 42)
        const list = placed.filter((s) => {
          if (s.cast === 'flat' && s.specimen.kind === 'water') return false
          const w = s.art.width * s.scale,
            h = s.art.height * s.scale,
            tx = s.x + vx * h,
            ty = s.y + vy * h
          return (
            Math.max(s.x, tx) + w > ox &&
            Math.min(s.x, tx) - w < ox + fw &&
            Math.max(s.y, ty) + w > oy &&
            Math.min(s.y, ty) - w < oy + fh
          )
        })
        job = { list, next: 0, key, at: { ...cam }, size: W + '|' + H, vx, vy, ux, uy }
      }
      if (job) {
        // About a million pixels of shadow a frame, or all of it at once when there is nothing to show yet.
        const j = job
        for (let room = usable ? 1e6 : Infinity; room > 0 && j.next < j.list.length; j.next++) {
          const s = j.list[j.next]
          cast(back, backPen, j.at.x - spare, j.at.y - spare, s, j)
          room -= s.art.width * s.art.height * s.scale * s.scale * stretch * (s.cast === 'round' ? 2 : 1)
        }
        if (j.next >= j.list.length) {
          ;[fixed, back] = [back, fixed]
          ;[fixedPen, backPen] = [backPen, fixedPen]
          fixedKey = j.key
          fixedAt = j.at
          fixedSize = j.size
          job = undefined
        } else shade.drawImage(back.canvas, 0, 0, 1, 1, 0, 0, 1, 1) // makes the browser paint this share now
      }
      shade.setTransform(1, 0, 0, 1, 0, 0)
      shade.clearRect(0, 0, W, H)
      shade.drawImage(fixed.canvas, fixedAt.x - spare - cam.x, fixedAt.y - spare - cam.y)
    }

    const mobs: Mob[] = []
    const marks: Array<() => void> = []
    const { seen, known } = living
    const tagged = new Set<string>()
    for (const s of placed) {
      const w = s.art.width * s.scale,
        h = s.art.height * s.scale
      if (!visible(s)) continue
      mobs.push(
        hero.y < s.y && s.y - hero.y < h - 3 && Math.abs(hero.x - s.x) < w * 0.4 ? { ...s, alpha: 0.6 } : s,
      )
      // Close by: a "?" on anything not yet examined, and the name of one of each kind you can identify.
      const it = s.specimen
      if (hover || hoverSpec || it === nearSpec || tagged.has(it.id) || distance(it, hero) > 64) continue
      if (!standable(it)) continue
      // The sign and the cottage door already have their own prompts.
      if (it.taxon === 'signpost' || it.taxon === 'cottage') continue
      tagged.add(it.id)
      const y = s.y - (it.kind === 'tree' ? h * 0.6 : h + 3)
      if (!seen.includes(it.id)) marks.push(() => stamp(ctx, { x: s.x, y, art: query.canvas, scale: 1 }))
      else if (known.includes(it.taxon) && !tagged.has(it.taxon) && tagged.size < 14) {
        tagged.add(it.taxon)
        marks.push(() => label(s.x, y, taxon(it.taxon).common, true))
      }
    }
    const available = wild.filter((w) => canEncounter(g, w.id))
    const animated = (x: number, y: number, s: number, id: Id, isPet = false) => {
      const phase = Math.sin(clock * 3 + x * 0.1),
        flying = id === 'volt' || id === 'luna'
      const hop = flying
        ? 4 + phase * 2
        : Math.max(0, Math.sin(clock * 3.4 + (isPet ? 0 : x))) * (isPet && walking ? 3 : 1.5)
      const art = creature(id, isPet && evolved(active(g)))
      mobs.push({ x, y: y - hop, art, scale: s, flip: x < hero.x, priority: y, cast: 'round', ground: y })
      return y - hop - s * art.height
    }
    if (visible(beans)) {
      const { x, y } = beans
      mobs.push({
        x,
        y,
        art: beanSprite(g.beds ?? starterBeds),
        scale: 0.69,
        alpha: hero.y < y && y - hero.y < 23 && Math.abs(hero.x - x) < 30 ? 0.65 : 1,
        cast: 'wall',
      })
    }
    if (visible(mooring)) {
      const { x, y } = mooring
      const height = 7 + 2 * Math.sin(clock * 2)
      line(x - 11, y - height - 6, x - 16, y, '#763e36')
      line(x + 10, y - height - 6, x + 16, y, '#763e36')
      for (const a of [-16, 16]) {
        box(x + a - 2, y - 5, 5, 6, '#482c3a')
        box(x + a - 1, y - 5, 3, 5, '#b75f3c')
        box(x + a - 2, y - 6, 5, 2, '#f4c069')
      }
      // The hero walking behind the hull stays in sight.
      const behind =
        hero.y < y && hero.y > y - height - 48 && hero.y - 38 < y - height && Math.abs(hero.x - x) < 51
      mobs.push({
        x,
        y: y - height,
        art: skyship(clock * 10),
        scale: 1,
        alpha: behind ? 0.6 : undefined,
        priority: y,
        cast: 'round',
        ground: y,
      })
    }
    for (const site of sites) {
      if (!visible(site)) continue
      const state = projectState(g, site.project)
      mobs.push({ x: site.x, y: site.y, art: flag(state), scale: 1, cast: 'card' })
      if (!hover && state === 'ready' && distance(hero, site) < 125)
        marks.push(() => label(site.x, site.y - 40, site.project.title))
    }
    for (const p of available) {
      if (!visible(p)) continue
      const { x, y, id } = p
      const top = animated(x, y, id === 'luna' ? 1 : 0.78, id)
      if (!hover && !g.wins && id === 'ember' && x === -103 && distance(p, hero) < 159)
        marks.push(() =>
          stamp(ctx, { x, y: top - 3 + Math.round(Math.sin(clock * 3)), art: bubble.canvas, scale: 1 }),
        )
    }
    if (!canEncounter(g, 'luna')) {
      const p = wild.find((w) => w.id === 'luna')!
      if (visible(p)) {
        oval(p.x, p.y, 14, 5, '#78629c99')
        marks.push(() => label(p.x, p.y - 25, 'Sealed · ' + g.team.length + '/3'))
      }
    }
    animated(partner.x, partner.y, 0.77, g.lead, true)
    mobs.push({
      ...hero,
      art: explorer(facing, walking ? [1, 0, 2, 0][Math.floor(step) % 4] : 0),
      scale: 1,
      cast: 'round',
    })
    if (lit) {
      for (const m of mobs) if (m.cast && !('specimen' in m)) cast(shade, shadePen, cam.x, cam.y, m)
      // Shade is not black: the blue sky still lights it. So the layer multiplies the ground by a
      // sky-tinted grey, which keeps the grass and soil visible inside the shadow.
      shade.setTransform(1, 0, 0, 1, 0, 0)
      shade.globalCompositeOperation = 'source-in'
      const cool = [0.48, 0.6, 0.84].map((c) => Math.round(255 * (1 - shadow * (1 - c))))
      shade.fillStyle = `rgb(${cool.join(',')})`
      shade.fillRect(0, 0, W, H)
      shade.globalCompositeOperation = 'source-over'
      ctx.globalCompositeOperation = 'multiply'
      // Broken cloud scatters the light, so the edge of a shadow blurs.
      const soft = weather.cover > 0.1
      ctx.globalAlpha = soft ? 0.3 : 1
      for (const [dx, dy] of soft
        ? [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]
        : [[0, 0]])
        ctx.drawImage(shade.canvas, cam.x + dx, cam.y + dy)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    mobs.sort((a, b) => (a.priority ?? a.y) - (b.priority ?? b.y))
    for (const m of mobs) stamp(ctx, m)

    // Smoke rises with the warm air in the flue and leans the way the wind blows.
    const flue = { x: home.x + 25, y: home.y - 103 }
    if (visible({ x: flue.x, y: home.y }))
      for (let i = 0; i < 8; i++) {
        const a = (clock * 0.11 + i / 8) % 1,
          lean = weather.windSpeed * 3.2 * a
        oval(
          flue.x + gust.x * lean + Math.sin(a * 9 + i) * 2 * a,
          flue.y - 36 * a + gust.y * lean * 0.6,
          1.5 + 5 * a,
          1 + 3.5 * a,
          `rgba(236,232,224,${(0.62 * (1 - a) ** 1.3).toFixed(2)})`,
        )
      }
    // Sunlight glints off wet grass: after rain, or on a dewy morning.
    const sparkle = lit ? Math.max(wet, dewy) : 0
    if (sparkle > 0.1)
      for (const { x, y, d } of sparks) {
        if (d > sparkle * 10 || !visible({ x, y })) continue
        const t = clock + d * 12,
          shine = Math.sin(t * 1.2)
        if (shine > 0.6) {
          box(x, y, 2, 2, '#fffaaeaa')
          if (shine > 0.96) {
            box(x - 1, y, 4, 1, '#ffffdf')
            box(x, y - 2, 1, 5, '#fffad5')
          }
        }
      }
    for (const f of fliers) {
      if (!f.at) continue
      let x = f.at.x + Math.sin(f.k) * 9,
        y = f.at.y - 5 - (f.k % 5),
        flap = Math.sin(clock * 3 + f.k)
      if (f.to) {
        const p = smooth(f.p)
        x += (f.to.x + Math.sin(f.k) * 9 - x) * p + Math.sin(clock * 5 + f.k) * 4
        y += (f.to.y - f.at.y) * p - Math.sin(Math.PI * p) * 16 + Math.cos(clock * 7 + f.k) * 3
        flap = Math.sin(clock * (f.bee ? 40 : 13) + f.k)
      }
      if (!visible({ x, y })) continue
      if (f.bee) {
        box(x - 1, y, 4, 2, '#3a2a2c')
        box(x, y, 1, 2, f.c)
        box(x + 2, y, 1, 2, f.c)
        if (flap > -0.3) box(x, y - 1, 2, 1, '#ffffffcc')
      } else {
        const w = 2 + flap
        line(x, y, x + 1, y + 2, '#512c48')
        box(x - w, y - 1, w, 3, f.c)
        box(x + 1, y - 1, w, 3, f.c)
        box(x - w, y - 1, w, 1, '#fff8e1')
      }
    }
    ctx.restore()

    // Cloud shadows cross the ground the way the wind is blowing.
    if (sky.daylight && weather.cloud === 'cumulus') {
      const n = Math.round(clamp(weather.cover / 0.5, 0, 1) * clouds.length)
      ctx.globalAlpha = 0.2 * (1 - dark)
      for (const c of clouds.slice(0, n)) {
        const w = c.art.width * c.size,
          h = c.art.height * c.size
        const x = ((((c.x + drift.x - cam.x) % 1300) + 1300) % 1300) - w,
          y = ((((c.y + drift.y - cam.y) % 1000) + 1000) % 1000) - h
        if (x < W && y < H) ctx.drawImage(c.art, Math.round(x), Math.round(y), w, h)
      }
      ctx.globalAlpha = 1
    }
    if (snow) {
      // Flakes drift down slowly, about a metre a second, and sway as they come.
      const n = Math.round(clamp(40 + weather.rain * 14, 0, 220))
      for (let i = 0; i < n; i++) {
        const fall = 20 + (i % 5) * 7,
          y = (i * 53.7 + clock * fall) % (H + 10),
          x =
            (((i * 71.3 + Math.sin(clock * 0.9 + i) * 6 + gust.x * weather.windSpeed * y * 0.15) % W) + W) % W
        box(x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2, i % 3 ? '#f6faffcc' : '#ffffff')
      }
    } else if (weather.rain) {
      // Drops fall at about 7 m/s, so a wind of 7 m/s tilts them 45 degrees.
      const slant = clamp((gust.x * weather.windSpeed) / 7, -1.3, 1.3),
        n = Math.round(clamp(40 + weather.rain * 16, 0, 340)),
        len = 9 + weather.rain * 0.5
      for (let i = 0; i < n; i++) {
        const fall = 230 + (i % 7) * 22,
          y = (i * 97.3 + clock * fall) % (H + 30),
          x = ((((i * 61.7 + y * slant) % (W + 60)) + W + 60) % (W + 60)) - 30
        // Three short steps make a slanted streak that stays crisp at pixel size.
        for (let k = 0; k < 3; k++)
          box(
            x - (slant * len * k) / 3,
            y - (len * (k + 1)) / 3,
            1,
            len / 3 + 1,
            k ? '#e6f1fb8c' : '#f4f9ffb8',
          )
        if (i % 3 === 0) {
          // Where a drop lands it throws up a tiny splash.
          const a = Math.floor(clock * 7 + i),
            px = (a * 73.1 + i * 31) % W,
            py = (a * 41.7 + i * 57) % H
          box(px - 1, py, 3, 1, '#eaf4fb99')
          box(px, py - 1, 1, 1, '#ffffffaa')
        }
      }
    }
    // The light of the hour: blue and dim at night, warm when the Sun is low, grey under cloud.
    if (grey > 0.01) {
      ctx.globalCompositeOperation = 'saturation'
      ctx.globalAlpha = Math.min(1, grey)
      ctx.fillStyle = '#808080'
      ctx.fillRect(0, 0, W, H)
      ctx.globalAlpha = 1
    }
    if (tint.some((c) => c < 0.995)) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = `rgb(${tint.map((c) => Math.round(c * 255)).join(',')})`
      ctx.fillRect(0, 0, W, H)
    }
    ctx.globalCompositeOperation = 'source-over'
    if (haze > 0.004) {
      // The same low Sun lights the air itself, a thin gold haze over everything.
      ctx.fillStyle = `rgba(255,176,96,${haze.toFixed(3)})`
      ctx.fillRect(0, 0, W, H)
    }
    ctx.save()
    ctx.translate(-cam.x, -cam.y)
    const house = where.get(cottageId)
    if (dark > 0.05 && house && visible(house)) {
      // Lamps are lit in the cottage after dusk: its windows keep their own warm colour while the valley
      // dims.
      const left = home.x - 60,
        top = home.y - 104
      // A window is not repainted where the hero or the companion stands in front of the cottage.
      const hides = (x: number, y: number, w: number, h: number) =>
        [hero, partner].some(
          (m) =>
            m.y >= house.y &&
            m.x + 17 > left + x - 4 &&
            m.x - 17 < left + x + w + 4 &&
            m.y > top + y - 4 &&
            m.y - 40 < top + y + h + 4,
        )
      ctx.globalAlpha = dark
      const panes = [
        [84, 41, 5, 5],
        [36, 58, 5, 5],
        [76, 75, 10, 11],
        [96, 77, 5, 5],
        [56, 81, 5, 5],
      ]
      for (const [x, y, w, h] of panes)
        if (!hides(x, y, w, h)) ctx.drawImage(house.art, x, y, w, h, left + x, top + y, w, h)
      ctx.globalCompositeOperation = 'lighter'
      for (const [i, [x, y, r]] of [
        [86, 43, 20],
        [38, 60, 20],
        [81, 80, 34],
        [98, 79, 20],
        [58, 83, 16],
      ].entries())
        if (!hides(panes[i][0], panes[i][1], panes[i][2], panes[i][3]))
          ctx.drawImage(glow, left + x - r, top + y - r, r * 2, r * 2)
      ctx.globalAlpha = dark * 0.45
      ctx.drawImage(glow, home.x - 34, home.y - 6, 116, 30)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
    }
    ctx.restore()
    if (weather.fog) {
      // Fog is cloud at ground level: the farther away a thing is, the more droplets hide it.
      const cx = hero.x - cam.x,
        cy = hero.y - cam.y - 12,
        mist = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(W, H) * 0.62)
      // Fog only scatters the light there is, so it is as dim and as blue as the hour.
      const pale = [226, 233, 236].map((c, i) => Math.round(c * (0.35 + 0.65 * tint[i]))).join(',')
      mist.addColorStop(0, `rgba(${pale},0.1)`)
      mist.addColorStop(0.5, `rgba(${pale},0.5)`)
      mist.addColorStop(1, `rgba(${pale},0.74)`)
      ctx.fillStyle = mist
      ctx.fillRect(0, 0, W, H)
    }
    if (weather.thunder && !still) {
      // A stroke of lightning every few seconds: two quick flickers, then dark again.
      const slot = Math.floor(clock / 6),
        at = slot * 6 + 1 + ((slot * 7919) % 400) / 100,
        dt = clock - at
      const flash =
        dt < 0 || dt > 0.5 ? 0 : dt < 0.07 ? 1 : dt < 0.15 ? 0.15 : dt < 0.22 ? 0.75 : 1.5 - dt * 3
      if (flash > 0 && (slot * 31) % 5 < 3) {
        ctx.fillStyle = `rgba(240,244,255,${(0.6 * flash).toFixed(2)})`
        ctx.fillRect(0, 0, W, H)
      }
    }

    ctx.save()
    ctx.translate(-cam.x, -cam.y)
    function label(x: number, y: number, text: string, quiet = false) {
      ctx.font = '14px "Jersey 10", monospace'
      const w = Math.ceil(ctx.measureText(text).width) + 14
      box(x - w / 2, y - 12, w, 17, quiet ? '#202b43c8' : '#202b43')
      box(x - w / 2 + 1, y - 11, w - 2, 15, quiet ? '#344261a8' : '#344261')
      ctx.fillStyle = quiet ? '#e9e6d2' : '#fffae1'
      ctx.textAlign = 'center'
      ctx.fillText(text, x, y + 1)
      return w
    }
    const above = (s: Specimen) => {
      const p = where.get(s.id)
      if (!p) return { x: s.x, y: s.y - 30 }
      const h = p.art.height * p.scale
      return { x: s.x, y: p.y - (s.kind === 'tree' ? h * 0.6 : h + 3) - 6 }
    }
    if (hover) {
      const familiar = g.team.some((m) => m.id === hover?.id)
      const labelText = familiar ? 'Practice · ' + targetName(hover) : targetName(hover)
      label(
        hover.x,
        hover.y - (hover.id === 'airship' ? 66 : hover.id === 'home' ? 92 : hover.id === 'sign' ? 31 : 43),
        labelText,
      )
    } else if (hoverSpec && hoverSpec !== nearSpec) {
      const p = above(hoverSpec)
      label(p.x, p.y, specimenName(living, hoverSpec))
    }
    for (const mark of marks) mark()
    prompt = undefined
    if (nearSpec && !hover) {
      const p = above(nearSpec),
        w = label(p.x, p.y, specimenName(living, nearSpec))
      prompt = { x: p.x, y: p.y - 3.5, w, h: 17, s: nearSpec }
    }
    ctx.restore()
  }
  function frame(ms: number) {
    const real = Math.min(0.25, (ms - last) / 1000),
      dt = Math.min(0.035, real)
    last = ms
    try {
      runFrame(real, dt)
    } finally {
      requestAnimationFrame(frame)
    }
  }
  function runFrame(real: number, dt: number) {
    if (!events.paused()) {
      // One second of walking the world is one game minute.
      owed += real * MINUTES_PER_SECOND
      if (owed >= 1) {
        const minutes = Math.floor(owed)
        owed -= minutes
        events.tick(minutes)
      }
      look()
      // Light changes ease in, so a cloud crossing the Sun does not snap the picture.
      const ease = Math.min(1, dt * 2.5)
      tint = tint.map((c, i) => c + (target.tint[i] - c) * ease)
      grey += (target.grey - grey) * ease
      shadow += (target.shadow - shadow) * ease
      haze += (target.haze - haze) * ease
      if (!events.reduced()) {
        clock += dt
        // Shown at 30 world units a second for each metre a second of flow, so the eye can follow it:
        // faster than life on the map's scale, slower than a game minute.
        for (const q of glints) {
          q.y += flowAt(q.y, q.side / 0.85) * flow * 30 * dt
          if (q.y > halfH + 20) q.y -= halfH * 2 + 40
        }
        // Cloud shadows cover two world units (one metre) a second for each metre a second of wind.
        const push = sky.weather.windSpeed * 2 * dt
        drift.x -= Math.sin(sky.weather.windFrom * RAD) * push
        drift.y += Math.cos(sky.weather.windFrom * RAD) * push
        flutter(dt)
      }
      update(dt)
      draw()
    }
  }
  /** Rebuilds what depends on the date: sprites, the season's ground and the map picture. */
  function refresh() {
    dressed = ''
    look(true)
    draw()
  }
  look(true)
  flutter(0)
  draw()
  requestAnimationFrame(frame)
  window.addEventListener('blur', stop)
  return { stop, keyboard, walkTo, interact, overview: overview.canvas, paths, draw, refresh }
}
