// Drawing for the air itself: warm columns, lifting air, geese, clouds, rain, the rainbow, mist, the mooring
// ring and the people on the dock. Each picture is made from the same numbers air.ts uses for the boost, so
// what a child sees is what the ship feels.
import { painter, rng, type Ctx } from '../art/pixel'
import { stir } from '../stir'
import {
  type Point,
  type Puff,
  type Ridge,
  type Shower,
  type Thermal,
  SUN_ELEVATION,
  BOW_RADIUS,
  thermalCentre,
} from './air'

const clamp = (x: number, l: number, h: number) => Math.max(l, Math.min(x, h))
// The air fades in after a takeoff, so each picture multiplies its own strengths into the one already set (`base`).

export function bird(ctx: Ctx, x: number, y: number, flap: number, color = '#27304e', size = 1) {
  const { line, box } = painter(ctx)
  const w = Math.round(flap * 2.6 * size)
  const s = Math.round(4 * size)
  line(x - s, y - w, x, y + 1, color)
  line(x + s, y - w, x, y + 1, color)
  box(x - 1, y, 2, 2 * size, color)
}

/** Warm air rising: a soft glowing column that leans downwind, shimmer lines, up arrows and birds circling in it. */
export function drawThermal(ctx: Ctx, th: Thermal, wind: number, t: number, strength = 1) {
  const { box, line } = painter(ctx)
  const height = th.base - th.top
  const base = ctx.globalAlpha
  ctx.save()
  // The column itself: a warm, faint glow so the whole shape reads at a glance.
  for (let y = th.top; y <= th.base; y += 3) {
    const along = (th.base - y) / height
    const cx = thermalCentre(th, y, wind)
    const r = th.radius * (0.75 + 0.5 * along)
    const edge = Math.sin(Math.PI * clamp(along, 0.02, 0.98))
    ctx.globalAlpha = base * 0.26 * edge * strength
    box(cx - r, y, r * 2, 3, '#ffcf6a')
    ctx.globalAlpha = base * 0.8 * edge * strength
    box(cx - r, y, 3, 3, '#fff0b0')
    box(cx + r - 3, y, 3, 3, '#fff0b0')
  }
  // Up arrows stream up the middle, so the direction is plain.
  for (let k = 0; k < 4; k++) {
    const rise = (t * 28 + k * (height / 4)) % height
    const y = th.base - rise
    const cx = thermalCentre(th, y, wind)
    ctx.globalAlpha = base * Math.sin(Math.PI * clamp(rise / height, 0.02, 0.98)) * strength
    line(cx - 7, y + 5, cx, y - 3, '#fffbe0', 3)
    line(cx + 7, y + 5, cx, y - 3, '#fffbe0', 3)
    line(cx - 7, y + 12, cx, y + 4, '#ffe9a0', 3)
    line(cx + 7, y + 12, cx, y + 4, '#ffe9a0', 3)
  }
  ctx.globalAlpha = base * strength
  // Birds circle on the spot and climb with the air, wings still: they are not flapping.
  for (let k = 0; k < 5; k++) {
    const rise = (((t * 9 + k * 31) % 130) / 130) * (height - 50) + 25
    const a = t * 1.5 + k * 1.26
    const y = th.base - rise
    const cx = thermalCentre(th, y, wind) + Math.cos(a) * th.radius * 0.62
    bird(ctx, cx, y + Math.sin(a) * 5, 0.5 + Math.sin(t * 0.9 + k) * 0.1, '#1d2440', 1.7)
  }
  ctx.restore()
}

/** Wind forced up a cliff: pale chevrons climbing the windward face. */
export function drawRidge(ctx: Ctx, r: Ridge, strength: number, t: number) {
  const { line } = painter(ctx)
  const height = r.bottom - r.top
  const base = ctx.globalAlpha
  ctx.save()
  for (let k = 0; k < 5; k++) {
    const out = 6 + k * 7
    const speed = 22 + strength * 3
    for (let j = 0; j < 3; j++) {
      const rise = (t * speed + j * (height / 3) + k * 13) % height
      const y = r.bottom - rise
      const x = r.face + r.side * (out + Math.sin(rise * 0.05) * 2)
      ctx.globalAlpha = base * 0.5 * Math.sin(Math.PI * clamp(rise / height, 0.02, 0.98)) * (1 - k * 0.12)
      line(x - 3, y + 3, x, y - 1, '#f2fdff', 2)
      line(x + 3, y + 3, x, y - 1, '#f2fdff', 2)
    }
  }
  ctx.restore()
}

/** A V of geese, with the slipstream pocket behind them shimmering. */
export function drawGeese(ctx: Ctx, f: { x: number; y: number; birds: Point[] }, t: number, near: boolean) {
  const { line } = painter(ctx)
  ctx.save()
  ctx.globalAlpha *= near ? 0.5 : 0.22
  for (let k = 0; k < 4; k++) {
    const behind = 14 + ((t * 24 + k * 18) % 72)
    for (const s of [-1, 1]) line(f.x - behind, f.y + s * behind * 0.3, f.x - behind - 7, f.y + s * behind * 0.3, '#fffbe0')
  }
  ctx.restore()
  f.birds.forEach((b, i) => bird(ctx, b.x, b.y, Math.sin(t * 5 + i * 0.7) * 0.5 + 0.4, '#2b3350'))
}

/** A cloud. Its near side goes thin when the ship is `inside`, so the ship's outline always shows. */
export function drawPuff(ctx: Ctx, p: Puff, front: boolean, inside = 0) {
  const { oval } = painter(ctx)
  ctx.save()
  ctx.globalAlpha *= front ? 0.55 - 0.3 * inside : 0.95
  const lobes = [
    [0, 0, 1, 1],
    [-0.55, 0.12, 0.62, 0.7],
    [0.55, 0.1, 0.66, 0.72],
    [-0.2, -0.38, 0.55, 0.62],
    [0.25, -0.3, 0.5, 0.58],
  ]
  for (const [i, shade] of ['#c9dcf2', '#e2eefb', '#ffffff'].entries())
    for (const [dx, dy, sx, sy] of lobes)
      oval(p.x + dx * p.rx, p.y + dy * p.ry - i * 3, p.rx * sx * (1 - i * 0.07), p.ry * sy * (1 - i * 0.08), shade)
  ctx.restore()
}

/** A shower: a grey cloud with falling streaks under it. */
export function drawShower(ctx: Ctx, s: Shower, t: number) {
  const { oval, line } = painter(ctx)
  const rand = rng(331 + Math.round(s.x))
  for (const [dx, dy, r] of [
    [0, -38, 34],
    [-30, -32, 24],
    [32, -34, 26],
    [10, -46, 24],
  ])
    for (const [i, c] of ['#7f8ba8', '#9ba8c4', '#b9c4dc'].entries())
      oval(s.x + dx, s.y + dy - i * 2, r, r * 0.52, c)
  const base = ctx.globalAlpha
  ctx.save()
  for (let i = 0; i < 26; i++) {
    const x = s.x - 40 + rand(80),
      speed = 70 + rand(40)
    const y = s.y - 30 + ((t * speed + rand(120)) % 130)
    ctx.globalAlpha = base * 0.65 * (1 - Math.max(0, (y - s.y - 40) / 60))
    line(x, y, x - 2, y + 7, '#dff2ff')
  }
  ctx.restore()
}

const bands = ['#ff5a4f', '#ff9a3c', '#ffe45a', '#6ed36a', '#4bb4ee', '#5a6cdc', '#a063d8']
/**
 * The primary bow, drawn on the pixel canvas: a circle about the antisolar point, which sits opposite the Sun
 * on the screen. The Sun's own position is passed in so the two always agree. Red is on the outside.
 */
export function drawBow(ctx: Ctx, W: number, H: number, sun: Point, strength: number) {
  if (strength <= 0.01) return
  const { box } = painter(ctx)
  const horizon = H * 0.52
  const cx = W - sun.x
  // The bow is 42 degrees from the antisolar point, which sits as far below the horizon as the Sun is above
  // it. At 28 degrees that puts the centre 28/42 of a radius down and the top a third of a radius above.
  const R = clamp(Math.min(W * 0.46, H * 0.42), 90, 200)
  const cy = horizon + R * (SUN_ELEVATION / BOW_RADIUS)
  ctx.save()
  ctx.globalAlpha = 0.72 * strength
  bands.forEach((c, i) => {
    const r = R - i * 3.4
    const steps = Math.ceil(r * 4)
    for (let k = 0; k <= steps; k++) {
      const a = Math.PI + (k / steps) * Math.PI
      const x = cx + Math.cos(a) * r,
        y = cy + Math.sin(a) * r
      if (y > horizon + 4) continue
      box(x, y, 3, 3, c)
    }
  })
  ctx.restore()
}

export interface Bead {
  x: number
  y: number
  r: number
  life: number
  slide: number
}
/** Water drops from a cloud or the mist of takeoff, beading on the view and running down slowly. */
export function stepBeads(beads: Bead[], level: number, w: number, h: number, dt: number, reduced: boolean, rand: (max?: number) => number) {
  if (level > 0.25 && beads.length < 70 && rand() < level * dt * 60)
    beads.push({ x: rand(w), y: rand(h * 0.9), r: 3 + rand(5), life: 1, slide: 6 + rand(14) })
  for (const b of beads) {
    b.life -= dt * (level > 0.2 ? 0.12 : 0.55)
    if (!reduced) b.y += b.slide * dt * (b.r > 5 ? 1.4 : 0.5)
  }
  for (let i = beads.length - 1; i >= 0; i--) if (beads[i].life <= 0) beads.splice(i, 1)
}
export function drawMist(screen: Ctx, w: number, h: number, level: number, beads: Bead[]) {
  if (level > 0.01) {
    screen.fillStyle = `rgba(238,247,255,${(level * 0.82).toFixed(3)})`
    screen.fillRect(0, 0, w, h)
    const g = screen.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, Math.max(w, h) * 0.7)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(1, `rgba(255,255,255,${(level * 0.35).toFixed(3)})`)
    screen.fillStyle = g
    screen.fillRect(0, 0, w, h)
  }
  for (const b of beads) {
    const a = clamp(b.life, 0, 1)
    screen.fillStyle = `rgba(200,228,250,${(0.3 * a).toFixed(3)})`
    screen.beginPath()
    screen.ellipse(b.x, b.y, b.r, b.r * 1.15, 0, 0, Math.PI * 2)
    screen.fill()
    screen.strokeStyle = `rgba(255,255,255,${(0.75 * a).toFixed(3)})`
    screen.lineWidth = 2
    screen.stroke()
    screen.fillStyle = `rgba(255,255,255,${(0.95 * a).toFixed(3)})`
    screen.fillRect(b.x - b.r * 0.45, b.y - b.r * 0.55, Math.max(2, b.r * 0.35), Math.max(2, b.r * 0.35))
  }
}

/** Mixes two '#rrggbb' colours, `k` of the way from the first to the second. */
export function blend(a: string, b: string, k: number) {
  const at = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
  return '#' + [0, 1, 2].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k).toString(16).padStart(2, '0')).join('')
}
/**
 * The glowing ring at a dock. `lit` brightens as the ship comes near. `state` flashes it after a bump. `hot` is how
 * much too fast the ship is coming (0 to 1): the ring turns amber and shakes, and says so without a word.
 */
export function drawRing(
  ctx: Ctx,
  x: number,
  y: number,
  lit: number,
  t: number,
  state: 'idle' | 'ok' | 'bump',
  hot = 0,
  still = false,
) {
  const { oval, box } = painter(ctx)
  const pulse = 0.5 + 0.5 * Math.sin(t * 3)
  const color = state === 'bump' ? '#ff9a5a' : state === 'ok' ? '#9efcaf' : blend('#ffe27a', '#ff7a3a', hot)
  if (!still) x += Math.sin(t * 34) * 2.4 * Math.max(0, hot - 0.25)
  const ry = 25 + lit * 3
  ctx.save()
  ctx.globalAlpha = 0.14 + 0.16 * lit + 0.06 * pulse
  oval(x, y, 20 + lit * 6, ry + 6, color)
  ctx.globalAlpha = 0.5 + 0.35 * lit
  for (let j = -ry; j <= ry; j += 1) {
    const s = Math.round(10 * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)))
    box(x - s - 2, y + j, 3, 1, '#2b2850')
    box(x + s, y + j, 3, 1, '#2b2850')
  }
  ctx.globalAlpha = 0.9
  for (let j = -ry; j <= ry; j += 1) {
    const s = Math.round(10 * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)))
    box(x - s - 1, y + j, 2, 1, color)
    box(x + s, y + j, 2, 1, color)
  }
  box(x - 9, y - ry - 1, 19, 2, color)
  box(x - 9, y + ry, 19, 2, color)
  ctx.restore()
}

/** A wind sock: it stands out downwind, so the pilot can read which way to face. */
export function drawWindsock(ctx: Ctx, x: number, y: number, wind: number, t: number) {
  const { box, line } = painter(ctx)
  const dir = Math.sign(wind) || 1
  const lift = clamp(Math.abs(wind) / 8, 0.15, 1)
  box(x, y - 22, 2, 24, '#3a2f4a')
  box(x - 1, y - 24, 4, 2, '#e6b35a')
  for (let k = 0; k < 4; k++) {
    const u = k * 5 * dir
    const sag = (1 - lift) * k * 3
    const flutter = Math.sin(t * 6 + k) * 0.8
    const h = 7 - k * 1.4
    box(x + 2 + (dir > 0 ? u : u - 5), y - 22 + sag + flutter, 5, h, k % 2 ? '#fff7ec' : '#ff7a3c')
  }
  line(x + 1, y - 23, x + 1, y - 24, '#3a2f4a')
}

/**
 * The jetty at an island's dock, with lamps that light in turn and a small crew. As the ship comes in they beckon with
 * one arm. When it comes in too fast (`stop`, 0 to 1) they cross both arms overhead. An island nobody can reach yet
 * has no crew out (`crew` false).
 */
export function drawJetty(
  ctx: Ctx,
  island: Point,
  side: number,
  lamps: number,
  cheer: number,
  t: number,
  signal: { beckon: number; stop: number } = { beckon: 0, stop: 0 },
  crew = true,
) {
  const { box, oval } = painter(ctx)
  const deckY = island.y - 20
  const from = island.x + side * 66
  const to = island.x + side * 100
  const left = Math.min(from, to),
    width = Math.abs(to - from)
  box(left, deckY, width, 3, '#2a2340')
  box(left, deckY - 1, width, 2, '#d7a064')
  for (let x = left + 3; x < left + width; x += 6) box(x, deckY, 1, 2, '#8a5632')
  for (const x of [from + side * 6, to - side * 6]) box(x - 1, deckY + 3, 3, 26, '#4b3040')
  box(left + width * 0.5 - 1, deckY + 3, 3, 24, '#4b3040')
  // Lamp posts at the outer end and the inner end light one after the other.
  for (const [k, x] of [to - side * 3, from + side * 3].entries()) {
    const on = lamps > k * 0.45
    box(x, deckY - 18, 2, 18, '#3a2b3f')
    if (on) {
      ctx.save()
      // A lamp's flame leaps a little on a note it answers (src/stir).
      ctx.globalAlpha = 0.28 + 0.14 * stir.glow('flame', Math.round(island.x * 3 + k * 11), 0.5)
      oval(x + 1, deckY - 20, 15, 15, '#ffe27a')
      ctx.restore()
    }
    box(x - 2, deckY - 23, 6, 6, '#2a2340')
    box(x - 1, deckY - 22, 4, 4, on ? '#fff0a8' : '#5c5472')
  }
  if (!crew) return
  // The crew: three small people. They hop and wave when the ship is tied up.
  const mid = (from + to) / 2
  for (let k = 0; k < 3; k++) {
    const x = Math.round(mid - side * 12 + k * -side * 8)
    const hop = cheer > 0.01 ? Math.round(Math.abs(Math.sin(t * 9 + k * 1.7)) * 4 * cheer) : 0
    const y = deckY - 1 - hop
    const body = ['#d94b4b', '#3d86d6', '#58b05a'][k]
    box(x, y - 7, 4, 6, body)
    box(x, y - 11, 4, 4, '#f4c08a')
    box(x, y - 12, 4, 1, '#4a3030')
    box(x, y - 1, 1, 2, '#2a2340')
    box(x + 3, y - 1, 1, 2, '#2a2340')
    if (cheer > 0.01) {
      box(x - 2, y - 11 - Math.round(cheer * 2), 1, 5, '#f4c08a')
      box(x + 5, y - 11 - Math.round(cheer * 2), 1, 5, '#f4c08a')
    } else if (signal.stop > 0.35) {
      // Both arms cross over the head and open again, all three together.
      const shut = Math.sin(t * 7) > -0.2
      for (let a = 0; a < 7; a++) {
        const inward = shut ? a * 0.95 : a * 0.2
        box(x - 2 + inward, y - 9 - a, 1, 1, '#ffffff')
        box(x + 5 - inward, y - 9 - a, 1, 1, '#ffffff')
      }
      box(x - 1, y - 8, 1, 2, '#f4c08a')
      box(x + 4, y - 8, 1, 2, '#f4c08a')
    } else if (signal.beckon > 0.05) {
      // One arm, slowly: this way.
      const up = Math.sin(t * 2.6 + k * 0.5) > 0 ? 3 : 0
      const out = side > 0 ? x + 4 : x - 1
      box(out, y - 8 - up, 1, 3 + up, '#f4c08a')
      box(out + side, y - 9 - up, 2, 2, '#f4c08a')
      box(side > 0 ? x - 1 : x + 4, y - 7, 1, 4, '#f4c08a')
    } else {
      box(x - 1, y - 7, 1, 4, '#f4c08a')
      box(x + 4, y - 7, 1, 4, '#f4c08a')
    }
  }
}

export interface Streak {
  x: number
  y: number
  length: number
}
/** One wake of white dashes behind the ship. */
export function drawWake(ctx: Ctx, parts: { x: number; y: number; life: number }[]) {
  const { box } = painter(ctx)
  ctx.save()
  for (const p of parts) {
    ctx.globalAlpha = clamp(p.life, 0, 1) * 0.7
    const s = p.life > 0.6 ? 3 : 2
    box(p.x, p.y, s, 1, '#ffffff')
    if (p.life > 0.3) box(p.x + 1, p.y - 1, 1, 3, '#fffbe0')
  }
  ctx.restore()
}

/** Dandelion seeds in the air: a white parachute over a dark seed, fading in as each leaves and out as it is lost. */
export function drawTufts(ctx: Ctx, tufts: readonly { x: number; y: number; age: number; life: number; spin: number }[]) {
  const { box } = painter(ctx)
  ctx.save()
  for (const s of tufts) {
    ctx.globalAlpha = clamp(Math.min(s.age * 6, (s.life - s.age) / 1.5), 0, 1)
    const tilt = Math.sin(s.spin + s.age * 3) > 0 ? 1 : 0,
      x = Math.round(s.x) + tilt,
      y = Math.round(s.y)
    // A soft blue edge first, so a white parachute still shows against a white cloud.
    box(x - 3, y - 4, 7, 3, '#2f558040')
    box(x - 2, y - 4, 1, 1, '#ffffff')
    box(x + 2, y - 4, 1, 1, '#ffffff')
    box(x - 2, y - 3, 5, 1, '#ffffff')
    box(x - 1, y - 2, 3, 1, '#f6f3e2')
    box(Math.round(s.x), y - 1, 1, 1, '#d8cfae')
    box(Math.round(s.x), y, 1, 1, '#5d452e')
  }
  ctx.restore()
}

/** Three colours for the small figure at the bow, taken from the kin's own picture. */
export interface CrewLook {
  body: string
  light: string
  trim: string
}
const SPRIG: CrewLook = { body: '#58b548', light: '#f3e2b4', trim: '#2f8a3c' }
export function crewLook(sprite: HTMLCanvasElement | null): CrewLook {
  if (!sprite) return SPRIG
  try {
    const data = sprite.getContext('2d')!.getImageData(0, 0, sprite.width, sprite.height).data
    const count = new Map<number, number>()
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2]
      // Not the clear background and not the dark outline.
      if (data[i + 3] < 200 || r + g + b < 170) continue
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
      count.set(key, (count.get(key) ?? 0) + 1)
    }
    const top = [...count.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([key]) => [((key >> 10) & 31) << 3, ((key >> 5) & 31) << 3, (key & 31) << 3])
    if (!top.length) return SPRIG
    const hex = (c: number[]) => '#' + c.map((v) => Math.min(255, v + 4).toString(16).padStart(2, '0')).join('')
    const apart = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
    const sum = (c: number[]) => c[0] + c[1] + c[2]
    const body = top[0]
    const light = top.reduce((best, c) => (sum(c) > sum(best) ? c : best), body)
    const trim = top.find((c) => apart(c, body) > 70 && apart(c, light) > 70) ?? body.map((v) => Math.round(v * 0.62))
    return { body: hex(body), light: hex(light), trim: hex(trim) }
  } catch {
    return SPRIG
  }
}

/**
 * The lead kin on the prow, holding a dandelion clock out ahead. Ship coordinates, bow to the right: the caller
 * has already turned the ship. `hop` is its jump (0 to 1), `lean` how hard the air is streaming past (0 to 1) and
 * `head` how full the clock is (0 just blown, 1 ready), which fills tuft by tuft. `brace` leans the kin back when
 * the ship is coming in too fast.
 */
export function drawCrew(ctx: Ctx, look: CrewLook, s: { hop: number; lean: number; head: number; t: number; brace?: number }) {
  const { box } = painter(ctx)
  const ink = '#1d2140'
  const up = Math.round(Math.sin(clamp(s.hop, 0, 1) * Math.PI) * 5)
  const brace = Math.round((s.brace ?? 0) * 3)
  const x = 12 - brace,
    y = 3 - up
  // Two tall ears, swept back by the air and fluttering at the tips.
  const back = Math.round(s.lean * 2) - (brace ? 1 : 0),
    flap = s.lean > 0.2 && Math.sin(s.t * 14) > 0 ? 1 : 0
  for (const e of [1, 4]) {
    box(x + e - back - 1, y - 1, 3, 3, ink)
    box(x + e - back + (e === 1 ? -flap : 0), y - 1, 1, 1, look.trim)
    box(x + e - back, y, 1, 1, look.trim)
    box(x + e, y + 1, 1, 1, look.trim)
  }
  // Head and body with a dark edge, so it reads against the hull and against the sky.
  box(x - 1, y + 2, 8, 5, ink)
  box(x, y + 6, 6, 3, ink)
  box(x, y + 2, 6, 4, look.body)
  box(x + 1, y + 6, 4, 2, look.body)
  box(x + 3, y + 4, 3, 2, look.light)
  box(x + 2, y + 7, 2, 1, look.light)
  box(x + 4, y + 3, 1, 2, ink)
  // Feet on the deck, or tucked up in a jump.
  if (!up) {
    box(x + 1, y + 9, 1, 1, ink)
    box(x + 4, y + 9, 1, 1, ink)
  }
  // Arms thrown up in a jump. Otherwise one holds the stalk.
  if (up) {
    box(x - 2, y + 1, 1, 3, ink)
    box(x - 1, y + 1, 1, 2, look.body)
    box(x + 7, y + 1, 1, 3, ink)
    box(x + 6, y + 1, 1, 2, look.body)
  }
  // The clock on its stalk, held out ahead of the bow.
  const cx = x + 11,
    cy = y + 2
  // Braced, its eye goes wide.
  if (brace) box(x + 4, y + 2, 2, 3, ink)
  box(x + 6, y + 6, 2, 1, look.body)
  box(x + 8, y + 5, 1, 1, '#3f7d33')
  box(x + 9, y + 4, 1, 1, '#3f7d33')
  box(x + 10, y + 3, 1, 1, '#3f7d33')
  if (s.head >= 1) {
    box(cx - 2, cy - 2, 5, 5, '#2f558050')
    box(cx - 1, cy - 2, 3, 5, '#ffffff')
    box(cx - 2, cy - 1, 5, 3, '#ffffff')
    box(cx, cy, 1, 1, '#d9d0a8')
  } else {
    box(cx, cy, 1, 2, '#d9d0a8')
    const grown = Math.floor(s.head * tuftSpots.length)
    for (let k = 0; k < grown; k++) box(cx + tuftSpots[k][0], cy + tuftSpots[k][1], 1, 1, '#ffffff')
  }
}
/** The order the tufts of a head come back in, from the stalk outward. */
const tuftSpots = [
  [0, -1],
  [-1, 0],
  [1, 0],
  [-1, -1],
  [1, -1],
  [0, 1],
  [0, -2],
  [-2, 0],
  [2, 0],
  [-1, 1],
  [1, 1],
  [-2, -1],
  [2, -1],
  [-1, -2],
  [1, -2],
]

/** The on-screen stick: a ring where the finger went down and a knob where it is now. */
export function drawStick(screen: Ctx, a: Point, b: Point, active: boolean) {
  const r = 58
  const dx = b.x - a.x,
    dy = b.y - a.y
  const d = Math.hypot(dx, dy)
  const k = d > r ? r / d : 1
  screen.save()
  screen.globalAlpha = active ? 0.9 : 0.5
  screen.lineWidth = 6
  screen.strokeStyle = 'rgba(30,38,72,0.5)'
  screen.beginPath()
  screen.arc(a.x, a.y, r, 0, Math.PI * 2)
  screen.stroke()
  screen.lineWidth = 4
  screen.strokeStyle = '#fff8d5'
  screen.beginPath()
  screen.arc(a.x, a.y, r, 0, Math.PI * 2)
  screen.stroke()
  screen.fillStyle = 'rgba(30,38,72,0.55)'
  screen.beginPath()
  screen.arc(a.x + dx * k, a.y + dy * k, 32, 0, Math.PI * 2)
  screen.fill()
  screen.fillStyle = '#ffe076'
  screen.beginPath()
  screen.arc(a.x + dx * k, a.y + dy * k, 27, 0, Math.PI * 2)
  screen.fill()
  screen.restore()
}

/** A sweeping beam of light, from a lamp, as a wide soft wedge. `turn` runs 0 (west) through 0.25 (up) to 0.5 (east). */
export function drawBeam(ctx: Ctx, lamp: Point, turn: number, glow: number) {
  const { shape, oval } = painter(ctx)
  const a = Math.PI * (1 - 2 * turn)
  const L = 1200
  ctx.save()
  for (const [w, c, alpha] of [
    [0.3, '#fff6b8', 0.2],
    [0.17, '#fffbd8', 0.3],
    [0.07, '#ffffff', 0.45],
  ] as const) {
    ctx.globalAlpha = alpha * glow
    const p = (ang: number) => [lamp.x + Math.cos(ang) * L, lamp.y - Math.sin(ang) * L]
    shape(c, lamp.x, lamp.y, ...p(a - w), ...p(a + w))
  }
  ctx.restore()
  lampGlow(ctx, lamp, glow, oval)
}
export function lampGlow(ctx: Ctx, lamp: Point, glow: number, oval = painter(ctx).oval) {
  if (glow <= 0.01) return
  ctx.save()
  ctx.globalAlpha = 0.25 * glow
  oval(lamp.x, lamp.y, 22 * glow + 3, 22 * glow + 3, '#fff0a0')
  ctx.globalAlpha = 0.6 * glow
  oval(lamp.x, lamp.y, 9 * glow + 2, 9 * glow + 2, '#fffbe0')
  ctx.restore()
}
