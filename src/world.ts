import { beanSprite } from './art/valley-lab'
import { freshBeds } from './bean-model'
import { skyship, skyshipDusk } from './art/sky-world'
import { active, awaitingEvolution, canEncounter, evolved, shownEvolved, shownName, species, type Game, type Id } from './game'
import { dress, lookOf, stamp, stampPosed, stampSway, scenery, STAKE_GAP, type Motion, type Placed, type Sprite } from './scenery'
import type { PlayEnv, PlayView } from './play/view'
import type { Aloud } from './play/askaloud'
import type { ShowGround } from './play/show'
import type { ShowId } from './physics/shows'
import type { HabitId } from './play/habits'
import { inFront, type Pose } from './play/kinlife'
import { chooseInteraction } from './play/priority'
import { comeBack, leave, looking, stepLeave, type Leave } from './play/leave'
import { FINGER_PX, around, hits, leads, press, wasTap, wayRound, type Press } from './play/finger'
import { touchVerb } from './play/answers'
import { LOOSE_NAMES, kinTap, trail, sameDoing, type Doing } from './play/doing'
import { nameSpot, secondSpot } from './play/names'
import { unseen } from './play/rest'
import { SELF_R, recogniser, type Gesture, type HandsWorld } from './physics/hands'
import type { LooseKind } from './physics/bodies'
import { stir } from './stir'
import {
  blades,
  breath,
  cave,
  drops,
  glimmer,
  glisten,
  listen,
  rustle,
  struck,
  trodden,
  type Leafy,
  type Light,
} from './stir/valley'
import { underfoot } from './music/valley'
import type { Walk } from './music/feet'
import { sites, type Site } from './sites'
import { flag } from './art/flags'
import { drawWindFlag, onWindFlag } from './art/wind-flag'
import { createTail } from './play/tail'
import { projectState } from './fieldwork'
import { creature, kinArt, KIN_PAD } from './art/creatures'
import type { BattleView } from './clash/view'
import type { MomentView, ViewEnv } from './field/view'
import type { BeaconView } from './field/beacon'
import type { FxEnv } from './clash/fx'
import { drawOverlay, drawRing, drawUnit } from './clash/stage'
import { explorer } from './art/village'
import { SITTING } from './art/explorer'
import { drawPosed } from './art/play'
import { painter, rng, sheet } from './art/pixel'
import { silhouette, specimenSprite } from './art/specimens'
import {
  creatureScale,
  drawBluebells,
  drawDawnChorus,
  drawDewWeb,
  drawFairyRing,
  drawFrogLife,
  drawGlowWorms,
  drawHoarFrost,
  drawIdle,
  drawInstrument,
  drawMayflies,
  drawMeteors,
  drawMist,
  drawMoonHalo,
  drawNotice,
  drawRainbow,
  drawReveal,
  drawRim,
  rimArt,
  drawSign,
  drawSwallows,
  drawTell,
  noticeIconFor,
  tellKindFor,
  tellPhase,
  type NoticeIcon,
} from './art/curiosity'
import { GROUND_TILE } from './art/terrain'
import { STIR_FOR, drawSleeper, rock } from './art/sleeper'
import { audioUnlocked, evolveChord, evolveRise, playMotif, setAmbient } from './audio'
import { surroundingsAt } from './clash/surroundings'
import {
  FLIPS,
  drawBang,
  drawCeremony,
  drawReady,
  formDuringChange,
  gatherPoints,
  glowAt,
  hurried,
  TINT,
  ownStatic,
  dryAir,
  zoomAt,
  landing,
  makeMotes,
  phaseAt,
  plan,
  shake,
  washed,
  type Mote,
  type Phase,
} from './ceremony'
import { LANDMARKS, PLACES, RIVER_HEAD, heightAt, placeAt } from './curiosity/geography'
import { markExplored, revealAll } from './curiosity/explore'
import { kinCall } from './curiosity/calls'
import { SIGN_WORDS, revealLine, signAnchor, signLabel, stageOf, type Spot } from './curiosity/emergence'
import { tellRange } from './fieldwork'
import { LORE } from './curiosity/lore'
import { WONDERS, frogStage, wondersAt } from './curiosity/wonders'
import { wildShown } from './curiosity/wild'
import {
  NOTICE_LIFE,
  NOTICE_LISTEN,
  NOTICE_RANGE,
  NOTICE_LEASH,
  PICK_RANGE,
  DRY_HOURS,
  REVEAL_SECONDS,
  TROT_SPEED,
  WONDER_ANCHORS,
  WonderWatch,
  ambientLevels,
  anchorPlace,
  chooseNotice,
  freshInvestigations,
  glintLight,
  lensHelps,
  nearestPlants,
  noticeGap,
  questionFor,
  revealDue,
  carveLedges,
  insideGate,
  openSpotNear,
  settleOnLoad,
  sitSpot,
  stonesOpen,
  stampBoxes,
  tells,
  waterDistance,
} from './curiosity/worldlayer'
import { atRest, canTryHere } from './curiosity/asks'
import type { PlaceId, Place, WonderId } from './curiosity/types'
import { INSTRUMENT_SPOTS, almanacReady, instruments } from './living/kit'
import type { InstrumentId, InvestigationId, PatternId } from './living/types'
import {
  mooring,
  type Block,
  type OpenKey,
  type Point,
  distance,
  region,
  Trails,
  halfW,
  halfH,
  river,
  riverWidth,
  water,
  onBridge,
  bridges,
  wild,
  home,
  sign,
  WILD_WANDER,
  steppingStones,
} from './land'
import {
  airTemperature,
  dewPoint,
  leafState,
  rainSince,
  riverFactor,
  skyAt,
  snowing,
  soilMoisture,
} from './living/almanac'
import {
  altitudeAt,
  fruiting,
  specimenName,
  specimensOf,
  trailDistance,
  visitorsIn30s,
} from './living/specimens'
import { taxon } from './living/taxa'
import { wheelRpm } from './living/investigations'
import { BEANS_AT, Reach, gapFrom, reachOf, useReach } from './living/reach'
import { MINUTES_PER_SECOND, type Living, type Sky, type Specimen } from './living/types'
import { ALPHA, airshipOpen } from './flags'
import { AIR, H as STEP, MAP, WATER } from './physics/units'
import { relax } from './physics/num'
import { arriveSpeed, HERO, KIN_FOLLOW, followWant, routeWant, slideMove, slopePace, stepWalker, windPace, type Vel } from './physics/walker'
import { camOf, camSnap, camStep } from './physics/camera'
import { wheelStep } from './physics/water'
import { advance, simTime, stepper } from './physics/step'
import { eventLog } from './physics/log'
import { shelterIndex, type Shelter, type ShelterIndex } from './physics/air'
import type { Patch } from './physics/heat'
import { fieldsOf, type FieldSources } from './physics/fields'
import { BARE, whiteAt } from './physics/frost'
import { BAND_PACE, DRIFT, breezeOf, downwind, stepBreeze, type Breeze } from './play/wind'

const beans = { ...BEANS_AT, id: 'beans' as const }
export type Target = (Point & { id: Id | 'home' | 'sign' | 'airship' | 'beans'; fromProject?: string }) | Site
export const targets: Target[] = [
  ...wild,
  { ...home, id: 'home' },
  { ...sign, id: 'sign' },
  ...sites,
  mooring,
  beans,
]
export function targetName(t: Target) {
  if (t.id === 'beans') return 'Twin bean beds'
  if (t.id === 'airship') return 'Fly to Skybound'
  if (t.id === 'site') return ALPHA ? 'Flag' : t.project.title
  return t.id === 'home' ? 'Rest at cottage' : t.id === 'sign' ? 'Read sign' : species[t.id].name
}
export const movementKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']

const RAD = Math.PI / 180
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
// Rocks whose crystals are big or glassy enough to flash in the light (src/stir): mica and quartz in granite, the
// sugar of marble, a quartz face, the metal sheen of magnetite.
const stoneRow = steppingStones()
const CRYSTALLINE = new Set(['granite', 'standingstone', 'marble', 'quartz', 'magnetite'])
// Open grass, for the blades that bend to the music (src/stir): not water, not the trodden path, not the cave floor.
const openGrass = (x: number, y: number) =>
  !water(x, y) && trailDistance(x, y, 22) > 20 && placeAt({ x, y }) !== 'echo-cave'
const smooth = (t: number) => t * t * (3 - 2 * t)
const isSpecimen = (t: Target | Specimen): t is Specimen => 'taxon' in t

/** Signed curvature of the river's centre line. Positive means the bend curls toward the east bank. */
function bend(y: number) {
  const d1 = (river(y + 2) - river(y - 2)) / 4,
    d2 = (river(y + 6) - 2 * river(y) + river(y - 6)) / 36
  return d2 / (1 + d1 * d1) ** 1.5
}
/**
 * Surface speed in m/s across the channel, `side` from -1 (west bank) to 1 (east bank): 0.6 on a straight,
 * rising to 0.8 round the outside of a bend and falling to 0.4 on the inside, as the bank specimens record.
 * Simplification: the speed changes evenly from bank to bank.
 */
function flowAt(y: number, side: number) {
  const c = bend(y),
    k = Math.sign(c) * clamp((Math.abs(c) - 0.002) / 0.006, 0, 1)
  return 0.6 - 0.2 * side * k
}

// A cloud's shadow, in three steps of darkness so its edge stays soft at pixel size.
function cloudArt(seed: number) {
  const w = 150,
    h = 92,
    ctx = sheet(w, h),
    R = rng(seed),
    img = ctx.createImageData(w, h)
  const lumps = Array.from({ length: 9 }, () => ({
    x: 30 + R(90),
    y: 28 + R(36),
    r: 17 + R(15),
  }))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let f = 0
      for (const l of lumps)
        f = Math.max(f, 1 - ((x - l.x) ** 2 + ((y - l.y) * 1.45) ** 2) / (l.r * l.r * 2.4))
      const i = (y * w + x) * 4
      img.data[i] = 20
      img.data[i + 1] = 44
      img.data[i + 2] = 66
      img.data[i + 3] = f > 0.5 ? 255 : f > 0.3 ? 170 : f > 0.12 ? 80 : 0
    }
  ctx.putImageData(img, 0, 0)
  return ctx.canvas
}
// Warm light spilling from a window.
function glowArt() {
  const ctx = sheet(64, 64),
    g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32)
  g.addColorStop(0, '#ffcf7acc')
  g.addColorStop(0.4, '#ff9f4a55')
  g.addColorStop(1, '#ff8a3a00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return ctx.canvas
}
function hull(points: Point[]) {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y),
    cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x),
    out: Point[] = []
  for (const pass of [p, [...p].reverse()]) {
    const start = out.length
    for (const q of pass) {
      while (out.length >= start + 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop()
      out.push(q)
    }
    out.pop()
  }
  return out
}

/** Something drawn over the world that is not a sprite: it paints itself (a wild companion, a reveal). */
type Mob = Sprite & {
  cast?: Placed['cast']
  ground?: number
  paint?: () => void
  /** Pixels its top leans in the wind, and how much of its height (from the foot) stays put. */
  sway?: number
  rooted?: number
  /** How it holds itself: lower or taller than its picture, leaning about its feet, or shifted a little. */
  pose?: Pose
  /** A plant whose leaves stir with the music (src/stir): its own number and what kind it is. */
  leafy?: { seed: number; kind: Leafy }
  /** A stone with crystal faces that wink with the music (src/stir): its own number. */
  stony?: number
  /** The stepping stones: the one just stepped on lights (src/stir). */
  stepping?: boolean
}
/** Seconds the hero's one hop on arriving takes. */
const HOP = 0.42
const runs = new WeakMap<HTMLCanvasElement, Int16Array>()
const solids = new WeakMap<HTMLCanvasElement, { level: number; pad: number; art: HTMLCanvasElement }>()
/**
 * The outline a round thing lays on the ground, drawn so that the same stretch along the Sun's line that
 * turns a flat picture into its shadow turns this into the shadow of the solid.
 *
 * A tree is not a flat card: its crown is as deep as it is wide. Each level slice of a thing is taken as a
 * disc as wide as the picture is there, and a level disc casts a disc of its own size. In the picture's
 * own frame that disc is an oval `tan` times as tall as it is wide, where `tan` is the tangent of the
 * Sun's height. Only the part of a slice that overhangs the foot counts, because the ground under the foot
 * is hidden by the thing itself. So a crown leaves shade round its trunk at midday, when a flat card would
 * hide its own shadow, while a boulder does not darken the grass in front of it. Twigs are thin, so a bare
 * tree still casts its branches.
 */
function solid(art: HTMLCanvasElement, tan: number) {
  const flat = silhouette(art),
    w = flat.width,
    h = flat.height,
    level = Math.round(clamp(tan, 0, 2.6) * 16),
    made = solids.get(art)
  if (made?.level === level) return made
  let spans = runs.get(art)
  if (!spans) {
    const a = flat.getContext('2d')!.getImageData(0, 0, w, h).data,
      found: number[] = []
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (a[(y * w + x) * 4 + 3] < 128) continue
        const from = x
        while (x + 1 < w && a[(y * w + x + 1) * 4 + 3] >= 128) x++
        found.push(y, from, x)
      }
    runs.set(art, (spans = Int16Array.from(found)))
  }
  const k = level / 16
  // Half the width of the foot: the widest the picture is in its two lowest rows that hold anything.
  let left = w,
    right = -1,
    over = 0
  const low = spans.length ? spans[spans.length - 3] - 1 : 0
  for (let i = 0; i < spans.length; i += 3)
    if (spans[i] >= low) {
      left = Math.min(left, spans[i + 1])
      right = Math.max(right, spans[i + 2])
    }
  const foot = Math.max(0, right - left + 1) / 2,
    hang = (i: number) => Math.max(0, (spans[i + 2] - spans[i + 1] + 1) / 2 - foot)
  for (let i = 0; i < spans.length; i += 3) over = Math.max(over, hang(i))
  const pad = Math.ceil(over * k)
  let next = { level, pad: 0, art: flat }
  if (pad > 0) {
    // Each column counts the ovals that start and stop at each row; a running total then fills them in.
    const rows = h + pad * 2,
      edge = new Int16Array((rows + 1) * w)
    for (let i = 0; i < spans.length; i += 3) {
      const y = spans[i] + pad,
        r = (spans[i + 2] - spans[i + 1] + 1) / 2,
        c = (spans[i + 1] + spans[i + 2]) / 2,
        deep = hang(i) * k
      for (let x = spans[i + 1]; x <= spans[i + 2]; x++) {
        const reach = Math.round(deep * Math.sqrt(Math.max(0, 1 - ((x - c) / r) ** 2)))
        edge[(y - reach) * w + x]++
        edge[(y + reach + 1) * w + x]--
      }
    }
    const ctx = sheet(w, rows),
      img = ctx.createImageData(w, rows),
      d = img.data
    for (let x = 0; x < w; x++)
      for (let y = 0, n = 0; y < rows; y++)
        if ((n += edge[y * w + x]) > 0) {
          const i = (y * w + x) * 4
          d[i] = 20
          d[i + 1] = 50
          d[i + 2] = 60
          d[i + 3] = 255
        }
    ctx.putImageData(img, 0, 0)
    next = { level, pad, art: ctx.canvas }
  }
  solids.set(art, next)
  return next
}

/** A drawn button: its middle, its size and what a tap on it does. */
type Chip = Point & { w: number; h: number; act: () => void }
/** A thing in the world that is not a specimen but can be examined: a stirring sign or a lost instrument. */
type Thing = Point & ({ kind: 'sign'; id: Id } | { kind: 'instrument'; id: InstrumentId })

type Flier = {
  bee: boolean
  c: string
  at?: Placed
  to?: Placed
  /** How far along the flight it is, 0 to 1. */
  p: number
  wait: number
  k: number
  /** Where it is over the ground while it flies, and how fast it is going. */
  x: number
  y: number
  vx: number
  vy: number
}

export function world(
  canvas: HTMLCanvasElement,
  g: Game & { living: Living },
  events: {
    interact: (t: Target) => void
    paused: () => boolean
    moved: () => void
    changeLocation: (name: string) => void
    /** What E and the big button would do now, or nothing. Told each time it changes. */
    doing: (d?: Doing) => void
    message: (s: string) => void
    pet: () => void
    /** A tap on one of the friends that follow behind the lead kin. */
    friend?: (id: Id) => void
    reduced: () => boolean
    /** The player asks for a closer look at a specimen. */
    inspect: (s: Specimen) => void
    /** About once a second while the world runs: game minutes for the caller to add to `g.living.t`. */
    tick: (minutes: number) => void
    /** The player examined a stirring sign of a species (first time or again). */
    sign?: (id: Id) => void
    /**
     * A species' reveal animation has finished in the world. Main makes it emerge, joins it to the team, shows
     * the card. `line`, when given, is the card's first line in words true to where it came out (otherwise the
     * lore's emergeLine fits).
     */
    revealed?: (id: Id, line?: string) => void
    /** One begins to come out, with the line that says what is happening. */
    revealing?: (id: Id, line?: string) => void
    /** A wonder became visible to the player (fired once each time it starts; strength 0..1). */
    wonder?: (id: WonderId, strength: number, at: Point) => void
    /** The player examined an instrument lying in the world. */
    instrument?: (id: InstrumentId) => void
    /**
     * The lead companion asked a question (player pressed E by its notice bubble or tapped it). `about` names
     * the companion that asked and the specimen it was sitting by.
     */
    wondering?: (key: InvestigationId | PatternId, about?: { companion: Id; specimen: string }) => void
    /** The companion's question that is up over its head now (src/play/askaloud.ts). */
    aloud?: () => Aloud | undefined
    /**
     * The hero entered a named place for the first time. For the Ridge Summit this fires on reaching the top
     * itself (within 70 units of the summit), and the world then pans slowly over the valley.
     */
    place?: (id: PlaceId) => void
    /** Battles in the valley: the view that holds the ring, the creatures in it and the animation queue. */
    battle?: BattleView
    /** Kin moments in the valley (a calm, a fire, a flood, a frost night): drawn and run by the field view. */
    moment?: MomentView
    /** The valley's events seen from afar (signs, the arrow), what they protect, and marks over wild kin in trouble. */
    beacons?: BeaconView
    /**
     * Play in the valley (src/play): wind, seeds, clocks, the shy kin. With it, reaching a specimen touches it
     * first (it rustles, drops leaves, puffs its seeds), and a closer look is a second step.
     */
    play?: PlayView
    /**
     * About once a second while the world runs, for the music: the sky, the place the hero is in, how far the
     * nearest water is (world units), and whether the companion is sitting by something it has noticed.
     */
    sounds?: (now: { sky: Sky; place: PlaceId; water: number; noticing: boolean }) => void
    /**
     * A few times a second while the world runs, for the music: how much direct light falls on the hero, 1 in the
     * open Sun down to 0 in the shadow of a tree or the cottage, or nothing when there is no direct light to stand
     * in or out of.
     */
    light?: (k: number | undefined) => void
    /**
     * Every frame the world runs: whether the hero is walking, and the real seconds since the last frame. While
     * they walk, also what is under their feet, and the companion if it is hopping along beside them: the music
     * plays each footfall and each landing (src/music/feet.ts).
     */
    frame?: (walking: boolean, seconds: number, walk?: Walk, hopping?: Id) => void
    /** An evolution ceremony has entered a phase (focus, gather, change, burst, reveal, card). */
    evolvePhase?: (id: Id, phase: Phase, replay: boolean) => void
    /** The ceremony reached its card: the caller shows it and calls `endCeremony` when it is closed. */
    evolveCard?: (id: Id, replay: boolean) => void
  },
) {
  performance.mark('world:start')
  const living = g.living
  const fighting = () => !!events.battle?.scene.active
  let sky = skyAt(Math.floor(living.t), living.seed)
  const { ground, blocks: specimenBoxes } = scenery()
  const blocks = [...specimenBoxes, { x: beans.x, y: beans.y - 7, rx: 27, ry: 6 }]
  // Trails checks every box against every grid cell, which takes most of a second with 1,100 boxes. Built
  // with no boxes and the boxes then stamped onto its grid, the walls come out the same (the boxes only ever
  // add walls) in a few milliseconds. `setOpen` rebuilds a small area from the boxes it was given (none), so
  // `open` stamps them again there.
  const paths = new Trails([])
  {
    // A save made on the stepping stones or in the cave must find them open again.
    const m = Math.floor(living.t)
    if (stonesOpen(riverFactor(m, living.seed), rainSince(m, living.seed, DRY_HOURS))) paths.setOpen('stepping-stones', true)
    if (living.kit.includes('lantern')) paths.setOpen('echo-cave', true)
  }
  stampBoxes(paths, blocks)
  carveLedges(paths)
  const starterBeds = freshBeds()
  // Stands in for a picture where a mob paints itself.
  const noArt = sheet(1, 1).canvas
  const ctx = canvas.getContext('2d', { alpha: false })!,
    { box, oval, line } = painter(ctx)
  // Shadows are gathered on `shade` each frame. `fixed` holds those of things that never move.
  const shade = sheet(1, 1),
    shadePen = painter(shade),
    spare = 64
  let fixed = sheet(1, 1),
    fixedPen = painter(fixed),
    back = sheet(1, 1),
    backPen = painter(back),
    fixedKey = '',
    fixedSize = '',
    fixedAt = { x: 0, y: 0 },
    job:
      | {
          list: Placed[]
          next: number
          key: string
          at: Point
          size: string
          vx: number
          vy: number
          ux: number
          uy: number
        }
      | undefined
  const hero = g.position
  // A save made on the stepping stones while they were closing, or in the cave, loads with them open so the
  // hero can walk out; a hero standing on a wall steps to the nearest open ground.
  Object.assign(hero, settleOnLoad(paths, hero, () => stampBoxes(paths, blocks)))
  const partner = { x: hero.x - 32, y: hero.y + 7 }
  /** Where the companion has just run: a finger that comes down there was still meant for it. */
  const ran = trail()
  let hopEnds = 0
  /** Where the lead kin waits while someone new is welcomed, with the view on them. */
  let staying: Point | undefined
  /** The other friends, in a line behind (src/play/tail.ts). */
  const tail = createTail<Id>()
  const tailHere = () => ALPHA && !fighting() && !events.moment?.active
  const keys = new Set<string>()
  let facing: 'down' | 'up' | 'right' | 'left' = 'down',
    step = 0,
    walking = false
  let near: Target | undefined,
    hover: Target | undefined,
    route: Point[] = [],
    dest: Target | undefined
  let nearSpec: Specimen | undefined,
    hoverSpec: Specimen | undefined,
    destSpec: Specimen | undefined,
    nearThing: Thing | undefined,
    hoverThing: Thing | undefined,
    destThing: Thing | undefined,
    // Play: somewhere the hero is walking to do something with their hands, and the specimen last touched.
    destPlay: { walk: Point; reach: number; then: () => void; at?: Point; key?: string; kind?: LooseKind } | undefined,
    attended: { id: string; at: number } | undefined,
    /** A specimen the hero is walking to in order to look through the lens (sent by the field book). */
    lookFor: string | undefined,
    /**
     * What the child last meant, by tapping it or reaching for it: it stays the thing to act on while the hero stands
     * by it, whatever else is nearer. `from` is where the hero stood, and `tapped` is whether a finger chose it.
     */
    meant: { t?: Target; s?: Specimen; th?: Thing; from: Point; tapped: boolean } | undefined,
    /** What E would do, as last told to the caller, and in full. */
    doing: Doing | undefined,
    now: ReturnType<typeof decide>,
    /** The chip drawn in the world now, which is also a button. `also` is a second one, for a thing in the hand. */
    prompt: (Chip & { also?: Chip }) | undefined
  // What only lasts a moment lives here, never in the saved game: how fast the hero and the companion are
  // moving, where the last step left them, and the spring the camera rides on.
  const heroVel: Vel = { vx: 0, vy: 0 },
    partnerVel: Vel = { vx: 0, vy: 0 },
    lastHero = { x: hero.x, y: hero.y },
    lastPartner = { x: partner.x, y: partner.y },
    camSpring = camOf({ x: 0, y: 0 })
  // Physics moves in whole steps and a drawn frame falls somewhere between two of them. So the places one step ago
  // are kept too, and the picture is drawn part of the way from the one to the other (see `pose`). `view` is the
  // view's top left corner before it is rounded to whole pixels, and `drawn` is where the two stand in the picture.
  const heroWas = { x: hero.x, y: hero.y },
    partnerWas = { x: partner.x, y: partner.y },
    drawn = { hero: { x: hero.x, y: hero.y }, partner: { x: partner.x, y: partner.y } },
    pinned = { hero: { x: NaN, y: NaN }, partner: { x: NaN, y: NaN } }
  let view = { x: 0, y: 0 },
    viewWas = view,
    tailWas = tail.line
  // Whether hills and wind change how fast the hero walks. Tests switch them off to measure the legs alone.
  let feelSlope = true,
    feelWind = true,
    heroPace = 1,
    hasMoved = false,
    // How many steps in a row the hero has stood still with somewhere to walk to.
    balked = 0
  let cam = { x: 0, y: 0 },
    previous = '',
    mouse: Point | undefined,
    last = 0,
    clock = 0,
    owed = 0
  const rand = rng(32842)
  // Places on open grass where a wet blade can catch the Sun, spread evenly over the whole map.
  // Found the first time the grass is wet, not while the world starts.
  let sparks: { x: number; y: number; d: number }[] | undefined
  const sparkSpots = () => {
    if (sparks) return sparks
    const r = rng(52817)
    return (sparks = Array.from({ length: 245 * 4 }, () => ({
      x: r(halfW * 2) - halfW,
      y: r(halfH * 2) - halfH,
      d: r(10),
    })).filter(({ x, y }) => !water(x, y) && trailDistance(x, y, 21) > 20))
  }

  // ---------- the sky, and everything that follows from it ----------

  let placed: Placed[] = [],
    where = new Map<string, Placed>(),
    inReach: Specimen[] = [],
    dressed = '',
    minute = -1,
    season = sky.season,
    field = ground.canvas(season)
  // Per game minute: how hard the river runs, how wet the ground is, and which flowers have visitors.
  let flow = 1,
    wet = 0,
    dewy = 0,
    // The air at the valley floor in degrees C, for the physics fields, and the frost and snow lying on the ground:
    // the feet and the picture both go by this one answer.
    airC = 15,
    white = BARE,
    // The clock was moved by hand: the live wind takes the new weather at once and does not ease into it.
    windJump = true,
    blooms: { bee: Placed[]; fly: Placed[] } = { bee: [], fly: [] },
    tint = [1, 1, 1],
    grey = 0,
    shadow = 0,
    haze = 0
  const fungi = specimensOf('valley').filter((s) => s.kind === 'fungus')
  const sample = (['flyagaric', 'bracket'] as const).map((id) => fungi.find((s) => s.taxon === id))
  const bridgeSpecs = specimensOf('valley').filter((s) => s.taxon === 'bridge')
  const cottageId = specimensOf('valley').find((s) => s.taxon === 'cottage')?.id ?? ''
  // Specimens whose picture moves every frame: running water and the waterwheel.
  const moving = new Set(['waterfall', 'millrace', 'waterwheel'])
  // The map picture: the whole valley at half size (it fits the map panel's 1240 by 936 canvas). Made when
  // the map is first opened after the day changes, not while the world starts.
  const overview = sheet(halfW, halfH)
  let overviewKey = ''
  function mapPicture() {
    if (overviewKey === dressed) return overview.canvas
    // Until the last of the ground is painted, what there is of it lies on plain green, and it is drawn again when asked.
    overviewKey = groundDone ? dressed : ''
    overview.setTransform(1, 0, 0, 1, 0, 0)
    overview.imageSmoothingEnabled = true
    overview.fillStyle = '#5fae45'
    overview.fillRect(0, 0, halfW, halfH)
    overview.drawImage(ground.canvas(season), 0, 0, halfW, halfH)
    overview.setTransform(0.5, 0, 0, 0.5, halfW / 2, halfH / 2)
    placed.forEach((s) => stamp(overview, s))
    overview.setTransform(1, 0, 0, 1, 0, 0)
    return overview.canvas
  }

  /** A multiply colour and a pull toward grey for the whole scene, from the light and the time of day. */
  function lightOf(s: Sky) {
    const el = s.sun.elevation,
      w = s.weather,
      day = smooth(clamp((el + 6) / 12, 0, 1))
    // Night is dim and blue but stays readable; `light` already includes the Moon and the cloud.
    const bright = 0.36 + 0.64 * ((s.light - 0.18) / 0.82) ** 0.85
    const dull = w.state === 'clear' || w.state === 'fair' ? 0 : w.state === 'overcast' ? 0.6 : 1
    const hue = [0.72 + (0.28 - 0.05 * dull) * day, 0.94 + 0.06 * day, 1.62 - (0.62 - 0.08 * dull) * day]
    // A low Sun in open sky shines through more air, which scatters the blue away and leaves it warm.
    const low = Math.exp(-(((el - 2) / 9) ** 2)) * (dull ? 0.2 : w.fog ? 0.35 : 1)
    const warm = [1, 1 - 0.13 * low, 1 - 0.32 * low]
    return {
      tint: hue.map((h, i) => Math.min(1, bright * h * warm[i])),
      haze: 0.16 * low * day,
      grey: 0.34 * (1 - day) + 0.3 * dull * day + (w.fog ? 0.25 : 0),
      // Crisp in a clear sky, softer and fainter under broken cloud, fading in as the Sun clears the horizon.
      // A low Sun's beam is weak beside the light of the whole sky, so long shadows are also pale ones.
      shadow: s.sunny
        ? (1 - 0.8 * w.cover) *
          smooth(clamp((el - 4) / 4, 0, 1)) *
          clamp(0.4 + 1.2 * Math.sin(el * RAD), 0.4, 1)
        : 0,
    }
  }

  /** Reads the clock. Called every frame; real work happens once a game minute. */
  function look(force = false) {
    const m = Math.floor(living.t),
      seed = living.seed
    if (m === minute && !force) return
    if (Math.abs(m - minute) > 5) windJump = true
    minute = m
    sky = skyAt(m, seed)
    flow = riverFactor(m, seed)
    wet = clamp(rainSince(m, seed, 3) / 3, 0, 1)
    // Dew forms when the night air cools to its dew point. It lingers a couple of hours after sunrise.
    const rise = sky.day * 1440 + Math.round(sky.sunrise * 60),
      since = sky.hour - sky.sunrise
    dewy =
      since > 0 && since < 2.5 && airTemperature(rise, seed, { altitude: 0 }) - dewPoint(rise, seed) < 1.5
        ? 1 - since / 2.5
        : 0
    airC = airTemperature(m, seed, { altitude: 0 })
    // Read at the hero's own height, as falling snow is: it is colder up the valley.
    white = whiteAt(m, seed, altitudeAt('valley', hero.x, hero.y))
    // The stepping stones open on a dry week at low water; Echo Cave once the lantern is in the kit.
    gate('stepping-stones', stonesOpen(flow, rainSince(m, seed, DRY_HOURS)))
    gate('echo-cave', living.kit.includes('lantern'))
    const moisture = soilMoisture(m, seed),
      picked = Object.values(living.picked)
    const key = [
      sky.day,
      seed,
      ...sample.map((s) => !!s && fruiting(s, moisture, sky.dayOfYear)),
      picked.length,
      picked.reduce((a, b) => a + b, 0),
      paths.isOpen('stepping-stones'),
      sky.sun.elevation < 0,
    ].join(':')
    if (key !== dressed) {
      dressed = key
      placed = dress(living, sky, motion())
      warmed = 0
      where = new Map()
      for (const p of placed) if (!where.has(p.specimen.id)) where.set(p.specimen.id, p)
      // Whether each can be reached is worked out when the hero first comes near it (see closestSpecimen).
      inReach = [...bridgeSpecs, ...[...where.values()].map((p) => p.specimen)]
      season = sky.season
      field = ground.canvas(season)
    }
    blooms = { bee: [], fly: [] }
    for (const p of placed) {
      // Insects only settle within 420 units of the hero, so only flowers near the hero are counted.
      if (Math.abs(p.x - hero.x) > 600 || Math.abs(p.y - hero.y) > 600) continue
      const s = p.specimen,
        who = s.kind === 'flower' ? (taxon(s.taxon).flower?.pollinators.join(' ') ?? '') : ''
      if (!who) continue
      const warmth = airTemperature(m, seed, { altitude: s.altitude, inSun: false })
      if (visitorsIn30s(s, sky, warmth) <= 0) continue
      if (/bee|insect/.test(who)) blooms.bee.push(p)
      if (/butterfl|insect/.test(who)) blooms.fly.push(p)
    }
    const next = lightOf(sky)
    if (force || !last) ({ tint, grey, shadow, haze } = next)
    target = next
    seat()
    curious(m)
    // The dawn wonder and a hard frost by Reed Pond have their own rules: the ground is never less white than they say.
    const rime = Math.max(happening.get('hoar-frost') ?? 0, events.beacons?.hoar(hero) ?? 0)
    if (rime > white.hoar) white = { hoar: rime, snow: white.snow }
  }
  let target = lightOf(sky)
  // Whether snow, not rain, is falling where the hero stands (the air is colder higher up the valley).
  let snowKey = '',
    snowFlag = false
  function snowNow() {
    const alt = Math.round(altitudeAt('valley', hero.x, hero.y) / 5) * 5,
      key = minute + ':' + alt + ':' + living.seed
    if (key !== snowKey) {
      snowKey = key
      snowFlag = sky.weather.rain > 0 && snowing(minute, living.seed, alt)
    }
    return snowFlag
  }

  /** Snow is falling where the hero stands, or some has fallen and still lies. */
  const snowy = () => snowNow() || white.snow > 0

  /**
   * What is under the hero's feet, for the footfalls the music plays (src/music/feet.ts). A footfall is decided a
   * tenth of a second before it is heard, so this is the ground where the foot will be by then: the first plank
   * of a bridge sounds as the foot reaches it.
   */
  function treading(): Walk {
    const x = hero.x + heroVel.vx * 0.11,
      y = hero.y + heroVel.vy * 0.11
    const snow = snowy()
    const k = 0.45 + 0.55 * wet
    const puddle =
      wet > 0.1 &&
      !snow &&
      puddleSpots().some((p) => ((x - p.x) / (p.rx * k + 1)) ** 2 + ((y - p.y) / (p.ry * k + 2)) ** 2 < 1)
    return underfoot(x, y, { snow, puddle })
  }
  /**
   * How much direct light falls on the hero, for the music (src/music): 1 in the open under a clear Sun, less
   * under a passing cloud's shadow, 0 in the shadow of a tree, a rock or the cottage. Nothing when there is no
   * direct light to stand in or out of (night, an overcast sky, the cave). It is worked out the way the drawn
   * shadows are laid: the point of a picture whose shadow would fall on the hero's feet is looked up in the
   * picture itself.
   */
  function sunlit(): number | undefined {
    if (!sky.sunny || shadow <= 0.004 || placeAt(hero) === 'echo-cave') return undefined
    const stretch = Math.min(4, 1 / Math.tan(Math.max(sky.sun.elevation, 1) * RAD)),
      away = (sky.sun.azimuth + 180) * RAD,
      vx = Math.sin(away) * stretch,
      vy = -Math.cos(away) * stretch,
      ux = Math.cos(away),
      uy = Math.sin(away),
      det = ux * vy - uy * vx,
      px = hero.x,
      py = hero.y - 2
    for (const p of placed) {
      if (p.cast === 'flat') continue
      const rx = px - p.x,
        ry = py - p.y,
        tall = p.art.height * p.scale,
        wide = p.art.width * p.scale,
        reach = tall * stretch + wide
      if (Math.abs(rx) > reach || Math.abs(ry) > reach) continue
      if (p.cast === 'box') {
        // The cottage: its footprint swept along the Sun's line (see `cast`).
        for (let t = 0; t <= 1; t += 0.125) {
          const qx = rx - t * 62 * vx,
            qy = ry - t * 62 * vy
          if (Math.abs(qx) <= 47 && qy >= -46 && qy <= -2) return 0
        }
        continue
      }
      let a: number, b: number
      if (p.cast === 'wall') {
        if (Math.abs(vy) < 0.05) continue
        b = ry / vy
        a = rx - b * vx
      } else {
        a = (rx * vy - ry * vx) / det
        b = (ux * ry - uy * rx) / det
      }
      if (b < 2 || b > tall || Math.abs(a) > wide / 2) continue
      if (drawnAt(p.art, p.x, p.y, p.scale, { x: p.x + (p.flip ? -a : a), y: p.y - b })) return 0
    }
    // A cloud's shadow is thin: the light under it is dimmed, not gone.
    if (sky.daylight && sky.weather.cloud === 'cumulus') {
      const n = Math.round(clamp(sky.weather.cover / 0.5, 0, 1) * clouds.length)
      for (const c of clouds.slice(0, n)) {
        const w = c.art.width * c.size,
          h = c.art.height * c.size,
          x = ((((c.x + drift.x - cam.x) % 1300) + 1300) % 1300) - w,
          y = ((((c.y + drift.y - cam.y) % 1000) + 1000) % 1000) - h
        if (inked(c.art, (hero.x - cam.x - x) / c.size, (hero.y - cam.y - y) / c.size, 0)) return 0.4
      }
    }
    return 1
  }
  let lightSaid = 0
  /** The companion, while it hops along beside a walking hero: each landing is a note. Fliers do not land. */
  function hopper(): Id | undefined {
    if (!walking || !companionHere() || fighting() || ceremony || events.play?.partner()) return undefined
    if (g.lead === 'volt' || g.lead === 'luna') return undefined
    if (notice && distance(partner, notice.at) < 2) return undefined
    return g.lead
  }

  // On a phone the goal pill, chips and sky dial cover the top of the screen. The camera may travel past
  // the map's top edge by that much (the strip is painted as ridge forest), so the north stones and anyone
  // standing at them are not under the HUD.
  let inset = 0
  /** The view centred on a point, kept inside the map. */
  function camAt(p: Point) {
    const x = Math.min(halfW - canvas.width, Math.max(-halfW, p.x - canvas.width / 2))
    const y = Math.min(halfH - canvas.height, Math.max(-halfH - inset, p.y - canvas.height / 2 - 13 + (events.moment?.bias() ?? 0)))
    return { x, y }
  }
  // A camera move the world plays by itself (a companion showing itself, the view from the summit). While
  // one plays the player's keys and taps wait, so nothing is missed; the game clock keeps running.
  type Key = { at: Point | 'hero'; t: number }
  // `slip` is how far the view was from the shot's first picture when it began (it trails a walking hero). The shot
  // starts from the view as it is and takes that up over its first `SLIP_OUT` seconds, so nothing jumps.
  let shot: { keys: Key[]; age: number; done?: () => void; slip: Point } | undefined
  const SLIP_OUT = 0.6
  const pos = (q: Key) => (q.at === 'hero' ? hero : q.at)
  function shotFocus(): Point {
    const k = shot!.keys,
      a = shot!.age
    for (let i = 1; i < k.length; i++)
      if (a <= k[i].t) {
        const u = smooth(clamp((a - k[i - 1].t) / Math.max(1e-6, k[i].t - k[i - 1].t), 0, 1)),
          p0 = pos(k[i - 1]),
          p1 = pos(k[i])
        return { x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u }
      }
    return pos(k[k.length - 1])
  }
  function film(keys: Key[], done?: () => void) {
    stop()
    const from = camAt(pos(keys[0]))
    shot = { keys, age: 0, done, slip: events.reduced() ? { x: 0, y: 0 } : { x: view.x - from.x, y: view.y - from.y } }
  }
  let fitInset = 0,
    steerFrom: Point | undefined,
    camDt = 0.016,
    wasFighting = false
  /** The camera while a battle is on: the ring, centred in the part of the world the panel leaves free. */
  function battleCam(): Point {
    const sc = events.battle!.scene,
      css = canvas.clientHeight / canvas.height || 1,
      free = canvas.height - events.battle!.inset() / css
    const x = Math.min(halfW - canvas.width, Math.max(-halfW, sc.centre.x - canvas.width / 2))
    // The view may run past the map's bottom edge by as much as the panel covers, so a ring at the coast is framed too.
    const y = Math.min(halfH - free, Math.max(-halfH - inset, sc.centre.y - 26 - free / 2))
    return { x, y }
  }
  /** Keeps the view inside the map. */
  const onMap = (at: Point): Point => ({
    x: Math.min(halfW - canvas.width, Math.max(-halfW, at.x)),
    y: Math.min(halfH - canvas.height, Math.max(-halfH - inset, at.y)),
  })
  /** Where the view should be, before it is rounded to whole pixels. */
  function camera(): Point {
    if (fighting()) return battleCam()
    if (!shot) return camAt(hero)
    const at = camAt(shotFocus()),
      left = 1 - smooth(clamp(shot.age / SLIP_OUT, 0, 1))
    return left > 0 ? onMap({ x: at.x + shot.slip.x * left, y: at.y + shot.slip.y * left }) : at
  }
  /** Whole pixels, with a hair of room so that a view a rounding error short of a whole pixel does not sit one off. */
  const wholeCam = (at: Point) => ({ x: Math.floor(at.x + 1e-3), y: Math.floor(at.y + 1e-3) })
  /** Puts the view straight on what it should show, with no easing. */
  function snapCam() {
    view = viewWas = camera()
    cam = wholeCam(view)
    camSnap(camSpring, view)
  }
  /** How far this frame falls between the last step but one and the last, 0 to 1. */
  const between = () => (events.paused() ? 1 : clamp(physStep.acc / STEP, 0, 1))
  /**
   * Works out the picture's own places for this frame, between the last two steps.
   *
   * The hero and the companion are drawn a whole number of pixels from the corner of the view, worked out from the
   * unrounded places. Rounding a walker and the view apart would make the figure the child watches most shiver by
   * a pixel. The number is kept until the true one is three quarters of a pixel off, so it never dithers between two.
   */
  function pose() {
    const k = between(),
      part = (a: Point, b: Point) => (distance(a, b) > 40 ? b : { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }),
      v = part(viewWas, view)
    cam = wholeCam(v)
    const pin = (who: 'hero' | 'partner', at: Point) => {
      const p = pinned[who],
        dx = at.x - v.x,
        dy = at.y - v.y
      if (!(Math.abs(dx - p.x) <= 0.75)) p.x = Math.round(dx)
      if (!(Math.abs(dy - p.y) <= 0.75)) p.y = Math.round(dy)
      drawn[who].x = cam.x + p.x
      drawn[who].y = cam.y + p.y
    }
    pin('hero', part(heroWas, hero))
    pin('partner', part(partnerWas, partner))
  }
  /** Eases the camera toward the ring and, when the battle is over, back to the hero. */
  function steer(want: Point): Point {
    const on = fighting()
    if (on && !steerFrom) steerFrom = { ...view }
    if (!steerFrom) return want
    const k = events.reduced() ? 1 : 1 - Math.exp(-camDt * 4.5)
    steerFrom = { x: steerFrom.x + (want.x - steerFrom.x) * k, y: steerFrom.y + (want.y - steerFrom.y) * k }
    if (!on && Math.hypot(want.x - steerFrom.x, want.y - steerFrom.y) < 0.6) steerFrom = undefined
    return steerFrom ? { ...steerFrom } : want
  }
  function resize() {
    const w = canvas.offsetWidth,
      h = canvas.offsetHeight
    // A page laid out with no width or height (a hidden frame) keeps the last good size.
    if (w < 1 || h < 1) return
    let scale = Math.max(w / 810, h / 590, Math.min(Math.max(w / 575, h / 394, 1.55), w / 270, h / 253))
    if (fighting()) {
      // Frame the ring above the battle panel: on a phone it zooms in until the ring fills the width.
      const r = events.battle!.scene.radius,
        room = h - events.battle!.inset()
      fitInset = events.battle!.inset()
      scale = clamp(Math.min(w / (2 * r + 56), room / (2 * r + 92)), scale * 0.8, scale * 1.7)
    }
    canvas.width = Math.max(1, Math.floor(w / scale))
    canvas.height = Math.max(1, Math.floor(h / scale))
    inset = w <= 610 ? Math.ceil(150 / scale) : 0
    ctx.imageSmoothingEnabled = false
    shade.canvas.width = canvas.width
    shade.canvas.height = canvas.height
    shade.imageSmoothingEnabled = false
    snapCam()
  }
  resize()
  window.addEventListener('resize', () => {
    resize()
    draw()
  })
  // Boxes for the things that are not specimens: the cottage door, the bean beds, a creature, a flag.
  const targetAt = (p: Point) =>
    targets.find((t) =>
      !present(t)
        ? false
        : t.id === 'home'
        ? Math.abs(p.x - t.x) < 55 && p.y > t.y - 96 && p.y < t.y + 7
        : t.id === 'beans'
          ? Math.abs(p.x - t.x) <= 31 && p.y > t.y - 36 && p.y < t.y + 5
          : t.id === 'airship'
            ? // The hull, not the balloon's whole box, so a rock or bush behind the ship stays tappable.
              Math.abs(p.x - t.x) <= 22 && p.y > t.y - 38 && p.y < t.y + 2
            : Math.abs(p.x - t.x) < 21 && p.y > t.y - 41 && p.y < t.y + 5,
    )
  const landmark = (t: Target) => t.id === 'home' || t.id === 'sign' || t.id === 'beans' || t.id === 'airship'
  const alphas = new WeakMap<HTMLCanvasElement, Uint8ClampedArray>()
  /** Whether a picture has something drawn within `r` pixels of (u, v), counted in the picture's own pixels. */
  function inked(art: HTMLCanvasElement, u: number, v: number, r: number) {
    let a = alphas.get(art)
    if (!a) {
      a = art.getContext('2d')!.getImageData(0, 0, art.width, art.height).data
      alphas.set(art, a)
    }
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = Math.floor(u) + dx,
          y = Math.floor(v) + dy
        if (x >= 0 && y >= 0 && x < art.width && y < art.height && a[(y * art.width + x) * 4 + 3] > 40)
          return true
      }
    return false
  }
  /** Is a drawn pixel of this picture, stood at (x, y) with its feet there, under the world point `p`? */
  function drawnAt(art: HTMLCanvasElement, x: number, y: number, scale: number, p: Point) {
    const w = Math.round(art.width * scale),
      h = Math.round(art.height * scale),
      left = Math.round(x) - Math.floor(w / 2),
      top = Math.round(y) - h
    // Slim and small things get a little give, so a finger can find them.
    const give = w < 24 || h < 24 ? 3 : 1
    if (p.x < left - give || p.x > left + w + give || p.y < top - give || p.y > top + h + give) return false
    return inked(art, ((p.x - left) * art.width) / w, ((p.y - top) * art.height) / h, give)
  }
  /** The front-most specimen whose drawn picture is under the pointer. */
  function specimenAt(p: Point) {
    // A tap high in a tree's crown passes through to a boulder drawn right under it: a child tapping the edge
    // of a boulder under a canopy means the boulder. Small flowers hidden behind a crown do not steal the tap,
    // so the crown is the tree.
    let crown: Placed | undefined
    for (let i = placed.length - 1; i >= 0; i--) {
      const s = placed[i]
      // Nothing is drawn wider than 240 or taller than 260 units: skip the far ones before their pictures.
      if (Math.abs(p.x - s.x) > 120 || p.y > s.y + 20 || p.y < s.y - 260) continue
      const it = s.specimen
      if (crown && it.kind !== 'rock') continue
      if (!standable(it)) continue
      if (!drawnAt(s.art, s.x, s.y, s.scale, p)) continue
      if (!crown && it.kind === 'tree' && p.y < s.y - s.art.height * s.scale * 0.3) {
        crown = s
        continue
      }
      return s
    }
    if (crown) return crown
    const b = bridgeSpecs.find((b) => Math.abs(p.x - b.x) < 56 && Math.abs(p.y - b.y) < 20)
    return b && { specimen: b, y: b.y }
  }
  /** Whether a landmark itself is drawn there. Its box is bigger, and a kin can be seen in the corners of it. */
  function landmarkAt(t: Target, p: Point): boolean {
    if (t.id === 'beans') return drawnAt(beanSprite(g.beds ?? starterBeds), t.x, t.y, 0.69, p)
    if (t.id === 'airship') return drawnAt(skyship(clock * 10), t.x, t.y - 7, 1, p)
    const hit = specimenAt(p)?.specimen.taxon
    return hit === (t.id === 'home' ? 'cottage' : 'signpost')
  }
  const named = (id: 'home' | 'sign') => targets.find((t) => t.id === id)
  /**
   * What is under the pointer, by what is drawn: a creature or flag first, then whichever of the specimens,
   * the airship and the bean beds is nearest the viewer where a picture is inked, then the plain boxes of the
   * cottage, sign and bean beds. The cottage and the signpost are specimens that also act as landmarks.
   */
  function pick(p: Point): { t?: Target; s?: Specimen; th?: Thing } {
    const th = thingAt(p)
    if (th) return { th }
    const box = targetAt(p)
    if (box && !landmark(box)) return { t: box }
    const hit = specimenAt(p)
    let ship: Target | undefined
    for (const t of [mooring, beans])
      if (
        !ship &&
        (t.id === 'beans'
          ? drawnAt(beanSprite(g.beds ?? starterBeds), t.x, t.y, 0.69, p)
          : drawnAt(skyship(clock * 10), t.x, t.y - 7, 1, p))
      )
        ship = t
    if (ship && (!hit || hit.y <= ship.y)) return { t: ship }
    if (hit) {
      const sp = hit.specimen
      if (sp.taxon === 'cottage') return { t: named('home') }
      if (sp.taxon === 'signpost') return { t: named('sign') }
      return { s: sp }
    }
    return box ? { t: box } : {}
  }
  const toWorld = (e: { clientX: number; clientY: number }) => ({
    x: cam.x + ((e.clientX - canvas.offsetLeft) * canvas.width) / canvas.clientWidth,
    y: cam.y + ((e.clientY - canvas.offsetTop) * canvas.height) / canvas.clientHeight,
  })
  const distanceTo = (t: Target) =>
    t.id === 'home' ? Math.hypot(Math.max(0, Math.abs(t.x - hero.x) - 46), t.y - hero.y) : distance(t, hero)
  const closest = () =>
    targets.filter((t) => present(t) && distanceTo(t) < 35).sort((a, b) => distanceTo(a) - distanceTo(b))[0]
  const gap = (s: Specimen) => gapFrom(hero, s)
  const reach = reachOf
  // The ground the hero can get to at all, flooded from where the hero stands. The field guide reads the same
  // Reach, so it never points at something the world will not let the hero look at.
  const reachable = new Reach(paths, hero)
  useReach(reachable)
  /**
   * Opens or closes the stepping stones or the cave. Closing waits while the hero is still on the stones
   * or in the cave, so nobody is shut in: they walk out first.
   */
  function gate(key: OpenKey, on: boolean) {
    if (paths.isOpen(key) === on) return
    if (!on && insideGate(key, hero)) return
    paths.setOpen(key, on)
    stampBoxes(paths, blocks)
    carveLedges(paths)
    reachable.flood(hero)
  }
  const stand = (s: Specimen, from: Point, slack = 0) => reachable.standNear(s, from, slack)
  // A specimen nobody can get within reach of (the outer rows of the border forest, whose trunks stand past
  // the walkable edge) is scenery: it gives no tell or name, and a tap on it is a tap on the ground.
  const standable = (s: Specimen) => reachable.inspectable(s)
  // Small things are easy to miss beside a tree, so they win a near tie.
  const small = (s: Specimen) => (s.kind === 'flower' || s.kind === 'fungus' ? 7 : 0)
  function closestSpecimen() {
    let best: Specimen | undefined,
      score = Infinity
    for (const s of inReach) {
      if (Math.abs(s.x - hero.x) > 110 || Math.abs(s.y - hero.y) > 110) continue
      if (!standable(s)) continue
      const d = gap(s)
      if (d < reach(s) && d - small(s) < score) {
        best = s
        score = d - small(s)
      }
    }
    return best
  }
  /**
   * What E would act on. Creatures, flags and landmarks come first, with one exception: a stone you are
   * standing on (the centre of the ring, where Horolune also waits) is what you mean.
   */
  function sense(): { t?: Target; s?: Specimen; th?: Thing } {
    // On the way to something, that is what it is about. Once there it stays so, until the hero walks off.
    if (goal()) return { t: dest, s: destSpec, th: destThing }
    if (meant && !stillMeant(meant)) meant = undefined
    if (meant) return { t: meant.t, s: meant.s, th: meant.th }
    const th = closestThing(),
      found = senseTarget()
    // A sign or an instrument in the grass wins when it is at least as near as what else is in reach.
    if (th) {
      const d = distance(th, hero)
      if ((!found.t || d <= distanceTo(found.t)) && (!found.s || d <= gap(found.s) + 4)) return { th }
    }
    return found
  }
  function senseTarget(): { t?: Target; s?: Specimen } {
    const s = closestSpecimen(),
      onIt = !!s && !s.block && s.kind === 'structure' && s.taxon !== 'bridge' && distance(s, hero) < 9
    let t = onIt ? undefined : closest()
    // A rock or bush right beside the airship, bean beds or sign is what you mean, not the landmark.
    if (
      t &&
      s &&
      landmark(t) &&
      s.taxon !== 'cottage' &&
      s.taxon !== 'signpost' &&
      gap(s) < distanceTo(t) - 12
    )
      t = undefined
    return { t, s: t ? undefined : s }
  }
  /** Whether the hero is on the way to do something, and not only to a spot. */
  const goal = () => !!(dest || destSpec || destThing || destPlay)
  /** The hero may shuffle about beside what was tapped. This far from where it was reached, the child has moved on. */
  const MOVED_ON = 14
  function stillMeant(m: NonNullable<typeof meant>) {
    if (distance(hero, m.from) > MOVED_ON) return false
    if (m.s) return gap(m.s) < reach(m.s)
    if (m.t) return (m.t.id === 'airship' || present(m.t)) && distanceTo(m.t) < 36
    const th = m.th
    return !!th && distance(th, hero) < PICK_RANGE && things.some((q) => q.kind === th.kind && q.id === th.id)
  }
  /** Gives up the walk and whatever it was for. A held key or a leading finger goes on moving the hero. */
  const halt = () => {
    route = []
    dest = destSpec = undefined
    destThing = undefined
    destPlay = undefined
    mouse = hover = hoverSpec = hoverThing = undefined
    canvas.style.cursor = 'crosshair'
  }
  /** Stands the hero still: a panel, a battle or a film has the screen, and will not hear a key or a finger lift. */
  const stop = () => {
    halt()
    keys.clear()
    letGoHands()
  }
  /** The press on the valley is over before the finger lifts. The click that comes with the lifting is not a tap. */
  const endPress = () => {
    finger = undefined
    spent = true
  }
  /** The way to a spot, for the hero's feet: as straight as the land allows. */
  const wayTo = (p: Point) => paths.smooth(hero, paths.route(hero, p), p)
  /**
   * The hero and the companion stand still at once. For a card that opens in mid stride and a page that is put away:
   * the world waits meanwhile, and a hero that kept its speed would slide on by itself when it is let go again.
   */
  function rest() {
    heroVel.vx = heroVel.vy = partnerVel.vx = partnerVel.vy = 0
    Object.assign(heroWas, { x: hero.x, y: hero.y })
    Object.assign(partnerWas, { x: partner.x, y: partner.y })
    walking = false
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) rest()
  })
  /**
   * The hero is at a specimen and reaches for it. With play, the first reach touches it and the valley answers;
   * a second reach soon after (E again, or another tap on it) is the closer look through the lens.
   */
  function reachFor(s: Specimen, tapped: boolean) {
    const look = lookFor === s.id
    lookFor = undefined
    if (!events.play || look) return events.inspect(s)
    // Just after a breath E goes on playing: it touches again, and only a tap on the thing itself asks for the lens.
    if (touchedNow(s) && (tapped || !blewLately())) return events.inspect(s)
    // Things with nothing to shake, knock or brush go straight to the closer look.
    if (!events.play.touch(s, playEnv())) return events.inspect(s)
    attended = { id: s.id, at: wall }
  }
  /** Whether a specimen has just been touched, so that the next reach is the lens. */
  const touchedNow = (s: Specimen) => !events.play || (!!attended && attended.id === s.id && wall - attended.at < 12)
  // Where to stand for a close look: the nearest reachable spot within reach of a thing you cannot walk
  // through (on any side of it), or on its spot.
  const beside = (s: Specimen) =>
    s.block ? (stand(s, hero, 2) ?? stand(s, hero) ?? { x: s.x, y: s.y + s.block.dy + s.block.ry + 5 }) : s
  function walkTo(p: Point, t?: Target | Specimen | Thing) {
    if (shot) return
    halt()
    meant = undefined
    if (t && isThing(t)) {
      if (distance(t, hero) < PICK_RANGE) return use(t, true)
      route = wayTo(t)
      destThing = t
      return
    }
    if (t && isSpecimen(t)) {
      if (gap(t) < reach(t)) return use(t, true)
      route = wayTo(beside(t))
      destSpec = t
      return
    }
    // A tap on a target's picture can land where nobody can stand, or on the ground far behind something tall. Then head
    // for the target itself.
    const target = t?.id === 'home' ? { x: t.x - 16, y: t.y + 6 } : t && (!paths.walkable(p.x, p.y) || distance(p, t) > 28) ? t : p
    route = wayTo(target)
    dest = t
    if (t && distanceTo(t) < 34) use(t, true)
  }
  /** The hero has reached what the child meant, and does what a hand does with it. */
  function use(t: Target | Specimen | Thing, tapped = false) {
    halt()
    const from = { x: hero.x, y: hero.y }
    if (isThing(t)) {
      meant = { th: t, from, tapped }
      examine(t)
    } else if (isSpecimen(t)) {
      meant = { s: t, from, tapped }
      reachFor(t, tapped)
    } else {
      meant = { t, from, tapped }
      events.interact(t)
    }
  }
  // ---------- the finger ----------

  /** The press on the valley now, and what it is on: that is lit and named while the finger is down. */
  let finger: (Press & { id: number; clientX: number; clientY: number; touch: boolean; on: ReturnType<typeof under>; chip?: 'chip' | 'also'; woke: boolean }) | undefined,
    /** The click that ends this press has nothing left to do. */
    spent = false,
    /** The last press was a finger's, for browsers whose click does not say. */
    byFinger = false,
    /** A press that ended as a tap, for a browser that sends no click after a long one. */
    unclicked = 0
  const cssNow = () => canvas.clientHeight / canvas.height || 1
  /** What is under a point. A finger is blunt: a miss between two petals is a hit on the flower. */
  function under(p: Point, blunt: boolean) {
    const at = pick(p)
    // A tap on the planks means to cross. The chip and E still offer a look at the bridge.
    if (at.s?.kind === 'structure' && onBridge(p.x, p.y)) return {}
    if (!blunt || at.t || at.s || at.th || waterAt(p)) return at
    for (const q of around(p, 8 / cssNow())) {
      const near = pick(q)
      if (near.t || near.s || near.th) return near
    }
    return at
  }
  /** The middle of the companion as it is drawn: on top of the rock it lies on, or up in a leap. */
  const kinMiddle = (): Point => ({ x: partner.x, y: partner.y - 13 - (events.play?.partner(playEnv())?.hop ?? 0) })
  const inPicture = (p: Point) => ({ x: p.x - cam.x, y: p.y - cam.y })
  /** From a tap to there, or to where a finger that chases it saw it last. */
  const ofKin = (p: Point) => Math.min(distance(p, kinMiddle()), ran.from(p, inPicture(p)))
  const onKin = (p: Point) => companionHere() && ofKin(p) < 18
  const friendAt = (p: Point, near = 16) => {
    const id = tailHere() ? tail.at(p, near) : undefined
    return tail.line.find((f) => f.id === id)
  }
  /**
   * A tap close to the hero that is not for what they hold: on a kin, and nearer to it than to the hero, or on the
   * picture of a sign, a tool or a landmark beside them. What is in the hand is drawn in front of all of those.
   */
  function pastHand(p: Point, on: ReturnType<typeof under>, mate = friendAt(p)) {
    if (events.play?.onHeld(p, playEnv())) return false
    const near = distance(p, { x: hero.x, y: hero.y - 18 })
    return (
      ((!!on.t || !!on.th) && !onHero(p)) ||
      (onKin(p) && ofKin(p) < near) ||
      (!!mate && distance(p, { x: mate.x, y: mate.y - 12 }) < near)
    )
  }
  /**
   * Whether a tap at `p` is for this landmark, flag or wild kin and not for the kin of ours that stands there with its
   * feet at `y`, `d` from the tap. Whichever is drawn in front there has it. A flag is thin: around its pole and cloth
   * there is nothing of it to tap, and through a bit of cloth the kin behind it is still what a finger on its middle means.
   */
  function covers(t: Target, p: Point, y: number, d: number): boolean {
    if (landmark(t)) return y <= t.y && landmarkAt(t, p)
    if ((t.id as string) in species) return d >= distance(p, { x: t.x, y: t.y - 13 })
    const drawn = ALPHA ? onWindFlag(p.x - t.x, p.y - t.y, sky.weather, simTime(physStep), events.reduced()) : true
    return drawn && d > (y <= t.y ? 8 : 11)
  }
  /** The friend in the line that a tap is on, when nothing that stands there comes first. */
  const mateAt = (p: Point, { t, s }: ReturnType<typeof under>) => {
    const f = friendAt(p, s ? 13 : 16)
    return f && t && covers(t, p, f.y, distance(p, { x: f.x, y: f.y - 12 })) ? undefined : f
  }
  /** Whom a tap is for where a kin stands, and how near it is to the companion and to a friend in the line. */
  function whose(p: Point, on: ReturnType<typeof under>, mate = mateAt(p, on)) {
    const { t, th } = on,
      lead = onKin(p) ? ofKin(p) : Infinity,
      other = mate ? distance(p, { x: mate.x, y: mate.y - 12 }) : Infinity,
      ready = awaitingEvolution(g)?.id,
      who = kinTap({
        lead,
        mate: other,
        grows: !!ready && ready === (lead <= other ? g.lead : mate?.id),
        thing: th && distance(th, p),
        behind: !!t && covers(t, p, partner.y, lead),
      })
    return { who, lead, other }
  }
  /** What a press or the mouse there lights and names: nothing behind a kin that the tap would be for. */
  const litAt = (p: Point, on: ReturnType<typeof under>): ReturnType<typeof under> => (whose(p, on).who ? {} : on)
  /** The same for the mouse where it rests: a kin may have walked under it since. */
  const pointed = () => (mouse && (hover || hoverSpec || hoverThing) ? litAt(mouse, { t: hover, s: hoverSpec, th: hoverThing }) : {})
  /** A tap on the hero is on the hero (it means "stop here"), and not a near miss on whatever grows beside them. */
  const onHero = (p: Point) => Math.abs(p.x - hero.x) < 10 && p.y > hero.y - 32 && p.y < hero.y + 4
  /** The chip a press is on. For a finger it is bigger than it looks, but never at the cost of a thing beside it. */
  function chipAt(p: Point, blunt: boolean): 'chip' | 'also' | undefined {
    if (!prompt) return undefined
    const also = prompt.also
    // At the top of the screen a name has nowhere to go from over a friend. The tap is still for the friend, unless
    // the name is for what is in the hand.
    if (friendAt(p) && events.play?.inHand === 'none') return undefined
    // The second is drawn over the first.
    if (also && hits(p, also)) return 'also'
    if (hits(p, prompt)) return 'chip'
    if (!blunt || onKin(p) || events.play?.over(p, playEnv())) return undefined
    const least = FINGER_PX / cssNow(),
      near = also && hits(p, also, least) && (!hits(p, prompt, least) || distance(p, also) < distance(p, prompt)) ? 'also' : hits(p, prompt, least) ? 'chip' : undefined
    if (!near) return undefined
    const at = pick(p)
    return !at.t && !at.s && !at.th ? near : undefined
  }
  /** Something else has the screen, and a finger on the valley does nothing in it. */
  const fingerOff = () => events.paused() || fighting() || !!shot || !!ceremony || !!reveal
  /** The hands have nothing to do here: also while a moment is on, which has work of its own for them. */
  const handsOff = () => !events.play || fingerOff() || !!events.moment?.active
  // A press that turns into a pull blows, throws, carries or leads (src/physics/hands.ts). One that does not is a tap,
  // and the click below acts on it.
  const hands = recogniser()
  const handsWorld = (): HandsWorld => {
    // In a moment a pull always leads, wherever it began, and takes nothing into the hand.
    const free = !handsOff()
    return {
      hero: free ? hero : { x: 1e9, y: 1e9 },
      held: (free && events.play?.inHand) || 'none',
      // Its middle, where a finger would press it.
      kin: free && companionHere() ? kinMiddle() : undefined,
      looseAt: (p) => (free ? events.play?.looseAt(p, playEnv()) : undefined),
      scale: cssNow(),
      view: cam,
      off: fingerOff(),
    }
  }
  const inSeconds = () => performance.now() / 1000
  /** Where on the ground the leading finger is now. The view moves under it, so it is worked out afresh. */
  const leadTo = () => (finger?.leading ? toWorld(finger) : undefined)
  function onGesture(m: Gesture | null) {
    if (!m || m.kind === 'tap') return
    if (m.kind === 'sight') return void sight()
    if (m.kind === 'lead') {
      if (m.phase === 'start' && finger) {
        finger.leading = true
        startLead()
      }
    } else {
      // Something took the hands since the finger went down.
      if (handsOff()) return letGoHands()
      // They take over from wherever a tap was sending the hero.
      if (m.phase === 'start') halt()
    }
    if (!handsOff()) events.play?.hand(m, playEnv())
  }
  /** The hero follows the finger from now on: the walk it was on is over, and so is what was tapped before. */
  function startLead() {
    halt()
    meant = undefined
    keys.clear()
  }
  /** The press comes to nothing: a card has opened, the window has gone, or the browser took the finger away. */
  function letGoHands() {
    hands.cancel()
    if (finger) endPress()
    events.play?.letGo()
  }
  /** Once a frame. The view moves under a finger that keeps still, so where it points is read again. */
  function followFinger() {
    if (!finger) return
    if (fingerOff()) return letGoHands()
    if (hands.active()) return onGesture(hands.move(toWorld(finger), inSeconds(), handsWorld()))
    const was = finger.leading
    onGesture(hands.tick(inSeconds(), handsWorld()))
    // Holding the ground becomes leading, a moment after the finger has come to rest on it.
    if (!finger || hands.active() || !leads(finger, wall)) return
    if (!was) startLead()
    if (!handsOff()) events.play?.hand({ kind: 'lead', phase: was ? 'move' : 'start', at: toWorld(finger) }, playEnv())
  }
  canvas.addEventListener('pointerdown', (e) => {
    clearTimeout(unclicked)
    // A second finger changes nothing.
    if (finger && finger.id !== e.pointerId && !e.isPrimary) return
    if (finger) letGoHands()
    spent = false
    byFinger = e.pointerType === 'touch'
    if (e.button !== 0 || fingerOff()) return
    const p = toWorld(e),
      blunt = byFinger && !onHero(p),
      on = under(p, blunt),
      chip = chipAt(p, blunt),
      // The name has faded and the finger cannot have meant it: this touch brings it back and does no more.
      woke = !!chip && faint && e.pointerType !== 'mouse',
      // A clock or a kin is not in `on`: ask play without doing anything.
      toy = !!events.play?.over(p, playEnv(blunt), pastHand(p, on)),
      // Held still, a press by the hero waits for a pull (a breath, a throw). In a moment the hands are not asked.
      self = !handsOff() && distance(p, { x: hero.x, y: hero.y - 12 }) <= SELF_R,
      bare = !chip && !toy && !self && !on.t && !on.s && !on.th && !onKin(p) && !friendAt(p)
    finger = { ...press(wall, bare), id: e.pointerId, clientX: e.clientX, clientY: e.clientY, touch: byFinger, on: woke ? {} : on, chip: woke ? undefined : chip, woke }
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {
      // The pointer has already gone. The press is followed all the same while it stays over the valley.
    }
    // A pull whose lift was lost is over, and nothing is thrown by it.
    if (hands.down(p, inSeconds(), handsWorld())) events.play?.letGo()
  })
  /** The child asks what the companion feels: V, or a long press on it. */
  function sight() {
    return !handsOff() && companionHere() && !!events.play?.sight(playEnv())
  }

  canvas.addEventListener('pointermove', (e) => {
    if (finger?.id === e.pointerId) {
      Object.assign(finger, { clientX: e.clientX, clientY: e.clientY })
      onGesture(hands.move(toWorld(e), inSeconds(), handsWorld()))
      if (finger?.leading || hands.active()) return
    }
    if (e.pointerType === 'touch' || fighting()) return
    mouse = toWorld(e)
    if (events.moment?.active) events.moment.aim(mouse)
    const at = pick(mouse)
    ;({ t: hover, s: hoverSpec } = at)
    hoverThing = at.th
    canvas.style.cursor =
      hover || hoverSpec || hoverThing || waterAt(mouse) || onKin(mouse) || !!friendAt(mouse) ? 'pointer' : 'crosshair'
  })
  canvas.addEventListener('pointerleave', () => {
    mouse = hover = hoverSpec = hoverThing = undefined
  })
  const lifted = (e: PointerEvent) => {
    if (!finger || finger.id !== e.pointerId) return
    if (e.type === 'pointercancel') return letGoHands()
    const f = finger,
      p = toWorld(e),
      // Led by holding still: the recogniser saw no pull, so the lead is ended here.
      held = f.leading && !hands.active(),
      m = hands.up(p, inSeconds(), handsWorld())
    onGesture(held ? { kind: 'lead', phase: 'end', at: p } : m)
    finger = undefined
    spent = hands.swallowClick() || f.woke || !wasTap(f, wall)
    // A long press may bring no click. The tap is acted on all the same, once a click has had time to come.
    if (!spent && f.touch) {
      unclicked = window.setTimeout(() => {
        spent = true
        tapAt(p, true)
      }, 90)
    }
  }
  canvas.addEventListener('pointerup', lifted)
  canvas.addEventListener('pointercancel', lifted)
  // Holding a finger down leads the hero, or asks what the companion feels. It never brings up the browser's own menu.
  canvas.addEventListener('contextmenu', (e) => {
    if (finger || byFinger) e.preventDefault()
  })
  // Taps act on click, after the finger lifts, so the click of the same touch cannot land on a panel that
  // the tap itself opened.
  canvas.addEventListener('click', (e) => {
    clearTimeout(unclicked)
    // A tap while a companion changes hurries it along (after the first couple of seconds).
    if (ceremony && !events.paused() && e.button === 0) return hurryCeremony()
    if (spent) {
      spent = false
      return
    }
    if (e.button === 0) tapAt(toWorld(e), byFinger)
  })
  function tapAt(p: Point, touch: boolean) {
    const blunt = touch && !onHero(p)
    if (events.paused() || shot || ceremony) return
    if (fighting()) return events.battle!.tap(p)
    if (events.moment?.active) {
      // In a moment a tap does what it lands on: the moment's own prompt, else it walks there. It never opens a card
      // for a tree, a sign or the cottage, so a child tapping the ground sees nothing surprising happen.
      if (!events.moment.tap(p)) walkTo(p)
      return
    }
    // A kin that wonders waits for just this: a tap on it, or on the picture over its head, comes before all else.
    if (companionHere() && events.play?.hail(p, playEnv())) return halt()
    // The prompt beside a specimen is a button too, for players without a keyboard.
    const chip = chipAt(p, blunt)
    if (chip) {
      const act = (chip === 'also' ? prompt!.also! : prompt!).act
      halt()
      act()
      return
    }
    const on = under(p, blunt),
      { t, s, th } = on,
      // A friend in the line behind.
      mate = mateAt(p, on)
    if (events.play) {
      // Play first: a clock to pick, a breath to blow, the shy kin to stroke.
      // A sign, instrument, landmark, companion or the hero, when the tap lands nearer to it than to the clock, is
      // what it means.
      const rivals: number[] = []
      if (th) rivals.push(distance(th, p))
      if (t) rivals.push(distance(t, p))
      if (companionHere()) rivals.push(ofKin(p) - 4)
      if (mate) rivals.push(distance(p, { x: mate.x, y: mate.y - 12 }) - 4)
      // From the middle of the hero, so that a clock seen just over the hat can still be picked.
      if (onHero(p)) rivals.push(distance(p, { x: hero.x, y: hero.y - 14 }))
      // What the hand does with the tap ends any walk, so the hero may turn to it at once.
      const env = { ...playEnv(blunt), turn: (d: Point) => face(d.x, d.y) },
        used = events.play.tap(p, env, rivals.length ? Math.min(...rivals) : Infinity, s?.id, !!(s || t || th), pastHand(p, on, mate))
      if (used === true) return halt()
      if (used) return fetch(used)
    }
    const { who, lead, other } = whose(p, on, mate)
    if (who === 'grow') {
      halt()
      return lead <= other ? events.pet() : events.friend?.(mate!.id)
    }
    if (who === 'lead') {
      halt()
      // In the middle of a show of its own it only chirps back.
      if (events.play?.answer(playEnv())) return
      // While the companion is wondering about something, a tap on it asks what. Any other time it is glad of the hand,
      // and no page opens: that is behind its name on the screen.
      if (listening()) ask()
      else if (!events.play?.pat(playEnv())) events.pet()
      return
    }
    if (who === 'mate' && mate && events.friend) {
      halt()
      events.friend(mate.id)
      return
    }
    if (th) return walkTo(th, th)
    if (s) walkTo(s, s)
    else if (!t && waterAt(p) && events.play) tapWater(p)
    else walkTo(p, t)
  }
  /** Walks to where play wants the hero, to do something there with their hands. */
  function fetch(used: NonNullable<typeof destPlay>) {
    halt()
    meant = undefined
    route = wayTo(used.walk)
    destPlay = used
  }
  /** Open water with nothing over it: not a bridge deck, not the stones. */
  const waterAt = (p: Point) => water(p.x, p.y) && !onBridge(p.x, p.y) && !paths.walkable(p.x, p.y)
  /** From this near, a tap on water throws a pebble there at once. Farther off, the hero walks to the bank first. */
  const THROW = 96
  function tapWater(p: Point) {
    const lob = () => {
      face(p.x - hero.x, p.y - hero.y)
      // The companion looks where it went.
      lookUntil = wall + 1.6
      lookFlip = p.x > partner.x
      events.play?.lob(p, playEnv())
    }
    if (distance(p, hero) <= THROW) return lob()
    halt()
    meant = undefined
    const bank = bankNear(p)
    // Water with no way to its edge: as near as the land goes, like any tap on ground nobody can stand on.
    if (!bank) return walkTo(p)
    fetch({ walk: bank, reach: 5, then: lob, at: p })
  }
  /** Dry open ground at the water's edge, near a spot on the water, on the side the hero can come to it from. */
  function bankNear(p: Point): Point | undefined {
    let best: Point | undefined,
      score = Infinity
    for (let r = 8; r <= THROW; r += 8)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2,
          q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }
        if (!paths.walkable(q.x, q.y) || water(q.x, q.y) || !reachable.open[paths.index(q.x, q.y)]) continue
        const d = distance(q, hero) + r * 0.5
        if (d < score) {
          best = q
          score = d
        }
      }
    return best
  }
  function keyboard(key: string, isDown: boolean) {
    if (isDown && ceremony && (key === ' ' || key === 'enter')) hurryCeremony()
    if (isDown && (shot || fighting())) return
    if (isDown) {
      // A key takes over from a walk to anywhere, whatever it was for.
      halt()
      if (finger?.leading) letGoHands()
      keys.add(key)
    } else keys.delete(key)
  }
  let lookUntil = 0,
    lookFlip = false,
    hoverQuiet = 3
  /** The legs have somewhere to go: along a route, by the keys, or after the finger. */
  const steered = () => route.length > 0 || keys.size > 0 || !!finger?.leading
  /** The hero turns to face along (x, y). Close to a diagonal it keeps the way it has, so it never flickers. */
  function face(x: number, y: number) {
    const across = facing === 'left' || facing === 'right',
      ax = Math.abs(x) * (across ? 1.2 : 1),
      ay = Math.abs(y) * (across ? 1 : 1.2)
    if (ax > ay) facing = x > 0 ? 'right' : 'left'
    else if (ay > 0) facing = y > 0 ? 'down' : 'up'
  }
  /** For ten seconds after a breath the hand wants to do it again: another clock, and never a form. */
  const AGAIN = 10
  const blewLately = () => !!events.play && events.play.sinceBlow(wall) < AGAIN
  /** For this many seconds after a breath E is not yet for the kin's question. */
  const BREATHER = 1.5
  /** How far off another ripe clock may be to be offered. */
  const ANOTHER = 110
  /**
   * What E, the big button and the chip do now. One answer for all of them (src/play/doing.ts), with the thing it is
   * about and the way to do it. `toy` is the key of a clock or a loose thing (a pebble, a stick) of play's.
   */
  function decide(): (Doing & { t?: Target; s?: Specimen; th?: Thing; toy?: string; run: () => void }) | undefined {
    const play = events.play
    if (events.moment?.active || fighting()) return undefined
    // What is in the hand is always for blowing or for throwing, walking or not.
    if (play?.holding) return { act: 'blow', run: () => void play.interact(playEnv()) }
    if (play?.inHand === 'loose')
      return { act: 'throw', name: LOOSE_NAMES[play.looseHeld!], run: () => void play.interact(playEnv()) }
    const { t, s, th } = sense(),
      going = goal(),
      // The hero is on the way, and will do it on getting there.
      onTheWay = () => {}
    if (destPlay) {
      const { key, kind } = destPlay
      if (!key) return undefined
      return kind ? { act: 'take', name: LOOSE_NAMES[kind], going, toy: key, run: onTheWay } : { act: 'pick', going, toy: key, run: onTheWay }
    }
    // The question over the kin's head goes with E until the child takes a step, or has tapped something else. A child
    // who blows presses E more than once, and that is not an answer to it.
    const aloud = going || meant?.tapped || (play && play.sinceBlow(wall) < BREATHER) ? undefined : events.aloud?.()
    if (aloud?.mine()) return { act: 'follow', name: aloud.label, run: aloud.run }
    // A kin that wonders waits for the child to come to it (src/play/show.ts).
    const wondering = companionHere() && !!play?.wondering,
      asks = !going && !meant?.tapped && companionHere() && (listening() || wondering)
    if (play && !going) {
      // The nearest thing wins: a ripe clock or a loose thing is for the hand only when nothing else is nearer, or
      // was meant.
      const env = playEnv(),
        clock = play.reach(env),
        loose = play.looseReach(env)
      const choice = chooseInteraction({
        held: false,
        clock: clock?.dist,
        loose: loose?.dist,
        thing: th ? distance(th, hero) : undefined,
        target: t ? distanceTo(t) : undefined,
        companion: asks ? distance(hero, partner) : undefined,
        specimen: s ? { gap: gap(s), patch: !!clock?.patch && clock.patch === s.id } : undefined,
        meant: !!meant?.tapped,
      })
      const reachOut = () => {
        halt()
        play.interact(playEnv(), choice)
      }
      if (choice === 'pick') return { act: 'pick', toy: clock?.key, run: reachOut }
      if (choice === 'take') return { act: 'take', name: LOOSE_NAMES[loose!.kind], toy: loose!.key, run: reachOut }
    }
    // While the companion sits wondering by something, E asks it what, when the hero is beside it or nothing
    // else is in reach. Otherwise E does what it always does.
    if (asks && (distance(hero, partner) < 56 || (!t && !s && !th)))
      return {
        act: 'ask',
        name: shownName(active(g)),
        run: () => {
          if (!wondering) return ask()
          halt()
          play!.answer(playEnv())
        },
      }
    if (th) {
      const at = th
      return { act: th.kind === 'sign' ? 'look' : 'take', name: thingName(th), going, th, run: going ? onTheWay : () => use(at) }
    }
    if (t) return { act: 'visit', name: nameOf(t), going, t, run: going ? onTheWay : () => use(t) }
    const blew = !!play && !going && !meant?.tapped && blewLately()
    if (blew && (!s || s.kind === 'flower' || s.kind === 'moss')) {
      const next = play.another(playEnv(), ANOTHER)
      if (next) return { act: 'another', toy: next.key, run: () => fetch(next) }
    }
    if (!s) return undefined
    // As `reachFor` has it: just after a breath E touches it again, and only a tap on the thing itself opens the lens.
    const look = !play?.touches(s) || (touchedNow(s) && (going || !blewLately()))
    return { act: look ? 'examine' : 'touch', verb: touchVerb(s), name: specimenName(living, s), going, s, run: going ? onTheWay : () => use(s) }
  }
  /** Tells the button what E would do. While a new friend is welcomed it says nothing: the eyes belong to the friend. */
  function tellDoing() {
    const told = staying ? undefined : now
    if (!sameDoing(doing, told)) events.doing((doing = told))
  }
  const nameOf = (t: Target) => (t.id === 'airship' && !airshipOpen(g) ? 'Sleeping airship' : targetName(t))
  function interact() {
    if (shot) return
    const now = decide()
    if (now) now.run()
    else if (!events.moment?.active && !fighting() && !beckon())
      // And the hands are free: a breath of air that way, for as long as E is held.
      events.play?.breathe(playEnv())
  }
  let shipPush = { n: 0, at: -99 }
  let beckoned = -9,
    /** What the hero or the companion has just pointed out: it is lit for a moment. */
    pointedOut: { s?: Specimen; toy?: string; until: number } | undefined,
    /** The companion hops once, to say "over there". */
    pointHop = -9
  /**
   * E with nothing in reach still answers, and never in words: the nearest thing worth a visit is pointed out. With
   * nothing near, or on a second press, the hand goes to the kin: then it gives back true.
   */
  function beckon(): boolean {
    if (wall - beckoned < 0.8 || !events.play) return false
    const env = playEnv(),
      again = wall - beckoned < 4
    beckoned = wall
    // Asked again before the child has gone anywhere, the kin at hand is glad of a stroke instead.
    const kinBy = companionHere() && distance(hero, partner) < 70
    if (again && kinBy && events.play.pat(env)) return true
    const ripe = events.play.ripe(env, 150)
    let s: Specimen | undefined
    if (!ripe) {
      let score = 220
      for (const q of inReach) {
        const d = distance(q, hero)
        if (d < score && visible(q) && standable(q)) {
          s = q
          score = d
        }
      }
    }
    const at = ripe ?? s
    if (!at && kinBy && events.play.pat(env)) return true
    if (at && !walking) face(at.x - hero.x, at.y - hero.y)
    if (at && companionHere()) {
      lookUntil = wall + 1.6
      lookFlip = at.x > partner.x
      pointHop = wall
    }
    if (at) pointedOut = { s, toy: ripe?.key, until: wall + 1.4 }
    events.play.beckon(env, at)
    return false
  }
  /** Looks at a sign or picks up an instrument. */
  function examine(th: Thing) {
    if (th.kind === 'sign') {
      const c = g.curiosity
      if (c && c.signs[th.id] === undefined) {
        c.signs[th.id] = Math.floor(living.t)
        // Where the sign stood when it was seen (it follows the last thing studied), for the companion book.
        ;(c.signPlaces ??= {})[th.id] = placeAt(th)
      }
      events.sign?.(th.id)
    } else events.instrument?.(th.id)
    refreshThings()
  }

  // ---------- things that move ----------

  // Glints ride the surface downstream (south, away from the ridge), each at its own place across the
  // channel.
  // The river runs from the foot of the falls to the south edge, with glints at one density over that length.
  const top = RIVER_HEAD.y - 20,
    span = halfH + 20 - top
  const glints = Array.from({ length: Math.round((200 * span) / (halfH * 2 + 40)) }, () => ({
    y: rand(span) + top,
    side: rand(1.7) - 0.85,
    d: rand(7),
  }))
  // Puddles gather in the dips of the bare soil paths: found the first time it rains.
  let puddles: (Point & { rx: number; ry: number; d: number })[] | undefined
  function puddleSpots() {
    if (puddles) return puddles
    const r = rng(7027),
      found: (Point & { rx: number; ry: number; d: number })[] = []
    for (let i = 0; i < 2600 * 4 && found.length < 70 * 4; i++) {
      const x = r(halfW * 2 - 120) - halfW + 60,
        y = r(halfH * 2 - 110) - halfH + 55
      if (
        trailDistance(x, y, 14) < 13 &&
        !water(x, y) &&
        // Rain runs off between a bridge's planks.
        !bridges.some((b) => Math.abs(y - b) < 30 && Math.abs(x - river(b)) < 62) &&
        found.every((p) => distance(p, { x, y }) > 34)
      )
        found.push({ x, y, rx: 5 + r(7), ry: 2 + r(2), d: r(6) })
    }
    return (puddles = found)
  }
  const clouds = Array.from({ length: 9 }, (_, i) => ({
    x: rand(1300),
    y: rand(1000),
    art: cloudArt(511 + i * 77),
    size: 2.2 + rand(1.2),
  }))
  const drift = { x: 0, y: 0 }
  const glow = glowArt()
  const fliers: Flier[] = [
    ...['#f6864f', '#f9e594', '#fff4bb', '#fc87cc', '#fcd57b', '#ffa57c'].map((c) => ({ bee: false, c })),
    ...Array.from({ length: 6 }, () => ({ bee: true, c: '#ffcf3e' })),
  ].map((f) => ({ ...f, p: 0, wait: rand(4), k: rand(40), x: 0, y: 0, vx: 0, vy: 0 }))
  // Each insect rests on a flower patch that has visitors now, then flies to another one nearby.
  // Runs once a game minute, motion or no motion: insects leave patches with no visitors and settle on
  // patches that have some.
  function seat() {
    for (const f of fliers) {
      const open = f.bee ? blooms.bee : blooms.fly
      if (f.at && !open.includes(f.at)) f.at = f.to = undefined
      if (f.at && events.reduced()) f.to = undefined
      if (!f.at && open.length) {
        const local = open.filter((p) => distance(p, hero) < 420)
        f.at = local[Math.floor(rand(local.length))]
        f.to = undefined
        f.wait = 1 + rand(5)
      }
    }
  }
  function flutter(dt: number) {
    seat()
    for (const f of fliers) {
      const open = f.bee ? blooms.bee : blooms.fly
      if (!f.at) continue
      if (f.to) {
        // It steers for the flower at 46 units a second, slowing as it comes in, and the wind carries it a little
        // off its line (three tenths of the air's own speed). Close to the flower it holds against the wind.
        const tx = f.to.x - f.x,
          ty = f.to.y - f.y,
          d = Math.hypot(tx, ty)
        if (d < 1.5) {
          f.at = f.to
          f.to = undefined
          f.wait = 2 + rand(5)
          continue
        }
        const air = fields.wind(f.x, f.y, 1),
          pull = Math.min(46, d * 2) / d,
          drift = 0.3 * AIR * Math.min(1, d / 24)
        f.vx = relax(f.vx, tx * pull + air.x * drift, 0.25, dt)
        f.vy = relax(f.vy, ty * pull + air.y * drift, 0.25, dt)
        f.x += f.vx * dt
        f.y += f.vy * dt
        f.p = clamp(1 - d / Math.max(30, distance(f.at, f.to)), f.p, 1)
      } else if ((f.wait -= dt) <= 0) {
        const at = f.at,
          choices = open.filter((p) => p !== at && distance(p, at) < 300)
        f.to = choices[Math.floor(rand(choices.length))]
        f.p = 0
        f.wait = 2
        f.x = at.x
        f.y = at.y
        f.vx = f.vy = 0
      }
    }
  }

  // ---------- curiosity: tells, notices, signs, reveals, wonders and instruments ----------

  // Real seconds since the world started, unpaused, whatever the reduced-motion setting: tells and bubbles
  // follow it so they still come and go when the scenery is held still.
  let wall = 0,
    playSeconds = 0,
    tock = 1,
    wheel = 0,
    // How fast the wheel is turning, in radians a second. Below zero means not yet set going.
    wheelOmega = -1,
    moisture = soilMoisture(Math.floor(living.t), living.seed)
  const seenNow = () => new Set(living.seen)
  let seen = seenNow(),
    fresh = new Set<string>()
  // The thought bubble of the lead companion and how many it has had (each picks its own question). `at` is
  // where it sits to look, beside what it noticed.
  let notice: { s: Specimen; icon: NoticeIcon; age: number; n: number; at: Point } | undefined,
    noticeCount = 0,
    noticeWait = noticeGap(living.seed, 0)
  // The companion showing itself now, if any. Never two at once.
  let reveal: { id: Id; spot: Place; age: number } | undefined
  const revealed = new Set<Id>()
  // The evolution ceremony in the world, if one is playing (see ceremony.ts for its timeline and look).
  type Ceremony = {
    id: Id
    replay: boolean
    age: number
    spot: Point
    motes: Mote[]
    phase: Phase
    stopRise?: () => void
    /** The card has been closed: the light winds down over `leaving` 0 to 1. */
    ending: boolean
    leaving: number
  }
  let ceremony: Ceremony | undefined
  let things: Thing[] = [],
    signs: (Thing & { kind: 'sign' })[] = [],
    lensPlants: Specimen[] = [],
    shownWild = new Set<Target>()
  let summitSeen = false
  // Where each wild companion is heading as it wanders round its spot, and how long it waits first.
  const roam = new Map(wild.map((w) => [w, { home: { x: w.x, y: w.y }, to: { x: w.x, y: w.y }, wait: rand(4), vx: 0, vy: 0 }]))
  /** Wild companions amble a little round their spots on open ground, and stand still when the hero comes up. */
  function wander(dt: number) {
    for (const w of wild) {
      const r = roam.get(w)!
      if (leaving.has(w) || !shownWild.has(w) || distance(hero, w) < 52 || (fighting() && events.battle!.scene.foe === w.id) || events.moment?.hides(w.id)) {
        r.vx = r.vy = 0
        continue
      }
      const d = distance(w, r.to)
      // It gets going and slows down over a third of a second, ambling at 18 units a second at most.
      const pull = d > 0.5 ? Math.min(18, d * 1.2) / d : 0
      r.vx = relax(r.vx, (r.to.x - w.x) * pull, 0.3, dt)
      r.vy = relax(r.vy, (r.to.y - w.y) * pull, 0.3, dt)
      w.x += r.vx * dt
      w.y += r.vy * dt
      if (d > 0.5) continue
      if ((r.wait -= dt) <= 0) {
        r.wait = 2 + rand(5)
        for (let tries = 0; tries < 6; tries++) {
          const a = rand(Math.PI * 2),
            m = rand(WILD_WANDER),
            x = Math.round(r.home.x + Math.cos(a) * m),
            y = Math.round(r.home.y + Math.sin(a) * m * 0.7)
          if (paths.walkable(x, y) && !water(x, y)) {
            r.to = { x, y }
            break
          }
        }
      }
    }
  }
  type Wild = (typeof wild)[number]
  /**
   * Wild kin that have been met and are on their way out of sight, or are out of it, or are coming back
   * (src/play/leave.ts). `was` is where each stood a step ago, to draw it between two steps.
   */
  const leaving = new Map<Wild, { k: Leave; was: Point; hid: boolean }>()
  /** How long a wild kin stays out of sight, in seconds. */
  const AWAY = 40
  /** The way a wild kin takes out of sight: to the nearest spot right behind something big enough, never past the hero. */
  function wayOut(w: Point): Point[] | undefined {
    const near = distance(hero, w),
      spots: Point[] = []
    for (const p of placed) {
      if (p.cast === 'flat' || distance(p, w) > 260 || p.art.height * p.scale < 28) continue
      for (const up of [6, 12, 20, 30, 42]) {
        const q = { x: p.x, y: p.y - up }
        if (distance(q, w) > 40 && distance(q, hero) > near + 24) spots.push(q)
      }
    }
    spots.sort((a, b) => distance(a, w) - distance(b, w))
    // With nothing to get behind, it goes until it is out of the picture.
    const off = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2)
      .map((a) => ({ x: w.x + Math.cos(a) * (canvas.width * 0.6 + 80), y: w.y + Math.sin(a) * (canvas.height * 0.6 + 160) }))
      .filter((q) => distance(q, hero) > distance(q, w) && openHere(q.x, q.y))
    let tries = 0
    for (const q of [...spots, ...off]) {
      if (spots.includes(q) && coverHere(q.x, q.y) !== 5) continue
      if (++tries > 6) break
      const way = paths.smooth(w, paths.route(w, q), q),
        end = way[way.length - 1]
      let far = 0,
        at = w
      for (const p of way) (far += distance(at, p)), (at = p)
      if (end && distance(end, q) < 2 && far < distance(q, w) * 1.6 && way.every((p) => distance(p, hero) > near - 6)) return way
    }
    return undefined
  }
  /** One step for the wild kin that are leaving or coming back. */
  function tendLeaving(dt: number) {
    for (const [w, l] of leaving) {
      // Something else has it now, or its kind has gone in for the night: it is back where it belongs, unseen.
      if (!shownWild.has(w) || events.moment?.hides(w.id)) {
        Object.assign(w, { x: l.k.out[0].x, y: l.k.out[0].y })
        leaving.delete(w)
        continue
      }
      l.was = { x: l.k.x, y: l.k.y }
      // Somebody has seen it come out and is on the way to it: it stands and lets them come.
      if (l.k.back && !l.hid && dest === w) {
        l.k.hop = 0
        l.k.face = hero.x >= l.k.x ? 1 : -1
        continue
      }
      if (l.hid) {
        if ((gone.get(w) ?? 0) > playSeconds + 0.1) continue
        // It never comes out of thin air: only from behind something or from outside the picture, with nobody close by.
        if (distance(hero, w) < 70 || (visible(w) && coverHere(w.x, w.y) < 5)) {
          gone.set(w, playSeconds + 1)
          continue
        }
        l.hid = false
        l.k = comeBack(l.k)
      }
      const on = stepLeave(l.k, dt, hero, events.reduced())
      w.x = l.k.x
      w.y = l.k.y
      // Back again, or with nowhere to go: it goes on as it was.
      if (l.k.back || !l.k.out[1]) {
        if (!on) leaving.delete(w)
      } else if (!on || !visible(w)) {
        l.hid = true
        gone.set(w, playSeconds + AWAY)
      }
    }
  }
  // Open spots found for signs, by anchor, until the scenery or the gates change.
  let openFound = new Map<string, Point>(),
    openKey = ''
  /** Whether a point is open ground in plain view: walkable, reachable, dry, and no crown or roof in front. */
  function openHere(x: number, y: number) {
    if (!paths.walkable(x, y) || !reachable.open[paths.index(x, y)] || water(x, y)) return false
    for (const p of placed) {
      if (p.y <= y + 2 || p.y - y > 260 || Math.abs(p.x - x) > 120 || p.cast === 'flat') continue
      if (drawnAt(p.art, p.x, p.y, p.scale, { x, y: y - 6 })) return false
    }
    return true
  }
  /** Where the body of a small animal is looked at to see whether something is drawn over it. */
  const BODY_POINTS = [
    [0, -6],
    [0, -14],
    [-8, -9],
    [8, -9],
    [0, -23],
  ]
  /**
   * How much of a body standing at a spot is hidden: 0 to 5, counted up to `enough`. Infinity where nobody can stand.
   * With `low` flowers and grass count too, for one that lies down.
   */
  function coverHere(x: number, y: number, enough = 5, low = false) {
    if (!paths.walkable(x, y) || !reachable.open[paths.index(x, y)] || water(x, y)) return Infinity
    // The hull and the balloon of the moored airship hide whoever stands behind them too.
    let n = shipOver(x, y)
    for (const p of placed) {
      if (p.y <= y + 2 || p.y - y > 260 || Math.abs(p.x - x) > 120 || (p.cast === 'flat' && !low)) continue
      if (n >= enough) return n
      for (const [dx, dy] of BODY_POINTS) if (drawnAt(p.art, p.x, p.y, p.scale, { x: x + dx, y: y + dy })) n++
    }
    return Math.min(n, 5)
  }
  const shipOver = (x: number, y: number) =>
    y < mooring.y
      ? BODY_POINTS.filter(([dx, dy]) => drawnAt(skyship(0), mooring.x, mooring.y - 7, 1, { x: x + dx, y: y + dy })).length
      : 0
  /** Open ground where a small animal can be seen whole: nothing drawn in front hides its body or its ears. */
  const seenHere = (x: number, y: number, low = false) => coverHere(x, y, 1, low) === 0
  function openNear(a: Point) {
    const key = dressed + paths.isOpen('stepping-stones') + paths.isOpen('echo-cave')
    if (key !== openKey) {
      openKey = key
      openFound = new Map()
    }
    const k = a.x + ',' + a.y
    let p = openFound.get(k)
    if (!p) openFound.set(k, (p = openSpotNear(a, openHere)))
    return p
  }
  // Sound may only start after the player has touched or pressed something (the browser's rule).
  const heard = () => audioUnlocked()

  /** Wild ones are only there to be met when they show themselves. Everything else is always there. */
  // A wild one that has bowed and hopped away after a battle stays out of sight a while.
  const gone = new Map<Target, number>()
  /** It has looked at the hero and is off now. */
  const slipping = (t: Target) => {
    const k = leaving.get(t as Wild)?.k
    return !!k && !k.back && !looking(k)
  }
  const present = (t: Target) =>
    (!((t.id as string) in species) || shownWild.has(t)) &&
    !((gone.get(t) ?? 0) > playSeconds) &&
    // One that is on its way is only to be watched, or followed.
    !slipping(t) &&
    // In the alpha the mooring is only scenery until the airship is offered (flags.airshipOpen).
    (t.id !== 'airship' || airshipOpen(g))
  // In a kin moment the lead kin is out there with the others, drawn by the moment, so it does not follow the hero too.
  const companionHere = () => g.team.some((m) => m.id === g.lead) && !events.moment?.hides(g.lead)
  const listening = () => !!notice && notice.age < NOTICE_LISTEN
  const isThing = (t: Target | Specimen | Thing): t is Thing => 'kind' in t && (t.kind === 'sign' || t.kind === 'instrument') && !('taxon' in t)
  function motion(): Motion {
    return { clock: wall, wheel, stonesDry: paths.isOpen('stepping-stones') }
  }
  function heroPlace(): Place {
    return { x: hero.x, y: hero.y, altitude: Math.max(0, altitudeAt('valley', hero.x, hero.y)) }
  }
  function thingAt(p: Point) {
    // Signs are drawn twice as big as instruments, so their tap box is bigger too.
    return things.find((th) => {
      const k = th.kind === 'sign' ? 2 : 1
      return Math.abs(p.x - th.x) <= 11 * k && p.y > th.y - 18 * k && p.y < th.y + 5
    })
  }
  function closestThing() {
    let best: Thing | undefined,
      score = PICK_RANGE
    for (const th of things) {
      const d = distance(th, hero)
      if (d < score) {
        best = th
        score = d
      }
    }
    return best
  }
  /** Signs of stirring species and instruments still lying where they were left. */
  function refreshThings() {
    const c = g.curiosity
    signs = []
    const called = ALPHA ? kinCall(g)?.id : undefined
    if (c)
      for (const id of Object.keys(species) as Id[]) {
        // A sign shows while its kin stirs, while it waits for the weather to come out, and as soon as the trail leads there.
        const stage = stageOf(g, id)
        if (stage === 'emerged' || (stage === 'hidden' && (!ALPHA || !g.team.length || id === 'pip' || id !== called))) continue
        if (stage === 'ready' && !ALPHA) continue
        // Horolune's sign is a star out of place, so it only shows in a dark sky.
        if (id === 'luna' && sky.sun.elevation > -6) continue
        // Cindrift's is hot air over a rock the Sun is warming.
        if (id === 'ember' && !sky.sunny) continue
        // Beside the plant or rock it points to, on open ground in plain view. Rillip's ripple is in the water.
        const a = signAnchor(g, id),
          at = id === 'dew' ? { x: a.x, y: a.y } : openNear(a)
        signs.push({ kind: 'sign', id, ...at })
      }
    const lying: Thing[] = []
    for (const [id, at] of Object.entries(INSTRUMENT_SPOTS) as [InstrumentId, { x: number; y: number }][]) {
      if (living.kit.includes(id) || (id === 'almanac' && !almanacReady(living))) continue
      lying.push({ kind: 'instrument', id, x: at.x, y: at.y })
    }
    things = [...signs, ...lying]
  }
  /** Marks the map as the hero walks, names places on first entry, and opens the whole map at the summit. */
  function explore() {
    const c = g.curiosity
    if (!c) return
    markExplored(c, hero.x, hero.y)
    const id = placeAt(hero),
      top = id === 'ridge-summit',
      atTop = top && distance(hero, LANDMARKS.summit) < 70
    // The summit counts once the hero stands on the top itself: then the whole map opens and the view sweeps.
    if (!c.places.includes(id) && (!top || atTop)) {
      c.places.push(id)
      events.place?.(id)
      if (top) {
        summitSeen = true
        revealAll(c)
        vista()
      }
    }
    if (!summitSeen && atTop) {
      summitSeen = true
      revealAll(c)
    }
  }

  // Wonders: what is happening now (strength), where each is drawn, and which have been reported.
  let happening = new Map<WonderId, number>()
  const anchored = (Object.keys(WONDER_ANCHORS) as WonderId[]).map((id) => ({ id, at: anchorPlace(id)! }))
  const watch = new WonderWatch()
  let inView = new Set<WonderId>()
  // Bluebell patches on the Old Wood floor and glow-worm patches along the heath's edge, clear of water and paths.
  const patchesIn = (id: WonderId, count: number, w: number, h: number) => {
    const a = WONDER_ANCHORS[id]!,
      r = rng(id.length * 977 + 5),
      out: { x: number; y: number; w: number; h: number; seed: number }[] = []
    for (let i = 0; i < count * 8 && out.length < count; i++) {
      const x = a.x + (r(2) - 1) * (a.w / 2),
        y = a.y + (r(2) - 1) * (a.h / 2)
      if (placeAt({ x, y }) !== (id === 'bluebells' ? 'old-wood' : 'heath')) continue
      if (water(x, y) || trailDistance(x, y, 30) < 26) continue
      out.push({ x: Math.round(x - w / 2), y: Math.round(y - h / 2), w, h, seed: i + 1 })
    }
    return out
  }
  const bluebellPatches = patchesIn('bluebells', 26, 64, 34),
    glowPatches = patchesIn('glow-worms', 10, 70, 40)
  const frostTiles = new Map<number, HTMLCanvasElement>()
  function frostTile(strength: number) {
    // Never so thin that there is nothing to see.
    const k = Math.max(1, Math.round(strength * 4))
    let t = frostTiles.get(k)
    if (!t) {
      const c = sheet(48, 30)
      drawHoarFrost(c, { x: 0, y: 0, w: 48, h: 30, seed: 41 + k, strength: k / 4 }, 0)
      frostTiles.set(k, (t = c.canvas))
    }
    return t
  }

  /** From the summit the view sweeps slowly down over the ridge and the stone ring to the falls, then back. */
  function vista() {
    const ring = { x: -150, y: -540 },
      falls = { x: 110, y: -730 }
    film([
      { at: 'hero', t: 0 },
      { at: ring, t: 3.4 },
      { at: ring, t: 4.4 },
      { at: falls, t: 6.8 },
      { at: falls, t: 7.8 },
      { at: 'hero', t: 9.8 },
    ])
  }

  /** Once a game minute: what is newly possible on examined specimens nearby, and the wonders. */
  function curious(m: number) {
    moisture = soilMoisture(m, living.seed)
    fresh = new Set()
    const range = tellRange(g)
    for (const s of inReach) {
      if (Math.abs(s.x - hero.x) > range + 60 || Math.abs(s.y - hero.y) > range + 60) continue
      if (seen.has(s.id) && freshInvestigations(s, living).length) fresh.add(s.id)
    }
    happening = new Map()
    for (const w of wondersAt(m, living.seed, heroPlace())) happening.set(w.id, w.strength)
    for (const { id, at } of anchored) {
      const v = WONDERS[id].strength(m, living.seed, at)
      if (v > 0) happening.set(id, Math.max(v, happening.get(id) ?? 0))
    }
    refreshThings()
  }

  /** Once a real second while the world runs. */
  function everySecond() {
    seen = seenNow()
    refreshThings()
    shownWild = new Set(wild.filter((w) => canEncounter(g, w.id) && wildShown(g, w.id, sky)))
    lensPlants = lensHelps(g, playSeconds) ? nearestPlants(inReach, living.seen, hero) : []
    // A companion ready to show itself does so near its spot, when the world allows.
    if (!reveal && !shot) {
      const due = revealDue(g, living.t, hero, { walkable: openHere })
      if (due && !revealed.has(due.id)) {
        // The moment: the keys wait, the view glides over to the spot, the creature comes out, and only
        // then does its card open. The view glides back once the card is closed.
        reveal = { ...due, age: -PAN }
        notice = undefined
        const at = { x: due.spot.x, y: due.spot.y }
        film(
          [
            { at: 'hero', t: 0 },
            { at, t: PAN },
            { at, t: PAN + REVEAL_SECONDS + 0.5 },
          ],
          finishReveal,
        )
        if (heard()) playMotif(LORE[due.id].sound)
        events.revealing?.(due.id, revealLine(g, due.id, due.spot))
      }
    }
    // The lead companion notices something now and then.
    // Not in the middle of a small experiment of its own, nor just ahead of one (src/play/show.ts).
    // One thing at a time: nothing is noticed while its question is open, while it is at something, or too soon after
    // something else asked to be looked at (src/play/calm.ts).
    if (
      companionHere() && !reveal && !notice && !events.aloud?.() && !events.play?.engaged() &&
      (noticeWait -= 1) <= 0 && (events.play?.mayNotice() ?? true)
    ) {
      const candidates = inReach
        .filter((s) => distance(s, partner) <= NOTICE_RANGE && !seen.has(s.id) && standable(s))
        .filter((s) => s.taxon !== 'cottage' && s.taxon !== 'signpost' && questionFor(s.taxon, [], 0, 0, undefined, letRest))
        .map((s) => ({ specimen: s, distance: distance(s, partner) }))
      const s = chooseNotice(candidates, living, g.curiosity?.wonderings ?? [])
      if (s) {
        notice = {
          s,
          icon: noticeIconFor(s.kind, { night: !sky.daylight, electric: sky.weather.thunder }),
          age: 0,
          n: noticeCount++,
          // It trots over and sits beside it, turned to face it.
          at: sitSpot(s, partner, openHere),
        }
        noticeWait = noticeGap(living.seed, noticeCount)
      } else noticeWait = 5
    }
    // Wonders that came into view since the last second.
    for (const w of watch.update(happening, inView)) {
      // The companion turns to look at it too, the way the hero is facing, for a few seconds.
      if (companionHere() && (facing === 'left' || facing === 'right')) {
        lookFlip = facing === 'right'
        lookUntil = wall + 4
      }
      events.wonder?.(w.id, w.strength, { x: hero.x, y: hero.y })
    }
    events.sounds?.({ sky, place: placeAt(hero), water: waterDistance(hero.x, hero.y), noticing: !!notice })
    if (heard()) {
      const snow = snowNow(),
        id = placeAt(hero)
      const levels = ambientLevels({
        chorus: happening.get('dawn-chorus') ?? 0,
        rain: sky.weather.rain,
        snow,
        water: waterDistance(hero.x, hero.y),
        flow,
        wind: sky.weather.windSpeed,
        falls: id === 'waterfall',
        cave: id === 'echo-cave',
      })
      // The world goes quiet while a companion changes.
      const duck = ceremony && !ceremony.ending ? 0.2 : 1
      setAmbient({
        dawnChorus: levels.dawnChorus * duck,
        rain: levels.rain * duck,
        river: levels.river * duck,
        wind: levels.wind * duck,
      })
    }
  }
  /** Questions looked at from enough sides: no kin brings them up again. */
  const letRest = (k: Parameters<typeof atRest>[1]) => atRest(living, k)
  /** The companion wonders aloud about what it noticed. The question goes to the field book; no answer. */
  function ask() {
    const n = notice
    notice = undefined
    if (!n) return
    // The child has turned to the kin, away from what they tapped before.
    meant = undefined
    const key = questionFor(n.s.taxon, g.curiosity?.wonderings ?? [], living.seed, n.n, (k) => canTryHere(g, k, n.s), letRest)
    if (key) events.wondering?.(key, { companion: g.lead, specimen: n.s.id })
  }
  /** How long the view takes to glide to a reveal before the creature starts to come out. */
  const PAN = 0.7
  /** The reveal has played: the companion stands where it came out and its card opens. */
  function finishReveal() {
    if (!reveal) return
    const { id, spot } = reveal
    reveal = undefined
    revealed.add(id)
    // The new companion starts where it appeared and comes over to the hero: as the one that leads, if it is the
    // first, or else to the end of the line of friends.
    if (ALPHA && g.team.length) tail.start(id, spot)
    else Object.assign(partner, { x: spot.x, y: spot.y })
    // In the alpha it is welcomed right there (main.ts, `welcome`): the view stays while its name is up.
    const hold = ALPHA ? 2.7 : 0
    if (ALPHA) staying = { x: partner.x, y: partner.y }
    events.revealed?.(id, revealLine(g, id, spot as Spot))
    film([
      { at: { x: spot.x, y: spot.y }, t: 0 },
      { at: { x: spot.x, y: spot.y }, t: hold },
      { at: 'hero', t: hold + 0.9 },
    ], () => (staying = undefined))
  }

  // ---------- the evolution ceremony ----------

  const PHASES: Phase[] = ['focus', 'gather', 'change', 'burst', 'reveal', 'card']
  /** The nearest few specimens of a kind round a point, for the light to stream in from. */
  const nearest = (kind: Specimen['kind'], at: Point, within: number, n: number) =>
    specimensOf('valley')
      .filter((s) => s.kind === kind && Math.abs(s.x - at.x) < within && Math.abs(s.y - at.y) < within)
      .map((s) => ({ x: s.x, y: s.y, d: distance(s, at) }))
      .filter((s) => s.d < within)
      .sort((a, b) => a.d - b.d)
      .slice(0, n)
  /**
   * Starts the ceremony for a companion that is ready (or, with `replay`, one already seen). False when the
   * moment is not free: a battle, another camera move, or a ceremony already playing.
   */
  function startCeremony(id: Id, replay = false): boolean {
    if (ceremony || shot || fighting() || reveal || !g.team.some((m) => m.id === id)) return false
    stop()
    notice = undefined
    // A friend stands where it is; in the older game another companion comes out beside the lead for the moment.
    const behind = tailHere() ? tail.line.find((f) => f.id === id) : undefined
    const spot =
      id === g.lead ? { x: partner.x, y: partner.y } : behind ? { x: behind.x, y: behind.y } : { x: Math.round(partner.x + 36), y: Math.round(partner.y + 4) }
    const s = surroundingsAt(spot, living.t, living.seed),
      pick = rng(Math.floor(living.seed) + id.length * 131)
    const sources = gatherPoints(id, spot, s, { trees: nearest('tree', spot, 170, 6), rocks: nearest('rock', spot, 150, 6) }, pick)
    const quiet = events.reduced()
    ceremony = {
      id,
      replay,
      age: 0,
      spot,
      motes: quiet
        ? []
        : makeMotes(
            sources,
            spot,
            Math.round((canvas.width < 520 ? 52 : 84) * (id === 'volt' && ownStatic(s) && dryAir(s) ? 1.3 : 1)),
            Math.floor(living.seed) + id.length,
            id === 'volt' && ownStatic(s),
          ),
      phase: 'focus',
      ending: false,
      leaving: 0,
    }
    const pan = quiet ? 0.5 : 0.9
    film([
      { at: 'hero', t: 0 },
      { at: spot, t: pan },
      { at: spot, t: 9999 },
    ])
    tock = 0
    events.evolvePhase?.(id, 'focus', replay)
    return true
  }
  /** The card is closed: the light winds down and the view goes back to the hero. */
  function endCeremony() {
    const c = ceremony
    if (!c || c.ending) return
    c.ending = true
    c.stopRise?.()
    film([
      { at: c.spot, t: 0 },
      { at: 'hero', t: 0.9 },
    ])
    tock = 0
  }
  function hurryCeremony() {
    const c = ceremony
    if (!c || c.ending) return
    const was = c.age
    c.age = hurried(c.age, events.reduced())
    if (c.age !== was) c.stopRise?.()
  }
  function runCeremony(real: number) {
    const c = ceremony
    if (!c) return
    const quiet = events.reduced()
    if (c.ending) {
      if ((c.leaving += real / 0.8) >= 1) {
        ceremony = undefined
        canvas.style.transform = ''
        tock = 0
      }
      return
    }
    c.age += real
    const now = phaseAt(c.age, quiet)
    // Phases that were skipped by a hurry still do their one-off things, in order.
    for (let i = PHASES.indexOf(c.phase) + 1; i <= PHASES.indexOf(now); i++) {
      const ph = PHASES[i],
        p = plan(quiet)
      c.phase = ph
      if (ph === 'gather' && !quiet && c.age < p.change) c.stopRise = evolveRise(p.burst - p.gather - (c.age - p.gather))
      if (ph === (quiet ? 'reveal' : 'burst')) {
        c.stopRise?.()
        evolveChord()
        const sound = LORE[c.id].sound
        window.setTimeout(() => playMotif(sound), 380)
      }
      events.evolvePhase?.(c.id, ph, c.replay)
      if (ph === 'card') events.evolveCard?.(c.id, c.replay)
    }
    const k = shake(c.age, quiet)
    canvas.style.transform = k.x || k.y ? `translate(${k.x}px, ${k.y}px)` : ''
  }

  function update(dt: number) {
    camDt = dt
    const on = fighting()
    if (on !== wasFighting) {
      wasFighting = on
      stop()
      notice = undefined
      // The hero steps back to stand just behind the team.
      const spot = events.battle?.scene.heroSpot
      if (on && spot) {
        // Somewhere dry and open, as near as can be to just behind the team.
        for (const k of [1, 0.75, 0.5, 0.25, 0]) {
          const c = events.battle!.scene.centre,
            q = { x: c.x + (spot.x - c.x) * k, y: c.y + (spot.y - c.y) * k }
          if (paths.walkable(q.x, q.y) && !water(q.x, q.y)) {
            if (distance(hero, q) > 3) route = paths.route(hero, q)
            break
          }
        }
      }
      resize()
    } else if (on && Math.abs(events.battle!.inset() - fitInset) > 40) resize()
    if (on) notice = undefined
    const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    const dx = held('d', 'arrowright') - held('a', 'arrowleft'),
      dy = held('s', 'arrowdown') - held('w', 'arrowup')
    // A body moved by assignment (a test, a film shot, a battle) starts again from rest, and the view jumps with it.
    const jumped = distance(hero, lastHero) > 40
    if (jumped) heroVel.vx = heroVel.vy = 0
    if (distance(partner, lastPartner) > 40) partnerVel.vx = partnerVel.vy = 0
    Object.assign(heroWas, { x: hero.x, y: hero.y })
    Object.assign(partnerWas, { x: partner.x, y: partner.y })
    if (companionHere()) {
      const at = kinMiddle()
      ran.note(at, inPicture(at), wall)
    }
    const keyed = dx !== 0 || dy !== 0
    const land = fields.ground(hero.x, hero.y),
      grip = land.grip
    // What the legs are asked for, as a share of full speed: the held keys, or the way along the route.
    let want = { x: 0, y: 0 },
      pace = 1,
      led = false
    // Uphill and into the wind are slower going; a gentle downhill and a tail wind help a little.
    const paceToward = (ux: number, uy: number) => {
      let k = 1
      if (feelSlope) k *= slopePace(land.slope.x * ux + land.slope.y * uy)
      if (feelWind) {
        const air = fields.wind(hero.x, hero.y, 1.3)
        k *= windPace(-(air.x * ux + air.y * uy))
      }
      // The legs take a moment to find a new pace, so a bump in the ground does not make the walk stutter.
      // From a stand the pace is the ground's own at once.
      // Flood water slows them more than any hill does (a moment says how much).
      k = Math.max(0.75, k) * (events.moment?.wade() ?? 1)
      const at = Math.hypot(heroVel.vx, heroVel.vy) < 4 || Math.abs(k - heroPace) < 0.002
      return at ? k : relax(heroPace, k, 0.25, dt)
    }
    if (route.length) {
      // Walking to a spot: the pace is read along the way to the next point still ahead, and the legs ask for no
      // more speed than they can hold round the bends and shed before the spot (routeWant in src/physics/walker).
      const next = route.find((q, i) => i === route.length - 1 || distance(q, hero) > 3) ?? route[0],
        far = distance(next, hero)
      if (far > 0.01) pace = paceToward((next.x - hero.x) / far, (next.y - hero.y) / far)
      want = routeWant(hero, heroVel, route, HERO, pace, grip)
    } else if (keyed) {
      const far = Math.hypot(dx, dy)
      want = { x: dx / far, y: dy / far }
      pace = paceToward(want.x, want.y)
    } else if (leadTo() && !on) {
      // Following the finger: as fast as the legs go, and easing down to stand under it.
      const to = leadTo()!,
        far = distance(to, hero)
      if (far > 5) {
        const u = { x: (to.x - hero.x) / far, y: (to.y - hero.y) / far }
        pace = paceToward(u.x, u.y)
        const share = Math.min(1, arriveSpeed(far - 4, HERO, grip) / Math.max(1, HERO.top * pace))
        want = { x: u.x * share, y: u.y * share }
        led = true
      }
    }
    const asked = Math.hypot(want.x, want.y) > 0.0001
    // The hero faces the way it means to go, not the way it is sliding.
    if (asked) face(want.x, want.y)
    // Walking straight at a trunk or a boulder goes round it.
    if (asked && !route.length) {
      const side = wayRound(hero, want, (x, y) => paths.walkable(x, y), (x, y) => water(x, y))
      if (side) want = { x: side.x * 0.6, y: side.y * 0.6 }
    }
    heroPace = pace
    stepWalker(heroVel, want, HERO, pace, grip, dt)
    let pacing = Math.hypot(heroVel.vx, heroVel.vy)
    // With nothing asked of the legs, the last crawl is rounded off to standing still.
    if (!keyed && !route.length && !led && pacing < 0.5) heroVel.vx = heroVel.vy = pacing = 0
    if (pacing > 0) {
      slideMove(hero, heroVel, dt, (x, y) => paths.walkable(x, y))
      pacing = Math.hypot(heroVel.vx, heroVel.vy)
    }
    // Flames send the hero back a step (see shove in field/view).
    const shove = events.moment?.shove()
    if (shove) {
      stop()
      heroVel.vx = heroVel.vy = 0
      const far = distance(shove, hero),
        by = far > 0.5 ? Math.min(1, (190 * dt) / far) : 1
      hero.x += (shove.x - hero.x) * by
      hero.y += (shove.y - hero.y) * by
    }
    // A hero that has stood against something for half a second on its way finds the way again from where it
    // stands. If that does not free it in another half second, it gives the walk up.
    if (!route.length || pacing >= 2) balked = 0
    else if (++balked === 30) route = paths.route(hero, route[route.length - 1])
    else if (balked >= 60) {
      route = []
      balked = 0
    }
    // Pushing at a wall or a bank is standing still: the legs rest, and a shy kin that waits for stillness sees it.
    walking = pacing > 6
    if (walking) {
      hasMoved = true
      // The hero's feet keep the music's time: two footfalls to each eighth of the bar, and the one that falls on
      // the eighth is the one the music plays (src/stir, src/music/feet.ts).
      const beat = stir.beat()
      step = beat.bar >= 0 ? (beat.bar + beat.phase) * 32 : step + dt * 9
    } else if (hasMoved && pacing < 4) {
      // The hero has come to a stand after moving.
      hasMoved = false
      events.moved()
    }
    if (on && !walking) {
      const foe = events.battle!.scene.units.get('foe')
      if (foe) {
        const fx = foe.x - hero.x,
          fy = foe.y - hero.y
        facing = Math.abs(fx) > Math.abs(fy) * 1.4 ? (fx > 0 ? 'right' : 'left') : fy > 0 ? 'down' : 'up'
      }
    }
    // The companion gives up on what it noticed once the child has looked at it, or has walked well away.
    if (notice && (seen.has(notice.s.id) || living.seen.includes(notice.s.id) || distance(hero, notice.at) > NOTICE_LEASH))
      notice = undefined
    // While the lead kin is off at play (chasing seeds), play says where it is.
    const romp = staying ? { ...staying, vx: 0, vy: 0 } : companionHere() && !on ? events.play?.partner() : undefined
    if (ceremony?.id === g.lead) {
      // The one that grows stays where the valley sees it grow, and is still there when the light is gone.
      Object.assign(partner, ceremony.spot)
      partnerVel.vx = partnerVel.vy = 0
    } else if (romp) {
      partner.x = romp.x
      partner.y = romp.y
      // It goes on at the speed it had when play lets go of it.
      partnerVel.vx = romp.vx
      partnerVel.vy = romp.vy
    } else if (notice && companionHere()) {
      // It trots over to what it noticed and sits there.
      const d = distance(partner, notice.at),
        stride = TROT_SPEED * dt
      if (d > stride) {
        partner.x += ((notice.at.x - partner.x) / d) * stride
        partner.y += ((notice.at.y - partner.y) / d) * stride
      } else Object.assign(partner, notice.at)
      partnerVel.vx = partnerVel.vy = 0
    } else {
      // It keeps 32 units behind the hero, walking or standing, and comes back at a trot after sitting somewhere. It
      // walks on its own legs, at the hero's pace and a little more while there is a gap to close.
      const over = distance(hero, partner) - 32,
        hold = fields.ground(partner.x, partner.y).grip,
        go = followWant(partner, hero, heroVel, 32, KIN_FOLLOW, hold)
      stepWalker(partnerVel, go, KIN_FOLLOW, 1, hold, dt)
      if (over <= 0 && Math.hypot(partnerVel.vx, partnerVel.vy) < 0.5) partnerVel.vx = partnerVel.vy = 0
      partner.x += partnerVel.vx * dt
      partner.y += partnerVel.vy * dt
    }
    tailWas = tail.line
    if (tailHere() && !shot) tail.step(dt, hero, g.team.filter((m) => m.id !== g.lead).map((m) => m.id), openHere)
    if (dest && (distanceTo(dest) < 29 || !route.length)) {
      const t = dest
      halt()
      if (distanceTo(t) < 36) {
        events.moved()
        use(t, true)
      } else events.message('Try approaching from the path.')
    }
    if (destThing && (distance(destThing, hero) < PICK_RANGE - 8 || !route.length)) {
      const th = destThing
      halt()
      events.moved()
      if (distance(th, hero) < PICK_RANGE) use(th, true)
      else events.message('You cannot get close enough to that from here.')
    }
    if (destSpec && (gap(destSpec) < (destSpec.block ? 5 : 13) || !route.length)) {
      const s = destSpec
      halt()
      events.moved()
      if (gap(s) < reach(s)) use(s, true)
      else events.message('You cannot get close enough to that from here.')
    }
    if (destPlay && (distance(destPlay.walk, hero) < destPlay.reach || !route.length)) {
      const d = destPlay
      halt()
      events.moved()
      if (distance(d.walk, hero) < d.reach + 16) d.then()
    }
    const place = region(hero)
    if (previous !== place) {
      events.changeLocation(place)
      previous = place
    }
    explore()
    now = decide()
    near = now?.t
    nearSpec = now?.s
    nearThing = now?.th
    if (attended && attended.id !== nearSpec?.id && wall - attended.at > 1.5) attended = undefined
    tellDoing()
    if (walking) {
      hover = hoverSpec = hoverThing = mouse = undefined
      canvas.style.cursor = 'crosshair'
    }
    // The view rides a spring toward the hero. It jumps instead when a body was moved by hand, while the world
    // films a shot of its own, around a battle (which has its own easing), and whenever motion is reduced.
    const aim = camera()
    viewWas = view
    if (jumped || shot || on || steerFrom || events.reduced()) {
      camSnap(camSpring, aim)
      view = steer(aim)
      if (jumped) viewWas = view
    } else view = ride(aim, dt)
    lastHero.x = hero.x
    lastHero.y = hero.y
    lastPartner.x = partner.x
    lastPartner.y = partner.y
  }
  /** One step of the view on its spring. It may not leave the map, and close to its place it settles there. */
  function ride(aim: Point, dt: number): Point {
    const at = camStep(camSpring, aim, dt),
      slow = Math.hypot(camSpring.x.v, camSpring.y.v) < 3
    if (!slow || distance(at, aim) > 0.3) return onMap(at)
    camSnap(camSpring, aim)
    return aim
  }
  /** The names on the screen now. */
  let labels: string[] = []
  /** The names were too faint to see when last drawn. */
  let faint = false
  /** How brightly each specimen the hand means is lit, 0 to 1. It eases in and out. */
  const lamps = new Map<string, number>()
  let lampAt = 0,
    /** While the hand means one thing, the outlines that say "look here" elsewhere are put out: 0 lit, 1 out. */
    hush = 0
  /** A kin that has slipped out of sight is no longer under a mouse or a finger left where it was: a name would tell on it. */
  function dropGone() {
    if (hover && !present(hover)) {
      hover = undefined
      canvas.style.cursor = 'crosshair'
    }
    if (finger?.on.t && !present(finger.on.t)) finger.on = {}
  }
  /** The press that may still turn out to be a tap. */
  const pressing = () => (finger && !finger.leading && !hands.active() ? finger : undefined)
  /** What to light: under a finger or the mouse, or else what the hand would act on or has just pointed out. */
  function aimedAt(): { t?: Target; s?: Specimen; th?: Thing; toy?: string; any: boolean } {
    const none = { any: false }
    dropGone()
    if (fighting() || events.moment?.active || ceremony || events.paused()) return none
    const press = pressing()
    if (press) {
      // A press on a kin is for the kin: nothing else lights up then, not even what E would do.
      if (whose(toWorld(press), press.on).who) return none
      if (press.on.t || press.on.s || press.on.th) return { ...press.on, any: true }
    }
    const at = pointed()
    if ((at.t || at.s || at.th) && wall >= hoverQuiet) return { ...at, any: true }
    if (now) return { t: now.t, s: now.s, th: now.th, toy: now.toy, any: now.act !== 'blow' && now.act !== 'throw' && now.act !== 'ask' && now.act !== 'follow' }
    if (pointedOut && wall < pointedOut.until) return { s: pointedOut.s, toy: pointedOut.toy, any: true }
    return none
  }
  function lightUp(aim: ReturnType<typeof aimedAt>) {
    // The cottage and the signpost are pictures of specimens too.
    const id = aim.s?.id ?? (aim.t && (aim.t.id === 'home' || aim.t.id === 'sign') ? landmarkSpec(aim.t.id)?.id : undefined),
      k = events.reduced() ? 1 : clamp((wall - lampAt) / 0.15, 0, 1)
    lampAt = wall
    hush = clamp(hush + (aim.any ? k : -k * 0.4), 0, 1)
    if (id && !lamps.has(id)) lamps.set(id, 0)
    for (const [q, v] of lamps) {
      const to = q === id ? Math.min(1, v + k) : v - k
      if (to <= 0 && q !== id) lamps.delete(q)
      else lamps.set(q, to)
    }
    events.play?.light(aim.toy)
  }
  const landmarkSpec = (id: 'home' | 'sign') =>
    specimensOf('valley').find((s) => s.taxon === (id === 'home' ? 'cottage' : 'signpost'))
  const visible = (p: Point) =>
    p.x > cam.x - 75 &&
    p.x < cam.x + canvas.width + 75 &&
    p.y > cam.y - 7 &&
    p.y < cam.y + canvas.height + 160
  // ---------- wonders, drawn where they happen ----------

  const seen2 = (x: number, y: number, w: number, h: number) =>
    x + w > cam.x && x < cam.x + canvas.width && y + h > cam.y - 20 && y < cam.y + canvas.height + 20
  /** Wonders on the ground, under the shadows: frost, dew on webs, the fairy ring, frogspawn, bluebells. */
  function groundWonders(W: number, H: number) {
    // Frost lies on the grass in view, not on water or the paths. Lying snow is on the paths as well. It is the
    // same white the ground's grip is worked out from, so where it looks slippery it is.
    const hoar = Math.max(white.hoar, white.snow),
      everywhere = white.snow > 0
    if (hoar > 0) {
      const tile = frostTile(hoar),
        thin = everywhere ? frostTile(white.snow) : undefined
      for (let y = Math.floor(cam.y / 30) * 30; y < cam.y + H; y += 30)
        for (let x = Math.floor(cam.x / 48) * 48; x < cam.x + W; x += 48) {
          if (water(x + 24, y + 15)) continue
          const at = trailDistance(x + 24, y + 15, 22) > 20 ? tile : thin
          if (at) ctx.drawImage(at, x, y)
        }
    }
    if (happening.get('hoar-frost')) inView.add('hoar-frost')
    const ring = happening.get('fairy-ring'),
      ra = WONDER_ANCHORS['fairy-ring']!
    if (ring && seen2(ra.x - 40, ra.y - 20, 80, 40)) {
      drawFairyRing(ctx, { x: ra.x, y: ra.y, r: 26, seed: 7, strength: ring }, wall)
      inView.add('fairy-ring')
    }
    const frogs = happening.get('frogspawn'),
      fa = WONDER_ANCHORS.frogspawn!,
      stage = frogStage(living.t)
    if (frogs && stage && seen2(fa.x - fa.w / 2, fa.y - fa.h / 2, fa.w, fa.h)) {
      drawFrogLife(ctx, { x: fa.x - fa.w / 2, y: fa.y - fa.h / 2, w: fa.w, h: fa.h, seed: 3, strength: frogs, stage, growth: frogs }, wall)
      inView.add('frogspawn')
    }
    const bells = happening.get('bluebells')
    if (bells) {
      let any = false
      for (const b of bluebellPatches)
        if (seen2(b.x, b.y, b.w, b.h)) {
          drawBluebells(ctx, { ...b, strength: bells }, wall)
          any = true
        }
      if (any) inView.add('bluebells')
    }
  }
  /** Wonders in the air over the ground: river mist, mayflies, swallows and the dawn chorus. */
  function airWonders(W: number, H: number) {
    // Dew webs hang on shrubs and fences, so they go over the sprites.
    const dew = happening.get('dew-webs')
    if (dew) {
      // Webs hang on the shrubs and fences near the hero.
      let n = 0
      for (const p of placed) {
        if (n >= 8) break
        const k = p.specimen.kind
        if ((k !== 'shrub' && p.specimen.taxon !== 'fence') || !visible(p) || distance(p, hero) > 260) continue
        const h = p.art.height * p.scale
        drawDewWeb(ctx, { x: p.x + 3, y: p.y - h * 0.45, seed: p.specimen.seed, strength: dew, sunny: sky.sunny }, wall)
        n++
      }
      if (n) inView.add('dew-webs')
    }
    const mist = happening.get('river-mist')
    if (mist) {
      let any = false
      for (let y = Math.floor(cam.y / 44) * 44; y < cam.y + H + 20; y += 44) {
        if (y < RIVER_HEAD.y) continue
        const half = riverWidth(y) + 14,
          x = river(y) - half
        if (!seen2(x, y - 14, half * 2, 30)) continue
        drawMist(ctx, { x, y: y - 14, w: half * 2, h: 30, seed: y, strength: mist }, wall)
        any = true
      }
      const pd = LANDMARKS.pond
      if (seen2(pd.x - pd.rx, pd.y - pd.ry, pd.rx * 2, pd.ry * 2)) {
        drawMist(ctx, { x: pd.x - pd.rx, y: pd.y - pd.ry * 0.6, w: pd.rx * 2, h: pd.ry * 1.2, seed: 99, strength: mist }, wall)
        any = true
      }
      if (any) inView.add('river-mist')
    }
    const flies = happening.get('mayfly-swarm')
    if (flies) {
      const y = clamp(drawn.hero.y, cam.y + 40, cam.y + H - 10),
        x = river(y)
      if (seen2(x - 40, y - 50, 80, 50)) {
        drawMayflies(ctx, { x: x - 40, y: y - 50, w: 80, h: 44, seed: 5, strength: flies }, wall)
        inView.add('mayfly-swarm')
      }
    }
    const swallows = happening.get('swallows')
    if (swallows) {
      drawSwallows(ctx, { x: cam.x + 30, y: cam.y + H * 0.2, w: W - 60, h: H * 0.35, seed: 11, strength: swallows }, wall)
      inView.add('swallows')
    }
    const chorus = happening.get('dawn-chorus')
    if (chorus) {
      // Songbirds on a branch of the nearest tree in view.
      let tree: Placed | undefined,
        best = Infinity
      for (const p of placed)
        if (p.specimen.kind === 'tree' && visible(p) && distance(p, hero) < best) {
          best = distance(p, hero)
          tree = p
        }
      if (tree) {
        const h = tree.art.height * tree.scale
        drawDawnChorus(ctx, { x: tree.x - 14, y: Math.round(tree.y - h * 0.55), w: 28, seed: tree.specimen.seed, strength: chorus }, wall)
        inView.add('dawn-chorus')
      }
    }
  }
  /**
   * Wonders that make their own light or belong to the sky, laid over the scene after the light of the hour:
   * glow-worms on the ground, and in screen space the rainbow opposite the Sun, meteors and the Moon's halo.
   * Meteors and the halo show only when the sky does: not in fog and not in the cave.
   */
  function skyWonders(W: number, H: number) {
    const glow = happening.get('glow-worms')
    if (glow) {
      ctx.save()
      ctx.translate(-cam.x, -cam.y)
      let any = false
      for (const p of glowPatches)
        if (seen2(p.x, p.y, p.w, p.h)) {
          drawGlowWorms(ctx, { ...p, strength: glow }, wall)
          any = true
        }
      // Orchard hedges have them too, when the hero is there.
      if (placeAt(hero) === 'amber-orchard') {
        drawGlowWorms(ctx, { x: drawn.hero.x - 90, y: drawn.hero.y - 40, w: 180, h: 90, seed: 31, strength: glow }, wall)
        any = true
      }
      ctx.restore()
      if (any) inView.add('glow-worms')
    }
    const open = !sky.weather.fog && placeAt(hero) !== 'echo-cave'
    const bow = happening.get('rainbow')
    if (bow && open) {
      // The bow is a circle round the point opposite the Sun, 42 degrees out. Seen from above, it stands on the
      // side of the view away from the Sun, and the lower the Sun the taller the arch (42 degrees less the
      // Sun's height shows above the horizon).
      const anti = (sky.sun.azimuth + 180) * RAD,
        k = Math.min(W, H) * 0.011,
        cx = W / 2 + Math.sin(anti) * W * 0.3,
        cy = H * 0.62 - Math.cos(anti) * H * 0.22,
        horizonY = cy - sky.sun.elevation * k
      drawRainbow(ctx, { cx, cy, pxPerDeg: k, horizonY, strength: bow }, wall)
      inView.add('rainbow')
    }
    const meteors = happening.get('meteor-shower')
    if (meteors && open) {
      drawMeteors(ctx, { x: 0, y: 0, w: W, h: H * 0.7, seed: sky.day, strength: meteors }, wall)
      inView.add('meteor-shower')
    }
    const halo = happening.get('moon-halo')
    if (halo && open && sky.moon.elevation > 0) {
      // The Moon itself is off the top of the view, in its direction: the ring reaches into it.
      const az = sky.moon.azimuth * RAD
      drawMoonHalo(ctx, { x: W / 2 + Math.sin(az) * W * 0.42, y: H / 2 - Math.cos(az) * H * 0.42, pxPerDeg: Math.min(W, H) * 0.007, strength: halo }, wall)
      inView.add('moon-halo')
    }
  }
  /** The hand lens floats at the hero's side and sends a glint along the line to the nearest plant. */
  function lensGlint() {
    const side = facing === 'left' ? -1 : 1,
      bob = Math.round(Math.sin(wall * 2.4) * 1.5),
      lx = drawn.hero.x + side * 17,
      ly = drawn.hero.y - 4 + bob
    drawInstrument(ctx, 'lens', { x: lx, y: ly }, wall)
    const to = lensPlants[0]
    if (!to) return
    // A bright speck runs from the glass to the plant every two seconds, with a short tail.
    const u = (wall * 0.5) % 1,
      sx = lx - 1,
      sy = ly - 9,
      tx = to.x,
      ty = to.y - 6
    for (let i = 0; i < 5; i++) {
      const v = u - i * 0.03
      if (v < 0) continue
      const x = Math.round(sx + (tx - sx) * v),
        y = Math.round(sy + (ty - sy) * v)
      box(x, y, i ? 1 : 2, i ? 1 : 2, i ? '#fff5a1cc' : '#ffffff')
    }
    if (u > 0.9) {
      const a = Math.round((u - 0.9) * 30)
      box(tx - a, ty, a * 2 + 1, 1, '#fffbe0')
      box(tx, ty - a, 1, a * 2 + 1, '#fffbe0')
    }
  }

  /** The scenery's clock for this frame, between the last two steps like everything else. */
  const clockNow = () => (events.reduced() ? clock : clock - STEP * (1 - between()))

  function draw() {
    // Whatever went wrong in the frame before, this one starts from a straight page.
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    look()
    pose()
    // From here on the hero, the companion and the clock are the picture's: where they are between two steps.
    const hero = drawn.hero,
      partner = drawn.partner,
      clock = clockNow()
    const W = canvas.width,
      H = canvas.height,
      el = sky.sun.elevation,
      weather = sky.weather,
      dark = 1 - smooth(clamp((el + 6) / 12, 0, 1)),
      still = events.reduced()
    // Blowing toward: the wind's bearing turned round. East is +x and north is -y.
    const gust = { x: -Math.sin(weather.windFrom * RAD), y: Math.cos(weather.windFrom * RAD) }
    // The world stirs with the music (src/stir): the notes that have just sounded, and the light there is to catch.
    stir.frame(still)
    const moonlight =
      sky.moon.elevation > 0 && !weather.fog ? clamp(sky.moon.lit * (1 - weather.cover), 0, 1) : 0
    const light: Light = { sunny: sky.sunny, dark, moon: moonlight }
    const blow = gust.x > 0.25 ? 1 : gust.x < -0.25 ? -1 : 0
    // Something answered sends a ring out from where it happened.
    listen(
      (kind) => (kind === 'question' && notice ? notice.at : kind === 'call' ? undefined : hero),
      // And each footfall and landing the music played leaves its mark where the foot is.
      (paw) => (paw ? partner : hero),
    )
    // A companion that is ready to evolve glows, wherever it is in the line.
    const ready = awaitingEvolution(g)
    ctx.save()
    ctx.translate(-cam.x, -cam.y)
    // Paint any ground in view that is not painted yet (the rest is painted between frames).
    ground.ensure(season, cam.x, Math.max(cam.y, -halfH), cam.x + W, cam.y + H)
    ctx.drawImage(field, -halfW, -halfH)
    if (cam.y < -halfH) ctx.drawImage(field, 0, 0, field.width, 1, -halfW, cam.y, halfW * 2, -halfH - cam.y)
    // Falling snow whitens the ground a little, and it stays white while the snow lies.
    const snow = snowNow()
    if (snow || white.snow > 0) {
      ctx.globalAlpha = 0.2 + 0.15 * white.snow
      ctx.fillStyle = '#f3f8ff'
      ctx.fillRect(cam.x, cam.y, W, H)
      ctx.globalAlpha = 1
    }

    if (wet > 0.1 && !snowy())
      for (const p of puddleSpots()) {
        if (!visible(p)) continue
        const k = 0.45 + 0.55 * wet
        oval(p.x, p.y, p.rx * k + 1, p.ry * k + 1, '#7d6a4a88')
        oval(p.x, p.y, p.rx * k, p.ry * k, '#9cbfd2')
        box(p.x - p.rx * k * 0.5, p.y - 1, p.rx * k * 0.7, 1, '#dff1f7')
        // Each drop that lands spreads a ring.
        if (weather.rain && !still) {
          const a = (clock * 1.7 + p.d) % 1
          oval(p.x + Math.sin(p.d * 9) * p.rx * 0.4, p.y, 1 + a * 3, a * 1.5, '#ffffff66')
        }
        // And a wider one, now and then, on a note: a drop the music played, or a footfall in the bass.
        const u = stir.since('ripple', Math.round(p.d * 4099), 0.4)
        if (u >= 0) {
          ctx.globalAlpha = 0.7 * (1 - u)
          oval(p.x - Math.cos(p.d * 5) * p.rx * 0.3, p.y, 1.5 + u * p.rx * 0.8, 0.8 + u * p.ry * 0.8, '#eef8ff')
          oval(p.x - Math.cos(p.d * 5) * p.rx * 0.3, p.y, 0.5 + u * p.rx * 0.8, u * p.ry * 0.8, '#9cbfd2')
          ctx.globalAlpha = 1
        }
      }
    // Where each footfall the music played came down (src/stir).
    trodden(ctx, light)
    for (const q of glints) {
      if (q.y < cam.y - 4 || q.y > cam.y + H + 4 || bridges.some((b) => Math.abs(b - q.y) < 28)) continue
      const x = river(q.y) + q.side * (riverWidth(q.y) - 7)
      // A few of them lengthen and flare on a note (src/stir): the Sun's glints by day, the Moon's at night.
      const caught = stir.glow('glint', Math.round(q.d * 9973), 0.35 + 0.6 * Math.abs(q.side))
      // The streaks show which way the water runs. Only a Sun in clear sky makes the white glints.
      box(x, q.y, 3 + 2 * Math.sin(clock * 2 + q.d) + Math.round(3 * caught), 1, sky.sunny ? '#cefcff99' : '#9fb4c055')
      if (sky.sunny && Math.sin(q.d * 17 + clock * 4) > 0.92) {
        box(x - 2, q.y, 5, 1, '#ffffff')
        box(x, q.y - 2, 1, 5, '#ffffff')
      } else if (caught > 0.5 && (sky.sunny || moonlight > 0.25)) {
        const c = sky.sunny ? '#ffffff' : '#dbe6ff'
        box(x - 1, q.y, 3 + (caught > 0.8 ? 2 : 0), 1, c)
        box(x, q.y - 1, 1, 3, c)
      }
    }
    if (route.length) {
      for (let i = 0; i < route.length; i += 4) {
        const p = route[i]
        box(p.x - 1, p.y, 3, 2, '#fffddaaf')
      }
      const p = route[route.length - 1]
      oval(p.x, p.y, 5, 3, '#fcffdb')
      oval(p.x, p.y, 3, 2, '#d59842')
    }
    events.play?.ground(ctx)
    const aim = aimedAt()
    lightUp(aim)
    // Things that are not pictures of their own (a sign, a tool, a wild kin) stand in a pool of light instead.
    const pool = aim.th ?? (aim.t && !['home', 'sign', 'beans', 'airship'].includes(aim.t.id) ? aim.t : undefined)
    if (pool) oval(pool.x, pool.y, 15, 6, '#fff3b8aa')
    inView = new Set()
    groundWonders(W, H)
    // Blades of grass bend and catch the light on the notes of the wind's figure.
    if (!snow)
      blades(
        ctx,
        { x: cam.x, y: cam.y, w: W, h: H },
        openGrass,
        breeze,
        wall,
        light,
      )

    // Shadows: every silhouette laid on the ground, pointing away from the Sun, as long as the thing is tall
    // divided by the tangent of the Sun's height. They are gathered on one layer so that where two overlap
    // the ground is no darker than under one.
    const lit = shadow > 0.004 && sky.sunny
    const stretch = Math.min(4, 1 / Math.tan(Math.max(el, 1) * RAD)),
      away = (sky.sun.azimuth + 180) * RAD
    const vx = Math.sin(away) * stretch,
      vy = -Math.cos(away) * stretch,
      ux = Math.cos(away),
      uy = Math.sin(away)
    // Lays `m`'s shadow on a layer whose top left corner is at world (ox, oy).
    function cast(
      on: typeof shade,
      pen: typeof shadePen,
      ox: number,
      oy: number,
      m: Mob,
      sun = { vx, vy, ux, uy },
    ) {
      const { vx, vy, ux, uy } = sun
      if (m.cast === 'flat') {
        // A patch of flowers or a fungus lies close to the ground: its shadow is a low oval that leans away
        // from the Sun and lengthens as the Sun sinks.
        const w = m.art.width * m.scale,
          h = m.art.height * m.scale
        on.setTransform(1, 0, 0, 1, -ox, -oy)
        pen.oval(
          m.x + vx * h * 0.3,
          m.y + vy * h * 0.3,
          Math.max(3, w * 0.4 + Math.hypot(vx, vy) * h * 0.15),
          Math.max(1.5, h * 0.12),
          '#14323c',
        )
        return
      }
      const gy = m.ground ?? m.y,
        lift = gy - m.y,
        s = m.scale,
        f = m.flip ? -s : s,
        x = m.x - ox + lift * vx,
        y = gy - oy + lift * vy
      if (m.cast === 'box') {
        // A house is a box, not a flat picture: its shadow is the footprint swept along the Sun's line.
        const rise = 62,
          corners = [-47, 47].flatMap((a) => [-46, -2].map((b) => ({ x: m.x + a, y: m.y + b })))
        const edge = hull([...corners, ...corners.map((c) => ({ x: c.x + rise * vx, y: c.y + rise * vy }))])
        on.setTransform(1, 0, 0, 1, -ox, -oy)
        pen.shape('#14323c', ...edge.flatMap((c) => [c.x, c.y]))
        return
      }
      const flat = silhouette(m.art)
      if (m.cast !== 'round') {
        if (m.cast === 'wall') on.setTransform(f, 0, -s * vx, -s * vy, x, y)
        else on.setTransform(f * ux, f * uy, -s * vx, -s * vy, x, y)
        on.drawImage(flat, -flat.width / 2, -flat.height)
        return
      }
      const deep = solid(m.art, 1 / Math.hypot(vx, vy))
      on.setTransform(f * ux, f * uy, -s * vx, -s * vy, x, y)
      on.drawImage(deep.art, -flat.width / 2, -flat.height - deep.pad)
    }
    if (lit) {
      // Things that stand still only need their shadows redrawn when the Sun has moved (once a game
      // minute) or the view has travelled toward the edge of the spare margin kept round it. The redraw is
      // spread over a few frames on a second layer, then the two swap, so no single frame carries it all.
      const key = [minute, dressed, W, H].join('|'),
        off = Math.max(Math.abs(cam.x - fixedAt.x), Math.abs(cam.y - fixedAt.y)),
        usable = fixedKey !== '' && fixedSize === W + '|' + H && off <= spare
      if (!job && (key !== fixedKey || off > spare / 2)) {
        const ox = cam.x - spare,
          oy = cam.y - spare,
          fw = W + spare * 2,
          fh = H + spare * 2
        if (back.canvas.width !== fw || back.canvas.height !== fh) {
          back.canvas.width = fw
          back.canvas.height = fh
          back.imageSmoothingEnabled = false
        }
        back.setTransform(1, 0, 0, 1, 0, 0)
        back.clearRect(0, 0, fw, fh)
        // A bridge deck stands about three metres over the water, so its shadow slips out from under it.
        // The deck itself is in the ground painting, and it does not shade its own top.
        back.setTransform(1, 0, 0, 1, -ox, -oy)
        // Only over the channel: on the banks the deck lies on the ground and has nothing to fall onto.
        for (const b of bridgeSpecs) {
          const w = riverWidth(b.y) + 4,
            x0 = Math.max(b.x - 56 + 6 * vx, river(b.y) - w),
            x1 = Math.min(b.x + 56 + 6 * vx, river(b.y) + w)
          if (x1 > x0) backPen.box(x0, b.y - 20 + 6 * vy, x1 - x0, 42, '#14323c')
        }
        for (const b of bridgeSpecs) back.clearRect(b.x - 56, b.y - 20, 112, 42)
        // A shadow reaches at most `stretch` times the tallest picture (about 160 units) from its foot.
        const reach = 160 * stretch + 130
        const list = placed.filter((s) => {
          if (s.cast === 'flat' && s.specimen.kind === 'water') return false
          if (s.x < ox - reach || s.x > ox + fw + reach || s.y < oy - reach || s.y > oy + fh + reach) return false
          const w = s.art.width * s.scale,
            h = s.art.height * s.scale,
            tx = s.x + vx * h,
            ty = s.y + vy * h
          return (
            Math.max(s.x, tx) + w > ox &&
            Math.min(s.x, tx) - w < ox + fw &&
            Math.max(s.y, ty) + w > oy &&
            Math.min(s.y, ty) - w < oy + fh
          )
        })
        job = { list, next: 0, key, at: { ...cam }, size: W + '|' + H, vx, vy, ux, uy }
      }
      if (job) {
        // About a million pixels of shadow a frame, or all of it at once when there is nothing to show yet.
        const j = job
        for (let room = usable ? 1e6 : Infinity; room > 0 && j.next < j.list.length; j.next++) {
          const s = j.list[j.next]
          cast(back, backPen, j.at.x - spare, j.at.y - spare, s, j)
          room -= s.art.width * s.art.height * s.scale * s.scale * stretch * (s.cast === 'round' ? 2 : 1)
        }
        if (j.next >= j.list.length) {
          ;[fixed, back] = [back, fixed]
          ;[fixedPen, backPen] = [backPen, fixedPen]
          fixedKey = j.key
          fixedAt = j.at
          fixedSize = j.size
          job = undefined
        } else shade.drawImage(back.canvas, 0, 0, 1, 1, 0, 0, 1, 1) // makes the browser paint this share now
      }
      shade.setTransform(1, 0, 0, 1, 0, 0)
      shade.clearRect(0, 0, W, H)
      shade.drawImage(fixed.canvas, fixedAt.x - spare - cam.x, fixedAt.y - spare - cam.y)
    }

    const mobs: Mob[] = []
    const penv = { ...playEnv(), hero, partner }
    const battle = fighting() ? events.battle!.scene : undefined
    /** How much a thing that hangs over the ring (a crown, a roof) fades while a battle is on: down to 30%. */
    const fade = (m: Placed) => {
      if (events.moment?.shown && m.cast !== 'flat') {
        const k = m.specimen.kind
        if (k === 'tree' || k === 'structure' || k === 'shrub') {
          const f = events.moment.fadeFor({ x: m.x, y: m.y, w: m.art.width * m.scale, h: m.art.height * m.scale })
          if (f < 1) return f
        }
      }
      if (!battle || battle.ring <= 0 || m.cast === 'flat') return 1
      const k = m.specimen.kind
      if (k !== 'tree' && k !== 'structure' && k !== 'shrub') return 1
      const w = m.art.width * m.scale,
        h = m.art.height * m.scale,
        r = battle.radius,
        c = battle.centre
      // Only what stands in front of the ring's back edge can cover anyone in it.
      if (m.y < c.y - r * 0.6 || m.y - h > c.y + r || m.y > c.y + r + 120) return 1
      if (m.x + w / 2 < c.x - r - 6 || m.x - w / 2 > c.x + r + 6) return 1
      // The picture's box must reach into the ring's disc.
      const nx = Math.max(m.x - w / 2, Math.min(c.x, m.x + w / 2)),
        ny = Math.max(m.y - h, Math.min(c.y, m.y))
      if (Math.hypot(nx - c.x, ny - c.y) > r + 4) return 1
      return 1 - 0.7 * Math.min(1, battle.ring)
    }
    const marks: Array<() => void> = []
    // Tells are drawn over the scene before the light of the hour is laid on, so they dim with it.
    const cues: Array<() => void> = []
    // The mark at the end of a route, under a finger that leads, so the hero is seen to follow it.
    const led = leadTo()
    if (led)
      cues.push(() => {
        const p = still ? 1 : 1 + Math.round(Math.sin(wall * 7))
        oval(led.x, led.y, 8 + p, 5 + p * 0.5, '#fcffdb88')
        oval(led.x, led.y, 5, 3, '#fcffdb')
        oval(led.x, led.y, 3, 2, '#d59842')
      })
    const tagged = new Set<string>()
    /** What stands over the hero now: a crown (leaves can be seen through) or something solid, which hides the hero. */
    let heroUnder: 'crown' | 'solid' | null = null
    /** The same for a companion that has settled down beside them, and the picture of it. */
    let friendUnder: 'crown' | 'solid' | null = null,
      settledKin: Mob | undefined
    const settled = companionHere() && !!events.play?.partner()?.pose && distance(partner, hero) < 30
    const helped = new Set(lensPlants),
      watching = !!events.play?.busy(wall)
    const tellReach = tellRange(g)
    for (const p of placed) {
      if (!visible(p)) continue
      let s = p
      const it = p.specimen
      // Running water and the waterwheel change every frame.
      if (moving.has(it.taxon)) s = { ...p, art: specimenSprite(it, lookOf(it, sky, moisture, living, motion())) }
      const w = s.art.width * s.scale,
        h = s.art.height * s.scale
      const faded = fade(s)
      // Whatever is drawn over the hero's body: the whole width of a crown counts, not only its middle.
      if (
        ['tree', 'shrub', 'rock', 'structure'].includes(it.kind) &&
        h > 28 &&
        hero.y < s.y &&
        s.y - hero.y < h - 3 &&
        Math.abs(hero.x - s.x) < w * 0.5
      )
        heroUnder = it.kind === 'tree' || it.kind === 'shrub' ? (heroUnder ?? 'crown') : 'solid'
      if (
        settled &&
        ['tree', 'shrub', 'rock', 'structure'].includes(it.kind) &&
        h > 28 &&
        partner.y < s.y &&
        s.y - partner.y < h - 3 &&
        Math.abs(partner.x - s.x) < w * 0.5
      )
        friendUnder = it.kind === 'tree' || it.kind === 'shrub' ? (friendUnder ?? 'crown') : 'solid'
      let m: Mob =
        hero.y < s.y && s.y - hero.y < h - 3 && Math.abs(hero.x - s.x) < w * 0.4
          ? { ...s, alpha: Math.min(0.6, faded) }
          : faded < 1
            ? { ...s, alpha: faded }
            : s
      // Flowers bend from the ground in the wind, bushes a little, trees only in their crowns.
      // A hard thing that has just been knocked on is jolted for a moment.
      const jolt = events.play?.jolt(it.id, penv)
      if (jolt) m = { ...m, x: m.x + jolt }
      const limber =
        it.kind === 'flower' ? (it.taxon === 'waterlily' ? 0 : 1) : it.kind === 'tree' ? 0.62 : it.kind === 'shrub' ? 0.45 : 0
      if (limber && events.play) {
        const sway = Math.round(events.play.lean(penv, s.x, s.y, it.id, limber))
        if (sway) m = { ...m, sway, rooted: it.kind === 'tree' ? 0.4 : it.kind === 'shrub' ? 0.15 : 0 }
      }
      // And a few of its leaves move on each note (src/stir).
      if (limber && !still) m = { ...m, leafy: { seed: it.seed, kind: it.kind as Leafy } }
      // And a stone with crystals in it winks (src/stir).
      else if (it.kind === 'rock' && !still && CRYSTALLINE.has(it.taxon)) m = { ...m, stony: it.seed }
      else if (it.taxon === 'steppingstones' && !still) m = { ...m, stepping: true }
      mobs.push(m)
      // The thing the hand means is lit, steadily, and nothing else close by is: there is never a doubt which it is.
      const lamp = lamps.get(it.id)
      if (lamp) {
        const rim = { ...m, y: s.y + 2, art: rimArt(s.art, s.scale), scale: 1, alpha: lamp * 0.95, priority: s.y + 0.002, leafy: undefined, stony: undefined, stepping: undefined, cast: undefined }
        const paint = () => (rim.sway ? stampSway(ctx, rim, rim.sway, rim.rooted) : stamp(ctx, rim))
        mobs.push({ ...rim, art: noArt, paint })
        // Something bigger may stand in front of it. Its outline shows through, faintly, so it is still found.
        cues.push(() => {
          rim.alpha = lamp * 0.4
          paint()
        })
      }
      if (tagged.has(it.id)) continue
      const d = distance(it, hero)
      if (d > tellReach) continue
      // The sign and the cottage door already have their own prompts.
      if (it.taxon === 'signpost' || it.taxon === 'cottage' || !standable(it)) continue
      tagged.add(it.id)
      // Close by: a small tell, of its own kind, on anything not examined yet or with something new to try.
      // (Not while a clock is in the hand or its seeds are leaving: those are what there is to watch.)
      if (!watching && (tells(it, seen, fresh) || helped.has(it))) {
        const phase = helped.has(it) ? (wall * 0.7) % 1 : tellPhase(wall, it.seed)
        if (phase !== null) {
          const kind = tellKindFor(it.kind),
            ty = kind === 'leaf' ? s.y - h * (it.kind === 'tree' ? 0.6 : 0.5) : s.y
          // The specimen's own outline catches the light. It is drawn just after the specimen, in depth order,
          // so a companion or the hero standing in front still covers it.
          if (it.kind !== 'water' && !lamp && hush < 1) {
            const lit = Math.min(1, Math.sin(Math.PI * phase) * 1.4) * (1 - hush)
            mobs.push({ ...s, y: s.y + 0.001, paint: () => drawRim(ctx, s.art, s.x, s.y, s.scale, lit, s.flip) })
          }
          cues.push(() => {
            // Then its tell plays over the scene, at twice the size.
            drawTell(
              ctx,
              {
                kind,
                x: s.x,
                y: ty,
                phase,
                seed: it.seed,
                sunAzimuth: sky.sun.azimuth,
                light: glintLight(sky.sunny, weather.cover),
                reach: Math.max(4, w / 2),
                size: 2,
              },
              wall,
            )
          })
        }
      }
      // Names are shown only for what E would act on now (below), so labels never crowd round the hero.
    }
    const bar = stir.beat()
    const animated = (x: number, y: number, s: number, id: Id, isPet = false) => {
      const phase = Math.sin(clock * 3 + x * 0.1),
        flying = id === 'volt' || id === 'luna',
        sitting = isPet && !!notice && distance({ x, y }, notice.at) < 2
      const romp = isPet ? events.play?.partner(penv) : undefined,
        looks = isPet ? events.play?.looks() : undefined
      // Braced in a gust, or on its way up again (src/play/kinlife.ts).
      const stance = isPet ? events.play?.stance() : undefined
      const pose = looks?.pose
      const bob = isPet && wall - pointHop < 0.36 && !still
        ? Math.max(0, 12 * Math.sin(((wall - pointHop) / 0.36) * Math.PI))
        : flying
          ? 4 + phase * (sitting ? 0.5 : 2)
          : sitting
            ? 0
            : // The companion hops in the music's time: up on beats one and three, down on two and four, where
              // each landing is a note in its own voice (src/stir, src/music/feet.ts).
              Math.max(0, isPet && bar.bar >= 0 ? Math.sin(bar.phase * 4 * Math.PI) : Math.sin(clock * 3.4 + (isPet ? 0 : x))) *
              (isPet && (walking || !!notice) ? 3 : 1.5)
      const hop = romp ? romp.hop : bob * (1 - (stance?.hush ?? 0)) + (stance?.up ?? 0)
      const evolved = isPet && shownEvolved(active(g), g),
        // The face it has now, and its ears as the wind holds them (src/play/look.ts).
        art = looks ? kinArt(id, evolved, looks.look) : creature(id, evolved),
        pad = looks ? KIN_PAD : 0,
        tall = art.height - pad
      // Every kin is painted looking west, so the picture is turned round for one that looks east.
      // The companion turns to look at what it has noticed, and sits still once it is there.
      const flip = romp
        ? romp.face > 0
        : isPet
          ? looksEast(x)
          : x < hero.x
      if (isPet && ceremony?.id === id) {
        // The ceremony paints this companion itself (see below).
        return y - s * tall
      }
      const priority = inFront(romp?.pose) ? y + 10 : y
      // The companion is the tune (docs/music.md): it lifts a little on each note it sings (src/stir).
      const sung = isPet ? Math.round(2.4 * stir.voice(id)) : 0
      mobs.push({ x, y: y - hop - sung, art, scale: s, flip, priority, cast: 'round', ground: y, ...(pad ? { pad } : {}), ...(pose ? { pose } : {}) })
      if (isPet && settled) settledKin = mobs[mobs.length - 1]
      if (isPet && !ceremony && ready?.id === id) {
        // Ready to grow: a soft pulsing light behind it, sparkles, and a "!" over its head.
        const top = y - hop - s * tall,
          h = s * tall
        mobs.push({
          x,
          y,
          art: noArt,
          scale: 1,
          priority: y - 0.01,
          paint: () => drawReady(ctx, id, Math.round(x), Math.round(y - hop), h, wall, still),
        })
        cues.push(() => drawBang(ctx, x, top - 7, wall, still))
      }
      return y - hop - s * tall
    }
    /** A friend in the line: it hops as it trots and breathes when it stands, each in its own time. */
    const friend = (now: (typeof tail.line)[number]) => {
      // Drawn between its last two steps, like the hero it follows.
      const old = tailWas.find((q) => q.id === now.id),
        u = between(),
        f = !old || distance(old, now) > 40 ? now : { ...now, x: old.x + (now.x - old.x) * u, y: old.y + (now.y - old.y) * u }
      // Behind an open page the line has not caught up with a change in who leads or who is here.
      const mate = g.team.find((m) => m.id === f.id)
      if (!mate || f.id === g.lead) return
      const own = f.id.length * 1.7 + f.id.charCodeAt(0),
        flying = f.id === 'volt' || f.id === 'luna',
        lift = still ? (flying ? 4 : 0) : flying ? 4 + Math.sin(clock * 3 + own) * 2 : Math.max(0, Math.sin(clock * (f.trotting ? 9 : 2.6) + own)) * (f.trotting ? 4 : 1),
        art = creature(f.id, shownEvolved(mate, g)),
        s = 0.7,
        y = f.y - lift
      // Many come out under a tree or behind a rock. While it is welcomed the newcomer is drawn in front of that.
      const front = staying && now === tail.line.at(-1) ? 60 : 0
      mobs.push({ x: f.x, y, art, scale: s, flip: f.flip, priority: f.y + front, cast: 'round', ground: f.y })
      if (ceremony || ready?.id !== f.id) return
      mobs.push({ x: f.x, y: f.y, art: noArt, scale: 1, priority: f.y - 0.01, paint: () => drawReady(ctx, f.id, Math.round(f.x), Math.round(y), s * art.height, wall, still) })
      cues.push(() => drawBang(ctx, f.x, y - s * art.height - 7, wall, still))
    }
    if (visible(beans)) {
      const { x, y } = beans
      mobs.push({
        x,
        y,
        art: beanSprite(g.beds ?? starterBeds),
        scale: 0.69,
        alpha: hero.y < y && y - hero.y < 23 && Math.abs(hero.x - x) < 30 ? 0.65 : 1,
        cast: 'wall',
      })
      if (aim.t?.id === 'beans')
        mobs.push({ x, y: y + 0.001, art: noArt, scale: 1, paint: () => drawRim(ctx, beanSprite(g.beds ?? starterBeds), x, y, 0.69, 0.95) })
    }
    if (visible(mooring)) {
      const { x: berth, y } = mooring,
        pushed = wall - shipPush.at,
        x = berth + rock(pushed, still)
      const height = 7 + 2 * Math.sin(clock * 2)
      line(x - 11, y - height - 6, x - 16, y, '#763e36')
      line(x + 10, y - height - 6, x + 16, y, '#763e36')
      for (const a of [-16, 16]) {
        box(x + a - 2, y - 5, 5, 6, '#482c3a')
        box(x + a - 1, y - 5, 3, 5, '#b75f3c')
        box(x + a - 2, y - 6, 5, 2, '#f4c069')
      }
      // The hero walking behind the hull stays in sight.
      const behind =
        hero.y < y && hero.y > y - height - 48 && hero.y - 38 < y - height && Math.abs(hero.x - x) < 51
      // The airship is asleep until a companion can travel with you: dim, lamps out. Then it wakes, lights its
      // lamps and glows until the first flight.
      const awake = g.team.length > 0 && airshipOpen(g)
      if (awake) {
        for (const a of [-16, 16]) {
          ctx.save()
          ctx.globalAlpha = 0.3 + 0.12 * Math.sin(clock * 3) + 0.16 * stir.glow('flame', 801 + a, 0.5)
          oval(x + a, y - 6, 9, 9, '#ffe27a')
          ctx.restore()
        }
        if (g.sky?.seen?.boarded !== true) {
          ctx.save()
          ctx.globalAlpha = 0.13 + 0.07 * Math.sin(clock * 2.4)
          oval(x, y - 26, 44, 34, '#fff3b0')
          ctx.restore()
        }
      }
      mobs.push({
        x,
        y: y - height,
        art: awake ? skyship(clock * 10) : skyshipDusk(clock * 10),
        scale: 1,
        alpha: behind ? 0.6 : undefined,
        priority: y,
        cast: 'round',
        ground: y,
      })
      if (behind && shipOver(hero.x, hero.y) > 1) heroUnder = 'solid'
      if (aim.t?.id === 'airship') {
        const ship = awake ? skyship(clock * 10) : skyshipDusk(clock * 10)
        mobs.push({ x, y, art: noArt, scale: 1, priority: y + 0.001, paint: () => drawRim(ctx, ship, x, y - height, 1, 0.95) })
      }
      if (pushed < STIR_FOR) cues.push(() => drawSleeper(ctx, x, y, pushed, still))
    }
    for (const site of sites) {
      if (!visible(site)) continue
      // The old projects are not part of the alpha: there a flag shows the wind, and nothing waits behind it.
      if (ALPHA) {
        const { x, y } = site
        mobs.push({ x, y, art: noArt, scale: 1, paint: () => drawWindFlag(ctx, x, y, weather, simTime(physStep), still) })
        continue
      }
      const state = projectState(g, site.project)
      mobs.push({ x: site.x, y: site.y, art: flag(state), scale: 1, cast: 'card' })
      if (!hover && state === 'ready' && distance(hero, site) < 125)
        marks.push(() => label(site.x, site.y - 40, site.project.title))
    }
    // Wild companions show themselves only once their kind has emerged, and only when the world suits them.
    const daylight = clamp((sky.light - 0.18) / 0.82, 0, 1),
      stormy = weather.thunder ? 1 : clamp((1012 - weather.pressure) / 16, 0, 1)
    for (const p of wild) {
      if (!visible(p) || !shownWild.has(p) || (gone.get(p) ?? 0) > playSeconds) continue
      if (fighting() && events.battle!.scene.foe === p.id) continue
      if (events.moment?.hides(p.id)) continue
      const { id } = p,
        off = leaving.get(p)
      if (off) {
        const u = between(),
          { k, was } = off,
          x = was.x + (k.x - was.x) * u,
          y = was.y + (k.y - was.y) * u
        mobs.push({ x, y: y - k.hop, art: creature(id), scale: creatureScale(id), flip: k.face > 0, priority: y, cast: 'round', ground: y })
        continue
      }
      const { x, y } = p,
        // The picture looks west, and a wild one looks at whoever comes near.
        flip = x < hero.x
      mobs.push({
        x,
        y,
        art: creature(id),
        scale: creatureScale(id),
        flip,
        cast: 'round',
        paint: () => drawIdle(ctx, id, { x, y, daylight, sunny: sky.sunny, stormy, flip, seed: roam.get(p)!.home.x }, wall),
      })
    }
    // Stirring signs and instruments lying in the grass.
    for (const th of things) {
      if (!visible(th)) continue
      const { x, y } = th
      let paint: () => void
      if (th.kind === 'sign') {
        const id = th.id
        // Big, over a soft ring of light that swells and fades, so a child sees it from across the screen.
        // The river here runs south, so upstream is north.
        paint = () => {
          const glow = 0.5 + 0.5 * Math.sin(wall * 2.2)
          ctx.globalAlpha = 0.25 + 0.3 * glow
          oval(x, y, 13 + 3 * glow, 5 + glow, '#fff3b8')
          ctx.globalAlpha = 1
          ctx.save()
          ctx.translate(Math.round(x), Math.round(y))
          ctx.scale(2, 2)
          drawSign(ctx, id, { x: 0, y: 0, windFrom: weather.windFrom, upstream: { x: 0, y: -1 } }, wall)
          ctx.restore()
        }
      } else {
        const id = th.id
        paint = () => drawInstrument(ctx, id, { x, y }, wall)
      }
      mobs.push({ x, y, art: noArt, scale: 1, paint })
    }
    // Play: clocks, seedlings and the shy kin stand in the valley with everything else.
    if (events.play)
      for (const t of events.play.things(penv))
        mobs.push({
          x: t.x,
          y: t.y - (t.lift ?? 0),
          art: t.art ?? noArt,
          scale: t.scale ?? 1,
          flip: t.flip,
          priority: t.y,
          cast: t.art ? 'round' : undefined,
          ground: t.y,
          paint: () => t.paint(ctx),
        })
    let head = partner.y - 30
    if (companionHere() && !fighting()) head = animated(partner.x, partner.y, 0.77, g.lead, true)
    if (tailHere()) for (const f of tail.line) if (visible(f) && ceremony?.id !== f.id) friend(f)
    if (ceremony) {
      const c = ceremony,
        old = creature(c.id, false),
        grown = creature(c.id, true),
        quiet = still,
        p = plan(quiet),
        flip = c.spot.x < hero.x
      mobs.push({
        x: c.spot.x,
        y: c.spot.y,
        art: c.age >= p.burst ? grown : old,
        scale: 0.77,
        flip,
        priority: c.spot.y,
        cast: 'round',
        ground: c.spot.y,
        paint: () => {
          const age = c.age,
            light = glowAt(age, quiet)
          // Which picture, how it is washed, and how it moves, by phase.
          let art = old,
            wash: string | undefined,
            rim: string | undefined,
            alpha = 1,
            sx = 1,
            sy = 1,
            dy = 0,
            fade: HTMLCanvasElement | undefined
          if (quiet) {
            // Calm: the old form fades into the new one, nothing flashes.
            const u = clamp((age - p.change) / (p.reveal - p.change), 0, 1)
            if (u > 0) fade = grown
            alpha = 1 - u
            if (age >= p.reveal) art = grown
          } else if (age >= p.burst) {
            art = grown
            const L = landing(age - p.burst, false)
            sx = L.sx
            sy = L.sy
            dy = L.dy
            if (age - p.burst < 0.35) wash = '#ffffff'
          } else if (age >= p.change) {
            const t = age - p.change,
              which = formDuringChange(t)
            art = which === 'new' ? grown : old
            // Two clear outlines: the old one dark with a light rim, the new one white with a rim in its colour.
            wash = which === 'new' ? '#ffffff' : '#262c52'
            rim = which === 'new' ? TINT[c.id] : '#dfeaff'
            const speed = 1 + FLIPS.filter((f) => t >= f).length * 0.3
            sx = sy = 1 + 0.05 * Math.sin(age * 9 * speed)
          } else if (age >= p.gather) {
            // The creature trembles a little in its light.
            sx = 1 + 0.015 * Math.sin(age * 12)
            sy = 1 - 0.015 * Math.sin(age * 12)
          }
          const zoom = zoomAt(age, quiet, canvas.width < 520 ? 1.6 : 2)
          const draw = (a: HTMLCanvasElement, al: number, w?: string, edge?: string) => {
            const key = a === grown ? 'g' + c.id : 'o' + c.id,
              picture = w ? washed(a, key, w) : a,
              W = Math.round(a.width * 0.77 * sx * zoom),
              H = Math.round(a.height * 0.77 * sy * zoom),
              x = Math.round(c.spot.x),
              y = Math.round(c.spot.y + dy * zoom),
              o = Math.max(1, Math.round(zoom))
            ctx.save()
            ctx.globalAlpha = al
            ctx.translate(x, y)
            if (flip) ctx.scale(-1, 1)
            if (edge) {
              const rimmed = washed(a, key, edge)
              for (const [ox, oy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, o], [-o, o], [o, -o]])
                ctx.drawImage(rimmed, -Math.round(W / 2) + ox, -H + oy, W, H)
            }
            ctx.drawImage(picture, -Math.round(W / 2), -H, W, H)
            ctx.restore()
          }
          draw(art, alpha, wash, rim)
          if (fade) draw(fade, 1 - alpha)
          // While the light gathers the creature takes on a pulse of white.
          if (!quiet && age >= p.gather && age < p.change)
            draw(art, light * (0.2 + 0.2 * Math.sin(age * 10)), '#ffffff')
        },
      })
    }
    const scene = battle
    if (scene) {
      // The ring lies on the ground under everything; the creatures stand in the depth order of the valley.
      for (const u of scene.units.values())
        mobs.push({ x: u.x, y: u.y, art: noArt, scale: 1, cast: undefined, priority: u.y, paint: () => drawUnit(ctx, scene, u, still) })
    }
    if (events.beacons) for (const t of events.beacons.things(momentEnv())) mobs.push({ x: t.x, y: t.y, art: noArt, scale: 1, cast: undefined, priority: t.y, paint: () => t.paint(ctx) })
    if (events.moment?.shown) {
      const env = momentEnv()
      for (const u of events.moment.units(env)) mobs.push({ x: u.x, y: u.y, art: noArt, scale: 1, cast: undefined, priority: u.y, paint: () => u.paint(ctx) })
    }
    // One glad hop, when the explorer first lands in the valley. The shadow stays on the ground.
    const up = wall < hopEnds ? Math.round(9 * Math.sin((Math.PI * (hopEnds - wall)) / HOP)) : 0
    const picture = heroArt(),
      // Blowing a clock: the hero draws breath, leans in and blows (src/play/breath.ts).
      stance = events.play?.pose(penv)
    mobs.push({
      ...hero,
      y: hero.y - up,
      priority: hero.y,
      ground: hero.y,
      art: picture,
      scale: 1,
      cast: 'round',
      paint: stance && (() => drawPosed(ctx, picture, hero.x, hero.y - up, stance, facing === 'left' ? -1 : facing === 'right' ? 1 : 0)),
    })
    if (lit) {
      for (const m of mobs) if (m.cast && !('specimen' in m)) cast(shade, shadePen, cam.x, cam.y, m)
      // Shade is not black: the blue sky still lights it. So the layer multiplies the ground by a
      // sky-tinted grey, which keeps the grass and soil visible inside the shadow.
      shade.setTransform(1, 0, 0, 1, 0, 0)
      shade.globalCompositeOperation = 'source-in'
      const cool = [0.48, 0.6, 0.84].map((c) => Math.round(255 * (1 - shadow * (1 - c))))
      shade.fillStyle = `rgb(${cool.join(',')})`
      shade.fillRect(0, 0, W, H)
      shade.globalCompositeOperation = 'source-over'
      ctx.globalCompositeOperation = 'multiply'
      // Broken cloud scatters the light, so the edge of a shadow blurs.
      const soft = weather.cover > 0.1
      ctx.globalAlpha = soft ? 0.3 : 1
      for (const [dx, dy] of soft
        ? [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ]
        : [[0, 0]])
        ctx.drawImage(shade.canvas, cam.x + dx, cam.y + dy)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    // The ring is painted on the ground, under every creature and everything standing in the valley.
    if (scene) drawRing(ctx, scene, still)
    events.beacons?.ground(ctx, momentEnv())
    if (events.moment?.shown) events.moment.ground(ctx, momentEnv())
    mobs.sort((a, b) => (a.priority ?? a.y) - (b.priority ?? b.y))
    for (const m of mobs) {
      if (m.paint) m.paint()
      else if (m.pose) stampPosed(ctx, m, m.pose, m.sway ?? 0, m.rooted)
      else if (m.sway) stampSway(ctx, m, m.sway, m.rooted)
      else stamp(ctx, m)
      if (m.leafy) rustle(ctx, m, m.sway ?? 0, m.rooted ?? 0, m.leafy.seed, m.leafy.kind, light, blow)
      else if (m.stony !== undefined) glisten(ctx, m, m.stony, light)
      else if (m.stepping) struck(ctx, light, stoneRow)
    }
    // Under a crown the hero is drawn again over the leaves, with a clear outline and a soft glow, so a child never loses
    // their own explorer. Behind something solid they show through it, fainter.
    if (heroUnder) {
      const hx = Math.round(hero.x),
        hy = Math.round(hero.y - 14)
      ctx.globalAlpha = 0.3
      ctx.fillStyle = '#fff6c8'
      ctx.beginPath()
      ctx.ellipse(hx, hy, 12, 17, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 0.85
      ctx.strokeStyle = '#fff6c8'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(hx, hy, 13, 18, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = heroUnder === 'solid' ? 0.6 : 0.9
      stamp(ctx, { ...hero, art: picture, scale: 1 })
      ctx.globalAlpha = 1
    }
    // And so is a friend who sits or sleeps against them there, or the child would not know that it came.
    if (settledKin?.pose && friendUnder) {
      ctx.globalAlpha = friendUnder === 'solid' ? 0.6 : 0.9
      stampPosed(ctx, settledKin, settledKin.pose, settledKin.sway ?? 0, settledKin.rooted)
      ctx.globalAlpha = 1
    }
    for (const cue of cues) cue()
    events.beacons?.air(ctx, momentEnv())
    if (events.moment?.shown) events.moment.air(ctx, momentEnv())
    // A companion showing itself for the first time, over everything so it cannot be missed.
    if (reveal) drawReveal(ctx, reveal.id, reveal.spot.x, reveal.spot.y, Math.max(0, reveal.age) / REVEAL_SECONDS)
    // Before the first companion, the hand lens glints toward the nearest plants so nobody is lost.
    if (lensPlants.length && !events.play?.busy(wall)) lensGlint()
    airWonders(W, H)

    // Smoke rises with the warm air in the flue and leans the way the wind blows.
    const flue = { x: home.x + 25, y: home.y - 103 },
      flueAir = fields.wind(home.x + 25, home.y, 6)
    if (visible({ x: flue.x, y: home.y }))
      for (let i = 0; i < 8; i++) {
        // It leans with the air at the chimney top (6 m up): gusts push it over and a sheltering tree lets it stand.
        const a = (clock * 0.11 + i / 8) % 1,
          lean = 3.2 * a
        oval(
          flue.x + flueAir.x * lean + Math.sin(a * 9 + i) * 2 * a,
          flue.y - 36 * a + flueAir.y * lean * 0.6,
          1.5 + 5 * a,
          1 + 3.5 * a,
          `rgba(236,232,224,${(0.62 * (1 - a) ** 1.3).toFixed(2)})`,
        )
      }
    // Sunlight glints off wet grass: after rain, or on a dewy morning.
    const sparkle = lit ? Math.max(wet, dewy) : 0
    if (sparkle > 0.1)
      for (const { x, y, d } of sparkSpots()) {
        if (d > sparkle * 10 || !visible({ x, y })) continue
        const t = clock + d * 12,
          shine = Math.sin(t * 1.2),
          // A drop flashes outright on a note of the tune or a high one (src/stir).
          flash = stir.glow('dew', Math.round(d * 7919 + x), 0.8)
        if (shine > 0.6 || flash > 0.3) {
          box(x, y, 2, 2, '#fffaaeaa')
          if (shine > 0.96 || flash > 0.6) {
            box(x - 1, y, 4, 1, '#ffffdf')
            box(x, y - 2, 1, 5, '#fffad5')
          }
        }
      }
    const late = STEP * (1 - between())
    for (const f of fliers) {
      if (!f.at) continue
      let x = f.at.x + Math.sin(f.k) * 9,
        y = f.at.y - 5 - (f.k % 5),
        // At rest its wings open and close slowly, and flick on a note of the tune (src/stir).
        flap = clamp(Math.sin(clock * 3 + f.k) + 1.6 * stir.move('wing', Math.round(f.k * 613), 0.7), -1, 1)
      if (f.to) {
        // In flight it is drawn where it has flown to, lifted in an arc between the two flowers.
        x += f.x - f.vx * late - f.at.x + Math.sin(clock * 5 + f.k) * 4
        y += f.y - f.vy * late - f.at.y - Math.sin(Math.PI * f.p) * 16 + Math.cos(clock * 7 + f.k) * 3
        flap = Math.sin(clock * (f.bee ? 40 : 13) + f.k)
      }
      if (!visible({ x, y })) continue
      if (f.bee) {
        box(x - 1, y, 4, 2, '#3a2a2c')
        box(x, y, 1, 2, f.c)
        box(x + 2, y, 1, 2, f.c)
        if (flap > -0.3) box(x, y - 1, 2, 1, '#ffffffcc')
      } else {
        const w = 2 + flap
        line(x, y, x + 1, y + 2, '#512c48')
        box(x - w, y - 1, w, 3, f.c)
        box(x + 1, y - 1, w, 3, f.c)
        box(x - w, y - 1, w, 1, '#fff8e1')
      }
    }
    // Wind streaks, falling leaves and seeds, lit by the hour with the rest of the scene.
    events.play?.air(ctx, penv)
    ctx.restore()

    // Cloud shadows cross the ground the way the wind is blowing.
    if (sky.daylight && weather.cloud === 'cumulus') {
      const n = Math.round(clamp(weather.cover / 0.5, 0, 1) * clouds.length)
      // A shade deeper while the held chord is at its fullest (src/stir).
      ctx.globalAlpha = (0.2 + 0.035 * stir.level('pad')) * (1 - dark)
      for (const c of clouds.slice(0, n)) {
        const w = c.art.width * c.size,
          h = c.art.height * c.size
        const x = ((((c.x + drift.x - cam.x) % 1300) + 1300) % 1300) - w,
          y = ((((c.y + drift.y - cam.y) % 1000) + 1000) % 1000) - h
        if (x < W && y < H) ctx.drawImage(c.art, Math.round(x), Math.round(y), w, h)
      }
      ctx.globalAlpha = 1
    }
    if (snow) {
      // Flakes drift down slowly, about a metre a second, and sway as they come.
      const n = Math.round(clamp(40 + weather.rain * 14, 0, 220))
      for (let i = 0; i < n; i++) {
        const fall = 20 + (i % 5) * 7,
          y = (i * 53.7 + clock * fall) % (H + 10),
          x =
            (((i * 71.3 + Math.sin(clock * 0.9 + i) * 6 + gust.x * weather.windSpeed * y * 0.15) % W) + W) % W
        // A flake here and there turns and catches the light on a note (src/stir).
        const turn = stir.glow('fall', i + 3001, 0.75) > 0.4
        box(x, y, i % 4 && !turn ? 1 : 2, i % 4 && !turn ? 1 : 2, i % 3 && !turn ? '#f6faffcc' : '#ffffff')
      }
    } else if (weather.rain) {
      // Drops fall at about 7 m/s, so a wind of 7 m/s tilts them 45 degrees.
      // What tilts them is the open wind they have fallen through all the way down, over the whole valley alike: not
      // the gust or the shelter where the hero stands.
      const slant = clamp((downwind(breeze.windFrom).x * breeze.windSpeed) / 7, -1.3, 1.3),
        n = Math.round(clamp(40 + weather.rain * 16, 0, 340)),
        len = 9 + weather.rain * 0.5
      for (let i = 0; i < n; i++) {
        const fall = 230 + (i % 7) * 22,
          y = (i * 97.3 + clock * fall) % (H + 30),
          x = ((((i * 61.7 + y * slant) % (W + 60)) + W + 60) % (W + 60)) - 30
        // Three short steps make a slanted streak that stays crisp at pixel size.
        for (let k = 0; k < 3; k++)
          box(
            x - (slant * len * k) / 3,
            y - (len * (k + 1)) / 3,
            1,
            len / 3 + 1,
            k ? '#e6f1fb8c' : '#f4f9ffb8',
          )
        if (i % 3 === 0) {
          // Where a drop lands it throws up a tiny splash.
          const a = Math.floor(clock * 7 + i),
            px = (a * 73.1 + i * 31) % W,
            py = (a * 41.7 + i * 57) % H
          box(px - 1, py, 3, 1, '#eaf4fb99')
          box(px, py - 1, 1, 1, '#ffffffaa')
        }
      }
      // The drops the music plays are seen to land (src/stir).
      drops(ctx, W, H)
    }
    // The light of the hour: blue and dim at night, warm when the Sun is low, grey under cloud.
    if (grey > 0.01) {
      ctx.globalCompositeOperation = 'saturation'
      ctx.globalAlpha = Math.min(1, grey)
      ctx.fillStyle = '#808080'
      ctx.fillRect(0, 0, W, H)
      ctx.globalAlpha = 1
    }
    if (tint.some((c) => c < 0.995)) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = `rgb(${tint.map((c) => Math.round(c * 255)).join(',')})`
      ctx.fillRect(0, 0, W, H)
    }
    ctx.globalCompositeOperation = 'source-over'
    if (haze > 0.004) {
      // The same low Sun lights the air itself, a thin gold haze over everything.
      ctx.fillStyle = `rgba(255,176,96,${haze.toFixed(3)})`
      ctx.fillRect(0, 0, W, H)
    }
    // The light itself lifts a very little each time the chord changes (src/stir).
    breath(ctx, W, H, light)
    ctx.save()
    ctx.translate(-cam.x, -cam.y)
    const house = where.get(cottageId)
    if (dark > 0.05 && house && visible(house)) {
      // Lamps are lit in the cottage after dusk: its windows keep their own warm colour while the valley
      // dims.
      const left = home.x - 60,
        top = home.y - 104
      // A window is not repainted where the hero or the companion stands in front of the cottage.
      const hides = (x: number, y: number, w: number, h: number) =>
        [hero, partner].some(
          (m) =>
            m.y >= house.y &&
            m.x + 17 > left + x - 4 &&
            m.x - 17 < left + x + w + 4 &&
            m.y > top + y - 4 &&
            m.y - 40 < top + y + h + 4,
        )
      ctx.globalAlpha = dark
      const panes = [
        [84, 41, 5, 5],
        [36, 58, 5, 5],
        [76, 75, 10, 11],
        [96, 77, 5, 5],
        [56, 81, 5, 5],
      ]
      for (const [x, y, w, h] of panes)
        if (!hides(x, y, w, h)) ctx.drawImage(house.art, x, y, w, h, left + x, top + y, w, h)
      ctx.globalCompositeOperation = 'lighter'
      for (const [i, [x, y, r]] of [
        [86, 43, 20],
        [38, 60, 20],
        [81, 80, 34],
        [98, 79, 20],
        [58, 83, 16],
      ].entries())
        if (!hides(panes[i][0], panes[i][1], panes[i][2], panes[i][3])) {
          // Firelight behind each pane: a little brighter on a note it answers (src/stir).
          ctx.globalAlpha = dark * (0.84 + 0.16 * stir.glow('flame', 700 + i, 0.45))
          ctx.drawImage(glow, left + x - r, top + y - r, r * 2, r * 2)
        }
      ctx.globalAlpha = dark * (0.41 + 0.06 * stir.level('pad'))
      ctx.drawImage(glow, home.x - 34, home.y - 6, 116, 30)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
    }
    // The air glitters on the tune when there is light worth catching: a low gold Sun, a wet or dewy morning, a
    // clear moonlit night, a wonder in view. It gathers round whatever the companion is sitting by (src/stir).
    glimmer(
      ctx,
      { x: cam.x, y: cam.y, w: W, h: H },
      placeAt(hero) === 'echo-cave'
        ? 0
        : Math.min(1, haze * 9) * 0.5 +
            sparkle * 0.45 +
            (dark > 0.6 ? 0.5 * moonlight + 0.18 * (1 - weather.cover) : 0) +
            (inView.size ? 0.3 : 0),
      light,
      notice ? { x: notice.at.x, y: notice.at.y, pull: 1 } : undefined,
    )
    // In the cave the lantern finds wet rock, and it glints with each note and again with its echoes (src/stir).
    if (placeAt(hero) === 'echo-cave') cave(ctx, PLACES['echo-cave'])
    ctx.restore()
    if (weather.fog) {
      // Fog is cloud at ground level: the farther away a thing is, the more droplets hide it.
      const cx = hero.x - cam.x,
        cy = hero.y - cam.y - 12,
        mist = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(W, H) * 0.62)
      // Fog only scatters the light there is, so it is as dim and as blue as the hour.
      const pale = [226, 233, 236].map((c, i) => Math.round(c * (0.35 + 0.65 * tint[i]))).join(',')
      mist.addColorStop(0, `rgba(${pale},0.1)`)
      mist.addColorStop(0.5, `rgba(${pale},0.5)`)
      mist.addColorStop(1, `rgba(${pale},0.74)`)
      ctx.fillStyle = mist
      ctx.fillRect(0, 0, W, H)
    }
    skyWonders(W, H)
    if (reveal?.id === 'luna') {
      // Horolune comes on a clear night: a soft moonlit glow gathers over the ring as it falls, then fades.
      const u = clamp(reveal.age / REVEAL_SECONDS, 0, 1),
        a = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.55,
        gx = reveal.spot.x - cam.x,
        gy = reveal.spot.y - cam.y - 20,
        glowing = ctx.createRadialGradient(gx, gy, 4, gx, gy, 120)
      glowing.addColorStop(0, `rgba(214,226,255,${a.toFixed(3)})`)
      glowing.addColorStop(0.45, `rgba(170,190,255,${(a * 0.35).toFixed(3)})`)
      glowing.addColorStop(1, 'rgba(150,170,255,0)')
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = glowing
      ctx.fillRect(gx - 120, gy - 120, 240, 240)
      ctx.globalCompositeOperation = 'source-over'
    }
    if (weather.thunder && !still) {
      // A stroke of lightning every few seconds: two quick flickers, then dark again.
      const slot = Math.floor(clock / 6),
        due = slot * 6 + 1 + ((slot * 7919) % 400) / 100
      // The stroke waits, at most a second, for the next beat of the music to fall on (src/stir).
      if (strike.slot !== slot && clock >= due) {
        const beat = stir.beat()
        if (beat.bar < 0 || beat.pulse < 0.14 || clock > due + 1) strike = { slot, at: clock }
      }
      const dt = strike.slot === slot ? clock - strike.at : -1
      const flash =
        dt < 0 || dt > 0.5 ? 0 : dt < 0.07 ? 1 : dt < 0.15 ? 0.15 : dt < 0.22 ? 0.75 : 1.5 - dt * 3
      if (flash > 0 && (slot * 31) % 5 < 3) {
        ctx.fillStyle = `rgba(240,244,255,${(0.6 * flash).toFixed(2)})`
        ctx.fillRect(0, 0, W, H)
      }
    }

    ctx.save()
    ctx.translate(-cam.x, -cam.y)
    labels = []
    /** Where the last label was drawn (it may have moved off the hero or in from an edge), for its tap area. */
    let labelAt = { x: 0, y: 0 }
    // On a phone the names are a size larger: they are read at arm's length and tapped with a thumb.
    const more = canvas.width < 420 ? 3 : 0
    /** The last label is a button too. */
    const chip = (w: number, act: () => void): Chip => ({ x: labelAt.x, y: labelAt.y - 3.5 - more / 2, w, h: 17 + more, act })
    const kin = companionHere() ? [partner] : [],
      friends = tailHere() ? tail.line : []
    /** Where the label goes that belongs at a place, by the one rule for all of them (src/play/names.ts). */
    function labelSpot(x: number, y: number, text: string, first?: { x: number; y: number; w: number }) {
      ctx.font = `${14 + more}px "Jersey 10", monospace`
      const w = Math.ceil(ctx.measureText(text).width) + 14
      // Always inside the picture: a label near the edge slides in instead of being cut off.
      x = Math.min(cam.x + W - w / 2 - 2, Math.max(cam.x + w / 2 + 2, x))
      const top = cam.y + 14 + more,
        bottom = cam.y + H - 8,
        spot = { x, y, w, more, hero, kin, line: friends, under: (box: { x: number; y: number; w: number; h: number }) => events.play?.under(box, penv) }
      y = first ? secondSpot({ ...spot, first, top, bottom }) : Math.min(bottom, Math.max(top, nameSpot(spot)))
      return { x, y, w }
    }
    // While the child sits and touches nothing the names go with the buttons. E does the same as ever.
    const legible = 1 - (events.play?.wordless ?? 0)
    faint = unseen(legible)
    function label(atX: number, atY: number, text: string, quiet = false, pressed = false, first?: { x: number; y: number; w: number }) {
      const spot = labelSpot(atX, atY, text, first),
        { x, w } = spot,
        foot = { x: atX, y: atY + 5 }
      let { y } = spot
      labelAt = { x, y }
      if (legible <= 0) return w
      labels.push(text)
      ctx.globalAlpha = legible
      // A name that had to move keeps hold of its owner by a thread.
      if (foot.y - y > 12 || Math.abs(foot.x - x) > w / 2) {
        const sx = Math.max(x - w / 2 + 4, Math.min(x + w / 2 - 5, foot.x))
        line(sx, y + 5, foot.x, foot.y, '#202b43')
        box(foot.x - 1, foot.y - 1, 3, 3, '#202b43')
      } else if (y - 12 - more > foot.y + 4) {
        const sx = Math.max(x - w / 2 + 4, Math.min(x + w / 2 - 5, foot.x))
        line(sx, y - 12 - more, foot.x, foot.y, '#202b43')
        box(foot.x - 1, foot.y - 1, 3, 3, '#202b43')
      }
      if (pressed) y += 1
      box(x - w / 2, y - 12 - more, w, 17 + more, quiet ? '#202b43c8' : '#202b43')
      box(x - w / 2 + 1, y - 11 - more, w - 2, 15 + more, pressed ? '#1b2439' : quiet ? '#344261a8' : '#344261')
      ctx.fillStyle = quiet ? '#e9e6d2' : '#fffae1'
      ctx.textAlign = 'center'
      ctx.fillText(text, x, y + 1)
      ctx.globalAlpha = 1
      return w
    }
    const above = (s: Specimen) => {
      const p = where.get(s.id)
      if (!p) return { x: s.x, y: s.y - 30 }
      const h = p.art.height * p.scale
      return { x: s.x, y: p.y - (s.kind === 'tree' ? h * 0.6 : h + 3) - 6 }
    }
    // A card or a modal on top owns the screen: world labels and prompt chips wait underneath it.
    const covered = events.paused()
    // Names that hover under a mouse left where it was stay quiet for a few seconds after a card or the creator closes.
    if (covered) hoverQuiet = wall + 3
    // The join's celebration is the child's moment too: no name labels on top of it.
    // The name of what the hand means goes straight to it while the hero is on the way.
    const labelsOff = !!scene || !!ceremony || covered || !!events.moment?.active || document.body.classList.contains('celebrating') || document.body.classList.contains('asking') || !!events.play?.glad()
    // A name would cover the breath, or the way a throw is about to go, or the kin's own words.
    const busy = !!events.play?.working || !!events.play?.talking
    // Nor may one lie over a kin at a show of its own, or over the picture it is thinking. A tap there is for the kin.
    const thinking = companionHere() && !!events.play?.atShow,
      onThought = (p: Point, text: string) => {
        if (!thinking) return false
        const { x, y, w } = labelSpot(p.x, p.y, text)
        return Math.abs(x - partner.x) < w / 2 + 25 && y - 12 < partner.y + 3 && y + 5 > partner.y - 80
      }
    // One name at a time: what is under a finger or the mouse, or else what the hand would act on.
    const pressed = pressing(),
      press: ReturnType<typeof under> = pressed ? litAt(toWorld(pressed), pressed.on) : {},
      moused: ReturnType<typeof under> = wall >= hoverQuiet ? pointed() : {},
      seenT = press.t ?? moused.t,
      seenS = press.s ?? moused.s,
      other = !!press.t || !!press.s || !!press.th || !!moused.t || !!moused.th || (!!moused.s && moused.s !== nearSpec)
    if (labelsOff || busy) {
      // No name labels while a fight is on, a moment is on, a companion changes, a card is open or the hands are at work.
    } else if (seenT) labelTarget(seenT)
    else if (seenS && other) {
      const p = above(seenS),
        name = specimenName(living, seenS)
      if (!onThought(p, name)) label(p.x, p.y, name)
    }
    function labelTarget(t: Target) {
      const familiar = g.team.some((m) => m.id === t.id)
      label(t.x, t.y - (t.id === 'airship' ? 66 : t.id === 'home' ? 92 : t.id === 'sign' ? 31 : 43), familiar ? 'Practice · ' + nameOf(t) : nameOf(t))
    }
    if (!labelsOff) for (const mark of marks) mark()
    events.beacons?.top(ctx, momentEnv(), wild.filter((p) => shownWild.has(p) && (gone.get(p) ?? 0) <= playSeconds && !events.moment?.hides(p.id)))
    if (events.moment?.shown) events.moment.top(ctx, momentEnv())
    if (scene) {
      // The plates and the moves play over the lit scene.
      drawOverlay(ctx, scene, still)
      events.battle!.fx.draw(ctx, fxEnv())
    }
    events.play?.top(ctx, penv, companionHere() ? head : undefined)
    prompt = undefined
    const thing = labelsOff || busy ? undefined : (press.th ?? moused.th ?? (other ? undefined : nearThing)),
      going = !!now?.going,
      down = pressed?.chip === 'chip',
      // Something for the hands: a clock to pick, a breath to blow, a pebble to take up, to throw or to let fall.
      forHands = now && !now.th && (now.act === 'blow' || now.act === 'throw' || now.act === 'pick' || now.act === 'take') ? now.act : undefined,
      handy = labelsOff || busy || going || other || !forHands ? undefined : events.play?.prompt(penv, forHands)
    if (labelsOff || busy) {
      // nothing
    } else if (handy) {
      // The picture over the kin's head comes first. The key does the same as ever.
      if (!onThought(handy, handy.text)) {
        prompt = chip(label(handy.x, handy.y, handy.text, false, down), handy.act)
        const { also } = handy
        // Two buttons never lie on each other: the second one knows where the first one is.
        if (also) prompt.also = chip(label(also.x, also.y, also.text, false, pressed?.chip === 'also', { ...labelAt, w: prompt.w }), also.act)
      }
    } else if (thing) {
      const p = { x: thing.x, y: thing.y - (thing.kind === 'sign' ? 34 : 22) },
        w = onThought(p, thingName(thing)) ? 0 : label(p.x, p.y, thingName(thing), false, down),
        th = thing
      if (w && th === nearThing && !going && !other) prompt = chip(w, () => use(th, true))
    } else if (other) {
      // The name is up already.
    } else if (near && (going || near.id === 'airship') && !(near.id === 'site')) {
      if (visible(near)) labelTarget(near)
    } else if (nearSpec && (going ? visible(nearSpec) : !(nearSpec.kind === 'flower' && events.play && events.play.sinceBlow(wall) < 4))) {
      // (Just after a blow the seeds are what there is to look at, not the name of the plant they came from.)
      const p = above(nearSpec),
        w = onThought(p, specimenName(living, nearSpec)) ? 0 : label(p.x, p.y, specimenName(living, nearSpec), false, down),
        s = nearSpec
      if (w && !going) prompt = chip(w, () => events.inspect(s))
    }
    // The companion's thought bubble: an icon of what it noticed, never words.
    if (notice && notice.age < NOTICE_LIFE && companionHere())
      drawNotice(ctx, { x: partner.x + 6, y: head - 2, icon: notice.icon, age: notice.age, life: NOTICE_LIFE, scale: 2 }, wall)
    ctx.restore()
    // The evolution ceremony's light, over everything: it dims the world, gathers, flashes and rains confetti.
    if (ceremony)
      drawCeremony(ctx, {
        id: ceremony.id,
        age: ceremony.age,
        reduced: still,
        leaving: ceremony.leaving,
        zoom: zoomAt(ceremony.age, still, canvas.width < 520 ? 1.6 : 2),
        x: ceremony.spot.x - cam.x,
        y: ceremony.spot.y - cam.y,
        W,
        H,
        motes: ceremony.motes,
      })
  }
  const thingName = (th: Thing) => (th.kind === 'instrument' ? instruments[th.id].name : ALPHA ? SIGN_WORDS[th.id] : signLabel(g, th.id))
  /** A companion that follows or stands looks at what it has noticed, or where the child just pointed, or at the child. */
  const looksEast = (x: number) => (notice ? notice.s.x > x : wall < lookUntil ? lookFlip : x < hero.x)
  /**
   * The picture of the explorer: in stride, standing, or down on the ground. Sitting with a friend at their side they
   * turn round to us, so that both faces are seen: nobody sits with their back to a friend.
   */
  function heroArt() {
    if (walking) return explorer(facing, [1, 0, 2, 0][Math.floor(step) % 4])
    if ((events.play?.resting ?? 'up') === 'up') return explorer(facing, 0)
    return explorer(distance(partner, hero) < 40 ? 'down' : facing, SITTING)
  }
  /** What play needs to know about the valley this frame. */
  function playEnv(blunt = false): PlayEnv {
    const page = document.body.classList,
      looked = !!notice || !!events.aloud?.() || page.contains('celebrating'),
      sketched = page.contains('asking')
    return {
      finger: blunt ? FINGER_PX / 2 / cssNow() : 0,
      hero,
      moving: walking,
      facing,
      sky,
      wall,
      sim: simTime(physStep),
      fields,
      log: facts,
      cam,
      w: canvas.width,
      h: canvas.height,
      wet,
      dewy,
      reduced: events.reduced(),
      // While the child steers, or there is a way still to go, the hero looks where it walks. Once it has arrived the
      // hands turn it, also in the last slide before it stands.
      turn: (d) => {
        if (!steered()) face(d.x, d.y)
      },
      open: (x, y) => paths.walkable(x, y) && !water(x, y),
      clear: seenHere,
      cover: coverHere,
      veiled: (x, y) => [sign, ...sites, ...things].some((q) => q.y > y && q.y < y + 32 && Math.abs(q.x - x) < 26),
      marked: (x, y) => [sign, ...sites, ...things].some((q) => Math.hypot(q.x - x, (q.y - y) * 1.3) < 20),
      lead: companionHere() && !fighting() ? g.lead : undefined,
      partner,
      partnerVel,
      partnerFace: looksEast(partner.x) ? 1 : -1,
      evolved: companionHere() && shownEvolved(active(g), g),
      hold: fighting() || !!events.moment?.active || !!ceremony || !!shot || !!reveal,
      late: STEP * (1 - between()),
      noticing: looked || sketched,
      sketched: sketched && !looked,
      asked: !!events.aloud?.(),
      reading: !!document.getElementById('notice')?.textContent,
      roof: roof(),
      ground: showGround,
    }
  }
  function momentEnv(): ViewEnv {
    return { cam, w: canvas.width, h: canvas.height, css: canvas.clientHeight / canvas.height || 1, wall, reduced: events.reduced() }
  }
  /** What the sky and the land are doing, for the battle's animations to follow. */
  function fxEnv(): FxEnv {
    const w = sky.weather,
      az = sky.sun.azimuth * RAD,
      h = (x: number, y: number) => altitudeAt('valley', x, y)
    return {
      sun: { x: Math.sin(az), y: -Math.cos(az) },
      sunUp: sky.sun.elevation > 0,
      wind: { x: -Math.sin(w.windFrom * RAD), y: Math.cos(w.windFrom * RAD) },
      windSpeed: w.windSpeed,
      stormy: w.thunder,
      wet: w.rain > 0 || wet > 0.3,
      night: sky.sun.elevation < -4,
      downhill: (p) => {
        const gx = h(p.x + 6, p.y) - h(p.x - 6, p.y),
          gy = h(p.x, p.y + 6) - h(p.x, p.y - 6),
          d = Math.hypot(gx, gy)
        return d < 0.05 ? { x: 0, y: 0 } : { x: -gx / d, y: -gy / d }
      },
      reduced: events.reduced(),
      // The hour's light, eased halfway to white: effects sit in the scene without going dim as the evening does.
      light: tint.map((c) => 1 - (1 - c) * 0.5) as [number, number, number],
      view: {
        x0: cam.x,
        y0: cam.y,
        x1: cam.x + canvas.width,
        y1: cam.y + (events.battle ? canvas.height - events.battle.inset() / (canvas.clientHeight / canvas.height || 1) : canvas.height),
      },
    }
  }
  // ---------- the physics clock and the fields ----------

  // Physics runs in whole fixed steps on its own clock (src/physics/step.ts), however long a drawn frame takes.
  const physStep = stepper()
  /** The wind as it blows now: the almanac's, eased from one minute to the next, with its gusts carried along. */
  const breeze = breezeOf(sky.weather)
  /** What bodies measured as it happened. Short lived, never saved. */
  const facts = eventLog()
  const rockSpecs = specimensOf('valley').filter((s) => s.kind === 'rock'),
    treeSpecs = specimensOf('valley').filter((s) => s.kind === 'tree')
  /** The trees as things that break the wind, for the day of the year it is. */
  let treeShelter: Shelter[] = [],
    /** And the rocks with them. */
    allShelter: Shelter[] = []
  // Sunlit rock warms the air over it. A rock's patch is a little wider than the rock itself.
  const rockPatches: (Patch & { readonly top?: number })[] = rockSpecs.map((s) => ({
    x: s.x,
    y: s.y,
    r: (s.block?.rx ?? 10) + 6,
    surface: 'rock',
    /** How far up the screen its top is drawn, for a kin that lies on it. */
    get top() {
      const p = where.get(s.id)
      return p && p.art.height * p.scale * 0.7
    },
  }))
  // What breaks the wind: trees and rocks. A tree's crown is as wide as the ground it blocks and as tall as the
  // tree was measured. A rock has no measured height, so it counts as half as tall as it is wide. A tree in leaf
  // lets about a third of the wind through and a bare one about two thirds. The leaves change with the day of
  // the year, so the index is made again when the day changes.
  let shelterDay = -1,
    shelterNow: ShelterIndex = shelterIndex([])
  function shelters(): ShelterIndex {
    if (sky.dayOfYear === shelterDay) return shelterNow
    shelterDay = sky.dayOfYear
    const list: Shelter[] = []
    for (const s of treeSpecs) {
      const h = s.tree?.height ?? 8
      list.push({
        x: s.x,
        y: s.y,
        r: s.block?.rx ?? 0.4 * h,
        h,
        porosity: leafState(s.taxon, sky.dayOfYear, s.seed).leaf >= 0.5 ? 0.35 : 0.7,
      })
    }
    treeShelter = list.slice()
    for (const s of rockSpecs) {
      const r = s.block?.rx ?? 10
      list.push({ x: s.x, y: s.y, r, h: r / MAP, porosity: 0 })
    }
    allShelter = list
    return (shelterNow = shelterIndex(list))
  }
  /** What the companion can try things out at, and how it gets there on foot. */
  const showGround: ShowGround = {
    get trees() {
      shelters()
      return treeShelter
    },
    rocks: rockPatches,
    get shelter() {
      shelters()
      return allShelter
    },
    curve: bend,
    // The cottage and the moored airship are no specimens, so `seenHere` does not know of them.
    clear: (x, y, low) =>
      seenHere(x, y, low) &&
      ![
        { x: home.x, y: home.y, wide: 66, tall: 120 },
        { ...mooring, wide: 42, tall: 66 },
      ].some((b) => Math.abs(x - b.x) < b.wide && y < b.y && y > b.y - b.tall),
    route: (from, to) => paths.route(from, to),
    ahead: (clock) => {
      // The breeze as it will be: the wind there is now, with its gusts carried on by as long as the look ahead is.
      const then = { ...breeze }
      return fieldsOf(
        sources(clock, () => {
          then.windFrom = breeze.windFrom
          then.windSpeed = breeze.windSpeed
          then.travel = breeze.travel + breeze.windSpeed * DRIFT * BAND_PACE * (clock() - simTime(physStep))
          return then
        }),
      )
    },
  }
  /** How far down the view the page's own things at the top of the screen reach, in drawn units. */
  const roof = () => 64 / (canvas.clientHeight / canvas.height || 1)
  /** What the air, the water and the ground are read from, by a clock and the breeze it goes with. */
  const sources = (sim: () => number, breezeThen: () => Breeze): FieldSources => ({
    seed: living.seed,
    sim,
    minute: () => living.t,
    breeze: breezeThen,
    airC: () => airC,
    wet: () => wet,
    white: () => white,
    riverFactor: () => flow,
    // Water runs on under the bridges, so a thing on the water floats through.
    water,
    walkable: (x, y) => paths.walkable(x, y),
    heightAt,
    onPath: (x, y) => trailDistance(x, y, 26) < 26,
    river: { centre: river, half: riverWidth, curvature: bend, runs: (y) => y >= RIVER_HEAD.y },
    patches: rockPatches,
    get shelters() {
      return shelters()
    },
  })
  // What comes down on a bridge lands on its planks. What floats goes on underneath.
  const fields = Object.assign(fieldsOf(sources(() => simTime(physStep), () => breeze)), { deck: onBridge })

  /** The valley's own slow movers, for one physics step. Held still when motion is reduced. */
  function ambient(dt: number) {
    // The waterwheel turns faster when the river runs high after rain, and takes a moment to pick up or lose speed.
    // It settles on the rate of the wheel-turns reading (6 a minute at factor 1), so the eye and the count agree.
    wheelOmega = wheelStep(wheelOmega >= 0 ? wheelOmega : (wheelRpm(flow) * Math.PI * 2) / 60, wheelRpm(flow), dt)
    if (events.reduced()) return
    clock += dt
    // Each glint rides the river's own current in its lane, drawn at 22 world units a second for each metre a
    // second, the same scale as everything else that floats.
    for (const q of glints) {
      const c = fields.current(river(q.y) + q.side * (riverWidth(q.y) - 7), q.y)
      if (c && c.y > 0) q.y += c.y * WATER * dt
      // Above the foot of the falls there is no river to ride: it starts again there.
      else q.y = RIVER_HEAD.y + rand(20)
      if (q.y > halfH + 20) q.y -= span
    }
    // Cloud shadows cover two world units (one metre) a second for each metre a second of wind.
    // They surge and ebb once a bar (src/stir). Over a whole bar it comes to nothing, so the wind's speed
    // can still be read off them.
    const bar = stir.beat()
    const push = sky.weather.windSpeed * 2 * dt * (bar.bar < 0 ? 1 : 1 + 0.6 * Math.cos(2 * Math.PI * bar.phase))
    drift.x -= Math.sin(sky.weather.windFrom * RAD) * push
    drift.y += Math.cos(sky.weather.windFrom * RAD) * push
    flutter(dt)
    wander(dt)
    wheel += wheelOmega * dt
  }

  function frame(ms: number) {
    const real = Math.min(0.25, (ms - last) / 1000),
      dt = Math.min(0.035, real)
    last = ms
    try {
      runFrame(real, dt)
    } finally {
      requestAnimationFrame(frame)
    }
  }
  /** The rest of the ground is painted a little at a time, nearest the hero first, then the pictures of specimens out of view. */
  function paintAhead(ms = 5) {
    if (!groundDone) groundDone = ground.idle(season, hero, ms)
    else if (warmed < placed.length) {
      const until = performance.now() + 4
      while (warmed < placed.length && performance.now() < until) void placed[warmed++].art
    }
  }
  /** One drawn frame. `real` is the seconds since the last one; `dt` is the same, capped, for easing the picture. */
  function runFrame(real: number, dt: number) {
    followFinger()
    // With a card or a page open the child is at something.
    if (events.paused()) events.play?.stirred()
    if (!events.paused()) {
      resting = false
      // One second of walking the world is one game minute.
      owed += real * MINUTES_PER_SECOND
      if (owed >= 1) {
        const minutes = Math.floor(owed)
        owed -= minutes
        events.tick(minutes)
      }
      look()
      wall += real
      playSeconds += real
      if ((tock -= real) <= 0) {
        tock += 1
        everySecond()
      }
      if (notice && (notice.age += real) > NOTICE_LISTEN) notice = undefined
      if (reveal) reveal.age += real
      if (shot && (shot.age += real) >= shot.keys[shot.keys.length - 1].t) {
        const done = shot.done
        shot = undefined
        done?.()
      }
      // Light changes ease in, so a cloud crossing the Sun does not snap the picture.
      const ease = Math.min(1, dt * 2.5)
      tint = tint.map((c, i) => c + (target.tint[i] - c) * ease)
      grey += (target.grey - grey) * ease
      shadow += (target.shadow - shadow) * ease
      haze += (target.haze - haze) * ease
      events.battle?.update(Math.min(real, 0.1), fxEnv())
      events.moment?.update(real, momentEnv())
      events.beacons?.update(momentEnv())
      runCeremony(real)
      // Everything that moves goes in whole fixed steps: none, one or a few for this frame.
      for (let i = advance(physStep, real); i > 0; i--) {
        stepBreeze(breeze, sky.weather, STEP, windJump)
        windJump = false
        ambient(STEP)
        update(STEP)
        tendLeaving(STEP)
        events.play?.step(STEP, playEnv())
        fields.tidy()
      }
      events.play?.update(real, playEnv())
      events.frame?.(walking, Math.min(real, 0.25), walking ? treading() : undefined, hopper())
      // Light and shade, for the music, a few times a second.
      if (events.light && (lightSaid += real) > 0.25) {
        lightSaid = 0
        events.light(sunlit())
      }
      draw()
      paintAhead()
      return
    }
    // A card is open over the world, and physics stands still. The painting goes on behind it, so that the map is ready
    // when it is asked for.
    if (!fighting()) paintAhead(12)
    if (!resting) rest()
    resting = true
    if (ceremony) {
      // The ceremony's light and confetti play on behind it.
      wall += real
      if (!events.reduced()) clock += dt
      runCeremony(real)
      snapCam()
      draw()
    } else if (!fighting() && !shot && !events.reduced() && distance(view, camera()) > 0) {
      // The view was still coming up behind a walking hero: it comes to rest now, and not when the card is closed.
      view = viewWas = ride(camera(), dt)
      draw()
    }
  }
  /** A card has stopped the world and the hero stands still for it. */
  let resting = false
  let groundDone = false,
    warmed = 0
  /** The six-second slot whose lightning has struck, and when on the world's clock. */
  let strike = { slot: -1, at: 0 }
  /** Rebuilds what depends on the date: sprites, the season's ground and the map picture. */
  function refresh() {
    dressed = ''
    look(true)
    groundDone = false
    draw()
  }
  look(true)
  // A friend who was there before is somewhere about, and comes to meet the child.
  if (companionHere()) {
    const from = events.play?.arrive(playEnv())
    if (from) {
      Object.assign(partner, from)
      Object.assign(lastPartner, from)
    }
  }
  everySecond()
  flutter(0)
  draw()
  performance.mark('world:first-frame')
  requestAnimationFrame(frame)
  window.addEventListener('blur', stop)
  const api = {
    stop,
    /** The child gives the sleeping airship a push: it stirs. Gives back how many times it has been pushed lately. */
    nudgeShip() {
      shipPush = { n: wall - shipPush.at < 20 ? shipPush.n + 1 : 1, at: wall }
      events.play?.say('creak')
      return shipPush.n
    },
    /** Gives up the walk the hero is on. A held key or a leading finger still moves them. */
    halt,
    keyboard,
    walkTo,
    /** Walks to a specimen to look at it through the lens on arrival (the field book's "walk there"). */
    walkToLook(s: Specimen) {
      lookFor = s.id
      walkTo(s, s)
    },
    /** For tests: the specimen the hero has just touched, whose next reach opens the lens. */
    /** What is lit now, and the names on the screen (dev and tests). */
    get lit() {
      const a = aimedAt()
      const { x, y, w, h } = prompt ?? { x: 0, y: 0, w: 0, h: 0 }
      return { id: a.th?.id ?? a.t?.id ?? a.s?.id ?? a.toy, named: [...labels], chip: prompt && { x, y, w, h } }
    },
    get attending() {
      return nearSpec && attended && touchedNow(nearSpec) ? attended.id : null
    },
    interact,
    /** E has come up: a breath may end, and a wound-up arm lets go. Under a card nothing is thrown: the hand keeps it. */
    interactUp: () => (handsOff() ? events.play?.letGo() : events.play?.interactUp(playEnv())),
    /** Lets fall what is in the hand. False when there is nothing to drop. */
    drop: () => !handsOff() && !!events.play?.drop(playEnv()),
    sight,
    /** The whole valley at half size for the map panel, as far as its ground is painted. */
    get overview() {
      return mapPicture()
    },
    /** False while some of the ground is still to be painted: then `overview` has more to show a little later. */
    get overviewDone() {
      return groundDone
    },
    paths,
    draw,
    refresh,
    /** For tests: what a tap at world point (x, y) would pick (a specimen, target or thing id). */
    pickAt(x: number, y: number) {
      const r = pick({ x, y })
      return r.s?.id ?? r.th?.id ?? r.t?.id
    },
    /** For tests: the stirring signs lying in the world now, with where they are. */
    get signs() {
      return signs.map(({ id, x, y }) => ({ id, x, y, label: signLabel(g, id) }))
    },
    /** For tests: what the lead companion is wondering about now, where it sits, and where it is. */
    get notice() {
      return notice ? { specimen: notice.s.id, at: notice.at, age: notice.age, partner: { ...partner } } : null
    },
    /** For tests: where the camera's top left corner is. */
    get camera() {
      return { ...cam }
    },
    /** For tests: the battle view (state, buttons, tap, move, together). */
    get battle() {
      return events.battle
    },
    /** Puts wild `id` on the nearest open, dry, walkable ground to `near` (playtest games start with one close by). */
    /** The nearest open, dry, walkable spot to `near` (playtest links stand the hero there). */
    openSpot(near: Point): Point | null {
      for (let r = 0; r <= 150; r += 6)
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2,
            x = Math.round(near.x + Math.cos(a) * r),
            y = Math.round(near.y + Math.sin(a) * r)
          if (openHere(x, y)) return { x, y }
        }
      return null
    },
    placeWild(id: Id, near: Point) {
      const w = wild.find((x) => x.id === id)
      if (!w) return null
      let best: Point | undefined
      for (let r = 0; r <= 90 && !best; r += 6)
        for (let k = 0; k < 16 && !best; k++) {
          const a = (k / 16) * Math.PI * 2,
            x = Math.round(near.x + Math.cos(a) * r),
            y = Math.round(near.y + Math.sin(a) * r)
          if (openHere(x, y)) best = { x, y }
        }
      best ??= { x: Math.round(near.x), y: Math.round(near.y) }
      w.x = best.x
      w.y = best.y
      leaving.delete(w)
      const home = roam.get(w)
      if (home) (home.home = { ...best }), (home.to = { ...best })
      return best
    },
    /** The name on the ground that is up, and the friends in the line: what lies over the picture keeps off them. */
    names: (): { x: number; y: number; w: number; h: number }[] => (prompt ? [prompt, ...(prompt.also ? [prompt.also] : [])].map(({ x, y, w, h }) => ({ x: x - w / 2, y: y - h / 2, w, h })) : []),
    /** Where the lead companion stands. */
    partnerAt: (): Point => ({ x: partner.x, y: partner.y }),
    /** For tests: the friends in the line behind the lead. */
    friends: (): { id: Id; x: number; y: number }[] => (tailHere() ? tail.line.map((f) => ({ id: f.id, x: f.x, y: f.y })) : []),
    /** Where a friend who has just joined stands. One that came out nowhere in sight comes from the hero's other side. */
    newcomerAt(id: Id): Point {
      if (id === g.lead) return { x: partner.x, y: partner.y }
      const f = tail.line.find((q) => q.id === id)
      if (f) return { x: f.x, y: f.y }
      const at = this.openSpot({ x: hero.x + (partner.x < hero.x ? 34 : -34), y: hero.y + 6 }) ?? { ...partner }
      tail.start(id, at)
      return at
    },
    /** The hero turns to look at something. */
    look: (p: Point) => {
      const dx = p.x - hero.x,
        dy = p.y - hero.y
      facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
    },
    /** Stands the lead companion at a spot (a kin that has just come over stays where it was). */
    placePartner(p: Point) {
      events.play?.settle(playEnv())
      partner.x = p.x
      partner.y = p.y
      // It stays by the hero for a while before anything else catches its eye.
      notice = undefined
      noticeWait = Math.max(noticeWait, 20)
    },
    /** After a battle is won the wild one has hopped away; it stays out of sight for a while. */
    hideWild(id: Id, seconds = 40) {
      for (const w of wild) if (w.id === id) gone.set(w, playSeconds + seconds)
    },
    /**
     * The wild `id` nearest to `at` has been met and goes its own way: it looks at the hero, and then it walks off until it
     * is out of sight. The companion greets it. With no way out of sight it stays where it is.
     */
    leaveWild(id: Id, at: Point) {
      const w = wild.filter((q) => q.id === id).sort((a, b) => distance(a, at) - distance(b, at))[0],
        now = leaving.get(w)
      if (now && slipping(w)) return
      face(w.x - hero.x, w.y - hero.y)
      if (companionHere()) {
        lookUntil = wall + 1.6
        lookFlip = w.x > partner.x
        pointHop = wall
      }
      // Met again before it has gone, it looks again.
      const way = (now && !now.k.back ? now.k.way : wayOut(w)) ?? []
      // It looks back from the last place where nothing hides any of it yet.
      let turn = 0
      while (turn < way.length && !seenHere(way[way.length - 1 - turn].x, way[way.length - 1 - turn].y)) turn++
      leaving.set(w, { k: leave(w, hero, way, turn), was: { x: w.x, y: w.y }, hid: false })
    },
    /** For tests: the wild ones on their way out of sight or back, and how much of each is behind something (0 to 5). */
    get leaving() {
      return [...leaving].map(([w, { k, hid }]) => ({ id: w.id, x: k.x, y: k.y, face: k.face, looking: looking(k), back: k.back, hid, cover: coverHere(k.x, k.y), seen: visible(k) }))
    },
    /** For tests: the places of the hero, the companion and the wild ones, and the canvas scale (css pixels per world unit). */
    get stage() {
      return {
        hero: { ...hero },
        partner: { x: partner.x, y: partner.y },
        wild: wild.filter((w) => shownWild.has(w)).map((w) => ({ id: w.id, x: w.x, y: w.y })),
        scale: canvas.clientWidth / canvas.width,
        camera: { ...cam },
        size: { w: canvas.width, h: canvas.height },
        /** The name or the word that a tap or E would act on now, by its middle and its size. */
        chip: prompt && { x: prompt.x, y: prompt.y, w: prompt.w, h: prompt.h },
      }
    },
    /** A card has closed. What was learned on it may have given a thing its name, so the button is told anew at once. */
    lookAgain() {
      now = decide()
      tellDoing()
    },
    /** For tests: the wild ones that can be met now. */
    wildHere: () => wild.filter((w) => present(w)).map((w) => ({ id: w.id, x: w.x, y: w.y })),
    /** For tests: where a world point lands on the page, in css pixels. */
    toScreen(p: Point) {
      const r = canvas.getBoundingClientRect()
      return {
        x: r.left + ((p.x - cam.x) * canvas.clientWidth) / canvas.width,
        y: r.top + ((p.y - cam.y) * canvas.clientHeight) / canvas.height,
      }
    },
    /** The hero gives one small hop on the spot. */
    hop() {
      hopEnds = wall + HOP
    },
    /** Wonders in sight count as new again (see `sawWonder`). */
    forgetWonders: () => watch.forget(),
    startCeremony,
    endCeremony,
    hurryCeremony,
    /** For tests: the evolution ceremony playing now (which companion, which phase, how far in), or null. */
    get ceremony() {
      return ceremony
        ? { id: ceremony.id, phase: ceremony.phase, age: ceremony.age, replay: ceremony.replay, ending: ceremony.ending }
        : null
    },
    /** For tests: whether the world is playing a camera move of its own (a reveal or the summit view). */
    get filming() {
      return !!shot
    },
    /** Dev only, for the browser checks: the physics clock, the fields and the measured facts. */
    physics: {
      state() {
        const ground = fields.ground(hero.x, hero.y),
          pools = events.play?.debug.state()
        return {
          tick: physStep.tick,
          sim: simTime(physStep),
          steps: physStep.last,
          hero: { x: hero.x, y: hero.y, vx: heroVel.vx, vy: heroVel.vy, grip: ground.grip, pace: heroPace, facing },
          cam: { x: cam.x, y: cam.y },
          // The last picture: where the hero and the companion were drawn, and how far between two steps.
          drawn: { hero: { ...drawn.hero }, partner: { ...drawn.partner }, between: between() },
          white: { ...white },
          breeze: { ...breeze },
          pools: {
            seeds: pools?.seeds ?? 0,
            floaters: pools?.floaters ?? 0,
            loose: pools?.loose ?? 0,
            jets: fields.jets.length,
            fronts: fields.fronts.length,
            springs: pools?.springs ?? 0,
            tracers: pools?.tracers ?? 0,
          },
        }
      },
      /** Starts one of the companion's own small experiments, whatever has been earned. False when its place is not in reach. */
      show: (id: ShowId) => !!events.play?.show(id, playEnv()),
      /** Has the companion do one of the things it was told, or the before form of it, with all the waiting done. False when its place is not in reach. */
      habit: (id: HabitId) => !!events.play?.habit(id, playEnv()),
      /** Sends a gust front to a spot. */
      gust: (x: number, y: number) => !!events.play?.gust(x, y, playEnv()),
      /** The companion's own day (src/play/day.ts): asks to play, runs its lap, is tired or rested, with no waiting. */
      day: (act: 'ask' | 'proud' | 'tired' | 'rested') => !!events.play?.debug.day(act),
      field(x: number, y: number, z = 1.3) {
        return {
          wind: fields.wind(x, y, z),
          rise: fields.rise(x, y, z),
          current: fields.current(x, y),
          depth: fields.depth(x, y),
          ground: fields.ground(x, y),
        }
      },
      log: () => [...facts.all()],
      /** Puts a loose thing in the world, lying still or already moving. Returns its id. */
      drop: (kind: LooseKind, x: number, y: number, v?: { vx: number; vy: number; vz: number }) =>
        events.play?.debug.drop(kind, x, y, v) ?? 0,
      /** For tests: whether hills change the hero's pace. */
      get feelSlope() {
        return feelSlope
      },
      set feelSlope(on: boolean) {
        feelSlope = !!on
      },
      /** For tests: whether the wind changes the hero's pace. */
      get feelWind() {
        return feelWind
      },
      set feelWind(on: boolean) {
        feelWind = !!on
      },
    },
  }
  // Dev only: browser tests read the world from here (main's own dev hook has no handle on it).
  if (import.meta.env?.DEV) Object.assign(window, { edumonWorld: api })
  return api
}
