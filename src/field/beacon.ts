/**
 * The valley's events and the things they protect, drawn on the world canvas, plus the arrow at the screen's edge.
 *
 *  - Signs that rise while an event is brewing (see valley.ts): a tall column of smoke over the heath, a pale band of
 *    high water along the Willow Banks, frost glitter in the Reed Pond hollow. They are tall or wide on purpose, so a
 *    player can see them from about a screen away.
 *  - A small arrow at the screen's edge that points to the sign with the distance in metres, hidden when the spot is
 *    on screen. While a moment is on it points back to what the moment is about, if the child has walked away from it.
 *  - The protected things, which are always there in calm weather: beehives on the heath, willow nests on the bank,
 *    willow cuttings by the pond.
 *  - A small mark over a wild kin whose trouble is real right now (the rule that decides the calm).
 * Only draws; the rules live in valley.ts and sim.ts. World units: 1 unit = 0.5 m, north is up.
 */
import './beacon.css'
import { DEFAULT_SEED, DEFAULT_T, surroundingsAt } from '../clash/surroundings'
import { rainSince } from '../living/almanac'
import { river, riverWidth } from '../land'
import type { Game } from '../game'
import { needFor } from './goals'
import { CUTTINGS, FROST_SPOT, HIVE_SKEPS, HOAR, NEST_TREES, hollowHoar, type EventKind } from './places'
import { arrowShown, hushTrail, nextQuestion, noteSeeds, pillShown, type Question } from '../curiosity/trail'
import { hash, paintPlant } from './paint'
import { windToward } from './surfaces'
import { FROZE, traceStage, type Trace, type TraceStage } from './traces'
import { CELL, COLS, ROWS, type Point } from './types'
import type { ViewEnv } from './view'
import { goalPlace } from './words'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
const METRES_PER_UNIT = 0.5
const PLAIN = new Set(['MAIN', 'BODY', 'HTML'])
/** A clear little picture for each sign (white strokes on the badge): flame, water drop, snowflake. */
const KIND_ICON: Record<EventKind, string> = {
  fire: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-10z"/>',
  flood: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
  frost: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9 4.5l3 2.5 3-2.5M9 19.5l3-2.5 3 2.5"/>',
}
const KIND_WORD: Record<EventKind, string> = { fire: 'Smoke', flood: 'High water', frost: 'Frost' }
/** The trail's arrow: a short word for where it points, and a plain pointing hand for its badge. */
const STEP_WORD: Partial<Record<Question['step'], string>> = { shy: 'Shy kin', water: 'River', event: 'Look', grown: 'Look' }
const STEP_ICON = '<path d="M5 12h13M13 6l6 6-6 6"/>'

export interface Thing {
  x: number
  y: number
  paint(ctx: Ctx): void
}

const rect = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}
const blob = (ctx: Ctx, x: number, y: number, rx: number, ry: number, c: string) => {
  ctx.fillStyle = c
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU)
  ctx.fill()
}

// ---- The protected things ----------------------------------------------------------------------------------------

/** A straw beehive (a skep) on a little wooden stand, with two bees circling. */
function paintHive(ctx: Ctx, x: number, y: number, t: number, still: boolean, k: number) {
  blob(ctx, x, y + 1, 9, 3, 'rgba(40,30,16,0.3)')
  rect(ctx, x - 6, y - 3, 12, 3, '#6b4a2a')
  rect(ctx, x - 5, y - 1, 2, 2, '#4a3220')
  rect(ctx, x + 3, y - 1, 2, 2, '#4a3220')
  // The dome in rows of straw coil.
  const rows: [number, string][] = [[12, '#b8832b'], [11, '#d9a441'], [10, '#b8832b'], [8, '#d9a441'], [6, '#b8832b'], [3, '#d9a441']]
  rows.forEach(([w, c], i) => rect(ctx, x - w / 2, y - 6 - i * 2.5, w, 3, c))
  rect(ctx, x - 2, y - 7, 4, 3, '#2a1a0c')
  rect(ctx, x - 2, y - 17, 4, 1, '#f0c86a')
  for (let b = 0; b < 2; b++) {
    const a = still ? b * 3 : t * 3 + k * 2 + b * 3.1
    const bx = x + Math.cos(a) * 9 + (b ? 4 : -4),
      by = y - 11 + Math.sin(a * 1.3) * 5
    rect(ctx, bx, by, 2, 2, '#f2cb3a')
    rect(ctx, bx, by + 1, 1, 1, '#2a1a0c')
    rect(ctx, bx, by - 1, 2, 1, 'rgba(255,255,255,0.7)')
  }
}

/** A young willow with a bird's nest in its fork: long thin leaves hang down. */
function paintWillow(ctx: Ctx, x: number, y: number, t: number, still: boolean, k: number) {
  blob(ctx, x, y + 1, 11, 3.2, 'rgba(30,40,22,0.3)')
  rect(ctx, x - 1.5, y - 16, 3, 16, '#6b4a2a')
  rect(ctx, x - 5, y - 20, 3, 6, '#6b4a2a')
  rect(ctx, x + 2, y - 21, 3, 7, '#6b4a2a')
  blob(ctx, x, y - 24, 11, 6, '#6f9c4a')
  blob(ctx, x - 3, y - 26, 7, 4, '#8dbb62')
  for (let i = -5; i <= 5; i++) {
    const sway = still ? 0 : Math.sin(t * 1.4 + i + k) * 0.8,
      len = 9 + ((i * 7 + k * 3) % 5)
    rect(ctx, x + i * 2 + sway, y - 23, 1, len, i % 2 ? '#7fae58' : '#a3cf6e')
  }
  // The nest: a cup of twigs with two pale eggs.
  blob(ctx, x, y - 14, 6, 3, '#8a6a3a')
  rect(ctx, x - 5, y - 16, 10, 2, '#a98350')
  rect(ctx, x - 2, y - 17, 2, 2, '#e8e4d0')
  rect(ctx, x + 1, y - 17, 2, 2, '#bcd9e0')
}

// ---- What an event left behind (see traces.ts) -----------------------------------------------------------------

/** The ground that burned: black, then with green tips coming up through it, then a patch greener than the rest. */
function paintBurnt(ctx: Ctx, x: Trace, stage: TraceStage, t: number, still: boolean) {
  for (const i of x.cells) {
    const cx = x.origin.x + (i % COLS) * CELL + CELL / 2 + (hash(i, 9) - 0.5) * 6,
      cy = x.origin.y + Math.floor(i / COLS) * CELL + CELL / 2 + (hash(i, 8) - 0.5) * 7,
      // Patches of many sizes, so it reads as one burnt place and not as a grid of spots.
      rx = 8 + hash(i, 5) * 7,
      ry = 6 + hash(i, 6) * 4
    if (stage === 'green') blob(ctx, cx, cy, rx, ry, 'rgba(96,168,66,0.4)')
    else {
      blob(ctx, cx, cy, rx, ry, stage === 'ash' ? 'rgba(40,37,42,0.62)' : 'rgba(46,44,42,0.42)')
      if (hash(i, 3) < 0.5) rect(ctx, cx - 5 + hash(i, 4) * 8, cy - 2, 2, 1, 'rgba(206,200,192,0.6)')
      // Burnt stalks still stand here and there.
      if (hash(i, 5) < 0.35) rect(ctx, cx + 3, cy - 4, 1, 5, '#201c20')
    }
    if (stage === 'ash') continue
    const n = stage === 'tips' ? 2 : 4
    for (let k = 0; k < n; k++) {
      const gx = cx - 6 + hash(i, 20 + k) * 12,
        gy = cy - 2 + hash(i, 30 + k) * 6,
        tall = stage === 'tips' ? 3 : 5 + Math.round(hash(i, 40 + k) * 2),
        sway = still || stage === 'tips' ? 0 : Math.round(Math.sin(t * 1.6 + i + k) * 0.7)
      rect(ctx, gx, gy - tall, 1, tall, k % 2 ? '#8fdc52' : '#a9ee6a')
      rect(ctx, gx + 1 + sway, gy - tall - 1, 1, 2, '#c4f58a')
    }
  }
}
/** The ground the river covered: a skin of mud, and a line of twigs where the water stopped. */
function paintSilt(ctx: Ctx, x: Trace, dry: boolean) {
  const wet = new Set(x.cells)
  ctx.globalAlpha = dry ? 0.5 : 1
  for (const i of x.cells) {
    const col = i % COLS,
      row = Math.floor(i / COLS),
      cx = x.origin.x + col * CELL + CELL / 2,
      cy = x.origin.y + row * CELL + CELL / 2
    blob(ctx, cx, cy, 10.5, 8, 'rgba(122,92,58,0.4)')
    if (hash(i, 7) < 0.4) rect(ctx, cx - 4, cy + 1, 4, 1, dry ? 'rgba(78,56,34,0.7)' : 'rgba(226,206,168,0.6)')
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dx,
        r = row + dy
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || wet.has(r * COLS + c)) continue
      for (let k = 0; k < 2; k++) {
        const along = (hash(i, 50 + k + dx * 3 + dy) - 0.5) * 14,
          px = cx + dx * 9 + (dx ? 0 : along),
          py = cy + dy * 9 + (dy ? 0 : along)
        rect(ctx, px - 3, py, 5, 1, '#6b4a2a')
        rect(ctx, px, py - 1, 3, 1, '#8a6238')
      }
    }
  }
  ctx.globalAlpha = 1
}

// ---- The signs ---------------------------------------------------------------------------------------------------

/** How tall the smoke column stands (taller than a screen, so it shows from well away when seen from the north). */
const SMOKE_HEIGHT = 560

/** A column of smoke that rises from `at` and leans the way the wind blows. */
function paintSmoke(ctx: Ctx, at: Point, wind: Point, speed: number, t: number, still: boolean) {
  const N = 48
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < N; i++) {
      const a = still ? i / N : (t * 0.08 + i / N) % 1
      const rise = a * SMOKE_HEIGHT
      const lean = (30 + speed * 26) * a ** 1.5
      const x = at.x + wind.x * lean + Math.sin(a * 11 + i * 1.7) * (2 + 6 * a),
        y = at.y - rise + wind.y * lean * 0.5
      const rx = 9 + 26 * a,
        ry = 8 + 22 * a
      ctx.globalAlpha = 0.92 * (1 - a) ** 0.6
      // A dark edge under a pale puff, so the column stands out from dark heath and from bright grass alike.
      if (pass === 0) blob(ctx, x + 2, y + 2, rx + 2, ry + 2, '#2c2a36')
      else {
        const g = Math.round(150 + 95 * a)
        blob(ctx, x, y, rx, ry, a < 0.12 ? '#5a5258' : `rgb(${g + 6},${g},${g - 8})`)
      }
    }
  ctx.globalAlpha = 1
  // A few embers glow at the foot of it.
  for (let i = 0; i < 6; i++) {
    const f = still ? 1 : 0.5 + 0.5 * Math.sin(t * 7 + i * 2.1)
    rect(ctx, at.x - 12 + i * 5 + hash(i, 3) * 4, at.y - 3 - hash(i, 9) * 4, 3, 3, f > 0.55 ? '#ffb340' : '#e8602a')
  }
}

const bandEdge = (y: number) => river(y) + riverWidth(y) - 2
const bandWide = (at: Point, y: number, t: number, still: boolean) => 14 + 20 * Math.exp(-(((y - at.y) / 150) ** 2)) + (still ? 0 : Math.sin(t * 1.3 + y * 0.07) * 1.6)
const BAND = 330

/** A pale band of high water along the east bank, widest at the spot, with a little current in it. */
function paintBand(ctx: Ctx, at: Point, t: number, still: boolean) {
  const y0 = at.y - BAND,
    y1 = at.y + BAND
  ctx.beginPath()
  ctx.moveTo(bandEdge(y0), y0)
  for (let y = y0; y <= y1; y += 6) ctx.lineTo(bandEdge(y) + bandWide(at, y, t, still), y)
  for (let y = y1; y >= y0; y -= 6) ctx.lineTo(bandEdge(y), y)
  ctx.closePath()
  ctx.fillStyle = 'rgba(190,226,242,0.78)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 2
  ctx.stroke()
  // Streaks of current, running downstream (south).
  for (let i = 0; i < 34; i++) {
    const y = y0 + (((hash(i, 21) * (y1 - y0) + (still ? 0 : t * 14)) % (y1 - y0)) + (y1 - y0)) % (y1 - y0)
    rect(ctx, bandEdge(y) + 4 + hash(i, 5) * Math.max(2, bandWide(at, y, t, still) - 9), y, 1 + hash(i, 6) * 2, 6, 'rgba(255,255,255,0.85)')
  }
}
/** Glints on the high water, drawn above the trees so the band can be seen from well away through the canopy. */
function paintGlints(ctx: Ctx, at: Point, t: number, still: boolean) {
  for (let i = 0; i < 60; i++) {
    const y = at.y - BAND + hash(i, 61) * 2 * BAND,
      x = bandEdge(y) + 2 + hash(i, 62) * bandWide(at, y, t, still)
    const wink = still ? 0.8 : Math.max(0, Math.sin(t * (1 + hash(i, 63)) + hash(i, 64) * TAU))
    if (wink < 0.3) continue
    const s = i % 5 === 0 ? 4 : 2
    ctx.globalAlpha = Math.min(1, wink + 0.2)
    rect(ctx, x - s, y, s * 2 + 1, 1, '#ffffff')
    rect(ctx, x, y - s, 1, s * 2 + 1, '#ffffff')
  }
  ctx.globalAlpha = 1
}

/** A soft pale wash over the hollow, so the ground there looks white with frost. */
function paintFrostWash(ctx: Ctx) {
  for (let k = 0; k < 4; k++) blob(ctx, HOAR.x, HOAR.y, HOAR.rx - k * 26, HOAR.ry - k * 17, 'rgba(214,236,250,0.14)')
}
/** Frost glitter: little stars that wink on and off over the hollow, drawn above the night's dimming. */
function paintGlitter(ctx: Ctx, c: Point, t: number, still: boolean) {
  for (let i = 0; i < 110; i++) {
    const a = hash(i, 40) * TAU,
      r = Math.sqrt(hash(i, 41))
    const x = c.x + Math.cos(a) * r * 140,
      y = c.y + Math.sin(a) * r * 88
    const wink = still ? 0.8 : Math.max(0, Math.sin(t * (1.1 + hash(i, 42)) + hash(i, 43) * TAU))
    if (wink < 0.25) continue
    const s = i % 7 === 0 ? 4 : i % 3 === 0 ? 3 : 2
    ctx.globalAlpha = Math.min(1, wink + 0.15)
    rect(ctx, x - s, y, s * 2 + 1, 1, '#eaf8ff')
    rect(ctx, x, y - s, 1, s * 2 + 1, '#eaf8ff')
    rect(ctx, x - 1, y - 1, 3, 3, '#ffffff')
  }
  ctx.globalAlpha = 1
}

// ---- The view ----------------------------------------------------------------------------------------------------

export interface BeaconHooks {
  game: Game
  canvas: HTMLCanvasElement
  parent: HTMLElement
  reduced(): boolean
  /** Where the lead kin stands beside the hero, so that the arrow does not lie over it. */
  partner?(): Point
  /** The friends in the line, and the names that stand on the ground now, for the same reason. */
  friends?(): Point[]
  names?(): { x: number; y: number; w: number; h: number }[]
}

/** A box in css pixels. */
type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>

/** A wild kin that can be in trouble (the world passes the ones it shows). */
export interface WildKin extends Point {
  id: string
}

/**
 * What the arrow at the edge keeps off round a pair of feet, in drawn units. Round the child there is room for the
 * friend who sits against them or comes running: on a phone the edge is near.
 */
const BY_HERO = { side: 48, up: 50, down: 18 },
  BY_LABEL = { side: 80, up: 72, down: 40 },
  BY_KIN = { side: 20, up: 44, down: 6 }

export function createBeacons(h: BeaconHooks) {
  const g = h.game
  const arrow = document.createElement('div')
  arrow.className = 'valley-arrow'
  arrow.hidden = true
  arrow.setAttribute('role', 'status')
  arrow.innerHTML = '<i></i><b aria-hidden="true"></b><span></span>'
  h.parent.append(arrow)
  const label = arrow.querySelector('span')!
  const pointer = arrow.querySelector('i') as HTMLElement
  const badge = arrow.querySelector('b') as HTMLElement
  let placed: Point | null = null,
    placedAt = 0
  let skyAt = { minute: -1, wind: { x: 1, y: 0 }, speed: 0 }
  /** Whether a box on screen has nothing but the world under it (no button, chip or card) and touches none of `keep`. */
  function clear(x: number, y: number, w: number, hh: number, keep: Box[]): boolean {
    if (keep.some((b) => x < b.right && x + w > b.left && y < b.bottom && y + hh > b.top)) return false
    for (const [px, py] of [[x + 3, y + 3], [x + w - 3, y + 3], [x + 3, y + hh - 3], [x + w - 3, y + hh - 3], [x + w / 2, y + hh / 2], ...[0.25, 0.5, 0.75].flatMap((k) => [[x + w * k, y + 3], [x + w * k, y + hh - 3]])])
      for (const el of document.elementsFromPoint(px, py)) if (el !== arrow && el !== h.canvas && !PLAIN.has(el.tagName)) return false
    return true
  }
  /** Boxes on screen for the hero and the kin out, and for the moment's own lines (a pointer goes through those, so `clear` cannot feel them). */
  function keepOff(env: ViewEnv, r: DOMRect, k: number): Box[] {
    const kin = g.moment ? g.moment.units.map((u) => u.pos) : g.team.length && h.partner ? [h.partner(), ...(h.friends?.() ?? [])] : []
    const folk = [g.position, ...kin].map((p, i) => {
      const x = r.left + (p.x - env.cam.x) * k,
        y = r.top + (p.y - env.cam.y) * k,
        // In a moment "Look closer" stands close round the hero.
        by = i ? BY_KIN : g.moment ? BY_LABEL : BY_HERO
      return { left: x - by.side * k, right: x + by.side * k, top: y - by.up * k, bottom: y + by.down * k }
    })
    const lines = g.moment ? [...document.querySelectorAll('.km-top > :not([hidden])')].map((el) => el.getBoundingClientRect()) : []
    return [...folk, ...lines]
  }
  /** The names on the ground, as boxes on screen. */
  const named = (env: ViewEnv, r: DOMRect, k: number): Box[] =>
    (g.moment ? [] : (h.names?.() ?? [])).map((b) => {
      const left = r.left + (b.x - env.cam.x) * k,
        top = r.top + (b.y - env.cam.y) * k
      return { left, top, right: left + b.w * k, bottom: top + b.h * k }
    })
  const brewing = () => g.valley?.brewing ?? null
  const clock = () => ({ t: g.living?.t ?? DEFAULT_T, seed: g.living?.seed ?? DEFAULT_SEED })
  const moment = () => !!g.moment

  /** The wind at the spot, cached for a game minute. */
  function windHere(at: Point) {
    const { t, seed } = clock()
    const minute = Math.floor(t)
    if (skyAt.minute !== minute) {
      const sky = surroundingsAt(at, t, seed).sky
      skyAt = { minute, wind: windToward(sky), speed: sky.windSpeed }
    }
    return skyAt
  }
  const inView = (env: ViewEnv, p: Point, pad: number) => p.x > env.cam.x - pad && p.x < env.cam.x + env.w + pad && p.y > env.cam.y - pad && p.y < env.cam.y + env.h + pad

  /** The hollow's own frost under a foot at `p`. The world adds it to the white on the ground (see `hollowHoar`). */
  const hoar = (p: Point): number => hollowHoar(g.valley, g.moment?.goal.kind === 'frost', p, clock().t)

  /** Every protected thing that is near enough to be on screen, as depth-sorted things. */
  function things(env: ViewEnv): Thing[] {
    const out: Thing[] = []
    const still = h.reduced()
    HIVE_SKEPS.forEach((p, k) => inView(env, p, 40) && out.push({ x: p.x, y: p.y, paint: (c) => paintHive(c, p.x, p.y, env.wall, still, k) }))
    NEST_TREES.forEach((p, k) => inView(env, p, 50) && out.push({ x: p.x, y: p.y, paint: (c) => paintWillow(c, p.x, p.y, env.wall, still, k) }))
    // While a frost night is on, the moment draws the cuttings itself, with their thermometers.
    if (!(g.moment?.goal.kind === 'frost')) {
      const night = g.valley?.traces?.find((x) => x.kind === 'frost')
      const stage = night ? traceStage(night, clock().t) : null
      const cold = { temp: 4, spray: 0, hurt: 0, cover: 0, lost: false }
      CUTTINGS.forEach((p, k) => {
        if (!inView(env, p, 30)) return
        const look = { ...cold, at: p, lost: !!stage && night!.cells.includes(FROZE + k), cover: stage === 'covers' && night!.cells.includes(k) ? 60 : 0 }
        out.push({ x: p.x, y: p.y, paint: (c) => paintPlant(c, look, env.wall, still, k) })
      })
    }
    return out
  }

  /** Under the kin: what past events left on the ground, the band of high water and the white wash of frost. */
  function ground(ctx: Ctx, env: ViewEnv) {
    for (const x of g.valley?.traces ?? []) {
      const stage = traceStage(x, clock().t)
      if (!stage || !inView(env, { x: x.origin.x + 192, y: x.origin.y + 192 }, 200)) continue
      if (x.kind === 'frost') continue // drawn with the cuttings
      if (stage === 'mud' || stage === 'dry') paintSilt(ctx, x, stage === 'dry')
      else paintBurnt(ctx, x, stage, env.wall, h.reduced())
    }
    const b = brewing()
    if (!b || moment()) return
    if (b.kind === 'flood' && inView(env, b.at, 380)) paintBand(ctx, b.at, env.wall, h.reduced())
    if (b.kind === 'frost' && inView(env, FROST_SPOT, 220)) paintFrostWash(ctx)
  }
  /** Over the kin: the smoke. */
  function air(ctx: Ctx, env: ViewEnv) {
    const b = brewing()
    if (!b || moment() || b.kind !== 'fire') return
    // The column is tall, so it shows when its foot is up to that far below the top of the screen, and leans in from the side.
    if (b.at.x < env.cam.x - 260 || b.at.x > env.cam.x + env.w + 260 || b.at.y < env.cam.y - 30 || b.at.y > env.cam.y + env.h + SMOKE_HEIGHT) return
    const w = windHere(b.at)
    paintSmoke(ctx, b.at, w.wind, w.speed, env.wall, h.reduced())
  }

  const needCache = new Map<string, { minute: number; need: boolean }>()
  /** Whether this wild kin is really in trouble now: the same rule that decides the calm (needFor). */
  function troubled(p: WildKin): boolean {
    const { t, seed } = clock()
    const minute = Math.floor(t),
      key = p.id + ':' + Math.round(p.x / 40) + ':' + Math.round(p.y / 40)
    const hit = needCache.get(key)
    if (hit && hit.minute === minute) return hit.need
    const sky = surroundingsAt(p, t, seed).sky
    const need = needFor(sky, sky.rain > 0 || rainSince(minute, seed, 6) >= 0.3) !== null
    needCache.set(key, { minute, need })
    return need
  }

  /** Over everything (not dimmed by the hour): frost glitter and the marks over wild kin in trouble. */
  function top(ctx: Ctx, env: ViewEnv, wilds: WildKin[]) {
    if (moment()) return
    const b = brewing()
    if (b?.kind === 'flood' && inView(env, b.at, 380)) paintGlints(ctx, b.at, env.wall, h.reduced())
    if (b?.kind === 'frost' && inView(env, FROST_SPOT, 220)) paintGlitter(ctx, HOAR, env.wall, h.reduced())
    for (const p of wilds) {
      if (!inView(env, p, 90) || !troubled(p)) continue
      const bob = h.reduced() ? 0 : Math.round(Math.sin(env.wall * 3 + p.x) * 1.5)
      const x = Math.round(p.x),
        y = Math.round(p.y) - 42 + bob
      rect(ctx, x - 8, y - 14, 16, 16, '#16203a')
      rect(ctx, x - 7, y - 13, 14, 14, '#ffd566')
      rect(ctx, x - 1, y - 11, 3, 6, '#16203a')
      rect(ctx, x - 1, y - 3, 3, 2, '#16203a')
      rect(ctx, x - 2, y + 2, 5, 2, '#16203a')
      rect(ctx, x - 1, y + 4, 3, 2, '#16203a')
    }
  }

  /** The goal pill, kept in step with the trail each frame: it shows, hides and changes its words here. */
  let asked: { at: number; q: Question } | null = null
  function question(now: number): Question {
    if (!asked || now - asked.at > 400) asked = { at: now, q: nextQuestion(g, g.position) }
    return asked.q
  }
  function pill(now: number, q: Question) {
    const root = document.querySelector('#hud .location')
    if (!root) return
    let el = root.querySelector<HTMLElement>('button.goal')
    if (!pillShown(g, now)) {
      el?.remove()
      return
    }
    if (!el) {
      el = document.createElement('button')
      el.className = 'goal'
      el.dataset.do = 'quest'
      el.innerHTML = '<i></i>'
      el.append(document.createTextNode(q.text))
      root.insertBefore(el, root.querySelector('.chips'))
    }
    const text = el.childNodes[1]
    if (text && text.textContent !== q.text) text.textContent = q.text
  }

  /** Each frame: place the arrow at the screen's edge toward what the moment is about, a brewing event, or else the trail's next place, when it is off screen. */
  function update(env: ViewEnv) {
    const tick = performance.now()
    noteSeeds(g, tick)
    const welcome = document.body.classList.contains('celebrating')
    if (welcome) hushTrail(tick)
    const q = question(tick)
    pill(tick, q)
    const b = brewing()
    const trail = !b && arrowShown(g, tick) && q.target ? q : null
    const m = g.moment,
      about = m && !m.over ? goalPlace(m) : null
    const aim: { at: Point; key: string; word: string; icon: string } | null = m
      ? about && { ...about, ...(m.goal.kind === 'calm' ? { key: 'trail-calm', icon: STEP_ICON } : { key: m.goal.kind, icon: KIND_ICON[m.goal.kind] }) }
      : b
      ? { at: b.at, key: b.kind, word: KIND_WORD[b.kind], icon: KIND_ICON[b.kind] }
      : trail
        ? { at: trail.target!, key: 'trail-' + trail.step, word: trail.word ?? STEP_WORD[trail.step] ?? 'Go', icon: STEP_ICON }
        : null
    // (Once a moment is over its card stays up for a while: nothing is pointed at then.)
    if (!aim || welcome || (!m && document.body.classList.contains('in-moment'))) {
      arrow.hidden = true
      placed = null
      return
    }
    const r = h.canvas.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return
    const k = r.width / env.w
    const sx = r.left + (aim.at.x - env.cam.x) * k,
      sy = r.top + (aim.at.y - env.cam.y) * k
    // The sign is tall: the spot counts as on screen once its foot is well inside the view.
    const pad = 24
    if (sx > r.left + pad && sx < r.right - pad && sy > r.top + pad && sy < r.bottom - pad) {
      arrow.hidden = true
      placed = null
      return
    }
    const hero = g.position
    const metres = Math.round((Math.hypot(aim.at.x - hero.x, aim.at.y - hero.y) * METRES_PER_UNIT) / 10) * 10
    const text = `${aim.word} ${metres} m`
    if (label.textContent !== text) label.textContent = text
    if (arrow.dataset.kind !== aim.key) badge.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="#fff" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${aim.icon}</svg>`
    arrow.dataset.kind = aim.key
    arrow.setAttribute('aria-label', `${aim.word}, ${metres} metres away`)
    arrow.hidden = false
    // Sit on the screen's edge in the direction of the spot, on a free place (clear of the buttons and chips).
    const w = arrow.offsetWidth || 120,
      hh = arrow.offsetHeight || 28
    const cx0 = r.left + r.width / 2,
      cy0 = r.top + r.height / 2
    const inset = 10
    const half = { x: r.width / 2 - inset - w / 2, y: r.height / 2 - inset - hh / 2 }
    const k2 = Math.max(Math.abs(sx - cx0) / half.x, Math.abs(sy - cy0) / half.y, 1e-6)
    const ideal = { x: cx0 + (sx - cx0) / k2, y: cy0 + (sy - cy0) / k2 }
    const now = performance.now()
    if (now - placedAt > 250 || !placed) {
      placedAt = now
      // The free place on the screen's edge nearest the ideal one: the whole edge is tried, nearest first.
      const ring: Point[] = []
      for (let x = -half.x; x <= half.x; x += 16) ring.push({ x: cx0 + x, y: cy0 - half.y }, { x: cx0 + x, y: cy0 + half.y })
      for (let y = -half.y; y <= half.y; y += 16) ring.push({ x: cx0 - half.x, y: cy0 + y }, { x: cx0 + half.x, y: cy0 + y })
      ring.sort((p, q) => Math.hypot(p.x - ideal.x, p.y - ideal.y) - Math.hypot(q.x - ideal.x, q.y - ideal.y))
      const folk = keepOff(env, r, k),
        fits = (c: Point, keep: Box[]) => clear(c.x - w / 2, c.y - hh / 2, w, hh, keep),
        free = (keep: Box[]) => ring.find((c) => fits(c, keep)),
        all = [...folk, ...named(env, r, k)],
        off = (c: Point) => Math.hypot(c.x - ideal.x, c.y - ideal.y),
        // The window or the words may have changed their size since, and with them the edge it stands along.
        edge = (c: Point) => {
          const x = Math.abs(c.x - cx0) - half.x,
            y = Math.abs(c.y - cy0) - half.y
          return Math.abs(Math.max(x, y)) <= 2
        }
      // On a phone there may be no such place left. Better over a name than over a face, and over that than over a button.
      const pick = free(all) ?? free(folk) ?? free([]) ?? ideal
      // Names come and go as the child walks. Where it is will do for as long as that is nearly as good.
      if (!placed || !edge(placed) || off(placed) > off(pick) + 40 || !fits(placed, all)) placed = pick
    }
    const cx = placed!.x,
      cy = placed!.y
    arrow.style.left = `${Math.round(cx - w / 2)}px`
    arrow.style.top = `${Math.round(cy - hh / 2)}px`
    // The little triangle turns toward the spot, from the middle of the screen.
    const ang = Math.atan2(sy - (r.top + r.height / 2), sx - (r.left + r.width / 2))
    pointer.style.transform = `rotate(${ang}rad)`
  }

  return { things, ground, air, top, update, troubled, hoar, get arrow() { return arrow } }
}

export type BeaconView = ReturnType<typeof createBeacons>
