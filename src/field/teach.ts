/**
 * Explain it to your kin (the Feynman step). After a moment is won, the lead kin tilts its head and asks "Why did that
 * work?". The child picks from two or three explanations built from what was on screen. The wrong ones are real ideas a
 * child might hold, each with a true counter-line that points back at the evidence. Pure: the view draws the card.
 *
 * `TEACH` has one entry per reaction in `REACTIONS`. `CALM_TEACH` has one per fix that calms a wild kin (need and effect).
 * `Game.explained` keeps what the child picked, in the child's words (see `Explained`).
 */
import { isShowId } from '../physics/shows'
import { REACTIONS } from './surfaces'
import type { Need, Point } from './types'

/** One idea a child might hold, and the true thing on screen that shows it does not fit. */
export interface Misconception {
  line: string
  counter: string
}
export interface TeachEntry {
  /** The picture the kin gets when it understands (a name from paint.ts IconName). */
  icon: string
  /** The plain, true explanation. */
  right: string
  wrong: Misconception[]
}

const e = (icon: string, right: string, ...wrong: [string, string][]): TeachEntry => ({ icon, right, wrong: wrong.map(([line, counter]) => ({ line, counter })) })

export const TEACH: Record<string, TeachEntry> = {
  spread: e('flame', 'Dry leaves can burn, so the flames creep on to them.',
    ['Fire spreads to look for water to drink.', 'Then it would creep to the wet ground. It stops there.'],
    ['Fire spreads because the Sun lights each leaf one by one.', 'Leaves in shade caught fire too, from the flames next to them.']),
  wetStops: e('drop', 'Wet ground does not burn, so the fire has nowhere to go.',
    ['The fire got scared of the water, so it ran off to a drier place to hide.', 'Then it would stop at dry ground too. It only stopped at the wet patch.'],
    ['Water is so cold that it freezes the flames.', 'Nothing froze. The water only made the ground too damp to burn.']),
  rainOut: e('cloud', 'Rain soaks the fuel and cools the flames.',
    ['Rain is loud, and the noise blows the flames out.', 'Noise cannot blow out a fire. Wet fuel and cooler flames can.'],
    ['The fire ran out of air under the rain cloud.', 'There was plenty of air. The fire went out where the ground was soaked.']),
  steam: e('cloud', 'Heat turns water into steam, and steam rises.',
    ['The water caught fire, and the cloud is its smoke.', 'Water cannot burn. Burning needs fuel, like dry grass or wood.'],
    ['Steam is cold air that comes out of the ground.', 'The cloud was hot. It came off the water where the heat touched it.']),
  charged: e('bolt', 'Water with minerals in it carries a zap along.',
    ['The zap soaked into the ground like a drink, and the puddle just got wet.', 'Then it would stay in one spot. It ran along the water.'],
    ['The water lights up all by itself.', 'It only lit up after the zap hit it.']),
  mud: e('rock', 'Water gets into loose soil and turns it sticky.',
    ['The soil melted into goo, the way ice melts when the day gets warm.', 'Soil does not melt. It only went sticky where water got into it.'],
    ['Mud fell out of the sky with the rain.', 'No mud fell. It showed up where water met bare soil.']),
  freeze: e('wind', 'Water freezes when the air is colder than 0 degrees.',
    ['Ice is just water that got so heavy and slow that it could not move.', 'Ice floats on water, so it is lighter, not heavier.'],
    ['Water freezes at night because it is dark.', 'Dark is not cold. A cold day freezes water too.']),
  rockslide: e('rock', 'Gravity pulls loose rocks down the slope.',
    ['The wind pushes the rocks along.', 'Then they would roll the way the wind blows. They rolled down the slope.'],
    ['Round rocks roll in any direction, even uphill.', 'Rocks do not roll uphill by themselves. They went down.']),
  rocksSplash: e('wave', 'A falling rock pushes the water aside and up.',
    ['The rock soaked up too much water and burst, and that threw the water up.', 'The rock did not burst. It shoved the water out of the way.'],
    ['The splash is the rock melting.', 'The rock was still there afterwards. It had pushed the water up.']),
  vines: e('leaf', 'Sunlight and soil help a plant put out shoots.',
    ['The shoots come from seeds hiding in the kin fur, and they fall out.', 'The shoots came up out of the soil, right where the plant was.'],
    ['Shoots only grow at night.', 'These grew in the daytime, in the sunshine.']),
  mist: e('cloud', 'Damp air cools a little and cannot hold all its water.',
    ['Mist is smoke from a fire that is burning far away over the hills.', 'Smoke stings and smells. Mist is cool, wet drops.'],
    ['Mist is rain that is falling very slowly.', 'It formed right here near the ground, and not from above.']),
  melt: e('sun', 'Heat warms ice above 0 degrees, so it turns back to water.',
    ['Ice melts because the air around it is wet, and wet air soaks it away.', 'Wet air does not melt ice. Heat does.'],
    ['Ice cracks into drops, like a glass does.', 'It did not crack. It slowly turned to water where it got warm.']),
  bank: e('bank', 'Earth cannot burn, and water has to go around it.',
    ['Earth soaks up fire and water like a sponge.', 'A sponge fills up. The bank stayed as it was, and the fire or water went around.'],
    ['A bank is a wall that pushes fire and water away.', 'A bank does not push. Fire and water just cannot go through earth.']),
  divert: e('rock', 'Water cannot flow through stones or heaped earth, so it goes around.',
    ['Stones drink the water and keep it inside, so the river has to turn away.', 'Stones do not drink. The water ran around them and kept going.'],
    ['Water likes the long way better.', 'Water takes the way that is open. The stones closed the short one.']),
  floodRuns: e('wave', 'Water flows downhill, so low ground floods first.',
    ['Floods reach the high ground first, because water likes to climb up to the top.', 'The high ground stayed dry longest. The water went to the low places.'],
    ['Water floods wherever the ground is softest.', 'It went to the lowest ground, hard or soft.']),
  cover: e('cover', 'A cover traps the warmth that comes up from the ground.',
    ['A cover makes new heat all by itself, like a little stove under the leaves.', 'A cover has no fire in it. It only keeps the warmth of the ground in.'],
    ['A cover hides the plants so the frost cannot see them.', 'Frost does not need to see. The air under the cover stayed warmer.']),
  rockHeat: e('sun', 'A rock the Sun warmed gives its heat back slowly at night.',
    ['Every rock makes its own heat all the time, day and night, so all rocks are warm.', 'Then every rock would be warm. Only a rock the Sun warmed gives heat back.'],
    ['The night makes the rock warm.', 'Night is cooler, not warmer. The rock got its warmth in the day.']),
  freezeHeat: e('drop', 'Freezing water gives off a little heat, which keeps the bud warm.',
    ['Ice is warm inside, so a coat of it works like a thick blanket on the bud.', 'Ice is not warm. The heat comes out as the water freezes.'],
    ['Spray warms the air because it is wet.', 'Wet is not warm. The warmth comes out of the water as it freezes.']),
  calm: e('heart', 'An animal settles when what is wrong gets put right.',
    ['An animal settles when it gets tired of being scared.', 'A tired kin is still scared. It settled once the trouble was fixed.'],
    ['An animal settles when everyone around it goes quiet.', 'Your kin were busy and it still settled. The trouble was fixed.']),
  ash: e('flame', 'The fire used up its fuel, so only ash is left.',
    ['Ash is the smoke of the fire turned solid, and it settles on the ground.', 'Smoke drifts away. Ash is what the burned plants left behind.'],
    ['Ash is water that dried up.', 'Ash is not wet at all. It is what is left after plants burn.']),
  drift: e('wind', 'Wind pushes steam and mist along, as it does smoke.',
    ['Steam drifts sideways all on its own, because hot clouds like to wander off.', 'Hot air goes up. The cloud moved the way the wind blows.'],
    ['Mist drifts toward the Sun.', 'It moved the way the wind blows, whichever way the Sun was.']),
}

/** Why a wild kin calmed, by need and by the fix that met it. The line names the fix that really ran. */
export const CALM_TEACH: Record<string, TeachEntry> = {
  'hot:drench': e('drop', 'Water takes heat off the hot kin and carries it away as it dries.',
    ['Cold flows out of the water and into the kin, and that is what cools it down.', 'A puddle in the Sun warms up. The kin heat went into the water.'],
    ['The splash only gave the kin something to think about.', 'It stayed calm after the splashing stopped. The heat had gone into the water.']),
  'hot:shade': e('cloud', 'Shade keeps the Sun from adding more heat, so the kin cools off.',
    ['Shade is a cold place, so it makes the kin cold and then it cools off.', 'Shade is just a place the Sun cannot reach. Less heat came in.'],
    ['Shade carries the heat off the kin.', 'Shade does not take heat away. It only stops the Sun from adding more.']),
  'hot:mist': e('cloud', 'Mist is cool and wet, and the drops take heat with them as they dry.',
    ['Mist is smoke that clouds the head of the kin, so it forgets it is hot.', 'Mist feels cool. It is water drops, not smoke.'],
    ['Mist is heavy, so it pushes the heat down.', 'Mist is very light. Its tiny drops took heat away as they dried.']),
  'coldwet:warm': e('sun', 'A warm spot gives heat back, so the kin dries off and stops shivering.',
    ['The warm spot gives the kin water to drink, and that is why it stops shivering.', 'The kin was already wet. It needed heat, not water.'],
    ['The warm spot makes the kin hungry, so it forgets the cold.', 'Hunger does not warm anyone. The warm spot gave heat.']),
  'fog:gust': e('wind', 'Wind blows the fog away, so the kin can see where it is.',
    ['Wind makes the fog heavy, so it sinks down into the ground and is gone.', 'Fog does not sink. The wind carried the tiny drops along and away.'],
    ['Wind dries the fog up.', 'Wind does not dry fog. It pushes the tiny drops somewhere else.']),
  'mud:roll': e('rock', 'Stones are firm, so the kin can step out of the mud.',
    ['The stones pull the mud off the kin feet, one foot at a time, until it is free.', 'Stones do not pull. The kin stepped onto something firm.'],
    ['The stones soak up the mud.', 'Stones do not drink mud. They just do not sink into it.']),
  'mud:bank': e('bank', 'Packed earth is firm, so the kin can step out of the mud.',
    ['The earth dries the mud up at once, so the kin can walk out over it.', 'Mud stays wet for a long time. The kin stepped onto firm ground.'],
    ['The earth makes the mud lighter.', 'The mud weighs the same. The firm earth holds the kin up.']),
  'fright:soothe': e('heart', 'A friend close by helps a frightened animal feel safe.',
    ['A friend blocks the sound of the thunder, so the kin cannot hear it at all.', 'A friend cannot block sound. Feeling safe with someone near is what helps.'],
    ['The kin forgot the thunder because it got sleepy.', 'It was awake and watching. Having a friend near is what calmed it.']),
  'fright:bank': e('bank', 'A bank gives shelter, so a frightened animal feels safe.',
    ['The bank stops the thunder from being heard, because earth is thick like a wall.', 'Earth does not hide sound well. A sheltered spot just feels safer.'],
    ['The bank makes the thunder go away.', 'The thunder is far off and goes on. The bank gave shelter.']),
}

/**
 * For each goal, the reactions that explain a win, best first. For a calm it is the need (hot, coldwet, fog, mud,
 * fright). Used to pick which reaction a noticing puzzle asks about and which one the kin asks the child to explain.
 */
export const GOAL_REACTIONS: Record<string, string[]> = {
  hot: ['steam', 'mist', 'mud'],
  coldwet: ['melt', 'steam'],
  fog: ['drift', 'mist'],
  mud: ['bank', 'divert', 'mud'],
  fright: ['bank', 'calm'],
  fire: ['wetStops', 'bank', 'rainOut', 'steam'],
  flood: ['bank', 'divert', 'floodRuns'],
  frost: ['cover', 'rockHeat', 'freezeHeat'],
}

/** How good a reaction is at explaining a goal: lower is better, 99 when it does not. */
export const rankFor = (goal: string, reaction: string | null): number => {
  if (!reaction) return 99
  const i = (GOAL_REACTIONS[goal] ?? []).indexOf(reaction)
  return i < 0 ? 99 : i
}

// ---- What the child explained, saved on the game ---------------------------------------------------------------

/** One thing a kin understood because the child explained it. Other packages read this shape structurally. */
export interface Explained {
  kin: string
  /** A key of REACTIONS, or the id of a show the kin ran itself (src/physics/shows.ts). */
  id: string
  /** The plain sentence the child picked. */
  line: string
  /** Game minute. */
  t: number
  at?: { x: number; y: number }
}
export const MAX_EXPLAINED = 200

/** Strict restore: anything that is not a well-formed entry is dropped, repeats are dropped, the newest are kept. */
export function restoreExplained(raw: unknown): Explained[] {
  if (!Array.isArray(raw)) return []
  const out: Explained[] = []
  const seen = new Set<string>()
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    if (typeof o.kin !== 'string' || !o.kin || o.kin.length > 40) continue
    if (typeof o.id !== 'string') continue
    if (!Object.prototype.hasOwnProperty.call(REACTIONS, o.id) && !isShowId(o.id)) continue
    if (typeof o.line !== 'string' || !o.line.trim() || o.line.length > 160) continue
    if (typeof o.t !== 'number' || !Number.isFinite(o.t)) continue
    const key = o.kin + '|' + o.id + '|' + o.line
    if (seen.has(key)) continue
    seen.add(key)
    const at = o.at as Record<string, unknown> | undefined
    const ok = at && typeof at === 'object' && typeof at.x === 'number' && typeof at.y === 'number' && Number.isFinite(at.x) && Number.isFinite(at.y)
    out.push({ kin: o.kin, id: o.id, line: o.line, t: o.t, ...(ok ? { at: { x: at!.x as number, y: at!.y as number } } : {}) })
  }
  return out.slice(-MAX_EXPLAINED)
}

// ---- The step itself --------------------------------------------------------------------------------------------

export interface ExplainInput {
  goal: 'calm' | 'fire' | 'flood' | 'frost'
  need?: Need
  /** Reactions that really happened in this moment (any, not only new ones). */
  happened: string[]
  /** Calm only: effects of the team's moves that met the wild kin's need. */
  helped: string[]
  /** The team used at least one move. Nothing the team did not do is explained. */
  teamActed: boolean
  /** What this kin already understands: reaction ids and the lines the child picked. It asks about something new first. */
  known?: string[]
}
export interface ExplainStep {
  /** The key into TEACH, or CALM_TEACH. */
  key: string
  /** A key of REACTIONS (what is saved). */
  reaction: string
  icon: string
  options: { id: string; text: string }[]
  right: string
  /** Wrong option id -> the true counter-line. */
  counters: Record<string, string>
}

/** A small deterministic random, so a saved moment asks the same way. */
export function rngFrom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function build(key: string, reaction: string, entry: TeachEntry, rnd: () => number): ExplainStep {
  const wrongs = [...entry.wrong]
  for (let i = wrongs.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[wrongs[i], wrongs[j]] = [wrongs[j], wrongs[i]]
  }
  const picked = wrongs.slice(0, 2)
  const all = [{ text: entry.right, ok: true, counter: '' }, ...picked.map((w) => ({ text: w.line, ok: false, counter: w.counter }))]
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  const options = all.map((o, i) => ({ id: 'x' + i, text: o.text }))
  const counters: Record<string, string> = {}
  all.forEach((o, i) => {
    if (!o.ok) counters['x' + i] = o.counter
  })
  return { key, reaction, icon: entry.icon, options, right: options[all.findIndex((o) => o.ok)].id, counters }
}

/**
 * The question the kin asks after a won moment, or null when nothing the team did explains the result. Only reactions
 * that really happened are offered; a calm is explained by the fix that really met the need.
 */
export function explainStep(inp: ExplainInput, rnd: () => number): ExplainStep | null {
  if (!inp.teamActed) return null
  const known = new Set(inp.known ?? [])
  if (inp.goal === 'calm') {
    if (!inp.need) return null
    const keys = inp.helped.map((fx) => inp.need + ':' + fx).filter((key) => CALM_TEACH[key])
    const key = keys.find((k) => !known.has(CALM_TEACH[k].right)) ?? keys[0]
    return key ? build(key, 'calm', CALM_TEACH[key], rnd) : null
  }
  const happened = new Set(inp.happened)
  const ids = (GOAL_REACTIONS[inp.goal] ?? []).filter((id) => happened.has(id) && TEACH[id])
  const id = ids.find((x) => !known.has(x)) ?? ids[0]
  return id ? build(id, id, TEACH[id], rnd) : null
}

// ---- After a lost event: a gentle look ahead -----------------------------------------------------------------------

/** Ideas to try next time, by goal. Each is a real way to meet that trouble, tied to a reaction the world has. */
export const NEXT_IDEAS: Record<'fire' | 'flood' | 'frost', { reaction: string; text: string }[]> = {
  fire: [
    { reaction: 'wetStops', text: 'Make a wet patch in front of the fire.' },
    { reaction: 'bank', text: 'Heap up earth to hold the fire back.' },
    { reaction: 'wetStops', text: 'Wet the grass on the side the wind blows toward.' },
  ],
  flood: [
    { reaction: 'bank', text: 'Heap up earth where the water comes in.' },
    { reaction: 'divert', text: 'Put stones in the way, so the water goes around.' },
    { reaction: 'floodRuns', text: 'Look at where the water runs, and help the low ground first.' },
  ],
  frost: [
    { reaction: 'cover', text: 'Cover the buds to keep the warmth in.' },
    { reaction: 'rockHeat', text: 'Put sun-warmed rocks beside the buds.' },
    { reaction: 'freezeHeat', text: 'Spray the buds, so the freezing water gives off a little heat.' },
  ],
}

/**
 * The question after an event that was lost: no blame, no numbers, only ideas for another time. Ideas for reactions the
 * child really saw in this event come first, then the others. It reuses the explain step's shape (options, a key and an
 * icon) so the same card draws it; every idea is a fair one, so there is no wrong pick and nothing is written as learned.
 * Returns null for a calm (the wild kin simply rests) or when nothing was tried.
 */
export function reflectStep(goal: ExplainInput['goal'], seen: string[], rnd: () => number): ExplainStep | null {
  if (goal === 'calm') return null
  const pool = NEXT_IDEAS[goal]
  const shuffled = (a: typeof pool) => {
    const b = [...a]
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[b[i], b[j]] = [b[j], b[i]]
    }
    return b
  }
  const chosen = [...shuffled(pool.filter((x) => seen.includes(x.reaction))), ...shuffled(pool.filter((x) => !seen.includes(x.reaction)))].slice(0, 3)
  const mixed = shuffled(chosen)
  return {
    key: 'next:' + goal,
    reaction: '',
    icon: 'star',
    options: mixed.map((x, i) => ({ id: 'x' + i, text: x.text })),
    right: '',
    counters: {},
  }
}

/** The line the child picked, from a step and an option id. */
export const lineOf = (s: ExplainStep, id: string): string => s.options.find((o) => o.id === id)?.text ?? ''

export type { Point }
