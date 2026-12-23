/**
 * Touching: a kin leans on a rock, or two kin lean on each other.
 *
 * Whoever moves a kin says what it leans on (`Intent.touch`). The heat is swapped here and nowhere else, once for each pair
 * in each step: what leaves one enters the other, to the last joule. If both say that they lean on each other it is still
 * one pair. If only one says it, that is enough.
 *
 * ROCK HAS ONE SET OF NUMBERS, `SURFACES.rock` in src/physics/heat.ts, and one law (`slab` there). The rocks of the valley,
 * a rock that somebody leans on (`newRock`) and a shell of rock that is carried about (`shellHeat`, `stepShell`) all take
 * theirs from it. So the lens and a kin never disagree about how warm rock is.
 */
import { DT, wrap } from './math'
import type { KinSense } from './sense'
import { SURFACES, slab, type Forcing } from '../physics/heat'
import { lean, newHeat, type HeatBody, type HeatPlan } from '../physics/bodyheat'
import { TOUCH_K } from '../physics/surface'
import type { Contact, Kin, Rock, Touch } from './types'

const ROCK = SURFACES.rock
/** How well heat crosses between two that lean on each other with coat or hide, W per m^2 and degree. */
export const HIDE_K = 40

// ---- rock ---------------------------------------------------------------------------------------------------------
/** The outer 2 cm of a rock feel a warm flank at once, the rest later (granite: 2.8 W for each metre and degree). */
const SKIN = 0.02 * 2.2e6
const INTO = 2.8 / 0.07
/** After this many game minutes nothing is left in a rock of what it was given. */
const FORGOTTEN = 1440

/** What drives bare rock at this place: the same four things as in the almanac, with the shade of the place taken off. */
export const forcingOf = (s: KinSense): Forcing => ({ sun: s.sun.flat, airC: s.airC, wind: s.breeze, wet: s.rain > 0 ? 1 : s.ground.soil, cover: s.cover })

/**
 * A rock that can be leaned on, as warm as rock is here now. `area` is how much of it warms along with a kin, m^2. Keep one
 * for each rock that is in use, and hand the same one to all who lean on it.
 */
export function newRock(s: KinSense, area = 0.05): Rock {
  const plan: HeatPlan = {
    parts: [
      { name: 'face', holds: area * SKIN, skin: area, sole: 0, bask: area },
      { name: 'behind', holds: area * (ROCK.capacity - SKIN), skin: 0, sole: 0, bask: 0 },
    ],
    joins: [[0, 1, area * INTO]],
  }
  return { rock: true, heat: newHeat(plan, s.ground.rockC), minute: s.minute, bare: s.ground.rockC }
}

/**
 * Brings a rock up to the minute of `s` (read at the place of the rock), and says how warm its face is, C. It goes with the
 * rocks of the valley, and what it was given beyond that fades as their budget says. For the lens; a kin that leans on it
 * does this by itself.
 */
export function rockNow(r: Rock, s: KinSense): number {
  const gone = Math.max(0, s.minute - r.minute)
  const { heat } = r
  const { t, plan, flows } = heat
  const [face, behind] = plan.parts
  let a = t[0] - r.bare
  let b = t[1] - r.bare
  if (gone > FORGOTTEN) a = b = 0
  else if (gone > 0) {
    const n = Math.ceil(gone)
    const s1 = (gone * 60) / n
    const c = (face.holds * behind.holds) / (face.holds + behind.holds)
    const even = -Math.expm1((-plan.joins[0][2] * s1) / c)
    const fade = Math.exp((-slab(ROCK, forcingOf(s)).loss * face.skin * s1) / face.holds)
    for (let i = 0; i < n; i++) {
      const e = c * (b - a) * even
      a = (a + e / face.holds) * fade
      b -= e / behind.holds
    }
  }
  const was = t[0] * face.holds + t[1] * behind.holds
  t[0] = s.ground.rockC + a
  t[1] = s.ground.rockC + b
  // Sun, sky and air in one: the world brought it.
  flows.air += t[0] * face.holds + t[1] * behind.holds - was
  r.bare = s.ground.rockC
  r.minute = Math.max(r.minute, s.minute)
  return t[0]
}

/** The warmth of a shell of rock, `area` m^2 of it in the open. One part, by the numbers of the valley's rock. */
export const shellHeat = (area: number, at: number): HeatBody =>
  newHeat({ parts: [{ name: 'crust', holds: area * ROCK.capacity, skin: area, sole: 0, bask: area }], joins: [] }, at)

/**
 * Such a shell lives through some game minutes as the rocks of the valley do. Where it stands it goes along with them, hour
 * by hour. Carried from the Sun into the shade it is still as warm as it was, and comes to the warmth of the rocks there as
 * slowly as their budget says. What it was given by a hand or a flank fades in the same way. `part`: which part of the body
 * it is.
 */
export function stepShell(h: HeatBody, s: KinSense, minutes: number, part = 0) {
  if (!(minutes > 0)) return
  const { rockC, rockWas } = s.ground
  const p = h.plan.parts[part]
  const was = h.t[part]
  // How the rocks here change just now. In a long sleep only where they are at the end of it is known.
  const goes = minutes <= 1 ? ((rockC - rockWas) / 10) * minutes : 0
  const fade = Math.exp((-slab(ROCK, forcingOf(s)).loss * minutes * 60) / ROCK.capacity)
  h.t[part] = rockC + (was + goes - rockC) * fade
  // Sun, sky and air in one.
  h.flows.air += (h.t[part] - was) * p.holds
}

// ---- who leans on whom --------------------------------------------------------------------------------------------
export const isRock = (on: Kin | Rock): on is Rock => 'rock' in on

/** Where the thing lies, seen from the body: 1 straight ahead to -1 behind, and 1 at its right to -1 at its left. */
export function sideOf(k: Kin, t: Touch): { ahead: number; right: number } {
  const a = wrap(t.way - k.yaw)
  return { ahead: Math.cos(a), right: Math.sin(a) }
}
/** The one thing that lies hardest against it, or nothing. For the pose. */
export function leansOn(k: Kin): Touch | undefined {
  let best: Touch | undefined
  for (const t of k.intent.touch ?? []) if ((t.press ?? 1) > (best ? (best.press ?? 1) : 0)) best = t
  return best
}

/** A body leans with this share of its skin. */
const FLANK = 0.12
/** The part of a body that lies against it: said by the design, or found by the names of its parts. */
function contact(k: Kin, t: Touch): Contact | undefined {
  if (k.design.warmth) return k.design.warmth(k, t)
  const heat = (k.o as { heat?: HeatBody } | undefined)?.heat
  if (!heat?.plan?.parts) return
  const { parts } = heat.plan
  const named = (n: string) => parts.findIndex((p) => p.name === n)
  let part = named(sideOf(k, t).ahead < 0 ? 'rump' : 'chest')
  if (part < 0) part = named('crust')
  if (part < 0) for (let i = (part = 0); i < parts.length; i++) if (parts[i].skin > parts[part].skin) part = i
  return { heat, part, area: FLANK * parts.reduce((a, p) => a + p.skin, 0) }
}

/** One step of all that this kin leans on. Called by the engine for every kin in every step; nobody else calls `lean`. */
export function stepTouch(k: Kin, minutes = DT * k.sense.rate) {
  const { touch, settle } = k.intent
  if (!touch || settle || k.air || !(minutes > 0)) return
  for (let i = 0; i < touch.length; i++) {
    const t = touch[i]
    const { on } = t
    const press = Math.min(1, Math.max(0, t.press ?? 1))
    // The same thing said twice is one thing.
    if (!press || on === k || touch.findIndex((q) => q.on === on) < i) continue
    if (isRock(on)) {
      rockNow(on, k.sense)
      const a = contact(k, t)
      if (a) lean(a.heat, a.part, on.heat, 0, TOUCH_K.rock * a.area * press, minutes)
      continue
    }
    const back = on.air ? undefined : on.intent.touch?.find((q) => q.on === k)
    // Both say so: the older one sees to it.
    if (back && on.born < k.born) continue
    const a = contact(k, t)
    const b = contact(on, back ?? { on: k, way: t.way + Math.PI, press })
    if (a && b) lean(a.heat, a.part, b.heat, b.part, HIDE_K * Math.min(a.area, b.area) * press, minutes)
  }
}
