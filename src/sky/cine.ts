// Timelines for the three big moments: taking off, tying up at a dock and relighting Stormcrown. Each one is
// a pure function of time, so a test can check them and the flight only has to draw what they say. Reduced
// motion gets the same moments as slow fades: nothing climbs, shakes or flashes.
const clamp = (x: number, l = 0, h = 1) => Math.max(l, Math.min(x, h))
const smooth = (x: number) => {
  const u = clamp(x)
  return u * u * (3 - 2 * u)
}
/** 0 before `a`, 1 after `b`, eased between. */
const ramp = (u: number, a: number, b: number) => smooth((u - a) / (b - a))

export interface Mark {
  at: number
  name: string
  /** Still fires when the player taps to skip. */
  keep?: boolean
}

// ---- Takeoff ------------------------------------------------------------------------------------------------
export interface TakeoffState {
  /** 0 on the ground, 1 once the valley has fallen out of sight. Always 0 in reduced motion. */
  climb: number
  /** Valley opacity. Only reduced motion fades it. */
  valley: number
  /** 0 when the cloud layer is high above, 1 once it lies below the ship. */
  deck: number
  /** How misty the view is, 0 to 1. */
  mist: number
  /** 0 to 1 for each island: fades in and, unless reduced, rises into place. */
  reveal: number[]
  rope: number
  title: number
}
export function takeoffTimeline(full: boolean, reduced: boolean) {
  const p = reduced
    ? { dur: 3, rope: [0.1, 0.5], climb: [0, 0], valley: [0.4, 1.1], deck: [0.8, 1.9], reveal: 1.9, gap: 0.16, len: 0.6, title: [2.0, 2.4] }
    : full
      ? { dur: 8, rope: [0.3, 1.1], climb: [0.9, 3.9], valley: [0, 0], deck: [3.3, 5.5], reveal: 5.5, gap: 0.5, len: 0.8, title: [6.1, 6.7] }
      : { dur: 2.1, rope: [0.1, 0.5], climb: [0.2, 1.2], valley: [0, 0], deck: [0.5, 1.6], reveal: 1.3, gap: 0.12, len: 0.35, title: [9, 9] }
  const marks: Mark[] = [{ at: 0.2, name: 'horn' }]
  marks.push({ at: p.rope[0] + 0.1, name: 'ropes' }, { at: p.deck[0], name: 'cloud' }, { at: p.deck[1], name: 'sun' })
  for (let i = 0; i < 4; i++) marks.push({ at: p.reveal + i * p.gap, name: 'island:' + i })
  if (full || reduced) marks.push({ at: p.title[0], name: 'title' })
  marks.sort((a, b) => a.at - b.at)
  return {
    duration: p.dur,
    cloudStart: p.deck[0],
    marks,
    at(u: number): TakeoffState {
      const deck = ramp(u, p.deck[0], p.deck[1])
      const bell = ramp(deck, 0, 0.3) * (1 - ramp(deck, 0.7, 1))
      return {
        climb: reduced ? 0 : ramp(u, p.climb[0], p.climb[1]),
        valley: reduced ? 1 - ramp(u, p.valley[0], p.valley[1]) : 1,
        deck: reduced ? 1 : deck,
        mist: 0.92 * bell,
        reveal: [0, 1, 2, 3].map((i) => ramp(u, p.reveal + i * p.gap, p.reveal + i * p.gap + p.len)),
        rope: ramp(u, p.rope[0], p.rope[1]),
        title: full || reduced ? ramp(u, p.title[0], p.title[1]) * (1 - ramp(u, p.dur - 0.5, p.dur)) : 0,
      }
    },
  }
}

// ---- Landing --------------------------------------------------------------------------------------------------
export interface LandingState {
  /** 0 at the ring, 1 sitting at the dock. */
  settle: number
  /** Ropes thrown to the bollards. */
  rope: number
  /** A small bounce against the bumper: 0 to 1 to 0. */
  bump: number
  lamps: number
  cheer: number
}
export function landingTimeline(full: boolean, reduced: boolean) {
  const p = full
    ? { dur: 4.8, settle: [0, 0.7], rope: [0.6, 1.3], bump: [1.3, 1.7], lamps: [1.8, 2.6], cheer: 1.5, banner: 0.2 }
    : { dur: 1.9, settle: [0, 0.3], rope: [0.25, 0.55], bump: [0.5, 0.7], lamps: [0.7, 1.0], cheer: 0.6, banner: 0.1 }
  const marks: Mark[] = [
    { at: p.banner, name: 'banner' },
    { at: p.rope[0], name: 'ropes' },
    { at: p.bump[0], name: 'bump' },
    { at: p.lamps[0], name: 'lamps' },
    { at: p.cheer, name: 'cheer' },
  ].sort((a, b) => a.at - b.at)
  return {
    duration: p.dur,
    marks,
    at(u: number): LandingState {
      const b = ramp(u, p.bump[0], (p.bump[0] + p.bump[1]) / 2) * (1 - ramp(u, (p.bump[0] + p.bump[1]) / 2, p.bump[1]))
      return {
        settle: ramp(u, p.settle[0], p.settle[1]),
        rope: ramp(u, p.rope[0], p.rope[1]),
        bump: reduced ? 0 : b,
        lamps: ramp(u, p.lamps[0], p.lamps[1]),
        cheer: ramp(u, p.cheer, p.cheer + 0.4),
      }
    },
  }
}

// ---- Stormcrown unlocked --------------------------------------------------------------------------------------
export interface UnlockState {
  /** Camera swings to Stormcrown and back. */
  pan: number
  /** The lamp at the top of the lighthouse. */
  lamp: number
  /** Beam direction in turns from west (0) through up (0.25) to east (0.5), or null while it is dark. */
  beam: number | null
  /** The dark clouds rolling back. */
  roll: number
  /** The island: 0 dark and low, 1 restored in sunlight. */
  clear: number
  rise: number
  /** The pen line on the chart. */
  route: number
}
export function unlockTimeline(reduced: boolean) {
  const p = reduced
    ? { dur: 4, pan: [0.2, 0.8], lamp: [0.6, 1.2], beam: [9, 9], roll: [1.0, 2.4], clear: [1.4, 2.6], rise: [9, 9], route: [2.6, 3.4], card: 2.6 }
    : { dur: 9.5, pan: [0.1, 1.2], lamp: [1.0, 2.2], beam: [2.2, 5.4], roll: [3.4, 6.0], clear: [4.2, 6.2], rise: [3.6, 6.4], route: [6.6, 8.6], card: 6.6 }
  const marks: Mark[] = [
    { at: p.lamp[0], name: 'lamp' },
    { at: p.beam[0], name: 'beam' },
    { at: p.roll[0] + 1, name: 'fanfare' },
    { at: p.card, name: 'card', keep: true },
  ]
    .filter((m) => m.at < p.dur)
    .sort((a, b) => a.at - b.at)
  return {
    duration: p.dur,
    marks,
    at(u: number): UnlockState {
      const sweep = (u - p.beam[0]) / (p.beam[1] - p.beam[0])
      return {
        pan: ramp(u, p.pan[0], p.pan[1]) * (1 - ramp(u, p.dur - 0.9, p.dur)),
        lamp: ramp(u, p.lamp[0], p.lamp[1]),
        beam: reduced || sweep < 0 || sweep > 1 ? null : 0.03 + 0.44 * smooth(sweep),
        roll: ramp(u, p.roll[0], p.roll[1]),
        clear: ramp(u, p.clear[0], p.clear[1]),
        rise: reduced ? 1 : ramp(u, p.rise[0], p.rise[1]),
        route: ramp(u, p.route[0], p.route[1]),
      }
    },
  }
}
