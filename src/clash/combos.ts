/**
 * Together moves: two or three companions use their elements side by side to make something new. Each combo is a
 * true thing about nature, with the place and sky it really needs. Pure: no DOM.
 *
 * Several combos share a pair (water + sky is a rainbow, a moon tide or frost), so `combosFor` lists every match
 * in order and the engine fires the first whose needs hold here. Rainbow comes first for fire + water, so on a
 * low-Sun morning the spray makes colour; steam is what fire and water make at other times.
 */
import type { ComboDef, Element, Surroundings } from './types'

const ELEMENTS: Element[] = ['leaf', 'fire', 'water', 'spark', 'earth', 'sky']
const sorted = (e: readonly Element[]) => [...e].sort()
const same = (a: readonly Element[], b: readonly Element[]) => a.length === b.length && a.every((x, i) => x === b[i])

/** A combo may also form from these other multisets (for example Rainbow: fire + water or sky + water). */
export type ComboDefWith = ComboDef & { also?: Element[][] }

export const COMBOS: ComboDefWith[] = [
  {
    id: 'rainbow',
    name: 'Rainbow Arc',
    members: sorted(['fire', 'water']),
    needs: (s) =>
      s.sky.sunElevation <= 0
        ? 'The Sun has to be up, or there is no light to bend.'
        : s.sky.sunElevation >= 42
          ? 'The spray needs the Sun low behind you to bend into colour. It is too high right now.'
          : s.sky.cover >= 0.7
            ? 'Thick cloud hides the Sun, so the spray has no light to bend.'
            : null,
    power: 1.3,
    effect: 'dazzle',
    why: 'Sunlight bends in water drops and splits into colours, only when the Sun is low behind you. The colour comes from the sunlight, not from the fire.',
    hint: 'Water drops and a low Sun.',
  },
  {
    id: 'steam',
    name: 'Steam Burst',
    members: sorted(['fire', 'water']),
    needs: (s) => (s.sky.rain >= 2.5 ? 'Heavy rain puts the flame out before it can boil any water.' : null),
    power: 1.4,
    effect: 'push',
    why: 'Heat turns water into steam, which takes far more room and pushes hard.',
    hint: 'Something hot and something wet.',
  },
  {
    id: 'mudslide',
    name: 'Mudslide',
    members: sorted(['earth', 'water']),
    needs: (s) =>
      s.ground.slope >= 0.08 || s.ground.kind === 'dirt' || s.ground.kind === 'sand'
        ? null
        : 'Wet soil needs a slope to slide down, or loose dirt or sand to turn to mud.',
    power: 1.4,
    effect: 'push',
    why: 'Wet soil is heavy and slick, so it slides downhill.',
    hint: 'Water and soil on a slope.',
  },
  {
    id: 'storm-spark',
    name: 'Storm Spark',
    members: sorted(['spark', 'water']),
    needs: (s) =>
      s.water.near || s.sky.rain > 0 ? null : 'The zap needs water close by to spread through.',
    power: 1.6,
    effect: 'none',
    why: 'Water with a little salt in it carries electricity, so the zap spreads.',
    hint: 'A zap with water around.',
  },
  {
    id: 'seed-gale',
    name: 'Seed Gale',
    members: sorted(['fire', 'leaf']),
    also: [sorted(['leaf', 'sky'])],
    needs: (s) =>
      s.plants.count < 1
        ? 'Seeds need plants close by to come from.'
        : s.sky.sunny || s.sky.windSpeed >= 4
          ? null
          : 'Seeds need warm rising air or a breeze to carry them. The air is still and cool.',
    power: 1.3,
    effect: 'none',
    why: 'Light seeds ride rising or moving air a long way.',
    hint: 'Plants and a rising or moving air.',
  },
  {
    id: 'lodestone',
    name: 'Lodestone Pull',
    members: sorted(['earth', 'spark']),
    needs: (s) => (s.ground.rocks >= 1 ? null : 'There are no rocks close by for the magnet to pull.'),
    power: 1.2,
    effect: 'shield',
    why: 'Electric current in a coil makes a magnet, and iron-rich rock jumps to it.',
    hint: 'A coil of current and rocks.',
  },
  {
    id: 'moon-tide',
    name: 'Moon Tide',
    members: sorted(['sky', 'water']),
    needs: (s) =>
      s.place !== 'coast-path'
        ? 'Only the sea rises with the Moon. Rivers are too small to feel it. Try the coast path.'
        : s.sky.moonUp
          ? null
          : 'The Moon has to be up to pull on the sea.',
    power: 1.5,
    effect: 'push',
    why: "The Moon's pull raises the sea. Rivers are too small to feel it.",
    hint: 'Moonlight and the sea.',
  },
  {
    id: 'frost',
    name: 'Frost Lace',
    members: sorted(['sky', 'water']),
    needs: (s) =>
      !s.sky.night
        ? 'Frost forms on clear nights, when the ground loses its heat to the sky.'
        : s.sky.cover >= 0.35 || s.sky.fog
          ? 'Cloud keeps the heat in, so frost needs a clear sky.'
          : s.sky.air > 3
            ? 'The air is still too warm, at ' + Math.round(s.sky.air) + ' degrees.'
            : null,
    power: 1.2,
    effect: 'dazzle',
    why: 'On clear nights the ground loses heat to the sky and dew freezes.',
    hint: 'A clear, cold night.',
  },
  {
    id: 'thunderhead',
    name: 'Thunderhead',
    members: sorted(['fire', 'spark']),
    needs: (s) =>
      s.sky.thunder || s.sky.sunny ? null : 'Warm air has to rise in the Sun, or a storm has to be brewing.',
    power: 1.6,
    effect: 'none',
    why: 'Warm wet air rises, builds tall clouds, and they fill with charge.',
    hint: 'Heat rising and a spark.',
  },
  {
    id: 'bloom',
    name: 'Bloom',
    members: sorted(['fire', 'leaf', 'water']),
    needs: (s) => (s.sky.sunElevation > 0 ? null : 'Plants need daylight to grow.'),
    power: 1,
    effect: 'heal',
    why: 'Water and light are what a plant needs to grow.',
    hint: 'Water, light and leaves together.',
  },
]
export const comboById = (id: string): ComboDef | undefined => COMBOS.find((c) => c.id === id)

/** Every combo this multiset of elements can make, in order (Rainbow first for fire and water). Order-free. */
export function combosFor(elements: readonly Element[]): ComboDef[] {
  const e = sorted(elements)
  return COMBOS.filter((c) => same(e, c.members) || (c.also ?? []).some((a) => same(e, a)))
}

/** The first combo these elements can make (order of the list), or null. Order-free. */
export function comboFor(elements: readonly Element[]): ComboDef | null {
  return combosFor(elements)[0] ?? null
}

/** The combo to fire here: the first whose needs hold, else the first match (its needs say what is missing). */
export function bestComboFor(elements: readonly Element[], s: Surroundings): { combo: ComboDef; ready: boolean } | null {
  const all = combosFor(elements)
  if (!all.length) return null
  const ready = all.find((c) => c.needs(s) === null)
  return ready ? { combo: ready, ready: true } : { combo: all[0], ready: false }
}

/** Keeps only known combo ids, once each, in order. Anything else (a damaged save) is dropped. */
export function restoreTogether(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const id of raw) if (typeof id === 'string' && COMBOS.some((c) => c.id === id) && !out.includes(id)) out.push(id)
  return out
}

export { ELEMENTS }
