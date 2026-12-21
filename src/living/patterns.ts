// Patterns: discoveries the player's own readings support. Slots fill by themselves from the reading log,
// newest readings first, and a pattern opens only when the set is fair. The conclusion is a three-way
// prediction with a free retry. Pure and deterministic.
//
// Simplifications (for docs/science.md):
// - `long-winter-shadow` needs one midday on a winter day (1 December to 28 February) and the winter shadow
//   at least 0.1 m longer than the other. Two days 60 apart that sit on either side of a solstice have the
//   same Sun height, so day count alone would not be a fair test.
// - `after-rain` judges the slots by the recent-rain total the river speed follows (48 hours, an 18 hour
//   decay), not by the plain 48 hour total, so a reading that follows the slot labels shows the effect.
// - `warm-wings` needs the cooler count to be dry as well, because rain keeps insects down at any temperature.
// - `stone-calendar` sorts a reading by which stone the Sun stood over (within 4 degrees). Near a solstice the
//   Sun stays over its stone for about a month, so "over the June stone" means near the longest day.
// - `cooler-ridge` uses the standard 6.5 C per kilometre. Real lapse rates run from about 5 to 8 C per km. The
//   two readings must be within 15 minutes, because the air itself warms and cools by up to about 1.6 C an hour.
// - `one-sun` accepts two trees measured up to 30 minutes apart, but only if the two 1 m stick shadows agree
//   within 5 percent (the Sun stood at the same height) and the taller tree logged the longer shadow, so the
//   child's own numbers always agree with the conclusion.
// - `thirsty-trees` needs each tree's distance to the water, and the other two trees must stand at least 20 m
//   farther from it than the willow or alder.
// - `companion` of each pattern is taken from LORE[id].evolvePatterns (see the loop after the table).
// - `warm-wings` asks for both counts in a wind of 8 m/s or less, the wind at which the game halves visits.
import { fieldXp } from '../game'
import type { Game } from '../game'
import { skyAt } from './almanac'
import { DAY } from './types'
import type { Pattern, PatternId, PatternProgress, PatternSlot, Reading, Living } from './types'
import { LORE } from '../curiosity/lore'
import { ALPHA } from '../flags'
import { invites, replies } from './patternwords'
import { DECEMBER_SUNRISE, EQUINOX_SUNRISE, JUNE_SUNRISE } from './specimens'

const src = (label: string, url: string) => ({ label, url })
const noonSun = src(
  'EarthSky, Sun crosses the meridian at noon',
  'https://earthsky.org/astronomy-essentials/sun-crosses-meridian-at-noon/',
)
const sticks = src('NRICH, Measuring a tree from its shadow', 'https://nrich.maths.org/7536')
const willow = src(
  'Woodland Trust, White willow',
  'https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/white-willow/',
)
const alder = src(
  'Woodland Trust, Alder',
  'https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/alder/',
)
const crossdate = src(
  'University of Arizona LTRR, Tree rings',
  'https://paleo.ltrr.arizona.edu/slidesets/treering/tree02.txt',
)
const treeinfo = src(
  'NOAA NCEI, Tree-ring data: what the index means',
  'https://www.ncei.noaa.gov/pub/data/paleo/treering/treeinfo.txt',
)
const lapse = src(
  'Penn State METEO 300, Atmosphere temperature profile',
  'https://courses.ems.psu.edu/meteo300/node/594',
)
const thermo = src(
  'Penn State METEO 3, Measuring Temperature',
  'https://courses.ems.psu.edu/meteo3/book/export/html/1974',
)
const meander = src(
  'National Park Service, Meandering stream',
  'https://www.nps.gov/articles/meandering-stream.htm',
)
const igneous = src(
  'National Park Service, Igneous rocks',
  'https://www.nps.gov/subjects/geology/igneous.htm',
)
const sedimentary = src(
  'National Park Service, Sedimentary rocks',
  'https://www.nps.gov/subjects/geology/sedimentary.htm',
)
const metamorphic = src(
  'National Park Service, Metamorphic rocks',
  'https://www.nps.gov/subjects/geology/metamorphic.htm',
)
const marble = src('Geology.com, Marble', 'https://geology.com/rocks/marble.shtml')
const storm = src(
  'USGS, How much water flows during a storm',
  'https://www.usgs.gov/special-topics/water-science-school/science/how-much-water-flows-during-a-storm',
)
const bees = src(
  'Imperial College London, Bee flight suffers under temperature extremes',
  'https://www.imperial.ac.uk/news/228213/bee-flight-suffers-under-temperature-extremes/',
)
const seasons = src('NASA Space Place, What causes the seasons', 'https://spaceplace.nasa.gov/seasons/en/')
const thunder = src(
  'National Weather Service, Lightning science: thunder',
  'https://www.weather.gov/safety/lightning-science-thunder',
)
const coldPools = src(
  'Met Office, Why frost can still occur in late spring',
  'https://www.metoffice.gov.uk/blog/2026/why-frost-can-still-occur-in-late-spring',
)
const colpex = src(
  'COLPEX, Cold air pools in the Clun valley, UK',
  'https://eprints.whiterose.ac.uk/id/eprint/130494/',
)
const woodlice = src('Natural History Museum, Woodlice', 'https://www.nhm.ac.uk/discover/woodlice.html')
const watermills = src(
  'Britannica, Waterwheel',
  'https://www.britannica.com/technology/waterwheel',
)
const stonehenge = src(
  'English Heritage, Stonehenge solstices',
  'https://www.english-heritage.org.uk/visit/places/stonehenge/things-to-do/solstice/',
)

const slot = (label: string, investigation: PatternSlot['investigation'], wants: string): PatternSlot => ({
  label,
  investigation,
  wants,
})

export const patterns: Record<PatternId, Pattern> = {
  'noon-shadow': {
    id: 'noon-shadow',
    title: 'The midday shadow',
    wonder: 'Which way does a shadow point at midday, and how long is it?',
    slots: [
      slot('Morning shadow', 'shadow-bearing', 'before 10:00'),
      slot('Midday shadow', 'shadow-bearing', 'between 11:30 and 12:30'),
      slot('Afternoon shadow', 'shadow-bearing', 'after 14:00'),
    ],
    fairness: 'All three readings come from the same day.',
    conclusion: {
      question:
        'Around midday, which way does a shadow point, and how long is it compared with morning and afternoon?',
      choices: ['South, and at its shortest', 'North, and at its shortest', 'North, and at its longest'],
      answer: 1,
      why: 'At midday the Sun is due south and as high as it climbs that day, so shadows point north and are at their shortest.',
    },
    companion: 'luna',
    reward: 'Horolune learns that a midday shadow points north, so the Sun can tell you which way you are facing.',
    sources: [noonSun],
  },
  'one-sun': {
    id: 'one-sun',
    title: 'One Sun for every tree',
    wonder: 'Do tall and short trees share the same Sun?',
    slots: [
      slot('First tree', 'tree-height', 'any tree'),
      slot('Second tree', 'tree-height', 'a different tree'),
    ],
    fairness:
      'Two different trees, at least 1 m apart in height, measured within 30 minutes, with the Sun at the same height for both.',
    conclusion: {
      question: 'Two trees stand in the same sunlight. How do their shadows compare?',
      choices: [
        'Both shadows are the same length',
        'The shorter tree has the longer shadow',
        "The taller tree has the longer shadow, in the same ratio as the stick's",
      ],
      answer: 2,
      why: 'One Sun lights every tree at the same angle, so shadow length grows with height. That is why the stick can measure the tree.',
    },
    companion: 'pip',
    reward: 'Spriglet learns that every tree stands under the same Sun, so each one\'s shadow can tell you its height.',
    sources: [sticks],
  },
  'thirsty-trees': {
    id: 'thirsty-trees',
    title: 'Thirsty trees',
    wonder: 'Why do some trees crowd the river bank?',
    slots: [
      slot('A tree by the water', 'tree-leaf', 'a willow or alder, with its distance to the river'),
      slot('A tree farther away', 'tree-leaf', 'any other tree, at least 20 m farther from the water'),
      slot(
        'Another tree farther away',
        'tree-leaf',
        'a different tree, at least 20 m farther from the water',
      ),
    ],
    fairness:
      'Three different trees. The other two stand at least 20 m farther from the water than the first.',
    conclusion: {
      question:
        'Look at how far each tree stands from the water. Which trees stand closest to the river, and why?',
      choices: [
        'Oaks, because they need the most sunlight',
        'Willows and alders, because they tolerate wet ground',
        'Pines, because they like cold wind',
      ],
      answer: 1,
      why: 'Willows and alders grow well on wet ground, such as riverbanks, so they crowd the water. Many other trees do badly in soggy soil.',
    },
    companion: 'pip',
    reward: 'Spriglet learns that where a plant stands tells you what it needs.',
    sources: [willow, alder],
  },
  'thin-years': {
    id: 'thin-years',
    title: 'Thin years',
    wonder: 'Why do different trees show thin rings in the same years?',
    slots: [
      slot('First core', 'tree-rings', 'a tree 15 years old or more'),
      slot('Second core', 'tree-rings', 'another tree 15 years old or more'),
    ],
    fairness: 'Two different trees, each at least 15 years old, sharing at least one thin year.',
    conclusion: {
      question: 'Two different trees both have thin rings in the same years. What does that tell you?',
      choices: [
        'Each tree was hurt by its own insects',
        'Thin rings only come with old age',
        'Something that touched every tree, such as a dry year, slowed them all',
      ],
      answer: 2,
      why: 'Trees in one area share the same weather, so a hard year leaves a thin ring in all of them. Matching rings between trees is how scientists date wood.',
    },
    companion: 'pip',
    reward: 'Spriglet learns that rings are a diary of the weather.',
    sources: [crossdate, treeinfo],
  },
  'cooler-ridge': {
    id: 'cooler-ridge',
    title: 'The cool ridge',
    wonder: 'Is it colder up the hill?',
    slots: [
      slot('Low reading', 'air-temp', 'in shade, below 30 m, not in a hollow'),
      slot('High reading', 'air-temp', 'in shade, above 150 m, near the summit'),
    ],
    fairness:
      'Both in shade, one below 30 m (and not in a hollow, where cold air pools) and one above 150 m near the summit, on the same day, within 15 minutes.',
    conclusion: {
      question:
        'Your two shade readings were taken close together in time, one low and one high. What do they show?',
      choices: [
        'The ridge is cooler: air cools about 6.5 °C for every kilometre of height',
        'The ridge is warmer because it is closer to the Sun',
        'Height makes no difference to air temperature',
      ],
      answer: 0,
      why: 'Air cools about 6.5 °C for every kilometre you climb, so the summit, about 180 m above the meadow, is about 1 °C cooler.',
    },
    companion: 'ember',
    reward: 'Cindrift learns that heat in the air thins out as you climb.',
    sources: [lapse],
  },
  'sun-and-shade': {
    id: 'sun-and-shade',
    title: 'Sun and shade',
    wonder: 'Why must a thermometer stay out of the Sun?',
    slots: [
      slot('In the Sun', 'air-temp', 'at a structure, held in direct Sun'),
      slot('In the shade', 'air-temp', 'at the same structure, in shade'),
    ],
    fairness: 'The same structure, within 20 minutes.',
    conclusion: {
      question:
        'The thermometer read higher in the Sun than in the shade at the same place. Which reading is the air temperature?',
      choices: [
        'The Sun reading, because sunshine heats the air most',
        'The shade reading, because the Sun heats the thermometer itself',
        'Both are right and the gap is luck',
      ],
      answer: 1,
      why: 'Sunlight warms the glass directly, so the Sun reading shows the thermometer, not the air. The shade reading matches the air.',
    },
    companion: 'ember',
    reward: 'Cindrift learns that radiation can heat a thing without heating the air around it.',
    sources: [thermo],
  },
  'fast-outside': {
    id: 'fast-outside',
    title: 'The fast outside',
    wonder: 'Where does a river run fastest round a bend?',
    slots: [
      slot('Outside bank', 'water-speed', 'the outer bank of a bend'),
      slot('Inside bank', 'water-speed', 'the inner bank of the same bend'),
    ],
    fairness: 'The two banks of one bend, within 60 minutes.',
    conclusion: {
      question: 'Where does the water run faster round a bend, and what does it do to that bank?',
      choices: [
        'Faster on the inside, where it piles up sand',
        'The same speed all round',
        'Faster on the outside, which wears that bank away',
      ],
      answer: 2,
      why: 'The fastest water swings to the outside of a bend and cuts the bank away. The slow inside drops sand.',
    },
    companion: 'dew',
    reward: 'Rillip learns why rivers wander.',
    sources: [meander],
  },
  'rock-families': {
    id: 'rock-families',
    title: 'Three rock families',
    wonder: 'How are rocks made?',
    slots: [
      slot('An igneous rock', 'rock-look', 'a rock of the igneous family'),
      slot('A sedimentary rock', 'rock-look', 'a rock of the sedimentary family'),
      slot('A metamorphic rock', 'rock-look', 'a rock of the metamorphic family'),
    ],
    fairness: 'One rock from each family.',
    conclusion: {
      question: 'How is each family of rock made?',
      choices: [
        'Igneous: laid-down grains. Sedimentary: cooled melt. Metamorphic: changed by heat and pressure.',
        'Igneous: changed by heat and pressure. Sedimentary: cooled melt. Metamorphic: laid-down grains.',
        'Igneous: cooled melt. Sedimentary: laid-down grains. Metamorphic: changed by heat and pressure.',
      ],
      answer: 2,
      why: 'Igneous rock cools from melted rock. Sedimentary rock builds up from grains that are buried and cemented. Metamorphic rock is changed by heat and pressure.',
    },
    companion: 'stone',
    reward: 'Shardle learns to tell the three families apart at a glance.',
    sources: [igneous, sedimentary, metamorphic],
  },
  'fizzing-stone': {
    id: 'fizzing-stone',
    title: 'The fizzing stone',
    wonder: 'Why does marble fizz like limestone?',
    slots: [
      slot('Limestone', 'rock-acid', 'limestone'),
      slot('Marble', 'rock-acid', 'marble'),
      slot('A rock that does not fizz', 'rock-acid', 'any rock that did not fizz'),
    ],
    fairness: 'Limestone, marble, and one rock that stayed quiet.',
    conclusion: {
      question: 'Marble fizzed with vinegar just like limestone. Why?',
      choices: [
        'Marble is a kind of sandstone',
        'The vinegar was stronger on the marble',
        'Marble is limestone changed by heat and pressure, so it still holds calcium carbonate',
      ],
      answer: 2,
      why: 'Heat and pressure grow bigger crystals in limestone and make marble, but the chemistry stays the same: calcium carbonate.',
    },
    companion: 'stone',
    reward: 'Shardle learns that a changed rock still remembers what it was.',
    sources: [marble, metamorphic],
  },
  'after-rain': {
    id: 'after-rain',
    title: 'After the rain',
    wonder: 'Does the river run faster after rain?',
    slots: [
      slot('Dry spell', 'water-speed', 'under 1 mm of recent rain (the last 48 hours, newest rain counting most)'),
      slot('After rain', 'water-speed', '6 mm or more of recent rain (the last 48 hours, newest rain counting most)'),
    ],
    fairness: 'The same spot on the river, once after a dry spell and once after heavy rain.',
    conclusion: {
      question: 'The river ran faster after heavy rain. Why?',
      choices: [
        'Rain runs off the land into the river and adds water',
        'The Sun heats the water and pushes it along',
        'The river bed gets steeper after rain',
      ],
      answer: 0,
      why: 'Rain that cannot soak in runs off the land into streams, so there is more water pushing along the channel.',
    },
    companion: 'dew',
    reward: 'Rillip learns that a river is where the whole land drains.',
    sources: [storm],
  },
  'warm-wings': {
    id: 'warm-wings',
    title: 'Warm wings',
    wonder: 'When do insects visit flowers?',
    slots: [
      slot('Warm and sunny', 'flower-visitors', 'a sunny count'),
      slot('Cooler', 'flower-visitors', 'a dry count at least 5 °C cooler'),
    ],
    fairness:
      'The same flower patch, the sunny count at least 5 °C warmer than the other, both counts dry (rain keeps insects down whatever the temperature), and both in a wind of 8 m/s or less.',
    conclusion: {
      question: 'Which weather brings the most insects to flowers?',
      choices: ['Cool, dull weather', 'Warm, sunny weather', 'Rain and wind'],
      answer: 1,
      why: 'Insects need warm muscles to fly. Honeybees start to gather food at about 10 to 13 °C. Big furry bumblebees warm themselves up by shivering, so they can fly in cooler air, down to about 4 to 7 °C. The warmer it gets, the more insects you see.',
    },
    companion: 'ember',
    reward: 'Cindrift learns that warmth wakes small animals up, so a warm day is a busy one.',
    sources: [bees],
  },
  'long-winter-shadow': {
    id: 'long-winter-shadow',
    title: 'The long winter shadow',
    wonder: 'Is a midday shadow always the same length?',
    slots: [
      slot('A midday', 'shadow-bearing', 'between 11:30 and 12:30, on any day'),
      slot('A winter midday', 'shadow-bearing', 'between 11:30 and 12:30, on a winter day (1 December to 28 February), 60 days or more from the other'),
    ],
    fairness:
      'Both at midday, one of them on a winter day, at least 60 days apart, with the winter shadow at least 0.1 m longer.',
    conclusion: {
      question:
        'Your midday shadows were long on one day and short on another. When is the midday shadow longest?',
      choices: [
        'In summer, when the Sun is high',
        'It stays the same all year',
        'In winter, when the Sun is low: the tilt of the Earth makes the seasons',
      ],
      answer: 2,
      why: 'The Earth is tilted, so the Sun climbs lower in winter. A lower Sun throws a longer shadow.',
    },
    companion: 'luna',
    reward: 'Horolune learns to read the season from a shadow.',
    sources: [seasons, noonSun],
  },
  'stone-calendar': {
    id: 'stone-calendar',
    title: 'The stone calendar',
    wonder: 'What are the standing stones for?',
    slots: [
      slot('First sighting', 'stone-sight', 'the Sun over a stone'),
      slot('Second sighting', 'stone-sight', 'over a stone for a different day'),
    ],
    fairness: 'The Sun stood over stones for two different days: June, December or the equinox.',
    conclusion: {
      question:
        'At the stones the Sun stood over a different stone on each of your days. What do the stones mark?',
      choices: [
        'Where the Sun rises and sets near the longest and shortest days, and the equinoxes',
        'Where the Moon rises every night',
        'Nothing, because the Sun rises in the same place every day',
      ],
      answer: 0,
      why: 'The Sun rises and sets in a different place as the seasons turn. Stones placed on those spots work as a calendar. Stonehenge lines up with the solstice Sun in the same way.',
    },
    companion: 'luna',
    reward: 'Horolune learns that people have used the sky as a calendar for thousands of years.',
    sources: [stonehenge],
  },
  'thunder-distance': {
    id: 'thunder-distance',
    title: 'Counting the storm away',
    wonder: 'Does a longer wait for the thunder mean the storm is farther off?',
    slots: [
      slot('A near flash', 'thunder-time', 'lightning 3 km away or closer'),
      slot('A far flash', 'thunder-time', 'lightning 5 km away or farther'),
    ],
    fairness:
      'Two flashes from two different storms, at least an hour apart: one 3 km away or closer, one 5 km or more away.',
    conclusion: {
      question:
        'In your first storm the thunder came soon after the flash. In your second it came much later. What does a longer gap tell you?',
      choices: [
        'The lightning was closer, because sound was held up',
        'The lightning was farther away, because sound travels much more slowly than light',
        'The gap tells you nothing about the lightning',
      ],
      answer: 1,
      why: 'Light reaches you almost at once, but sound takes about 3 seconds to cover each kilometre. The longer the gap, the farther away the lightning.',
    },
    companion: 'volt',
    reward: 'Zipfinch learns that a storm can be measured from where you stand.',
    sources: [thunder],
  },
  'cold-air-pools': {
    id: 'cold-air-pools',
    title: 'Where the cold settles',
    wonder: 'Why is the air at dawn colder in the hollows than on higher ground?',
    slots: [
      slot('In a hollow', 'air-temp', 'at dawn in shade, in a hollow at least 2 m deep (the reading says "in a hollow" when you are in one)'),
      slot('On open ground', 'air-temp', 'at dawn in shade, on open ground or a dip under 2 m deep'),
    ],
    fairness:
      'Both in shade within 1 hour after sunrise (the pooling fades once the Sun is about 10 degrees up), on the same morning within 30 minutes. The hollow reading is the cooler one, even though the open ground is no lower.',
    conclusion: {
      question:
        'On a clear, still dawn the air in the hollow was colder than on open ground nearby. Why?',
      choices: [
        'Cold air is heavy. It slides downhill and pools in the lowest places',
        'The cold ground in a hollow chills the air above it, and the air never moves',
        'Cold air rises, so it climbs up out of the open ground and gathers in the hollow',
      ],
      answer: 0,
      why: 'Air that cools in the night becomes dense and drains downhill like water. It pools in hollows and valley floors, which is why frost often shows there first.',
    },
    companion: 'ember',
    reward: 'Cindrift learns that cold air flows and settles, just as warm air rises.',
    sources: [coldPools, colpex],
  },
  'damp-and-dark': {
    id: 'damp-and-dark',
    title: 'Damp and dark',
    wonder: 'Why do woodlice hide under logs?',
    slots: [
      slot('A first log count', 'log-count', 'any log count'),
      slot('A second log count', 'log-count', 'a count on a different day'),
    ],
    fairness:
      'Two counts on different days, each with more animals on the damp, shady side than on the dry side.',
    conclusion: {
      question: 'Both times there were more animals on the damp, shady side of the log. Why?',
      choices: [
        'Woodlice lose water through their skin, so they gather where it is damp and dark',
        'The shady side is warmer',
        'They like to be together in the sun',
      ],
      answer: 0,
      why: 'Woodlice are crustaceans that lose water through their skin and can dry out quickly, so they crowd into damp, dark places.',
    },
    companion: 'pip',
    reward: 'Spriglet learns that the small animals of a wood choose their homes by moisture.',
    sources: [woodlice],
  },
  'wheel-and-rain': {
    id: 'wheel-and-rain',
    title: 'The wheel and the rain',
    wonder: 'Does the mill wheel turn faster after rain?',
    slots: [
      slot('Dry spell', 'wheel-turns', 'the river at its normal, low flow, with no recent rain'),
      slot('After rain', 'wheel-turns', 'the river running high after heavy, recent rain'),
    ],
    fairness: 'The same wheel, once after a dry spell and once after heavy rain.',
    conclusion: {
      question: 'The wheel turned more times in 30 seconds after the rain. Why?',
      choices: [
        'The raindrops fall on the wheel and push it round from above',
        'More rain runs into the river and the mill race, so more water pushes the paddles',
        'A wet wheel rubs less on its axle, so it turns more easily',
      ],
      answer: 1,
      why: 'Rain runs off the land into the river. More water in the mill race pushes the paddles harder, so the wheel turns faster.',
    },
    companion: 'dew',
    reward: 'Rillip learns that moving water can do work.',
    sources: [watermills, storm],
  },
}

// One source of truth for who cares about a pattern: LORE[id].evolvePatterns. The `companion` written in each
// entry above is overwritten here, so the Patterns page, the lens and evolution can never disagree.
for (const [id, lore] of Object.entries(LORE))
  for (const p of lore.evolvePatterns) patterns[p].companion = id as Pattern['companion']

const order = Object.keys(patterns) as PatternId[]

// ---------- Rules: which reading fits a slot, and whether a full set is fair ----------

/** The wind (m/s) above which the game halves insect visits. */
const STRONG_WIND = 8
/** Patterns whose reading does not change with the moment: one reading per specimen is enough. */
const timeless = new Set<PatternId>(['thirsty-trees', 'thin-years', 'rock-families', 'fizzing-stone'])
/** How far apart the two 1 m stick shadows may be, as a share of the longer, for the Sun to count as steady. */
const STICK_TOLERANCE = 0.05
const num = (r: Reading, k: string) => (typeof r.extra?.[k] === 'number' ? (r.extra[k] as number) : NaN)
const day = (r: Reading) => Math.floor(r.t / DAY)
const between = (v: number, a: number, b: number) => v >= a && v <= b
const gap = (a: Reading, b: Reading) => Math.abs(a.t - b.t)
const circular = (a: number, b: number) => {
  const d = Math.abs(a - b) % 365
  return Math.min(d, 365 - d)
}
/** How much farther from the water the other trees must stand than the first, in metres. */
const FAR = 20
/** The wind (m/s) when the reading was taken, from the almanac. */
export const windOf = (r: Reading, seed: number) => skyAt(r.t, seed).weather.windSpeed
const isThirsty = (r: Reading) => r.taxon === 'willow' || r.taxon === 'alder'
const inRange = (v: number, a: number, b: number) => Math.abs(v - a) <= b

type Stone = 'june' | 'december' | 'equinox'
/** Which marked stone the Sun stood over, by its azimuth at sunrise or sunset. */
function stoneOf(r: Reading): Stone | null {
  const az = r.value
  const marks: [Stone, number][] = [
    ['june', JUNE_SUNRISE],
    ['june', 360 - JUNE_SUNRISE],
    ['december', DECEMBER_SUNRISE],
    ['december', 360 - DECEMBER_SUNRISE],
    ['equinox', EQUINOX_SUNRISE],
    ['equinox', 360 - EQUINOX_SUNRISE],
  ]
  const hit = marks.find(([, a]) => inRange(az, a, 4))
  return hit ? hit[0] : null
}

interface Ctx {
  seed: number
}
interface Rule {
  /** Does the reading suit this slot? */
  fits(i: number, r: Reading): boolean
  /** Null when the set is fair, otherwise the reason. */
  fair(rs: Reading[], ctx: Ctx): string | null
}
export const WHEEL_DRY_FACTOR = 1.05
export const WHEEL_WET_FACTOR = 1.17
const always = () => null
const sameSpecimen = (a: Reading, b: Reading) => a.specimen === b.specimen

const rules: Record<PatternId, Rule> = {
  'thunder-distance': {
    fits: (i, r) => (i === 0 ? r.value <= 3 : r.value >= 5),
    fair: ([near, far]) =>
      gap(near, far) < 60
        ? 'Time flashes from two different storms, at least an hour apart.'
        : far.value <= near.value
          ? 'The far flash was not farther. Time another.'
          : null,
  },
  'cold-air-pools': {
    fits: (i, r) =>
      num(r, 'inSun') === 0 &&
      between(num(r, 'sinceSunrise'), 0, 1) &&
      (i === 0 ? num(r, 'hollow') >= 2 : !(num(r, 'hollow') >= 2)),
    fair: ([hollow, open]) =>
      day(hollow) !== day(open) || gap(hollow, open) > 30
        ? 'Take both readings on the same morning, within 30 minutes of each other.'
        : num(open, 'altitude') < num(hollow, 'altitude') - 2
          ? 'The open ground is lower than the hollow. Pick open ground at least as high.'
          : hollow.value >= open.value
            ? 'The hollow was not colder. Cold air pools only on clear, still nights. Try another dawn.'
            : null,
  },
  'damp-and-dark': {
    fits: (_, r) => num(r, 'damp') > num(r, 'dry'),
    fair: ([a, b]) =>
      day(a) === day(b) ? 'Count on two different days.' : null,
  },
  'wheel-and-rain': {
    // Judged by the river factor the wheel itself follows (rain weighted with an 18 hour decay), so the label
    // matches the count. The wheel turns round(3 + 9 x (factor - 1)) times in 30 s (up to 7): a factor under
    // 1.05 gives the dry count of 3, and 1.17 or more gives 5 or more, always at least two turns above it.
    // Older readings without a logged factor fall back to the 48 hour rain total.
    fits: (i, r) => {
      const f = num(r, 'factor')
      if (Number.isFinite(f)) return i === 0 ? f < WHEEL_DRY_FACTOR : f >= WHEEL_WET_FACTOR
      return i === 0 ? num(r, 'rain48') < 2 : num(r, 'rain48') >= 10
    },
    fair: ([dry, wet]) =>
      !sameSpecimen(dry, wet)
        ? 'Count the same wheel both times.'
        : wet.value <= dry.value
          ? 'The wheel did not turn more after the rain. Count again.'
          : null,
  },
  'noon-shadow': {
    fits: (i, r) => {
      const h = num(r, 'hour')
      return i === 0 ? h < 10 : i === 1 ? between(h, 11.5, 12.5) : h > 14
    },
    fair: (rs) =>
      rs.every((r) => day(r) === day(rs[0])) ? null : 'The three shadows must be taken on the same day.',
  },
  'one-sun': {
    fits: () => true,
    fair: ([a, b]) => {
      if (sameSpecimen(a, b)) return 'Measure two different trees.'
      if (gap(a, b) > 30) return 'Measure both trees within 30 minutes, while the Sun is at the same height.'
      if (Math.abs(a.value - b.value) < 1) return 'Pick two trees that are clearly different in height.'
      // The card says shadows grow in proportion to height under one Sun, so the Sun must stand at the same
      // height for both readings. The 1 m stick's shadow is the Sun's height in one number (1 / tan of its
      // elevation), so the two sticks must agree. Each is logged to 0.01 m, under 1 percent of even the
      // shortest stick shadow the game makes, so 5 percent leaves plenty of room for that rounding while
      // still catching a Sun that climbed or sank between the readings.
      const [s1, s2] = [num(a, 'stickShadow'), num(b, 'stickShadow')]
      if (!Number.isFinite(s1) || !Number.isFinite(s2))
        return 'Measure each tree with its stick shadow, so the two readings share the same Sun.'
      if (Math.abs(s1 - s2) > STICK_TOLERANCE * Math.max(s1, s2))
        return "The Sun moved between your two trees, so the stick's shadow was not the same length both times. Measure the two trees one after the other."
      // Even with the Sun steady, the taller tree must have logged the longer shadow.
      const [tall, short] = a.value > b.value ? [a, b] : [b, a]
      if (!Number.isFinite(num(tall, 'treeShadow')) || !Number.isFinite(num(short, 'treeShadow')))
        return 'Measure each tree with its stick shadow, so the two readings share the same Sun.'
      return num(tall, 'treeShadow') <= num(short, 'treeShadow')
        ? 'The Sun moved between your two trees. Measure them one after the other.'
        : null
    },
  },
  'thirsty-trees': {
    fits: (i, r) => Number.isFinite(num(r, 'waterDistance')) && (i === 0 ? isThirsty(r) : !isThirsty(r)),
    fair: ([a, b, c]) =>
      sameSpecimen(b, c)
        ? 'Look at two different trees besides the first.'
        : num(b, 'waterDistance') < num(a, 'waterDistance') + FAR ||
            num(c, 'waterDistance') < num(a, 'waterDistance') + FAR
          ? 'One of your other trees stands almost as close to the water as the first. One tree does not make a rule. Look at more trees.'
          : null,
  },
  'thin-years': {
    fits: (_, r) => r.value >= 15,
    fair: ([a, b]) => {
      if (sameSpecimen(a, b)) return 'Take cores from two different trees.'
      const years = (r: Reading) =>
        String(r.extra?.thin ?? '')
          .split(',')
          .filter(Boolean)
      const mine = years(a)
      return years(b).some((y) => mine.includes(y)) ? null : 'The two trees share no thin year yet.'
    },
  },
  'cooler-ridge': {
    // The low reading must not be taken in a hollow: cold air pools there at dawn and would hide the height effect.
    fits: (i, r) =>
      num(r, 'inSun') === 0 &&
      (i === 0 ? num(r, 'altitude') < 30 && !(num(r, 'hollow') > 0.5) : num(r, 'altitude') > 150),
    fair: ([low, high]) =>
      day(low) !== day(high) || gap(low, high) > 15
        ? 'The air warms and cools through the day, so take the two readings within 15 minutes of each other.'
        : high.value >= low.value
          ? 'The high reading is not cooler. The air can change from minute to minute, so take both again, one straight after the other, in shade.'
          : null,
  },
  'sun-and-shade': {
    fits: (i, r) => num(r, 'inSun') === (i === 0 ? 1 : 0),
    fair: ([sun, shade]) =>
      !sameSpecimen(sun, shade)
        ? 'Take both readings at the same structure.'
        : gap(sun, shade) > 20
          ? 'Take the two readings within 20 minutes.'
          : sun.value <= shade.value
            ? 'The Sun reading is not higher. Take both again in direct sunlight.'
            : null,
  },
  'fast-outside': {
    fits: (i, r) => r.extra?.bank === (i === 0 ? 'outer' : 'inner'),
    fair: ([outer, inner]) =>
      outer.extra?.pair !== inner.specimen
        ? 'Time the two banks of the same bend.'
        : gap(outer, inner) > 60
          ? 'Time both banks within 60 minutes.'
          : outer.value <= inner.value
            ? 'The outside was not faster. Time both banks again.'
            : null,
  },
  'rock-families': {
    fits: (i, r) => r.extra?.family === ['igneous', 'sedimentary', 'metamorphic'][i],
    fair: always,
  },
  'fizzing-stone': {
    fits: (i, r) =>
      i === 0
        ? r.taxon === 'limestone' && r.value === 1
        : i === 1
          ? r.taxon === 'marble' && r.value === 1
          : r.value === 0,
    fair: always,
  },
  'after-rain': {
    // Readings saved before `recent` existed fall back to the plain 48 hour total and its old thresholds.
    fits: (i, r) => {
      const recent = num(r, 'recent')
      if (Number.isFinite(recent)) return i === 0 ? recent < 1 : recent >= 6
      return i === 0 ? num(r, 'rain48') < 2 : num(r, 'rain48') >= 10
    },
    fair: ([dry, wet]) =>
      !sameSpecimen(dry, wet)
        ? 'Time the river at the same spot both times.'
        : wet.value <= dry.value
          ? 'The river was not faster after rain. Time it again.'
          : null,
  },
  'warm-wings': {
    // The cooler count must be dry: rain keeps insects down at any temperature, so a wet count tests nothing.
    fits: (i, r) => (i === 0 ? num(r, 'sunny') === 1 : num(r, 'dry') === 1),
    fair: ([warm, cool], { seed }) =>
      !sameSpecimen(warm, cool)
        ? 'Count at the same flower patch both times.'
        : !Number.isFinite(num(warm, 'temperature')) || !Number.isFinite(num(cool, 'temperature'))
          ? 'Count again, and note the temperature each time.'
          : num(warm, 'temperature') - num(cool, 'temperature') < 5
          ? 'The sunny count must be at least 5 °C warmer than the other.'
          : windOf(warm, seed) > STRONG_WIND || windOf(cool, seed) > STRONG_WIND
            ? 'A strong wind keeps insects down, and it blew during one of your counts. Count again on a calmer day.'
            : warm.value <= cool.value
              ? 'The warm count was not higher. Count again.'
              : null,
  },
  'long-winter-shadow': {
    fits: (i, r) =>
      between(num(r, 'hour'), 11.5, 12.5) && (i === 0 || num(r, 'dayOfYear') >= 334 || num(r, 'dayOfYear') < 59),
    fair: ([a, winter]) =>
      !Number.isFinite(num(a, 'length')) ||
      !Number.isFinite(num(winter, 'length')) ||
      !Number.isFinite(num(winter, 'dayOfYear'))
        ? 'Measure the midday shadow again, and note the day.'
        : !(num(winter, 'dayOfYear') >= 334 || num(winter, 'dayOfYear') < 59)
          ? 'One of the two midday shadows must be taken on a winter day, between 1 December and 28 February.'
          : circular(num(a, 'dayOfYear'), num(winter, 'dayOfYear')) < 60
            ? 'Take the two midday shadows at least 60 days apart.'
            : num(winter, 'length') - num(a, 'length') < 0.1
          ? 'The winter shadow is not clearly longer than the other. Take the other one in a different season.'
          : null,
  },
  'stone-calendar': {
    fits: (_, r) => num(r, 'moon') !== 1 && stoneOf(r) !== null,
    fair: ([a, b]) =>
      stoneOf(a) === stoneOf(b) ? 'The Sun must stand over stones for two different days.' : null,
  },
}

/**
 * The readings that fit slot i, newest first. Nothing is dropped except the same reading twice, because a
 * repeat taken a few minutes later can carry a different Sun (one-sun's stick shadow) and the older one may
 * be the fair partner. Capped pools (three slots) drop repeats of a specimen in the same half hour, so near
 * copies do not crowd the search, but the cap only trims copies: every distinct reading stays in the pool.
 * The log holds at most 240 readings, so an uncapped search stays small.
 */
function candidates(living: Living, p: Pattern, i: number): Reading[] {
  const rule = rules[p.id],
    out: Reading[] = [],
    seen = new Set<string>(),
    capped = p.slots.length > 2
  for (let k = living.readings.length - 1; k >= 0; k--) {
    const r = living.readings[k]
    if (r.investigation !== p.slots[i].investigation || !rule.fits(i, r)) continue
    const key = timeless.has(p.id)
      ? r.specimen
      : capped
        ? `${r.specimen}|${Math.floor(r.t / 30)}|${r.value}`
        : `${r.specimen}|${r.t}|${r.value}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(r)
  }
  return out
}

function search(rule: Rule, pools: Reading[][], ctx: Ctx): { set: Reading[] | null; why: string | null } {
  let firstWhy: string | null = null
  const pick: Reading[] = []
  const go = (i: number): Reading[] | null => {
    if (i === pools.length) {
      const why = rule.fair(pick, ctx)
      if (why === null) return [...pick]
      firstWhy ??= why
      return null
    }
    for (const r of pools[i]) {
      if (pick.includes(r)) continue
      pick.push(r)
      const found = go(i + 1)
      pick.pop()
      if (found) return found
    }
    return null
  }
  return { set: go(0), why: firstWhy }
}

/**
 * Whether this reading, taken now, would fill the next empty slot of a pattern and sit fairly beside the readings it
 * already has. The book asks this before it offers to walk the child somewhere, so the walk is never for nothing.
 */
export function wouldFill(p: PatternProgress, r: Reading, seed: number): boolean {
  if (!p.next) return false
  const rule = rules[p.pattern.id]
  if (!rule.fits(p.next.slot, r)) return false
  const set = p.filled.map((x, i) => (i === p.next!.slot ? r : x))
  // With a slot still empty after this one the set cannot be judged yet, except that one thing never fills two slots.
  return set.every((x): x is Reading => !!x)
    ? rule.fair(set as Reading[], { seed }) === null
    : !(timeless.has(p.pattern.id) && p.filled.some((x) => x?.specimen === r.specimen))
}

/** One entry per pattern, in a fixed order, with the newest fair set of readings filled in when there is one. */
export function progress(living: Living): PatternProgress[] {
  return order.map((id) => {
    const pattern = patterns[id],
      pools = pattern.slots.map((_, i) => candidates(living, pattern, i))
    const found = living.patterns.includes(id)
    const missing = pools.findIndex((pool) => pool.length === 0)
    if (missing === -1) {
      const { set, why } = search(rules[id], pools, { seed: living.seed })
      if (set) return { pattern, filled: set, blocked: null, found }
      // No fair set yet: show the newest readings that can sit side by side, so the player sees what is lacking.
      const shown = search({ fits: () => true, fair: always }, pools, { seed: living.seed }).set
      if (shown) return { pattern, filled: shown, blocked: why ?? pattern.fairness, found }
    }
    // One reading never fills two slots: each slot takes the newest reading that no earlier slot holds.
    const filled: (Reading | null)[] = []
    for (const pool of pools) filled.push(pool.find((r) => !filled.includes(r)) ?? null)
    const at = filled.indexOf(null),
      s = pattern.slots[at]
    return {
      pattern,
      filled,
      blocked: `Still needed: ${s.label.toLowerCase()} (${s.wants}).`,
      next: { slot: at, invite: invites[id][at] },
      found,
    }
  })
}

/** Where to look again after a wrong idea has had its reply. Points at the evidence and never says the answer. */
const lookAt: Record<PatternId, string> = {
  'noon-shadow': 'Compare the length of your three shadows, and which way each one points.',
  'one-sun': 'Compare the two tree shadows with each other, then with the stick shadows. Which is longer?',
  'thirsty-trees': 'Compare how far each of your three trees stands from the water.',
  'thin-years': 'Compare the thin years in your two cores. Do they line up?',
  'cooler-ridge': 'Compare your low and high readings. Which is higher, and by how much?',
  'sun-and-shade': 'Compare your two readings. Which is higher, and what was different about the two spots?',
  'fast-outside': 'Compare the two speeds you timed. Which bank was faster?',
  'rock-families': 'Look at the texture of each of your three rocks.',
  'fizzing-stone': 'Look at which of your three rocks fizzed, and which one is a changed rock.',
  'after-rain': 'Compare your two speeds, and the recent rain before each one.',
  'warm-wings': 'Compare the two counts, and the temperature and sky for each.',
  'long-winter-shadow': 'Compare the two midday shadows, and the dates you took them.',
  'stone-calendar': 'Look at which stone the Sun stood over on each of your days.',
  'thunder-distance': 'Compare the seconds you counted in each storm, and how far away each flash was.',
  'cold-air-pools': 'Compare the two dawn readings, and where each one was taken: down in a hollow or out in the open.',
  'damp-and-dark': 'Compare the animals on the damp, shady side with those on the dry, sunny side, both times.',
  'wheel-and-rain': 'Compare the turns in 30 seconds, and how much rain fell before each count.',
}

/** Patterns a player has already missed in this session. Kept in memory only: a reload starts fresh. */
const missed = new WeakMap<Living, Set<string>>()
/** Remember a wrong try on a question, so the reward for a later right answer can be withheld. */
export function noteMiss(living: Living, key: string): void {
  let set = missed.get(living)
  if (!set) missed.set(living, (set = new Set()))
  set.add(key)
}
export const hasMissed = (living: Living, key: string): boolean => missed.get(living)?.has(key) ?? false

/**
 * Answers the conclusion. A wrong idea gets a reply to that very idea, then points back at the readings, and costs
 * nothing, but a pattern found after a miss pays no XP: the prediction is where the learning is. A first-time right
 * answer to a ready pattern records it once and rewards the whole team. The alpha shows no XP anywhere, so there the
 * message never speaks of it: the first words after a discovery are the discovery.
 */
export function conclude(g: Game, id: PatternId, choice: number): { ok: boolean; message: string } {
  const living = g.living,
    pattern = patterns[id]
  if (!living || !pattern) return { ok: false, message: 'There is no field book to write in.' }
  if (living.patterns.includes(id))
    return { ok: true, message: `You already found this pattern. ${pattern.conclusion.why}` }
  const state = progress(living).find((p) => p.pattern.id === id)!
  if (state.blocked) return { ok: false, message: state.blocked }
  const key = `pattern:${id}`
  if (choice !== pattern.conclusion.answer) {
    noteMiss(living, key)
    return { ok: false, message: [replies[id][choice], lookAt[id]].filter(Boolean).join(' ') }
  }
  living.patterns.push(id)
  const guessed = hasMissed(living, key),
    paid = guessed ? [] : fieldXp(g)
  if (ALPHA) return { ok: true, message: `You worked it out: ${pattern.title}. ${pattern.conclusion.why}` }
  return {
    ok: true,
    message: [
      `Pattern found: ${pattern.title}.`,
      pattern.conclusion.why,
      pattern.reward,
      guessed
        ? 'You found it on a later try, so there is no XP this time.'
        : 'Everyone on your team gains 3 XP.',
      ...paid,
    ].join(' '),
  }
}

/** Explorer marks: instruments beyond the two you start with, patterns found and taxa identified. */
export function livingMarks(g: Game): string[] {
  const living = g.living
  if (!living) return []
  return [
    ...living.kit.filter((id) => id !== 'stick' && id !== 'lens').map((id) => `kit-${id}`),
    ...living.patterns.map((id) => `pattern-${id}`),
    ...living.known.map((id) => `taxon-${id}`),
  ]
}
