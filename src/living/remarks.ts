// What the lead companion says at a specimen. Each line is true of this specimen and this sky, in the
// companion's own subject, and every number in it comes from the specimen's data or the almanac.
// A companion says nothing when none of its lines fits (it never makes something up).
//
// A companion wonders aloud and asks the child questions. It points at what to notice. It never states a value
// that an investigation on the same specimen is about to measure (tree height, shadow length, river speed, air or
// river temperature, girth, age, counts), because the child's job is to find those out.
//
// Simplifications (for docs/science.md):
// - Lines that say "rock warms faster than water" or "a clear night cools faster" state the general rule
//   (rock needs less heat per degree than water, and cloud slows the loss of heat to the sky). The only numbers
//   they carry are the model's own air temperature and the Sun's height; no rock temperature exists in the model.
// - "Soil wetness" is the almanac's soil index shown as a percentage of the wettest the soil gets.
import type { Game, Id } from '../game'
import {
  airTemperature,
  clockText,
  coldPool,
  dateText,
  declination,
  dewPoint,
  inLeaf,
  pressureAt,
  rainSince,
  shadowOf,
  skyAt,
  snowing,
  soilMoisture,
  waterTemperature,
} from './almanac'
import { fruitState, hollowDepth, inFlower, visitorsIn30s, windPollinated } from './specimens'
import { taxon } from './taxa'
import { LATITUDE } from './types'
import type { Living, Sky, Specimen, SpecimenKind } from './types'

const round = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d
const pct = (v: number) => `${Math.round(v * 100)}%`
const hourText = (h: number) => {
  const m = Math.round(h * 60)
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

interface Ctx {
  g: Game
  living: Living
  s: Specimen
  sky: Sky
  /** What the player may call it: its real name once identified, otherwise its kind. */
  name: string
  known: boolean
  /** Air temperature in shade where it stands, C. */
  air: number
  river: number
  /** Snow, not rain, is falling at the specimen's height. */
  snow: boolean
}
type Line = (c: Ctx) => string | null

const KIND_WORD: Record<SpecimenKind, string> = {
  tree: 'tree',
  shrub: 'bush',
  flower: 'flower patch',
  moss: 'moss',
  fungus: 'fungus',
  rock: 'rock',
  water: 'river',
  structure: 'structure',
}
const plants = (k: SpecimenKind) => k === 'tree' || k === 'shrub' || k === 'flower' || k === 'moss'
const wet = (c: Ctx) => c.sky.weather.state === 'rain' || c.sky.weather.state === 'storm' || c.snow

/** Picks one of several true lines. Steady for one specimen on one day, different between specimens and days. */
function pick<T>(c: Ctx, options: T[]): T | null {
  if (!options.length) return null
  const h = Math.imul(c.s.seed | 0, 2654435761) ^ Math.imul(c.sky.day + 1, 40503)
  return options[(h >>> 0) % options.length]
}
const upperFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

// ---------- Spriglet: plants ----------

/** True when tomorrow's daylight is longer than today's (days are lengthening). */
function daysLengthening(c: Ctx): boolean {
  const next = skyAt(c.sky.t + 1440, c.living.seed)
  return next.sunset - next.sunrise > c.sky.sunset - c.sky.sunrise
}

/** Lines about this plant's own state: bare, in flower, fruiting, shaded. Each is gated on the data it states. */
const pipSpecific: Line[] = [
  (c) => {
    if (c.s.feature === 'hollow')
      return `This oak is hollow in the middle. The old wood at its heart rotted away, yet the tree lives on. Where do you think its water travels, if not through the middle?`
    return null
  },
  (c) => {
    if (c.s.taxon !== 'bluebell') return null
    return `This ${c.name} flowers early, in the bright weeks before the leaves overhead close over. Why would an early start help a plant on a wood floor?`
  },
  (c) => {
    if (c.s.taxon !== 'sundew') return null
    return `Bog soil has hardly any of the nitrogen plants need to grow. This ${c.name} has found another way to get some. Can you see how, up close?`
  },
  (c) => {
    if (c.s.taxon !== 'sphagnum') return null
    return `This ${c.name} sits in water and never dries out. Press it with a finger. What does it feel like, and where do you think the water goes?`
  },
  (c) => {
    if (c.s.taxon !== 'heather') return null
    return `The leaves of this ${c.name} are tiny scales pressed against the stem. The heath is open and windy. Why might small leaves help here?`
  },
  (c) => {
    if (c.s.taxon !== 'reed') return null
    return `This ${c.name} is a grass that stands in water. Its feathery heads are flowers. There are no petals to call insects, so who carries its pollen?`
  },
  (c) => {
    if (c.s.taxon !== 'champignon') return null
    return `These toadstools stand in a ring. What do you think is going on underground, where the threads of the fungus spread?`
  },
  (c) => {
    if (c.s.taxon !== 'deadlog') return null
    return `A fallen log is a home. Which side of it is damp and shady, and which dries in the Sun? Who would pick which?`
  },
  (c) => {
    // A deciduous tree in winter is bare. Say so instead of claiming it makes sugar.
    const t = taxon(c.s.taxon).tree
    if (c.s.kind !== 'tree' || !t || t.evergreen || c.sky.season !== 'winter') return null
    return pick(c, [
      `This ${c.name} has dropped its leaves, so it cannot make sugar right now. It waits for spring. Can you see the buds on its twigs?`,
      `No leaves, no sugar-making. This ${c.name} rests through the winter and lives on sugar it stored. What do you think the buds on its twigs are waiting for?`,
    ])
  },
  (c) => {
    const t = taxon(c.s.taxon).tree
    if (!t?.evergreen || c.sky.season !== 'winter' || !c.sky.daylight) return null
    return `This ${c.name} keeps its needles all winter, so it can still make a little sugar while the light lasts, until ${hourText(c.sky.sunset)}. Why would keeping needles be worth it?`
  },
  (c) => {
    // In flower: a statement about visitors only when some really come.
    if (!(c.s.kind === 'flower' || c.s.kind === 'shrub') || !inFlower(c.s, c.sky.dayOfYear)) return null
    if (!c.sky.daylight) return null
    // Hazel catkins are wind-pollinated: the wind carries the pollen and there is no nectar to call insects.
    if (windPollinated(c.s))
      return `These catkins make no nectar. The wind carries their pollen to other hazels. What carries the pollen of an insect-pollinated flower?`
    const v = c.s.patch ? visitorsIn30s(c.s, c.sky, c.air) : 0
    if (v > 0)
      return `This ${c.name} is in flower, and insects are visiting it right now. Flowers spend some of the plant's sugar on nectar to call them. Who comes, and how often?`
    if (c.s.patch)
      return `This ${c.name} is in flower, but no insects visit at the moment. What might keep them away: cold, wet, wind or dull light?`
    return `This ${c.name} is in flower today. Flowers make nectar to call insects. Can you see any?`
  },
  (c) => {
    const sh = taxon(c.s.taxon).shrub
    if (c.s.kind !== 'shrub' || !sh?.fruit) return null
    const state = fruitState(c.s, c.sky.dayOfYear, c.living.picked[c.s.id], c.sky.day)
    // The fruit's name would name the shrub, so it is spoken only once the taxon is known.
    const pickedLine = c.known
      ? `Somebody picked the ${sh.fruitName} on this ${c.name} this season. The seeds still need a way to travel. Who else might have eaten them?`
      : `Somebody picked the ripe fruit on this bush this season. The seeds still need a way to travel. Who else might have eaten them?`
    if (state === 'ripe')
      return c.known
        ? `A fruit is how a plant sends its seeds travelling. Ripe ${sh.fruitName} hang on this ${c.name} today. Who would carry the seeds away?`
        : `A fruit is how a plant sends its seeds travelling. Ripe fruit hangs on this bush today. Who would carry the seeds away?`
    if (state === 'unripe')
      return `Fruit is growing on this ${c.name}, but it is not ripe yet. Why would a plant wait before its seeds are ready to travel?`
    if (state === 'picked') return pickedLine
    return null
  },
  (c) => {
    if (c.s.kind !== 'flower' || !c.s.patch?.shaded || !c.sky.sunny) return null
    return `Trees shade this ${c.name} for most of the day, so less light reaches its leaves than it would in the open. How would that change its sugar-making?`
  },
  (c) => {
    if (!plants(c.s.kind) || !c.sky.daylight) return null
    if (c.sky.season !== 'autumn' && c.sky.season !== 'spring') return null
    const longer = daysLengthening(c)
    return longer
      ? `Each day the Sun stays up a little longer than the day before. What might that mean for a ${c.name}?`
      : `Each day the Sun stays up a little less than the day before. What might that mean for a ${c.name}, whose leaves live on light?`
  },
]

const pipGeneral: Line[] = [
  (c) => {
    if (!plants(c.s.kind) || !c.sky.sunny) return null
    const t = taxon(c.s.taxon).tree
    if (c.s.kind !== 'tree' && c.sky.season === 'winter') return null
    if (t && !t.evergreen && c.sky.season === 'winter') return null
    // A tree or shrub still bare in spring, or already bare in autumn, is not making sugar either.
    if (!inLeaf(c.s.taxon, c.sky.dayOfYear, c.s.seed)) return null
    return pick(c, [
      `My leaves make sugar from light, water and air, and this ${c.name} is doing it right now. The Sun is ${round(c.sky.sun.elevation, 0)}° up at ${clockText(c.sky.t)}. At ${hourText(c.sky.sunset)} the sugar-making stops.`,
      `Where do you think this ${c.name} gets the water for its sugar? Soil wetness is ${pct(soilMoisture(c.sky.t, c.living.seed))} today. Its roots drink, and its leaves collect the light.`,
      `Sunshine is the energy this ${c.name} uses to build sugar from water and air. What else would you need to run a sugar factory?`,
    ])
  },
  (c) => {
    if (!plants(c.s.kind) || c.sky.daylight) return null
    return pick(c, [
      `It is ${clockText(c.sky.t)} and the Sun is ${round(-c.sky.sun.elevation, 0)}° below the horizon, so this ${c.name} cannot make sugar. It lives on what it stored today. Light returns at ${hourText(c.sky.sunrise)}.`,
      `Night. What do you think this ${c.name} does with the dark hours? It cannot make sugar until the light returns at ${hourText(c.sky.sunrise)}.`,
    ])
  },
  (c) => {
    if (!plants(c.s.kind) || !c.sky.daylight || c.sky.sunny) return null
    if (c.sky.weather.cover >= 0.5)
      return `Cloud covers ${pct(c.sky.weather.cover)} of the sky, so less light reaches this ${c.name} and its leaves make sugar more slowly than in full Sun. Does the light feel dimmer to you?`
    return `The Sun is only ${round(c.sky.sun.elevation, 0)}° up, so little light reaches this ${c.name} and it makes sugar slowly.`
  },
  (c) => {
    const f = taxon(c.s.taxon).fungus
    if (c.s.kind !== 'fungus' || !f) return null
    const soil = soilMoisture(c.sky.t, c.living.seed)
    const need =
      f.moisture > 0 ? ` It shows its caps only when soil wetness is at least ${pct(f.moisture)}.` : ''
    const how = f.role === 'mycorrhizal' ? 'trades with tree roots instead' : 'feeds on dead wood instead'
    return `I make sugar from light, but a ${c.name} cannot. It ${how}. Soil wetness is ${pct(soil)} today.${need}`
  },
]

const pip: Line[] = [
  (c) => {
    const said = (lines: Line[]) => lines.map((line) => line(c)).filter((t): t is string => !!t)
    // Lines about this very plant come first and are mixed in with one general line, so a visit is rarely the
    // same sentence twice.
    const specific = said(pipSpecific),
      general = said(pipGeneral)
    return pick(c, specific.length ? [...specific, ...general.slice(0, 1)] : general)
  },
]

// ---------- Cindrift: heat ----------

const ember: Line[] = [
  (c) => {
    const hollow = hollowDepth(c.s.x, c.s.y)
    if (hollow < 2 || coldPool(c.sky, hollow) <= 0) return null
    return `The sky is clear and the air is still, and this spot lies in a hollow. Cold air is heavy, so on a night like this it slides downhill and pools in low places. How would a thermometer here compare with one up on the hill?`
  },
  (c) => {
    if (c.s.taxon !== 'pond') return null
    return `This pond is shallow and small. Would it warm up faster or slower in the Sun than the deep river? Think about how much water there is to heat.`
  },
  (c) => {
    if (c.s.kind !== 'rock' || !c.sky.sunny) return null
    const elev = round(c.sky.sun.elevation, 0)
    // Like with like: the air and the river are both measured here, and the sentence says only what they show.
    if (c.air - c.river >= 2)
      return `The Sun is ${elev}° up and shines on this ${c.name}. The air here is ${c.air} °C and the river is cooler than that. Water takes a lot of heat to warm up, and rock takes less. Which would feel warmer if you touched it?`
    if (c.river - c.air >= 2)
      return `The Sun is ${elev}° up and shines on this ${c.name}. The air here is only ${c.air} °C, and the river is warmer than the air. Water holds its heat for a long time. Would the rock be as slow to cool?`
    return `The Sun is ${elev}° up and shines on this ${c.name}. Rock and water both warm in sunshine, but not at the same speed. Which do you think warms faster?`
  },
  (c) => {
    if (c.s.kind !== 'rock' || c.sky.daylight) return null
    const cover = c.sky.weather.cover
    return cover < 0.4
      ? `The Sun is down and only ${pct(cover)} of the sky is cloud, so this ${c.name} sends its heat out to the sky quickly. The air is already ${c.air} °C.`
      : `The Sun is down, but ${pct(cover)} of the sky is cloud. Cloud works like a blanket, so this ${c.name} loses its heat more slowly. The air is ${c.air} °C.`
  },
  (c) => {
    if (c.s.kind !== 'water') return null
    return `Water takes a lot of heat to change temperature, so a river warms and cools slowly. Is it warmer or cooler than the air today? Your thermometer knows.`
  },
  (c) => {
    if (c.s.taxon !== 'cottage') return null
    return `Hot air from a fire rises up the chimney and pulls cold air in under the fire, which is what makes it burn. Which way does the smoke go, and why?`
  },
  (c) => {
    if (
      !c.sky.sunny ||
      !(c.s.kind === 'tree' || c.s.kind === 'shrub' || c.s.kind === 'flower' || c.s.kind === 'structure')
    )
      return null
    const sun = airTemperature(c.sky.t, c.living.seed, { altitude: c.s.altitude, inSun: true })
    if (sun - c.air < 1) return null
    return `Would a thermometer read the same in the Sun as in the shade of this ${c.name}? Try both. Which one tells you the temperature of the air?`
  },
  (c) => {
    if (!wet(c)) return null
    if (c.snow)
      return `Snow is falling, and the air is cold enough to keep it frozen. Melting snow takes heat from the air around it. What do you think happens to the snow when the air warms up?`
    return `Rain is falling at ${round(c.sky.weather.rain, 1)} mm per hour. Rain brings cool air down with it, and evaporating water takes heat from the air.`
  },
]

// ---------- Rillip: water ----------

const dew: Line[] = [
  (c) => {
    if (c.s.taxon !== 'waterwheel' && c.s.taxon !== 'millrace') return null
    return `${round(rainSince(c.sky.t, c.living.seed, 48), 1)} mm of rain fell in the last 48 hours. The more water in the mill race, the harder it pushes the wheel. Does the wheel look quick or slow to you?`
  },
  (c) => {
    if (c.s.taxon !== 'waterfall') return null
    return `The water drops over a step of hard rock into a pool it has dug for itself. Why do you think the pool is so deep right under the falling water?`
  },
  (c) => {
    if (c.s.taxon !== 'steppingstones') return null
    return `These stones are for crossing when the river is low. Rain makes a river fuller and faster. How could you tell, from the bank, whether it is safe to cross?`
  },
  (c) => {
    if (c.s.taxon !== 'pond') return null
    return `Still water is a good home for small animals. What do you think lives under the weed, and who might change with the seasons?`
  },
  (c) => {
    const w = c.s.water
    if (c.s.kind !== 'water' || !w) return null
    return `${round(rainSince(c.sky.t, c.living.seed, 48), 1)} mm of rain fell in the last 48 hours, and more rain means a faster river. Does the water look quick or lazy to you? Which bank looks faster?`
  },
  (c) => {
    if (!wet(c)) return null
    if (c.snow)
      return `Snow is falling and piling up. The soil is ${pct(soilMoisture(c.sky.t, c.living.seed))} wet. When the snow melts, the water soaks in or runs off toward the river. Where do you think it goes first?`
    return `It is raining ${round(c.sky.weather.rain, 1)} mm per hour. The soil is ${pct(soilMoisture(c.sky.t, c.living.seed))} wet, and what it cannot soak up runs off toward the river.`
  },
  (c) => {
    if (!c.sky.weather.fog) return null
    const d = round(dewPoint(c.sky.t, c.living.seed, c.s.altitude), 1)
    // The almanac never lets the dew point rise above the air, so the air is at or above it.
    if (c.air - d < 0.05)
      return `Fog! The air has cooled all the way to its dew point, ${d} °C. Below that, its water vapour turns to tiny drops. Can you see them hanging in the air?`
    if (c.air - d > 1.5)
      return `Fog! The dew point here is ${d} °C. When air cools down to its dew point, its water vapour turns to tiny drops.`
    return `Fog! The dew point here is ${d} °C. When air cools down to its dew point, its water vapour turns to tiny drops, and the air here is not far above it.`
  },
  (c) => {
    if (!c.known || !c.s.tree || (c.s.taxon !== 'willow' && c.s.taxon !== 'alder')) return null
    return `This ${c.name} likes wet ground. Is there water close by? Look for the river. How near does it have to be for roots to drink from it?`
  },
  (c) => {
    if (!plants(c.s.kind) || !c.sky.daylight) return null
    const soil = soilMoisture(c.sky.t, c.living.seed),
      rain = rainSince(c.sky.t, c.living.seed, 48)
    if (rain >= 1) return null
    return `No rain for two days. The soil here is ${pct(soil)} wet, and this ${c.name} can only use water that soaks down to its roots.`
  },
]

// ---------- Zipfinch: compass and storms ----------

const volt: Line[] = [
  (c) => {
    if (c.s.taxon !== 'magnetite') return null
    return `A compass needle is a tiny magnet. What do you think it will do if you hold it close to this stone?`
  },
  (c) => {
    if (c.s.feature !== 'scar') return null
    return `A long scar runs down this oak. Lightning heats sap so fast that it turns to steam and splits the bark. What does a bolt look for as it comes down?`
  },
  (c) => {
    if (c.s.taxon !== 'standingstone') return null
    return `A compass needle points north. The Sun rises in a different place on the horizon as the seasons turn. Do these stones point anywhere special? Stand in the middle and look along them.`
  },
  (c) => {
    if (!(c.sky.weather.thunder || c.sky.weather.state === 'storm')) return null
    const w = c.sky.weather,
      h = c.s.tree?.height ?? c.s.structure?.height
    const tall =
      h !== undefined ? ` Is this ${c.name} one of the tallest things around? Lightning likes those.` : ''
    return `Storm! The wind is ${round(w.windSpeed, 0)} m/s and pressure is ${round(w.pressure, 0)} hPa. A lightning flash is a huge spark.${tall}`
  },
  (c) => {
    const drop = pressureAt(c.sky.t - 180, c.living.seed) - pressureAt(c.sky.t, c.living.seed)
    if (drop < 2) return null
    return `Pressure has fallen ${round(drop, 1)} hPa in 3 hours and now reads ${round(c.sky.weather.pressure, 0)} hPa. Falling pressure often comes before wind and rain.`
  },
  (c) => {
    const sh = shadowOf(1, c.sky)
    if (!sh) return null
    return `A compass needle points north by Earth's magnetism, and the Sun is up, so a stick makes a shadow. Which way would it point? The compass can check you.`
  },
  (c) => {
    const w = c.sky.weather
    // On the water the child is timing a flow in m/s, so a wind speed in the same unit could echo an answer.
    if (w.windSpeed < 3 || c.s.kind === 'water') return null
    return `The wind blows from ${round(w.windFrom, 0)}° at ${round(w.windSpeed, 1)} m/s. A compass tells you which way that is.`
  },
]

// ---------- Shardle: rocks ----------

const stone: Line[] = [
  (c) => {
    if (c.s.taxon !== 'flowstone') return null
    return `Water seeping through limestone carries a little of it along. Where a drop hangs or runs, it leaves a speck behind. What would a very long time of that build?`
  },
  (c) => {
    if (c.s.taxon !== 'magnetite') return null
    return `This ${c.name} feels very heavy for its size. Lift a hand sample and compare it with granite. What might be in it?`
  },
  (c) => {
    const r = c.s.rock,
      t = taxon(c.s.taxon).rock
    if (c.s.kind !== 'rock' || !r || !t) return null
    if (c.known && t.fizzes && rainSince(c.sky.t, c.living.seed, 24) >= 1)
      return `${round(rainSince(c.sky.t, c.living.seed, 24), 1)} mm of rain fell in the last day. Rain is a weak acid and slowly dissolves rock made of calcium carbonate, like this ${c.name}.`
    const sample = `A hand sample from it weighs ${round(r.sampleMass, 0)} g and fills ${round(r.sampleVolume, 0)} cm³. How much does each cubic centimetre weigh?`
    return c.known ? `This ${c.name} is a ${t.family} rock with ${t.texture}. ${sample}` : sample
  },
  (c) => {
    const r = c.s.rock
    if (c.s.kind !== 'rock' || !r || r.lichen < 0.05) return null
    return `Lichen covers ${pct(r.lichen)} of this rock's north face. Lichens grow very slowly, so this rock has sat undisturbed for a long time.`
  },
  (c) => {
    const w = c.s.water
    if (c.s.kind !== 'water' || !w || w.bank === 'straight') return null
    return w.bank === 'outer'
      ? `This is the outside of a bend. Fast water carries sand and grit off the bank. Does the water look quicker here than on the other bank?`
      : `This is the inside of a bend. Slow water drops its sand and grit, which builds a bar. What does the bank here look like where the water runs slow?`
  },
  (c) => {
    if (c.air > 0 || c.s.kind !== 'rock') return null
    return `It is ${c.air} °C. Water in cracks freezes and swells, and over many winters that splits rock apart.`
  },
  (c) => {
    if (c.s.kind !== 'tree' || !c.s.tree) return null
    return `The soil this ${c.name} grows in began as rock. Wind, water and roots break rock into grains over a very long time. How many winters would that take?`
  },
]

// ---------- Horolune: the sky and time ----------

const luna: Line[] = [
  (c) => {
    if (c.s.taxon !== 'standingstone') return null
    return `At ${clockText(c.sky.t)} the Sun stands in one part of the sky. It rises in a different place through the year, and these stones were set to mark some of those places. Where is the Sun compared with the stones now?`
  },
  (c) => {
    const h = c.s.tree?.height ?? c.s.structure?.height
    const sh = h !== undefined ? shadowOf(h, c.sky) : null
    if (!sh || h === undefined) return null
    const low = c.sky.sun.elevation < 45
    return `At ${clockText(c.sky.t)} the Sun is ${round(c.sky.sun.elevation, 0)}° up. ${low ? 'A low Sun makes long shadows.' : 'A high Sun makes short shadows.'} How long do you think the shadow of this ${c.name} is?`
  },
  (c) => {
    const m = c.sky.moon
    if (c.sky.daylight || m.elevation <= 0) return null
    const label = m.name.endsWith('Moon')
      ? m.name.toLowerCase().replace('moon', 'Moon')
      : m.name.toLowerCase()
    return `The Moon is ${round(m.elevation, 0)}° above the horizon tonight, a ${label}. The Sun always lights half of the Moon. The phase is how much of that lit half faces us, and tonight it is ${pct(m.lit)} of the face we see.`
  },
  (c) => {
    if (!c.sky.daylight || (c.sky.weather.cover < 0.8 && !c.sky.weather.fog)) return null
    return `Cloud hides the Sun, but it is still ${round(c.sky.sun.elevation, 0)}° up at ${clockText(c.sky.t)}. No direct sunlight means no shadows to read.`
  },
  (c) => {
    if (!c.sky.daylight) return null
    return `Today the Sun is up for ${round(c.sky.sunset - c.sky.sunrise, 1)} hours, from ${hourText(c.sky.sunrise)} to ${hourText(c.sky.sunset)}. Will tomorrow be longer or shorter?`
  },
  (c) => {
    const noon = 90 - LATITUDE + declination(c.sky.dayOfYear)
    return `It is ${dateText(c.sky.t)}. Today at noon the Sun climbs to ${round(noon, 0)}° at most, and then it sinks again.`
  },
]

const lines: Record<Id, Line[]> = { pip, ember, dew, volt, stone, luna }

/** One true, specific thing the lead companion says here and now, or null when it has nothing honest to add. */
export function remark(g: Game, s: Specimen, sky: Sky): { who: Id; text: string } | null {
  const living = g.living
  if (!living) return null
  const known = living.known.includes(s.taxon)
  const c: Ctx = {
    g,
    living,
    s,
    sky,
    known,
    name: known ? taxon(s.taxon).common.toLowerCase() : KIND_WORD[s.kind],
    air: airTemperature(sky.t, living.seed, { altitude: s.altitude, inSun: false }),
    river: waterTemperature(sky.t, living.seed),
    snow: snowing(sky.t, living.seed, s.altitude),
  }
  for (const line of lines[g.lead] ?? []) {
    const text = line(c)
    if (text) return { who: g.lead, text }
  }
  return null
}
