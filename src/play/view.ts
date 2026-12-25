/**
 * Play, drawn and run in the valley. The world calls this view the way it calls the moment and beacon views: once a
 * frame to move things on, and at each layer of its drawing. Nothing here opens a card or a panel.
 *
 * What it runs: the wind made visible (streaks, leaning flowers), dandelion clocks that puff when brushed, picked
 * and blown, seeds that ride the real wind and take root where they land, the shy meadow Spriglet, and the lead
 * kin's own play once it has joined.
 */
import { distance, onBridge, water, type Point } from '../land'
import { awaitingEvolution, type Game, type Id } from '../game'
import type { Living, Sky, Specimen } from '../living/types'
import { specimensOf, trailDistance } from '../living/specimens'
import { BEANS_AT } from '../living/reach'
import { creature, KIN_PAD, kinArt, kinReady, PLAIN, type Look } from '../art/creatures'
import { creatureScale } from '../art/curiosity'
import { glowOutline, drawGlint, drawSeed, drawTuft, emoteArt, heldArt, plantArt, PLANT_H, PLANT_W, tuftArt } from '../art/play'
import type { Ctx } from '../art/pixel'
import type { PlaySound } from '../audio'
import { BRUSH, GROWS, REGROW, chooseGust, gustStamp, hash, headOf, sownClock, takesRoot, tidyBlown, wildClocks, type Air } from './clocks'
import { startCheer, stepCheer, type Cheer, type CheerKind } from './cheer'
import { drawSpeech, drawStep, thoughtArt, THOUGHT_H, THOUGHT_W } from '../art/shows'
import { looseArt, drawLoose, dropShadow } from '../art/loose'
import { FIRSTS, type FirstId } from './firsts'
import { noteOvernight, overnight } from './grown'
import { BREATH_ALL, BREATH_IN, BREATH_OUT, breathAt, breathPose, lettingTimes, mouthWay, type Breath } from './breath'
import { pickSpot } from './stand'
import { GLAD, MORE, stepGlad, stroke, twirls, type Glad } from './stroke'
import { GRAIN, answerOf, heardBoth } from './answers'
import { FLOAT_LIFE, stepFloaters, type Floater } from './floats'
import { HAND, STALK, headShed, landingGuess, numbers, release, stepSeeds, type SeedAir } from './seeds'
import { BOLD, BOUND, FETCH_AFTER, FOLLOW, RUN, freshShy, leftAlone, pet, stepShy, type Emote, type Shy } from './shy'
import { createRings } from './rings'
import type { Clock, Ground, Head, Play, Seed } from './types'
import { DRIFT, downwind } from './wind'
import { createShows, type AskRow, type ShowGround } from './show'
import { HAND_UP, SINK_SHOW, SWEEP_AT, createLoose, skim, type LooseThing, type LooseWorld } from './loose'
import { scatter, stir } from '../stir'
import type { ShowId } from '../physics/shows'
import { begin, end, freshCalm, freshSketches, NEW_GAP, mayBeNew, mayBegin, mayNotice, nextSketch, outside, queueSketch, type Calm, type Weight } from './calm'
import { habitKey, type HabitId } from './habits'
import { createLife } from './life'
import { createDay } from './day'
import { UPRIGHT, easePose, isUpright, type Pose } from './kinlife'
import { EAR_Z, GLAD as GLAD_FACE, freshLook, held as holds, lookStep, stanceOf, type LookIn } from './look'
import { freshRest, hushOf, restOf, restStep } from './rest'
import { excessAt } from '../physics/heat'
import type { Explained } from '../field/teach'
import type { EventLog, Fact, FactBy } from '../physics/log'
import { FRONT_MAX, FRONT_PACE, JET_MAX, Z_REF, frontAt, jetAt, meanProfile, type Front, type Jet } from '../physics/air'
import { HEAD_BARE_AT, HEAD_SEEDS, HELD_SEEDS, lettingGo } from '../physics/heads'
import { BREATH_U0, HAND_REACH, breathe, lobTo, throwOf, type Gesture, type Lungs, type Throw } from '../physics/hands'
import type { Decked, LooseKind } from '../physics/bodies'
import type { LitterProbe } from '../physics/litter'
import { AIR, BODY, G_BODY, H as STEP, WATER } from '../physics/units'
import { critStep, hash2, relax, type Spring } from '../physics/num'
import { staticLean, swayHz, swayPool } from '../physics/sway'
import {
  arriveSpeed,
  hopStart,
  hopStep,
  routeWant,
  slideMove,
  stepWalker,
  type Hop,
  type Vel,
  type WalkTune,
} from '../physics/walker'

export interface PlayHooks {
  game: Game & { living: Living; play: Play }
  persist: () => void
  sound: (s: PlaySound, step?: number) => void
  /** The shy kin has come over to the player for good. The caller makes it emerge and join the team. */
  befriended: (id: Id, at: Point) => void
  /** A first time: the caller keeps it and lets its sketch drift into the field book. `very` for the first of a game. */
  first: (id: FirstId, at: Point, very?: boolean) => void
  /**
   * Every frame, for the music: the gust at the hero (0 to 1 across its range), and the shy kin if one is about
   * (its trust, and whether the player is near it and keeping still).
   */
  heard?: (now: { gust: number; shy?: { trust: number; close: boolean } }) => void
  /** The companion says this, for those who listen to the page. Empty when it has stopped. */
  say?: (text: string) => void
  /** It has said a sentence worth hearing again (see `again`). */
  told?: (text: string) => void
  /** A stroke of the child's hand: the last line comes back for whoever did not get to read it. `line`: this one. */
  again?: (line?: string) => void
  /** The companion has begun to wonder about something, with a picture over its head, or has done with it. */
  wondering?: (on: boolean) => void
  /** The companion asks why, with the answers to pick from. Null when the question is gone. */
  choices?: (row: AskRow | null) => void
  /** The child told the companion why something came out as it did. */
  explained?: (entry: Explained) => void
  /** The companion sings the call of its kind. */
  call?: (id: Id) => void
  /** The companion may run to meet the child as the page opens. */
  greets?: () => boolean
  /** The child has sat still with a friend for long enough that the buttons of the page may fade, or no longer does. */
  resting?: (on: boolean) => void
}

/** What the world tells play each frame. */
export interface PlayEnv {
  hero: Point
  moving: boolean
  facing: 'down' | 'up' | 'left' | 'right'
  sky: Sky
  /** Real seconds the world has run, unpaused. */
  wall: number
  /** Seconds on the physics clock: whole fixed steps. Everything the wind moves or leans reads this one. */
  sim: number
  /** The air, the rising air, the water and the ground, for bodies to read. Gust fronts are added to `fronts`. */
  fields: Decked & { fronts?: Front[]; jets?: Jet[] }
  /** What bodies measured as it happened. */
  log: EventLog
  cam: Point
  w: number
  h: number
  /** How wet the ground is from recent rain, and from dew, each 0 to 1. */
  wet: number
  dewy: number
  reduced: boolean
  /** Turns the hero to face this way (an arrow on the ground), when it is standing: a walk has its own way to look. */
  turn?: (dir: Point) => void
  /** Free dry ground. Quick to ask. */
  open: (x: number, y: number) => boolean
  /** Free dry ground that no tree or roof hides from view: where a small animal can stand and be seen. Slower. */
  clear: (x: number, y: number) => boolean
  /** How much of somebody standing there is hidden from view, 0 for nothing. Infinity where nobody can stand. */
  cover?: (x: number, y: number) => number
  /** Whether a flag, a sign or an instrument stands close by: nothing small is strewn at its foot. */
  marked?: (x: number, y: number) => boolean
  /** A kin that stood here would have a flag, a sign or a tool in front of its face. */
  veiled?: (x: number, y: number) => boolean
  /** The lead companion, when it is walking beside the hero. */
  lead?: Id
  partner: Point
  /** How fast it is going, units a second, for whoever takes over its body to go on from. */
  partnerVel?: Vel
  /** Which way it looks while it follows or stands, 1 east and -1 west, and whether it is drawn grown. */
  partnerFace?: 1 | -1
  evolved?: boolean
  /** A moment, a battle or a ceremony has the valley: play waits. */
  hold: boolean
  /** For drawing: how many seconds before the last step this picture falls (0 to one step). See `pose` in world.ts. */
  late?: number
  /** How near a tap must come, in world units, when a finger made it. A mouse is exact: 0. */
  finger?: number
  /** Something else has the companion or the child's eye: a thing it has noticed, its question, a celebration. */
  noticing?: boolean
  /** That is only a first question or a sketch floating up over the valley, and nothing else. */
  sketched?: boolean
  /** The companion asks the child something aloud: the way to answer has to be in sight. */
  asked?: boolean
  /** A note of the page is up. A show already begun goes on under it, but none begins. */
  reading?: boolean
  /** How much of the top of the view the page's own pictures and buttons cover, in drawn units. */
  roof?: number
  /** What the companion can try things out at (src/play/show.ts). */
  ground?: ShowGround
}

/** Somewhere for the hero to walk to, and what to do there. */
export interface PlayWalk {
  walk: Point
  reach: number
  then: () => void
  /** What it is about: where it stands, and its key (a clock's own, or `looseKey` of a loose thing). */
  at?: Point
  key?: string
  /** For a loose thing: what it is. */
  kind?: LooseKind
}

/** Something play stands in the world, sorted in with everything else by how far down the screen its foot is. */
export interface PlayThing extends Point {
  paint: (ctx: Ctx) => void
  /** The picture and its lift off the ground, for a Sun shadow. */
  art?: HTMLCanvasElement
  scale?: number
  flip?: boolean
  lift?: number
}

type MoteKind = 'leaf' | 'dust' | 'glint' | 'ring' | 'fluff' | 'zed' | 'bug' | 'drip' | 'grain' | 'spore' | 'arc'
interface Mote extends Point {
  kind: MoteKind
  h: number
  vx: number
  vy: number
  vh: number
  age: number
  life: number
  c: string
  n: number
}
interface Streak extends Point {
  age: number
  life: number
  trail: Point[]
  /** How far rising air has carried it up off its line, drawn units. */
  h: number
  /** One of the few that drift near the hero, so the wind can be read where the player stands. */
  near?: boolean
  /** One of those a gust front carries along, so that the front is seen coming. */
  gust?: boolean
  id: number
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** How near the hero must stand to pick a clock by hand, and how near a tap must land on one. */
const PICK = 26
const TAP = 11
/** A seed boat beside a splash is sent off at this speed, in units a second. The water soon has it back. */
const SPLASH_PUSH = 22
/** How far from the hero standing heads are watched for seeds the wind pulls off, and how many are looked at a step. */
const SHED_REACH = 420
const SHED_EACH = 8
/** Height above the ground, in metres, of a head on its stalk and of the air a floating seed feels. */
const STALK_Z = STALK / AIR
const FLOAT_Z = 0.1
/** The height of the streaks in the air, metres: the height seeds fly at, so what is seen is what carries them. */
const STREAK_Z = STALK_Z
/** A seed has risen once it is this far above the lowest point of its flight, drawn units: enough to be seen. */
const ROSE_AT = 4
/** The longest the quiet start of a new game lasts, seconds, and the least trust that shows the start is long past. */
const QUIET = 20
/** The most seeds in the air at once. Past this the oldest goes, a seed of the wind's before one a hand let go. */
const SEED_MAX = 96
/** Seconds between the soft sounds of heads the wind empties, so a gust front over a patch is not a clatter. */
const GUST_HUSH = 0.6
/** Heights in metres of the air that bends a plant, and that carries a leaf or a puff of dust. */
const PLANT_Z = 1
const MOTE_Z = 0.5
/** How soon a mote takes up the speed of the air round it, in seconds. */
const MOTE_LAG = 1 / 3
const SPORE_LAG = 1 / 8
/** A brush of the hand, a foot or a kin gives a plant this much sideways speed, in pixels a second. */
const SHOVE = 30
/** A plant shoved once does not take a second shove for this many seconds, so one touch is one touch. */
const SHOVE_REST = 0.25
/** A plant nobody has drawn for this many seconds is let go, the same as its spring. */
const UNSEEN = 2
/**
 * The air at a plant is read afresh once in this many steps (20 times a second), a third of the plants each step.
 * Finding what shelters a plant is most of the cost, and its spring rounds off the difference.
 */
const AIR_TURNS = 3
/** Plants at least this limber (flowers, dandelion clocks) part round a body walking through them. */
const SOFT = 1
/** How far to either side of a flower a body touches it. */
const BRUSH_WIDE = 12
/** How the lead kin trots ahead to where the seeds will come, and how a shy kin left behind follows the hero. */
const SCOUT: WalkTune = { top: BOUND, a0: 1100, tau: 0.06 }
const TREK: WalkTune = { top: RUN, a0: 1100, tau: 0.06 }
/** How high the trotting kin bounces. Two such bounces take just under half a second. */
const TROT_HOP = 4
/** How high a flier hovers where it stands by the child, as the world draws it. */
const HOVER = 4
/** How far a kin that sits against a sitting child is drawn from its place, so that both faces are seen. */
const ROOM_FOR_FACE = 5
/** The two that are all head are broad, and need more of it. */
const BROADER: Partial<Record<Id, number>> = { dew: 5, volt: 4 }
/** Once it waits, the kin moves again only when its place has shifted this far. */
const SHIFT = 12
/** Units between the footprints the hero leaves for a shy kin to follow, and the most that are kept. */
const PRINT = 8
const PRINTS = 600
/** How much room a kin that is still wary leaves the hero as it catches up, in units. */
const ROOM = 60
/** A breath lasts at least this long, however short the press. One press with a clock in the hand is a whole breath. */
const BREATH_MIN = 0.35
const WHOLE = BREATH_IN + BREATH_OUT
/** Once a breath is over, the seeds it has shaken loose are off the head within this many seconds. */
const LAST_ONES = 0.3
/** The breath leaves the lips this far in front of the hero, and is felt by standing heads this far from them. */
const JET_LIPS = 6
const JET_REACH = 60
/** The jet of one breath lasts this long after the last push of air. */
const JET_LIFE = 0.25
/**
 * GAME RULE, not physics: a child who blows toward a thing looks at it, so a breath that points within this angle of
 * a ripe clock, a fallen leaf or a flying seed goes straight at it (cosine of 32 degrees).
 */
const AIM = 0.85
/** GAME RULE: a pull counts for a little more than its length, so that a small thumb on a phone gets a good breath. */
const PULL_HELP = 0.3
/** How near a tap or a finger must be to a loose thing, and how near the hero must be to take it up. */
const LOOSE_TAP = 13
const LOOSE_FINGER = 14
const LOOSE_NEAR = HAND_REACH + 12
/** The spring that carries a thing after the finger. */
const CARRY_OMEGA = 18
/** A carried thing let go faster than this is thrown, units a second. */
const FLING = 120
/** A flick is remembered this long, so that a hand that slows as it opens still throws. */
const FLICK_KEEP = 0.12
/** A wound-up arm let back to less than this pull keeps hold: the child has thought better of it. */
const THINK_AGAIN = 0.12
/**
 * GAME RULE: a quick tap of E is a soft toss of this much pull. Held for a full second the arm also has a flick of
 * this many units a second in it, which makes the hardest throw a child can do, so the keys can do all a pull can.
 */
const KEY_TOSS = 0.4
const KEY_FLICK = 200
/** How long kin sight lasts, how long it rests, the spacing of what it shows, and how long each arrow rides. */
const SIGHT = 4
const SIGHT_REST = 2
const SIGHT_GRID = 48
const SIGHT_RIDE = 1.3
/** The height of the air it shows, in metres: a kin's head. */
const SIGHT_Z = 1.3
const bitsOf = (mask: number) => {
  let n = 0
  for (let m = mask; m; m &= m - 1) n++
  return n
}
/** Head of a clock held up beside the hero, and of one at the lips: drawn units above the feet, and to the side. */
const RAISED = 34
const AT_LIPS = 19
/** How far the held clock is from the middle of the hero's picture when it is at the lips. */
const LIPS_OUT = 15
/** How long a brushed or shaken head takes to empty, seconds. */
const SCATTER = 0.55
/** How big the world draws the lead kin. */
const KIN_SCALE = 0.77
/** The key of a loose thing, to light it by. */
const looseKey = (t: LooseThing) => 'loose:' + t.id
/** What a glad kin gives off, in its own colours. */
const GLADNESS: Record<Id, readonly [MoteKind, string, string]> = {
  pip: ['leaf', '#9be07a', '#d6ffb8'],
  ember: ['glint', '#ff8a3a', '#ffe2a0'],
  dew: ['drip', '#4fb8ff', '#d4f0ff'],
  volt: ['glint', '#ffe14d', '#fffbd0'],
  stone: ['dust', '#e8d3a8', '#b08a5a'],
  luna: ['glint', '#c9a8ff', '#f1e6ff'],
}
/** Seconds the first question of a game floats over the world (src/play/celebrate.ts). */
const QUESTION = 3.6
/** Which voice a knock has (`playSound('tok', n)`). */
const RING = 1
const WOOD = 2
const THUD = 3
const mean = <T>(list: T[], of: (t: T) => number) => list.reduce((sum, t) => sum + of(t), 0) / list.length
const factBy = (by: Seed['by']): FactBy => (by === 'gust' ? 'wind' : by)

/** A small button in the world: where it stands, its words and what it does. `also` is a second one. */
export interface Chip extends Point {
  text: string
  act: () => void
  also?: Chip
}

export function createPlayView(hooks: PlayHooks) {
  const g = hooks.game
  const play = g.play
  /** A run of dice of its own, different in each game. */
  const dice = (salt: number) => {
    let n = salt ^ (g.living.seed | 0)
    return () => {
      n ^= n << 13
      n ^= n >>> 17
      n ^= n << 5
      return (n >>> 0) / 4294967296
    }
  }
  /** Not the save's dice: play may fall differently each time. */
  const rand = dice(0x9e3779b9)
  /**
   * The dice of what is only drawn, and only where it can be seen: wind streaks, dust, splashes. They are kept apart
   * from the others. How many of these there are depends on the music, on the reduced motion setting and on where the
   * view happens to be, and none of that may change what the seeds, the gusts and the kin do.
   */
  const airRand = dice(0x6d2b79f5)

  // ---------- what stands and flies ----------

  let wild: Clock[] | undefined
  let sown: Clock[] = [],
    sownCount = -1
  const seeds: Seed[] = []
  const floaters: Floater[] = []
  const motes: Mote[] = []
  const streaks: Streak[] = []
  const rings = createRings()
  /** Hard things knocked on, by id, and the second it happened: a jolt, not a wobble. */
  const knocked = new Map<string, number>()
  /** Plants on the screen, each a spring that the wind and passing bodies bend (src/physics/sway.ts). */
  const springs = swayPool()
  /**
   * What each of those springs belongs to: where it stands, how limber it is, the lean the air held it at when last
   * read, when it was last drawn, when something last shoved it, and which steps read its air. Seconds are on the
   * physics clock.
   */
  const leaners = new Map<string, Point & { limber: number; eq: number; seen: number; shoved: number; turn: number }>()
  let airTurn = 0
  /** The plants the hero, and the kin at play, are walking through now. Each is shoved once, on the way in. */
  const amidHero = new Set<string>(),
    amidKin = new Set<string>()
  /** When a clock that is shut for the wet last dripped on someone brushing it, by its key. */
  const dripped = new Map<string, number>()
  /** Where the hero has walked, a print every few steps, newest last. A shy kin left behind follows them. */
  const prints: Point[] = []
  /** Sown seeds already seen to have come up. */
  const risen = new Set<string>()
  /**
   * Seeds the wind has pulled off each standing head: a bit for each one gone, and the game minute the last one
   * went. Never saved; dropped when the head is bare, and when it has had the time a bare one takes to grow back.
   */
  const shed = new Map<string, { mask: number; t: number }>()
  /** Which seeds are gone from a head that still stands. */
  const goneFrom = (key: string): number => {
    const s = shed.get(key)
    if (!s) return 0
    // The clock can also have been set back.
    if (Math.abs(minute() - s.t) < REGROW) return s.mask
    shed.delete(key)
    return 0
  }
  /** The ripe heads near the hero that are watched for shedding. */
  const watched: Clock[] = []
  const plants = specimensOf('valley')
  let shy: Shy | undefined,
    shyChecked = false,
    /** The lead kin when it has run off after seeds. */
    pal: Shy | undefined,
    /** The lead kin when it is glad of something and runs about (see cheer.ts), and a run that waits for its greeting. */
    cheering: Cheer | undefined,
    soon: { kind: CheerKind; to?: Point } | undefined,
    /** The lead kin gone ahead downwind, waiting for the hero to blow. */
    scout:
      | (Point & {
          hop: number
          face: 1 | -1
          t: number
          look: number
          emote?: { kind: Emote; left: number }
          vel: Vel
          leap: Hop
          /** Where it was sent when it stopped to wait. */
          rest?: Point
        })
      | undefined,
    /** The shy kin on its way after a hero who has walked far off: the prints still ahead of it, and its legs. */
    trek: { route: Point[]; vel: Vel; stuck: number } | undefined,
    /** A clock in the hero's hand, and the clock it was taken from (it stays on its stalk, unmarked, until blown). */
    held = false,
    heldKey: string | undefined,
    /** The clock the kin is carrying to the hero. */
    carried: string | undefined,
    /** The ripe clock nearest the hero, found a few times a second, and the clock the kin is pointing out. */
    near: Clock | undefined,
    nearWait = 0,
    pointed: Clock | undefined,
    /** The clock or the loose thing the hand would take, or is on its way to, by its key: lit steadily. */
    lit: string | undefined,
    gustWait = 4.2,
    /** The clock the opening gust is on its way to, and the sim second its front gets there. */
    helped: { clock: Clock; at: number } | undefined,
    shedWait = 0,
    shedTurn = 0,
    /** The opening gust of a new game has set off, or the quiet start is over without it (see `quietStart`). */
    opened = false,
    /** Seconds the quiet start has lasted. */
    quietAge = 0,
    /** The sim second a head the wind emptied was last heard. */
    gustHeard = -9,
    saveWait = 0,
    dirty = false,
    catchRun = 0,
    streakId = 0,
    catchAge = 9,
    plopAge = 9,
    sproutAge = 9,
    stillAge = 0,
    heldAge = 0,
    /** The child has walked with the clock since picking it, so which way the hero faces is the child's own choice. */
    steered = false,
    /** The lead kin, just stroked. */
    glad: Glad | undefined,
    farAge = 0,
    sproutsLeft = 3,
    sproutWait = 0,
    env0: PlayEnv | undefined

  // ---------- the hands ----------

  /** Pebbles, cones, sticks and leaves about the hero, and the one in the hand (src/play/loose.ts). */
  const loose = createLoose()
  const lungs: Lungs = { air: 1 }
  /** The breath as wide as it is drawn: what the seeds of a clock in the hand, and spores, feel of it (breath.ts). */
  const mouth: Breath = { at: { x: 0, y: 0 }, dir: { x: 1, y: 0 }, k: 0 }
  /** Seeds that have worked loose and still sit on the head at the lips, each at its place round the button. */
  const sitting: { s: Seed; dx: number; dy: number; dh: number }[] = []
  /**
   * The breath being blown: from a pull on the hero, or from the keys (`key`: it goes the way the hero looks). `over`
   * once the child has let go, and `least` is how long it lasts all the same. `on`: it is for the clock in the hand, or
   * for a mushroom, and is not drawn aside to anything else. `heard`: its first seed has gone.
   */
  let breath:
      | {
          dir: Point
          pull: number
          key: boolean
          since: number
          over: boolean
          least: number
          on?: 'hand' | 'spores'
          heard?: boolean
        }
      | undefined,
    /** The bare stalk of a clock just blown, and the seconds since the breath over it began. */
    stalk: { t: number } | undefined,
    /** The speed at the lips now, m/s, and the way the breath really goes (see `AIM`). */
    puffing = 0,
    along: Point = { x: 1, y: 0 },
    jet: Jet | undefined,
    /** Seeds gone from the clock in the hand, a bit for each. */
    heldMask = 0,
    /** The arm drawn back to throw, by a pull or by holding E. */
    windup: { dir: Point; pull: number; key: boolean; since: number } | undefined,
    /** The quickest flick of the last moment. */
    flick: { v: Point; at: number } | undefined,
    /** A throw that waits for the last one to come down. */
    waiting: { t: Throw; over: boolean } | undefined,
    /** A thing following the finger, as it is drawn. */
    carry: { at: Point; x: Spring; y: Spring } | undefined,
    /** Where the finger is leading, held out in front of the hero. */
    leading: Point | undefined,
    leadRing = 0,
    /** The sim second a blown leaf was last heard. */
    rustled = -9,
    /** The sim second kin sight began. */
    sightAt = -99
  const amidHand = new Set<string>()

  // ---------- the companion's own small experiments ----------

  /**
   * How many things the child has begun with its hands, and what the hands were at one step ago, a bit for each. A touch
   * and a pebble lobbed are over in a moment and are counted as they happen.
   */
  let deeds = 0,
    handsWere = 0
  function countDeeds() {
    const now = [held, loose.held, breath, windup, carry].reduce<number>((n, on, i) => (on ? n | (1 << i) : n), 0)
    // Something taken up or begun, or the loose thing let go.
    if (now & ~handsWere || handsWere & ~now & 2) deeds++
    handsWere = now
  }
  /** Which of a run of seeds belong to a show. */
  const marked = (fresh: Seed[], tag: string) => {
    for (const s of fresh) s.tag = tag
    return fresh
  }
  /** Shakes up to `n` seeds off a head on its stalk. Returns their numbers. */
  function shakeHead(env: PlayEnv, c: Clock, n: number, by: 'show' | 'kin', tag: string, from: Point): number[] {
    // Its shoulder against the stalk: the loosest few let go, and the rest stay for the child to blow.
    const off = loosenHead(c, n),
      fresh = marked(release({ x: c.x, y: c.y }, STALK, off, by, rand), tag)
    fly(env, fresh)
    logRelease(env, c, STALK_Z, by, off, tag)
    shoveClock(c, from, env)
    hooks.sound('puff')
    return fresh.map((s) => s.n)
  }
  /** Up to `n` of the seeds of a head on its stalk are gone from it. Returns how many. */
  function loosenHead(c: Clock, n: number): number {
    let mask = goneFrom(c.key),
      off = 0
    for (let i = 0; i < HEAD_SEEDS && off < n; i++)
      if (!(mask & (1 << i))) {
        mask |= 1 << i
        off++
      }
    if (bitsOf(mask) >= HEAD_BARE_AT) {
      // Picture rule: with so few left the head is drawn bare. It grows back as one that a gust thinned does.
      shed.delete(c.key)
      play.blown[c.key] = gustStamp(minute())
      dirty = true
    } else shed.set(c.key, { mask, t: minute() })
    return off
  }
  /** One seed, let go with an open mouth or paw: no puff behind it. Returns its number. */
  function oneSeed(env: PlayEnv, at: Point, h: number, by: 'show' | 'kin', tag?: string): number {
    const [s] = release(at, h, 1, by, rand)
    Object.assign(s, { vx: 0, vy: 0, x: at.x, y: at.y, h, age: 0 }, tag ? { tag } : {})
    fly(env, [s])
    logRelease(env, at, h / AIR, by, 1, tag)
    return s.n
  }
  /** Glints round a glad kin. */
  const glints = (at: Point) => {
    for (let i = 0; i < 9; i++)
      mote('glint', at.x + (airRand() - 0.5) * 36, at.y - airRand() * 28, {
        life: 0.5 + airRand() * 0.6,
        vh: 8,
        h: 4,
        c: i % 3 ? '#fffbe0' : '#ffc2d6',
      })
  }
  /** The same for the companion, whose face says so too, for so many seconds. */
  const cheered = (seconds: number) => (at: Point) => {
    glints(at)
    smile = Math.max(smile, seconds)
  }
  /** Seconds its face is to be glad for, handed to `lookFriend` once a step. */
  let smile = 0

  // ---------- one thing at a time ----------

  /** The attention budget (src/play/calm.ts). Everything of the companion's that asks to be looked at goes through it. */
  let calm: Calm | undefined,
    /** The sim second there was first a companion. */
    joinedAt: number | null = null
  const sketches = freshSketches()
  const mayNow = (w: Weight, env: PlayEnv, busy: boolean) =>
    !!calm && mayBegin(calm, w, { t: env.sim, joinedAt, busy, asleep: day.asleep })
  /** The companion is ready to grow: it stays by the child, glowing, and what comes next is for the child to begin. */
  const ready = (env: PlayEnv) => !!env.lead && awaitingEvolution(g)?.id === env.lead
  /** The child, or the page, has something in hand. */
  const handsFull = () => held || !!loose.held || !!breath || !!windup || !!carry
  const shows = createShows({
    shown: () => play.shown ?? [],
    rand,
    // Nor does a show begin while the kin is up on a rock (it hops down first), at play, or glad of something.
    handsBusy: () => handsFull() || life.up || day.busy || !!cheering || (!!glad && glad.t < GLAD),
    deeds: () => deeds,
    ready: (env) => ready(env),
    leap: () => leapNow(),
    clockNear: (env, at, within, fit) => ripeNear(env, at, within, 0, fit),
    shake: (env, c, n, tag) => shakeHead(env, c, n, 'show', tag, shows.body ?? c),
    seed: (env, at, h, tag) => oneSeed(env, at, h, 'show', tag),
    nextId: () => numbers.next++,
    sound: (s) => hooks.sound(s),
    glad: cheered(GLAD_FACE.right),
    seen: (env, p, pad) => inView(env, p, pad),
    say: (text) => hooks.say?.(text),
    heard: (text) => hooks.told?.(text),
    wonder: (on) => hooks.wondering?.(on),
    ask: (row) => hooks.choices?.(row),
    loudAt: () => calm?.loudAt ?? -1e9,
    // Asked as if everybody were free: a show that is due and has to wait holds the next notice back meanwhile.
    mayBegin: (env) => mayNow('loud', env, false),
    begun: (id, env) => calm && begin(calm, id, 'loud', env.sim),
    over: () => calm && env0 && end(calm, env0.sim),
    told(id, line, env) {
      if (!env.lead) return
      play.shown = [...new Set([...(play.shown ?? []), id])]
      hooks.explained?.({
        kin: env.lead,
        id,
        line,
        t: g.living.t,
        at: { x: Math.round(env.hero.x), y: Math.round(env.hero.y) },
      })
      dirty = false
      hooks.persist()
    },
  })

  // ---------- what it does of its own accord ----------

  const life = createLife({
    explained: () => g.explained,
    done: () => play.habits ?? {},
    // Nothing new while the sketch of the last new thing still waits to fly. Each idea used for the first time is new
    // to the child, and only the first of all has a sketch, so the minutes in `play.habits` count beside those.
    mayBegin: (env) =>
      mayBeNew(play.firsts, minute()) &&
      Object.values(play.habits ?? {}).every((t) => t > minute() || minute() - t >= NEW_GAP) &&
      !sketches.wait.length &&
      mayNow('tender', env, !!env.noticing || !!env.reading || handsFull() || ready(env)),
    begun: (id, env) => calm && begin(calm, id, 'tender', env.sim),
    over: () => calm && env0 && end(calm, env0.sim),
    remembered(kin, id, at) {
      play.habits = { ...(play.habits ?? {}), [habitKey(kin, id)]: minute() }
      dirty = true
      if (play.firsts['first-remembered'] === undefined) queueSketch(sketches, 'first-remembered', at)
      day.proud()
    },
    minute: () => minute(),
    damp: (env) => air(env).damp,
    warmer: () => excessAt('rock', g.living.t, g.living.seed) - excessAt('grass', g.living.t, g.living.seed),
    clockNear: (env, at, within, fit) => ripeNear(env, at, within, 0, fit),
    guess: (c, env) => shows.guess(c, env),
    bend: (env) => shows.bend(env),
    shake: (env, c, n, tag) => shakeHead(env, c, n, 'kin', tag, life.legs ?? c),
    pluck(env, c) {
      loosenHead(c, 1)
      shoveClock(c, life.legs ?? c, env)
      hooks.sound('pick')
    },
    seed: (env, at, h, tag) => oneSeed(env, at, h, 'kin', tag),
    seeds: () => seeds,
    snap(env, s) {
      seeds.splice(seeds.indexOf(s), 1)
      env.log.push({
        kind: 'caught',
        t: env.sim,
        id: s.n,
        what: 'seed',
        by: 'kin',
        x: s.x,
        y: s.y,
        from: { x: s.ox ?? s.x, y: s.oy ?? s.y },
        aloft: s.age,
        ...(s.tag ? { tag: s.tag } : {}),
      })
      caught({ x: s.x, y: s.y }, s, env)
    },
    floats(at, within, env) {
      // A stick or a cone goes where it is thrown. A leaf will do if there is nothing else. What lies at the child's
      // feet is for the child to pick up.
      const lies = (light: boolean) =>
          loose.nearest(
            at,
            within,
            (q) =>
              q.state === 'rest' && q.kind !== 'pebble' && (q.kind === 'leaf') === light &&
              env.open(q.x, q.y) && distance(q, env.hero) > PICK + 8,
          ),
        q = lies(false) ?? lies(true)
      return q && { id: q.id, at: { x: q.x, y: q.y } }
    },
    lift: (id) => loose.lift(id),
    carry: (id, at, z) => loose.carry(id, at.x, at.y, z),
    toss: (env, id, to, tag) => {
      const q = loose.get(id)
      return !!q && loose.fling(looseWorld(env), id, lobTo(q, to), tag)
    },
    letFall: (env, id) => void loose.fling(looseWorld(env), id, { vx: 0, vy: 0, vz: 0, speed: 0, loft: 0 }),
    sound: (s) => hooks.sound(s),
    glad: cheered(GLAD_FACE.right),
    seen: (env, p, pad) => inView(env, p, pad),
    leap: () => leapNow(),
    shelter: (env, at) => day.covers(env, at),
    groundK: (env, at) =>
      excessAt(
        env.ground?.rocks.some((q) => distance(q, at) < q.r + 10) ? 'rock' : groundAt(env, at.x, at.y) === 'path' ? 'soil' : 'grass',
        g.living.t,
        g.living.seed,
      ),
    lying: () => day.lying,
  })

  // ---------- its own day, and its games with the child ----------

  /**
   * A seed the Spriglet cannot let go by: one the child sends, and any that comes while it has nothing better to do.
   * On its way to a thing the child threw it takes one that floats right past its nose. With the thing in its mouth,
   * and for a while after, none at all: the child is waiting, and may throw it again. Nor just after it has met the
   * child, or been stroked.
   */
  const tempts = (s: Seed, at: Point) => {
    if (s.age < 0 || leftAlone(past, s)) return false
    if (s.by !== 'hero' && (life.on || day.settled || day.holding || day.devoted(env0?.sim ?? 0))) return false
    return distance(s, at) < (s.by !== 'hero' && day.playing ? 40 : 150)
  }
  const day = createDay({
    rand,
    body: () => life.feels(),
    handsFull,
    waits: (env) => ready(env),
    leap: () => leapNow(),
    sound: (s) => hooks.sound(s),
    call: (id) => hooks.call?.(id),
    glad: cheered(GLAD_FACE.catch),
    dust: (at, n) => dust(at.x, at.y, n),
    drips(at) {
      for (let i = 0; i < 6; i++)
        mote('drip', at.x + (i - 2.5) * 4, at.y - 2, {
          h: 10 + airRand() * 8,
          vx: (i - 2.5) * 22,
          vh: 16 + airRand() * 14,
          life: 0.35 + airRand() * 0.15,
          c: '#cfeeff',
        })
    },
    ring: (at) => mote('ring', at.x, at.y, { life: 0.8, c: '#e9fbff' }),
    zed: (at) => mote('zed', at.x, at.y, { h: 14, vh: 7, vx: 3, life: 1.6, c: '#dfe8ff' }),
    mayAsk: (env) => mayNow('tender', env, !!env.noticing || !!env.reading || handsFull() || ready(env)),
    begun: (env) => calm && begin(calm, 'ask', 'tender', env.sim),
    over: () => calm && env0 && end(calm, env0.sim),
    rockK: () => excessAt('rock', g.living.t, g.living.seed) - excessAt('grass', g.living.t, g.living.seed),
    thing: (id) => loose.get(id),
    near: (at, within, fit) => loose.nearest(at, within, fit),
    lift: (id, moving) => loose.lift(id, moving),
    carry: (id, at, z) => loose.carry(id, at.x, at.y, z),
    letFall: (env, id) => void loose.fling(looseWorld(env), id, { vx: 0, vy: 0, vz: 0, speed: 0, loft: 0 }),
    toss(env, id, to) {
      const q = loose.get(id)
      if (q) loose.fling(looseWorld(env), id, lobTo(q, to))
    },
    water: (x, y) => water(x, y) && !onBridge(x, y),
    seedNear: (at) => seeds.some((q) => tempts(q, at)),
    seen: (env, p, pad) => inView(env, p, pad),
  })
  /** How high the companion is off the ground at this moment, whoever has its body. */
  const leapNow = (): Hop =>
    bodyHop() ?? { z: standsAt() + over, vz: 0 }
  const bodyHop = (): Hop | undefined =>
    cheering
      ? { z: cheering.hop, vz: 0 }
      : (shows.body?.leap ??
        life.legs?.leap ??
        (pal
          ? { z: pal.hop, vz: pal.vz ?? 0 }
          : (scout?.leap ?? (day.at ? { z: day.at.hop, vz: day.at.vz } : gladly() ? { z: glad!.hop, vz: 0 } : undefined))))
  /** Whose body it is now: nobody's while it follows, or stands beside the child. */
  const boss = () =>
    cheering ? 'cheer' : shows.body ? 'show' : life.legs ? 'life' : pal ? 'pal' : scout ? 'scout' : day.at ? 'day' : gladly() ? 'glad' : ''
  /** It is at something of its own, and takes a stroke in passing. */
  const atWork = (): Point | undefined => cheering ?? shows.body ?? life.legs ?? pal ?? scout ?? day.at
  /** It hops for a stroke, comes running for one, or twirls, and does nothing else. */
  const gladly = () => !!glad && !glad.leans && glad.t < GLAD && !atWork()
  /** How high the world draws a kin that is nobody's: a flier hovers, but for the time of a stroke. */
  const standsAt = () => (env0?.lead === 'volt' || env0?.lead === 'luna' ? HOVER * (1 - steadied) : 0)
  /**
   * How much higher the companion is drawn than whoever has its body thinks. When the body changes hands in the air
   * (a Zipfinch with a stick high up, a Spriglet in a leap), it comes down from where it was, and is not suddenly there.
   */
  let over = 0,
    bossWas = '',
    highWas = 0,
    /** How high it was drawn one step before that, to draw it between two steps. */
    highThen = 0,
    /** 0 it bobs as it always does, to 1 it keeps still, for a stroke or against a gust. */
    steadied = 0
  function handOver(dt: number) {
    const now = boss(),
      quiet = (!now || now === 'glad') && !!env0 && (life.bracing || day.felt(env0)) ? 1 : 0
    steadied = Math.abs(steadied - quiet) < 0.02 ? quiet : relax(steadied, quiet, 0.09, dt)
    // With less movement on the page it goes where it goes without a bounce, and is high only on top of a rock.
    const leap = env0?.reduced && !life.up ? undefined : bodyHop(),
      high = leap?.z ?? standsAt()
    if (now !== bossWas) over = clamp(highWas - high, -50, 50)
    else over = Math.abs(over) < 0.3 ? 0 : relax(over, 0, 0.1, dt)
    bossWas = now
    highThen = highWas
    highWas = high + over
  }
  /** How high it is to be drawn now, between the last two steps. */
  const highAt = (env: PlayEnv) => highWas + (highThen - highWas) * ((env.late ?? 0) / STEP)
  /**
   * How the companion holds itself, eased from one way to the next whoever has the body, so nothing it does begins or
   * ends with a jolt.
   */
  let pose: Pose = UPRIGHT
  /** That, with what only trembles or hums. Undefined when it stands as it always does. */
  const poseNow = (): Pose | undefined => {
    const quiver = env0 && !shows.on && !life.on && !cheering ? day.quiver(env0) : undefined
    if (!quiver) return pose === UPRIGHT ? undefined : pose
    return { ...pose, dx: pose.dx + quiver.dx, rot: pose.rot + quiver.rot }
  }

  // ---------- faces and ears ----------

  /**
   * The companion's look and the shy kin's (src/play/look.ts): how each stands, what its picture shows now, and how it
   * last moved up or down. Never saved, and on dice of their own.
   */
  const faced = (salt: number) => ({ s: freshLook(salt ^ (g.living.seed | 0)), shown: PLAIN, of: '', high: 0, fell: 0 })
  type Faced = ReturnType<typeof faced>
  const friendFace = faced(0x2c1b3c6d),
    shyFace = faced(0x297a2d39)
  /** The shy kin has sat down by the child before, since the page opened. */
  let satBefore = false,
    shyCheer = 0
  /** A new picture may still be painted before the next frame. One is enough: until it is there the last one shows. */
  let mayPaint = true
  const wear = (f: Faced, id: Id, evolved: boolean, look: Look): void => {
    const of = `${id}${evolved}`
    if (f.of !== of) {
      // Another kin, or one that has grown: it begins with the picture that every kin has.
      f.of = of
      wear(f, id, evolved, PLAIN)
      f.shown = PLAIN
    }
    if (typeof document !== 'undefined' && !kinReady(id, evolved, look)) {
      if (!mayPaint) return
      mayPaint = false
      kinArt(id, evolved, look)
    }
    f.shown = look
  }
  /** The speed it came down with, if it touched the ground in this step. */
  const touchdown = (f: Faced, hop: number, dt: number) => {
    const v = (hop - f.high) / dt,
      fell = f.fell
    f.high = hop
    f.fell = v < 0 ? -v : 0
    return fell > 25 && (v >= 0 || hop <= 0) ? Math.min(fell, 200) : 0
  }
  /** What there is for its eyes and ears near a kin that stands here. */
  const about = (env: PlayEnv, at: Point): Pick<LookIn, 'seed' | 'low' | 'wind'> => {
    let seed: LookIn['seed']
    for (const s of seeds) {
      if (s.age < 0 || distance(s, at) > 150) continue
      if (s.by === 'hero' || s.by === 'show') {
        seed = 'sent'
        break
      }
      seed = 'wild'
    }
    const thing = loose.nearest(at, 40, (q) => q.state !== 'rest' && q.state !== 'held' && q.state !== 'sunk')
    return { seed, low: !!thing, wind: env.fields.wind(at.x, at.y, EAR_Z) }
  }
  function lookFriend(dt: number, env: PlayEnv, aim: Pose) {
    const f = friendFace,
      id = env.lead
    if (!id) {
      f.s = freshLook(f.s.dice)
      f.shown = PLAIN
      smile = 0
      return
    }
    const b = bodyNow(),
      at = b ?? env.partner,
      show = shows.view(),
      stance = stanceOf(pose, aim),
      asleep = day.dozes,
      near = distance(at, env.hero) < 45
    // It is glad to see the child, and as it runs its lap.
    if (cheering || day.laps || (day.greeting && !asleep && !day.drowsy && near)) smile = Math.max(smile, 0.3)
    const look = lookStep(
      f.s,
      {
        ...about(env, at),
        asleep,
        stance,
        glad: smile,
        wonders: (!!show && (show.phase === 'wonder' || show.phase === 'ask' || show.tilt > 0)) || day.asks,
        gust: life.bracing ? (id === 'stone' ? 'shuts' : 'squints') : undefined,
        breath: life.feels()?.breath ?? 1,
        drowsy: day.drowsy || (stance === 'asleep' && !asleep),
        // Gone off for a moment, it has not forgotten who sits there.
        beside: near ? day.still : Math.min(day.still, 0.01),
        vel: b ?? env.partnerVel ?? { vx: 0, vy: 0 },
        face: b?.face ?? env.partnerFace ?? (at.x < env.hero.x ? 1 : -1),
        landed: touchdown(f, b?.hop ?? 0, dt),
        reduced: env.reduced,
      },
      dt,
    )
    smile = 0
    wear(f, id, !!env.evolved, look)
  }
  function lookShy(dt: number, env: PlayEnv, k: Shy) {
    const f = shyFace,
      sits = k.state === 'sit' && k.hop <= 0
    if (sits && !satBefore) {
      satBefore = true
      shyCheer = GLAD_FACE.stroke
    }
    const look = lookStep(
      f.s,
      {
        ...about(env, k),
        asleep: false,
        stance: sits ? 'sit' : 'stand',
        glad: shyCheer,
        wonders: k.state === 'nudge',
        breath: 1,
        drowsy: false,
        beside: sits && distance(k, env.hero) < 60 ? stillAge : 0,
        vel: { vx: k.vx ?? 0, vy: k.vy ?? 0 },
        face: k.face,
        landed: touchdown(f, k.hop, dt),
        reduced: env.reduced,
      },
      dt,
    )
    shyCheer = 0
    // Peeping out of the grass it is all eyes.
    wear(f, 'pip', false, k.state === 'peek' ? { ...look, face: 'open', tilt: 0 } : look)
  }

  // ---------- sitting down with a friend ----------

  const rest = freshRest()
  let faded = false
  const fade = (on: boolean) => {
    if (on !== faded) hooks.resting?.((faded = on))
  }

  /** The companion is saying something. While it only waits for an answer the rest of the valley goes on as ever. */
  const talking = () => !!shows.view()?.line
  /** What kin sight draws: one for each place of a grid round the hero. */
  const tracers: (Point & { n: number; age: number; v: Point; wet: boolean; rise: number })[] = []

  const air = (env: PlayEnv): Air => ({
    dayOfYear: env.sky.dayOfYear,
    bright: env.sky.daylight && (env.sky.weather.state === 'clear' || env.sky.weather.state === 'fair'),
    damp: env.sky.weather.rain > 0 || env.sky.weather.fog || env.wet > 0.35 || env.dewy > 0.45,
  })
  const clocks = (env: PlayEnv) => {
    wild ??= wildClocks(specimensOf('valley'), env.open)
    if (sownCount !== play.sown.length) {
      sownCount = play.sown.length
      sown = play.sown.map(sownClock)
    }
    return wild
  }
  const each = (env: PlayEnv, fn: (c: Clock) => void) => {
    for (const c of clocks(env)) fn(c)
    for (const c of sown) fn(c)
  }
  const minute = () => Math.floor(g.living.t)
  const inView = (env: PlayEnv, p: Point, pad = 30) =>
    p.x > env.cam.x - pad &&
    p.x < env.cam.x + env.w + pad &&
    p.y > env.cam.y - pad &&
    p.y < env.cam.y + env.h + pad + 20
  const groundAt = (env: PlayEnv, x: number, y: number): Ground =>
    water(x, y) && !onBridge(x, y)
      ? 'water'
      : trailDistance(x, y, 30) < 26
        ? 'path'
        : env.open(x, y)
          ? 'grass'
          : 'hard'
  /** The air a seed flies in: the valley's own wind and rising air at the seed's height (src/physics/fields.ts). */
  const seedAir = (env: PlayEnv): SeedAir => ({
    wind: (x, y, z = STALK_Z) => {
      const w = env.fields.wind(x, y, z)
      if (mouth.k <= 0) return w
      // The child's own breath, as wide as it is drawn in place of the narrow jet that is part of the air here.
      const b = breathAt(mouth, x, y, z * AIR - AT_LIPS),
        j = jet && env.fields.jets?.includes(jet) ? jetAt(jet, x, y, env.sim) : { x: 0, y: 0 }
      return { x: w.x - j.x + b.x, y: w.y - j.y + b.y }
    },
    lift: (x, y, z = STALK_Z) =>
      (env.fields.rise(x, y, z) + (mouth.k > 0 ? breathAt(mouth, x, y, z * AIR - AT_LIPS).z : 0)) * AIR,
    ground: (x, y) => groundAt(env, x, y),
  })
  /** The kind of ground a seed ended on, for the log. A bridge deck over the river counts as path. */
  const groundKind = (env: PlayEnv, x: number, y: number, on: Ground): string => {
    if (on === 'water') return 'water'
    const kind = env.fields.ground(x, y).kind
    return kind === 'water' ? 'path' : kind
  }
  /** The wind with nothing in its way at the same spot, height and moment, m/s: what shelter is measured against. */
  const openWind = (env: PlayEnv, at: Point, z: number) => {
    const w = env.fields.open?.(at.x, at.y, z) ?? env.fields.wind(at.x, at.y, z)
    return Math.hypot(w.x, w.y)
  }
  /** How hard it blows at a spot, as a share of the mean: gusts, passing fronts and the lee of a tree, all as felt. */
  const gustShare = (env: PlayEnv, x: number, y: number) => {
    const w = env.fields.wind(x, y, Z_REF)
    return Math.hypot(w.x, w.y) / Math.max(0.1, env.sky.weather.windSpeed)
  }
  /** Writes down that seeds were let go: the wind felt there, and the open wind there to compare it with. */
  const logRelease = (env: PlayEnv, at: Point, z: number, by: Seed['by'], count: number, tag?: string) => {
    const w = env.fields.wind(at.x, at.y, z)
    env.log.push({
      kind: 'released',
      t: env.sim,
      id: 0,
      what: 'seed',
      by: factBy(by),
      x: at.x,
      y: at.y,
      wind: Math.hypot(w.x, w.y),
      open: openWind(env, at, z),
      count,
      ...(tag ? { tag } : {}),
    })
  }
  /** A head as it is now: a clock in the hero's hand, or in the kin's mouth, is off its stalk. */
  const headNow = (c: Clock, t: number, a: Air): Head =>
    c.key === heldKey || c.key === carried ? 'bare' : headOf(c, play, t, a)
  const first = (id: FirstId, at: Point, wait = 0) => {
    if (play.firsts[id] !== undefined) return
    play.firsts[id] = minute()
    dirty = true
    const very = Object.keys(play.firsts).length === 1,
      last = telling[telling.length - 1]
    // (The friendship has a celebration to go to, and never waits.)
    if (id === 'first-friend' || (!wait && !last && hush <= 0 && !env0?.asked)) hooks.first(id, at, very)
    else telling.push({ id, at, very, left: Math.max(wait, hush, last ? last.left + (last.very ? QUESTION : 0.8) : 0) })
  }
  /**
   * First times whose sketches wait, so that the child sees the thing itself before anything is said about it. What comes
   * after them waits its turn.
   */
  /** Seconds left of the first question floating over the world: nothing else is told under it. */
  let hush = 0
  const telling: { id: FirstId; at: Point; very: boolean; left: number }[] = []
  const mote = (kind: MoteKind, x: number, y: number, o: Partial<Mote> = {}) => {
    if (motes.length > 220) motes.shift()
    motes.push({
      kind,
      x,
      y,
      h: 0,
      vx: 0,
      vy: 0,
      vh: 0,
      age: 0,
      life: 0.6,
      c: '#ffffff',
      n: motes.length,
      ...o,
    })
  }
  const dust = (x: number, y: number, n = 4) => {
    for (let i = 0; i < n; i++)
      mote('dust', x + (airRand() - 0.5) * 8, y + (airRand() - 0.5) * 3, {
        vx: (airRand() - 0.5) * 26,
        vh: 6 + airRand() * 8,
        life: 0.4 + airRand() * 0.25,
        c: '#e9dfb8',
      })
  }

  const leftFact = (env: PlayEnv, s: Seed) =>
    env.log.push({
      kind: 'left',
      t: env.sim,
      id: s.n,
      what: 'seed',
      by: factBy(s.by),
      x: s.x,
      y: s.y,
      from: { x: s.ox ?? s.x, y: s.oy ?? s.y },
      aloft: Math.max(0, s.age),
      far: Math.hypot(s.x - (s.ox ?? s.x), s.y - (s.oy ?? s.y)),
      wind: s.age > 0 ? (s.sum ?? 0) / s.age : 0,
      up: s.up ?? 0,
      ...(s.tag ? { tag: s.tag } : {}),
    })
  /**
   * Seeds join those in the air. There is room for `SEED_MAX`. Past that the oldest is lost to sight and written
   * down as having left: one the wind took first, so that a seed the child or a kin let go is the last to go.
   */
  const fly = (env: PlayEnv, fresh: Seed[]) => {
    seeds.push(...fresh)
    while (seeds.length > SEED_MAX) {
      const wild = seeds.findIndex((s) => s.by === 'gust')
      leftFact(env, seeds.splice(wild < 0 ? 0 : wild, 1)[0])
    }
  }

  // ---------- plants that bend ----------

  /**
   * The lean the air holds a plant at now, in pixels. The air is read a step upwind of the foot: a tree breaks the
   * wind for what stands behind it, but it does not stand in its own lee.
   */
  const steady = (env: PlayEnv, x: number, y: number, limber: number) => {
    const d = downwind(env.sky.weather.windFrom),
      w = env.fields.wind(x - d.x, y - d.y, PLANT_Z)
    return staticLean(w.x, Math.hypot(w.x, w.y), limber)
  }
  /** Something at `from` pushes a plant aside, away from itself. Only a plant on the screen has a spring to push. */
  const shove = (id: string, from: Point, env: PlayEnv) => {
    const p = leaners.get(id)
    if (!p || env.sim - p.shoved < SHOVE_REST) return
    p.shoved = env.sim
    springs.kick(id, p.x >= from.x ? SHOVE : -SHOVE)
  }
  const shoveClock = (c: Clock, from: Point, env: PlayEnv) => {
    shove(c.key, from, env)
    if (c.patch) shove(c.patch, from, env)
  }
  /** A body walking through flowers parts them. `amid` remembers which it is already in. */
  const brushPast = (at: Point, amid: Set<string>, env: PlayEnv) => {
    for (const [id, p] of leaners) {
      if (p.limber < SOFT) continue
      if (Math.abs(p.x - at.x) > BRUSH_WIDE || Math.abs(p.y - at.y) > BRUSH) amid.delete(id)
      else if (!amid.has(id)) {
        amid.add(id)
        shove(id, at, env)
      }
    }
  }
  /** One step of every plant on the screen: the air is read at some of them, and every spring answers. */
  function sway(dt: number, env: PlayEnv) {
    airTurn = (airTurn + 1) % AIR_TURNS
    for (const [id, p] of leaners) {
      if (env.sim - p.seen >= UNSEEN) {
        leaners.delete(id)
        amidHero.delete(id)
        amidKin.delete(id)
      } else if (p.turn === airTurn) p.eq = steady(env, p.x, p.y, p.limber)
    }
    springs.step(
      dt,
      env.sim,
      (id) => leaners.get(id)?.eq,
      (id) => swayHz(leaners.get(id)?.limber ?? 1),
    )
  }

  /** A clock lets its seeds go. */
  function puff(c: Clock, by: Seed['by'], env: PlayEnv, count = HEAD_SEEDS) {
    // GAME RULE: a head the wind has bared grows back in half the time of one blown bare by hand, so that a windy
    // day does not leave the meadow with nothing to pick.
    play.blown[c.key] = by === 'gust' ? gustStamp(minute()) : minute()
    dirty = true
    // Seeds the wind has already pulled off this head are not there to fly again.
    count = Math.min(count, HEAD_SEEDS - bitsOf(goneFrom(c.key)))
    shed.delete(c.key)
    const loose = release({ x: c.x, y: c.y }, STALK, count, by, rand)
    // They do not all go at once: the last ones are still on the stalk when the first are away (see `drawTuft`).
    for (const s of loose) s.age = -rand() * SCATTER
    fly(env, loose)
    logRelease(env, c, STALK_Z, by, count)
    for (let i = 0; i < 9; i++)
      mote('fluff', c.x + (rand() - 0.5) * 8, c.y, {
        vx: (rand() - 0.5) * 34,
        vy: (rand() - 0.5) * 12,
        vh: 2 + rand() * 9,
        life: 0.3 + rand() * 0.35,
        h: STALK + rand() * 4,
      })
    // A gust front can empty a whole patch within a second or two: that is heard as one soft sound, not many.
    if (inView(env, c) && (by !== 'gust' || env.sim - gustHeard >= GUST_HUSH)) {
      if (by === 'gust') gustHeard = env.sim
      hooks.sound('puff')
    }
    // Whoever brushed the clock shoves it, and the patch it stands in. A gust needs no shove of its own: the air
    // that took the seeds is already bending the plant.
    const by0 = by === 'hero' ? env.hero : by === 'kin' ? (shy ?? pal) : undefined
    if (by0) shoveClock(c, by0, env)
    if (by === 'hero') {
      sproutsLeft = 3
      first('first-puff', c, 1.6)
    }
  }
  /** A clock that is shut for the wet only nods and drips. */
  function soggy(c: Clock, env: PlayEnv) {
    for (let i = 0; i < 3; i++)
      mote('drip', c.x + (rand() - 0.5) * 5, c.y, {
        h: STALK,
        vh: -18 - rand() * 10,
        life: 0.5,
        c: '#bfe6ff',
      })
    hooks.sound('tok')
    shoveClock(c, env.hero, env)
    first('first-damp', c)
  }
  const ripeNear = (env: PlayEnv, p: Point, within: number, atLeast = 0, fit?: (c: Clock) => boolean) => {
    let best: Clock | undefined,
      near = within
    const a = air(env),
      t = minute()
    each(env, (c) => {
      const d = Math.hypot(c.x - p.x, c.y - p.y)
      if (d < near && d >= atLeast && headNow(c, t, a) === 'clock' && (!fit || fit(c))) {
        near = d
        best = c
      }
    })
    return best
  }
  const hand = (env: PlayEnv): Point => ({
    x: env.hero.x + (env.facing === 'left' ? -9 : env.facing === 'right' ? 9 : 7),
    y: env.hero.y,
  })
  /** Turns the hero to a place. */
  const look = (env: PlayEnv, at: Point) => env.turn?.({ x: at.x - env.hero.x, y: at.y - env.hero.y })
  /** Where the clock is while it is blown: held out before the lips. Seen from behind or in front it is to one side. */
  const lips = (env: PlayEnv): Point => ({
    x: env.hero.x + (env.facing === 'left' ? -LIPS_OUT : env.facing === 'right' ? LIPS_OUT : 10),
    y: env.hero.y + (env.facing === 'down' ? 2 : 0),
  })

  function pick(c: Clock, env: PlayEnv) {
    if (held || loose.held || headNow(c, minute(), air(env)) !== 'clock') return
    heldMask = goneFrom(c.key)
    // The head stays on its stalk in the save until it is blown: a page closed with a clock in hand loses nothing.
    heldKey = c.key
    held = true
    heldAge = 0
    play.held = c.key
    letAllGo()
    steered = false
    look(env, c)
    // The stalk snaps, and the plant shakes.
    dust(c.x, c.y, 3)
    if (c.patch) shove(c.patch, env.hero, env)
    hooks.persist()
    hooks.sound('pick')
  }
  /** When a head was last blown from the hand, on the world's own clock. */
  let blownAt = -Infinity
  /**
   * A whole breath over the clock in the hand, the way the hero faces. `key`: it goes on for as long as E is held, and
   * never ends sooner than a whole breath: one press empties the head.
   */
  function blow(env: PlayEnv, key = false) {
    if (!held || (breath && breath.on !== 'spores')) return
    // A puff at a toadstool gives way: the clock in the hand is what is meant, and it gets a breath of its own.
    if (breath) lungs.air = 1
    // Left to themselves, people blow a clock with the wind at their back. A child who has walked with it chooses.
    const d = downwind(env.sky.weather.windFrom)
    if (!steered && Math.abs(d.x) > 0.35) env.turn?.({ x: Math.sign(d.x), y: 0 })
    breath = { dir: mouthWay(env.facing), pull: 1, key: true, since: env.sim, over: !key, least: WHOLE, on: 'hand' }
  }

  // ---------- breath ----------

  /**
   * Where the breath really goes: straight at a clock, a leaf or a flying seed that the child is as good as pointing
   * at (`AIM`), and otherwise just as it was pulled.
   */
  function aimed(dir: Point, env: PlayEnv, a: Air, t: number): Point {
    if (held || breath?.on) return dir
    let best = dir,
      most = -Infinity
    const weigh = (p: Point) => {
      const dx = p.x - env.hero.x,
        dy = p.y - env.hero.y,
        d = Math.hypot(dx, dy)
      if (d < 2 || d > JET_REACH) return
      // The nearer of two things is the one that is meant: a breath sent past it to the next would miss both.
      const along = (dx * dir.x + dy * dir.y) / d,
        fit = along - (d / JET_REACH) * 0.4
      if (along > AIM && fit > most) {
        most = fit
        best = { x: dx / d, y: dy / d }
      }
    }
    each(env, (c) => {
      const head = headNow(c, t, a)
      if (head === 'clock' || head === 'damp') weigh(c)
    })
    for (const q of loose.list()) if (q.kind === 'leaf' && q.state === 'rest') weigh(q)
    for (const s of seeds) if (s.age > 0.5) weigh(s)
    return best
  }

  /** One step of the lungs, and of the breath leaving the lips. The breath is a jet in the air that every body feels. */
  function breathing(dt: number, env: PlayEnv, a: Air, t: number) {
    if (breath?.over && env.sim - breath.since >= breath.least) endBreath()
    // A breath from the keys goes where the hero looks, also when the child turns while E is down.
    if (breath?.key) breath.dir = mouthWay(env.facing)
    // The chest fills first, and the clock comes to the lips.
    const out = !!breath && env.sim - breath.since >= BREATH_IN,
      u = breathe(lungs, out, breath?.pull ?? 0, dt)
    puffing = u
    mouth.k = Math.min(1, u / BREATH_U0)
    if (breath && u > 0) {
      along = aimed(breath.dir, env, a, t)
      env.turn?.(along)
      // The lips stand over the hero's own spot on the ground, where everything else keeps its place too.
      const from = { x: env.hero.x + along.x * JET_LIPS, y: env.hero.y + along.y * JET_LIPS },
        jets = env.fields.jets
      if (jets) {
        if (!jet || !jets.includes(jet)) {
          jet = undefined
          if (jets.length < JET_MAX) jets.push((jet = { ...from, dir: along, u0: u, born: env.sim, life: JET_LIFE }))
        } else Object.assign(jet, from, { dir: along, u0: u, born: env.sim })
      }
      if (held && breath.on !== 'spores') loosen(u, env)
      else blowOn(from, env, a, t)
    }
    mouth.at = { x: env.hero.x, y: lips(env).y }
    mouth.dir = along
    if (stalk && (stalk.t += dt) > BREATH_ALL) stalk = undefined
    holdHead(env)
  }
  /** The breath is over. What still sat loose on the head drops off it in a moment, for the wind to take. */
  function endBreath() {
    breath = undefined
    for (const { s } of sitting) s.age = Math.max(s.age, -LAST_ONES)
  }

  /**
   * The breath meets the clock in the hand. Each seed whose hold it beats works loose, and they leave the head one
   * after another while the breath lasts, thick at first. A soft breath takes only the loosest few, and the rest stay.
   */
  function loosen(u: number, env: PlayEnv) {
    const key = heldKey ?? 'held',
      going = lettingGo(key, heldMask, HELD_SEEDS, u, env.sky.weather.windSpeed, true)
    if (going.length === 0) return
    const before = bitsOf(heldMask)
    for (const i of going) heldMask |= 1 << i
    // Picture rule: a clock with only a few seeds left has no drawing, so the rest go with them.
    const all = bitsOf(heldMask) >= HEAD_BARE_AT,
      count = (all ? HELD_SEEDS : bitsOf(heldMask)) - before,
      from = lips(env),
      due = lettingTimes(count, rand),
      // A few seeds are gone in a moment. A whole head takes the whole breath.
      share = count / HELD_SEEDS,
      // Steps that share no factor with the count, so each seed gets a moment and a place of its own.
      skip = count % 5 ? 5 : 3,
      side = count % 7 ? 7 : 4,
      fresh = release(from, HAND, count, 'hero', rand)
    fresh.forEach((s, i) => {
      // Round the button, a little ball of them, in no order.
      const turn = i * 2.4,
        far = i ? 1.5 + 2.4 * Math.sqrt(i / count) : 0
      s.age = -Math.max(1e-6, (due[(i * skip) % count] - BREATH_IN) * share)
      // Some sit on the near side of the ball and some on the far side: it is round.
      sitting.push({ s, dx: Math.cos(turn) * far, dy: (((i * side) % count) / count) * 6 - 3, dh: AT_LIPS - HAND + Math.sin(turn) * far })
    })
    holdHead(env)
    fly(env, fresh)
    logRelease(env, from, HAND / AIR, 'hero', count)
    if (breath && !breath.heard) {
      breath.heard = true
      hooks.sound('puff', 1)
      sproutsLeft = 3
      first('first-puff', from, 2.4)
      farFrom = { x: from.x, y: from.y }
    }
    blownAt = env.wall
    if (!all) return
    // Its last seeds are on their way: the head it came from is bare, and what is left in the hand is a stalk.
    held = false
    if (heldKey) {
      play.blown[heldKey] = minute()
      shed.delete(heldKey)
    }
    heldKey = undefined
    delete play.held
    dirty = true
    stalk = { t: BREATH_IN }
    if (breath) breath.on = 'hand'
  }
  /** Keeps the seeds that have not let go yet on the head in the hand, wherever the hero walks. */
  function holdHead(env: PlayEnv) {
    if (!sitting.length) return
    const at = lips(env)
    for (const { s, dx, dy, dh } of sitting)
      if (s.age < 0) {
        s.x = s.ox = at.x + dx
        s.y = s.oy = at.y + dy
        s.h = HAND + dh
      }
    for (let i = sitting.length - 1; i >= 0; i--) if (sitting[i].s.age >= 0) sitting.splice(i, 1)
  }
  /** The hand is wanted for something else: the breath is over, and whatever is still on the old head goes now. */
  function letAllGo() {
    for (const { s } of sitting) if (s.age < 0) s.age = 0
    sitting.length = 0
    stalk = undefined
    breath = undefined
  }

  /** The breath over what stands and lies in front of the hero: heads, plants and fallen leaves. */
  function blowOn(lips: Point, env: PlayEnv, a: Air, t: number) {
    if (!jet) return
    each(env, (c) => {
      if (distance(c, lips) > JET_REACH) return
      const v = jetAt(jet!, c.x, c.y, env.sim)
      if (Math.hypot(v.x, v.y) < 1) return
      const head = headNow(c, t, a)
      if (head === 'clock') shedHead(c, env, 'hero')
      else if (head === 'damp' && (dripped.get(c.key) ?? -9) < env.sim - 3) {
        dripped.set(c.key, env.sim)
        soggy(c, env)
      }
    })
    for (const [id, p] of leaners) {
      const dx = p.x - lips.x,
        dy = p.y - lips.y,
        far = dx * along.x + dy * along.y
      if (far > -4 && far < 44 && Math.abs(-dx * along.y + dy * along.x) < 9) shove(id, lips, env)
    }
    for (const q of loose.list()) {
      if (q.kind !== 'leaf' || q.state !== 'rest' || distance(q, lips) > JET_REACH) continue
      const v = jetAt(jet, q.x, q.y, env.sim)
      if (Math.hypot(v.x, v.y) > SWEEP_AT && loose.sweep(q, looseWorld(env)) && env.sim - rustled > 0.25) {
        rustled = env.sim
        hooks.sound('rustle')
      }
    }
  }

  // ---------- picking up, carrying and throwing ----------

  /** Trees by the litter cell they stand in, to tell what lies under them. */
  let woods: Map<string, Specimen[]> | undefined
  const cellOf = (x: number, y: number) => Math.floor(x / 128) + ':' + Math.floor(y / 128)
  /** What a place on the ground is like, for the litter: only places a child could see into and walk up to. */
  const litterProbe =
    (env: PlayEnv) =>
    (x: number, y: number): LitterProbe => {
      if (!woods) {
        woods = new Map()
        for (const s of plants) {
          const k = cellOf(s.x, s.y),
            got = woods.get(k)
          if (got) got.push(s)
          else woods.set(k, [s])
        }
      }
      const out: LitterProbe = { ground: 'wall', underTree: false, underConifer: false, nearWater: false }
      if (!env.clear(x, y) || env.marked?.(x, y)) return out
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const s of woods.get(cellOf(x + i * 128, y + j * 128)) ?? []) {
            const d = Math.hypot(s.x - x, (s.y - y) * 1.3)
            if (s.kind === 'tree') {
              if (d > 46) continue
              if (s.taxon === 'pine' || s.taxon === 'spruce') out.underConifer = true
              else out.underTree = true
              // Not among the flowers, nor up against a rock or a post: a small thing would be lost there.
            } else if (d < (s.kind === 'flower' ? 26 : 20)) return { ...out, underTree: false, underConifer: false }
          }
      const kind = env.fields.ground(x, y).kind
      // Rain turns a path to mud and back. The pebbles on it stay.
      out.ground = kind === 'mud' ? 'path' : kind
      for (let i = 0; i < 8 && !out.nearWater; i++) {
        const turn = (i / 8) * Math.PI * 2
        out.nearWater = water(x + Math.cos(turn) * 26, y + Math.sin(turn) * 26)
      }
      return out
    }
  const looseWorld = (env: PlayEnv): LooseWorld => ({
    seed: g.living.seed,
    sim: env.sim,
    hero: env.hero,
    fields: env.fields,
    log: env.log,
    probe: litterProbe(env),
  })
  /** On the water and under the planks: neither seen nor within reach of a hand. */
  const underBridge = (t: LooseThing) => (t.state === 'float' || t.state === 'sunk') && onBridge(t.x, t.y)
  /** The loose thing beside the hero that E would take up. */
  const looseNear = (env: PlayEnv) => loose.nearest(env.hero, PICK, (t) => !underBridge(t))
  /** The id of the loose thing under a finger, if the hero can reach it and has a hand free. */
  function looseAt(p: Point, env: PlayEnv): number | undefined {
    if (held || loose.held || env.hold) return undefined
    return loose.nearest({ x: p.x, y: p.y + 3 }, LOOSE_FINGER, (t) => distance(t, env.hero) <= LOOSE_NEAR && !underBridge(t))?.id
  }
  function take(t: LooseThing, env: PlayEnv): boolean {
    if (held || distance(t, env.hero) > LOOSE_NEAR || !loose.take(t.id)) return false
    letAllGo()
    heldAge = 0
    look(env, t)
    hooks.sound('pick')
    return true
  }
  /** Where a thing leaves the hand: a little way in front, or right here when something stands there. */
  function throwFrom(env: PlayEnv, dir: Point): Point {
    const d = Math.hypot(dir.x, dir.y) || 1,
      p = { x: env.hero.x + (dir.x / d) * 9, y: env.hero.y + (dir.y / d) * 6 }
    return env.fields.ground(p.x, p.y).kind === 'wall' ? { x: env.hero.x, y: env.hero.y } : p
  }
  /**
   * The throw that E makes after being held this many seconds. The longer the arm is drawn back, the more of a flick
   * is in it. A full second is as hard as a child can throw.
   */
  function keyThrow(dir: Point, seconds: number): Throw {
    const k = clamp(seconds, KEY_TOSS, 1),
      flick = KEY_FLICK * k * k
    return throwOf(dir, k, { x: dir.x * flick, y: dir.y * flick })
  }
  /** Throws what is in the hand. One thrown thing is in the air at a time: the next one waits for it to come down. */
  function throwIt(env: PlayEnv, t: Throw, from?: Point, over = false) {
    const kind = loose.held?.kind
    if (!kind) return
    if (loose.flying) {
      waiting = { t, over }
      return
    }
    waiting = undefined
    windup = carry = undefined
    const at = from ?? throwFrom(env, { x: t.vx, y: t.vy })
    env.turn?.({ x: t.vx, y: t.vy })
    const thing = loose.toss(looseWorld(env), at, over ? t : skim(t, kind, at, env.fields), 'hero', over)
    if (!thing) return
    hooks.sound('puff')
    // Whoever is with the child has seen that. In the middle of something it shows or looks at, or ready to change, it
    // lets it go by.
    if (!shows.showing() && !env.noticing && !env.hold && !life.up && !cheering && !ready(env)) day.thrown(thing, env)
  }
  /** Opens the hand over a spot. */
  function drop(env: PlayEnv, at: Point = hand(env)): boolean {
    if (!loose.held) return false
    windup = carry = waiting = undefined
    if (env.fields.ground(at.x, at.y).kind === 'wall') at = env.hero
    return !!loose.drop(looseWorld(env), at)
  }

  /** What a loose thing did in this step, heard and seen where it happened. */
  function heardOf(f: Fact, env: PlayEnv) {
    const wet = f.kind === 'skipped' || f.kind === 'splashed',
      big = f.kind === 'splashed' && f.what !== 'leaf'
    if (wet) {
      if (big) rings.splash(f)
      else rings.touch(f)
      // A seed boat close to a splash is pushed off by it.
      if (big)
        for (const q of floaters) {
          const d = distance(q, f)
          if (d > 20 || d < 0.01) continue
          q.vx = (q.vx ?? 0) + ((q.x - f.x) / d) * SPLASH_PUSH
          q.vy = (q.vy ?? 0) + ((q.y - f.y) / d) * SPLASH_PUSH
        }
    }
    if (!inView(env, f)) return
    if (f.kind === 'bounced') {
      if (f.what !== 'leaf') hooks.sound('tok')
      dust(f.x, f.y, 2)
    } else if (wet) {
      // Each skip is a note higher than the last.
      if (f.kind === 'skipped') hooks.sound('catch', (f.count ?? 1) - 1)
      else hooks.sound('plop')
      if (f.what !== 'leaf' && !env.reduced)
        for (let i = 0; i < 6; i++)
          mote('drip', f.x + (i - 2.5) * 1.4, f.y, {
            h: 2,
            vx: (i - 2.5) * 9,
            vh: (big ? 52 : 34) - Math.abs(i - 2.5) * 9,
            life: 0.7,
            c: '#e9fbff',
          })
    }
  }

  /** The hands stop what they are doing: a moment, a battle or a card has the valley, or the window lost the keys. */
  function idleHands() {
    breath = windup = carry = waiting = leading = flick = undefined
  }

  /** Remembers the quickest flick of the last moment, and gives it back. */
  function flicked(v: Point, env: PlayEnv): Point {
    if (!flick || env.sim - flick.at > FLICK_KEEP || Math.hypot(v.x, v.y) >= Math.hypot(flick.v.x, flick.v.y))
      flick = { v: { x: v.x, y: v.y }, at: env.sim }
    return flick.v
  }

  /** A finger or the mouse does something with the valley. */
  function gesture(m: Gesture, env: PlayEnv) {
    if (env.hold) return idleHands()
    if (m.kind === 'breath') {
      if (m.phase === 'end') {
        if (breath && !breath.key) breath.over = true
        return
      }
      if (m.dir.x === 0 && m.dir.y === 0) return
      const pull = Math.min(1, PULL_HELP + m.pull)
      if (!breath || breath.over) breath = { dir: m.dir, pull, key: false, since: env.sim, over: false, least: BREATH_MIN, on: held ? 'hand' : undefined }
      else if (!breath.key) Object.assign(breath, { dir: m.dir, pull })
    } else if (m.kind === 'windup') {
      if (!loose.held) return
      if (m.phase === 'start') flick = undefined
      const v = flicked(m.flick, env)
      if (m.phase !== 'end') {
        windup = { dir: m.dir, pull: m.pull, key: false, since: windup?.since ?? env.sim }
        if (m.dir.x || m.dir.y) env.turn?.(m.dir)
        return
      }
      windup = undefined
      if (m.pull < THINK_AGAIN) return
      throwIt(env, throwOf(m.dir, m.pull, v))
    } else if (m.kind === 'carry') {
      if (m.phase === 'start') {
        const t = loose.get(m.id)
        flick = undefined
        if (!t || !take(t, env)) return
        carry = { at: m.at, x: { x: t.x, v: 0 }, y: { x: t.y - 3 - t.z, v: 0 } }
      }
      if (!carry) return
      carry.at = m.at
      const v = flicked(m.vel, env)
      if (m.phase !== 'end') return
      const now = { x: carry.x.x, y: carry.y.x }
      carry = undefined
      const under = { x: now.x, y: now.y + HAND_UP + 3 }
      if (Math.hypot(v.x, v.y) > FLING) {
        const t = throwOf(v, 0, v),
          wall = env.fields.ground(under.x, under.y).kind === 'wall'
        throwIt(env, t, wall ? undefined : under)
      }
      // Brought to the hero and let go, it stays in the hand. Anywhere else it falls from where it is.
      else if (distance(now, { x: env.hero.x, y: env.hero.y - 12 }) < 15) heldAge = 0
      else drop(env, under)
    } else if (m.kind === 'lead') {
      const dx = m.at.x - env.hero.x,
        dy = m.at.y - env.hero.y,
        k = Math.min(1, HAND_REACH / (Math.hypot(dx, dy) || 1))
      leading = m.phase === 'end' ? undefined : { x: env.hero.x + dx * k, y: env.hero.y + dy * k }
    }
  }

  /** One step of the hands: the breath, the thing in the hand, and a hand held out while the hero is led along. */
  function handsStep(dt: number, env: PlayEnv, a: Air, t: number) {
    breathing(dt, env, a, t)
    if (loose.held) {
      heldAge += dt
      if (waiting && !loose.flying) throwIt(env, waiting.t, undefined, waiting.over)
      if (windup?.key) Object.assign(windup, { dir: mouthWay(env.facing), pull: Math.min(1, env.sim - windup.since) })
      if (carry) {
        // The thing hangs on a spring from the finger, no farther from the hero than an arm can reach.
        const cx = env.hero.x,
          cy = env.hero.y - 10,
          d = distance(carry.at, { x: cx, y: cy }),
          k = Math.min(1, HAND_REACH / (d || 1))
        critStep(carry.x, cx + (carry.at.x - cx) * k, CARRY_OMEGA, dt)
        critStep(carry.y, cy + (carry.at.y - cy) * k, CARRY_OMEGA, dt)
        loose.hold(carry.x.x, carry.y.x + HAND_UP + 3, HAND_UP)
      } else {
        const at = hand(env),
          back = windup ? 5 + 9 * windup.pull : 0
        loose.hold(
          windup ? env.hero.x - windup.dir.x * back : at.x,
          windup ? env.hero.y - windup.dir.y * back * 0.6 + 1 : at.y + 1,
          HAND_UP,
        )
      }
    } else if (!carry) windup = waiting = undefined
    if (leading) {
      brushPast({ x: leading.x, y: leading.y + 4 }, amidHand, env)
      // A hand trailed over the water leaves rings on it.
      if (water(leading.x, leading.y) && (leadRing -= dt) <= 0) {
        leadRing = 0.22
        mote('ring', leading.x, leading.y, { life: 0.6, c: '#e9fbff' })
      }
    } else amidHand.clear()
  }

  // ---------- kin sight ----------

  /** For a few seconds the child sees what the kin feels: the air, the warm air going up, the water going by. */
  function sight(env: PlayEnv): boolean {
    if (env.hold || env.sim - sightAt < SIGHT + SIGHT_REST) return false
    sightAt = env.sim
    tracers.length = 0
    for (let n = 0; n < 48; n++)
      tracers.push({ x: 0, y: 0, n, age: SIGHT_RIDE * hash2(n, 3), v: { x: 0, y: 0 }, wet: false, rise: 0 })
    for (const q of tracers) setOut(q, env)
    hooks.sound('chirp')
    return true
  }
  /** Puts an arrow at its place in the grid round the hero, eight across and six down. */
  function setOut(q: (typeof tracers)[number], env: PlayEnv) {
    q.x = (Math.round(env.hero.x / SIGHT_GRID) + (q.n % 8) - 3.5) * SIGHT_GRID
    q.y = (Math.round(env.hero.y / SIGHT_GRID) + Math.floor(q.n / 8) - 2.5) * SIGHT_GRID
    feel(q, env)
  }
  /** Reads the same fields every body in the valley moves by. */
  function feel(q: (typeof tracers)[number], env: PlayEnv) {
    const c = env.fields.current(q.x, q.y)
    q.wet = !!c && !onBridge(q.x, q.y)
    q.v = q.wet ? c! : env.fields.wind(q.x, q.y, SIGHT_Z)
    q.rise = q.wet ? 0 : env.fields.rise(q.x, q.y, SIGHT_Z)
  }
  /** One step of kin sight. With less motion the arrows stand still at their places and only turn with the air. */
  function ride(dt: number, env: PlayEnv) {
    if (!tracers.length) return
    if (env.hold || env.sim - sightAt >= SIGHT) {
      tracers.length = 0
      return
    }
    for (const q of tracers) {
      if ((q.age += dt) >= SIGHT_RIDE) {
        q.age -= SIGHT_RIDE
        setOut(q, env)
      } else feel(q, env)
      if (env.reduced) continue
      const k = (q.wet ? WATER : AIR) * dt
      q.x += q.v.x * k
      q.y += q.v.y * k
    }
  }

  /** Where the last hand-blown puff started, to notice when its seeds have gone a long way. */
  let farFrom: Point | undefined

  // ---------- the shy Spriglet ----------

  /** A den for a new game: downwind of the hero, so the first seeds the player sets flying go its way. */
  function firstDen(env: PlayEnv): Point {
    const d = downwind(env.sky.weather.windFrom),
      side = { x: -d.y, y: d.x }
    // Plain grass with nothing growing close by, so the tuft and the ears in it can be seen for what they are.
    // A ripe clock that a gust could lift seeds off, upwind of the spot: the opening gust must come from a real clock.
    const a0 = air(env),
      t0 = minute(),
      ripe: Clock[] = []
    each(env, (c) => {
      if (headNow(c, t0, a0) === 'clock' && distance(c, env.hero) >= 40) ripe.push(c)
    })
    const gusty = (p: Point) =>
      ripe.some((c) => {
        const along = (p.x - c.x) * d.x + (p.y - c.y) * d.y,
          across = Math.abs(-(p.x - c.x) * d.y + (p.y - c.y) * d.x)
        return along > 30 && along < 200 && across < 70
      })
    const fits = (p: Point, garden: boolean, gust: boolean, edge: number) =>
      (!gust || gusty(p)) &&
      env.clear(p.x, p.y) &&
      env.clear(p.x - 12, p.y) &&
      env.clear(p.x + 12, p.y) &&
      !plants.some((s) => Math.abs(s.x - p.x) < 30 && Math.abs(s.y - p.y) < 24) &&
      // Well clear of the cottage, the signpost and the bean beds: a tuft in the grass, not in the garden frames.
      // (On a narrow screen there may be no such place, and then the beds are borne.)
      (!garden ||
        (!plants.some((s) => s.kind === 'structure' && Math.abs(s.x - p.x) < 44 && Math.abs(s.y - p.y) < 34) &&
          !(Math.abs(BEANS_AT.x - p.x) < 50 && Math.abs(BEANS_AT.y - p.y) < 36))) &&
      trailDistance(p.x, p.y, 44) > 38 &&
      // Room to run under seeds as they pass over: no river just downwind.
      env.open(p.x + d.x * 45, p.y + d.y * 45) &&
      env.open(p.x + d.x * 90, p.y + d.y * 90) &&
      Math.abs(p.x - env.hero.x) < env.w / 2 - edge &&
      Math.abs(p.y - env.hero.y) < env.h / 2 - 52
    // Best first: clear of the garden and with a clock upwind; then either; then neither.
    // On a narrow screen there may be no such place well inside the picture, and then it may stand nearer the edge.
    for (const [garden, gust, edge] of [
      [true, true, 46],
      [false, true, 46],
      [true, false, 46],
      [true, true, 24],
      [false, true, 24],
      [false, false, 46],
      [false, false, 24],
    ] as const) {
      for (const far of [118, 100, 136, 84, 150, 70])
        for (const off of [0, 34, -34, 68, -68, 100, -100]) {
          const p = { x: env.hero.x + d.x * far + side.x * off, y: env.hero.y + d.y * far + side.y * off }
          if (fits(p, garden, gust, edge)) return p
        }
      for (const r of [110, 90, 130, 70])
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2,
            p = { x: env.hero.x + Math.cos(a) * r, y: env.hero.y + Math.sin(a) * r * 0.75 }
          // Downwind of the hero, so the first seeds the player sets flying go its way.
          if (Math.cos(a) * d.x + Math.sin(a) * d.y < 0.2) continue
          if (fits(p, garden, gust, edge)) return p
        }
    }
    return { x: env.hero.x + 80, y: env.hero.y + 40 }
  }
  const wantsShy = () => !g.team.some((m) => m.id === 'pip') && g.curiosity?.emerged.pip === undefined
  /** Spriglets fold up in the dark and keep out of the rain: then it only sleeps in its den. */
  const awake = (env: PlayEnv) => env.sky.daylight && env.sky.weather.rain <= 0
  function tendShy(dt: number, env: PlayEnv) {
    if (!wantsShy()) {
      trek = carried = undefined
      if (shy) {
        shy = undefined
        delete play.trust
        delete play.den
        dirty = true
      }
      return
    }
    if (!shy) {
      if (shyChecked && !play.den) return
      shyChecked = true
      const den = play.den && env.clear(play.den.x, play.den.y) ? play.den : firstDen(env)
      shy = freshShy(den, play.trust ?? 0, play.nudged === true)
      play.den = { x: Math.round(den.x), y: Math.round(den.y) }
      dirty = true
    }
    if (!awake(env)) {
      // A clock it was carrying goes back where it was.
      trek = carried = undefined
      shy.state = 'hide'
      shy.hop = 0
      shy.emote = undefined
      if (inView(env, shy) && airRand() < dt * 0.5)
        mote('zed', shy.x + 5, shy.y, { h: 12, vh: 7, vx: 3, life: 1.6, c: '#dfe8ff' })
      return
    }
    if (trek) return follow(shy, trek, dt, env)
    const before = shy.state
    const events = stepShy(shy, dt, {
      hero: env.hero,
      moving: env.moving,
      seeds,
      open: env.clear,
      free: env.open,
      grip: gripOn(env),
      seen: (p) => inView(env, p, -34),
      clock: nearClock(dt, env),
      holding: held,
      rand,
    })
    for (const e of events) {
      if (e.kind === 'caught') caught(shy, e.seed, env)
      else if (e.kind === 'leapt') hooks.sound('chirp')
      else if (e.kind === 'nudged') {
        play.nudged = true
        dirty = true
        hooks.sound('chirp')
      } else if (e.kind === 'took') {
        const c = ripeNear(env, e.at, 14)
        if (c) {
          carried = c.key
          hooks.sound('pick')
        } else Object.assign(shy, { state: 'come', t: 0, to: undefined, capT: FETCH_AFTER - 8 })
      } else if (e.kind === 'gave') {
        const c = carried
        carried = undefined
        // Put down at the hero's feet, the clock is in their hand. If the hero has run off, it goes back on its stalk.
        if (c && !held && distance(e.at, env.hero) < 70) {
          // One thing at a time: the hand opens for the gift.
          drop(env)
          letAllGo()
          heldMask = goneFrom(c)
          steered = false
          held = true
          heldKey = c
          heldAge = 0
          play.held = c
          dirty = true
          hooks.sound('pick')
        }
      } else if (e.kind === 'fled') {
        hooks.sound('squeak')
        dust(shy.x, shy.y, 5)
      } else if (e.kind === 'asked') hooks.sound('chirp')
      else if (e.kind === 'befriended') {
        const at = { x: shy.x, y: shy.y }
        for (let i = 0; i < 12; i++)
          mote('glint', at.x + (rand() - 0.5) * 34, at.y - rand() * 26, {
            life: 0.5 + rand() * 0.6,
            vh: 8,
            h: 4,
            c: i % 2 ? '#fffbe0' : '#c9f7a8',
          })
        shy = undefined
        carried = undefined
        delete play.trust
        delete play.den
        delete play.nudged
        dirty = true
        hooks.sound('friend')
        // The join first (it starts its celebration), then the sketch, which waits for the celebration's turn.
        hooks.befriended('pip', at)
        first('first-friend', at)
        return
      }
    }
    brushBy(shy, env)
    // While it sits asking, the clock it keeps looking at glows softly: that one.
    pointed =
      (shy.state === 'sit' || shy.state === 'nudge') && !held && shy.trust >= BOLD && shy.trust < 1
        ? (near ?? undefined)
        : undefined
    // It has seen what is in the hero's hand.
    if (held && !shy.emote && (shy.state === 'sit' || shy.state === 'peek'))
      shy.emote = { kind: 'seed', left: 1.4 }
    // It is curious about the player. Left far behind, it comes after them along the way they went, and ducks into
    // the grass near them: it has been following.
    // (It peeks out every few seconds while it hides, so a peek must not start the waiting again.)
    if ((shy.state === 'hide' || shy.state === 'peek') && distance(shy, env.hero) > FOLLOW + 30 && !inView(env, shy, 60)) {
      if ((farAge += dt) > 7) {
        farAge = 0
        tagAlong(shy, env)
      }
    } else farAge = 0
    if (shy.state === 'come' && before === 'hide' && shy.trust < BOLD) first('first-still', shy)
    // What it has come to feel, and where it lives, are kept as they change: a gift of seeds is not lost on a reload.
    const trust = Math.round(shy.trust * 1000) / 1000,
      den =
        shy.state === 'hide' || shy.state === 'sit' || shy.state === 'peek'
          ? { x: Math.round(shy.x), y: Math.round(shy.y) }
          : { x: Math.round(shy.home.x), y: Math.round(shy.home.y) }
    if (
      events.length ||
      shy.state !== before ||
      !play.den ||
      Math.abs(trust - (play.trust ?? -1)) >= 0.02 ||
      distance(den, play.den) > 6
    ) {
      play.trust = trust
      play.den = den
      dirty = true
    }
  }
  /** The ripe clock nearest the hero within a few strides, looked for a few times a second. */
  function nearClock(dt: number, env: PlayEnv): Point | undefined {
    if ((nearWait -= dt) <= 0) {
      nearWait = 0.25
      // A clock a few steps off, so that turning to look at it shows; one right at the hero's feet only if none else.
      // The wind strips whole patches of heads now and then, so the nearest ripe clock is not always one the kin
      // can get to. It asks for one it has a straight open run to, if there is one.
      const from = shy,
        run = from ? (c: Clock) => openRun(from, c, env.open) : undefined
      near = held
        ? undefined
        : ((run && (ripeNear(env, env.hero, 150, 30, run) ?? ripeNear(env, env.hero, 150, 0, run))) ??
          ripeNear(env, env.hero, 150, 30) ??
          ripeNear(env, env.hero, 150))
    }
    return near && !held ? near : undefined
  }
  /** Whether a small animal can run straight from one place to another. */
  const openRun = (from: Point, to: Point, open: (x: number, y: number) => boolean) => {
    const n = Math.ceil(distance(from, to) / 8)
    for (let i = 1; i <= n; i++)
      if (!open(from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n)) return false
    return true
  }
  /** Ground a kin can cross when it follows the hero: whatever is open, and the bridges the hero went over. */
  const crossable = (env: PlayEnv) => (x: number, y: number) => env.open(x, y) || onBridge(x, y)
  const gripOn = (env: PlayEnv) => (x: number, y: number) => env.fields.ground(x, y).grip

  /** The hero leaves a print every few steps. A hero moved by assignment has not walked, so the prints start again. */
  function leavePrint(env: PlayEnv) {
    const last = prints[prints.length - 1],
      gap = last ? distance(last, env.hero) : Infinity
    if (gap < PRINT) return
    if (gap > 40) {
      prints.length = 0
      trek = undefined
    }
    prints.push({ x: env.hero.x, y: env.hero.y })
    if (prints.length > PRINTS) prints.shift()
    if (trek) trek.route.push({ x: env.hero.x, y: env.hero.y })
  }
  /** A kin left behind sets off after the hero on its own legs, along the prints the hero left. */
  function tagAlong(k: Shy, env: PlayEnv) {
    const free = crossable(env)
    // It joins the prints at the newest one it can run straight to. With none of those, at the nearest.
    let from = -1,
      near = Infinity,
      nearest = 0
    for (let i = prints.length - 1; i >= 0 && from < 0; i--) {
      const d = distance(k, prints[i])
      if (d < near) {
        near = d
        nearest = i
      }
      if (d < FOLLOW + 60 && openRun(k, prints[i], free)) from = i
    }
    trek = {
      route: prints.slice(from < 0 ? nearest : from).map((p) => ({ x: p.x, y: p.y })),
      vel: { vx: 0, vy: 0 },
      stuck: 0,
    }
    k.state = 'home'
  }
  /**
   * One step of that run. It ends at the edge of the view, where the kin makes for a tuft of grass near the hero. On a
   * bridge there is no grass, so it runs on to the bank first, and waits a few steps off if the hero is in the way.
   */
  function follow(k: Shy, run: NonNullable<typeof trek>, dt: number, env: PlayEnv) {
    k.t = 0
    k.hop = 0
    const seen = inView(env, k, 26)
    if ((seen && env.open(k.x, k.y)) || run.route.length === 0) {
      trek = undefined
      const den = tuftFor(k, env)
      Object.assign(k, { home: den, to: { ...den }, vx: run.vel.vx, vy: run.vel.vy })
      return
    }
    const hold = gripOn(env)(k.x, k.y),
      wait = distance(k, env.hero) < ROOM
    stepWalker(run.vel, wait ? { x: 0, y: 0 } : routeWant(k, run.vel, run.route, TREK, 1, hold), TREK, 1, hold, dt)
    if (Math.abs(run.vel.vx) > 1) k.face = run.vel.vx > 0 ? 1 : -1
    slideMove(k, run.vel, dt, crossable(env))
    run.stuck = !seen && Math.hypot(run.vel.vx, run.vel.vy) < 2 ? run.stuck + dt : 0
    if (run.stuck > 0.5) {
      trek = undefined
      turnUp(k, env)
    }
  }
  /** A tuft near the hero that a kin at the edge of the view can run to without passing close by the hero. */
  function tuftFor(k: Shy, env: PlayEnv): Point {
    const wide = (p: Point) => {
      const dx = p.x - k.x,
        dy = p.y - k.y,
        at = clamp(((env.hero.x - k.x) * dx + (env.hero.y - k.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      return distance({ x: k.x + dx * at, y: k.y + dy * at }, env.hero) > ROOM && openRun(k, p, env.open)
    }
    const den = firstDen(env)
    if (env.clear(den.x, den.y) && wide(den)) return den
    const a0 = Math.atan2(k.y - env.hero.y, k.x - env.hero.x)
    for (const turn of [0, 0.3, -0.3, 0.7, -0.7, 1.2, -1.2])
      for (const r of [110, 90, 130]) {
        const p = { x: env.hero.x + Math.cos(a0 + turn) * r, y: env.hero.y + Math.sin(a0 + turn) * r }
        if (inView(env, p, -24) && env.clear(p.x, p.y) && wide(p)) return p
      }
    return { x: k.x, y: k.y }
  }
  /**
   * GAME RULE, not physics. A kin with no way to follow (the game was opened with the hero far off, so there are no
   * prints, or something stands in its way) turns up beyond the edge of the view instead, where nobody can see
   * it come, and runs in from there on its own legs.
   */
  function turnUp(k: Shy, env: PlayEnv) {
    k.state = 'hide'
    const den = firstDen(env)
    if (!env.clear(den.x, den.y)) return
    const a0 = Math.atan2(den.y - env.hero.y, den.x - env.hero.x)
    for (const turn of [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5]) {
      const ux = Math.cos(a0 + turn),
        uy = Math.sin(a0 + turn)
      let p = { x: den.x, y: den.y },
        ok = true
      for (let d = 8; d < 440; d += 8) {
        p = { x: den.x + ux * d, y: den.y + uy * d }
        if (!env.open(p.x, p.y)) ok = false
        if (!ok || !inView(env, p, 26)) break
      }
      if (!ok || inView(env, p, 26)) continue
      Object.assign(k, { x: p.x, y: p.y, home: den, to: { ...den }, state: 'home', t: 0, vx: 0, vy: 0 })
      return
    }
    // No way to run in unseen: it waits where it is and tries again later. It never pops into view.
  }
  function caught(k: Point, seed: Seed, env: PlayEnv) {
    catchRun = catchAge < 2.5 ? catchRun + 1 : 0
    catchAge = 0
    hooks.sound('catch', catchRun)
    mote('glint', seed.x, seed.y - seed.h, { life: 0.45, c: '#fffbe0' })
    play.tally.caught = (play.tally.caught ?? 0) + 1
    // A seed the wind brought is a quiet bonus; the first catch to write down is one the child sent.
    if (k === shy) shyCheer = Math.max(shyCheer, GLAD_FACE.catch)
    else smile = Math.max(smile, GLAD_FACE.catch)
    if (seed.by === 'hero' && inView(env, k)) {
      first('first-catch', k)
      if (env.lead === 'pip') day.proud()
    }
  }
  /** A kin running through the clocks sets them off too. */
  function brushBy(k: Shy, env: PlayEnv) {
    if (k.state !== 'chase' && k.state !== 'flee' && k.state !== 'home') return
    brushPast(k, amidKin, env)
    const c = ripeNear(env, k, BRUSH)
    if (c) puff(c, 'kin', env, 6)
  }
  /**
   * The Spriglet knows the game. The moment the hero has a clock in hand it bounds off downwind, to where the
   * seeds will come over, and waits there looking back. It is showing which way the wind blows, without a word.
   */
  function tendScout(dt: number, env: PlayEnv) {
    const from = hand(env),
      w = env.fields.wind(env.hero.x, env.hero.y, Z_REF),
      speed = Math.hypot(w.x, w.y) || 1,
      // The wind is slower near the ground, so the guess uses its mean over the fall from the hand.
      slow = meanProfile(HAND / AIR),
      // Half way, to where the seeds come by low. One that was told where they go waits where they come down.
      told = life.knows('show-downwind'),
      far = distance(from, landingGuess(from, HAND, { x: w.x * slow, y: w.y * slow })),
      reach = told ? clamp(far, 46, 170) : clamp(far * 0.5, 46, 118)
    // As far downwind as open ground goes, up to where the first seeds would dip low enough to catch.
    let to: Point | undefined
    for (let r = 30; r <= reach; r += 8) {
      const p = { x: env.hero.x + (w.x / speed) * r, y: env.hero.y + (w.y / speed) * r }
      if (!env.open(p.x, p.y)) break
      to = p
    }
    scout ??= {
      x: env.partner.x,
      y: env.partner.y,
      hop: 0,
      face: 1,
      t: 0,
      look: 0,
      vel: { vx: env.partnerVel?.vx ?? 0, vy: env.partnerVel?.vy ?? 0 },
      leap: { ...leapNow() },
    }
    const k = scout
    k.t += dt
    // The wind swings, and its place with it. It does not shuffle after every little swing.
    if (k.rest && to && distance(k.rest, to) > SHIFT) k.rest = undefined
    if (!k.rest && (!to || distance(k, to) < 5)) k.rest = to ?? { x: k.x, y: k.y }
    const hold = env.fields.ground(k.x, k.y).grip,
      want = { x: 0, y: 0 }
    if (!k.rest && to) {
      const d = distance(k, to),
        share = Math.min(1, arriveSpeed(d, SCOUT, hold) / SCOUT.top) / d
      want.x = (to.x - k.x) * share
      want.y = (to.y - k.y) * share
      k.face = to.x >= k.x ? 1 : -1
    }
    stepWalker(k.vel, want, SCOUT, 1, hold, dt)
    if (k.vel.vx || k.vel.vy) {
      // It keeps to open ground. If it was led somewhere that is not (a bridge, a bank), it may walk off it.
      const stray = !env.open(k.x, k.y)
      if (slideMove(k, k.vel, dt, (x, y) => stray || env.open(x, y)) && !k.rest) k.rest = to
      if (k.rest && Math.hypot(k.vel.vx, k.vel.vy) < 0.5) k.vel.vx = k.vel.vy = 0
      brushPast(k, amidKin, env)
    }
    if (k.rest) {
      // Waiting: it faces the hero and bounces on the spot now and then.
      k.face = env.hero.x >= k.x ? 1 : -1
      if ((k.look -= dt) <= 0) {
        k.look = 3.6
        k.emote = { kind: 'seed', left: 1.5 }
      }
    }
    // Each bounce is thrown and left to gravity: one after another at a trot, two in a row while it waits.
    if (k.leap.z <= 0 && (!k.rest || k.t % 2.4 < 0.3)) k.leap.vz = hopStart(TROT_HOP)
    if (k.leap.vz !== 0 || k.leap.z > 0) hopStep(k.leap, dt)
    k.hop = k.leap.z
    if (scout.emote && (scout.emote.left -= dt) <= 0) scout.emote = undefined
  }
  /** The seeds the Spriglet has let go of, kept while it is back at the hero's side. */
  let past: Pick<Shy, 'letGo' | 'tired'> = {}
  /** Once it has joined, the Spriglet still cannot let a seed go by. */
  function tendPal(dt: number, env: PlayEnv) {
    if (!pal && past.tired) past.tired = Math.max(0, past.tired - dt)
    // It is one kin: while it bounces and runs its round (cheer.ts) it is not off after seeds as well. One that is ready
    // to change stays by the hero's side, glowing, and lets the seeds go by. And in the middle of a show of its own it
    // is watching the seeds of the show.
    if (cheering || env.lead !== 'pip' || env.hold || shows.on || ready(env)) {
      pal = scout = undefined
      return
    }
    if (!pal) {
      const at = scout ?? env.partner,
        // What it lets go itself it watches. And with something of its own in mind, or a gust to get out of, a seed
        // the wind shook loose is only a seed: one the child sends is another matter. Out of breath, it only looks.
        off = !day.spent && seeds.some((s) => tempts(s, at))
      // On top of a rock it has to hop down first.
      if (life.up && (off || held)) {
        scout = undefined
        return life.down(env)
      }
      if (off) {
        // Whatever run it was on, it goes on from that.
        const going = scout?.vel ?? env.partnerVel ?? { vx: 0, vy: 0 }
        pal = { ...freshShy(at, 0.99), ...past, state: 'sit', home: { x: env.hero.x, y: env.hero.y }, ...going }
        scout = undefined
      } else if (held && !day.greeting && !day.spent) tendScout(dt, env)
      else scout = undefined
      if (!pal) return
    }
    pal.home = { x: env.hero.x, y: env.hero.y }
    pal.trust = Math.min(pal.trust, 0.99)
    const events = stepShy(pal, dt, {
      hero: env.hero,
      moving: env.moving,
      seeds,
      open: env.clear,
      free: env.open,
      grip: gripOn(env),
      rand,
    })
    for (const e of events) {
      if (e.kind === 'caught') caught(pal, e.seed, env)
      else if (e.kind === 'leapt') hooks.sound('chirp')
    }
    brushBy(pal, env)
    // When the seeds are gone it trots back to the hero's side.
    if (
      pal.state === 'sit' ||
      pal.state === 'come' ||
      pal.state === 'hide' ||
      pal.state === 'peek' ||
      pal.state === 'flee' ||
      pal.state === 'home'
    ) {
      past = { letGo: pal.letGo, tired: pal.tired }
      pal = undefined
    }
  }

  /**
   * A stroke for the player's own kin. It is always welcome and never opens a page (its page is behind its name on the
   * screen): it leans into the hand and purrs, and the more strokes, the gladder. True when there was a kin to stroke.
   */
  function pat(env: PlayEnv): boolean {
    if (!env.lead || env.hold) return false
    // One that is wondering about something takes it as a yes.
    if (shows.wondering && shows.answer(env)) return true
    const busy = atWork()
    glad = stroke(glad, busy ?? env.partner, env.hero)
    // Where it rests a stroke is a quiet thing. It gets up to come over from farther off, and for a twirl.
    const rises = (glad.coming || twirls(glad)) && !!busy && busy === day.at && day.rise(env)
    // At something of its own, or low against a gust: it shows it has felt it, and goes on.
    if (busy ? !rises : life.bracing) {
      glad.coming = false
      glad.leans = true
    }
    if (pal ?? scout) (pal ?? scout)!.emote = { kind: 'heart', left: 1.4 }
    smile = Math.max(smile, GLAD_FACE.stroke)
    day.stroked(env)
    hooks.sound(glad.n === 1 ? 'purr' : 'chirp')
    hooks.again?.(shows.again())
    return true
  }
  function tendGlad(dt: number, env: PlayEnv) {
    if (!glad) return
    if (!env.lead) return void (glad = undefined)
    if (glad.t >= MORE) return void (glad = undefined)
    const busy = atWork() ?? (glad.leans ? env.partner : undefined)
    if (busy) {
      glad.t += dt
      glad.coming = false
      // Its gladness goes along, so that it stands where the run leaves it and not where it was stroked.
      glad.x = busy.x
      glad.y = busy.y
      return
    }
    const before = glad.t,
      came = glad.coming
    stepGlad(glad, dt, env.hero, env.open, env.reduced)
    if (glad.coming || env.reduced) return
    // As it leaves the ground it scatters a little of what it is made of: leaves, sparks, drops, dust.
    if ((before === 0 || came) && glad.t > 0 && glad.t < 0.1) {
      const [kind, a, b] = GLADNESS[env.lead]
      for (let i = 0; i < 4 + 2 * Math.min(glad.n, 4); i++)
        mote(kind, glad.x + (airRand() - 0.5) * 26, glad.y + 1, {
          h: 8 + airRand() * 20,
          vx: (airRand() - 0.5) * 30,
          vh: kind === 'drip' ? -16 : kind === 'leaf' ? -6 : 10 + airRand() * 12,
          life: 0.6 + airRand() * 0.7,
          c: i % 2 ? a : b,
        })
    }
  }

  // ---------- one step, and one frame ----------

  /** Where each kin was one step ago, to draw it between two steps. */
  const was = new WeakMap<object, { x: number; y: number; hop: number }>()
  const between = (k: Point & { hop?: number }, env: PlayEnv, hop = k.hop ?? 0) => {
    const p = was.get(k),
      u = (env.late ?? 0) / STEP
    if (!p || Math.hypot(p.x - k.x, p.y - k.y) > 20) return { x: k.x, y: k.y, hop }
    return { x: k.x + (p.x - k.x) * u, y: k.y + (p.y - k.y) * u, hop: hop + (p.hop - hop) * u }
  }

  /** How many wind streaks the air wants now: across the view, and close to the hero. */
  const streakWant = (env: PlayEnv) => ({
    want: clamp(Math.round(env.sky.weather.windSpeed * 1.15), 1, 12),
    wantNear: clamp(Math.round(env.sky.weather.windSpeed * 0.8), 2, 6),
  })

  /**
   * Where a new streak sets off: of three places drawn by lot, the one where the air moves most freely. So most
   * start in open ground rather than close behind a tree, where the air hardly moves and there is little to see.
   */
  const streakSpot = (env: PlayEnv, draw: () => Point): Point => {
    let best = env.hero,
      most = -1
    for (let i = 0; i < 3; i++) {
      const p = draw(),
        w = env.fields.wind(p.x, p.y, STREAK_Z),
        speed = Math.hypot(w.x, w.y)
      if (speed > most) {
        most = speed
        best = p
      }
    }
    return best
  }

  /**
   * Once a drawn frame, on real time: only what belongs to the frame and not to the physics. The music hears the
   * gust, the music's fresh notes are seen, and the save is written now and then.
   */
  function update(real: number, env: PlayEnv) {
    env0 = env
    mayPaint = true
    const asked = shows.wondering || shows.view()?.phase === 'ask' || day.asks
    fade(
      restStep(
        rest,
        {
          friend: !!env.lead,
          busy: env.moving || env.hold || handsFull() || asked || !!env.asked || day.playing || !!cheering,
          waits: !!env.reading || !!env.noticing || shows.showing(),
        },
        real,
      ) === 'quiet',
    )
    hooks.heard?.({
      gust: Math.max(
        0,
        Math.min(1, (gustShare(env, env.hero.x, env.hero.y) - 0.55) / 0.9),
      ),
      shy: shy
        ? {
            trust: shy.trust,
            close: stillAge > 1.2 && Math.hypot(shy.x - env.hero.x, shy.y - env.hero.y) < 230,
          }
        : undefined,
    })
    if (!env.reduced) {
      const { want, wantNear } = streakWant(env)
      // The wind's own notes in the music are seen as well as heard: one more streak sets off on each (src/stir).
      for (const hit of stir.fresh())
        if (hit.part === 'fig' && streaks.length < want + wantNear + 3)
          streaks.push({
            x: env.cam.x + scatter(hit, 0) * env.w,
            y: env.cam.y + scatter(hit, 1) * env.h,
            age: 0,
            life: 1.2 + 1.2 * hit.vel,
            trail: [],
            h: 0,
            id: streakId++,
          })
    }
    if (minute() % 60 === 0) tidyBlown(play, minute())
    if (dirty && (saveWait -= real) <= 0) {
      dirty = false
      saveWait = 4
      hooks.persist()
    }
  }

  /** One fixed physics step of `dt` seconds: everything that moves or keeps time. */
  function step(dt: number, env: PlayEnv) {
    env0 = env
    for (const k of [shy, pal, scout, cheering, glad]) if (k) was.set(k, { x: k.x, y: k.y, hop: k.hop })
    if (shows.body) was.set(shows.body, { x: shows.body.x, y: shows.body.y, hop: shows.body.leap.z })
    const a = air(env),
      t = minute()
    // A head that was in the hand when the page closed is in the hand again, if it is still a ripe clock.
    if (play.held && !held) {
      let back: Clock | undefined
      each(env, (c) => {
        if (c.key === play.held) back = c
      })
      if (back && headNow(back, t, a) === 'clock') {
        held = true
        heldKey = back.key
        heldAge = 0
        heldMask = goneFrom(back.key)
      } else delete play.held
    }
    catchAge += dt
    plopAge += dt
    sproutAge += dt
    if (held) heldAge += dt
    if (env.moving && heldAge > 0.15) steered = true
    hush = Math.max(0, hush - dt)
    for (const w of telling) w.left -= dt
    // (Nor is anything told while the companion is in the middle of a sentence, or waits for an answer.)
    if (telling.length && telling[0].left <= 0 && !talking() && !env.asked) {
      const { id, at, very } = telling.shift()!,
        // The puff's own lifts off from among the child's seeds, wherever they have got to.
        mine = id === 'first-puff' ? seeds.filter((s) => s.by === 'hero' && s.age > 0 && inView(env, s, -20)) : []
      if (very) hush = QUESTION
      hooks.first(id, mine.length ? { x: mean(mine, (s) => s.x), y: mean(mine, (s) => s.y - s.h) } : at, very)
    }
    leavePrint(env)
    // Walking through flowers parts them.
    if (env.moving) brushPast(env.hero, amidHero, env)
    else amidHero.clear()
    stillAge = env.moving ? 0 : stillAge + dt
    if (env.hold) idleHands()
    handsStep(dt, env, a, t)
    if (!env.hold) {
      // Brushing through a ripe clock sets its seeds off; a clock shut for the wet only drips.
      if (env.moving && !held) {
        each(env, (c) => {
          if (Math.abs(c.x - env.hero.x) > BRUSH || Math.abs(c.y - env.hero.y) > BRUSH) return
          const head = headNow(c, t, a)
          if (head === 'clock') puff(c, 'hero', env)
          else if (head === 'damp' && (dripped.get(c.key) ?? -9) < env.sim - 3) {
            dripped.set(c.key, env.sim)
            soggy(c, env)
          }
        })
      }
      // Now and then a gust shakes a few seeds loose by itself. The first one of a new game passes the den.
      if ((gustWait -= dt) <= 0) {
        gustWait = 16 + rand() * 22
        strayGust(env, a)
      }
      // The opening gust has reached its clock (see `strayGust`).
      if (helped && env.sim >= helped.at) {
        const c = helped.clock
        helped = undefined
        if (headNow(c, t, a) === 'clock') puff(c, 'gust', env, 6)
      }
      if (!quietStart(env)) shedHeads(env, a, t)
      else if ((quietAge += dt) > QUIET || (shy?.trust ?? play.trust ?? 0) >= BOLD) opened = true
      pointed = undefined
      tendShy(dt, env)
      tendPal(dt, env)
      if (soon && !day.greeting) {
        cheering = startCheer(soon.kind, env.partner, soon.to)
        soon = undefined
      }
      if (cheering && (!env.lead || !stepCheer(cheering, dt, env.hero, env.open))) cheering = undefined
      tendGlad(dt, env)
    } else {
      pal = scout = pointed = cheering = soon = glad = undefined
      // A clock the kin was carrying goes back where it was.
      carried = undefined
    }

    calm ??= freshCalm(env.sim)
    if (env.lead) joinedAt ??= env.sim
    countDeeds()
    shows.step(dt, env)
    if (shows.body && (shows.body.vel.vx || shows.body.vel.vy)) brushPast(shows.body, amidKin, env)
    // One body, one boss, highest first: a battle or a moment, a run for joy, a notice, a show, a chase after seeds or a
    // place to wait for them, then what it does of its own accord, its own day, the hops of a stroke, and else it
    // follows the hero.
    const after = pal?.after,
      mine = pal && !seeds.some((s) => s.n === after && s.by === 'hero')
    life.step(
      dt,
      env,
      !env.hold && !env.noticing && !shows.showing() && !cheering && !gladly() && !ready(env) && !scout && (!pal || !!mine) && !day.taken,
      !pal && !day.asleep,
    )
    if (life.on) pal = undefined
    if (life.legs && (life.legs.vel.vx || life.legs.vel.vy)) brushPast(life.legs, amidKin, env)
    // Last of all its own day. A show that waits its turn lets it finish a game, and nothing new begins meanwhile.
    // One that rests does not get up for a line that floats by.
    const looks = env.noticing && !(env.sketched && day.on && !day.busy),
      free = !env.hold && !looks && !shows.on && (!shows.showing() || day.busy) && !pal && !scout && !life.on && !cheering
    day.step(dt, env, free && !gladly(), free)
    if (day.at && (day.at.vx || day.at.vy)) brushPast(day.at, amidKin, env)
    let aim = shows.on || cheering || (!life.on && (pal || scout)) ? UPRIGHT : !life.on && day.poses(env) ? day.aim(env) : life.aim
    // A child who sits is lower, and a kin before them would hide their face. It makes a little room.
    const by = life.legs ?? day.at
    if (restOf(rest) !== 'up' && by && (aim.sits || aim.lie) && distance(by, env.hero) < 20) {
      const room = ROOM_FOR_FACE + ((env.lead && BROADER[env.lead]) || 0)
      aim = { ...aim, dx: aim.dx + (by.x < env.hero.x ? -room : room) }
    }
    pose = easePose(pose, aim, dt)
    if (aim === UPRIGHT && isUpright(pose)) pose = UPRIGHT
    handOver(dt)
    lookFriend(dt, env, aim)
    if (shy) lookShy(dt, env, shy)
    // Nor does a sketch fly while the kin sleeps against the child: it waits.
    const sketch = nextSketch(sketches, env.sim, env.hold || !!env.noticing || !!env.reading || day.asleep || talking() || telling.length > 0)
    if (sketch) first(sketch.id, inView(env, sketch.at) ? sketch.at : env.partner)
    // Seeds fly on, and come down.
    // A seed that climbed out of the meadow, or stayed up too long to follow, did not land: it left.
    const down = stepSeeds(seeds, dt, seedAir(env), (s) => leftFact(env, s))
    for (const s of seeds) {
      // What the breath itself pushed up is not rising air: a flight is measured from where the breath leaves it.
      if (mouth.k > 0 && s.by === 'hero' && breathAt(mouth, s.x, s.y, s.h - AT_LIPS).z) {
        s.lo = s.h
        s.up = 0
      }
      // A seed that has climbed above the lowest point of its flight was lifted by rising air: written down once.
      if (!s.rose && (s.up ?? 0) >= ROSE_AT) {
        s.rose = true
        env.log.push({
          kind: 'rose',
          t: env.sim,
          id: s.n,
          what: 'seed',
          by: factBy(s.by),
          x: s.x,
          y: s.y,
          from: { x: s.ox ?? s.x, y: s.oy ?? s.y },
          aloft: s.age,
          up: s.up,
          ...(s.tag ? { tag: s.tag } : {}),
        })
      }
      if (s.rose && s.by === 'hero' && play.firsts['first-lift'] === undefined && inView(env, s)) first('first-lift', s)
    }
    for (const d of down) {
      const from = { x: d.seed.ox ?? d.x, y: d.seed.oy ?? d.y }
      env.log.push({
        kind: 'landed',
        t: env.sim,
        id: d.seed.n,
        what: 'seed',
        by: factBy(d.seed.by),
        x: d.x,
        y: d.y,
        from,
        aloft: d.seed.age,
        far: distance(d, from),
        wind: d.seed.age > 0 ? (d.seed.sum ?? 0) / d.seed.age : 0,
        up: d.seed.up ?? 0,
        ground: groundKind(env, d.x, d.y, d.on),
        ...(d.seed.tag ? { tag: d.seed.tag } : {}),
      })
      if (d.on === 'water') {
        // It does not sink: it floats, and the water carries it on for a few seconds before it is gone.
        mote('ring', d.x, d.y, { life: 0.7, c: '#e9fbff' })
        if (plopAge > 0.25 && inView(env, d)) {
          plopAge = 0
          hooks.sound('plop')
        }
        if (floaters.length < 60) floaters.push({ x: d.x, y: d.y, age: 0, by: d.seed.by, n: d.seed.n, tag: d.seed.tag })
        continue
      }
      // A seed that comes down beside the hero, standing still, is caught in the hand.
      if (d.seed.by !== 'hero' ? false : distance(d, env.hero) < 12 && !env.moving && d.seed.age > 1.2) {
        catchRun = catchAge < 2.5 ? catchRun + 1 : 0
        catchAge = 0
        hooks.sound('catch', catchRun)
        mote('glint', d.x, d.y - 4, { life: 0.5, c: '#fffbe0' })
        play.tally.landed = (play.tally.landed ?? 0) + 1
        dirty = true
        first('first-landing', d)
        continue
      }
      if (farFrom && d.seed.by === 'hero' && distance(d, farFrom) > 150) {
        first('first-far', d)
        farFrom = undefined
      }
      if (
        d.on === 'grass' &&
        d.seed.by !== 'gust' &&
        d.seed.by !== 'show' &&
        sproutsLeft > 0 &&
        rand() < 0.5 &&
        takesRoot(d, play, wild ?? [])
      ) {
        sproutsLeft--
        // It lies where it fell. The two seed leaves come up a little later, for whoever is still about.
        play.sown.push({ x: Math.round(d.x), y: Math.round(d.y), t })
        dirty = true
      }
      mote('fluff', d.x, d.y, { life: 0.8, vh: 0 })
    }
    // Loose things fall, bounce, skip, roll, float and come to rest.
    for (const f of loose.step(dt, looseWorld(env))) heardOf(f, env)
    // Seeds on the water ride it downstream for a few seconds before they are gone.
    const afloat = stepFloaters(floaters, dt, {
      current: (x, y) => env.fields.current(x, y),
      wind: (x, y) => env.fields.wind(x, y, FLOAT_Z),
      water: (x, y) => water(x, y),
    })
    const floatFact = (f: Floater, kind: 'floated' | 'soaked' | 'beached') =>
      env.log.push({
        kind,
        t: env.sim,
        id: f.n,
        what: 'seed',
        by: factBy(f.by),
        x: f.x,
        y: f.y,
        aloft: f.age,
        speed: Math.hypot(f.vx ?? 0, f.vy ?? 0) / WATER,
        ...(f.tag ? { tag: f.tag } : {}),
      })
    for (const f of afloat.seen) {
      floatFact(f, 'floated')
      if (f.by === 'hero' && inView(env, f)) first('first-water', f)
    }
    for (const f of afloat.gone) {
      // It soaked through after its few seconds, or it came to the bank first.
      floatFact(f, f.age >= FLOAT_LIFE ? 'soaked' : 'beached')
      mote('ring', f.x, f.y, { life: 0.6, c: '#e9fbff' })
    }
    for (const f of floaters) if (f.age % 0.9 < dt) mote('ring', f.x, f.y, { life: 0.55, c: '#e9fbff' })
    // Seeds that have lain long enough come up, with a glint for anyone watching.
    if ((sproutWait -= dt) <= 0) {
      sproutWait = 0.5
      for (const c of sown) {
        if (risen.has(c.key)) continue
        const age = t - c.sown!
        if (age < GROWS.sprout) continue
        risen.add(c.key)
        if (age > GROWS.sprout + 20 || !inView(env, c)) continue
        mote('glint', c.x, c.y - 3, { life: 0.7, c: '#c9f7a8' })
        if (sproutAge > 0.3) {
          sproutAge = 0
          hooks.sound('sprout')
        }
        first('first-sprout', c)
      }
      // The child has come to see what the night did.
      if (!env.hold) {
        const grew = overnight()
        if (grew && distance(grew.at, env.hero) < 40) {
          noteOvernight(undefined)
          hooks.sound('sprout')
          for (let i = 0; i < 7; i++)
            mote('glint', grew.at.x + (rand() - 0.5) * 18, grew.at.y - 2 - rand() * 10, { life: 0.5 + rand() * 0.6, vh: 7, c: i % 2 ? '#fffbe0' : '#c9f7a8' })
        }
        if (play.firsts['first-bloom'] === undefined) {
          const bloom = sown.find((c) => distance(c, env.hero) < 40 && headNow(c, t, a) === 'flower')
          if (bloom) first('first-bloom', bloom)
        }
      }
    }

    rings.step(dt, env.fields)
    // Small things that fall, puff and fade.
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i]
      m.age += dt
      if (m.age < 0) continue
      if (m.age >= m.life) {
        motes.splice(i, 1)
        continue
      }
      if (m.kind === 'spore') {
        // Finer than a seed, so it goes with the air at once and hardly sinks: the breath first, then the wind.
        const w = seedAir(env).wind(m.x, m.y, Math.max(0.6, m.h / AIR))
        m.vx = relax(m.vx, w.x * AIR + Math.sin(m.age * 2.1 + m.n * 1.9) * 5, SPORE_LAG, dt)
        m.vy = relax(m.vy, w.y * AIR + Math.cos(m.age * 1.7 + m.n * 2.7) * 4, SPORE_LAG, dt)
      } else if (m.kind === 'grain') m.vh -= 90 * dt
      // Light things ride the air close to the ground: slower behind a rock, faster as a gust goes by. A leaf
      // slips from side to side as it falls. On the ground they lie still.
      if ((m.kind === 'leaf' || m.kind === 'dust' || m.kind === 'fluff') && m.h > 0) {
        const w = env.fields.wind(m.x, m.y, MOTE_Z),
          slip = m.kind === 'leaf' ? Math.sin(m.age * 6 + m.n) * 14 : 0
        m.vx = relax(m.vx, w.x * AIR + slip, MOTE_LAG, dt)
        m.vy = relax(m.vy, w.y * AIR, MOTE_LAG, dt)
      } else if (m.kind === 'leaf') m.vx = m.vy = 0
      else if (m.kind === 'dust' || m.kind === 'fluff') {
        m.vx = relax(m.vx, 0, MOTE_LAG, dt)
        m.vy = relax(m.vy, 0, MOTE_LAG, dt)
      }
      m.x += m.vx * dt
      m.y += m.vy * dt
      if (m.kind === 'drip') m.vh -= 150 * dt
      m.h = Math.max(0, m.h + m.vh * dt)
    }
    // Streaks in the air show the wind: more of them the harder it blows. They ride the very wind the seeds ride, at
    // the height seeds fly at, so what is seen going by and what the seeds do are the same air: slow behind a tree,
    // quick inside a gust front, lifting a little over sun-warmed rock. A few drift close to the hero, so the wind can
    // be read where the player stands. They bend in a breath too.
    if (!env.reduced) {
      const { want, wantNear } = streakWant(env)
      let nearNow = 0,
        gustNow = 0
      for (const s of streaks) {
        if (s.near) nearNow++
        if (s.gust) gustNow++
      }
      // A gust front brings its own, so it is seen crossing the grass before it reaches the heads and empties them.
      for (const f of env.fields.fronts ?? []) {
        const c = frontAt(f, env.sky.weather, env.sim)
        if (gustNow >= 10 || airRand() >= dt * 9 || !inView(env, c, f.r)) continue
        gustNow++
        streaks.push({
          x: c.x + (airRand() - 0.5) * f.r * 1.2,
          y: c.y + (airRand() - 0.5) * f.r * 1.2,
          age: 0,
          life: 0.8 + airRand() * 0.8,
          trail: [],
          h: 0,
          gust: true,
          id: streakId++,
        })
      }
      if (streaks.length - nearNow - gustNow < want && airRand() < dt * want * 0.9)
        streaks.push({
          ...streakSpot(env, () => ({ x: env.cam.x + airRand() * env.w, y: env.cam.y + airRand() * env.h })),
          age: 0,
          life: 1.4 + airRand() * 1.2,
          trail: [],
          h: 0,
          id: streakId++,
        })
      if (nearNow < wantNear && airRand() < dt * wantNear * 1.4)
        streaks.push({
          ...streakSpot(env, () => ({
            x: env.hero.x + (airRand() - 0.5) * 170,
            y: env.hero.y - 14 + (airRand() - 0.4) * 80,
          })),
          age: 0,
          life: 1.8 + airRand() * 1.4,
          trail: [],
          h: 0,
          near: true,
          id: streakId++,
        })
      for (let i = streaks.length - 1; i >= 0; i--) {
        const s = streaks[i]
        s.age += dt
        if (s.age >= s.life) {
          streaks.splice(i, 1)
          continue
        }
        const z = STREAK_Z + s.h / AIR,
          w = env.fields.wind(s.x, s.y, z)
        s.trail.push({ x: s.x, y: s.y - s.h })
        if (s.trail.length > (s.near ? 16 : 12)) s.trail.shift()
        s.x += w.x * DRIFT * dt
        s.y += w.y * DRIFT * dt + Math.sin(s.age * 5 + i) * 3 * dt
        s.h += env.fields.rise(s.x, s.y, z) * AIR * dt
      }
    } else streaks.length = 0
    sway(dt, env)
    ride(dt, env)
  }

  /**
   * The wind pulls seeds off standing heads. Each seed has its own hold, and lets go when the air the head feels
   * beats it (src/physics/heads.ts). A few ripe, dry heads near the hero are looked at each step, in turn.
   */
  function shedHeads(env: PlayEnv, a: Air, t: number) {
    if (a.damp) return
    if (--shedWait <= 0) {
      shedWait = 30
      watched.length = 0
      each(env, (c) => {
        if (distance(c, env.hero) <= SHED_REACH && headNow(c, t, a) === 'clock') watched.push(c)
      })
    }
    for (let i = Math.min(SHED_EACH, watched.length); i > 0; i--) {
      const c = watched[(shedTurn = (shedTurn + 1) % watched.length)]
      if (headNow(c, t, a) !== 'clock') continue
      // While a breath blows over it, what goes is the child's doing and not the wind's.
      const v = jet ? jetAt(jet, c.x, c.y, env.sim) : undefined
      shedHead(c, env, v && Math.hypot(v.x, v.y) >= 1 ? 'hero' : 'gust')
    }
  }
  /** The seeds whose hold the air at one standing head beats let go of it. */
  function shedHead(c: Clock, env: PlayEnv, by: 'gust' | 'hero') {
    const w = env.fields.wind(c.x, c.y, STALK_Z),
      mask = goneFrom(c.key),
      going = headShed(c.key, mask, Math.hypot(w.x, w.y), env.sky.weather.windSpeed)
    if (going.length === 0) return
    let now = mask
    for (const k of going) now |= 1 << k
    const gone = bitsOf(now)
    shed.set(c.key, { mask: now, t: minute() })
    if (gone >= HEAD_BARE_AT) {
      // Picture rule: there is no drawing of a head with a few seeds left, so the rest go together.
      shed.set(c.key, { mask, t: minute() })
      puff(c, by, env)
      if (by === 'hero') farFrom = { x: c.x, y: c.y }
    } else {
      fly(env, release({ x: c.x, y: c.y }, STALK, going.length, by, rand))
      logRelease(env, c, STALK_Z, by, going.length)
    }
    env.log.push({
      kind: 'stripped',
      t: env.sim,
      id: 0,
      what: 'head',
      by: factBy(by),
      x: c.x,
      y: c.y,
      wind: Math.hypot(w.x, w.y),
      open: openWind(env, c, STALK_Z),
      count: gone >= HEAD_BARE_AT ? HEAD_SEEDS - bitsOf(mask) : going.length,
    })
  }

  /**
   * GAME RULE, not physics (pacing: the opening is a quiet start, then the helped gust, then the kin's leap). In a
   * new game, while the shy kin is awake and has caught nothing yet, the heads keep every seed until the opening
   * gust has set off. Without this the loosest seeds of the heads round the den let go in the first second, and
   * the kin has leapt before the gust comes. It never lasts: it ends by itself after `QUIET` seconds, and a kin that
   * already trusts the child (a game loaded again) is long past its opening. The wind must not stay switched off.
   */
  const quietStart = (env: PlayEnv) =>
    !opened &&
    wantsShy() &&
    play.firsts['first-catch'] === undefined &&
    awake(env) &&
    (shy ? shy.caught === 0 : !shyChecked)

  /** A gust front sets off upwind of a ripe clock, upwind of whoever would enjoy its seeds if it can. */
  function strayGust(env: PlayEnv, a: Air) {
    const audience = shy && awake(env) ? shy : env.lead === 'pip' ? env.partner : undefined
    const d = downwind(env.sky.weather.windFrom),
      t = minute()
    if (a.damp || env.sky.weather.windSpeed < 1) return
    // GAME RULE, not physics: once the kin is bold enough to sit by the child and ask for a seed, no gust front is
    // sent its way. A front strips every head it passes over, and the heads upwind of the kin are the very ones
    // it can run to, so a front would leave it nothing to point at or to fetch. The wind still thins heads by
    // itself (`shedHeads`), so there are still seeds for it to chase.
    if (shy && audience === shy && shy.trust >= BOLD && distance(shy, env.hero) < 230) return
    // The opening of a new game: the wind lifts a real clock upwind of the den, so its seeds come past the kin.
    // With no such clock near, nothing happens: seeds never come out of thin air.
    const opening = !!shy && audience === shy && play.firsts['first-catch'] === undefined && shy.caught === 0
    const cands: Clock[] = []
    each(env, (c) => {
      if (headNow(c, t, a) === 'clock' && (opening || inView(env, c, 80))) cands.push(c)
    })
    const best = chooseGust(cands, { audience, dir: d, opening, hero: env.hero, rand })
    if (!best) {
      if (opening) gustWait = 5
      return
    }
    // A patch of faster air starts upwind of the clock and travels over it. What it pulls off is up to each
    // seed's hold (`shedHeads`).
    const lead = opening ? 25 : 60,
      fronts = env.fields.fronts
    if (fronts && fronts.length < FRONT_MAX)
      fronts.push({ x: best.x - d.x * lead, y: best.y - d.y * lead, r: 70, gain: 0.8, born: env.sim, life: 9 })
    // HELPED, and said so (docs: game choices): at the opening of a new game the chosen head lets six seeds go
    // when the middle of the front reaches it, whatever their holds. The front would free most of them anyway;
    // this makes sure the shy kin's first seeds come.
    if (opening) {
      opened = true
      helped = { clock: best, at: env.sim + lead / (env.sky.weather.windSpeed * DRIFT * FRONT_PACE) }
    }
  }

  // ---------- what the hands do ----------

  /** Whether there is anything for a hand to do with a specimen: shake, knock, brush or dip. If not, it is looked at. */
  const touches = (s: Specimen) => !!answerOf(s)
  /** The water nearest the hero's hand, if any is close by. */
  function waterBy(env: PlayEnv): Point | undefined {
    for (let r = 6; r <= 34; r += 2)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2,
          p = { x: env.hero.x + Math.cos(a) * r, y: env.hero.y + Math.sin(a) * r }
        // A little way out from the edge, so the rings have water to open on.
        if (groundAt(env, p.x, p.y) === 'water')
          return { x: p.x + Math.cos(a) * 5, y: p.y + Math.sin(a) * 5 }
      }
    return undefined
  }
  /** The hero puts a hand to a specimen. False when it is not a thing to shake, knock, brush or dip into. */
  function touch(s: Specimen, env: PlayEnv): boolean {
    const answer = answerOf(s)
    if (!answer || env.hold) return false
    deeds++
    if (answer === 'ring' || answer === 'thud' || answer === 'wood' || answer === 'roll') knocked.set(s.id, env.wall)
    else shove(s.id, env.hero, env)
    look(env, { x: s.x, y: s.y + (s.block?.dy ?? 0) })
    const leaves = (n: number, colours: string[], top: number, spread: number) => {
      for (let i = 0; i < n; i++)
        mote('leaf', s.x + (rand() - 0.5) * spread, s.y, {
          h: top * (0.45 + rand() * 0.55),
          vh: -(5 + rand() * 5),
          life: 4 + rand() * 2,
          c: colours[Math.floor(rand() * colours.length)],
        })
    }
    if (s.kind === 'tree') {
      const tall = 24 + 2.7 * (s.tree?.height ?? 12)
      const d = env.sky.dayOfYear
      // Apple blossom in spring; turned leaves in autumn; a few green ones any other time a tree is in leaf.
      const colours =
        s.taxon === 'apple' && d > 105 && d < 140
          ? ['#ffd9ea', '#fff4f8', '#ffb7d2']
          : d > 258 && d < 320
            ? ['#e8a23a', '#d8642c', '#f2cc50']
            : d > 100 && d < 300
              ? ['#6fbf5a', '#4fa24a', '#9bd66c']
              : []
      if (s.taxon === 'pine' || s.taxon === 'spruce') leaves(5, ['#3f7a4a', '#8a6a3c'], tall, 26)
      else leaves(colours.length ? 9 : 0, colours, tall, 34)
      hooks.sound('rustle')
      if (colours.length) first('first-shake', s)
    } else if (s.kind === 'shrub') {
      leaves(4, ['#5fae52', '#8cc86a'], 18, 20)
      hooks.sound('rustle')
    } else if (s.kind === 'flower' || s.kind === 'moss') {
      const a = air(env),
        t = minute()
      let any = false
      each(env, (c) => {
        if (c.patch !== s.id) return
        const head = headNow(c, t, a)
        if (head === 'clock') {
          puff(c, 'hero', env)
          any = true
        } else if (head === 'damp') soggy(c, env)
      })
      if (!any) {
        for (let i = 0; i < 5; i++)
          mote('fluff', s.x + (rand() - 0.5) * 30, s.y - 4 - rand() * 8, {
            vh: 5 + rand() * 4,
            vx: (rand() - 0.5) * 10,
            life: 0.9,
            c: '#fff3a8',
            h: 4,
          })
        hooks.sound('rustle')
      }
    } else if (answer === 'ring' || answer === 'thud' || answer === 'wood') knock(s, answer, env)
    else if (answer === 'spores') dustOff(s, env)
    else if (answer === 'roll') {
      hooks.sound('tok', WOOD)
      const p = edgeOf(s, env)
      dust(p.x, p.y + 2, 4)
      scurry(s, 4)
      first('first-log', s, 1.1)
    } else if (s.kind === 'water') {
      const at = waterBy(env)
      if (at) rings.dip(at)
      hooks.sound('plop')
    }
    return true
  }
  /** Where the hero's hand meets a solid thing: its edge on the hero's side. */
  function edgeOf(s: Specimen, env: PlayEnv): Point {
    const b = s.block ?? { rx: 6, ry: 3, dy: 0 },
      cx = s.x,
      cy = s.y + b.dy
    return { x: clamp(env.hero.x, cx - b.rx, cx + b.rx), y: clamp(env.hero.y, cy - b.ry, cy + b.ry) + 1 }
  }
  /** Small things that live in the dark under a stone or a log come out at its foot, in the open, and run. */
  function scurry(s: Specimen, n: number) {
    const b = s.block ?? { rx: 8, ry: 3, dy: 0 },
      foot = s.y + b.dy + b.ry + 2
    for (let i = 0; i < n; i++) {
      const side = n === 1 ? (rand() < 0.5 ? -1 : 1) : i % 2 ? 1 : -1
      mote('bug', s.x + side * b.rx * (0.3 + rand() * 0.5), foot, {
        vx: side * (15 + rand() * 16),
        vy: 3 + rand() * 7,
        life: 1.5 + rand() * 0.8,
        c: s.taxon === 'deadlog' ? '#565a66' : '#3a2a2c',
      })
    }
  }
  /** A knock on something hard. It rings, or it thuds and sheds a few grains, or it is wood. */
  function knock(s: Specimen, how: 'ring' | 'thud' | 'wood', env: PlayEnv) {
    const p = edgeOf(s, env)
    hooks.sound('tok', how === 'ring' ? RING : how === 'wood' ? WOOD : THUD)
    dust(p.x, p.y, 4)
    if (how === 'ring') for (let i = 0; i < 2; i++) mote('arc', p.x, p.y, { h: 12, life: 0.36 + i * 0.2, c: '#fffbe0' })
    if (how === 'thud')
      for (let i = 0; i < 6; i++)
        mote('grain', p.x + (rand() - 0.5) * 10, p.y + 1 + rand() * 2, {
          h: 9 + rand() * 7,
          vx: (rand() - 0.5) * 9,
          vh: 6 + rand() * 8,
          life: 0.9 + rand() * 0.3,
          c: GRAIN[s.taxon] ?? '#d9c39a',
        })
    if (s.taxon === 'bridge')
      for (let i = 0; i < 3; i++) mote('ring', env.hero.x + (i - 1) * 16, env.hero.y + 22 + rand() * 4, { life: 0.5 + i * 0.2, c: '#e9fbff' })
    if (s.kind === 'rock' && rand() < 0.6) scurry(s, 1)
    if (how === 'wood' || !g.audio) return
    // Two stones that did not sound the same: a question worth keeping. Only for a child who can hear them.
    const sound = how === 'ring' ? 'rang' : 'thud'
    play.tally[sound] = (play.tally[sound] ?? 0) + 1
    dirty = true
    if (heardBoth(play.tally)) first('first-knock', s, 0.7)
  }
  /** Blown on (never touched: one of them is poisonous), a mushroom lets go a dust so fine that it hangs in the air. */
  function dustOff(s: Specimen, env: PlayEnv) {
    if (env.sky.weather.rain > 0) {
      for (let i = 0; i < 3; i++) mote('drip', s.x + (rand() - 0.5) * 10, s.y, { h: 8, vh: -18, life: 0.5, c: '#bfe6ff' })
      hooks.sound('tok')
      return
    }
    const way = { x: s.x - env.hero.x, y: s.y - env.hero.y },
      d = Math.hypot(way.x, way.y) || 1
    letAllGo()
    breath = { dir: { x: way.x / d, y: way.y / d }, pull: 1, key: false, since: env.sim, over: true, least: WHOLE, on: 'spores' }
    hooks.sound('puff', 1)
    const low = s.taxon === 'bracket' ? 12 : 5
    for (let i = 0; i < 26; i++)
      mote('spore', s.x + (rand() - 0.5) * 14, s.y + rand() * 3, {
        h: low + rand() * 3,
        vh: -0.4 - rand() * 0.8,
        // They come away through the breath, a few at a time.
        age: -rand() * 0.7,
        life: 2.6 + rand() * 1.4,
        c: i % 4 ? '#fffdf2' : '#f1e7cf',
      })
    first('first-spores', s, 2)
  }

  /** E goes down. True when play used it. `what` is the world's choice between the things in reach. */
  function interact(env: PlayEnv, what?: 'blow' | 'pick' | 'take' | 'throw' | 'other'): boolean {
    if (env.hold) return false
    if (held) {
      blow(env, true)
      return true
    }
    if (loose.held) {
      const f = mouthWay(env.facing)
      if (!waiting) windup = { dir: f, pull: 0, key: true, since: env.sim }
      return true
    }
    if (what === 'take') {
      const t = looseNear(env)
      return !!t && take(t, env)
    }
    const c = ripeNear(env, env.hero, PICK)
    if (c) {
      pick(c, env)
      return true
    }
    // A second press while the hero is still blowing means nothing else than the breath.
    return !!stalk && stalk.t < 0.8
  }
  /** A tap on the hero, whose hand has something in it. */
  const onHand = (p: Point, env: PlayEnv) => (held || !!loose.held) && distance(p, { x: env.hero.x, y: env.hero.y - 18 }) < 26
  /** Right on the thing itself, where it is drawn, whatever stands behind it. */
  const onHeld = (p: Point, env: PlayEnv) => {
    const at = held ? hand(env) : undefined,
      q = loose.held
    return at ? distance(p, { x: at.x, y: at.y - 33 }) < 8 : !!q && distance(p, { x: q.x, y: q.y - q.z - 3 }) < 8
  }
  const onShy = (p: Point) => !!shy && distance(p, { x: shy.x, y: shy.y - 10 }) < 18
  /**
   * The ripe clock a tap means. A finger may miss by more than a mouse, but a tap on the picture of something else
   * means that, unless it is as near to the clock as a mouse would have to be.
   */
  function clockUnder(p: Point, env: PlayEnv, on?: string) {
    const c = ripeNear(env, { x: p.x, y: p.y + 6 }, Math.max(TAP, env.finger ?? 0))
    return c && on && on !== c.patch && distance(c, { x: p.x, y: p.y + 6 }) > TAP ? undefined : c
  }
  /** The loose thing a tap means, if it is one the hero could walk to and take up. */
  function looseUnder(p: Point, env: PlayEnv, big = false) {
    const under = { x: p.x, y: p.y + 3 },
      t = loose.nearest(under, Math.max(LOOSE_TAP, env.finger ?? 0), (q) => !underBridge(q)),
      // A small thing lying in front of a big one is what is meant only when the tap is right on it.
      gap = t ? distance(t, under) : Infinity
    return t && (!big || gap < 9) && (t.state === 'rest' || distance(t, env.hero) < LOOSE_NEAR) ? { t, gap } : undefined
  }
  const coverAt = (env: PlayEnv, x: number, y: number) => env.cover?.(x, y) ?? 0
  /** Beside the clock and in front of its patch, where the child can see the hero pick it. */
  const placeToPick = (c: Clock, env: PlayEnv) =>
    pickSpot(env.hero, c, (x, y) => coverAt(env, x, y), PICK, c.patch ? plants.find((s) => s.id === c.patch)?.y : undefined)
  /** The way to a clock, to pick it. It stops a step short, so the hero picks it and does not walk through it. */
  function walkToPick(c: Clock, env: PlayEnv): PlayWalk {
    return {
      walk: placeToPick(c, env),
      reach: 4,
      then: () => env0 && pick(c, env0),
      at: { x: c.x, y: c.y },
      key: c.key,
    }
  }
  /** E with nothing in reach. `at` is what the hero or the companion points out: it stirs, or only the grass does. */
  let beckons = 0
  function beckon(env: PlayEnv, at?: Point) {
    beckons++
    if (!at) {
      dust(env.hero.x, env.hero.y + 1, 5)
      hooks.sound('rustle')
      return
    }
    const c = ripeNear(env, at, 1)
    if (c) {
      // It nods, so the eye goes to it.
      shoveClock(c, env.hero, env)
      if (!env.reduced) mote('glint', c.x, c.y, { h: STALK + 2, life: 0.7, c: '#fffbe0' })
    }
    hooks.sound(env.lead ? 'chirp' : 'tok')
  }
  /** E comes up: the breath may end, and a wound-up arm lets go. */
  function interactUp(env: PlayEnv) {
    if (breath?.key) breath.over = true
    if (windup?.key) {
      const t = keyThrow(mouthWay(env.facing), env.sim - windup.since)
      windup = undefined
      throwIt(env, t)
    }
  }
  /**
   * A tap at a world point. True when play used it; a place to walk to and what to do there when the hero must
   * go somewhere first; false to let the world do what a tap always does.
   */
  function tap(
    p: Point,
    env: PlayEnv,
    /** How far the tap is from the nearest sign, instrument, landmark or companion it also lands near. */
    beat = Infinity,
    /** The specimen whose picture the tap is on, if any. */
    on?: string,
    /** The tap is on the picture of something big: a specimen, a sign, a landmark. */
    big = !!on,
    /** The tap is close to the hero and yet not for the hand: on a kin, a sign, a tool or a landmark beside them. */
    past = false,
  ): boolean | PlayWalk {
    if (env.hold) return false
    if (held && !past && onHand(p, env)) {
      blow(env)
      return true
    }
    if (onShy(p)) {
      if (pet(shy!) === 'purr') {
        hooks.sound('purr')
        shyCheer = GLAD_FACE.stroke
        return true
      }
      return false
    }
    if (loose.held) {
      // On the hero: let it fall. On a sign or the companion: that is what is meant. Anywhere else: a lob to that spot.
      if (!past && onHand(p, env)) return drop(env)
      if (past || beat < 16) return false
      const dx = p.x - env.hero.x,
        dy = p.y - env.hero.y
      throwIt(env, lobTo(throwFrom(env, { x: dx, y: dy }), p), undefined, true)
      return true
    }
    if (!held) {
      const c = clockUnder(p, env, on)
      const small = looseUnder(p, env, big)
      if (small && small.gap < beat && !(c && distance(c, { x: p.x, y: p.y + 6 }) <= small.gap)) {
        const { t } = small
        if (distance(t, env.hero) < LOOSE_NEAR - 8) return take(t, env)
        const d = distance(t, env.hero),
          k = (d - 14) / d
        return {
          walk: { x: env.hero.x + (t.x - env.hero.x) * k, y: env.hero.y + (t.y - env.hero.y) * k },
          reach: 8,
          then: () => env0 && take(t, env0),
          at: { x: t.x, y: t.y },
          key: looseKey(t),
          kind: t.kind,
        }
      }
      // Whatever else the tap lands nearer to is what it means.
      if (c && distance(c, { x: p.x, y: p.y + 6 }) < beat) {
        // Beside it and in front of its patch, where the child can see the hero do it, and never through it.
        const at = placeToPick(c, env),
          hidden = coverAt(env, env.hero.x, env.hero.y)
        // In reach already: a step round only if the hero would hardly be seen from here.
        if (distance(c, env.hero) < PICK && (hidden < 2 || coverAt(env, at.x, at.y) >= hidden)) {
          pick(c, env)
          return true
        }
        return walkToPick(c, env)
      }
    }
    return false
  }

  // ---------- drawing ----------

  /**
   * How far the top of a plant or a crown leans now, in pixels, for the world to shear its picture by. A plant is
   * a spring: it bends as a gust comes over, swings past and settles, and swings when something brushes it. This
   * only reads the spring. The springs move in `step`, so drawing twice with the clock held gives one picture.
   */
  function lean(env: PlayEnv, x: number, y: number, id: string | undefined, limber: number): number {
    if (env.reduced) return 0
    if (!id) return steady(env, x, y, limber)
    let p = leaners.get(id)
    if (!p || p.x !== x || p.y !== y || p.limber !== limber) {
      const turn = p?.turn ?? leaners.size % AIR_TURNS
      p = { x, y, limber, eq: steady(env, x, y, limber), seen: env.sim, shoved: p?.shoved ?? -9, turn }
      leaners.set(id, p)
    }
    p.seen = env.sim
    return springs.read(id, p.eq, env.sim)
  }

  function kinThing(k: Shy, env: PlayEnv): PlayThing {
    const art = kinArt('pip', false, shyFace.shown),
      scale = creatureScale('pip'),
      // The picture has a margin to the sides and above, and is as large as without.
      wide = art.width - 2 * KIN_PAD,
      tall = art.height - KIN_PAD,
      w = Math.round(wide * scale),
      h = Math.round(tall * scale)
    const at = between(k, env)
    const hidden = k.state === 'hide',
      peeking = k.state === 'peek'
    // In the long grass only its ears show; when it peeks it rises to its eyes.
    const sunk = hidden
      ? 0.56
      : peeking
        ? 0.3 * (1 - Math.sin(Math.min(1, k.t / 1.7) * Math.PI) * 0.9) + 0.06
        : 0
    return {
      x: at.x,
      y: at.y,
      art: sunk ? undefined : art,
      scale,
      // The picture looks west.
      flip: k.face > 0,
      lift: at.hop,
      paint: (ctx) => {
        const x = Math.round(at.x),
          y = Math.round(at.y)
        // Each note it sings is seen: its ears twitch in the grass, or it lifts a little (src/stir).
        const sung = stir.voice('pip')
        const tw = env.reduced ? 0 : hidden ? Math.sin(env.wall * 5 + k.x) * 0.6 + sung * 1.6 : 0
        ctx.save()
        ctx.translate(x, y - Math.round(at.hop) - (sunk ? 0 : Math.round(2.4 * sung)))
        if (k.face > 0) ctx.scale(-1, 1)
        // Squash on landing, stretch in the air.
        const air = clamp(at.hop / 15, 0, 1),
          sx = 1 - air * 0.08,
          sy = 1 + air * 0.1
        const dw = Math.round(w * sx),
          dh = Math.round(h * sy)
        if (sunk) {
          const show = Math.round(h * (1 - sunk)),
            rows = Math.round(tall * (1 - sunk)),
            kx = w / wide,
            ky = show / rows
          ctx.drawImage(
            art,
            0,
            0,
            art.width,
            KIN_PAD + rows,
            -Math.floor(w / 2) + Math.round(tw) - KIN_PAD * kx,
            -show - KIN_PAD * ky,
            art.width * kx,
            (KIN_PAD + rows) * ky,
          )
        } else {
          const kx = dw / wide,
            ky = dh / tall
          ctx.drawImage(art, -Math.floor(dw / 2) - KIN_PAD * kx, -dh - KIN_PAD * ky, art.width * kx, art.height * ky)
        }
        ctx.restore()
        if (sunk) {
          const tuft = tuftArt()
          ctx.drawImage(tuft, x - 12, y - 11)
        }
      },
    }
  }

  /** A pebble, a cone, a stick or a leaf, over its shadow. The one the hand would take now has the glow of that. */
  function looseThing(q: LooseThing, env: PlayEnv, offered: boolean): PlayThing {
    const lie = restTurn(q)
    return {
      x: q.x,
      y: q.y + (q.state === 'sunk' ? -6 : 0.2),
      paint: (ctx) => {
        if (q.state === 'sunk') {
          // Going down through the water: dimmer, smaller, and gone.
          const k = clamp((env.sim - (q.sunk ?? env.sim)) / SINK_SHOW, 0, 1)
          ctx.globalAlpha = 0.75
          drawLoose(ctx, q.kind, q.id, q.x + Math.sin(k * 9) * 2, q.y + k * 5, lie, k, 1 - k * 0.35)
          ctx.globalAlpha = 1
          return
        }
        const afloat = q.state === 'float',
          bob = afloat && !env.reduced ? Math.sin(env.wall * 3 + q.id) : 0
        if (afloat) {
          // The water shows round it: a pale line at each side, and the lower edge is under.
          ctx.globalAlpha = 0.55
          ctx.fillStyle = '#e9fbff'
          ctx.fillRect(Math.round(q.x) - 11, Math.round(q.y) + 1, 5, 1)
          ctx.fillRect(Math.round(q.x) + 6, Math.round(q.y) + 1, 5, 1)
          ctx.fillRect(Math.round(q.x) - 7, Math.round(q.y) + 3, 14, 1)
          ctx.globalAlpha = 1
        } else dropShadow(ctx, q.x, q.y, q.z, q.kind === 'stick' ? 7 : 4)
        const y = q.y - 3 - q.z + bob
        if (offered) {
          const glow = glowOutline(looseArt(q.kind, q.id), `loose:${q.kind}:${q.id % 6}`)
          ctx.save()
          ctx.translate(Math.round(q.x), Math.round(y))
          if (q.kind !== 'pebble') ctx.rotate(Math.round(lie / (Math.PI / 8)) * (Math.PI / 8))
          ctx.globalAlpha = env.reduced ? 0.7 : 0.5 + 0.3 * Math.sin(env.wall * 3.2)
          ctx.drawImage(glow, -13, -13)
          ctx.restore()
        }
        drawLoose(ctx, q.kind, q.id, q.x, y, lie)
      },
    }
  }
  /** The way a thing lies: each at its own angle, and however it had turned when it stopped. */
  const restTurn = (q: LooseThing) =>
    q.turn +
    (q.kind === 'cone' ? Math.PI / 2 : 0) +
    (hash2(q.id, 7) - 0.5) * (q.kind === 'pebble' ? 0 : q.kind === 'cone' ? 1.2 : 1.6)

  /** Everything play stands in the world this frame. */
  function things(env: PlayEnv): PlayThing[] {
    const out: PlayThing[] = []
    const a = air(env),
      t = minute(),
      winter = env.sky.season === 'winter'
    each(env, (c) => {
      if (!inView(env, c)) return
      const head: Head = headNow(c, t, a)
      // In a patch the leaves are already drawn; out of season a patch clock adds nothing.
      if (head === 'none' && c.patch) return
      const tall = 6 + Math.floor(hash(c.x, c.y, 5) * 3),
        bend =
          head === 'seed' || head === 'seedling' || head === 'none' ? 0 : lean(env, c.x, c.y, c.key, 1.3)
      const gone = head === 'clock' ? bitsOf(goneFrom(c.key)) : 0,
        art = plantArt(head, bend, tall, winter, gone)
      if (((pointed && c.key === pointed.key) || c.key === lit) && head === 'clock') {
        const steady = c.key === lit
        const glow = glowOutline(art, `${head}:${Math.max(-2, Math.min(2, Math.round(bend)))}:${tall}:${winter}:${gone}`)
        out.push({
          x: c.x,
          y: c.y + 0.4,
          paint: (ctx) => {
            ctx.globalAlpha = steady ? 0.95 : env.reduced ? 0.8 : 0.55 + 0.4 * Math.sin(env.wall * 3.2)
            ctx.drawImage(glow, Math.round(c.x) - Math.floor(PLANT_W / 2) - 4, Math.round(c.y) - PLANT_H + 1 - 4)
            ctx.globalAlpha = 1
          },
        })
      }
      out.push({
        x: c.x,
        y: c.y + 0.5,
        paint: (ctx) =>
          ctx.drawImage(art, Math.round(c.x) - Math.floor(PLANT_W / 2), Math.round(c.y) - PLANT_H + 1),
      })
    })
    if (shy && inView(env, shy, 40)) out.push(kinThing(shy, env))
    const show = shows.view()
    if (show) {
      // Paced out on the grass: as many steps as the kin says, one after another from where the seed was let go.
      for (const row of show.rows) {
        const dx = row.to.x - row.from.x,
          dy = row.to.y - row.from.y
        for (let i = 1; i <= row.n; i++) {
          const x = row.from.x + (dx * i) / row.n,
            y = row.from.y + (dy * i) / row.n
          out.push({ x, y: y - 3, paint: (ctx) => drawStep(ctx, x, y, dx) })
        }
      }
      // Its seeds lie where they came down until it has done talking about them.
      for (const p of show.fallen) out.push({ x: p.x, y: p.y, paint: (ctx) => drawSeed(ctx, p.x, p.y, 1, 0.4) })
    }
    for (const q of shows.leaves()) {
      if (!inView(env, q)) continue
      out.push({
        x: q.x,
        y: q.y,
        paint: (ctx) => {
          ctx.globalAlpha = q.over ? clamp(1 - (q.over - 1.5), 0, 1) : 1
          if (!q.wet) dropShadow(ctx, q.x, q.y, q.h * 4, 5)
          else {
            ctx.fillStyle = '#e9fbff'
            ctx.fillRect(Math.round(q.x) - 11, Math.round(q.y) + 1, 5, 1)
            ctx.fillRect(Math.round(q.x) + 6, Math.round(q.y) + 1, 5, 1)
            ctx.fillRect(Math.round(q.x) - 7, Math.round(q.y) + 4, 14, 1)
          }
          ctx.globalAlpha = q.over ? clamp(1 - (q.over - 1.5), 0, 1) : 1
          const bob = q.wet && !env.reduced ? Math.sin(env.wall * 3 + q.id) : 0
          drawLoose(ctx, 'leaf', q.look, q.x, q.y - q.h - 1 + bob, env.reduced ? 0 : q.turn)
          ctx.globalAlpha = 1
        },
      })
    }
    for (const q of loose.list())
      if (q !== loose.held && inView(env, q) && !underBridge(q)) out.push(looseThing(q, env, !env.hold && looseKey(q) === lit))
    return out
  }

  /** In the air, lit by the hour like everything else: wind streaks, falling leaves, seeds. */
  function airLayer(ctx: Ctx, env: PlayEnv) {
    // The picture falls `late` seconds before the last step, so what flies is drawn that far back along its way.
    const late = env.late ?? 0,
      u = late / STEP
    for (const s of streaks) {
      const k = Math.sin((s.age / s.life) * Math.PI),
        tip = { x: s.x, y: s.y - s.h }
      for (let i = 0; i < s.trail.length; i++) {
        // Each point of the ribbon is one step behind the next.
        const p = s.trail[i],
          q = s.trail[i + 1] ?? tip
        ctx.globalAlpha = (s.near || s.gust ? 0.5 : 0.34) * k * ((i + 1) / s.trail.length)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(Math.round(q.x + (p.x - q.x) * u), Math.round(q.y + (p.y - q.y) * u), 2, 1)
      }
      if (s.near) {
        // A mote riding at the head of the ribbon.
        const p = s.trail[s.trail.length - 1] ?? tip
        ctx.globalAlpha = 0.7 * k
        ctx.fillRect(Math.round(tip.x + (p.x - tip.x) * u), Math.round(tip.y + (p.y - tip.y) * u) - 1, 2, 2)
      }
    }
    ctx.globalAlpha = 1
    for (const m of motes) {
      if (m.age < 0) continue
      const k = 1 - m.age / m.life,
        x = Math.round(m.x - m.vx * late),
        y = Math.round(m.y - m.vy * late - Math.max(0, m.h - m.vh * late))
      if (m.kind === 'ring') {
        const r = 2 + (1 - k) * 7
        ctx.globalAlpha = 0.7 * k
        ctx.fillStyle = m.c
        ctx.fillRect(Math.round(m.x - r), y, 2, 1)
        ctx.fillRect(Math.round(m.x + r - 1), y, 2, 1)
        ctx.fillRect(Math.round(m.x - r * 0.6), Math.round(y - r * 0.35), Math.round(r * 1.2), 1)
        ctx.fillRect(Math.round(m.x - r * 0.6), Math.round(y + r * 0.35), Math.round(r * 1.2), 1)
      } else if (m.kind === 'glint') drawGlint(ctx, m.x, m.y - m.h, 1 + 3 * Math.sin(k * Math.PI), m.c)
      else if (m.kind === 'leaf') {
        ctx.globalAlpha = Math.min(1, k * 4)
        ctx.fillStyle = m.c
        const flip = Math.sin(m.age * 7 + m.n) > 0
        ctx.fillRect(x, y, flip ? 2 : 1, flip ? 1 : 2)
      } else if (m.kind === 'bug') {
        ctx.fillStyle = m.c
        ctx.globalAlpha = Math.min(1, k * 3)
        ctx.fillRect(x, y, 2, 1)
        if (Math.sin(m.age * 40) > 0) ctx.fillRect(x - 1, y - 1, 1, 1)
        else ctx.fillRect(x + 2, y - 1, 1, 1)
      } else if (m.kind === 'spore') {
        ctx.globalAlpha = 0.85 * Math.min(1, k * 2.5)
        ctx.fillStyle = m.c
        ctx.fillRect(x, y, m.n % 3 ? 1 : 2, 1)
      } else if (m.kind === 'grain') {
        ctx.globalAlpha = Math.min(1, k * 5)
        ctx.fillStyle = m.c
        ctx.fillRect(x, y, 2, m.n % 2 ? 1 : 2)
      } else if (m.kind === 'arc') {
        // A ring of sound going out from the knock: two short curved strokes either side.
        const r = 3 + (1 - k) * 9
        ctx.globalAlpha = 0.85 * k
        ctx.fillStyle = m.c
        for (const side of [-1, 1]) {
          ctx.fillRect(Math.round(m.x + side * r), y - 2, 1, 5)
          ctx.fillRect(Math.round(m.x + side * (r - 1)), y - 4, 1, 2)
          ctx.fillRect(Math.round(m.x + side * (r - 1)), y + 3, 1, 2)
        }
      } else if (m.kind === 'zed') {
        ctx.globalAlpha = k
        ctx.fillStyle = m.c
        ctx.fillRect(x, y, 3, 1)
        ctx.fillRect(x + 1, y + 1, 1, 1)
        ctx.fillRect(x, y + 2, 3, 1)
      } else {
        ctx.globalAlpha = (m.kind === 'dust' ? 0.6 : 0.85) * k
        ctx.fillStyle = m.c
        const r = m.kind === 'dust' ? 1 + Math.round((1 - k) * 2) : 1
        ctx.fillRect(x, y, r, r)
      }
    }
    ctx.globalAlpha = 1
    for (const f of floaters) {
      // Out of sight while it goes through under a bridge.
      if (onBridge(f.x, f.y)) continue
      // A seed on the water: its hairs spread flat on the surface, bobbing, fading at the last.
      const fade = Math.min(1, (FLOAT_LIFE - f.age) * 1.5),
        bob = Math.round(Math.sin(f.age * 4 + f.n))
      drawSeed(ctx, f.x - (f.vx ?? 0) * late, f.y - (f.vy ?? 0) * late + bob * 0.5, 1, 0, fade)
    }
    const atLips = new Set(sitting.map((o) => o.s))
    for (const s of seeds) {
      if (s.age < 0) {
        // It has not let go yet: a tuft still on its stalk (one in the hand is drawn with the hand).
        if (!atLips.has(s)) drawTuft(ctx, s.x, s.y - s.h)
        continue
      }
      const show = Math.min(1, s.age * 5 + 0.3),
        x = s.x - s.vx * late,
        y = s.y - s.vy * late,
        h = Math.max(0, s.h - (s.vh ?? 0) * late)
      // A faint streak behind each one, so the eye reads which way they are all going.
      ctx.fillStyle = '#ffffff'
      for (let k = 1; k <= 3; k++) {
        ctx.globalAlpha = show * (0.34 - k * 0.09)
        ctx.fillRect(Math.round(x - s.vx * 0.045 * k), Math.round(y - h - 3 - s.vy * 0.045 * k), 1, 1)
      }
      drawSeed(ctx, x, y, h, s.vx / 40, show)
      // A seed turning in the air catches the light on a note (src/stir).
      const lit = stir.glow('dew', Math.round(s.n * 7919) + 17, 0.8)
      if (lit > 0.3) {
        ctx.globalAlpha = Math.min(1, lit * 1.2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(Math.round(x) - 1, Math.round(y - h) - 4, 2, 2)
      }
    }
  }

  /**
   * The clock at the lips: it comes down from where it was held, the seeds leave it one by one, and the bare stalk is
   * looked at and let fall.
   */
  function drawAtLips(ctx: Ctx, env: PlayEnv) {
    const to = lips(env),
      from = hand(env),
      t = breath ? env.sim - breath.since : BREATH_ALL,
      up = env.reduced ? 1 : clamp(t / BREATH_IN, 0, 1),
      falling = stalk ? clamp(1 - (BREATH_ALL - stalk.t) / 0.32, 0, 1) : 0,
      // The breath pushes the light head away from the lips a little, and it springs back.
      kick = env.reduced || t < BREATH_IN ? 0 : 2 * Math.exp(-(t - BREATH_IN) * 7),
      x = from.x + (to.x - from.x) * up + along.x * kick,
      y = to.y - (RAISED + (AT_LIPS - RAISED) * up) + along.y * kick * 0.5 + falling * falling * 16
    ctx.globalAlpha = 1 - falling
    ctx.drawImage(stalk ? heldArt('bare') : heldArt(0, bitsOf(heldMask)), Math.round(x) - 6, Math.round(y) - 4)
    ctx.globalAlpha = 1
    for (const o of sitting) if (o.s.age < 0) drawTuft(ctx, x + o.dx, y - (o.dh - AT_LIPS + HAND))
  }

  /** The breath, seen: small curls of air that stream from the lips the way it goes, thinning as the lungs empty. */
  function drawAir(ctx: Ctx, env: PlayEnv) {
    if (puffing <= 0) return
    const x0 = env.hero.x + along.x * 8,
      y0 = env.hero.y - AT_LIPS + along.y * 7,
      far = 14 + puffing * 4.4,
      strong = clamp(puffing / 8, 0.25, 1)
    // Two passes: a soft blue edge first, so the white shows on pale paths as well as on grass.
    for (const edge of [true, false])
      for (let i = 0; i < 14; i++) {
        const k = ((env.reduced ? 0 : env.sim * 2.2) + hash2(i, 11)) % 1,
          d = 4 + far * k,
          side = (hash2(i, 5) - 0.5) * (3 + d * 0.32) + Math.sin(k * 7 + i) * 1.5 * k,
          x = Math.round(x0 + along.x * d - along.y * side),
          y = Math.round(y0 + along.y * d + along.x * side),
          // Each curl starts as a thin streak and opens out into a small round puff.
          long = 5 - Math.round(2 * k),
          wide = k > 0.6 ? 3 : 2,
          flat = Math.abs(along.x) > Math.abs(along.y),
          w = flat ? long : wide,
          h = flat ? wide : long
        ctx.globalAlpha = strong * Math.min(1, k * 6) * (1 - k * k) * (edge ? 0.45 : 0.95)
        ctx.fillStyle = edge ? '#4f7fa6' : i % 3 ? '#ffffff' : '#dff3fb'
        if (edge) ctx.fillRect(x - 1, y - 1, w + 2, h + 2)
        else ctx.fillRect(x, y, w, h)
      }
    ctx.globalAlpha = 1
  }

  /** The loose thing in the hand, at the end of a finger, or drawn back to throw with the start of its path marked. */
  function drawInHand(ctx: Ctx, env: PlayEnv) {
    const q = loose.held
    if (!q) return
    const lie = q.kind === 'cone' ? 0.4 : q.kind === 'stick' ? -0.8 : q.kind === 'leaf' ? -0.4 : 0
    if (carry) {
      dropShadow(ctx, q.x, q.y, q.z, q.kind === 'stick' ? 7 : 4)
      // It swings from the finger: it leans the way it is lagging.
      drawLoose(ctx, q.kind, q.id, q.x, q.y - q.z - 3, lie + clamp(carry.x.v / 400, -0.9, 0.9))
      return
    }
    if (windup) {
      // The first part of the way it would go if it were let go now. The rest is for the child to guess.
      const at = throwFrom(env, windup.dir),
        t = skim(
          windup.key ? keyThrow(windup.dir, windup.pull) : throwOf(windup.dir, windup.pull, { x: 0, y: 0 }),
          q.kind,
          at,
          env.fields,
        ),
        fall = (t.vz + Math.sqrt(t.vz * t.vz + 2 * G_BODY * HAND_UP)) / G_BODY
      if (windup.key || windup.pull >= THINK_AGAIN)
        for (let i = 1; i <= 7; i++) {
          const s = (fall * 0.62 * i) / 7,
            x = Math.round(at.x + t.vx * s),
            y = Math.round(at.y - HAND_UP - 3 + t.vy * s - (t.vz * s - (G_BODY / 2) * s * s)),
            r = i < 4 ? 2 : 1
          ctx.globalAlpha = 1 - i * 0.08
          ctx.fillStyle = '#26304c'
          ctx.fillRect(x - r - 1, y - r, 2 * r + 3, 2 * r + 1)
          ctx.fillRect(x - r, y - r - 1, 2 * r + 1, 2 * r + 3)
          ctx.fillStyle = i < 4 ? '#ffe9a0' : '#fff7e0'
          ctx.fillRect(x - r, y - r, 2 * r + 1, 2 * r + 1)
        }
      ctx.globalAlpha = 1
    }
    const bob = env.moving ? Math.round(Math.sin(env.wall * 12)) : 0,
      // Wound up hard, the hand trembles a little.
      shake = windup && windup.pull > 0.9 && !env.reduced ? Math.round(Math.sin(env.wall * 40)) : 0
    drawLoose(ctx, q.kind, q.id, q.x + shake, q.y - q.z - 1 + bob, lie)
  }

  /**
   * What the kin feels, drawn: arrows on the wind (longer where it is faster), warm air going up in gold, and blue
   * lines on the water. It opens out from the companion, and the valley dims a little so it can be read.
   */
  function drawSight(ctx: Ctx, env: PlayEnv) {
    if (!tracers.length) return
    const t = env.sim - sightAt,
      show = clamp(Math.min(t / 0.25, (SIGHT - t) / 0.5), 0, 1)
    ctx.globalAlpha = 0.34 * show
    ctx.fillStyle = '#0f2140'
    ctx.fillRect(env.cam.x, env.cam.y, env.w, env.h)
    const wave = env.reduced ? 1e6 : t * 420
    for (const q of tracers) {
      const reach = clamp((wave - distance(q, env.partner)) / 50, 0, 1),
        ride = env.reduced ? 0.5 : q.age / SIGHT_RIDE,
        a = show * reach * Math.min(1, Math.sin(ride * Math.PI) * 1.6)
      if (a <= 0.02) continue
      if (q.rise > 0.1) {
        // Warm air going up: three soft curls climbing, quicker where it rises quicker.
        for (let i = 0; i < 3; i++) {
          const up = ((env.reduced ? 0.3 : env.sim * (0.5 + q.rise * 0.4)) + i / 3) % 1,
            x = Math.round(q.x + 5 + Math.sin(up * 8 + q.n) * 2),
            y = Math.round(q.y - 4 - up * 26)
          ctx.globalAlpha = a * Math.sin(up * Math.PI)
          ctx.fillStyle = '#ffcf5a'
          ctx.fillRect(x - 2, y, 2, 2)
          ctx.fillRect(x, y - 2, 2, 2)
          ctx.fillRect(x + 2, y, 2, 2)
        }
      }
      const speed = Math.hypot(q.v.x, q.v.y)
      if (speed < 0.12) continue
      const ux = q.v.x / speed,
        uy = q.v.y / speed,
        long = q.wet ? clamp(speed * 26, 5, 30) : clamp(speed * 4.5, 4, 40)
      arrow(ctx, q.x, q.y, ux, uy, long, q.wet ? '#8fe6ff' : '#ffffff', a)
    }
    ctx.globalAlpha = 1
  }
  /** A pixel arrow with its tip at a point: a tail that fades back, and a small head. */
  function arrow(ctx: Ctx, x: number, y: number, ux: number, uy: number, long: number, colour: string, a: number) {
    const n = Math.ceil(long / 2),
      dot = (px: number, py: number, big: number, c: string) => {
        ctx.fillStyle = c
        ctx.fillRect(Math.round(px), Math.round(py), big, big)
      }
    for (const pass of [0, 1]) {
      const c = pass ? colour : '#1b2c4a',
        big = pass ? 2 : 4,
        off = pass ? 0 : 1
      for (let i = 0; i <= n; i++) {
        const k = i / n
        ctx.globalAlpha = a * (0.25 + 0.75 * k) * (pass ? 1 : 0.4)
        dot(x - ux * long * (1 - k) - off, y - uy * long * (1 - k) - off, big, c)
      }
      ctx.globalAlpha = a * (pass ? 1 : 0.4)
      for (const side of [1, -1])
        for (let i = 1; i <= 3; i++)
          dot(
            x - ux * i * 1.6 - uy * side * i * 1.5 - off,
            y - uy * i * 1.6 + ux * side * i * 1.5 - off,
            big,
            c,
          )
    }
  }

  /** What the kin in the middle of a show thinks and says, over its head (`crown`). */
  let cloudAt = -1e9
  function drawShow(ctx: Ctx, env: PlayEnv, crown: number) {
    const show = shows.view()
    if (!show) return
    const { body } = show,
      top = Math.min(crown, body.y - 18)
    cloudAt = top
    if (show.line) {
      if (inView(env, body, 0))
        drawSpeech(
          ctx,
          show.line,
          { x: body.x, y: top, foot: body.y },
          { x: env.cam.x, y: env.cam.y, w: env.w, h: env.h },
          env.roof ?? 0,
          env.hero,
        )
      return
    }
    if (!show.thought) return
    const art = thoughtArt(show.thought, show.down.x < 0),
      bob = env.reduced ? 0 : Math.round(Math.sin(env.wall * 2.2)),
      x = clamp(Math.round(body.x) - 23, env.cam.x + 2, env.cam.x + env.w - THOUGHT_W - 2)
    ctx.drawImage(art, x, Math.round(top) - THOUGHT_H + 1 + bob)
  }

  /** Over the scene: what the hero holds, and the kin's moods. `crown` is the top of the companion's head. */
  function top(ctx: Ctx, env: PlayEnv, crown = env.partner.y - 30) {
    drawSight(ctx, env)
    drawAir(ctx, env)
    drawInHand(ctx, env)
    // To blow, it is held out in front of the lips.
    if (stalk || (held && breath && breath.on !== 'spores')) drawAtLips(ctx, env)
    else if (held) {
      const d = downwind(env.sky.weather.windFrom),
        breezy = env.sky.weather.windSpeed > 1.2,
        stream = !breezy || Math.abs(d.x) < 0.3 ? 0 : d.x > 0 ? 1 : -1,
        at = hand(env),
        bob = env.moving ? Math.round(Math.sin(env.wall * 12)) : 0
      ctx.drawImage(heldArt(stream, bitsOf(heldMask)), Math.round(at.x) - 6, Math.round(at.y) - 38 + bob)
    }
    const bubble = (kind: Emote, x: number, y: number) => {
      const art = emoteArt(kind),
        bob = env.reduced ? 0 : Math.round(Math.sin(env.wall * 4))
      ctx.drawImage(art, Math.round(x) - 7, Math.round(y) - art.height + bob)
    }
    const high = Math.round(creature('pip').height * creatureScale('pip'))
    if (shy && inView(env, shy)) {
      const at = between(shy, env)
      if (shy.emote) bubble(shy.emote.kind, at.x, at.y - at.hop - (shy.state === 'hide' ? 14 : high + 2))
      if (shy.state === 'carry')
        ctx.drawImage(
          heldArt(0, carried ? bitsOf(goneFrom(carried)) : 0),
          Math.round(at.x) - 6,
          Math.round(at.y - at.hop - high - 10),
        )
    }
    drawShow(ctx, env, crown)
    const seed = life.carries()
    if (seed && life.legs) drawSeed(ctx, seed.x, seed.y, 9 + life.legs.leap.z, 0.2)
    // One picture over its head at a time: of what it is after, then the heart of a stroke, then of its own day. None
    // over the cloud of a show. The world draws the kin at `env.partner`, and `crown` is the top of its head there.
    const led = pal ?? scout,
      heart = !!glad && !!env.lead && !glad.coming && glad.t < 1.6,
      over = shows.view(),
      mood = over?.line || over?.thought ? undefined : (led?.emote?.kind ?? (heart ? 'heart' : led || shows.showing() ? undefined : day.emote))
    if (mood && inView(env, env.partner)) bubble(mood, env.partner.x, crown - 2)
  }

  /**
   * What E or a tap on the chip would do now, for the world to label. `what` is the world's choice between the
   * things in reach. With a loose thing in the hand there are two chips: throw it, or let it fall.
   */
  function prompt(
    env: PlayEnv,
    what?: 'blow' | 'pick' | 'take' | 'throw' | 'other',
  ): Chip | undefined {
    if (env.hold) return undefined
    if (held)
      return heldAge > 0.4 && !breath
        ? { x: hand(env).x, y: hand(env).y - 44, text: 'Blow', act: () => blow(env) }
        : undefined
    if (loose.held) {
      if (heldAge < 0.4 || windup || carry || env.moving) return undefined
      return {
        x: env.hero.x,
        y: env.hero.y - 44,
        text: 'Throw',
        // The same as a quick tap of E.
        act: () => throwIt(env, keyThrow(mouthWay(env.facing), 0)),
        also: { x: env.hero.x, y: env.hero.y + 20, text: 'Drop', act: () => drop(env) },
      }
    }
    if (env.moving || what === 'other') return undefined
    if (what === 'take') {
      const t = looseNear(env)
      return t ? { x: t.x, y: t.y - 16, text: 'Pick up', act: () => take(t, env) } : undefined
    }
    const c = ripeNear(env, env.hero, PICK)
    return c ? { x: c.x, y: c.y - 24, text: 'Pick', act: () => pick(c, env) } : undefined
  }

  /** Where the companion is while something has its body: a run for joy, a show, an idea of its own, a chase, its own day. */
  function bodyNow() {
    const b = cheering ? undefined : (shows.body ?? life.legs)
    if (b) return { x: b.x, y: b.y, hop: b.leap.z + over, face: b.face, ...b.vel }
    const k = cheering ? undefined : (pal ?? scout)
    if (k) {
      const v = 'vel' in k ? k.vel : { vx: k.vx ?? 0, vy: k.vy ?? 0 }
      return { x: k.x, y: k.y, hop: k.hop + over, face: k.face, ...v }
    }
    const d = cheering ? undefined : day.at
    if (d) return { x: d.x, y: d.y, hop: d.hop + over, face: d.face, vx: d.vx, vy: d.vy }
    const j = cheering ?? (gladly() ? glad : undefined)
    if (!j) return undefined
    // These two are put where they are to be, so how fast they go is seen from the last step.
    const p = was.get(j),
      v = p ? { vx: (j.x - p.x) / STEP, vy: (j.y - p.y) / STEP } : { vx: 0, vy: 0 }
    return { x: j.x, y: j.y, hop: j.hop + over, face: j.face, ...v }
  }

  return {
    update,
    step,
    things,
    air: airLayer,
    /** On the ground and the water, under everything that stands there. */
    ground: (ctx: Ctx) => rings.draw(ctx, (x, y) => water(x, y) && !onBridge(x, y)),
    top,
    tap,
    interact,
    interactUp,
    /** Lets fall what is in the hand. False when there is no loose thing in it. */
    drop,
    /** A gesture made on the valley with a finger or the mouse (src/physics/hands.ts). */
    hand: gesture,
    /** The hands stop what they are doing, with nothing blown and nothing thrown. */
    letGo: idleHands,
    /** A breath with nothing in the hands, for as long as E is held. */
    breathe: (env: PlayEnv) => {
      if (env.hold || held || loose.held || breath) return false
      breath = { dir: mouthWay(env.facing), pull: 1, key: true, since: env.sim, over: false, least: BREATH_MIN }
      return true
    },
    sight,
    looseAt,
    touch,
    lean,
    prompt,
    /** The ripe clock the hands could pick now: how far it is, and the patch it grows in. For the world's priority. */
    reach: (env: PlayEnv) => {
      const c = env.hold || held || loose.held ? undefined : ripeNear(env, env.hero, PICK)
      return c ? { dist: distance(c, env.hero), patch: c.patch, key: c.key } : undefined
    },
    touches,
    beckon,
    /** A sound of play's, for something the world itself does. */
    say: (s: PlaySound) => hooks.sound(s),
    /**
     * The top of the highest thing the hand could want that a name drawn in this box would lie over: a ripe head, or
     * the shy kin when it is out of its grass.
     */
    under(box: { x: number; y: number; w: number; h: number }, env: PlayEnv): number | undefined {
      let top: number | undefined
      const over = (p: Point, wide: number, tall: number) => {
        if (p.x + wide > box.x && p.x - wide < box.x + box.w && p.y > box.y && p.y - tall < box.y + box.h) top = Math.min(top ?? Infinity, p.y - tall)
      }
      if (shy && shy.state !== 'hide') over(shy, 12, 28)
      if (held || loose.held) return top
      const a = air(env),
        t = minute()
      each(env, (c) => {
        if (Math.abs(c.x - box.x - box.w / 2) < box.w / 2 + 6 && c.y > box.y && c.y - 13 < box.y + box.h && headNow(c, t, a) === 'clock') over(c, 6, 13)
      })
      return top
    },
    /** Where the lead kin is while it plays, for the world to move it there. With `env`, how high it is to be drawn. */
    partner: (env?: PlayEnv) => {
      const b = bodyNow()
      return b && { ...b, ...(env ? { hop: highAt(env) } : {}), pose: poseNow() }
    },
    /**
     * How the companion holds itself where it follows or stands: braced against a gust, or on its way back to upright.
     * Undefined when it stands as it always does. `hush` is how much less it bobs, 0 to 1, and `up` how high it still
     * is from what it did last.
     */
    stance: (): { pose: Pose; still: boolean; hush: number; up: number } | undefined => {
      const now = poseNow()
      if (!env0 || (!now && !life.bracing && !steadied && !over)) return undefined
      return { pose: now ?? UPRIGHT, still: life.bracing || day.felt(env0), hush: steadied, up: over }
    },
    /** The picture of the companion now, and how to hold that. A picture of one that lies is not squashed besides. */
    looks: (): { look: Look; pose?: Pose } => {
      const now = poseNow()
      return { look: friendFace.shown, pose: now && holds(friendFace.shown.stance, now) }
    },
    /** What the child does while they touch nothing: they are on their feet, or sit, or have sat for a while. */
    get resting() {
      return restOf(rest)
    },
    /** How far what is written in the world has faded away with the buttons, 0 to 1. */
    get wordless() {
      return hushOf(rest, !!env0?.reduced)
    },
    /** The child touched something, or a panel is open. */
    stirred() {
      rest.idle = 0
      fade(false)
    },
    /** The world may let the companion notice something: nothing has just been asked of the child. */
    mayNotice: () => !calm || !env0 || mayNotice(calm, env0.sim),
    /** Something loud happened that the companion had no part in: a wonder, a friend made, "Seen this before". */
    outside: () => {
      if (calm && env0) outside(calm, env0.sim)
    },
    /** The ripe clock nearest the hero, out to `within`. */
    ripe: (env: PlayEnv, within: number) => (env.hold || held || loose.held ? undefined : ripeNear(env, env.hero, within)),
    /** Another ripe clock a few steps off, and the way to it. */
    another(env: PlayEnv, within: number): (PlayWalk & { key: string }) | undefined {
      const c = env.hold || held || loose.held ? undefined : ripeNear(env, env.hero, within)
      return c && { ...walkToPick(c, env), key: c.key }
    },
    /**
     * Whether a press here is on one of play's own things: what is in the hand, a clock in the grass, a loose thing, the
     * shy kin. `past` is as in `tap`.
     */
    over: (p: Point, env: PlayEnv, past = false) =>
      !env.hold &&
      ((!past && onHand(p, env)) ||
        onShy(p) ||
        (!held && !loose.held && (!!clockUnder(p, env) || !!looseUnder(p, env)))),
    /** A pebble from between the feet, lobbed into the water at a spot. A clock in the hand stays there. */
    lob: (to: Point, env: PlayEnv) => {
      if (env.hold || loose.held) return
      look(env, to)
      deeds++
      if (loose.lob(looseWorld(env), hand(env), to)) hooks.sound('puff')
    },
    /** Lights the clock or the loose thing the hand is for. */
    light(key: string | undefined) {
      lit = key
    },
    /** The lead kin is glad of something, and runs (see cheer.ts). */
    cheer: (kind: CheerKind, from: Point, to?: Point) => {
      // One kin does one thing at a time. A friend who runs to meet the child does that first, and then leads the way.
      shows.stop()
      if (day.greeting) soon = { kind, to }
      else cheering = startCheer(kind, from, to)
    },
    /** The child strokes the companion: a tap on it, or E beside it. True when there was one to stroke. */
    pat,
    /** How the hero's picture is stretched while they blow, or nothing. */
    pose: (env: PlayEnv) => {
      if (!breath || env.reduced) return undefined
      const t = env.sim - breath.since
      // A breath held longer than a whole one keeps the last of its shape for as long as air comes.
      return t < BREATH_IN || puffing > 0 ? breathPose(Math.min(t, WHOLE - 0.01)) : undefined
    },
    /** How far a thing just knocked on is jolted sideways now, in pixels. */
    jolt: (id: string, env: PlayEnv) => {
      const at = env.reduced ? undefined : knocked.get(id)
      if (at === undefined) return 0
      const age = env.wall - at
      if (age > 0.16) knocked.delete(id)
      return age < 0.05 ? 1 : age < 0.1 ? -1 : 0
    },
    /** The lead kin is being glad of a stroke: names step back so its heart can be seen. */
    glad: () => !!glad && glad.t < 1.6,
    /** Something is in the hand, or a clock was blown a moment ago: the world keeps its hints to itself while the child watches. */
    busy: (wall: number) => held || !!loose.held || wall - blownAt < 5,
    /** Seconds since the last breath, for the world: names wait while the child watches the seeds go. */
    sinceBlow: (wall: number) => wall - blownAt,
    /** The loose thing the hands could take up now, how far off it is, and what it is. */
    looseReach: (env: PlayEnv) => {
      const t = env.hold || held || loose.held ? undefined : looseNear(env)
      return t ? { dist: distance(t, env.hero), kind: t.kind, key: looseKey(t) } : undefined
    },
    /** The child came to the companion (a tap, or E beside it). True when a show took that as its answer. */
    answer(env: PlayEnv) {
      const wondered = shows.wondering
      if (!shows.answer(env)) return false
      // In the middle of its show it cannot come to be stroked, but it says again what the child may have missed.
      if (!wondered) hooks.again?.(shows.again())
      return true
    },
    /**
     * A tap at a place in the valley. True when it was for a wondering kin: on it, or on the picture over its head.
     * It may still be trotting, so a finger that comes down a little behind it will do.
     */
    hail(p: Point, env: PlayEnv) {
      if (!shows.wondering || env.hold) return false
      const { x, y } = shows.body!,
        cloud = Math.abs(p.x - x) < 24 && p.y < y && p.y > cloudAt - THOUGHT_H
      return (cloud || distance(p, { x, y: y - 13 }) < 28) && shows.answer(env)
    },
    /** The companion is at a show of its own, or about to begin one: names and buttons keep off the picture over its head. */
    showing: () => shows.showing(),
    /** It is at one now, with its thought or its words over its head. */
    get atShow() {
      return shows.on
    },
    /** That, or it does something of its own accord: no time to notice something. It hides nothing of the child's. */
    engaged: () => shows.showing() || life.on || day.engaged || !!cheering || !!soon || gladly(),
    /** The page has just opened: where the companion starts from to come and meet the child, if it does. */
    arrive(env: PlayEnv): Point | undefined {
      if (env0 || hooks.greets?.() === false) return undefined
      env0 = env
      return day.arrive(env)
    },
    /** For the checks: the companion has been put somewhere, and is at nothing. */
    settle: (env: PlayEnv) => {
      glad = soon = undefined
      day.settle(env)
    },
    /** It thinks its thought, and waits for the child to come. */
    get wondering() {
      return shows.wondering
    },
    /** The child goes off to something that stops this world: nothing is left said or asked. */
    hush: () => shows.stop(),
    /** The companion says something: names in the world keep out of its way. */
    get talking() {
      return talking()
    },
    /** For the checks and playtest links: this show now. False when its place is not in reach. */
    show: (id: ShowId, env: PlayEnv) => shows.force(id, env),
    /** The same for what it does of its own accord: with all the waiting done. */
    habit: (id: HabitId, env: PlayEnv) => {
      if (shows.on || !life.force(id, env)) return false
      pal = scout = undefined
      return true
    },
    /** For the checks: a gust front on its way to a spot, two or three seconds upwind of it. */
    gust(x: number, y: number, env: PlayEnv) {
      const fronts = env.fields.fronts,
        d = downwind(env.sky.weather.windFrom),
        lead = Math.min(120, 2.5 * env.sky.weather.windSpeed * DRIFT * FRONT_PACE)
      if (!fronts) return false
      if (fronts.length >= FRONT_MAX) fronts.shift()
      fronts.push({ x: x - d.x * lead, y: y - d.y * lead, r: 70, gain: 0.8, born: env.sim, life: 9 })
      return true
    },
    /** A clock is in the hand. */
    get holding() {
      return held
    },
    /** What is in the hand. */
    /** Whether a point is on the thing in the hand. */
    onHeld,
    get inHand(): 'none' | 'clock' | 'loose' {
      return held ? 'clock' : loose.held ? 'loose' : 'none'
    },
    /** What the loose thing in the hand is, if there is one. */
    get looseHeld(): LooseKind | undefined {
      return loose.held?.kind
    },
    /** The hands are at work: blowing, carrying, or drawn back to throw. Names in the world keep out of the way. */
    get working() {
      return !!(breath || windup || carry)
    },
    /** For the browser checks and playtest links. */
    debug: {
      state: () => ({
        seeds: seeds.length,
        held,
        shy: shy
          ? {
              x: shy.x,
              y: shy.y,
              state: shy.state,
              trust: shy.trust,
              caught: shy.caught,
              look: shy.look,
              sitT: shy.sitT,
              capT: shy.capT,
              nudged: shy.nudged,
              face: shy.face,
            }
          : undefined,
        glow: pointed ? pointed.key : undefined,
        carried,
        floaters: floaters.length,
        pebbles: { flying: loose.lobs, rings: rings.list },
        beckons,
        streaks: streaks.length,
        nearStreaks: streaks.filter((q) => q.near).length,
        pal: pal ? { state: pal.state } : undefined,
        cheering: cheering ? { kind: cheering.kind, x: cheering.x, y: cheering.y } : undefined,
        sown: play.sown.length,
        firsts: Object.keys(play.firsts),
        look: { ...friendFace.shown, x: friendFace.s.ear.x },
        shyLook: { ...shyFace.shown, x: shyFace.s.ear.x },
        rest: { idle: rest.idle, is: restOf(rest) },
        /** How much of the hero something else is drawn over (0 to 5), and whether they are breathing out. */
        hidden: env0?.cover?.(env0.hero.x, env0.hero.y),
        blowing: !!breath || !!stalk,
        glad: glad?.n ?? 0,
        springs: springs.size(),
        loose: loose.list().length,
        holding: held ? 'clock' : (loose.held?.kind ?? 'none'),
        lungs: lungs.air,
        tracers: tracers.length,
        show: shows.state(),
        habit: life.state(),
        body: life.body(),
        day: day.state(),
      }),
      /** For the checks: the companion's own day, with the waiting done. */
      day: (act: 'ask' | 'proud' | 'tired' | 'rested') => !!env0 && day.force(act, env0),
      wordless: () => hushOf(rest, !!env0?.reduced),
      /** For the checks: the child has touched nothing for this many seconds. */
      untouched: (seconds: number) => void (rest.idle = seconds),
      /** The loose things about the hero: what each is, where it lies and what it is doing. */
      looseNow: () => loose.list().map((q) => ({ id: q.id, kind: q.kind, state: q.state, x: q.x, y: q.y, z: q.z })),
      /** For the checks: puts a loose thing in the world, lying still or already on its way. Returns its id. */
      drop: (kind: LooseKind, x: number, y: number, v?: { vx: number; vy: number; vz: number }) =>
        env0 ? loose.put(kind, x, y, looseWorld(env0), v) : 0,
      clocks: () => {
        if (!env0) return []
        const a = air(env0),
          t = minute(),
          out: (Clock & { head: Head })[] = []
        each(env0, (c) => out.push({ ...c, head: headNow(c, t, a) }))
        return out
      },
      seeds: () => seeds.map((s) => ({ n: s.n, x: s.x, y: s.y, h: s.h, by: s.by, age: s.age })),
      floating: () => floaters.map((f) => ({ n: f.n, by: f.by, x: f.x, y: f.y, age: f.age })),
      streaksNow: () => streaks.map((q) => ({ id: q.id, x: q.x, y: q.y, h: q.h, near: !!q.near, gust: !!q.gust })),
      /** Seeds gone from standing heads, by the head's key. */
      thinned: () => Object.fromEntries([...shed.keys()].map((k) => [k, bitsOf(goneFrom(k))])),
      /** For the checks: a seed of the player's own let go over a spot, to watch where it comes down. */
      dropSeed: (x: number, y: number) => seeds.push(...release({ x, y }, 2, 1, 'hero', rand)),
      /** The clock the kin is pointing out, if any. */
      glowAt: () => (pointed ? { x: pointed.x, y: pointed.y } : undefined),
      titles: () => Object.keys(play.firsts).map((id) => FIRSTS[id as FirstId]?.title),
    },
  }
}
export type PlayView = ReturnType<typeof createPlayView>
