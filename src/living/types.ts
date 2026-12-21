// The living world's shared contract. Types and constants only, no logic and no DOM.
// Every object the player can see is a Specimen backed by real, measurable data.

export type RegionId = 'valley' | 'shore'

/** Game minutes since day 0 at 00:00. A day has 1440 minutes, a year 365 days. Day 0 is 1 January. */
export type Minutes = number
export const DAY = 1440
export const YEAR_DAYS = 365
/** The valley sits at 45 degrees north. Clock time is local solar time, so the Sun is due south at 12:00. */
export const LATITUDE = 45
/** A new game starts on day 80 (the March equinox) at 08:00. */
export const START: Minutes = 80 * DAY + 8 * 60
/** One second of walking the world is one game minute. */
export const MINUTES_PER_SECOND = 1
/** Horizontal map scale. One world unit is half a metre. Sprites are drawn larger than life, like symbols on a map. */
export const METRES_PER_UNIT = 0.5

// ---------- Sky ----------

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export type SkyState = 'clear' | 'fair' | 'overcast' | 'rain' | 'storm'
export type CloudGenus = 'none' | 'cirrus' | 'cumulus' | 'stratus' | 'nimbostratus' | 'cumulonimbus'
export type MoonName =
  | 'New Moon'
  | 'Waxing crescent'
  | 'First quarter'
  | 'Waxing gibbous'
  | 'Full Moon'
  | 'Waning gibbous'
  | 'Last quarter'
  | 'Waning crescent'

/** Degrees. Elevation is above the horizon. Azimuth runs clockwise from north (east 90, south 180). */
export interface Bearing {
  elevation: number
  azimuth: number
}
export interface Weather {
  state: SkyState
  cloud: CloudGenus
  /** Fraction of sky covered, 0 to 1. */
  cover: number
  /** Degrees the wind blows from. */
  windFrom: number
  /** Metres per second at head height. */
  windSpeed: number
  /** Millimetres per hour falling now. */
  rain: number
  /** Sea-level pressure in hPa. It falls before rain arrives. */
  pressure: number
  fog: boolean
  thunder: boolean
}
export interface Sky {
  t: Minutes
  /** Whole days since day 0. */
  day: number
  /** 0 to 364. */
  dayOfYear: number
  year: number
  /** Clock hour as a fraction, 0 to 24. */
  hour: number
  season: Season
  sun: Bearing
  /** Clock hours. */
  sunrise: number
  sunset: number
  /** True while the Sun is above the horizon. */
  daylight: boolean
  /** True when direct sunlight reaches the ground: Sun at least 4 degrees up, sky clear or fair, no fog. */
  sunny: boolean
  moon: Bearing & {
    /** 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
    phase: number
    /** Fraction of the disc that is lit, 0 to 1. */
    lit: number
    name: MoonName
  }
  weather: Weather
  /** Ambient brightness for drawing, 0.18 (darkest night) to 1 (full day). */
  light: number
}
export interface Shadow {
  /** Metres on level ground. */
  length: number
  /** Degrees clockwise from north that the shadow points toward. */
  bearing: number
}

// ---------- Taxa: what kinds of things exist ----------

export type SpecimenKind = 'tree' | 'shrub' | 'flower' | 'moss' | 'fungus' | 'rock' | 'water' | 'structure'

export type TreeId = 'oak' | 'willow' | 'birch' | 'alder' | 'apple' | 'pine' | 'spruce' | 'beech' | 'holly'
export type ShrubId = 'bramble' | 'hazel' | 'bilberry' | 'dogrose' | 'heather'
export type FlowerId = 'clover' | 'dandelion' | 'daisy' | 'foxglove' | 'waterlily' | 'bluebell' | 'sundew' | 'reed'
export type MossId = 'sphagnum'
export type FungusId = 'flyagaric' | 'bracket' | 'champignon'
export type RockId = 'granite' | 'basalt' | 'sandstone' | 'limestone' | 'marble' | 'slate' | 'quartz' | 'magnetite' | 'flowstone'
export type WaterId = 'river' | 'pond' | 'waterfall' | 'millrace'
export type StructureId =
  | 'cottage'
  | 'signpost'
  | 'fence'
  | 'bridge'
  | 'standingstone'
  | 'waterwheel'
  | 'millstone'
  | 'steppingstones'
  | 'deadlog'
export type TaxonId = TreeId | ShrubId | FlowerId | MossId | FungusId | RockId | WaterId | StructureId

export interface Source {
  label: string
  url: string
}
export type LeafShape =
  'lobed' | 'narrow' | 'triangular' | 'round' | 'oval' | 'needle-pairs' | 'needle-single'
export interface TreeTraits {
  group: 'broadleaf' | 'conifer'
  /** Keeps its leaves through winter. */
  evergreen: boolean
  leaf: LeafShape
  /** Leaf edge: smooth, toothed or lobed. Needles count as smooth. */
  margin: 'smooth' | 'toothed' | 'lobed'
  bark: string
  /** What it makes its seeds in. */
  seed: string
  /** Typical full height in metres. */
  maxHeight: number
  /** Growth constant per year in height = maxHeight * (1 - exp(-k * age)). */
  k: number
  /** Average gain in trunk girth per year in centimetres, measured 1.3 m above ground. */
  girthRate: number
  /** Oldest age this species usually reaches in the valley, in years. */
  maxAge: number
  /** How well it stands wet ground, 0 to 1. Riverbank trees score high. */
  wetTolerance: number
  /** How well it stands cold, exposed high ground, 0 to 1. */
  coldTolerance: number
}
export interface ShrubTraits {
  /** First and last day of year in flower. */
  flowers: [number, number]
  /** First and last day of year with ripe fruit. Null when it bears no fruit worth picking. */
  fruit: [number, number] | null
  fruitName: string
  edible: boolean
  thorny: boolean
  /** How its pollen travels. Wind-pollinated shrubs (hazel catkins) offer insects no nectar. */
  pollination: 'insect' | 'wind'
}
export interface FlowerTraits {
  flowers: [number, number]
  colour: string
  /** Who carries its pollen. */
  pollinators: string[]
  /** How its seeds travel. */
  dispersal: 'wind' | 'animal' | 'water' | 'explosive' | 'gravity'
  /** Notable real property worth discovering, for example clover roots host nitrogen-fixing bacteria. */
  special: string
}
export interface FungusTraits {
  role: 'mycorrhizal' | 'decomposer'
  /** Tree taxa it grows with or on. */
  partners: TreeId[]
  /** Fruits only when soil moisture is at least this, 0 to 1. */
  moisture: number
  poisonous: boolean
}
export interface RockTraits {
  family: 'igneous' | 'sedimentary' | 'metamorphic' | 'mineral'
  /** Mohs hardness of the surface a scratch test meets. */
  hardness: number
  /** Fizzes in weak acid because it holds calcium carbonate. */
  fizzes: boolean
  texture:
    | 'coarse crystals'
    | 'fine crystals'
    | 'sand grains'
    | 'shelly grains'
    | 'sugary crystals'
    | 'flat sheets'
    | 'glassy'
  layered: boolean
  /** May hold fossils. */
  fossils: boolean
  /** Grams per cubic centimetre. */
  density: number
  /** One sentence on how it forms. */
  origin: string
  /** For a metamorphic rock, what it was before. */
  parent?: RockId | 'mudstone'
}
export interface Taxon {
  id: TaxonId
  kind: SpecimenKind
  common: string
  scientific?: string
  /** What the journal shows before the player has identified it, for example "Unknown tree". */
  unknown: string
  /** One plain sentence a ten year old can repeat. */
  summary: string
  /** Three to five short true statements, each backed by a source. */
  facts: string[]
  sources: Source[]
  tree?: TreeTraits
  shrub?: ShrubTraits
  flower?: FlowerTraits
  fungus?: FungusTraits
  rock?: RockTraits
}

// ---------- Specimens: the individual things standing in the world ----------

export interface TreeData {
  /** Years. */
  age: number
  /** Metres. */
  height: number
  /** Centimetres around the trunk at 1.3 m. */
  girth: number
  /** Distance to the nearest river bank in metres. */
  toWater: number
}
export interface RockData {
  /** Grams, for a hand sample chipped from it. */
  sampleMass: number
  /** Cubic centimetres of that sample. */
  sampleVolume: number
  /** Fraction of the north face under lichen or moss, 0 to 1. */
  lichen: number
  hasFossil: boolean
}
export interface WaterData {
  /** Metres across. */
  width: number
  /** Metres deep at mid channel in normal flow. */
  depth: number
  /** 'inner' and 'outer' sit on a bend, 'straight' does not. */
  bank: 'inner' | 'outer' | 'straight'
  /** Surface speed in metres per second in normal flow, before weather. */
  baseSpeed: number
  /** Specimen id of the opposite bank on the same bend, if any. */
  pair?: string
}
export interface PatchData {
  /** Plants or caps in the patch. */
  count: number
  /** True when trees shade it for most of the day. */
  shaded: boolean
}
export interface StructureData {
  /** Metres. */
  height: number
  /** Material it is made of. */
  material: 'oak timber' | 'granite' | 'brick and tile' | 'pine planks'
}
export interface Specimen {
  /** Stable for ever: region, kind and a running number, for example "valley:tree:17". */
  id: string
  region: RegionId
  kind: SpecimenKind
  taxon: TaxonId
  /** Where its base stands, in world units with the origin at the region centre. North is up (negative y). */
  x: number
  y: number
  /** Metres above the meadow floor. */
  altitude: number
  seed: number
  /** Map sprite scale. Derived from the real size, never chosen for looks. */
  scale: number
  /** Collision box half extents, centred at (x, y + dy). Absent when the hero can walk over it. */
  block?: { rx: number; ry: number; dy: number }
  tree?: TreeData
  rock?: RockData
  water?: WaterData
  patch?: PatchData
  structure?: StructureData
  /** A special individual the curiosity phase points at: a hollow or lightning-scarred oak, a cracked geode, a stalactite. */
  feature?: 'hollow' | 'scar' | 'geode' | 'stalactite'
}

// ---------- Instruments ----------

export type InstrumentId =
  | 'stick' // a one metre stick and a tape measure
  | 'lens' // hand lens
  | 'thermometer'
  | 'stopwatch' // with a cork float
  | 'compass'
  | 'borer' // increment borer for tree cores
  | 'scratch' // fingernail, copper coin, steel nail
  | 'dropper' // vinegar
  | 'tally' // click counter
  | 'almanac' // pocket almanac: forecasts and rest until a chosen sky event
  | 'lantern' // lights dark places such as Echo Cave
  | 'net' // pond net and white tray
export interface Instrument {
  id: InstrumentId
  name: string
  /** What it measures and in what unit. */
  measures: string
  /** How the player gets it, shown while locked. */
  earnedBy: string
  /** One prediction to answer before first use. */
  calibration: { question: string; choices: [string, string, string]; answer: 0 | 1 | 2; why: string }
  source?: Source
}

// ---------- Investigations: what the player can do to a specimen ----------

export type InvestigationId =
  | 'tree-height' // stick and tape, needs sun
  | 'tree-girth' // tape, estimates age
  | 'tree-rings' // borer, counts rings and finds thin years
  | 'tree-leaf' // lens, identification key
  | 'shrub-fruit' // look and count, pick when ripe
  | 'flower-visitors' // tally
  | 'flower-look' // lens
  | 'fungus-look' // lens
  | 'rock-look' // lens, texture and layers
  | 'rock-scratch' // scratch kit
  | 'rock-acid' // dropper
  | 'water-speed' // stopwatch and float
  | 'water-temp' // thermometer
  | 'air-temp' // thermometer, at structures
  | 'shadow-bearing' // compass, at any structure, needs sun
  | 'stone-sight' // look along the standing stones at sunrise or sunset
  | 'thunder-time' // stopwatch: seconds from flash to bang, distance = seconds / 3 km
  | 'compass-swing' // compass: how far the needle swings near the lodestone
  | 'wheel-turns' // stopwatch and tally: turns of the waterwheel in 30 s
  | 'log-count' // tally: woodlice and beetles under a log, damp side vs dry side
  | 'pond-dip' // net and tally: what lives in the pond this month
  | 'moss-squeeze' // weigh sphagnum wet and squeezed: how much water it holds
  | 'drip-time' // stopwatch and lantern: seconds between drips from the stalactite

export type SceneId =
  | 'tree-shadow'
  | 'tree-girth'
  | 'tree-core'
  | 'leaf'
  | 'shrub'
  | 'flower-patch'
  | 'flower'
  | 'fungus'
  | 'rock-face'
  | 'rock-scratch'
  | 'rock-acid'
  | 'river-float'
  | 'thermometer'
  | 'compass'
  | 'stones'
  | 'storm'
  | 'lodestone'
  | 'waterwheel'
  | 'log-under'
  | 'pond-tray'
  | 'moss-squeeze'
  | 'cave-drip'
/** What the close-up painter needs. Numbers only, so the same scene can be redrawn every frame. */
export interface Scene {
  id: SceneId
  taxon: TaxonId
  seed: number
  /** Scene-specific numbers and labels, documented beside each investigation. */
  params: Record<string, number | string | number[]>
}
export interface Scale {
  min: number
  max: number
  /** Value between neighbouring marks. Readings are taken to half a division. */
  division: number
  unit: string
  /** Three unit chips to choose from, one of them correct. */
  units: [string, string, string]
}
export type Step =
  /** Read a scale between its marks, then pick the unit. */
  | { type: 'gauge'; scene: Scene; prompt: string; scale: Scale; truth: number; label: string }
  /** Count things in a magnified view. */
  | { type: 'count'; scene: Scene; prompt: string; truth: number; label: string; unit: string }
  /** Start and stop a stopwatch as something passes two marks. */
  | { type: 'timing'; scene: Scene; prompt: string; truth: number; label: string }
  /** Work a number out from the readings just taken. */
  | {
      type: 'calc'
      scene: Scene
      prompt: string
      truth: number
      tolerance: number
      unit: string
      label: string
      hint: string
    }
  /** Choose from options, for a key step or a conclusion. */
  | {
      type: 'choice'
      scene: Scene
      prompt: string
      choices: string[]
      answer: number
      hint: string
      /** A hint for one wrong choice, by that choice's words. A choice without one gets `hint`. */
      hints?: Record<string, string>
      label: string
    }
  /** Use a tool on the specimen and watch what happens. Nothing to answer. */
  | {
      type: 'apply'
      scene: Scene
      prompt: string
      tools: { id: string; label: string; result: string }[]
      label: string
    }
export interface Procedure {
  investigation: InvestigationId
  specimen: string
  steps: Step[]
  /** The value that goes in the log when every step is done. */
  result: { value: number; unit: string; text: string; extra?: Record<string, number | string> }
  /** What this result means, in one or two plain sentences. */
  meaning: string
  /** True when a successful run identifies the specimen's taxon. */
  identifies: boolean
}
export interface Investigation {
  id: InvestigationId
  title: string
  /** One line telling the player what they will find out. */
  asks: string
  instrument: InstrumentId | null
  kinds: SpecimenKind[]
}
export type Availability = { ok: true } | { ok: false; why: string }
export type Grade = 'exact' | 'close' | 'off'

export interface Reading {
  /** Running number, unique per save. */
  n: number
  investigation: InvestigationId
  specimen: string
  taxon: TaxonId
  region: RegionId
  t: Minutes
  value: number
  unit: string
  grade: 'exact' | 'close'
  extra?: Record<string, number | string>
  /** What the child's own readings came to, in words, when it differs from the logged value. Older saves have none. */
  mine?: string
}

// ---------- Patterns: discoveries the player's own readings support ----------

export type PatternId =
  | 'noon-shadow'
  | 'one-sun'
  | 'thirsty-trees'
  | 'thin-years'
  | 'cooler-ridge'
  | 'sun-and-shade'
  | 'fast-outside'
  | 'rock-families'
  | 'fizzing-stone'
  | 'after-rain'
  | 'warm-wings'
  | 'long-winter-shadow'
  | 'stone-calendar'
  | 'thunder-distance' // two timed storms: nearer storms have shorter gaps
  | 'cold-air-pools' // dawn air is coldest in the pond hollow and the river valley
  | 'damp-and-dark' // woodlice choose the damp, dark side of a log
  | 'wheel-and-rain' // the waterwheel turns faster after rain, with the river
export interface PatternSlot {
  label: string
  investigation: InvestigationId
  /** Short rule shown to the player, for example "a willow or alder". */
  wants: string
}
export interface Pattern {
  id: PatternId
  title: string
  /** The question worth following into the world. */
  wonder: string
  slots: PatternSlot[]
  /** What makes the comparison fair, in plain words. */
  fairness: string
  conclusion: { question: string; choices: [string, string, string]; answer: 0 | 1 | 2; why: string }
  /** Which companion cares most. It gains experience when the pattern is found. */
  companion: 'pip' | 'ember' | 'dew' | 'volt' | 'stone' | 'luna'
  reward: string
  sources: Source[]
}
export interface PatternProgress {
  pattern: Pattern
  /** One entry per slot: the reading filling it, or null. */
  filled: (Reading | null)[]
  /** Null when every slot is filled and the set is fair. Otherwise the reason it is not ready. */
  blocked: string | null
  /** While a reading is missing: which slot to fill next, and the invitation to go and try it. */
  next?: { slot: number; invite: string }
  found: boolean
}

// ---------- Saved state ----------

export interface Living {
  t: Minutes
  /** Fixes this save's weather history. */
  seed: number
  /** Saved-state version. Missing in old saves; restore stamps the current one. */
  v?: number
  kit: InstrumentId[]
  /** Newest last, at most 240 kept. */
  readings: Reading[]
  /** Next reading number. */
  next: number
  /** Taxa the player has identified. */
  known: TaxonId[]
  /** Specimen ids the player has examined at least once. */
  seen: string[]
  patterns: PatternId[]
  /** Specimen id to the day its fruit was last picked. */
  picked: Record<string, number>
}
