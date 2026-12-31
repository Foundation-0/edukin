// Wonders: rare, real, beautiful events that happen only when the almanac says so.
// Every `strength` is a pure function of (minute, save seed, place). 0 means absent. Present means
// above 0 (never below 0.05), up to 1 at its best. Nothing here uses Math.random.
//
// Dates are days of the year counted from 1 January = day 0 (the almanac's calendar: 365 days, 28-day
// February). A window is inclusive at both ends.
//
// Known simplifications, also for docs/science.md:
// - The almanac keeps one cloud cover number for the whole sky, so a rainbow cannot wait for a gap in
//   the cloud. See RAIN_GAP_COVER and the rainbow entry.
// - The almanac has one high cloud genus, 'cirrus'. See the Moon halo entry.
// - The life-cycle dates (frogspawn, swallows, bluebells, mayflies) come from British sources. The valley sits near
//   45 degrees north, where spring runs somewhat earlier, and we have no source for the exact shift, so the
//   field book says the dates are close, not exact.
// - Place.altitude is metres above the meadow, the same unit the almanac's `altitude` argument uses.
import { DAY, type Minutes } from '../living/types'
import { airTemperature, dewPoint, rainSince, skyAt, waterTemperature, weatherAt } from '../living/almanac'
import { placeAt } from './geography'
import type { Place, PlaceId, WonderDef, WonderId } from './types'

// ---------- calendar helpers ----------

const MONTH_START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
/** Day of the year (0 to 364) of a calendar date. */
export const dayOf = (month: number, dom: number) => MONTH_START[month - 1] + dom - 1
const dayNow = (t: Minutes) => (((Math.floor(t / DAY) % 365) + 365) % 365) as number
const between = (d: number, a: number, b: number) => d >= a && d <= b
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
/** Present wonders never read below this, so callers can treat > 0 as "it is happening". */
const floor = (x: number) => Math.max(0.05, Math.min(1, x))
const inPlaces = (at: Place, ids: PlaceId[]) => ids.includes(placeAt(at))
/** Outdoors under the sky: everywhere except inside Echo Cave. */
const outdoors = (at: Place) => placeAt(at) !== 'echo-cave'

/** The wonders' definitions use these shared places. */
const WATER_PLACES: PlaceId[] = ['sunleaf-meadow', 'willow-banks', 'amber-orchard', 'reed-pond', 'waterfall', 'stepping-stones', 'old-mill', 'coast-path', 'crystal-grove', 'old-wood', 'heath']

// ---------- 1. Rainbow ----------

/**
 * Design rule: rain now or ended under 30 minutes ago, the Sun visible (cloud cover under 0.8), Sun
 * 0 to 42 degrees up. WEAKNESS: in the almanac, rain means cover 1 and the sky after rain is still
 * stratus at cover 0.89 to 0.90, so "under 0.8" can never be true together with recent rain; the
 * rainbow would never happen. A real rainbow needs the Sun to shine through a gap while rain falls
 * elsewhere, which one cover number cannot express. We therefore accept cover up to
 * RAIN_GAP_COVER (the thinnest sky the almanac gives right after rain, the cloud breaking up) and
 * count the thinner sky as a brighter bow. Request for the almanac owner: a "broken cloud after rain"
 * term so this threshold can go back to 0.8.
 */
export const RAIN_GAP_COVER = 0.92
const SUN_MAX_ELEVATION = 42

/** Minutes since rain last fell (0 if falling now), or null if none in the last 29 minutes. Liquid rain only. */
function minutesSinceRain(t: Minutes, seed: number): number | null {
  for (let k = 0; k < 30; k++) {
    const w = weatherAt(t - k, seed)
    if (w.rain > 0 && airTemperature(t - k, seed, { altitude: 0 }) > 1) return k
  }
  return null
}

function rainbowStrength(t: Minutes, seed: number, at: Place): number {
  if (!outdoors(at)) return 0
  const s = skyAt(t, seed)
  if (s.sun.elevation <= 0 || s.sun.elevation > SUN_MAX_ELEVATION) return 0
  if (s.weather.cover > RAIN_GAP_COVER) return 0
  const k = minutesSinceRain(t, seed)
  if (k === null) return 0
  const lowSun = 1 - 0.55 * (s.sun.elevation / SUN_MAX_ELEVATION)
  const fresh = 1 - 0.4 * (k / 30)
  const thin = clamp(1.45 - s.weather.cover, 0.35, 1)
  return floor(lowSun * fresh * thin)
}

// ---------- 2. Dawn wonders: mist, dew webs, hoar frost ----------

const dawnHour = (t: Minutes, seed: number) => {
  const s = skyAt(t, seed)
  return { s, offset: s.hour - s.sunrise }
}

/** Mist over the water. Dawn +-1 h, air within 1 C of dew point, wind under 2 m/s (design table). */
function mistStrength(t: Minutes, seed: number, at: Place): number {
  if (!inPlaces(at, WATER_PLACES)) return 0
  const { s, offset } = dawnHour(t, seed)
  if (Math.abs(offset) > 1) return 0
  if (s.weather.windSpeed >= 2) return 0
  const gap = airTemperature(t, seed, { altitude: at.altitude }) - dewPoint(t, seed, at.altitude)
  if (gap > 1) return 0
  const fade = 1 - 0.5 * Math.abs(offset)
  return floor((1 - clamp(gap, 0, 1) * 0.6) * fade)
}

/** Dew on webs: dawn, clear calm night, air reached the dew point, still above freezing. */
function dewStrength(t: Minutes, seed: number, at: Place): number {
  if (!outdoors(at)) return 0
  const { s, offset } = dawnHour(t, seed)
  if (offset < -1 || offset > 1.5) return 0
  if (s.weather.state !== 'clear' || s.weather.windSpeed >= 2) return 0
  const air = airTemperature(t, seed, { altitude: at.altitude })
  if (air <= 0.5) return 0
  const gap = air - dewPoint(t, seed, at.altitude)
  if (gap > 1) return 0
  // The sun makes the beads sparkle most just after it clears the trees, then they dry.
  const fade = offset < 0.25 ? 0.6 + 0.4 * ((offset + 1) / 1.25) : 1 - 0.55 * ((offset - 0.25) / 1.25)
  return floor(fade)
}

/** Hoar frost: dawn, clear calm night, air at or below 0 C. */
function frostStrength(t: Minutes, seed: number, at: Place): number {
  if (!outdoors(at)) return 0
  const { s, offset } = dawnHour(t, seed)
  if (offset < -1 || offset > 1.5) return 0
  if (s.weather.state !== 'clear' || s.weather.windSpeed >= 2) return 0
  const air = airTemperature(t, seed, { altitude: at.altitude })
  if (air > 0) return 0
  const cold = clamp(0.4 + -air / 6, 0.4, 1)
  const melt = offset > 0.5 ? 1 - 0.5 * ((offset - 0.5) / 1) : 1
  return floor(cold * melt)
}

// ---------- 3. Meteor showers ----------

interface Shower {
  name: string
  /** First, peak and last NIGHT (a night starts on that evening and runs past midnight). */
  first: number
  peak: number
  last: number
  /** Zenithal hourly rate at the peak, scaled to 1 = 150 an hour. */
  zhr: number
}
/**
 * Dates and peaks from the International Meteor Organization shower calendar
 * (https://www.imo.net/resources/calendar/). Perseids: 17 Jul to 24 Aug, peak night 12 to 13 Aug,
 * about 100 an hour. Geminids: 4 to 17 Dec, peak night 13 to 14 Dec, about 150 an hour.
 */
export const SHOWERS: Shower[] = [
  { name: 'Perseids', first: dayOf(7, 17), peak: dayOf(8, 12), last: dayOf(8, 24), zhr: 100 / 150 },
  { name: 'Geminids', first: dayOf(12, 4), peak: dayOf(12, 13), last: dayOf(12, 17), zhr: 1 },
]

/** The night a minute belongs to: the evening's day number, so 01:00 on 13 Aug belongs to night 12 Aug. */
const nightOf = (t: Minutes) => Math.floor((t - 12 * 60) / DAY)

/** Weather-free rate of the strongest shower on this night, 0 to 1. Rises to the peak night, then falls. */
export function meteorRate(t: Minutes): number {
  const n = ((nightOf(t) % 365) + 365) % 365
  let best = 0
  for (const sh of SHOWERS) {
    if (n < sh.first || n > sh.last) continue
    const rise = sh.peak - sh.first + 1
    const fall = sh.last - sh.peak + 1
    const x = n <= sh.peak ? (sh.peak - n) / rise : (n - sh.peak) / fall
    best = Math.max(best, sh.zhr * (1 - x) * (1 - x))
  }
  return best
}

/** Name of the shower whose window holds this night, or null. */
export function showerOn(t: Minutes): string | null {
  const n = ((nightOf(t) % 365) + 365) % 365
  const sh = SHOWERS.find((x) => n >= x.first && n <= x.last)
  return sh ? sh.name : null
}

function meteorStrength(t: Minutes, seed: number, at: Place): number {
  if (!outdoors(at)) return 0
  const rate = meteorRate(t)
  if (rate <= 0) return 0
  const s = skyAt(t, seed)
  if (s.sun.elevation >= -12) return 0 // not dark yet (or dawn already)
  if (!(s.hour >= 22 || s.hour < 12)) return 0 // after 22:00
  if (s.weather.state !== 'clear') return 0
  // A bright Moon washes out the faint ones.
  const moonlight = s.moon.lit * clamp(s.moon.elevation / 20, 0, 1)
  return floor(rate * (1 - 0.55 * moonlight))
}

// ---------- 4. Moon halo ----------

/**
 * Design rule: cirrostratus and the Moon up. WEAKNESS: the almanac has one high cloud genus,
 * 'cirrus' (cover 0.15, only in a clear, high-pressure sky while the pressure is falling), and no
 * separate cirrostratus. We read 'cirrus' as thin high ice cloud. The real link is kept (cirrostratus
 * sheets arrive ahead of a warm front, when the pressure is falling) but a real halo needs a thin
 * veil, not scattered wisps, and the model cannot tell those apart. Also needs the Moon more than
 * 3 degrees up, at least a third lit, and a dark sky.
 */
function haloStrength(t: Minutes, seed: number, at: Place): number {
  if (!outdoors(at)) return 0
  const s = skyAt(t, seed)
  if (s.weather.cloud !== 'cirrus') return 0
  if (s.moon.elevation <= 3 || s.moon.lit < 0.33) return 0
  if (s.sun.elevation > -6) return 0
  return floor(s.moon.lit * clamp(s.moon.elevation / 20, 0.3, 1))
}

// ---------- 5. Life-cycle wonders ----------

/**
 * Fairy ring. Rings of the fairy ring champignon (Marasmius oreades) fruit in grass from late
 * summer through autumn, flushing after rain. Source: Royal Horticultural Society, "Fairy rings"
 * (https://www.rhs.org.uk/disease/fairy-rings). Window September to November, 2 mm or more of rain in
 * the last 3 days, in the meadow.
 */
const FAIRY_FROM = dayOf(9, 1)
const FAIRY_TO = dayOf(11, 30)
function fairyStrength(t: Minutes, seed: number, at: Place): number {
  if (!inPlaces(at, ['sunleaf-meadow'])) return 0
  if (!between(dayNow(t), FAIRY_FROM, FAIRY_TO)) return 0
  const wet = rainSince(t, seed, 72)
  if (wet < 2) return 0
  const fresh = rainSince(t, seed, 24) > 0.5 ? 1 : 0.65
  return floor(clamp(wet / 12, 0.3, 1) * fresh)
}

/**
 * Frogspawn and tadpoles. Common frogs spawn from February to March in Britain; the design shifts
 * it to March to 9 April for this valley. Tadpoles hatch after about 2 to 3 weeks and live in the pond until
 * June. Source: Woodland Trust and Froglife, "Common frog".
 * https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/animals/amphibians/common-frog/
 */
const SPAWN_FROM = dayOf(3, 1)
const SPAWN_TO = dayOf(4, 9)
const TADPOLE_FROM = dayOf(4, 10)
const TADPOLE_TO = dayOf(6, 30)
export function frogStage(t: Minutes): 'spawn' | 'tadpoles' | null {
  const d = dayNow(t)
  if (between(d, SPAWN_FROM, SPAWN_TO)) return 'spawn'
  if (between(d, TADPOLE_FROM, TADPOLE_TO)) return 'tadpoles'
  return null
}
function frogStrength(t: Minutes, seed: number, at: Place): number {
  if (!inPlaces(at, ['reed-pond'])) return 0
  const stage = frogStage(t)
  if (!stage) return 0
  const d = dayNow(t)
  // Spawn thickens through March and the first tadpoles are tiny. The big ones are in May.
  if (stage === 'spawn') return floor(0.55 + 0.45 * ((d - SPAWN_FROM) / (SPAWN_TO - SPAWN_FROM)))
  return floor(0.45 + 0.55 * Math.sin((Math.PI * (d - TADPOLE_FROM)) / (TADPOLE_TO - TADPOLE_FROM + 1)))
}

/**
 * Dawn chorus. Birds sing most in the breeding season, loudest around sunrise. Source: RSPB, "Dawn
 * chorus" (https://www.rspb.org.uk/birds-and-wildlife/advice/how-you-can-help-birds/dawn-chorus/)
 * and BTO. Window April to June, from 30 minutes before to 60 minutes after sunrise.
 */
const CHORUS_FROM = dayOf(4, 1)
const CHORUS_TO = dayOf(6, 30)
function chorusStrength(t: Minutes, seed: number, at: Place): number {
  if (!outdoors(at)) return 0
  if (!between(dayNow(t), CHORUS_FROM, CHORUS_TO)) return 0
  const s = skyAt(t, seed)
  const offset = s.hour - s.sunrise
  if (offset < -0.5 || offset > 1) return 0
  let v = 1 - Math.abs(offset + 0.15) / 1.3
  if (s.weather.rain > 0) v *= 0.4 // birds hush in rain
  if (s.weather.windSpeed > 8) v *= 0.6
  return floor(v)
}

/**
 * Glow-worms. Adult females glow on warm, dry, still-ish nights, from dusk until about midnight or
 * a little later, in June to August. Source: Buglife and the UK Glow-worm Survey
 * (https://www.buglife.org.uk/bugs/bug-directory/glow-worm/). Window 15 June to 15 August, dark,
 * air above 10 C, no rain, on the heath edge and in hedgerows (the orchard).
 */
const GLOW_FROM = dayOf(6, 15)
const GLOW_TO = dayOf(8, 15)
function glowStrength(t: Minutes, seed: number, at: Place): number {
  if (!inPlaces(at, ['heath', 'amber-orchard'])) return 0
  if (!between(dayNow(t), GLOW_FROM, GLOW_TO)) return 0
  const s = skyAt(t, seed)
  if (s.sun.elevation >= -8) return 0
  if (!(s.hour >= 21 || s.hour < 2)) return 0
  if (s.weather.rain > 0) return 0
  const air = airTemperature(t, seed, { altitude: at.altitude })
  if (air <= 10) return 0
  const moonlight = s.moon.lit * clamp(s.moon.elevation / 20, 0, 1)
  return floor(clamp((air - 10) / 8, 0.3, 1) * (1 - 0.35 * moonlight))
}

/**
 * Swallows. They reach Britain in April and leave in September. Source: BTO, "Swallow"
 * (https://www.bto.org/understanding-birds/birdfacts/swallow) and RSPB. Arrive about 10 April, leave
 * about 20 September; seen in daylight over meadows and water.
 */
const SWALLOW_FROM = dayOf(4, 10)
const SWALLOW_TO = dayOf(9, 20)
function swallowStrength(t: Minutes, seed: number, at: Place): number {
  if (!inPlaces(at, ['sunleaf-meadow', 'willow-banks', 'old-mill', 'reed-pond'])) return 0
  if (!between(dayNow(t), SWALLOW_FROM, SWALLOW_TO)) return 0
  const s = skyAt(t, seed)
  if (s.sun.elevation <= 0) return 0
  // More insects fly when it is warm and dry, so more swallows hunt.
  const wet = s.weather.rain > 0 ? 0.45 : 1
  const warm = clamp((airTemperature(t, seed, { altitude: 0 }) - 5) / 15, 0.35, 1)
  return floor(wet * warm)
}

/**
 * Bluebell carpet. Native bluebells flower under the bare trees before the canopy closes. Source:
 * Woodland Trust (https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/bluebell/).
 * Window mid April (15 Apr) to late May (25 May), in the Old Wood, by day.
 */
const BLUEBELL_FROM = dayOf(4, 15)
const BLUEBELL_TO = dayOf(5, 25)
function bluebellStrength(t: Minutes, seed: number, at: Place): number {
  if (!inPlaces(at, ['old-wood'])) return 0
  const d = dayNow(t)
  if (!between(d, BLUEBELL_FROM, BLUEBELL_TO)) return 0
  if (skyAt(t, seed).sun.elevation <= 0) return 0
  const span = BLUEBELL_TO - BLUEBELL_FROM
  const up = clamp((d - BLUEBELL_FROM + 1) / 9, 0, 1)
  const down = clamp((BLUEBELL_TO - d + 1) / 8, 0, 1)
  return floor(Math.min(up, down) * (0.85 + 0.15 * Math.sin((Math.PI * (d - BLUEBELL_FROM)) / span)))
}

/**
 * Mayfly swarm. Adults of the common mayfly (Ephemera danica) hatch in May and June and the males
 * dance in swarms over water in the evening; adults live only a day or two. Source: Freshwater
 * Biological Association (https://www.fba.org.uk/) and the Wildlife Trusts, "Mayflies".
 * Window May to June, from 2 hours before sunset to half an hour after, calm (under 2.5 m/s), warm
 * (12 C or more) and dry, beside the river.
 */
const MAYFLY_FROM = dayOf(5, 1)
const MAYFLY_TO = dayOf(6, 30)
function mayflyStrength(t: Minutes, seed: number, at: Place): number {
  if (!inPlaces(at, ['willow-banks', 'sunleaf-meadow', 'stepping-stones', 'old-mill'])) return 0
  if (!between(dayNow(t), MAYFLY_FROM, MAYFLY_TO)) return 0
  const s = skyAt(t, seed)
  const toSunset = s.sunset - s.hour
  if (toSunset > 2 || toSunset < -0.5) return 0
  if (s.weather.windSpeed >= 2.5 || s.weather.rain > 0) return 0
  const air = airTemperature(t, seed, { altitude: at.altitude })
  if (air < 12) return 0
  // The water is warm enough in late spring; the swarm peaks just before sunset.
  const peak = 1 - Math.abs(toSunset - 0.4) / 1.8
  return floor(peak * clamp((air - 10) / 10, 0.4, 1) * (waterTemperature(t, seed) > 8 ? 1 : 0.7))
}

// ---------- the table ----------

export interface WonderDefW extends WonderDef {
  /** The question on the front of its postcard. The back (`explain`) answers it. */
  ask: string
  /** What the child saw, in their own plain words, for the front of its postcard. */
  saw: string
  /** When it can happen, in plain words (field book). The dates come from Britain. */
  when: string
  /** Where the dates and facts come from. */
  source: string
}

export const WONDERS: Record<WonderId, WonderDefW> = {
  rainbow: {
    id: 'rainbow',
    saw: 'A bow of colours stood over the valley, red on the outside.',
    ask: 'Where was the Sun when I saw it?',
    name: 'Rainbow',
    strength: rainbowStrength,
    where: 'sky',
    when: 'Within half an hour of rain, when the Sun is showing and is not too high.',
    source: 'Met Office, "How rainbows form" (https://www.metoffice.gov.uk/weather/learn-about/weather/optical-effects/rainbows)',
    explain:
      'Sunlight went into raindrops, bounced inside them and came out split into colours. Red bends least, so it sits on the outside. The bow is a circle around the spot opposite the Sun, where your shadow\'s head points, and its edge is 42 degrees from that spot.',
    look: [
      'Rain fell here in the last half hour.',
      'The Sun is showing, even if the sky is still pale and thin with cloud.',
      'The Sun is low, under 42 degrees up. Stand with your back to it.',
    ],
    relates: ['shadow-bearing'],
  },
  'river-mist': {
    id: 'river-mist',
    saw: 'White mist lay on the river, as if the water was breathing.',
    ask: 'Where did it come from, and where does it go?',
    name: 'River mist',
    strength: mistStrength,
    where: 'near-water',
    when: 'At dawn, when the night was calm and the air has cooled to its dew point.',
    source: 'Met Office, "Fog" (https://www.metoffice.gov.uk/weather/learn-about/weather/types-of-weather/fog)',
    explain:
      'Air can only hold so much water vapour, and cold air holds less. In the cool of dawn the air above the water reached its dew point, so the vapour turned into tiny drops you can see, and that is mist. The Sun warms it and it fades.',
    look: [
      'It is dawn, within an hour of sunrise.',
      'The air is within one degree of its dew point.',
      'The air is nearly still, under 2 metres a second.',
    ],
    relates: ['water-temp', 'air-temp'],
  },
  'dew-webs': {
    id: 'dew-webs',
    saw: 'The spider webs were hung with tiny round drops.',
    ask: 'Where did all those drops come from?',
    name: 'Dew on spider webs',
    strength: dewStrength,
    where: 'grass',
    when: 'At dawn after a clear, calm night, when the air was above freezing.',
    source: 'Met Office, "Dew" and "Frost" (https://www.metoffice.gov.uk/weather/learn-about/weather/types-of-weather)',
    explain:
      'On a clear night, grass and webs lose heat to the sky and get colder than the air. When they cool below the air\'s dew point, water vapour settles on them as drops. Thin webs cool fastest, so they hang with beads.',
    look: [
      'The night was clear, with few clouds to keep the heat in.',
      'The air was calm.',
      'It is dawn and the air has cooled to its dew point but not to freezing.',
    ],
    relates: ['air-temp', 'flower-look'],
  },
  'hoar-frost': {
    id: 'hoar-frost',
    saw: 'Everything was edged with white needles of ice.',
    ask: 'What makes it grow like feathers?',
    name: 'Hoar frost',
    strength: frostStrength,
    where: 'grass',
    when: 'At dawn after a clear, calm night, when the air fell to 0 degrees or less.',
    source: 'Met Office, "Frost" (https://www.metoffice.gov.uk/weather/learn-about/weather/types-of-weather/frost)',
    explain:
      'Frost is not frozen dew. When a surface is colder than 0 degrees, water vapour in the air turns straight into ice crystals on it, with no drops in between, and the crystals grow into feathery shapes. It melts when the Sun climbs.',
    look: [
      'The night was clear and calm.',
      'The air at dawn is 0 degrees or colder.',
      'Look on grass and leaves before the Sun reaches them.',
    ],
    relates: ['air-temp'],
  },
  'meteor-shower': {
    id: 'meteor-shower',
    saw: 'A streak of light shot across the dark sky.',
    ask: 'Is a shooting star really a star?',
    name: 'Meteor shower',
    strength: meteorStrength,
    where: 'sky',
    when: 'Perseids from about 17 July to 24 August (best around 12 to 13 August). Geminids from about 4 to 17 December (best around 13 to 14 December).',
    source: 'International Meteor Organization shower calendar (https://www.imo.net/resources/calendar/)',
    explain:
      'Comets leave trails of dust. Each year Earth crosses the same trail on about the same dates, and the dust grains burn up high in the air as bright streaks, so the shower comes back every year.',
    look: [
      'It is one of the shower dates, and the peak night is best.',
      'The sky is clear and the Moon is dim or down.',
      'It is dark, after 10 at night. Give your eyes ten minutes.',
    ],
  },
  'moon-halo': {
    id: 'moon-halo',
    saw: 'A big pale ring stood round the Moon.',
    ask: 'What is the ring made of?',
    name: 'Moon halo',
    strength: haloStrength,
    where: 'sky',
    when: 'On a night with thin, high cloud and the Moon up, often before rain.',
    source: 'Met Office, "Halos" (https://www.metoffice.gov.uk/weather/learn-about/weather/optical-effects/halos)',
    explain:
      'High up, thin cloud is made of ice crystals. Each six-sided crystal bends moonlight by 22 degrees, so the light makes a ring around the Moon. Thin high cloud often comes before a change in the weather.',
    look: [
      'There is thin, wispy cloud very high up.',
      'The Moon is up and fairly bright.',
      'The ring is always 22 degrees from the Moon, about the width of your hand held out.',
    ],
  },
  'fairy-ring': {
    id: 'fairy-ring',
    saw: 'Mushrooms had come up in a ring in the grass.',
    ask: 'Why do they grow in a ring?',
    name: 'Fairy ring',
    strength: fairyStrength,
    where: 'sunleaf-meadow',
    when: 'September to November, within three days after rain.',
    source: 'Royal Horticultural Society, "Fairy rings" (https://www.rhs.org.uk/disease/fairy-rings)',
    explain:
      'Underground, a fungus spreads its threads outward from one spot, like a ripple. The ring of mushrooms you see is where the threads reach the surface to fruit. After rain they pop up overnight.',
    look: [
      'It is autumn, September to November.',
      'It has rained in the last three days.',
      'Look in short grass for a circle of small tan mushrooms.',
    ],
    relates: ['champignon', 'fungus-look'],
  },
  frogspawn: {
    id: 'frogspawn',
    saw: 'Something small was growing in the shallow water of the pond.',
    ask: 'What will it look like in a few weeks?',
    name: 'Frogspawn and tadpoles',
    strength: frogStrength,
    where: 'reed-pond',
    when: 'Frogspawn in March and early April. Tadpoles from April to June. The dates are close, not exact.',
    source: 'Woodland Trust, "Common frog" (https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/animals/amphibians/common-frog/)',
    explain:
      'Frogs lay their eggs in still, shallow water in early spring. Each egg grows into a tadpole, then grows legs, then loses its tail and climbs out as a tiny frog. Spring warmth sets the whole clock.',
    look: [
      'It is spring and the pond water is no longer freezing.',
      'Look in the shallows among the reeds.',
      'Early spring has clumps of jelly with black dots. A few weeks later the dots have tails.',
    ],
    relates: ['pond-dip', 'waterlily'],
  },
  'dawn-chorus': {
    id: 'dawn-chorus',
    saw: 'Around sunrise the birds were all singing at once.',
    ask: 'Why do they all sing so early?',
    name: 'Dawn chorus',
    strength: chorusStrength,
    where: 'trees',
    when: 'April to June, from half an hour before sunrise to an hour after.',
    source: 'RSPB, "Dawn chorus" (https://www.rspb.org.uk/birds-and-wildlife/advice/how-you-can-help-birds/dawn-chorus/)',
    explain:
      'In spring male birds sing to claim a patch and call a mate. They sing most at dawn, when the air is calm and sound carries far, and it is too dark to hunt for food yet. Different birds start at different times.',
    look: [
      'It is spring, April to June.',
      'You are out within an hour of sunrise.',
      'It is not raining and the wind is light.',
    ],
  },
  'glow-worms': {
    id: 'glow-worms',
    saw: 'Little green lights shone in the dark grass.',
    ask: 'Who are they shining for?',
    name: 'Glow-worms',
    strength: glowStrength,
    where: 'heath',
    when: 'Mid June to mid August, on warm, dry, dark nights.',
    source: 'Buglife, "Glow-worm" (https://www.buglife.org.uk/bugs/bug-directory/glow-worm/)',
    explain:
      'A glow-worm is a beetle. The wingless females make a green light with a chemical reaction in their bodies to signal to flying males. They glow for a few hours after dark.',
    look: [
      'It is high summer, mid June to mid August.',
      'The night is dark, dry and warmer than 10 degrees.',
      'Look at the edge of the heath, low in the grass.',
    ],
  },
  swallows: {
    id: 'swallows',
    saw: 'Swallows raced low over the ground, turning and turning.',
    ask: 'Where do they go in winter?',
    name: 'Swallows',
    strength: swallowStrength,
    where: 'sunleaf-meadow',
    when: 'About 10 April to about 20 September, in daylight. The dates are close, not exact.',
    source: 'British Trust for Ornithology, "Swallow" (https://www.bto.org/understanding-birds/birdfacts/swallow)',
    explain:
      'Swallows spend the winter in Africa and fly thousands of kilometres north to nest here, because summer insects are plentiful. They catch flies on the wing, low over meadows and water. In autumn they fly south again.',
    look: [
      'It is between April and September.',
      'It is daytime, warm and dry, with insects about.',
      'Look low over the meadow and the ponds.',
    ],
  },
  bluebells: {
    id: 'bluebells',
    saw: 'The floor of the wood was blue with flowers.',
    ask: 'Why do they flower now, and not in summer?',
    name: 'Bluebell carpet',
    strength: bluebellStrength,
    where: 'old-wood',
    when: 'Mid April to late May, in the Old Wood. The dates are close, not exact.',
    source: 'Woodland Trust, "Bluebell" (https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/bluebell/)',
    explain:
      'Bluebells flower in spring, before the trees put on their leaves. They use those bright weeks to make food and flower, then the shade closes in and they rest underground as bulbs until next year.',
    look: [
      'It is between mid April and late May.',
      'It is daytime.',
      'Go to the Old Wood, where the trees are only just in leaf.',
    ],
    relates: ['bluebell', 'flower-look'],
  },
  'mayfly-swarm': {
    id: 'mayfly-swarm',
    saw: 'A cloud of mayflies danced up and down over the river.',
    ask: 'What are they dancing for?',
    name: 'Mayfly swarm',
    strength: mayflyStrength,
    where: 'near-water',
    when: 'May and June, on a calm, warm, dry evening near sunset. The dates are close, not exact.',
    source: 'Freshwater Biological Association (https://www.fba.org.uk/) and the Wildlife Trusts, "Mayflies"',
    explain:
      'Mayflies spend a year or more underwater as young. Then they climb out, grow wings and live as adults for only a day or two, just long enough to dance in the air, mate and lay eggs. They do not even eat.',
    look: [
      'It is May or June.',
      'It is the evening, in the two hours before sunset.',
      'The air is warm, calm and dry. Look over the river.',
    ],
  },
}

export const WONDER_ORDER: WonderId[] = [
  'rainbow',
  'river-mist',
  'dew-webs',
  'hoar-frost',
  'meteor-shower',
  'moon-halo',
  'fairy-ring',
  'frogspawn',
  'dawn-chorus',
  'glow-worms',
  'swallows',
  'bluebells',
  'mayfly-swarm',
]

/** Every wonder that is happening at this place and minute, strongest first. */
export function wondersAt(t: Minutes, seed: number, at: Place): { id: WonderId; strength: number }[] {
  const out: { id: WonderId; strength: number }[] = []
  for (const id of WONDER_ORDER) {
    const strength = WONDERS[id].strength(t, seed, at)
    if (strength > 0) out.push({ id, strength })
  }
  return out.sort((a, b) => b.strength - a.strength)
}
