/**
 * What each kin still in hiding is calling the child to do now: one true question, one plain hint and a real place.
 * Pure rules (no page). The goal pill, the arrow, the kin page and the signs in the valley all ask `kinCall`, so they
 * always speak of the same kin.
 *
 * A call is only made when it can be answered now. Whether something can be measured is asked of the lens's own rule
 * (`availability`), and whether a kin can come out of its own rule (`RULES`). A kin that waits for rain or for the Moon
 * is not asked about while the sky is dry or bright: the child is led to the next one instead, and back again when the
 * weather turns. No call ever names a kin.
 */
import type { Game, Id } from '../game'
import { skyAt } from '../living/almanac'
import { availability } from '../living/investigations'
import { INSTRUMENT_SPOTS } from '../living/kit'
import { specimensOf, stoneRing } from '../living/specimens'
import type { InstrumentId, InvestigationId, Living, Specimen } from '../living/types'
import { CALL_ORDER, RULES, isEmerged, moonSeenTonight, newestSign, progressOf, signAnchor, spotsFor, stageOf, wetMoment } from './emergence'
import type { Point } from './types'

export interface Call {
  id: Id
  /** `out`: it can come out now. `now`: a chance that will pass. `do`: something to find out. `wait`: not until the sky changes. */
  when: 'out' | 'now' | 'do' | 'wait'
  /** The question on the pill, at most 50 characters. */
  text: string
  /** One plain line under it, at most 70. */
  hint: string
  target?: Point
  /** What the arrow at the screen's edge says. */
  word?: string
}

/** The word the arrow uses for each kin's sign. It says what the child will see there. */
const SIGN_WORD: Record<Id, string> = { pip: 'Leaf', dew: 'Ripple', stone: 'Clink', ember: 'Shimmer', volt: 'Needle', luna: 'Stones' }

/** What to ask while a kin waits for the sky, whether or not the child has found out all it needs. */
const WAITS: Record<Id, { text: string; hint: string }> = {
  pip: { text: 'Who hides in the leaves until morning?', hint: 'Come back to an old tree when the Sun is up.' },
  dew: { text: 'Who comes to the river when it rains?', hint: 'Be there in the rain, or at dawn when the grass is wet.' },
  stone: { text: 'Who is knocking inside the rock?', hint: 'Go back to the rock you looked at, and stand close.' },
  ember: { text: 'Who likes to sit on a warm rock?', hint: 'Come back in the sunshine, or to the cottage in the evening.' },
  volt: { text: 'When will the sky rumble next?', hint: 'Keep your stopwatch with you, and listen for a storm.' },
  luna: { text: 'Who comes to the stones with the Moon?', hint: 'Go to the stone ring on a clear night when the Moon is up.' },
}
/** When nothing can be measured because it is dark. */
export const NIGHT = { text: 'What is different out here at night?', hint: 'Look up, and listen. Or sleep in the cottage until morning.' }

const valley = specimensOf('valley')
const one = (taxon: string) => valley.find((s) => s.taxon === taxon)!
const cottage = one('cottage'),
  rock = valley.find((s) => s.kind === 'rock')!,
  stream = one('river'),
  boulder = one('magnetite')

const ok = (living: Living, inv: InvestigationId, s: Specimen) => availability(inv, s, living).ok
const at = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) })
const lies = (tool: InstrumentId): Point => at(INSTRUMENT_SPOTS[tool]!)

/** What can be done now about one kin that is still stirring or hidden, or undefined when it must wait. */
function lead(g: Game, id: Id): Omit<Call, 'id'> | undefined {
  const living = g.living!,
    has = (tool: InstrumentId) => living.kit.includes(tool),
    sky = skyAt(Math.floor(living.t), living.seed),
    needs = progressOf(g, id),
    sign = at(signAnchor(g, id)),
    word = SIGN_WORD[id]
  switch (id) {
    case 'dew': {
      const [speed, damp] = needs
      // A wet hour does not last, so it goes first once the thermometer is in the bag.
      if (!damp.done && has('thermometer') && wetMoment(Math.floor(living.t), living.seed) && ok(living, 'water-temp', stream))
        return { when: 'now', text: 'Is the river warm or cold on a wet day?', hint: 'Dip your thermometer in, before it all dries up.', target: sign, word }
      if (!speed.done) {
        if (!has('stopwatch'))
          return { when: 'do', text: 'What makes that ripple run upstream?', hint: 'Someone left a stopwatch and a cork by the middle bridge.', target: lies('stopwatch'), word: 'Look' }
        return ok(living, 'water-speed', stream)
          ? { when: 'do', text: 'How fast does the river run?', hint: 'Look closely at the water, and time the cork.', target: sign, word }
          : undefined
      }
      if (!damp.done && !has('thermometer'))
        return { when: 'do', text: 'Is the river warmer than the air?', hint: 'A thermometer hangs by the cottage door. It can tell you.', target: lies('thermometer'), word: 'Look' }
      return undefined
    }
    case 'stone': {
      const [kinds, scratch] = needs
      if (!kinds.done)
        return ok(living, 'rock-look', rock)
          ? {
              when: 'do',
              text: 'What is clinking by the rocks?',
              hint: kinds.have ? 'Find a rock that looks quite different from the last one.' : 'Look closely at two rocks. Are they the same kind?',
              target: sign,
              word,
            }
          : undefined
      if (scratch.done) return undefined
      if (!has('scratch'))
        return { when: 'do', text: 'Which of these rocks is the hardest?', hint: 'A little tin of scratching tools lies in a crack of rock.', target: lies('scratch'), word: 'Look' }
      return ok(living, 'rock-scratch', rock)
        ? { when: 'do', text: 'Which of these rocks is the hardest?', hint: 'Try your nail, then a coin, then the steel nail.', target: sign, word }
        : undefined
    }
    case 'ember': {
      const [, pair] = needs
      // The air only wobbles over a rock the Sun is warming. The river can be asked about in any weather.
      if (!has('thermometer'))
        return sky.sunny
          ? { when: 'do', text: 'Why does the air wobble over that stone?', hint: 'A thermometer hangs by the cottage door. What could it tell?', target: lies('thermometer'), word: 'Look' }
          : { when: 'do', text: 'Is the river as warm as the air?', hint: 'A thermometer hangs by the cottage door. It can tell you.', target: lies('thermometer'), word: 'Look' }
      if (!pair.done)
        return sky.sunny && ok(living, 'air-temp', cottage)
          ? { when: 'do', text: 'Is it as warm in the shade as in the Sun?', hint: 'Read the air by the cottage twice: in the shade, then in the Sun.', target: at(cottage), word: 'Cottage' }
          : undefined
      return ok(living, 'water-temp', stream)
        ? { when: 'do', text: 'Is the river as warm as the air?', hint: 'Dip your thermometer in and see.', target: at(signAnchor(g, 'dew')), word: 'River' }
        : undefined
    }
    case 'volt': {
      const [thunder, swing] = needs
      if (!thunder.done && ok({ ...living, kit: [...living.kit, 'stopwatch'] }, 'thunder-time', cottage))
        return has('stopwatch')
          ? { when: 'now', text: 'How far away is that thunder?', hint: 'Be safe by the cottage. Time the gap from flash to bang.', target: at(cottage), word: 'Cottage' }
          : { when: 'now', text: 'How far away is that thunder?', hint: 'A stopwatch lies by the middle bridge. It can tell you.', target: lies('stopwatch'), word: 'Look' }
      if (swing.done) return undefined
      if (!has('compass'))
        return { when: 'do', text: 'What could make a compass needle shake?', hint: 'A brass compass rests in the middle of the stone ring.', target: lies('compass'), word: 'Look' }
      return ok(living, 'compass-swing', boulder)
        ? { when: 'do', text: 'What is tugging at the needle?', hint: 'Hold your compass by the dark, heavy rock. Then step back.', target: sign, word }
        : undefined
    }
    case 'luna': {
      const [moon, noon] = needs,
        ring = at(stoneRing().centre)
      if (!moon.done && !sky.daylight && sky.moon.elevation >= 2 && ok(living, 'stone-sight', stoneRing().centre) && !moonSeenTonight(g))
        return { when: 'now', text: 'Which stone does the Moon stand over?', hint: 'Stand in the middle of the ring and look along the stones.', target: ring, word }
      if (!noon.done) {
        if (!has('compass'))
          return { when: 'do', text: 'What are the big stones pointing at?', hint: 'Something small and shiny rests in the middle of them.', target: lies('compass'), word }
        // Near enough to noon to walk there in time, and the Sun out to make a shadow.
        if (sky.hour >= 10.5 && sky.hour <= 12.5 && ok(living, 'shadow-bearing', cottage))
          return { when: 'now', text: 'Which way does a shadow point at noon?', hint: 'When the Sun is highest, read a shadow with your compass.', target: at(cottage), word: 'Cottage' }
      }
      return undefined
    }
    case 'pip':
      // Met by play in the meadow, or by name. Someone who found another kin first is led back to its tuft.
      return sky.daylight
        ? { when: 'do', text: 'What does the shy one in the grass want?', hint: 'Be still. Let the wind carry some seeds to it.', target: at(g.play?.den ?? sign), word: 'Shy kin' }
        : undefined
  }
}

/** The call of one kin still in hiding. */
export function callOf(g: Game, id: Id): Call {
  const t = Math.floor(g.living!.t),
    seed = g.living!.seed
  if (stageOf(g, id) === 'ready') {
    const spot = spotsFor(g, id).find((s) => RULES[id].worldReady(t, seed, s))
    return spot
      ? { id, when: 'out', text: 'Someone is about to come out. Who is it?', hint: 'Go and stand close by. Then watch.', target: at(spot), word: 'Someone' }
      : { id, when: 'wait', ...WAITS[id] }
  }
  const now = lead(g, id)
  if (now) return { id, ...now }
  // Rillip's last need is a reading taken in the wet, so a child who still owes it one is told to bring the thermometer.
  return { id, when: 'wait', ...WAITS[id], ...(id === 'dew' ? { hint: 'Be there with a thermometer in the rain, or at a wet dawn.' } : {}) }
}

/**
 * The one kin the child is led to now. A kin that can come out comes first, then a chance that will pass (rain, a
 * storm, the Moon), then the kin the child was last at work on, then the nearest. When every one of them waits for the
 * sky the call says so and points nowhere. Undefined when all six are out, or there is no living valley.
 */
export function kinCall(g: Game): Call | undefined {
  if (!g.living) return undefined
  const newest = newestSign(g)?.id,
    ids = CALL_ORDER.filter((id) => !isEmerged(g, id))
  if (newest) ids.sort((a, b) => Number(b === newest) - Number(a === newest))
  let best: Call | undefined
  const rank = { out: 0, now: 1, do: 2, wait: 3 }
  for (const id of ids) {
    const c = callOf(g, id)
    if (!best || rank[c.when] < rank[best.when]) best = c
  }
  if (best?.when === 'wait' && !skyAt(Math.floor(g.living.t), g.living.seed).daylight) return { ...best, ...NIGHT }
  return best
}
