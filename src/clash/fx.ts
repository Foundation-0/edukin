/**
 * The animation queue for battles in the valley. `play` takes the Outcome's events and shows them one after
 * another on the world canvas, in world coordinates, while the view keeps input locked. Every move is drawn
 * from where its power really comes from (the river, a tree, the Sun's own direction) to its target.
 *
 * The drawing is stateless: each frame is a function of the event's progress, so nothing has to be stored,
 * and the events themselves are plain data from the rules.
 */
import type { Element, FxEvent, Point, SourceKind, Who } from './types'
import type { Scene, Unit } from './scene'
import { sizeOf } from './stage'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
const ease = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const hash = (n: number) => {
  const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453
  return s - Math.floor(s)
}
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const chest = (p: Point): Point => ({ x: p.x, y: p.y - 15 })

/** What the world around the ring is doing, for animations that follow the Sun, the wind and the slope. */
export interface FxEnv {
  /** Unit vector on the ground pointing toward the Sun (east is +x, north is -y). */
  sun: Point
  sunUp: boolean
  /** Unit vector the wind blows toward. */
  wind: Point
  windSpeed: number
  stormy: boolean
  wet: boolean
  night: boolean
  downhill(p: Point): Point
  reduced: boolean
  /** The hour's light as a multiply colour, eased halfway to white. Solid effect colours take it; glows do not. */
  light: [number, number, number]
  /** The part of the world on screen above the panel, so words and sky sources never land off the edge. */
  view: { x0: number; y0: number; x1: number; y1: number }
}

export const COLOR: Record<Element, string> = {
  leaf: '#6ccf5c',
  fire: '#ff8a3a',
  water: '#4fb8ff',
  spark: '#ffe14d',
  earth: '#b08a5a',
  sky: '#c9a8ff',
}
const SKY_SOURCES: SourceKind[] = ['sun', 'storm', 'moon', 'stars', 'wind', 'rain', 'cold', 'mist']

interface Job {
  ev: FxEvent
  t: number
  dur: number
  seed: number
  started: boolean
  x0?: number
  y0?: number
}
interface Floater {
  x: number
  y: number
  text: string
  color: string
  age: number
  /** Text height in world units. */
  size: number
  /** Damage numbers bounce; words just rise. */
  bounce: boolean
  life: number
}

export interface Fx {
  busy(): boolean
  /** Plays the events in order, then calls `done`. Events are never dropped. */
  play(events: FxEvent[], done?: () => void): void
  update(dt: number, env: FxEnv): void
  draw(ctx: Ctx, env: FxEnv): void
  /** The walk in progress, for the buttons to follow it. */
  walking(): Who | null
  /** Jumps to the end of everything queued (tests, or leaving the battle). */
  finishNow(env: FxEnv): void
}

export function createFx(scene: Scene, on: { event?: (ev: FxEvent) => void } = {}): Fx {
  const queue: Job[] = []
  const after: (() => void)[] = []
  let cur: Job | null = null
  let floaters: Floater[] = []
  let lastElement: Element = 'sky'
  let nextSeed = 1

  const unit = (w: Who): Unit | undefined => scene.units.get(w)
  const duration = (ev: FxEvent, env: FxEnv) => {
    const k = env.reduced ? 0.6 : 1
    switch (ev.kind) {
      case 'walk':
        return clamp(dist(ev.from, ev.to) / 75, 0.3, 0.9) * k
      case 'move':
        return (ev.boosted && ev.source ? 1.5 : 1.2) * k
      case 'combo':
        return 2.2 * k
      case 'hit':
        return 0.75 * k
      case 'heal':
        return 0.75 * k
      case 'dazzle':
        return 0.85 * k
      case 'faint':
        return 1.0 * k
      case 'end':
        return (ev.result === 'won' ? 1.7 : 1.0) * k
    }
  }
  const resetTilt = (u?: Unit) => {
    if (!u) return
    u.sx = u.sy = 1
    u.rot = 0
    u.lift = 0
    u.glow = 0
    u.flash = 0
  }
  const face = (u: Unit | undefined, towards: Point) => {
    if (u && Math.abs(towards.x - u.x) > 1) u.face = towards.x > u.x ? 1 : -1
  }

  function start(job: Job) {
    const ev = job.ev
    on.event?.(ev)
    if (ev.kind === 'move') lastElement = ev.element
    if (ev.kind === 'hit') {
      const u = unit(ev.target)
      if (u) {
        u.hpTarget = Math.max(0, u.hpTarget - ev.amount)
        const top = u.y - sizeOf(u).h * 0.9 - 26
        if (ev.amount > 0) {
          floaters.push({ x: u.x, y: top, text: String(ev.amount), color: '#ff5a4a', age: 0, size: 34 + Math.min(16, ev.amount), bounce: true, life: 1.5 })
          if (ev.blocked > 0) floaters.push({ x: u.x, y: top - 34, text: 'Blocked!', color: '#8fd2ff', age: -0.25, size: 24, bounce: false, life: 1.3 })
        } else
          floaters.push({
            x: u.x,
            y: top,
            text: ev.missed ? 'Missed!' : ev.blocked > 0 ? 'Blocked!' : 'No damage',
            color: '#8fd2ff',
            age: 0,
            size: 30,
            bounce: true,
            life: 1.4,
          })
      }
    }
    if (ev.kind === 'heal') {
      const u = unit(ev.who)
      if (u) {
        u.hpTarget = Math.min(u.max, u.hpTarget + ev.amount)
        floaters.push({ x: u.x, y: u.y - sizeOf(u).h * 0.9 - 26, text: '+' + ev.amount, color: '#7be07a', age: 0, size: 34, bounce: true, life: 1.4 })
      }
    }
    if (ev.kind === 'move') face(unit(ev.by), ev.to)
    if (ev.kind === 'combo') for (const id of ev.actors) face(unit(id), ev.to)
  }

  function tick(job: Job, p: number, env: FxEnv) {
    const ev = job.ev,
      calm = env.reduced ? 0.4 : 1
    switch (ev.kind) {
      case 'walk': {
        const u = unit(ev.who)
        if (!u) return
        const e = ease(p),
          d = dist(ev.from, ev.to)
        u.x = lerp(ev.from.x, ev.to.x, e)
        u.y = lerp(ev.from.y, ev.to.y, e)
        face(u, ev.to)
        const hops = Math.max(1, Math.round(d / 16))
        u.lift = Math.abs(Math.sin(p * hops * Math.PI)) * 3.2 * calm
        u.sy = 1 + 0.06 * Math.sin(p * hops * TAU) * calm
        break
      }
      case 'move': {
        const u = unit(ev.by)
        if (!u) return
        const lead = ev.boosted && ev.source ? 0.25 : 0.12
        u.sx = u.sy = 1
        u.lift = 0
        u.glow = ev.boosted && p < lead + 0.2 ? Math.sin(Math.PI * clamp(p / (lead + 0.2))) * 0.8 : 0
        if (p < lead) {
          // Crouch before the spring.
          u.sy = 1 - 0.16 * Math.sin(Math.PI * clamp(p / lead)) * calm
          u.sx = 1 + 0.1 * Math.sin(Math.PI * clamp(p / lead)) * calm
        } else if (p < lead + 0.16) u.lift = 11 * Math.sin(Math.PI * clamp((p - lead) / 0.16)) * calm
        if (p > 0.85 && ev.boosted) u.lift = 8 * Math.sin(Math.PI * clamp((p - 0.85) / 0.15)) * calm
        break
      }
      case 'combo': {
        const dash = ev.id === 'team-up'
        ev.actors.forEach((id, i) => {
          const u = unit(id)
          if (!u) return
          if (dash) {
            // Both dash in together toward the target and back.
            const f = ev.from[i] ?? { x: u.x, y: u.y },
              k = Math.sin(Math.PI * clamp(p / 0.6)) * 0.55
            u.x = lerp(f.x, ev.to.x, k)
            u.y = lerp(f.y, ev.to.y, k)
            u.lift = Math.abs(Math.sin(p * 9)) * 4 * (1 - p)
          }
        })
        for (const id of ev.actors) {
          const u = unit(id)
          if (!u) continue
          u.lift = p < 0.3 ? 12 * Math.sin(Math.PI * clamp(p / 0.3)) * calm : p > 0.85 ? 8 * Math.sin(Math.PI * clamp((p - 0.85) / 0.15)) * calm : 0
          u.glow = Math.sin(Math.PI * clamp(p / 0.75)) * 0.9
          u.sy = p < 0.15 ? 1 - 0.14 * Math.sin(Math.PI * clamp(p / 0.15)) : 1
        }
        break
      }
      case 'hit': {
        const u = unit(ev.target)
        if (!u) return
        const k = Math.sin(Math.PI * clamp(p / 0.6)) * (1 - p) * (ev.amount > 0 ? 1 : 0.3) * calm
        u.flash = ev.amount > 0 ? clamp(1 - p * 1.8) : 0
        u.sx = 1 + 0.32 * k
        u.sy = 1 - 0.28 * k
        u.rot = Math.sin(p * 32) * 0.09 * (1 - p) * calm
        break
      }
      case 'heal': {
        const u = unit(ev.who)
        if (!u) return
        u.lift = 5 * Math.sin(Math.PI * clamp(p / 0.5)) * calm
        u.glow = Math.sin(Math.PI * p) * 0.6
        break
      }
      case 'dazzle': {
        const u = unit(ev.who)
        if (u) u.rot = Math.sin(p * 22) * 0.11 * calm
        break
      }
      case 'faint': {
        const u = unit(ev.who)
        if (!u) return
        u.sleep = ease(p)
        u.rot = Math.sin(p * 16) * 0.14 * (1 - p) * calm
        u.hpTarget = 0
        break
      }
      case 'end': {
        if (ev.result === 'won') {
          const f = unit('foe')
          if (!f) return
          f.bar = false
          if (p < 0.3) {
            // A little bow.
            const b = Math.sin(Math.PI * clamp(p / 0.3))
            f.rot = (f.face === 1 ? 1 : -1) * 0.35 * b * calm
            f.sy = 1 - 0.1 * b
          } else {
            f.rot = 0
            f.sy = 1
            const q = (p - 0.3) / 0.7,
              away = job.seed % 2 ? 1 : -1
            const dx = f.x - scene.centre.x,
              dy = f.y - scene.centre.y,
              d = Math.hypot(dx, dy) || 1
            const dir = { x: dx / d || away, y: dy / d }
            // Three hops, away from the team.
            f.lift = Math.abs(Math.sin(q * 3 * Math.PI)) * 9 * calm
            f.face = dir.x > 0 ? 1 : -1
            if (job.x0 === undefined) {
              job.x0 = f.x
              job.y0 = f.y
            }
            f.x = job.x0 + dir.x * 70 * ease(q)
            f.y = job.y0! + dir.y * 40 * ease(q)
            f.alpha = 1 - clamp((q - 0.55) / 0.45)
          }
          scene.ring = 1 - ease(clamp((p - 0.5) / 0.5))
        } else {
          for (const u of scene.units.values()) if (u.who !== 'foe') u.sleep = Math.max(u.sleep, ease(clamp(p / 0.5)))
          scene.ring = 1 - ease(clamp((p - 0.4) / 0.6))
        }
        break
      }
    }
  }

  function finish(job: Job) {
    const ev = job.ev
    switch (ev.kind) {
      case 'walk': {
        const u = unit(ev.who)
        if (u) {
          u.x = ev.to.x
          u.y = ev.to.y
          resetTilt(u)
        }
        break
      }
      case 'move':
        resetTilt(unit(ev.by))
        break
      case 'combo':
        ev.actors.forEach((id, i) => {
          const u = unit(id)
          resetTilt(u)
          if (u && ev.id === 'team-up' && ev.from[i]) (u.x = ev.from[i].x), (u.y = ev.from[i].y)
        })
        break
      case 'hit':
        resetTilt(unit(ev.target))
        break
      case 'heal':
        resetTilt(unit(ev.who))
        break
      case 'dazzle':
        resetTilt(unit(ev.who))
        break
      case 'faint': {
        const u = unit(ev.who)
        if (u) {
          resetTilt(u)
          u.sleep = 1
        }
        break
      }
      case 'end':
        scene.ring = 0
        scene.active = false
        scene.units.clear()
        scene.selected = null
        floaters = []
        break
    }
  }

  const fx: Fx = {
    busy: () => !!cur || queue.length > 0,
    walking: () => (cur && cur.ev.kind === 'walk' ? cur.ev.who : null),
    play(events, done) {
      for (const ev of events) queue.push({ ev, t: 0, dur: 0, seed: nextSeed++, started: false })
      if (done) after.push(done)
      // An empty list still calls back, on the next update.
      if (!events.length && !cur && !queue.length && done) after.splice(after.indexOf(done), 1), done()
    },
    update(dt, env) {
      for (const f of floaters) f.age += dt
      floaters = floaters.filter((f) => f.age < f.life)
      let spent = dt
      // A job ends mid-frame and the next starts with what is left, so a long frame never stalls the queue.
      while (spent >= 0) {
        if (!cur) {
          cur = queue.shift() ?? null
          if (!cur) {
            while (after.length) after.shift()!()
            return
          }
          cur.dur = duration(cur.ev, env)
          cur.started = true
          start(cur)
        }
        const left = cur.dur - cur.t
        if (spent < left) {
          cur.t += spent
          tick(cur, clamp(cur.t / cur.dur), env)
          return
        }
        spent -= left
        cur.t = cur.dur
        tick(cur, 1, env)
        finish(cur)
        cur = null
        if (spent === 0) spent = 1e-6
        if (!queue.length) {
          while (after.length) after.shift()!()
          return
        }
      }
    },
    finishNow(env) {
      let guard = 200
      while ((cur || queue.length) && guard--) fx.update(5, env)
    },
    draw(ctx, env) {
      if (cur) drawJob(ctx, cur, env)
      // Words and numbers are never tinted by the hour: they must read at a glance.
      const calm = env.reduced
      for (const f of floaters) {
        if (f.age < 0) continue
        const q = f.age / f.life
        ctx.save()
        ctx.globalAlpha = clamp((1 - q) * 3.2) * clamp(f.age * 10 + 0.3)
        // A damage number pops in big, bounces twice and settles; then it drifts up and fades.
        const pop = calm || !f.bounce ? 1 : 1 + 0.55 * Math.max(0, 1 - f.age * 5) + 0.12 * Math.sin(Math.min(f.age, 0.7) * 17) * Math.max(0, 1 - f.age * 1.4)
        const hop = calm || !f.bounce ? 0 : Math.abs(Math.sin(Math.min(f.age, 0.5) * 9)) * 16 * Math.max(0, 1 - f.age * 2)
        const y = f.y - f.age * (f.bounce ? 14 : 20) - hop
        ctx.font = `${Math.round(f.size * pop)}px "Jersey 10", monospace`
        ctx.textAlign = 'center'
        ctx.lineJoin = 'round'
        ctx.lineWidth = Math.max(5, f.size * 0.22)
        ctx.strokeStyle = '#16203a'
        ctx.strokeText(f.text, f.x, y)
        ctx.fillStyle = f.color
        ctx.fillText(f.text, f.x, y)
        ctx.restore()
      }
    },
  }

  // ---------- drawing ----------

  function drawJob(raw: Ctx, job: Job, env: FxEnv) {
    const ev = job.ev,
      p = clamp(job.t / job.dur)
    // Solid colours take a light share of the hour's light so the move sits in the scene; glows stay bright.
    const ctx = tinted(raw, env.light)
    raw.save()
    switch (ev.kind) {
      case 'move': {
        const lead = ev.boosted && ev.source ? 0.3 : 0.1,
          flight = clamp((p - lead) / (0.9 - lead))
        const actor = unit(ev.by)
        const origin = chest({ x: actor?.x ?? ev.from.x, y: actor?.y ?? ev.from.y })
        const sky = SKY_SOURCES.includes(ev.sourceKind)
        if (ev.boosted && p < lead + 0.25) drawSourceGlow(raw, ev, clamp(p / (lead + 0.25)), origin, env, job.seed)
        if (p >= lead) {
          const a = ev.source && !sky ? { x: ev.source.x, y: ev.source.y - 4 } : origin
          const to = chest(ev.to)
          // The path the power takes, dotted from where it starts to where it lands, so the eye can follow it.
          if (!sky && ev.element !== 'sky' && !(ev.element === 'spark' && env.stormy)) path(ctx, a, to, flight, COLOR[ev.element], ev.element === 'water' && !!ev.source ? 34 : 20)
          drawMove(ctx, ev.element, ev.sourceKind, a, to, flight, env, job.seed, !!ev.source && !sky)
        }
        break
      }
      case 'combo':
        drawCombo(ctx, ev, p, env, job.seed)
        break
      case 'hit': {
        const u = unit(ev.target)
        if (u && ev.amount > 0) burst(ctx, chest(u), p, COLOR[lastElement], job.seed)
        else if (u && ev.blocked > 0) shieldRing(ctx, chest(u), p)
        break
      }
      case 'heal': {
        const u = unit(ev.who)
        if (u) hearts(ctx, u, p, job.seed)
        break
      }
      case 'dazzle': {
        const u = unit(ev.who)
        if (u) {
          const top = { x: u.x, y: u.y - 40 }
          for (let i = 0; i < 4; i++) {
            const a = p * TAU * 2 + (i / 4) * TAU
            star(ctx, top.x + Math.cos(a) * 13, top.y + Math.sin(a) * 4.5, 4, '#ffe97a', 0.9)
          }
        }
        break
      }
      case 'faint': {
        const u = unit(ev.who)
        if (u)
          for (let i = 0; i < 3; i++) {
            const q = p - i * 0.2
            if (q <= 0) continue
            ctx.globalAlpha = clamp(1.4 - q * 1.4)
            ctx.font = `${12 + i * 4}px "Jersey 10", monospace`
            ctx.fillStyle = '#e8f0ff'
            ctx.strokeStyle = '#16203a'
            ctx.lineWidth = 3
            ctx.strokeText('z', u.x + 10 + i * 6, u.y - 40 - q * 22)
            ctx.fillText('z', u.x + 10 + i * 6, u.y - 40 - q * 22)
          }
        break
      }
      case 'end': {
        const f = unit('foe')
        if (ev.result === 'won' && f && p > 0.25) {
          for (let i = 0; i < 5; i++) {
            const a = hash(i + job.seed) * TAU,
              q = clamp((p - 0.25) * 1.4)
            star(ctx, f.x + Math.cos(a) * 26 * q, f.y - 20 - Math.abs(Math.sin(a)) * 24 * q, 3.5, '#ffe97a', 1 - q)
          }
        }
        break
      }
    }
    raw.restore()
  }

  return fx
}

/** A ctx whose solid colours are multiplied by the light. Gradients (every glow) pass through untouched. */
function tinted(ctx: Ctx, light: [number, number, number]): Ctx {
  if (light.every((c) => c > 0.995)) return ctx
  const cache = new Map<string, string>()
  const mul = (c: string) => {
    let out = cache.get(c)
    if (out) return out
    let r = 0,
      g = 0,
      b = 0,
      a = 1
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c)
    const fn = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(c)
    if (hex) {
      const h = hex[1].length === 3 ? hex[1].replace(/./g, (x) => x + x) : hex[1],
        n = parseInt(h, 16)
      ;[r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]
    } else if (fn) {
      ;[r, g, b] = [+fn[1], +fn[2], +fn[3]]
      a = fn[4] === undefined ? 1 : +fn[4]
    } else return c
    out = `rgba(${Math.round(r * light[0])},${Math.round(g * light[1])},${Math.round(b * light[2])},${a})`
    cache.set(c, out)
    return out
  }
  return new Proxy(ctx, {
    get(target, key) {
      const v = Reflect.get(target, key, target)
      return typeof v === 'function' ? v.bind(target) : v
    },
    set(target, key, value) {
      if ((key === 'fillStyle' || key === 'strokeStyle') && typeof value === 'string') value = mul(value)
      Reflect.set(target, key, value, target)
      return true
    },
  })
}

/** Dots along the path a move will take, fading as the move arrives. */
function path(ctx: Ctx, a: Point, b: Point, q: number, color: string, lift: number) {
  if (q >= 0.98) return
  const n = Math.max(6, Math.round(dist(a, b) / 11))
  for (let i = 1; i < n; i++) {
    const t = i / n
    if (t < q * 0.8) continue
    const pt = curve(a, b, t, lift)
    ctx.globalAlpha = 0.6 * (1 - q)
    ctx.fillStyle = '#16203a'
    ctx.beginPath()
    ctx.arc(pt.x, pt.y + 0.8, 3.6, 0, TAU)
    ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(pt.x, pt.y, 2.8, 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

// ---------- small shapes ----------

function glowAt(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number, flat = 1) {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.translate(x, y)
  ctx.scale(1, flat)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, withAlpha(color, alpha))
  g.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(-r, -r, r * 2, r * 2)
  ctx.restore()
}
function withAlpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${clamp(a).toFixed(3)})`
}
function star(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1) {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2,
      rr = i % 2 ? r * 0.38 : r
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}
function dot(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1) {
  if (alpha <= 0.01 || r <= 0) return
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.globalAlpha = 1
}
function bolt(ctx: Ctx, a: Point, b: Point, seed: number, jag: number, width: number) {
  const n = 9,
    pts: Point[] = [a]
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1,
    nx = -dy / len,
    ny = dx / len
  for (let i = 1; i < n; i++) {
    const o = (hash(seed * 31 + i * 7) - 0.5) * 2 * jag
    pts.push({ x: a.x + (dx * i) / n + nx * o, y: a.y + (dy * i) / n + ny * o })
  }
  pts.push(b)
  const path = () => {
    ctx.beginPath()
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)))
  }
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = 'rgba(120,180,255,0.35)'
  ctx.lineWidth = width * 3.4
  path()
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = '#fff39a'
  ctx.lineWidth = width * 1.5
  path()
  ctx.stroke()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = width * 0.6
  path()
  ctx.stroke()
  ctx.restore()
}
function ripple(ctx: Ctx, at: Point, p: number, color: string, rings = 3, size = 40) {
  for (let i = 0; i < rings; i++) {
    const q = clamp(p * 1.3 - i * 0.2)
    if (q <= 0 || q >= 1) continue
    ctx.globalAlpha = (1 - q) * 0.8
    ctx.strokeStyle = color
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.ellipse(at.x, at.y, 6 + q * size, (6 + q * size) * 0.4, 0, 0, TAU)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}
function burst(ctx: Ctx, at: Point, p: number, color: string, seed: number) {
  const q = ease(clamp(p * 1.2))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + hash(seed + i) * 0.8
    star(ctx, at.x + Math.cos(a) * 40 * q, at.y + Math.sin(a) * 30 * q, 9 - 4 * q, i % 2 ? '#fff6b0' : color, 1 - p)
  }
}
function shieldRing(ctx: Ctx, at: Point, p: number) {
  ctx.globalAlpha = 1 - p
  ctx.strokeStyle = '#9fdcff'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(at.x, at.y, 22 + 14 * p, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha = 1
}
function hearts(ctx: Ctx, u: Unit, p: number, seed: number) {
  for (let i = 0; i < 5; i++) {
    const x = u.x + (hash(seed + i) - 0.5) * 30,
      y = u.y - 8 - p * 38 - hash(seed + i * 3) * 14
    ctx.globalAlpha = 1 - p
    ctx.fillStyle = '#7be07a'
    ctx.fillRect(x - 3, y - 8, 6, 16)
    ctx.fillRect(x - 8, y - 3, 16, 6)
  }
  ctx.globalAlpha = 1
}

export const SOURCE_WORD: Record<SourceKind, string> = {
  river: 'River!',
  rain: 'Rain!',
  plants: 'Plants!',
  flowers: 'Flowers!',
  leaves: 'Leaves!',
  sun: 'Sun!',
  rock: 'Rocks!',
  slope: 'Hill!',
  sand: 'Sand!',
  wind: 'Wind!',
  storm: 'Storm!',
  moon: 'Moon!',
  stars: 'Stars!',
  metal: 'Iron!',
  cold: 'Frost!',
  mist: 'Mist!',
  cave: 'Cave!',
  none: '',
}

/**
 * The power gathering at its source before a boosted move: a big glowing ring where it comes from, a short word
 * floating up from it, and motes drifting to the one who will use it, so the child sees where the power came from.
 * `u` runs 0..1 over the gathering. Drawn on the raw context: glows and words stay bright at night.
 */
function drawSourceGlow(ctx: Ctx, ev: Extract<FxEvent, { kind: 'move' }>, u: number, to: Point, env: FxEnv, seed: number) {
  const color = COLOR[ev.element]
  const target = chest(ev.to)
  const sky = SKY_SOURCES.includes(ev.sourceKind)
  let at: Point | null = ev.source && !sky ? { x: ev.source.x, y: ev.source.y - 3 } : null
  if (sky) at = skyPoint(ev.sourceKind, target, env)
  if (!at) return
  const g = Math.sin(Math.PI * clamp(u * 0.9)),
    flat = sky ? 1 : 0.55
  glowAt(ctx, at.x, at.y, 40 + 18 * g, color, 0.8 * g, flat)
  glowAt(ctx, at.x, at.y, 16, '#ffffff', 0.7 * g, flat)
  // Rings that swell outward from the source.
  ctx.save()
  for (let i = 0; i < 2; i++) {
    const q = clamp(u * 1.5 - i * 0.28)
    if (q <= 0 || q >= 1) continue
    ctx.globalAlpha = (1 - q) * 0.95
    ctx.lineWidth = 5 - 2 * q
    ctx.strokeStyle = '#16203a'
    ctx.beginPath()
    ctx.ellipse(at.x, at.y + 1, 12 + 34 * q, (12 + 34 * q) * flat, 0, 0, TAU)
    ctx.stroke()
    ctx.lineWidth = 3
    ctx.strokeStyle = i ? '#ffffff' : color
    ctx.beginPath()
    ctx.ellipse(at.x, at.y, 12 + 34 * q, (12 + 34 * q) * flat, 0, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
  for (let i = 0; i < 5; i++) {
    const a = hash(seed + i) * TAU,
      r = 10 + ((u * 3 + i * 0.37) % 1) * 26
    star(ctx, at.x + Math.cos(a) * r, at.y - 2 - ((u * 2 + i * 0.3) % 1) * 14, 4.5, '#fff6b0', g)
  }
  // Motes drift from the source to the one who will use it.
  for (let i = 0; i < 7; i++) {
    const q = (u * 2 + i / 7) % 1
    dot(ctx, lerp(at.x, to.x, q), lerp(at.y, to.y, q) - Math.sin(Math.PI * q) * 10, 3, color, g * 0.9)
  }
  // The word: pops in, floats up, fades at the end.
  const word = SOURCE_WORD[ev.sourceKind]
  if (word) {
    const pop = env.reduced ? 1 : 1 + 0.35 * Math.max(0, 1 - u * 6),
      wy = at.y - 24 - u * 18,
      wx = clamp(at.x, env.view.x0 + 46, env.view.x1 - 46)
    ctx.save()
    ctx.globalAlpha = clamp(u * 8) * clamp((1 - u) * 4)
    ctx.font = `${Math.round(30 * pop)}px "Jersey 10", monospace`
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 7
    ctx.strokeStyle = '#16203a'
    ctx.strokeText(word, wx, wy)
    ctx.fillStyle = '#fff8dd'
    ctx.fillText(word, wx, wy)
    ctx.fillStyle = color
    ctx.globalAlpha *= 0.35
    ctx.fillText(word, wx, wy)
    ctx.restore()
  }
}

/** Where a sky-born power starts, high over the target and toward where it really sits. */
function skyPoint(kind: SourceKind, b: Point, env: FxEnv): Point {
  let p: Point
  switch (kind) {
    case 'sun':
      p = { x: b.x + env.sun.x * 75, y: b.y + env.sun.y * 40 - 120 }
      break
    case 'storm':
      p = { x: b.x + 12, y: b.y - 150 }
      break
    case 'moon':
      p = { x: b.x - 36, y: b.y - 110 }
      break
    case 'wind':
      p = { x: b.x - env.wind.x * 80, y: b.y - env.wind.y * 30 - 30 }
      break
    default:
      p = { x: b.x, y: b.y - 120 }
  }
  // Never off the top or the sides of what the child can see.
  return { x: clamp(p.x, env.view.x0 + 40, env.view.x1 - 40), y: clamp(p.y, env.view.y0 + 76, env.view.y1 - 40) }
}

// ---------- one move, by element ----------

function curve(a: Point, b: Point, t: number, lift: number): Point {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - Math.sin(Math.PI * t) * lift }
}

function drawMove(ctx: Ctx, el: Element, kind: SourceKind, a: Point, b: Point, q: number, env: FxEnv, seed: number, fromGround: boolean) {
  if (q <= 0 || q >= 1) return
  const head = ease(clamp(q / 0.8)),
    fade = 1 - clamp((q - 0.85) / 0.15)
  ctx.globalAlpha = fade
  switch (el) {
    case 'water': {
      if (kind === 'rain') {
        for (let i = 0; i < 18; i++) {
          const ox = (hash(seed + i) - 0.5) * 90,
            t = clamp(q * 1.4 - hash(seed + i * 5) * 0.4),
            sx = b.x + ox,
            sy = b.y - 125,
            x = lerp(sx, b.x, t),
            y = lerp(sy, b.y, t)
          ctx.strokeStyle = '#7fcaff'
          ctx.lineWidth = 3.6
          ctx.beginPath()
          ctx.moveTo(x, y - 13)
          ctx.lineTo(x + (b.x - sx) * 0.04, y)
          ctx.stroke()
        }
        ripple(ctx, { x: b.x, y: b.y + 14 }, q, '#bfe9ff', 3, 44)
        break
      }
      const tail = clamp((q - 0.3) / 0.7) * 0.9,
        n = 28,
        arc = fromGround ? 34 : 22
      for (let i = 0; i <= n; i++) {
        const t = lerp(tail, head, i / n)
        if (t <= 0) continue
        const pt = curve(a, b, t, arc)
        const wob = Math.sin(t * 16 + q * 18) * 3.4
        const dx = b.x - a.x,
          dy = b.y - a.y,
          len = Math.hypot(dx, dy) || 1
        const x = pt.x + (-dy / len) * wob,
          y = pt.y + (dx / len) * wob,
          w = 4 + 5.5 * Math.sin(Math.PI * (i / n)) + 0.8
        dot(ctx, x, y + 1, w + 1.6, '#16406e', 0.55)
        dot(ctx, x, y, w, '#3fa4f0')
        dot(ctx, x - 1.2, y - 1.6, w * 0.55, '#a9e0ff')
      }
      for (let i = 0; i < 18; i++) {
        const t = clamp(head - hash(seed + i) * 0.35)
        if (t <= 0) continue
        const pt = curve(a, b, t, arc),
          fall = hash(seed + i * 9) * (q * 14)
        dot(ctx, pt.x + (hash(seed + i * 3) - 0.5) * 30, pt.y + (hash(seed + i * 5) - 0.3) * 14 + fall, 2.6 + hash(i) * 2.2, '#d7f2ff', 0.92)
      }
      break
    }
    case 'leaf': {
      const petals = kind === 'flowers'
      const n = 16
      for (let i = 0; i < n; i++) {
        const t = clamp(q * 1.25 - (i / n) * 0.35)
        if (t <= 0 || t >= 1) continue
        const spin = (1 - t) * 24 + 6,
          ang = t * TAU * 2.2 + (i / n) * TAU
        const pt = curve(a, b, ease(t), 14)
        const x = pt.x + Math.cos(ang) * spin * 0.7,
          y = pt.y + Math.sin(ang) * spin * 0.5
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(ang * 1.4)
        ctx.fillStyle = petals ? (i % 2 ? '#ff9ec7' : '#ffd0e6') : i % 3 ? '#5fc24d' : '#8ad45a'
        ctx.beginPath()
        ctx.ellipse(0, 0, 9, 4.6, 0, 0, TAU)
        ctx.fill()
        ctx.strokeStyle = petals ? '#d8689c' : '#1f5a2c'
        ctx.lineWidth = 1.6
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(-7, 0)
        ctx.lineTo(7, 0)
        ctx.stroke()
        ctx.restore()
      }
      break
    }
    case 'fire': {
      if (kind === 'sun') {
        const o = skyPoint('sun', b, env),
          w = 15 * (1 - 0.6 * ease(clamp(q * 1.4))) * Math.sin(Math.PI * clamp(q * 1.1))
        const dx = b.x - o.x,
          dy = b.y - o.y,
          len = Math.hypot(dx, dy),
          nx = -dy / len,
          ny = dx / len
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const grad = ctx.createLinearGradient(o.x, o.y, b.x, b.y)
        grad.addColorStop(0, 'rgba(255,240,170,0.15)')
        grad.addColorStop(1, 'rgba(255,170,60,0.95)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.moveTo(o.x + nx * w * 1.8, o.y + ny * w * 1.8)
        ctx.lineTo(o.x - nx * w * 1.8, o.y - ny * w * 1.8)
        ctx.lineTo(b.x - nx * w * 0.3, b.y - ny * w * 0.3)
        ctx.lineTo(b.x + nx * w * 0.3, b.y + ny * w * 0.3)
        ctx.fill()
        ctx.restore()
        glowAt(ctx, b.x, b.y, 34 + 10 * Math.sin(q * 20), '#ffb04a', 0.95 * Math.sin(Math.PI * q))
        for (let i = 0; i < 9; i++) {
          const t = (q * 1.6 + i * 0.13) % 1,
            ang = hash(seed + i) * TAU
          ctx.fillStyle = i % 2 ? '#ffd24a' : '#ff7a2a'
          ctx.fillRect(b.x + Math.cos(ang) * 34 * t, b.y + Math.sin(ang) * 22 * t - 18 * t, 4, 4)
        }
        // Heat shimmer: wavering lines over the spot.
        ctx.strokeStyle = 'rgba(255,230,190,0.6)'
        ctx.lineWidth = 2.6
        for (let k = 0; k < 3; k++) {
          ctx.beginPath()
          for (let y = 0; y < 26; y += 2) {
            const x = b.x - 14 + k * 14 + Math.sin(y * 0.5 + q * 22 + k) * 2.4
            y ? ctx.lineTo(x, b.y + 8 - y) : ctx.moveTo(x, b.y + 8)
          }
          ctx.stroke()
        }
        break
      }
      const pt = curve(a, b, head, 20)
      for (let i = 7; i >= 0; i--) {
        const t = clamp(head - i * 0.035),
          s = curve(a, b, t, 20)
        dot(ctx, s.x + (hash(seed + i) - 0.5) * 4, s.y + (hash(seed + i * 3) - 0.5) * 4, 9.5 - i * 0.85, i > 4 ? '#c0461e' : i > 2 ? '#ff7a2a' : '#ffc23a', 1 - i * 0.1)
      }
      dot(ctx, pt.x, pt.y, 7, '#fff1a8')
      for (let i = 0; i < 8; i++) dot(ctx, pt.x + (hash(seed + i * 2) - 0.5) * 30, pt.y + (hash(seed + i) - 0.5) * 20, 2.2, '#ffd24a', 0.85)
      glowAt(ctx, pt.x, pt.y, 36, '#ff8a3a', 0.65)
      break
    }
    case 'earth': {
      const n = 9
      for (let i = 0; i < n; i++) {
        const t0 = hash(seed + i) * 0.22,
          t = clamp((q - t0) / (0.85 - t0))
        if (t <= 0) continue
        const pop = clamp(t / 0.25)
        const roll = ease(clamp((t - 0.2) / 0.8))
        const off = (hash(seed + i * 7) - 0.5) * 34
        const sx = a.x + off * 0.5,
          sy = fromGround ? a.y : a.y + 14,
          ex = b.x + off * 0.3,
          ey = b.y + 14 + (hash(seed + i * 11) - 0.5) * 8
        const x = lerp(sx, ex, roll),
          y = lerp(sy, ey, roll) - Math.sin(Math.PI * pop) * 22 * (1 - roll) - Math.abs(Math.sin(roll * 9)) * 4 * (1 - roll)
        const r = 6 + hash(seed + i * 13) * 4
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(roll * 10 + i)
        ctx.fillStyle = i % 2 ? '#8a6e4a' : '#9a9a92'
        ctx.strokeStyle = '#3a2f26'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(0, 0, r, r * 0.8, 0, 0, TAU)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = 'rgba(255,255,255,0.3)'
        ctx.fillRect(-r * 0.5, -r * 0.5, r * 0.6, 1.4)
        ctx.restore()
        if (roll > 0 && roll < 0.9) dot(ctx, x - (ex - sx) * 0.04, y + 5, 4 + roll * 5, '#c9b48e', 0.35)
      }
      break
    }
    case 'spark': {
      const stormy = kind === 'storm' || env.stormy
      const o = stormy ? skyPoint('storm', b, env) : a
      const slot = Math.floor(q * 14)
      const lit = q > 0.28 && q < 0.82 && slot % 3 !== 2
      if (stormy) {
        ctx.save()
        ctx.globalAlpha = fade * 0.55 * Math.sin(Math.PI * clamp(q * 1.2))
        ctx.fillStyle = '#4a5368'
        for (let i = 0; i < 5; i++) {
          ctx.beginPath()
          ctx.ellipse(o.x - 24 + i * 12, o.y - 6 - (i % 2) * 7, 19, 12, 0, 0, TAU)
          ctx.fill()
        }
        ctx.restore()
      }
      if (lit) {
        bolt(ctx, o, b, seed + slot, 13, 3.1)
        glowAt(ctx, b.x, b.y, 38, '#fff7a8', 0.75)
      } else if (!stormy) {
        glowAt(ctx, a.x, a.y, 26, '#ffe14d', 0.7 * clamp(q * 3))
      }
      if (kind === 'river' || kind === 'rain' || env.wet) ripple(ctx, { x: b.x, y: b.y + 14 }, clamp((q - 0.3) / 0.7), '#cfeaff', 3, 60)
      break
    }
    case 'sky': {
      if (kind === 'moon') {
        glowAt(ctx, b.x - 10, b.y - 70, 66, '#dfe6ff', 0.6 * Math.sin(Math.PI * q))
        ctx.fillStyle = '#f4f1dc'
        ctx.beginPath()
        ctx.arc(b.x - 10, b.y - 70, 14, 0, TAU)
        ctx.fill()
        glowAt(ctx, b.x - 10, b.y - 70, 22, '#ffffff', 0.6 * Math.sin(Math.PI * q))
        ctx.fillStyle = '#243a5a'
        ctx.beginPath()
        ctx.arc(b.x - 5, b.y - 73, 12, 0, TAU)
        ctx.fill()
      }
      if (kind === 'wind') {
        for (let i = 0; i < 9; i++) {
          const t = clamp(q * 1.4 - hash(seed + i) * 0.3)
          if (t <= 0 || t >= 1) continue
          const off = (hash(seed + i * 5) - 0.5) * 50,
            nx = -env.wind.y,
            ny = env.wind.x,
            sx = b.x - env.wind.x * 80 + nx * off,
            sy = b.y - env.wind.y * 40 + ny * off * 0.6 - 8,
            ex = b.x + env.wind.x * 60 + nx * off,
            ey = b.y + env.wind.y * 30 + ny * off * 0.6 - 8
          const x0 = lerp(sx, ex, Math.max(0, t - 0.3)),
            y0 = lerp(sy, ey, Math.max(0, t - 0.3)),
            x1 = lerp(sx, ex, t),
            y1 = lerp(sy, ey, t)
          ctx.strokeStyle = 'rgba(240,248,255,0.95)'
          ctx.lineWidth = 4.2
          ctx.beginPath()
          ctx.moveTo(x0, y0)
          ctx.quadraticCurveTo((x0 + x1) / 2 + ny * 5, (y0 + y1) / 2 - nx * 5 - 4, x1, y1)
          ctx.stroke()
        }
        break
      }
      for (let i = 0; i < 9; i++) {
        const t = clamp(q * 1.3 - hash(seed + i) * 0.35)
        if (t <= 0 || t >= 1) continue
        const sx = b.x + (hash(seed + i * 3) - 0.5) * 70,
          sy = b.y - 110,
          x = lerp(sx, b.x + (hash(seed + i * 7) - 0.5) * 12, ease(t)),
          y = lerp(sy, b.y, ease(t))
        ctx.strokeStyle = 'rgba(225,215,255,0.7)'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(x - (x - sx) * 0.12, y - (y - sy) * 0.12)
        ctx.lineTo(x, y)
        ctx.stroke()
        star(ctx, x, y, 7.5, i % 2 ? '#e9e0ff' : '#b8a0ff')
      }
      break
    }
  }
  ctx.globalAlpha = 1
}

// ---------- combos ----------

export function drawCombo(ctx: Ctx, ev: Extract<FxEvent, { kind: 'combo' }>, p: number, env: FxEnv, seed: number) {
  const b = chest(ev.to),
    q = clamp((p - 0.22) / 0.7),
    fade = 1 - clamp((p - 0.85) / 0.15)
  const mid: Point = ev.from.length
    ? { x: ev.from.reduce((s, f) => s + f.x, 0) / ev.from.length, y: ev.from.reduce((s, f) => s + f.y, 0) / ev.from.length }
    : b
  // The team's glow joins: motes run between them.
  if (p < 0.4)
    for (let i = 0; i < ev.from.length; i++)
      for (let k = 0; k < 4; k++) {
        const t = (p * 3 + k / 4) % 1,
          f = chest(ev.from[i])
        dot(ctx, lerp(f.x, mid.x, t), lerp(f.y, mid.y - 22, t), 2.2, '#fff4b0', 0.9 * (1 - p * 1.8))
      }
  if (q <= 0) return
  ctx.save()
  ctx.globalAlpha = fade
  switch (ev.id) {
    case 'rainbow': {
      // Opposite the Sun: the arc stands on the side away from it, over the target.
      const away = { x: -env.sun.x, y: -env.sun.y },
        cx = b.x + away.x * 16,
        cy = b.y + 34 + away.y * 16,
        perp = { x: 1, y: 0 }
      const reach = ease(clamp(q * 1.15))
      const colors = ['#ff4d4d', '#ff9a3c', '#ffe14d', '#5fd35a', '#4fb8ff', '#6a5cff', '#b45cff']
      colors.forEach((c, i) => {
        const r = 96 - i * 7
        ctx.strokeStyle = c
        ctx.globalAlpha = fade * 0.95
        ctx.lineWidth = 7.4
        ctx.beginPath()
        const steps = 36
        for (let s = 0; s <= steps * reach; s++) {
          const a = Math.PI - (s / steps) * Math.PI
          const u = Math.cos(a) * r,
            h = Math.sin(a) * r * 0.85
          const x = cx + perp.x * u,
            y = cy - h
          s ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
        }
        ctx.stroke()
      })
      for (let i = 0; i < 12; i++) {
        const t = (q * 1.3 + i / 12) % 1
        dot(ctx, lerp(mid.x, b.x, t) + (hash(seed + i) - 0.5) * 20, lerp(mid.y - 14, b.y, t) - Math.sin(Math.PI * t) * 18, 3, '#e6f6ff', 0.9)
      }
      break
    }
    case 'steam': {
      for (let i = 0; i < 16; i++) {
        const t = clamp(q * 1.2 - hash(seed + i) * 0.3)
        if (t <= 0) continue
        const ang = hash(seed + i * 3) * TAU,
          x = b.x + Math.cos(ang) * 40 * t * hash(seed + i * 5),
          y = b.y + 6 - t * 52 - hash(seed + i * 7) * 14 + Math.sin(ang) * 8,
          r = 11 + 22 * t * (0.6 + hash(seed + i * 9))
        dot(ctx, x, y, r, '#f4f6f8', 0.6 * (1 - t * 0.55))
        dot(ctx, x - r * 0.2, y - r * 0.2, r * 0.6, '#ffffff', 0.5 * (1 - t * 0.5))
      }
      ripple(ctx, { x: b.x, y: b.y + 14 }, q, '#ffffff', 3, 64)
      break
    }
    case 'mudslide': {
      const d = env.downhill(b),
        flat = Math.hypot(d.x, d.y) < 0.1,
        dir = flat ? { x: 1, y: 0.2 } : d
      const len = Math.hypot(dir.x, dir.y) || 1,
        ux = dir.x / len,
        uy = dir.y / len,
        start = { x: b.x - ux * 120, y: b.y + 12 - uy * 60 },
        end = { x: b.x + ux * 10, y: b.y + 12 + uy * 6 }
      const t = ease(clamp(q * 1.2)),
        head = { x: lerp(start.x, end.x, t), y: lerp(start.y, end.y, t) }
      ctx.fillStyle = '#6b4a2c'
      ctx.beginPath()
      const nx = -uy,
        ny = ux
      for (let i = 0; i <= 12; i++) {
        const s = i / 12,
          w = 30 * Math.sin(Math.PI * Math.min(1, s * 1.1 + 0.05)) + 4,
          bx = lerp(start.x, head.x, s) + nx * w,
          by = lerp(start.y, head.y, s) + ny * w * 0.45 - Math.sin(s * 9 + q * 14) * 1.5
        i ? ctx.lineTo(bx, by) : ctx.moveTo(bx, by)
      }
      for (let i = 12; i >= 0; i--) {
        const s = i / 12,
          w = 30 * Math.sin(Math.PI * Math.min(1, s * 1.1 + 0.05)) + 4
        ctx.lineTo(lerp(start.x, head.x, s) - nx * w, lerp(start.y, head.y, s) - ny * w * 0.45)
      }
      ctx.fill()
      ctx.fillStyle = '#8c6a44'
      for (let i = 0; i < 10; i++) {
        const s = hash(seed + i) * t
        dot(ctx, lerp(start.x, head.x, s) + (hash(seed + i * 3) - 0.5) * 36, lerp(start.y, head.y, s) - Math.abs(Math.sin(q * 12 + i)) * 12, 4, '#8c6a44')
      }
      break
    }
    case 'storm-spark': {
      for (let k = 0; k < 3; k++) {
        const slot = Math.floor(q * 12) + k
        if (slot % 3 === 0) continue
        bolt(ctx, { x: b.x - 34 + k * 34, y: b.y - 150 }, { x: b.x + (k - 1) * 12, y: b.y + 4 }, seed + slot, 14, 2.9)
      }
      ripple(ctx, { x: b.x, y: b.y + 14 }, clamp((q - 0.2) / 0.8), '#cfeaff', 3, 70)
      glowAt(ctx, b.x, b.y, 52, '#aad4ff', 0.65 * Math.sin(Math.PI * q))
      break
    }
    case 'seed-gale': {
      const turns = 1.6
      for (let i = 0; i < 24; i++) {
        const t = clamp(q * 1.25 - (i / 24) * 0.4)
        if (t <= 0 || t >= 1) continue
        const ang = t * TAU * turns + i,
          r = 12 + t * 42,
          x = b.x + Math.cos(ang) * r + env.wind.x * t * 40,
          y = b.y + 8 - t * 80 + Math.sin(ang) * r * 0.35
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(ang)
        ctx.fillStyle = i % 3 ? '#f1e6b8' : '#e6d89a'
        ctx.strokeStyle = '#6a5a2c'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.ellipse(0, 0, 6.5, 3, 0, 0, TAU)
        ctx.fill()
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(-6, 0)
        ctx.lineTo(-14, -3)
        ctx.stroke()
        ctx.restore()
      }
      break
    }
    case 'lodestone': {
      const pull = ease(clamp(q * 1.2))
      glowAt(ctx, b.x, b.y, 46 + 8 * Math.sin(q * 20), '#c9a8ff', 0.55 + 0.4 * pull)
      glowAt(ctx, b.x, b.y, 18, '#ffffff', 0.75 * pull)
      for (let i = 0; i < 10; i++) {
        const ang = hash(seed + i) * TAU,
          far = 100 + hash(seed + i * 3) * 40,
          t = clamp(pull * 1.3 - hash(seed + i * 5) * 0.3),
          x = lerp(b.x + Math.cos(ang) * far, b.x, t * t),
          y = lerp(b.y + 20 + Math.sin(ang) * far * 0.5, b.y, t * t) - Math.sin(Math.PI * t) * 12
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(t * 8 + i)
        ctx.fillStyle = i % 2 ? '#7d7f8c' : '#5b5d6a'
        ctx.fillRect(-6, -5, 12, 10)
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.fillRect(-6, -5, 12, 3)
        ctx.restore()
      }
      break
    }
    case 'moon-tide': {
      glowAt(ctx, b.x - 10, b.y - 90, 74, '#dfe6ff', 0.55 * Math.sin(Math.PI * q))
      ctx.fillStyle = '#f4f1dc'
      ctx.beginPath()
      ctx.arc(b.x - 10, b.y - 90, 16, 0, TAU)
      ctx.fill()
      glowAt(ctx, b.x - 10, b.y - 90, 26, '#ffffff', 0.7 * Math.sin(Math.PI * q))
      const t = ease(clamp(q * 1.15))
      for (let r = 0; r < 3; r++) {
        const y = b.y + 4 + r * 14,
          xs = lerp(b.x - 130, b.x + 30, clamp(t * 1.15 - r * 0.08))
        ctx.fillStyle = ['#8fd0ff', '#4fa8f0', '#2b7fd0'][r]
        ctx.beginPath()
        ctx.moveTo(b.x - 135, y + 12)
        for (let x = b.x - 135; x <= xs; x += 4) ctx.lineTo(x, y - Math.sin((x - b.x) * 0.14 + q * 10 + r) * 8 - 16 * Math.sin(Math.PI * clamp((x - (b.x - 135)) / 160)))
        ctx.lineTo(xs, y + 12)
        ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'
        ctx.lineWidth = 2.6
        ctx.stroke()
      }
      break
    }
    case 'frost': {
      const g = ease(clamp(q * 1.15)),
        arms = 8
      ctx.strokeStyle = '#e6f7ff'
      ctx.lineWidth = 3.2
      ctx.lineCap = 'round'
      for (let a = 0; a < arms; a++) {
        const ang = (a / arms) * TAU
        const len = 84 * g
        const ex = Math.cos(ang) * len,
          ey = Math.sin(ang) * len * 0.4
        ctx.beginPath()
        ctx.moveTo(b.x, b.y + 14)
        ctx.lineTo(b.x + ex, b.y + 14 + ey)
        ctx.stroke()
        for (const f of [0.35, 0.6, 0.85]) {
          if (g < f) continue
          const bx = b.x + ex * f,
            by = b.y + 14 + ey * f,
            side = 22 * (1 - f * 0.4) * Math.min(1, (g - f) * 5)
          for (const s of [-1, 1]) {
            ctx.beginPath()
            ctx.moveTo(bx, by)
            ctx.lineTo(bx + Math.cos(ang + s * 0.9) * side, by + Math.sin(ang + s * 0.9) * side * 0.4)
            ctx.stroke()
          }
        }
      }
      glowAt(ctx, b.x, b.y + 14, 80, '#bfe9ff', 0.4 * g, 0.4)
      for (let i = 0; i < 10; i++) star(ctx, b.x + (hash(seed + i) - 0.5) * 130 * g, b.y + 4 + (hash(seed + i * 3) - 0.5) * 36, 5.5, '#ffffff', 0.95 * g)
      break
    }
    case 'thunderhead': {
      const rise = ease(clamp(q * 1.2)),
        base = b.y - 20
      for (let i = 0; i < 14; i++) {
        const row = Math.floor(i / 4),
          x = b.x + (((i % 4) - 1.5) * 24 + (hash(seed + i) - 0.5) * 10) * (1 + row * 0.2),
          y = base - rise * (44 + row * 28) - hash(seed + i * 3) * 10,
          r = 15 + row * 6 + hash(seed + i * 5) * 7
        dot(ctx, x, y + 3, r, '#8a93a6', 0.9)
        dot(ctx, x - 2, y - 1, r * 0.9, row > 1 ? '#f4f6fa' : '#c9d0de', 0.95)
      }
      if (q > 0.5) {
        const slot = Math.floor(q * 12)
        if (slot % 3 !== 2) {
          glowAt(ctx, b.x, base - 70 * rise, 64, '#fff3a8', 0.65)
          bolt(ctx, { x: b.x, y: base - 40 * rise }, { x: b.x + 4, y: b.y + 6 }, seed + slot, 12, 3)
        }
      }
      break
    }
    case 'team-up': {
      const hit = clamp((q - 0.45) / 0.4)
      glowAt(ctx, b.x, b.y, 52, '#fff2a8', 0.75 * Math.sin(Math.PI * hit))
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU
        star(ctx, b.x + Math.cos(a) * 44 * hit, b.y + Math.sin(a) * 30 * hit, 8, i % 2 ? '#ffe97a' : '#ffffff', 1 - hit)
      }
      break
    }
    case 'bloom': {
      const spots: Point[] = []
      for (const f of ev.from) spots.push(f)
      for (let i = 0; i < 12; i++) spots.push({ x: mid.x + (hash(seed + i) - 0.5) * 120, y: mid.y + (hash(seed + i * 3) - 0.5) * 50 })
      spots.forEach((s, i) => {
        const t = clamp(q * 1.5 - hash(seed + i * 7) * 0.5)
        if (t <= 0) return
        const h = 26 * ease(t),
          pop = clamp((t - 0.6) / 0.4)
        ctx.strokeStyle = '#3f9a3a'
        ctx.lineWidth = 3.4
        ctx.beginPath()
        ctx.moveTo(s.x + 14 * (hash(i) - 0.5), s.y + 6)
        ctx.lineTo(s.x + 14 * (hash(i) - 0.5), s.y + 6 - h)
        ctx.stroke()
        const col = ['#ff9ec7', '#ffe14d', '#ffffff', '#ffa14d'][i % 4]
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU
          dot(ctx, s.x + 14 * (hash(i) - 0.5) + Math.cos(a) * 7 * pop, s.y + 6 - h + Math.sin(a) * 7 * pop, 5 * pop, col)
        }
        dot(ctx, s.x + 14 * (hash(i) - 0.5), s.y + 6 - h, 3.6 * pop, '#ffcf3a')
      })
      break
    }
    default: {
      glowAt(ctx, b.x, b.y, 60, '#fff2a8', 0.65 * Math.sin(Math.PI * q))
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU
        star(ctx, b.x + Math.cos(a) * 46 * q, b.y + Math.sin(a) * 32 * q, 8, '#ffe97a', 1 - q)
      }
    }
  }
  ctx.restore()
}
