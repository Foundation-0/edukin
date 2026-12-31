import type { Trail } from './trail'
import { notebook } from './notebook'
import { renderGrowth } from './growth'
import { jobBoard, workshop } from './workshop'
import { jobIds, qualified } from './skills'
import { contracts } from './contracts'
import { expedition } from './sky/expedition'
import { freshSeen, freshSky } from './sky/state'
import { openBeanBeds } from './valley-lab'
import { renderCollection } from './connections'
import './game.css'
import './menus.css'
import {
  active,
  awaitingEvolution,
  berry,
  berryCapacity,
  canEncounter,
  completeProject,
  encounter,
  bindGame,
  companion,
  evolveReady,
  fight,
  flee,
  guidance,
  hasCompanion,
  ids,
  join,
  loadGame,
  markEvolutionSeen,
  maxHp,
  moves,
  shownEvolved,
  shownName,
  newGame,
  rest,
  saveGame,
  saveNews,
  species,
  switchLead,
  withoutEvolution,
  xpNeeded,
  type Id,
  type Mon,
} from './game'
import { gardenBook, gardenQuestion, gardenResult, gardenTabs, showGarden } from './garden'
import { recipes, type Recipe, hatch } from './breeding'
import { renderOrigins } from './origins'
import { ALPHA, ORIGINS_ON, OVERWORLD_BATTLES } from './flags'
import { isTouch, mood } from './screen'
import { lessons } from './lessons'
import { formPicture, icon, portrait, portraitSrc, type Icon } from './art/icons'
import { chime, evolveTick, footsteps, horn, playMotif, playSound, setSoundOn } from './audio'
import { airshipOpen, announceRegion, back, check, closeIcon, dial, forward, goal, health, hearts, hud, proximity, roadmapUrl } from './hud'
import { gone, leave } from './closing'
import { morph } from './morph'
import { createSays, type SayKind } from './says'
import { distance, halfH, halfW, region } from './land'
import { openPair, pairOpen, patternsTick } from './patterns/seen'
import { PATTERNS, WONDER_TAGS } from './patterns/tags'
import { sightingPicture } from './patterns/pictures'
import { createTelling } from './play/telling'
import { movementKeys, targetName, targets, world, type Target } from './world'
import { renderBattle } from './battle'
import { createBattleView } from './clash/view'
import './playtest.css'
import { PLAYTEST_SEED, enterPlaytest, playtestFrom, playtestGame, showPlaytestBadge } from './playtest'
import { startField } from './clash/engine'
import './field/view.css'
import { createMomentView } from './field/view'
import { isTaught, startGuidedCalm } from './field/guide'
import { createBeacons } from './field/beacon'
import { HINTS, hushTrail, nextQuestion, noteShy } from './curiosity/trail'
import { WAIT, eventSpot, joinedAt, rise } from './field/valley'
import { startCalm, startEvent } from './field/sim'
import type { Need, Point } from './field/types'
import { comboCard } from './curiosity/companionbook'
import { wear } from './art/explorer'
import { renderCreator } from './creator'
import { classicLook, type Look } from './look'
import { renderStudy } from './study'
import { sites, type Site } from './sites'
import { flag } from './art/flags'
import { berryHealing, projectState } from './fieldwork'
import { fieldGuide, nextSite, projectBrief, projectLink, results, tabs, taskStep } from './field-guide'
import { clockText, dateText } from './living/almanac'
import { firstReady, openFieldbook, type BookHooks } from './living/fieldbook'
import { openLens } from './living/lens'
import { openSky } from './living/skyview'
import { specimensOf } from './living/specimens'
import { advance, freshLiving } from './living/state'
import { DAY, type InstrumentId, type InvestigationId, type Living, type Sky, type Specimen, type TaxonId } from './living/types'
import { createMusic, settingOf, type Scene, type Setting } from './music'
import { stir } from './stir'
import { kept, useTable } from './engine/table'
import { instruments, pending, replyTo } from './living/kit'
import { findInstrument, finishCalibration, owesQuestion, pickUp } from './main-found'
import { investigations } from './living/investigations'
import { patterns } from './living/patterns'
import { skyAt } from './living/almanac'
import { canEvolve, emerge, stageOf, stampReady } from './curiosity/emergence'
import { LORE } from './curiosity/lore'
import { grewBy } from './curiosity/grew'
import { feeling, hidingSpot, kinAbout, kinPage } from './curiosity/kinpage'
import { QUESTIONS } from './curiosity/questions'
import { placeForTool, placeToTry, type AskKey } from './curiosity/asks'
import { WONDERS } from './curiosity/wonders'
import { PLACES } from './curiosity/geography'
import { wildShown } from './curiosity/wild'
import { freshCuriosity } from './curiosity/state'
import { exploredFraction } from './curiosity/explore'
import { WHOLE, mapSigns, mapView, onMap, walked } from './curiosity/mapsigns'
import { fogSheet, pencilMark } from './art/mapfog'
import { SUMMIT_LINE, chipMayShow, chipText, createCardQueue, recordSighting, sharedBefore } from './main-cards'
import type { Curiosity, WonderId } from './curiosity/types'
import { createPlayView } from './play/view'
import type { Doing } from './play/doing'
import { unseen } from './play/rest'
import { aloud, askAloud, hushAsk } from './play/askaloud'
import { burst, feedKin, flyToBook, floatQuestion, holdSketch, joinCelebration } from './play/celebrate'
import { freshPlay } from './play/save'
import { BOLD } from './play/shy'
import { fineStart } from './play/morning'
import { FIRSTS, type FirstId } from './play/firsts'
import type { Play } from './play/types'
import { sketchArt } from './art/play'
import { beenAway, grewBetween, noteOvernight } from './play/grown'
import { callOf } from './curiosity/calls'
import { flagSays } from './art/wind-flag'

const find = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!
const canvas = find<HTMLCanvasElement>('#world'),
  toolbar = find('#hud'),
  stage = find('#stage'),
  overlay = find('#overlay'),
  notice = find('#notice')
find<HTMLLinkElement>('link[rel="icon"]').href = portraitSrc({ id: 'pip' })
// A playtest link (#playtest=river and the like) starts a separate game under its own storage key: the real save is
// never read, written or touched while it is on.
const playtest = playtestFrom(location.hash)
if (playtest) enterPlaytest()
const loaded = playtest ? null : loadGame()
const saved = playtest ? playtestGame(playtest) : (loaded ?? newGame())
// A brand new game starts by choosing how the explorer looks.
let choosing = !playtest && !loaded
wear(saved.look)
// A save from before the living world, and a new one, get a clock and weather of their own here.
let greet = !saved.living
if (!saved.living) {
  // A new valley wakes to a dry, breezy morning; from then on the weather is the almanac's own.
  const fresh = freshLiving(Math.floor(Math.random() * 2 ** 31))
  fresh.seed = fineStart(fresh.seed, fresh.t)
  saved.living = fresh
}
saved.curiosity ??= freshCuriosity()
// What the player has set going in the valley with their own hands: seeds blown, seeds sown, first times.
saved.play ??= freshPlay()
const g = saved as typeof saved & { living: Living; curiosity: Curiosity; play: Play }
setSoundOn(g.audio)
// The music: one generated score that follows the world and the player (docs/music.md). It is told things below.
const music = createMusic({ seed: () => g.living.seed, calls: Object.fromEntries(ids.map((id) => [id, LORE[id].sound])) })
music.enable(g.audio, g.music !== false)
// While a card is open and being read, the tune steps back.
new MutationObserver(() => music.reading(!overlay.hidden)).observe(overlay, { attributes: true, attributeFilter: ['hidden'] })
/** The world's sky as the music reads it, for a kind of place. */
function sceneOf(sky: Sky, setting: Setting, wind = sky.weather.windSpeed): Scene {
  const w = sky.weather
  return {
    day: sky.day,
    hour: sky.hour,
    sunrise: sky.sunrise,
    sunset: sky.sunset,
    season: sky.season,
    cover: w.cover,
    rain: w.rain,
    fog: w.fog,
    thunder: w.thunder,
    wind,
    moon: sky.moon.elevation > 0 ? sky.moon.lit : 0,
    setting,
    seed: g.living.seed,
  }
}
// What the player has watched decides which form the screens draw (a ready companion keeps its old look).
bindGame(g)
// A dev-only pin for screenshots: `#t=<minutes>` and optionally `&seed=<n>` hold the game clock at that moment.
const pin = playtest ? ['', String(playtest.t)] : import.meta.env.DEV ? /[#&]t=(\d+)/.exec(location.hash) : null
// What the pin overwrites is kept, so the save never receives the pinned time or seed.
const unpinned = { t: g.living.t, seed: g.living.seed }
if (pin) {
  g.living.t = Number(pin[1])
  g.living.seed = playtest ? PLAYTEST_SEED : Number(/[#&]seed=(\d+)/.exec(location.hash)?.[1] ?? g.living.seed)
}
// A child who was last here hours ago comes back to a new morning, and what was growing has had the night to grow.
/** Whether that is so now. */
const slept = () => !pin && g.team.length > 0 && !g.battle && !g.moment && !g.sky?.aboard && beenAway(g.play.left, Date.now())
const wokeFrom = slept() ? g.living.t : undefined
if (wokeFrom !== undefined) {
  advance(g.living, nextMorning(wokeFrom, 360) - wokeFrom)
  // Whatever was brewing when they left is over.
  if (g.valley?.brewing && g.valley.brewing.until <= g.living.t) g.valley.brewing = null
}
// Dev only: `#playtest=voyage` lands straight in the sky with a companion, ready to try the takeoff-free voyage.
if (import.meta.env.DEV && /[#&]playtest=voyage/.test(location.hash)) {
  if (!g.team.length) {
    g.team = [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }]
    g.lead = 'pip'
  }
  g.sky = { ...freshSky(), aboard: true, seen: { ...freshSeen(), boarded: true } }
}
/** What E and the big button do now, as the world last said. */
let doing: Doing | undefined
let quiet = matchMedia('(prefers-reduced-motion: reduce)').matches
try {
  quiet = quiet || localStorage.getItem('edumon.reduced') === 'true'
} catch {}
document.documentElement.classList.toggle('quiet', quiet)
/** The game minute at which the child came back after hours away with a panel still open: the morning waits for it to close. */
let dozed: number | undefined
let notified = false,
  closeAction: () => void = resume
const effects = (sound: Parameters<typeof chime>[0]) => {
  // The music follows how it is going (docs/music.md): a right answer lifts it, and a miss only makes it wait.
  if (sound === 'learn') music.went(true)
  else if (sound === 'miss') music.went(false)
  // With the music playing, something learned is answered by the music itself: three notes down onto the tonic.
  if (sound === 'learn' && music.playing()) return music.event('answer')
  if (g.audio) chime(sound)
  if (sound === 'catch' || sound === 'heal') music.event('home')
}
/** The buttons that are one of several answers or options (a question on a card, an egg prediction, a move). */
const CHOICES = 'button[data-choice], button[data-hatch], button[data-opt], button[data-condition]'
/** Tells the music who is on the team and whether anything urgent is going on. Cheap: it only acts on a change. */
function conduct() {
  const lead = g.team.find((m) => m.id === g.lead)
  music.team(lead ? [lead.id, ...g.team.filter((m) => m !== lead).map((m) => m.id)] : g.team.map((m) => m.id))
  music.urgency(g.battle ? 1 : moments.active ? 0.6 : 0)
  // In a battle the music leans the way it is going: the lead's health against the other's.
  if (g.battle && hasCompanion(g)) {
    const mine = active(g)
    music.fortune(mine.hp / maxHp(mine) - g.battle.foe.hp / maxHp(g.battle.foe))
  }
}
// Whatever the player picks among several things has a note of its own, and turns the tune its own way.
document.addEventListener(
  'click',
  (e) => {
    const picked = (e.target as Element | null)?.closest?.<HTMLElement>(CHOICES)
    if (!picked || (picked as HTMLButtonElement).disabled) return
    const all = [...(picked.parentElement?.querySelectorAll<HTMLElement>(CHOICES) ?? [])]
    if (all.length > 1) music.choice(all.indexOf(picked), all.length)
  },
  true,
)
/** The line at the bottom of the screen, one at a time, each for as long as it takes to read (says.ts). */
const byKin = (line: string) => `${shownName(active(g))}: ${line}`
const says = createSays(notice, {
  quiet: () => quiet,
  asked: () => g.audio && playSound('pick'),
  held: () => document.body.classList.contains('kin-talking'),
  // Either way a kin asks: with answers to choose from, or in the bubble over its head.
  asking: () => !!document.querySelector('#kin-choices:not([hidden]), .ask:not([hidden])'),
})
function toast(message: string, ms = 2700, kind: SayKind = 'news') {
  // The battle panel owns the bottom of the screen: no toasts over it while a ring is up.
  if (inField() || moments.active) return
  says.say(message, ms, kind)
}
const STORAGE_OFF = 'Browser storage is full or off. This game will last until you close it.'
/** One plain line when the save was not what it should be (rescue.ts). Said once, when the child can see it. */
function tellSave() {
  // Saving may have failed already, under the explorer's creator, where the line could not be seen.
  if (notified && !playtest) toast(STORAGE_OFF, 6000)
  const news = playtest ? undefined : saveNews()
  if (!news) return
  toast(
    {
      lost: 'Your old valley could not be opened. A copy is kept safe.',
      older: 'Your last visit could not be opened. This is your valley from the visit before.',
      mended: 'Part of your valley could not be opened. The rest is here, and a copy is kept safe.',
    }[news],
    9000,
  )
}
function persist() {
  let wrote = false
  stampReady(g)
  if (pin) {
    const shown = { t: g.living.t, seed: g.living.seed }
    Object.assign(g.living, unpinned)
    try {
      wrote = saveGame(g)
    } finally {
      Object.assign(g.living, shown)
    }
  } else {
    // Until the morning after hours away has come, the time they left still counts.
    if (dozed === undefined) g.play.left = Date.now()
    wrote = saveGame(g)
  }
  if (!wrote && !notified) {
    notified = true
    toast(STORAGE_OFF)
  }
}
let inFlight = false
// Cards that arrived while another was open wait here, so none covers or replaces another.
const cards = createCardQueue()
// Wonder chips wait until the greeting has been read and the hero has settled after arriving anywhere.
let greetHold = 0,
  quietUntil = 0
const wonderChips: WonderId[] = []
/** The first friend has just come: wonders seen before it count as new once the quiet after the join is over. */
let forgetLater = false
/** How long a postcard chip waits to be tapped, and how much of that is left for the one showing. */
const CHIP_MS = 20000
let chipEl: HTMLButtonElement | undefined, chipLeft = 0
let ceremonyOn = false
const busy = () => inFlight || !!g.battle || !overlay.hidden || ceremonyOn || moments.active
/** A battle in the valley itself (the ring on the ground) rather than the old battle screen. */
const inField = () => OVERWORLD_BATTLES && !!g.battle?.field
// The battle panel and the animations that play over the world (battles in the valley).
const battleView = createBattleView({
  game: g,
  parent: find('main'),
  persist,
  chime: (s) => effects(s),
  blocked: () => !overlay.hidden || inFlight,
  discovered: (combo, actors, next) => discoveryCard(combo, actors, next),
  ended: (result, message, foe) => fieldEnded(result, message, foe),
})
// Kin moments in the valley (calming a wild kin, a grass fire, a flood, a frost night): no ring, a few small cards.
const moments = createMomentView({
  game: g,
  parent: find('main'),
  persist,
  chime: (s) => effects(s),
  // Smoke, high water or a frost to come: the valley's own news, so it waits for the answer the child is reading.
  toast: (m, ms) => toast(m, ms),
  blocked: () => !overlay.hidden || inFlight || ceremonyOn,
  reduced: () => quiet,
  hideWild: (id, seconds) => field.hideWild(id, seconds),
  openSpot: (p) => field.openSpot(p),
  follower: { at: () => field.partnerAt(), place: (p) => field.placePartner(p) },
  changed: () => {
    render()
    settleMorning()
  },
})
// The valley's events seen from afar: signs, the arrow at the screen's edge, the things they protect.
const beacons = createBeacons({ game: g, canvas, parent: find('main'), reduced: () => quiet, partner: () => field.partnerAt(), friends: () => field.friends(), names: () => field.names() })
// A save made mid-battle whose ring was dropped on load: start it again at the wild one's spot.
if (OVERWORLD_BATTLES && g.battle && !g.battle.field) {
  const t = targets.find((x) => x.id === g.battle!.foe.id)
  startField(g, t ? { x: t.x, y: t.y } : { x: g.position.x + 30, y: g.position.y - 20 })
}
/** Shows a card now when the screen is free, otherwise after the open one closes. */
function showCard(key: string, show: () => void) {
  if (!busy() && !cards.size) show()
  else cards.push(key, show)
}
// What the companion says and asks as it tries things out: beside the canvas, never on the overlay.
const telling = createTelling(find('main'), () => says.release())
// Play in the valley itself: the wind, the dandelion clocks, the seeds, and the shy kin that chases them.
const playView = createPlayView({
  game: g,
  persist,
  sound: (s, step) => {
    // A friend made is the music's to celebrate when it is playing: the kin's whole call, twice.
    if (s === 'friend' && music.playing()) return music.event('friend', 'pip')
    if (g.audio) playSound(s, step)
    if (s === 'puff') music.event('puff')
    else if (s === 'squeak') music.event('bolt', 'pip')
  },
  befriended: (id, at) => befriend(id, at),
  first: (id, at, very) => sketched(id, at, very),
  heard: (now) => {
    music.gust(now.gust)
    music.shyKin(now.shy ? 'pip' : undefined, now.shy?.trust, now.shy?.close)
    // Bold enough, it leaves the grass and comes to the hero: the trail then asks about the kin where it stands.
    const kin = now.shy && now.shy.trust >= BOLD ? playView.debug.state().shy : undefined
    noteShy(kin && kin.state !== 'hide' ? { x: kin.x, y: kin.y } : undefined)
  },
  say: telling.say,
  told: (text) => says.heard(byKin(text)),
  again: (line) => says.again(line && byKin(line)),
  wondering: telling.wonder,
  choices: (row) => {
    // The companion asks: the music asks with it.
    if (row) music.event('question')
    telling.choices(row)
  },
  explained: (entry) => {
    // Kept with everything else the child has explained. The sightings and the kin's growing up follow from the save
    // on the next `pump`, just as they do after the explain step of a moment.
    const list = (g.explained ??= [])
    if (!list.some((x) => x.kin === entry.kin && x.id === entry.id && x.line === entry.line)) list.push(entry)
    if (list.length > 200) list.splice(0, list.length - 200)
    effects('learn')
    persist()
    render()
  },
  call: (id) => {
    if (g.audio && !music.playing()) playMotif(LORE[id].sound)
    else music.event('say', id)
  },
  // Not where a page is opened to try something out, nor when the friend is waiting to grow.
  greets: () => !playtest && !inFlight && awaitingEvolution(g)?.id !== g.lead,
  // Sitting with a friend and touching nothing: the buttons fade, and are there again at the first touch.
  resting: (on) => document.body.classList.toggle('resting', on),
})
const steps = footsteps()
const field = world(canvas, g, {
  paused: () => inFlight || (!!g.battle && !inField()) || !overlay.hidden,
  battle: battleView,
  moment: moments,
  beacons,
  play: playView,
  moved: persist,
  interact,
  message: (m) => toast(m, undefined, 'answer'),
  changeLocation: (label) => {
    const el = find('#region')
    if (el) el.textContent = label
    announceRegion()
  },
  doing: (d) => {
    doing = d
    proximity(g, d)
  },
  pet: () => {
    // A tap on a companion that is ready to grow starts the moment instead of opening its page.
    const ready = awaitingEvolution(g)
    if (ready && ready.id === g.lead && watchEvolution(ready.id)) return
    if (hasCompanion(g)) details(active(g))
  },
  friend: (id) => {
    if (awaitingEvolution(g)?.id === id && watchEvolution(id)) return
    const m = g.team.find((x) => x.id === id)
    if (m) details(m)
  },
  evolvePhase,
  evolveCard,
  reduced: () => quiet,
  inspect: lens,
  tick: (minutes) => {
    if (!pin) clock(g.living.t + minutes)
    if (greet && !notice.textContent) {
      // A new game says nothing: the meadow, the wind and whatever is hiding in the grass do the inviting.
      greet = false
      greetHold = performance.now() + 7000
      if (hasCompanion(g) && !document.body.classList.contains('celebrating')) toast('Tap a tree or rock to look closer.', 6000, 'place')
    }
  },
  sign: (id) => {
    effects('tap')
    // One that has only to wait for the sky says what it is waiting for.
    const call = callOf(g, id)
    toast(ALPHA && stageOf(g, id) === 'ready' ? call.hint : LORE[id].signHint, 7000, 'answer')
  },
  revealing: (id, line) => {
    if (ALPHA) toast(line ?? LORE[id].emergeLine, 3800, 'answer')
  },
  revealed: (id, line) => reveal(id, line),
  wonder: (id, strength, at) => sawWonder(id, strength, at),
  sounds: (now) => {
    conduct()
    // The companion sitting by something it has noticed leaves the harmony waiting.
    if (now.noticing) music.waiting()
    music.scene(sceneOf(now.sky, settingOf(now.place, now.water)))
  },
  light: (k) => music.light(k),
  frame: (walking, seconds, walk, hopping) => {
    // The music plays the footfalls when it is on. With only the sounds on, the ground still answers the feet.
    if (g.audio && g.music === false) steps(walking, seconds, walk?.ground)
    music.walking(walking, seconds, walk)
    music.hopping(hopping)
  },
  instrument: (id) => found(id),
  wondering: (key, extra?: { companion?: Id; specimen?: string }) => wonderingCard(key, extra),
  aloud,
  place: (id) => {
    const c = g.curiosity
    if (!c.places.includes(id)) c.places.push(id)
    persist()
    quietUntil = performance.now() + 4000
    if (id === 'ridge-summit') toast(PLACES[id].name + '. ' + SUMMIT_LINE, 9000)
    // Where a new game begins is not news. On a phone the pin at the top opens with the same name (hud.ts), so it is
    // not said twice.
    else if (c.places.length > 1 && !matchMedia('(max-width: 610px)').matches) toast(PLACES[id].name, 2500, 'place')
  },
})
const mod = (a: number, n: number) => ((a % n) + n) % n
/** Moves the game clock on to `t` and brings the dial, the world and the save up to date with it. */
function clock(t: number) {
  const before = g.living.t
  advance(g.living, t - before)
  const whole = (m: number, size = 1) => Math.floor(m / size)
  if (whole(g.living.t) !== whole(before)) dial(g)
  if (whole(g.living.t, DAY) !== whole(before, DAY)) field.refresh()
  if (whole(g.living.t, 60) !== whole(before, 60)) persist()
}
function render() {
  stage.replaceChildren()
  const classic = !!g.battle && !inField()
  if (inField() || moments.active) says.clear()
  toolbar.hidden = !!g.battle || moments.active
  canvas.inert = classic
  stage.hidden = !classic
  if (classic) renderBattle(g, stage, battleAction)
  else {
    if (!g.battle) hud(g, toolbar, doing)
    field.draw()
  }
}
/** The HUD button the keyboard opened a panel from. Its focus goes back there when the panel closes. */
let opener: HTMLElement | undefined
function resume() {
  leave(overlay, { quiet, toward: overlay.querySelector('.creator [data-cc-done]') && choosing ? field.toScreen({ x: g.position.x, y: g.position.y - 14 }) : undefined })
  overlay.replaceChildren()
  overlay.hidden = true
  stage.inert = toolbar.inert = false
  battleView.setInert(false)
  canvas.inert = !!g.battle && !inField()
  persist()
  field.lookAgain()
  render()
  if (!g.battle) (opener?.isConnected ? opener : canvas).focus({ preventScroll: true })
  opener = undefined
  if (!g.battle && !inFlight && evolveReady(g).length) persist()
  settleMorning()
}
/** The morning that waited for a panel to close comes, now that nothing is open. */
function settleMorning() {
  if (dozed === undefined || busy()) return
  // Unless they have just slept or waited for hours themselves.
  const still = g.living.t - dozed < 60
  dozed = undefined
  if (still) wakeUp()
  else persist()
}
/** The pattern a player worked out in a companion's part of the world, with one plain sentence of what it says. */
function understood(id: Id): { title: string; says: string } | null {
  const p = g.living.patterns.find((p) => LORE[id].evolvePatterns.includes(p))
  if (p) return { title: patterns[p].title, says: patterns[p].conclusion.why }
  // Evolved by understanding: the pattern the child linked between two places.
  const linked = g.linked?.[g.linked.length - 1]
  return linked && Object.hasOwn(PATTERNS, linked)
    ? { title: PATTERNS[linked as keyof typeof PATTERNS].name, says: PATTERNS[linked as keyof typeof PATTERNS].line }
    : null
}
// ---------- the evolution moment ----------
// A companion that is ready (evolved by the rules, not yet watched) glows in the world with a "!". The player
// taps it, or the chip, and the world plays the ceremony (world.ts, ceremony.ts); its card comes last.
let evolveChipEl: HTMLButtonElement | undefined
/** How long a glowing kin waits to be tapped before the chip says so, and when it began to glow. */
const CHIP_PATIENCE_MS = 20000
let glowing: number | undefined
let evolveBanner: HTMLElement | undefined, evolveHint: HTMLElement | undefined
/** Starts the moment for a ready companion (or a replay). False when the world is busy with something else. */
function watchEvolution(id: Id, replay = false) {
  if (ceremonyOn || g.battle || !overlay.hidden || inFlight) return false
  if (!field.startCeremony(id, replay)) return false
  effects('learn')
  return true
}
/** The big chip that says a companion is ready, until it is watched. It never covers a card or a battle. */
function evolveChip() {
  const ready = awaitingEvolution(g)
  // The kin glows and the goal pill asks about it. Only a child who has not tapped it for a while gets the big chip.
  if (!ready) glowing = undefined
  else glowing ??= performance.now()
  const patient = ALPHA && performance.now() - (glowing ?? 0) < CHIP_PATIENCE_MS
  const show = !!ready && !patient && !busy() && !battleView.scene.active && !greet && performance.now() >= greetHold
  if (!show) {
    if (evolveChipEl) evolveChipEl.hidden = true
    return
  }
  const text = `Something is happening to ${species[ready.id].name}! Tap to watch.`
  if (!evolveChipEl) {
    const el = (evolveChipEl = document.createElement('button'))
    el.className = 'evolve-chip'
    el.type = 'button'
    el.onclick = () => {
      const now = awaitingEvolution(g)
      if (now) watchEvolution(now.id)
    }
    notice.after(el)
    effects('learn')
  }
  if (evolveChipEl.textContent !== text) evolveChipEl.textContent = text
  evolveChipEl.hidden = false
}
/** The world entered a phase of the ceremony: the chip steps aside, the banner and the hint come and go. */
function evolvePhase(id: Id, phase: string, _replay: boolean) {
  if (phase === 'focus') {
    ceremonyOn = true
    music.duck(0.2)
    if (evolveChipEl) evolveChipEl.hidden = true
    document.body.classList.add('evolving')
  } else if (phase === 'gather') {
    evolveHint?.remove()
    const el = (evolveHint = document.createElement('div'))
    el.className = 'evolve-hint'
    el.textContent = 'Tap to hurry'
    find('main').append(el)
  } else if (phase === 'burst' || phase === 'reveal') {
    evolveHint?.remove()
    evolveHint = undefined
    if (phase === 'reveal') showBanner(id)
  } else if (phase === 'card') {
    const old = evolveBanner
    evolveBanner = undefined
    if (old) {
      old.classList.add('out')
      window.setTimeout(() => old.remove(), 600)
    }
  }
}
/** "<Old> became <New>!" with its letters popping in one by one. */
function showBanner(id: Id) {
  evolveBanner?.remove()
  const el = (evolveBanner = document.createElement('div'))
  el.className = 'evolve-banner'
  el.setAttribute('role', 'status')
  const text = `${species[id].name} became ${species[id].evolution}!`
  el.setAttribute('aria-label', text)
  el.innerHTML = text
    .split(' ')
    .map(
      (word, w, all) =>
        `<span class="evo-word${w >= all.length - 2 ? ' new' : ''}" aria-hidden="true">${[...word]
          .map((ch, i) => `<i style="animation-delay:${(text.indexOf(word) + i) * 0.045}s">${ch}</i>`)
          .join('')}</span>`,
    )
    .join(' ')
  find('main').append(el)
}
/** The ceremony reached its card: the two forms, what the player worked out, and what the change gives. */
function evolveCard(id: Id, replay: boolean) {
  const m = g.team.find((x) => x.id === id)
  if (!m) return
  // Watched: from now on every screen draws the new form and name.
  if (!replay && markEvolutionSeen(g, id)) persist()
  const s = species[id],
    found = understood(id),
    // Only what this child really did: the things they told it, and the long story when every pattern in it was found.
    grew = grewBy(g, id),
    safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
    // The alpha shows the kin changing, not numbers: no health or power counts on the card.
    gains = ALPHA
      ? []
      : [
          { name: 'Max HP', to: 10, now: maxHp(m) },
          { name: 'Power', to: 2, now: 0 },
        ]
  const frame = panel(
    `${s.name} became ${s.evolution}!`,
    'star',
    `<div class="evo-forms">
      <figure>${formPicture(id, false)}<figcaption>${s.name}</figcaption></figure>
      <span class="evo-arrow" aria-hidden="true">${forward}</span>
      <figure class="evo-new">${formPicture(id, true)}<figcaption>${s.evolution}</figcaption></figure>
    </div>
    ${grew.story ? `<p class="evo-line">${grew.story}</p>` : ''}
    ${grew.told.length ? `<div class="evo-told"><small>You told ${s.name}</small>${grew.told.map((l) => `<q>${safe(l)}</q>`).join('')}</div>` : ''}
    ${
      found || !ALPHA
        ? `<div class="evo-learned"><small>${grew.told.length ? 'And you worked out' : 'You worked out'}</small>
      <strong>${found ? found.title : 'a pattern in its part of the valley'}</strong>
      ${found ? `<p>${found.says}</p>` : `<p>${canEvolve(g, id).why}</p>`}</div>`
        : ''
    }
    ${grew.story ? '' : `<p class="evo-close">${grew.close}</p>`}
    ${
      ALPHA
        ? ''
        : `<ul class="evo-gains" aria-label="What changed">
      ${gains.map((x, i) => `<li data-to="${x.to}" data-step="${i}"><span>${x.name}</span><b>+${quiet ? x.to : 0}</b></li>`).join('')}
      <li class="evo-look"><span>New look</span><b>Yes!</b></li>
    </ul>`
    }
    ${action('close', 'Keep exploring')}`,
    'result evolve-card',
  )
  closeAction = () => {
    ceremonyOn = false
    music.duck(1)
    music.event('say')
    document.body.classList.remove('evolving')
    resume()
    field.endCeremony()
  }
  if (!quiet) {
    // The numbers count up, with a tick for each, once the card has settled.
    let tick = 0
    const rows = [...frame.querySelectorAll<HTMLElement>('.evo-gains li[data-to]')]
    const next = (row: number, n: number) => {
      if (!frame.isConnected || row >= rows.length) return
      const to = Number(rows[row].dataset.to)
      if (n > to) return void window.setTimeout(() => next(row + 1, 1), 260)
      rows[row].querySelector('b')!.textContent = '+' + n
      if (g.audio) evolveTick(tick++)
      window.setTimeout(() => next(row, n + 1), to > 4 ? 70 : 220)
    }
    window.setTimeout(() => next(0, 1), 700)
  }
}
/** A companion has shown itself in the world: it emerges, joins the team and says hello. */
function reveal(id: Id, line?: string) {
  if (g.team.some((m) => m.id === id)) return
  const t = Math.floor(g.living.t)
  emerge(g, id, t)
  const first = !hasCompanion(g)
  const m = join(g, id, t)
  if (first) forgetLater = true
  persist()
  if (ALPHA) {
    const welcomed = welcome(id, first)
    // A first friend found by naming plants, and not in play, has shown nobody what a friend is. Its card says so.
    if (first) void welcomed.then(() => showCard('reveal:' + id, card))
    return
  }
  if (g.audio) playMotif(LORE[id].sound)
  showCard('reveal:' + id, card)
  function card() {
    const lore = LORE[id]
    panel(
      species[id].name + ' came out!',
      'leaf',
      `<div class="reveal">${portrait(m, 'celebrate')}</div>
    <p>${line ?? lore.emergeLine}</p>
    <blockquote>“${lore.firstWords}”</blockquote>
    <p class="card-why"><b>${species[id].name} helps with</b> ${lore.helps}</p>
    ${first ? '<p>It will travel with you now. It loves a stroke: tap it and see.</p>' : ''}
    ${action('partner:' + id, 'Meet ' + species[id].name)}${action('close', 'Keep exploring', 'secondary')}`,
      'result',
    )
  }
}
/** The join, loud and short: motes, a rising chime, a heart and its name in big letters, and the hero glad of it too. */
function celebrate(id: Id, at: Point) {
  const side = at.x < g.position.x ? -1 : 1
  field.look(at)
  // From this frame on, so that the pill does not show for one of them.
  hushTrail(performance.now())
  // The hero hops with it, twice. With less movement on, turning to it is enough.
  if (!quiet) for (const ms of [430, 940]) window.setTimeout(() => field.hop(), ms)
  return joinCelebration({
    name: species[id].name,
    at: field.toScreen({ x: at.x, y: at.y - 10 }),
    side,
    reduced: quiet,
    chime: (i) => {
      if (g.audio) playSound('catch', i)
    },
  })
}
/**
 * A kin has come out where the child found it. It is welcomed there, with no card over it: its name, then its first
 * words, floating by it. Then it falls in with the others.
 */
function welcome(id: Id, card = false) {
  if (g.audio && !music.playing()) playMotif(LORE[id].sound)
  const done = celebrate(id, field.newcomerAt(id))
  // The companion keeps what it has to show for later (src/play/calm.ts).
  playView.outside()
  conduct()
  render()
  quietUntil = Math.max(quietUntil, performance.now() + 14000)
  return done.then(() => {
    if (card || busy()) return
    const p = field.newcomerAt(id)
    return floatQuestion('\u201c' + LORE[id].firstWords + '\u201d', field.toScreen({ x: p.x, y: p.y - 10 }), { ms: 4600, reduced: quiet })
  })
}
/**
 * A wild kin has come over through play (seeds sent its way, patience). It joins where it stands, in the world:
 * no card, no cut. Its own tune plays and it falls in beside the hero.
 */
function befriend(id: Id, at: Point) {
  if (g.team.some((m) => m.id === id)) return
  const t = Math.floor(g.living.t)
  emerge(g, id, t)
  join(g, id, t)
  field.placePartner(at)
  // A friend is made: the companion keeps what it has to show for later (src/play/calm.ts).
  playView.outside()
  persist()
  if (g.audio && !music.playing()) playMotif(LORE[id].sound)
  // The loudest moment of the first minutes: motes, a rising chime, a heart and its name in big letters. The
  // sketch of the friendship lifts off in the middle of it (see sketched()). It starts before the screen is
  // drawn for a friend, because the screen waits for it to be over.
  void celebrate(id, at)
  // Three bounces on the chime, then once round its new friend.
  if (!quiet && id === g.lead) playView.cheer('join', at)
  forgetLater = true
  conduct()
  render()
  // The moment is theirs for a while: the airship's call and the valley's other news can wait.
  quietUntil = performance.now() + 75000
}
/**
 * A first time. Its sketch lifts off the spot where it happened and drifts into the field book, which is where
 * the child will find it later. Nothing opens and nothing needs answering.
 */
function sketched(id: FirstId, at: Point, very = Object.keys(g.play.firsts).length <= 1) {
  // The very first sketch of a game brings its question with it, big, before the paper goes to the book.
  const fly = () => {
    // The first sketch brings the field book with it: the button arrives when the page does.
    const fresh = !document.querySelector('#hud .book-link')
    if (fresh && !busy()) render()
    const book = document.querySelector<HTMLElement>('#hud .book-link')
    if (fresh) book?.classList.add('arriving')
    if (g.audio) playSound('sketch')
    music.event('first')
    return flyToBook({
      src: sketchArt(FIRSTS[id].icon).toDataURL(),
      from: field.toScreen({ x: at.x, y: at.y - 18 }),
      book,
      reduced: quiet,
      land: () => {
        toolbar.dataset.sketched = 'true'
        const now = document.querySelector<HTMLElement>('#hud .book-link')
        now?.classList.remove('arriving')
        now?.classList.add('has-news', 'just-sketched')
        setTimeout(() => now?.classList.remove('just-sketched'), 1200)
      },
    })
  }
  // The friendship's sketch belongs to the join celebration, which lets it go at its own beat.
  if (id === 'first-friend' && holdSketch(fly)) return
  const from = field.toScreen({ x: at.x, y: at.y - 18 })
  burst(from.x, from.y, { reduced: quiet, count: very ? 22 : 10 })
  if (very) void floatQuestion(FIRSTS[id].wonder, from, { reduced: quiet }).then(fly)
  else void fly()
}
/**
 * A wonder is in sight. Every sighting is remembered (the first one is kept for good). The first time, a
 * small chip appears in the world with a soft chime; the card opens only when the child taps it.
 */
function sawWonder(id: WonderId, _strength: number, at?: Point) {
  const c = g.curiosity
  const t = Math.floor(g.living.t)
  const seen = c.wonders[id]
  c.wonders[id] = recordSighting(seen, t)
  persist()
  // Before the first friend the valley stays quiet: the sighting is noted and nothing is said. It is not used up. Once
  // a friend has come and settled in, whatever is in sight is told as new (`forgetWonders`).
  if (!g.team.length || sharedBefore(seen, joinedAt(g))) return
  if (!wonderChips.includes(id)) wonderChips.push(id)
  if (!at) return
  playView.outside()
  // The sighting itself is the reward: a burst and a chime where it is, the companion turns to look (the world
  // does that), and a postcard of it lifts into the field book like a sketch. The card is only if they tap the chip.
  const spot = field.toScreen({ x: at.x, y: at.y - (WONDERS[id].where === 'sky' ? 96 : 30) })
  burst(spot.x, spot.y, { reduced: quiet, count: 20, colours: ['#fffbe0', '#ffe98a', '#bfe0f2', '#ffc2d6'] })
  if (g.audio) playSound('catch', 3)
  music.event('first')
  void toBook(sightingPicture('wonder:' + id, WONDER_TAGS[id].field), spot)
}
function wonderCard(id: WonderId) {
  const w = WONDERS[id]
  panel(
    w.name,
    'star',
    `<p>${w.explain}</p><p class="card-why">${ALPHA ? 'It is in your field book now, with when to look for it again.' : 'Saved in your field book, with when to look for it again.'}</p>
    ${action('close', 'Keep watching')}${action(ALPHA ? 'postcard:' + id : 'fieldbook:wonders', 'Open the field book', 'secondary')}`,
    'result',
  )
}
/** Puts the next waiting wonder chip in the world, if it is the right moment. It never stops the walk. */
function wonderChip() {
  const now = performance.now()
  const may = chipMayShow(now, { greeting: greet || now < greetHold, quietUntil, busy: busy() })
  // One chip at a time: while a postcard chip is up, the stylesheet keeps the airship's invitation out of sight.
  if (chipEl) {
    const aside = busy() || (!!evolveChipEl && !evolveChipEl.hidden)
    chipEl.hidden = aside
    // Only time on the screen counts: behind a card, or while a kin asks to be watched, it waits.
    if (!aside && (chipLeft -= PUMP_MS) <= 0) {
      chipEl.remove()
      chipEl = undefined
    }
    return
  }
  if (!may || !wonderChips.length) return
  // Before the first friend the screen belongs to the valley (docs/play.md). The sighting is already in the
  // field book, and the chip waits its turn: it would sit just where the child is playing.
  if (!g.team.length) return
  const id = wonderChips.shift()!
  // Something to wonder at: with the music playing it asks (a line that rises and does not come home).
  if (music.playing()) music.event('question')
  else effects('learn')
  const el = (chipEl = document.createElement('button'))
  el.className = 'wonder-chip'
  el.type = 'button'
  el.classList.add('postcard-chip')
  el.textContent = chipText(WONDERS[id].name)
  el.onclick = () => {
    el.remove()
    if (chipEl === el) chipEl = undefined
    effects('tap')
    music.event('answer')
    showCard('wonder:' + id, () => wonderCard(id))
  }
  // Unread, it stays in the field book. The chip itself does not nag.
  chipLeft = CHIP_MS
  notice.after(el)
}
/**
 * The airship is ready as soon as a companion can travel with you. Until the first flight a big chip waits
 * in the valley: it does not time out, and it hides while a card or battle is up.
 */
let shipChip: HTMLButtonElement | undefined
/** The airship chip shows once a visit, for this long, then steps away (the Skybound button stays). */
const SHIP_CHIP_MS = 30000
let shipChipSince = 0
function airshipChip() {
  const waiting = hasCompanion(g) && airshipOpen(g) && g.sky?.seen?.boarded !== true && !g.sky?.aboard
  if (shipChip && shipChipSince && performance.now() - shipChipSince > SHIP_CHIP_MS) {
    shipChip.remove()
    shipChip = undefined
    shipChipSince = -1
    return
  }
  if (!waiting || inFlight || shipChipSince < 0) {
    shipChip?.remove()
    shipChip = undefined
    return
  }
  // It steps aside for the evolve chip, a ceremony, a battle or any card.
  const aside = () => busy() || ceremonyOn || !!g.battle || (!!evolveChipEl && !evolveChipEl.hidden)
  if (shipChip) {
    shipChip.hidden = aside()
    return
  }
  if (aside() || greet || performance.now() < greetHold || performance.now() < quietUntil) return
  horn()
  const el = (shipChip = document.createElement('button'))
  el.className = 'wonder-chip airship-chip'
  el.type = 'button'
  el.setAttribute('role', 'status')
  el.textContent = 'The airship is ready! Tap to go aboard.'
  shipChipSince = performance.now()
  el.onclick = () => {
    el.remove()
    shipChip = undefined
    board()
  }
  // It has the top of the screen to itself, away from the line and the chips below.
  find('main').append(el)
}
const PUMP_MS = 400
/** What waits for a free screen: queued cards first, then the next wonder chip. */
function pump() {
  patternsTick(g, {
    // The kin's question comes first, whichever way it asks.
    busy: busy(),
    asking: telling.asking || !!aloud(),
    here: region(g.position),
    persist,
    openBook: fieldbook,
    noted: () => playView.outside(),
  })
  // A companion can become ready between cards (a pattern worked out in the world), so the rule is checked here.
  if (!g.battle && !ceremonyOn && evolveReady(g).length) persist()
  evolveChip()
  if (forgetLater && !busy() && performance.now() >= quietUntil) {
    forgetLater = false
    field.forgetWonders()
  }
  if (cards.size && !busy()) cards.take()!()
  else wonderChip()
  airshipChip()
}
window.setInterval(pump, PUMP_MS)
/** The companion asks a question aloud: a speech card with its portrait, in the style of its lens remarks. */
function wonderingCard(key: string, extra?: { companion?: Id; specimen?: string }) {
  // The companion asks: the music asks with it.
  music.event('question')
  const c = g.curiosity
  const q = QUESTIONS[key as keyof typeof QUESTIONS]
  const mate = (extra?.companion && g.team.find((m) => m.id === extra.companion)) || (hasCompanion(g) ? active(g) : null)
  // Asked again, it goes back to the end of the list: the book shows the newest question first.
  c.wonderings = [...c.wonderings.filter((k) => k !== key), key as never]
  if (mate && extra?.specimen) (c.asked ??= {})[key as AskKey] = { who: mate.id, at: extra.specimen, t: Math.floor(g.living.t) }
  persist()
  if (!q) return
  if (!mate) {
    toast(q.ask + ' (Saved in your field book.)', 8000, 'answer')
    return
  }
  effects('tap')
  if (ALPHA) return askInWorld(key as AskKey, mate)
  showCard('wondering:' + key, () =>
    panel(
      shownName(mate) + ' wonders',
      'leaf',
      `<div class="lens-says wonder-says">${portrait(mate)}<p><b>${shownName(mate)}</b> ${q.ask}</p></div>
      <p class="card-why">Saved in your field book, on the Wonderings page.</p>
      ${action('close', 'Keep looking')}${action('fieldbook:wonderings', 'Open the field book', 'secondary')}`,
      'result',
    ),
  )
}
/** The question floats over the kin, in the valley, and can be followed there and then. */
function askInWorld(key: AskKey, mate: Mon) {
  const plan = placeToTry(g, key)
  const start = { ...g.position }
  // A question out loud is one thing to look at: the next one waits (src/play/calm.ts).
  playView.outside()
  askAloud(find('main'), {
    name: shownName(mate),
    text: QUESTIONS[key]!.ask,
    note: 'why' in plan ? plan.why : undefined,
    go:
      'at' in plan
        ? { label: "Let's look", run: () => field.walkToLook(plan.at) }
        : 'tool' in plan
          ? { label: "Let's find it", run: () => field.walkTo(plan.spot) }
          : undefined,
    head: () => {
      const p = field.partnerAt()
      return field.toScreen({ x: p.x, y: p.y - 30 })
    },
    hero: () => field.toScreen({ x: g.position.x, y: g.position.y - 12 }),
    free: () => !busy() && !pairOpen() && !document.body.classList.contains('celebrating'),
    near: () => distance(g.position, start) < 170,
    still: () => distance(g.position, start) < 8,
    later: (from) => void toBook(sketchArt('question').toDataURL(), from),
    turned: () => says.release(),
  })
}
/** A paper drifts into the field book's button, which then has something new to show. */
function toBook(src: string, from: Point) {
  return flyToBook({
    src,
    from,
    book: document.querySelector<HTMLElement>('#hud .book-link'),
    reduced: quiet,
    land: () => {
      const now = document.querySelector<HTMLElement>('#hud .book-link')
      now?.classList.add('has-news', 'just-sketched')
      setTimeout(() => now?.classList.remove('just-sketched'), 1200)
    },
  })
}
/**
 * An instrument found lying in the world: one calibration question first, then into the kit, then what it measures.
 * Before the first kin there is no question: the opening belongs to the meadow (docs/play.md), so it is simply picked up,
 * and `askFirst` asks when it is used.
 */
function found(id: InstrumentId) {
  const r = findInstrument(g, id)
  if (r.kind !== 'ask') {
    toast(r.message, r.kind === 'refused' ? 6000 : undefined, 'answer')
    return
  }
  if (!g.team.length) {
    pickUp(g, id)
    persist()
    if (g.audio) playSound('tok')
    const ins = instruments[id]
    toast(`${ins.name}. It is for ${ins.measures.charAt(0).toLowerCase() + ins.measures.slice(1)}.`, 5000, 'answer')
    return
  }
  effects('learn')
  calibrate(id)
}
/** Tools whose question the child has closed: not asked again this visit. */
const putOff = new Set<InstrumentId>()
/**
 * A tool picked up before the first kin asks its question the first time the child goes to use it with a kin along.
 * `then` goes on with what they were about to do. Returns whether it is asking now.
 */
function askFirst(tool: InstrumentId | null, then: (answered: boolean) => void) {
  if (!tool || putOff.has(tool) || !owesQuestion(g, tool)) return false
  effects('tap')
  putOff.add(tool)
  calibrate(tool, then)
  return true
}
/** `then`: the tool is in the kit already and about to be used, which goes on when the question is done or closed. */
function calibrate(id: InstrumentId, then?: (answered: boolean) => void) {
  const ins = instruments[id]
  const frame = panel(
    then ? ins.name : 'You found the ' + ins.name.toLowerCase() + '!',
    'star',
    `<p>Before you use it, one question to check how it works. A miss costs nothing.</p>
    <p class="task-question">${ins.calibration.question}</p>
    <div class="task-choices">${ins.calibration.choices.map((choice, i) => `<button data-choice="${i}"><span aria-hidden="true">${'ABC'[i]}</span>${choice}</button>`).join('')}</div>
    <p class="task-hint" role="status"></p>`,
    'work-panel',
  )
  if (then) closeAction = () => then(false)
  for (const button of frame.querySelectorAll<HTMLButtonElement>('[data-choice]')) {
    button.onclick = () => {
      if (Number(button.dataset.choice) !== ins.calibration.answer) {
        effects('miss')
        button.disabled = true
        frame.querySelector<HTMLElement>('.task-hint')!.textContent = replyTo(id, Number(button.dataset.choice))
        frame.querySelector<HTMLButtonElement>('[data-choice]:enabled')?.focus({ preventScroll: true })
        return
      }
      effects('learn')
      finishCalibration(g, id)
      persist()
      const uses = Object.values(investigations)
        .filter((inv) => inv.instrument === id)
        .map((inv) => inv.title.replace(/\.$/, ''))
      panel(
        ins.name,
        'star',
        `<p>${ins.calibration.why}</p>
        <p><b>It measures:</b> ${ins.measures}.</p>
        ${uses.length ? `<p class="card-why">Use it for: ${uses.join(', ').toLowerCase()}.</p>` : ''}
        ${then ? action('close', 'Use it now') : ALPHA ? `${action('try:' + id, 'Try it now')}${action('close', 'Keep exploring', 'secondary')}` : `${action('close', 'Keep exploring')}${action('fieldbook:kit', 'See your kit', 'secondary')}`}`,
        'result',
      )
      if (then) closeAction = () => then(true)
    }
  }
}
function modal(className: string, onClose = resume) {
  field.stop()
  says.clear()
  gone()
  if (overlay.hidden) {
    // A mouse or a finger goes on to walk, so only the keyboard's place is kept.
    const from = document.activeElement
    opener = from instanceof HTMLElement && from.matches('#hud [data-do]:focus-visible') ? from : undefined
  }
  closeAction = onClose
  overlay.hidden = false
  stage.inert = toolbar.inert = canvas.inert = true
  battleView.setInert(true)
  const panel = document.createElement('section')
  panel.className = className
  panel.tabIndex = -1
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  overlay.replaceChildren(panel)
  panel.focus({ preventScroll: true })
  return panel
}
function panel(title: string, symbol: Icon, content: string, extra = '', prev?: string) {
  const p = modal('paper ' + extra)
  p.setAttribute('aria-label', title)
  p.innerHTML = `<header class="panel-title">${prev ? `<button data-do="${prev}" aria-label="Back">${back}</button>` : icon(symbol)}
  <h1>${title}</h1><button data-do="close" aria-label="Close">${closeIcon}</button></header>
  <div class="panel-body">${content}</div>`
  return p
}
/**
 * A panel that is already open says something new: only what differs changes, so the keyboard, the scroll and the
 * finger stay where they are. False when that panel is not the one open.
 */
function again(kind: string, content: string) {
  const body = overlay.querySelector(`.paper.${kind} .panel-body`)
  if (body) morph(body, content)
  return !!body
}
function action(key: string, name: string, extra = '', disabled = false) {
  return `<button class="action ${extra}" data-do="${key}" ${disabled ? 'disabled' : ''}>${name}</button>`
}
function board() {
  if (inFlight || g.battle || ceremonyOn) return
  if (!hasCompanion(g)) {
    if (g.sky) g.sky.aboard = false
    toast('The airship waits for you to travel with a companion. Look closely around the valley first.', 5000, 'answer')
    return
  }
  if (!airshipOpen(g)) {
    // The alpha keeps the first steps in the valley: every way aboard waits for the first linked pattern page.
    if (g.sky) g.sky.aboard = false
    toast('The airship is not ready yet. There is more to find in the valley first.', 5000, 'answer')
    return
  }
  field.stop()
  playView.hush()
  inFlight = true
  overlay.hidden = true
  overlay.replaceChildren()
  toolbar.inert = canvas.inert = true
  toolbar.hidden = true
  says.clear()
  expedition(g, {
    persist,
    storageOff: () => notified,
    reduced: () => quiet,
    music,
    scene: (wind) => sceneOf(skyAt(Math.floor(g.living.t), g.living.seed), 'sky', wind),
    leave: () => {
      inFlight = false
      music.rise(0, true)
      conduct()
      resume()
    },
  })
}
const chimes = { tap: 'tap', right: 'learn', wrong: 'miss', win: 'catch' } as const
const bookHooks: BookHooks = {
  close: () => closePanel(),
  persist,
  chime: (sound) => effects(chimes[sound]),
  reduced: () => quiet,
  walkTo: (s) => {
    resume()
    field.walkToLook(s)
  },
  // Waiting heals nobody. It only moves the clock, and the world follows.
  rest: (until) => clock(until),
  goTo: (p) => {
    resume()
    field.walkTo(p)
  },
  calibrate: (id) => calibrate(id),
  watchEvolution: (id) => {
    closeAction()
    window.setTimeout(() => watchEvolution(id, true), 250)
  },
}
function lens(s: Specimen) {
  field.stop()
  const p = modal('paper lens')
  p.addEventListener(
    'click',
    (e) => {
      const id = (e.target as Element).closest<HTMLElement>('[data-act="run"]')?.dataset.id as InvestigationId | undefined
      const asking =
        id &&
        askFirst(investigations[id].instrument, (answered) => {
          lens(s)
          const row = overlay.querySelector<HTMLElement>(`[data-act="run"][data-id="${id}"]`)
          if (answered) row?.click()
          else row?.focus({ preventScroll: true })
        })
      if (asking) e.stopPropagation()
    },
    true,
  )
  openLens(p, g, s, { ...bookHooks, openBook: fieldbook })
}
/** A tool just learned is used at once: the hero goes to the nearest thing it can measure now. */
function tryTool(id: InstrumentId) {
  if (id === 'almanac') return skyview()
  resume()
  for (const inv of Object.values(investigations)) {
    const at = inv.instrument === id ? placeForTool(g.living, inv.id, g.position) : null
    if (at) return field.walkToLook(at)
  }
  toast('There is nothing to use it on just now. Keep it with you.', 4000)
}
function fieldbook(tab?: string, at?: string) {
  hushAsk()
  // The alpha book has no Kit page, so a tool that is waiting asks its question here.
  const waiting = ALPHA && tab === 'kit' ? (pending(g).find((id) => id === at) ?? pending(g)[0]) : undefined
  if (waiting) return calibrate(waiting)
  // With no page asked for, the book opens at a question that can be answered now. A new sketch comes before that, and
  // a book that holds nothing but sketches so far opens at the sketches.
  if (!tab && ALPHA && !toolbar.dataset.sketched && firstReady(g)) tab = 'patterns'
  if (!tab && (toolbar.dataset.sketched || (!g.living.seen.length && Object.keys(g.play.firsts).length))) tab = 'sketches'
  delete toolbar.dataset.sketched
  openFieldbook(modal('paper fieldbook'), g, bookHooks, tab as Parameters<typeof openFieldbook>[3], at)
}
function skyview() {
  // With the almanac along, the sky view reads from it.
  if (askFirst('almanac', () => skyview())) return
  openSky(modal('paper skyview'), g, bookHooks)
}
/** Opens the lens on the nearest specimen of a kind, for the landmarks whose E key does something else. */
function examine(taxon: TaxonId) {
  const all = specimensOf('valley').filter((s) => s.taxon === taxon)
  if (!all.length) return
  lens(all.reduce((a, b) => (distance(a, g.position) <= distance(b, g.position) ? a : b)))
}
function skills(node?: string) {
  const frame = panel('Skill tree', 'star', '', 'growth')
  renderGrowth(frame.querySelector('.panel-body')!, g)
  if (node) frame.querySelector<HTMLButtonElement>('[data-node="' + node + '"]')?.click()
}
function connections() {
  const frame = panel('Living collection', 'guide', '', 'connections', 'guide')
  renderCollection(frame.querySelector('.panel-body')!, g)
}
function interact(t: Target) {
  field.halt()
  persist()
  if (t.id === 'airship') {
    // Asleep, it answers as a sleeper does, in the valley and with no card. Only a second try gets words.
    if (!airshipOpen(g)) {
      if (field.nudgeShip() > 1) toast('It is fast asleep. What would wake an airship?', undefined, 'answer')
      return
    }
    // One question, so a stray tap never carries the child out of the valley.
    panel(
      'Fly to Skybound?',
      'star',
      `<p>The airship will take you up to Skybound. Your valley will wait for you.</p>
      ${action('sky', 'Fly')}${action('close', 'Stay here', 'secondary')}`,
    )
    return
  }
  if (t.id === 'beans') {
    // With nobody to read them with yet, the beds are only something to look at: a line in passing, not a card
    // that says to come back later (docs/play.md).
    if (!g.team.some((m) => m.id === 'pip')) toast('Two little beds of bean seedlings, side by side. They look like a fair race.', 4200, 'answer')
    else openBeanBeds(modal('paper valley-lab'), g)
    return
  }
  if (t.id === 'site') {
    effects('tap')
    // The projects behind these flags belong to the older game. In the alpha a flag shows the wind, and says so.
    if (ALPHA) return toast(flagSays(skyAt(Math.floor(g.living.t), g.living.seed).weather), 5000, 'answer')
    if (projectState(g, t.project) === 'ready') runProject(t)
    else project(t)
  } else if (t.id === 'home') {
    effects('tap')
    // On the first morning nobody is tired. The bed is offered once there is a friend, or once it gets dark.
    if (ALPHA && !g.team.length && skyAt(Math.floor(g.living.t), g.living.seed).daylight)
      return toast('This is your cottage. The kettle is warm.', 4200, 'answer')
    panel(
      'Meadow Cottage',
      'home',
      ALPHA
        ? `<p>The kettle is warm and the bed is soft. Sleep here and wake at six in the morning.</p>
      ${action('rest', 'Sleep until morning')}${action('examine:cottage', 'Look at the cottage', 'secondary')}`
        : `<p>The kettle is warm. Stay for a rest to heal your whole team and refill your berries. You will sleep until 06:00.</p>
      <div class="supplies">${icon('berry')} ${g.bag.berries} / ${berryCapacity(g)} berries</div>
      ${action('rest', 'Rest and restock')}${action('jobs', 'Cottage job board', 'secondary')}
      ${action('examine:cottage', 'Examine the cottage', 'secondary')}`,
    )
  } else if (t.id === 'sign') {
    effects('tap')
    panel(
      'Trail sign',
      'map',
      `<div class="sign-list"><p>↑ Starfall Ridge <small>standing stones</small></p><p>→ Willow Banks <small>the river</small></p>
      <p>↓ Amber Orchard <small>fruit trees</small></p><p>← Crystal Grove <small>shining rocks</small></p></div>
      <p>The valley's creatures hide from people who do not look closely. Learn about their part of the valley and they come out.</p>
      <p>Every tree, flower, rock and stretch of river in the valley can be examined. Walk up to one and take a closer look.</p>
      ${action('map', 'Open the map')}${action('examine:signpost', 'Examine the signpost', 'secondary')}`,
    )
  } else if (!hasCompanion(g)) {
    toast('It looks at you, then away. Wild ones meet you once a companion travels with you.', 5000, 'answer')
  } else if (!canEncounter(g, t.id)) {
    toast('Something is there, but you cannot quite see it yet. Keep learning about the valley.', 5000, 'answer')
  } else calmWild(t.id as Id, { x: t.x, y: t.y })
}
/**
 * A wild kin meets the player. If the real weather has it in trouble the kin moment starts where they stand; otherwise
 * it just looks at the player, says something in its own voice and goes its own way, with no words from the game
 * (src/play/leave.ts). (The ring battle is kept in the tree for the dev hook only.)
 */
function calmWild(id: Id, at: Point) {
  if (moments.active || g.moment) return
  if (!g.team.some((m) => m.hp > 0)) {
    toast('Your kin need a rest before they can help.', 4000, 'answer')
    return
  }
  const mid = { x: (g.position.x + at.x) / 2, y: (g.position.y + at.y) / 2 }
  let m = startCalm(g, companion(id), mid)
  // The first moment in a save is a guided calm, one step at a time (see field/guide.ts).
  if (m && !isTaught(g, 'first')) m = startGuidedCalm(g, companion(id), mid) ?? m
  if (!m) {
    if (music.playing()) music.event('call', id)
    else if (g.audio) playMotif(LORE[id].sound)
    field.leaveWild(id, at)
    return
  }
  effects('tap')
  moments.begin(m, { wildAt: at })
  resume()
}
const WILD_FOR: Record<Need, Id> = { hot: 'ember', coldwet: 'dew', fog: 'volt', mud: 'dew', fright: 'volt' }
/**
 * Starts a moment now, whatever the weather (playtest presets and the dev hook only). A calm starts beside the player;
 * a valley event starts at its own place, with the player stood on open ground beside it.
 */
function startMomentNow(kind: 'fire' | 'flood' | 'frost' | `calm-${Need}`, wild?: Id, guided = false): string {
  if (moments.active || g.moment) return 'busy'
  let at = { ...g.position }
  let m
  if (kind.startsWith('calm-')) {
    const need = kind.slice(5) as Need
    const mon = companion(wild ?? WILD_FOR[need])
    m = (guided && startGuidedCalm(g, mon, at)) || startCalm(g, mon, at, { need, force: true })
  } else {
    const spot = eventSpot(g, kind as 'fire' | 'flood' | 'frost')
    const stand = field.openSpot(spot)
    if (stand) Object.assign(g.position, stand)
    at = { ...g.position }
    if (g.valley) g.valley.brewing = null
    m = startEvent(g, kind as 'fire' | 'flood' | 'frost', spot, { force: true })
  }
  if (!m || !m.units.some((u) => u.side === 'ally')) return 'none'
  // A calm opens a short walk from the wild kin, so the player sees it from a little way off.
  moments.begin(m, { wildAt: kind.startsWith('calm-') ? { x: at.x + 150, y: at.y - 14 } : undefined })
  resume()
  return ''
}
/** A valley event rises now at its place and waits for the player to walk there (playtest links and the dev hook). */
function riseNow(kind: 'fire' | 'flood' | 'frost'): string {
  if (moments.active || g.moment) return 'busy'
  const t = g.living.t
  const b = rise(g, kind, g.position, t)
  b.until = t + WAIT
  g.valley = { day: Math.floor(t / 1440), brewing: b }
  toast(b.line, 8000)
  persist()
  return b.line
}
function study(m: Mon, index: number, after: () => void) {
  // A lesson can finish an evolution: its card comes first, then wherever the lesson was going.
  const done = () => {
    evolveReady(g)
    after()
  }
  const container = modal('lesson-shell', done)
  container.setAttribute('aria-label', lessons[m.id][index].title)
  renderStudy(
    g,
    m.id,
    index,
    container,
    (correct) => {
      persist()
      effects(correct ? 'learn' : 'miss')
    },
    done,
  )
}
/** The first time a pair of companions makes something together: a big card, then the battle goes on. */
function discoveryCard(combo: Parameters<typeof comboCard>[0], actors: Id[], next: () => void) {
  effects('catch')
  persist()
  panel(
    'You found something new!',
    'star',
    `${comboCard(combo, actors.map((id) => ({ id, name: shownName(g.team.find((m) => m.id === id) ?? { id, level: 1, xp: 0, hp: 1, mastery: 0, battles: 0 }), art: portrait({ id }) })))}
    ${action('close', 'Keep going')}`,
    'result',
  )
  closeAction = () => {
    resume()
    next()
  }
}
/** A battle in the valley is over: the picture has finished, now the card. */
function fieldEnded(result: 'won' | 'rested' | 'fled', message: string, foe: Id | null) {
  persist()
  if (result === 'fled') {
    effects('run')
    toast(message)
    resume()
    return
  }
  const victory = result === 'won'
  if (victory && foe) field.hideWild(foe)
  const player = active(g)
  effects(victory ? 'catch' : 'miss')
  const encounterArt = '<div class="reveal">' + portrait(player, 'celebrate') + '</div>'
  const told = victory ? `<p><b>${shownName(player)} won the battle.</b></p>` : ''
  panel(
    victory ? 'Victory!' : 'Time to rest',
    'star',
    `${encounterArt}${told}<p>${withoutEvolution(message)}</p>${readyLine()}
    ${action('close', 'Keep exploring')}`,
    'result',
  )
}
/** A line for the cards after a lesson or a fight: someone is ready to grow, and the moment waits for the player. */
function readyLine() {
  const ready = awaitingEvolution(g)
  return ready ? `<p class="card-why"><b>${species[ready.id].name} is ready to grow!</b> Tap it in the valley to watch.</p>` : ''
}
function battleAction(command: string, trail?: Trail) {
  const b = g.battle
  if (!b) return
  const player = active(g),
    wins = g.wins
  if (command === 'team') {
    team()
    return
  }
  if (command === 'learn') {
    study(player, player.mastery, resume)
    return
  }
  let message = ''
  if (command.startsWith('fight:')) message = fight(g, Number(command.slice(6)), trail)
  else if (command === 'run') message = flee(g)
  else if (command === 'berry') message = berry(g)
  persist()
  render()
  if (g.battle) {
    effects(command === 'berry' ? 'heal' : 'hit')
  } else if (command === 'run') {
    effects('run')
    toast(message)
  } else {
    const victory = g.wins > wins
    effects(victory ? 'catch' : 'miss')
    const encounterArt = '<div class="reveal">' + portrait(player, 'celebrate') + '</div>'
    const told = victory ? `<p><b>${shownName(player)} won the battle.</b></p>` : ''
    panel(
      victory ? 'Victory!' : 'Time to rest',
      'star',
      `${encounterArt}${told}<p>${withoutEvolution(message)}</p>${readyLine()}
      ${action('close', 'Keep exploring')}`,
      'result',
    )
  }
}

function listMon(m: Mon, cmd: string, info: string, disabled = false) {
  // The alpha shows no level: a heart-word says how the kin is.
  return `<button class="party-row" data-do="${cmd}" ${disabled ? 'disabled' : ''}>${portrait(m)}
    <div><strong>${shownName(m)}${ALPHA ? '' : ` <small>Lv. ${m.level}</small>`}</strong>${ALPHA ? `<small>Feeling ${mood(m).label.toLowerCase()}</small>${hearts(m)}` : health(m)}</div>
    <span>${info}</span>${forward}</button>`
}
/** The alpha's one page about friends: who walks with you, and who is still hiding (src/curiosity/kinpage.ts). */
function kin() {
  panel(
    'Your kin',
    'team',
    kinPage(g, g.living.t, { picture: portrait, forward }) + (hasCompanion(g) ? '' : action('showme', 'Show me where to look')),
    'kin-page',
  )
}
/** Walks to where a kin in hiding may be found, on the nearest open ground. */
function seek(id: Id) {
  const at = hidingSpot(g, id)
  resume()
  field.walkTo(field.openSpot(at) ?? at)
}
function team() {
  if (ALPHA && !g.battle) return kin()
  if (!hasCompanion(g)) {
    panel(
      'Your team',
      'team',
      `<p>No companion has come out yet. The valley's creatures show themselves to people who look closely.</p>
      <p>Look at plants with your lens and name what you find. Your field book shows what is stirring.</p>
      ${action('fieldbook:companions', 'Open the field book')}`,
      'party',
    )
    return
  }
  panel(
    'Your team',
    'team',
    `<p>${g.battle ? 'Choose a healthy partner. Switching costs no turn.' : 'Choose a partner to see their moves, study or change your lead.'}</p>
    <div class="rows">${g.team
      .map((m) =>
        listMon(
          m,
          (g.battle ? 'lead:' : 'partner:') + m.id,
          m.id === g.lead ? 'Lead' : !m.hp ? 'Resting' : species[m.id].element,
          !!g.battle && (!m.hp || m.id === g.lead),
        ),
      )
      .join('')}</div>`,
    'party',
  )
}
function details(m: Mon, from = 'team', stay = false) {
  const s = species[m.id],
    available = moves(m, null, g),
    suggested = nextSite(g, m.id)
  const content = `
    <div class="bio">${portrait(m)}
    ${
      ALPHA
        ? `<div><strong>${s.element}</strong><span class="feeling">${feeling(m)}</span>${hearts(m)}</div>`
        : `<div><strong>${s.element} · Lv. ${m.level}</strong>${health(m)}<span>${m.xp} / ${xpNeeded(m)} XP</span></div>`
    }</div>
    ${ALPHA ? kinAbout(g, m) : ''}
    ${ALPHA && awaitingEvolution(g)?.id === m.id ? action('watch:' + m.id, 'See what happens') : ''}
    ${ALPHA ? '' : `<div class="lineup"><b>${s.domain}</b><span>${m.mastery}/3 mastered</span></div>
    <p>${guidance(m, g)}</p>
    <div class="rows lesson-list">
      ${lessons[m.id]
        .map(
          (
            l,
            i,
          ) => `<button class="lesson-row" data-do="study:${m.id}:${i}:${from}" ${i > m.mastery ? 'disabled' : ''}>
        <span>${i < m.mastery ? check : i + 1}</span><div><b>${l.title}</b><small>${s.moves[i + 1]} · ${i < m.mastery ? 'Review' : i === m.mastery ? 'Learn' : 'Locked'}</small></div>
        ${i <= m.mastery ? forward : ''}</button>`,
        )
        .join('')}
    </div>`}
    ${suggested && !ALPHA ? projectLink(g, suggested) : ''}
    ${
      ALPHA
        ? ''
        : `<details class="moves"><summary>Battle moves · ${available.length}/4</summary>
    ${available.map((a) => `<p><b>${a.name}</b> · ${a.damage} damage · ${a.hint}</p>`).join('')}</details>`
    }
    ${m.id !== g.lead ? action('lead:' + m.id, 'Travel with ' + shownName(m), '', !m.hp) : ''}
    ${m.hp < maxHp(m) && g.bag.berries ? action('berry:' + m.id, 'Give berry (' + g.bag.berries + ' left)', 'secondary') : ''}`
  if (!stay || !again('kin', content)) panel(shownName(m), 'team', content, 'kin', from)
}
/** The old Field journal, with its counts and lessons. The alpha has the kin page instead. */
function journal() {
  if (ALPHA) return kin()
  panel(
    'Field journal',
    'guide',
    `
    ${tabs(g)}
    ${action('skills', 'My skill tree')}${action('notes', 'Field notebook · ' + (g.notes?.length ?? 0) + ' saved', 'secondary')}${action('connections', 'Living collection', 'secondary')}
    ${action('garden', 'Breeding Garden · ' + g.garden.length + '/' + recipes.length + ' hatched', 'secondary')}
    <div class="lineup"><b>${g.team.length} / 6 species</b><span>${g.team.reduce((s, m) => s + m.mastery, 0)} / 18 lessons</span></div>
    <p>Study with each companion. When it knows its three lessons and you find a pattern in its part of the valley, it evolves.</p>
    <div class="journal-grid">${ids
      .map((id) => {
        const m = g.team.find((m) => m.id === id),
          info = species[id],
          stage = stageOf(g, id)
        const hint =
          stage === 'hidden'
            ? 'Explore ' + info.domain.toLowerCase() + ' to find it'
            : stage === 'ready'
              ? 'Almost here'
              : 'Stirring'
        return `<button class="species ${m ? '' : 'unknown'} ${!m && stage === 'hidden' ? 'shadow' : ''}" data-do="${m ? 'journal:' + id : 'fieldbook:companions'}">
        ${portrait(m || { id })}<strong>${m ? shownName(m) : stage === 'hidden' ? 'A shadow' : info.name}</strong><span>${info.domain}</span>
        <small>${m ? (shownEvolved(m, g) ? 'Evolved' : m.mastery + '/3 mastered') : hint}</small></button>`
      })
      .join('')}</div>`,
    'journal',
  )
}
function garden(origins = false) {
  if (g.battle) return
  const frame = panel(
    'Breeding Garden',
    'leaf',
    gardenTabs(g, origins) + (origins ? '<div class="origin-host"></div>' : gardenBook(g)),
    'garden',
    'guide',
  )
  if (origins) {
    renderOrigins(frame.querySelector<HTMLElement>('.origin-host')!, g, persist, effects)
    return
  }
  showGarden(frame, g, {
    study: (m) => study(m, 0, () => garden()),
    pair: (r) => (g.garden.includes(r.id) ? hatchResult(r, false) : predictHatch(r)),
    tap: () => effects('tap'),
  })
}
function predictHatch(r: Recipe) {
  const frame = panel('A mysterious egg', 'leaf', gardenQuestion(g, r), 'garden', 'garden')
  for (const button of frame.querySelectorAll<HTMLButtonElement>('[data-hatch]')) {
    button.onclick = () => {
      const result = hatch(g, ...r.parents, Number(button.dataset.hatch))
      if (result.status === 'wrong') {
        effects('miss')
        button.disabled = true
        const hint = frame.querySelector<HTMLElement>('.hatch-hint')!
        hint.textContent = result.message
        frame.querySelector<HTMLButtonElement>('[data-hatch]:enabled')?.focus({ preventScroll: true })
        hint.scrollIntoView({ block: 'nearest' })
      } else if (result.status === 'earned') {
        persist()
        effects('catch')
        hatchResult(r, true)
      } else garden()
    }
  }
}
function hatchResult(r: Recipe, fresh: boolean) {
  panel(
    fresh ? r.name + ' hatched!' : r.name,
    'star',
    gardenResult(g, r) + action('garden', 'Back to garden'),
    'garden',
    'garden',
  )
}
function fieldwork() {
  panel('Field journal', 'guide', fieldGuide(g), 'journal work-book')
}
function project(site: Site) {
  const p = site.project
  const content =
    projectState(g, p) === 'done' ? results(g, p) : projectBrief(g, site, distance(site, g.position) < 35)
  panel(p.title, 'guide', content, 'work-panel', 'fieldwork')
}
function runProject(site: Site, first?: number) {
  const p = site.project
  if (projectState(g, p) !== 'ready' || distance(site, g.position) >= 36) return project(site)
  const index = first === undefined ? 0 : 1
  const task = p.steps[index]
  // A project has parts: the music fills in as they go by, and marks each new one.
  music.activity(index, p.steps.length)
  const frame = panel(p.title, 'guide', taskStep(g, p, index), 'work-panel', 'project:' + p.id)
  const choices = frame.querySelectorAll<HTMLButtonElement>('[data-choice]')
  for (const button of choices) {
    button.onclick = () => {
      const choice = Number(button.dataset.choice)
      if (choice !== task.answer) {
        effects('miss')
        button.disabled = true
        const hint = frame.querySelector<HTMLElement>('.task-hint')!
        hint.textContent = task.hint
        frame.querySelector<HTMLButtonElement>('[data-choice]:enabled')?.focus({ preventScroll: true })
        hint.scrollIntoView({ block: 'nearest' })
      } else if (first === undefined) {
        effects('learn')
        runProject(site, choice)
      } else {
        const result = completeProject(g, p.id, [first, choice])
        if (result.status !== 'earned') return project(site)
        persist()
        effects('catch')
        panel(p.title, 'star', results(g, p, withoutEvolution(result.message)), 'work-panel', 'fieldwork')
      }
    }
  }
}
function bag() {
  const full = (m: Mon) => m.hp === maxHp(m)
  // The alpha feeds a kin and shows how it feels. The numbers belong to the old game behind #full.
  const content = `<div class="item">${icon('berry')}<div><b>Sunberries ×${g.bag.berries}</b><p>${ALPHA ? 'Food gives a tired kin energy.' : `Give a berry to restore up to ${berryHealing(g)} HP.`}</p></div></div>
  <div class="rows">${g.team.map((m) => listMon(m, 'berry:' + m.id, ALPHA ? (full(m) ? 'Not hungry' : 'Feed') : full(m) ? 'Full HP' : 'Heal', !g.bag.berries || full(m))).join('')}</div>
  ${action('goto:home', ALPHA ? 'Go to the cottage for more' : 'Visit cottage to restock', 'secondary')}`
  if (!again('bag', content)) panel('Bag', 'bag', content, 'bag')
}
/** A berry flies from the bag to the kin, which eats it. The panel stays as it is and only the kin changes. */
function feed(m: Mon, source?: HTMLElement) {
  if (!g.bag.berries || m.hp === maxHp(m)) return
  const before = mood(m).hearts
  berry(g, m.id)
  persist()
  const inBag = !!source?.closest('.bag')
  const kin = () => overlay.querySelector<HTMLElement>(inBag ? `[data-do="berry:${m.id}"]` : '.kin .bio')
  const count = overlay.querySelector('.bag .item b')
  if (count) count.textContent = 'Sunberries ×' + g.bag.berries
  const from = overlay.querySelector('.bag .item img') ?? source
  feedKin({
    berry: icon('berry'),
    from,
    kin: () => kin()?.querySelector('img'),
    reduced: quiet,
    sound: (s) => g.audio && playSound(s),
    eaten: () => {
      // The panel may have been closed, or changed, while the berry was in the air.
      if (!kin()) return
      if (inBag) bag()
      else details(m, undefined, true)
      const on = [...(kin()?.querySelectorAll<HTMLElement>('.mood .on') ?? [])].slice(before)
      if (!quiet)
        on.forEach((heart, i) =>
          heart.animate([{ scale: 0 }, { scale: 1.5, offset: 0.6 }, { scale: 1 }], { duration: 320, delay: i * 180, fill: 'backwards', easing: 'ease-out' }),
        )
      // A kin that has had enough cannot be fed again, so the keyboard moves on to what can still be pressed.
      if (!document.activeElement || document.activeElement === document.body || document.activeElement.matches(':disabled'))
        (overlay.querySelector<HTMLElement>('.panel-body button:enabled') ?? (overlay.firstElementChild as HTMLElement | null))?.focus({ preventScroll: true })
    },
  })
}
function map(showSites = false) {
  if (ALPHA) showSites = false
  const sky = skyAt(Math.floor(g.living.t), g.living.seed)
  const cottage = targets.find((t) => t.id === 'home')!
  // The alpha's map starts close in and grows with the ground the child has walked.
  const view = ALPHA ? mapView(g) : WHOLE
  const signs = ALPHA ? mapSigns(g, view, [cottage, g.position]) : []
  const been = g.curiosity.places.filter((id) => PLACES[id]).map((id) => PLACES[id].name)
  const beans = targets.find((t) => t.id === 'beans')
  const on = (at: Point) => `left:${50 + ((at.x - view.x) / view.w) * 100}%;top:${50 + ((at.y - view.y) / view.h) * 100}%`
  const p = panel(
    'Sunleaf Valley',
    'map',
    `${
      ALPHA
        ? ''
        : `<div class="book-tabs"><button data-do="map" aria-pressed="${!showSites}">Companions</button>
      <button data-do="site-map" aria-pressed="${showSites}">Project flags</button></div>`
    }
      ${
        ALPHA
          ? ''
          : `<p>${showSites ? 'Purple flags need lessons. Red flags are ready. Green flags mark finished projects.' : 'Select a creature or landmark to walk there. The red pin marks your position.'}</p>`
      }
    <div class="map-area"><canvas width="1240" height="936"></canvas>
      ${targets
        .map((t, i) => {
          if (t.id === 'sign' || t.id === 'airship' || t.id === 'beans' || (t.id === 'site') !== showSites)
            return ''
          // Only wild ones the player has noticed, and only while they are out.
          if (t.id !== 'site' && t.id !== 'home' && !wildShown(g, t.id, sky)) return ''
          // A kin on the team is where the child is: its face on the map would say it is in two places.
          if (!onMap(view, t, 0)) return ''
          if (ALPHA && g.team.some((m) => m.id === t.id)) return ''
          // A kin the child has not met is a question mark: its face and name are not given away.
          const unmet = ALPHA && t.id !== 'site' && t.id !== 'home' && !g.team.some((m) => m.id === t.id)
          const label = unmet
            ? 'Someone you have not met'
            : t.id === 'site'
              ? t.project.title +
                ' · ' +
                { locked: 'Needs lessons', ready: 'Ready', done: 'Complete' }[projectState(g, t.project)]
              : t.id === 'home'
                ? 'Meadow Cottage'
                : targetName(t)
          const img = unmet
            ? '<b class="unmet" aria-hidden="true">?</b>'
            : t.id === 'site'
              ? '<img alt="" class="pixel" src="' + flag(projectState(g, t.project)).toDataURL() + '">'
              : t.id === 'home'
                ? icon('home')
                : portrait({ id: t.id })
          return `<button title="${label}" aria-label="Walk to ${label}" data-do="walk:${i}" style="${on(t)}">${img}</button>`
        })
        .join('')}
      ${signs.map((s, i) => `<button class="map-sign" data-sign="${i}" aria-pressed="false" aria-label="Pencil mark. ${s.line}" style="${on(s)}"><img class="pixel" alt="" src="${pencilMark(s.kind)}"></button>`).join('')}
      <span class="you" style="${on(g.position)}">${icon('marker')}</span>
    </div>
    ${
      ALPHA
        ? `${signs.length ? '<div class="map-note" role="status"><p>What are the pencil marks past the edge? Tap one.</p></div>' : ''}
    ${been.length ? `<p class="map-been"><b>You have been to</b> ${been.join(', ')}.${exploredFraction(g.curiosity) > 0.99 ? '' : ' More valley past the edge...'}</p>` : '<p class="map-been">The red pin is you. More valley past the edge...</p>'}`
        : '<div class="map-labels">↑ Starfall Ridge · ← Crystal Grove · Willow Banks → · Amber Orchard ↓</div>'
    }
    ${!showSites && (!ALPHA || (beans && walked(g.curiosity, beans) && g.team.some((m) => m.id === 'pip'))) ? action('goto:beans', 'Walk to the twin bean beds', 'secondary') : ''}
    ${!showSites && airshipOpen(g) ? action('sky', 'Fly to Skybound') : ''}`,
    'valley',
  )
  for (const button of p.querySelectorAll<HTMLButtonElement>('.map-sign'))
    button.onclick = () => {
      const s = signs[Number(button.dataset.sign)]
      effects('tap')
      for (const b of p.querySelectorAll('.map-sign')) b.setAttribute('aria-pressed', String(b === button))
      const note = p.querySelector('.map-note')!
      note.innerHTML = `<p>${s.line}</p>${action(`edge:${Math.round(s.edge.x)}:${Math.round(s.edge.y)}`, 'Go and see')}`
      note.scrollIntoView({ block: 'nearest' })
    }
  const mapCanvas = p.querySelector('canvas')!
  const mc = mapCanvas.getContext('2d')!
  mc.imageSmoothingEnabled = false
  // The ground, then blank paper with a torn edge over everything the child has not walked through. Both are pictures
  // of the whole valley at half size; the map shows the part in view.
  const { width: W, height: H } = mapCanvas
  const fog = fogSheet(g.curiosity, W, H)
  // The map opens at once. Right after the game starts some of the ground is not painted yet, and it fills in.
  const show = () => {
    const done = field.overviewDone
    for (const picture of [field.overview, fog])
      mc.drawImage(picture, (view.x - view.w / 2 + halfW) / 2, (view.y - view.h / 2 + halfH) / 2, view.w / 2, view.h / 2, 0, 0, W, H)
    if (!done) window.setTimeout(() => mapCanvas.isConnected && show(), 200)
  }
  show()
}
/** The next 06:00 after `t`, at least `sleep` game minutes away. */
function nextMorning(t: number, sleep = 1) {
  const six = (Math.floor((t - 360) / DAY) + 1) * DAY + 360
  return six - t < sleep ? six + DAY : six
}
/**
 * A new morning. Seeds that came down have grown on since `asleep`: the goal pill asks about the nearest one that looks
 * different, and the kin hops and runs that way.
 */
function morning(asleep: number) {
  const day = (t: number) => skyAt(Math.floor(t), g.living.seed).dayOfYear
  const grew = hasCompanion(g) ? grewBetween(g.play, asleep, g.living.t, day, g.position) : undefined
  noteOvernight(grew)
  if (g.audio && !music.playing()) playSound('chirp')
  if (grew && !quiet && !awaitingEvolution(g)) playView.cheer('morning', field.partnerAt(), grew.at)
}
/** Hours have gone by with the page left open. */
function wakeUp() {
  const asleep = g.living.t
  clock(nextMorning(asleep, 360))
  goodMorning(asleep)
}
function goodMorning(asleep: number) {
  if (busy()) return
  morning(asleep)
  // An answer, so that news of what passed in the night waits its turn.
  toast(`Good morning. It is ${clockText(g.living.t)}.`, 5000, 'answer')
}
function quest() {
  const q = nextQuestion(g, g.position)
  // Two pictures are waiting to be compared: go straight to them.
  if (q.step === 'pattern' && openPair(g, { persist, openBook: fieldbook })) return
  // A kin is glowing: the pill starts the moment, the same as a tap on the kin.
  const ready = q.step === 'evolve' ? awaitingEvolution(g) : undefined
  if (ready && watchEvolution(ready.id)) return
  const go = q.opens === 'book' ? 'fieldbook:patterns' : q.opens === 'kin' && hasCompanion(g) ? 'companion' : q.target ? 'showme' : 'close'
  panel('Next question', 'star', `<h2>${q.text}</h2><p>${q.hint ?? HINTS[q.step]}</p>${action(go, go === 'close' ? 'OK' : 'Show me')}`)
}
/** The child puts a panel away: the X, Escape, a tap outside and "Keep exploring" all sound and look the same. */
function closePanel() {
  effects('shut')
  closeAction()
}
/** "Show me": the card closes, and the arrow at the screen's edge (or the place itself, when it is on screen) flashes. */
function showMe() {
  closeAction()
  const arrow = document.querySelector<HTMLElement>('.valley-arrow:not([hidden])')
  if (arrow) {
    arrow.classList.remove('flash')
    void arrow.offsetWidth
    arrow.classList.add('flash')
    return
  }
  toast('It is close by. Look around you.', 4000, 'answer')
}
/** The character creator. On a new game it comes first; from Settings it changes the look of a game in progress. */
function lookCreator(first: boolean) {
  const finish = (look: Look) => {
    g.look = look
    wear(look)
    resume()
    if (!first) return
    // The explorer the child has just made lands in the valley, and is glad to be there.
    choosing = false
    if (!quiet) window.setTimeout(() => field.hop(), 330)
    tellSave()
  }
  // Closing a new game's creator keeps the look so far; closing it from Settings changes nothing.
  const p = modal('paper', () => (first ? finish(editing) : settings()))
  const editing = renderCreator(p, g.look ?? classicLook, { first, reduced: () => quiet, play: (s) => g.audio && playSound(s), done: finish })
}
/** An on or off choice in Settings: its name on the left, how it stands on the right. */
const toggle = (key: string, name: string, on: boolean) =>
  `<button class="action secondary toggle" role="switch" aria-checked="${on}" aria-label="${name}" data-do="${key}"><span>${name}</span><b>${on ? 'On' : 'Off'}</b></button>`
function settings() {
  const content = `
    ${toggle('audio', 'Sound', g.audio)}
    ${toggle('music', 'Music', g.music !== false)}
    ${toggle('motion', 'Less movement', quiet)}
    ${action('look', 'Change your look', 'secondary')}
    <h2>How to play</h2>
    <p>${isTouch() ? 'Tap the ground to walk. Tap a creature, plant, rock or sign to look closer.' : 'Click the ground to walk, or use WASD or the arrow keys. Press E or Space, or click, to look closer.'}</p>
    <p>${isTouch() ? 'Touch yourself and pull to blow that way. Pick up a stone, pull and let go to throw it. Keep a finger on your kin to see what it feels.' : 'Press on yourself and pull to blow that way, or hold E. Pick up a stone, pull and let go to throw it. Press V to see what your kin feels.'}</p>
    <p>Look at things closely and wonder about them. Try your idea: blow on a dandelion and watch where the seeds go. Then see what really happens.</p>
    <p>Kin are shy. They come to you when you are patient and you learn about their part of the valley. When you work out why something happened, you can explain it to your kin, and they learn it too.</p>
    <p>Everything you find goes into your field book. Time passes while you walk: the Sun, the Moon and the weather move with the clock. Open the sky view to see them.</p>
    ${ALPHA ? '' : '<p>T opens your team, B your bag, J your journal, N your field book, Y the sky view, F fieldwork, G the Breeding Garden and M your map. K boards the airship and P opens your skill tree. Escape closes a menu.</p>'}
    ${
      isTouch() || !ALPHA
        ? ''
        : `<p>Keys: ${[
            ['team', 'T your kin'],
            ['bag', 'B bag'],
            ['fieldbook', 'N field book'],
            ['skyview', 'Y sky'],
            ['map', 'M map'],
            ['sky', 'K airship'],
          ]
            .filter(([cmd]) => onScreen(cmd))
            .map(([, name]) => name)
            .join(', ')}. Escape closes a menu.</p>`
    }
    <p class="saved">${notified ? 'Storage unavailable. This session lasts until you close the page.' : 'Progress saves automatically in this browser.'}</p>
    ${ALPHA ? '' : `${action('quest', 'View field goals')}<a class="action secondary" href="${roadmapUrl}">Adventure roadmap</a>`}`
  if (!again('settings', content)) panel('Settings', 'sun', content, 'settings')
}
function dispatch(cmd: string, source?: HTMLElement) {
  const [key, id, n, from] = cmd.split(':')
  const m = g.team.find((m) => m.id === id)
  const site = sites.find((s) => s.project.id === (key === 'prepare' ? n : id))
  if (!['audio', 'rest', 'close', 'berry'].includes(key)) effects('tap')
  switch (key) {
    case 'notes':
    case 'note': {
      const { topic, idea } = source?.dataset ?? {}
      const entry =
        g.notes?.find((n) => n.id === id) ??
        (topic && idea ? { id, topic, idea, plan: '', finding: '' } : undefined)
      const frame = panel('Field notebook', 'guide', '', 'notebook', entry ? 'notes' : 'guide')
      notebook(frame.querySelector('.panel-body')!, g, entry, persist)
      break
    }
    case 'skills':
      skills(id)
      break
    case 'jobs':
      panel('Cottage job board', 'home', jobBoard(g))
      break
    case 'job': {
      const job = jobIds.find((job) => job === id)
      if (!job || !qualified(g, job)) return skills(id)
      const frame = panel(contracts[job].title, 'star', '', 'contract', 'jobs')
      workshop(
        g,
        job,
        frame.querySelector('.panel-body')!,
        () => {
          persist()
          effects('catch')
        },
        () => effects('tap'),
      )
      break
    }
    case 'sky':
      board()
      break
    case 'connections':
      connections()
      break
    case 'close':
      closePanel()
      break
    case 'interact':
      // A press on the button is a whole press of E: down and up.
      field.interact()
      field.interactUp()
      break
    case 'companion':
      if (hasCompanion(g)) details(active(g))
      else if (ALPHA) kin()
      else fieldbook('companions')
      break
    case 'partner':
      if (m) details(m)
      break
    case 'journal':
      if (m) details(m, 'guide')
      break
    case 'team':
      team()
      break
    case 'seek':
      if (Object.hasOwn(species, id)) seek(id as Id)
      break
    case 'edge': {
      // As far as the child has been. What stands in the mist is theirs to walk up to.
      const at = { x: +id, y: +n }
      resume()
      if (Number.isFinite(at.x + at.y)) field.walkTo(field.openSpot(at) ?? at)
      break
    }
    case 'watch':
      closeAction()
      window.setTimeout(() => watchEvolution(id as Id), 250)
      break
    case 'lead':
      if (m) {
        toast(switchLead(g, m.id), undefined, 'answer')
        resume()
      }
      break
    case 'bag':
      bag()
      break
    case 'berry':
      if (m && ALPHA && !g.battle) feed(m, source)
      else if (m) {
        effects('tap')
        const msg = berry(g, m.id)
        persist()
        bag()
        toast(msg)
      }
      break
    case 'site-map':
      map(true)
      break
    case 'garden':
    case 'origins':
      garden(ORIGINS_ON && key === 'origins')
      break
    case 'fieldwork':
      fieldwork()
      break
    case 'project':
      if (site) project(site)
      break
    case 'prepare':
      if (site && m) {
        const need = site.project.needs.find((n) => n.id === m.id)
        if (need) study(m, Math.min(m.mastery, need.lesson - 1), () => project(site))
      }
      break
    case 'visit':
      if (site) {
        resume()
        field.walkTo(site, site)
      }
      break
    case 'begin':
      if (site) runProject(site)
      break
    case 'guide':
      journal()
      break
    case 'study':
      if (m)
        study(m, +n, () =>
          from === 'beans'
            ? openBeanBeds(modal('paper valley-lab'), g)
            : ['skills', 'connections'].includes(from)
              ? dispatch(from)
              : details(m, from),
        )
      break
    case 'rest': {
      effects('heal')
      music.event('settle')
      const healed = rest(g),
        asleep = g.living.t
      // A night's sleep: the clock moves on to the next 06:00. Rested at exactly 06:00, the night is
      // already over, so the rest ends then instead of sleeping a full extra day.
      clock(mod(g.living.t, DAY) === 360 ? g.living.t : nextMorning(g.living.t))
      resume()
      if (ALPHA) morning(asleep)
      toast(
        `${ALPHA ? 'Good morning. ' : healed + ' '}${ALPHA && hasCompanion(g) ? 'You and your kin' : 'You'} slept until ${clockText(g.living.t)} on ${dateText(g.living.t).split(',')[0]}.`,
        5000,
        'answer',
      )
      break
    }
    case 'fieldbook':
      fieldbook(id)
      break
    case 'postcard':
      fieldbook('sketches', 'fb-postcard-' + id)
      break
    case 'try':
      tryTool(id as InstrumentId)
      break
    case 'skyview':
      skyview()
      break
    case 'examine':
      examine(id as TaxonId)
      break
    case 'map':
      map()
      break
    case 'find':
    case 'goto':
    case 'walk': {
      const t = key === 'walk' ? targets[+id] : targets.find((t) => t.id === id)!
      resume()
      field.walkTo(t, key === 'find' && n && t.id !== 'site' ? { ...t, fromProject: n } : t)
      break
    }
    case 'settings':
      settings()
      break
    case 'music':
      g.music = g.music === false
      music.enable(g.audio, g.music)
      persist()
      settings()
      break
    case 'look':
      lookCreator(false)
      break
    case 'audio':
      g.audio = !g.audio
      setSoundOn(g.audio)
      music.enable(g.audio, g.music !== false)
      effects('tap')
      persist()
      if (overlay.hidden) render()
      else settings()
      break
    case 'motion':
      quiet = !quiet
      document.documentElement.classList.toggle('quiet', quiet)
      try {
        localStorage.setItem('edumon.reduced', String(quiet))
      } catch {}
      settings()
      break
    case 'quest':
      quest()
      break
    case 'showme':
      showMe()
      break
  }
}
document.addEventListener('click', (e) => {
  if (e.target === overlay) {
    closePanel()
    return
  }
  const target = e.target as HTMLElement
  const roadmap = target.closest<HTMLAnchorElement>('a[href]')
  if (roadmap && notified) {
    roadmap.target = '_blank'
    roadmap.rel = 'noopener'
  }
  const source = target.closest<HTMLElement>('[data-do]')
  if (source?.dataset.do) dispatch(source.dataset.do, source)
})
// The first touch of any kind and the child is no longer at rest: the buttons are back before it does anything else.
// A finger that comes down on a button too faint to see only brings it back: the click of that touch is dropped. The
// mouse has moved before it presses, and the keys go to what has the focus, so both do what they always do.
let woke = false
const tooFaint = (e: Event) =>
  document.body.classList.contains('resting') &&
  toolbar.contains(e.target as Node) &&
  unseen(+getComputedStyle(toolbar).opacity)
document.addEventListener(
  'click',
  (e) => {
    const drop = woke && e.detail > 0
    woke = false
    if (!drop) return
    e.preventDefault()
    e.stopImmediatePropagation()
  },
  { capture: true },
)
for (const kind of ['keydown', 'pointerdown', 'pointermove', 'wheel', 'focusin'] as const)
  document.addEventListener(
    kind,
    (e) => {
      // A browser also reports a pointer that has not moved, when the page moves under it.
      if (e instanceof PointerEvent && kind === 'pointermove' && !e.movementX && !e.movementY) return
      if (e instanceof PointerEvent && kind === 'pointerdown' && e.isPrimary) woke = e.pointerType !== 'mouse' && tooFaint(e)
      playView.stirred()
    },
    { capture: true, passive: true },
  )
/** True when a button on the screen does this now. */
const onScreen = (cmd: string) => !!toolbar.querySelector(`[data-do="${cmd}"]`)
const CARD_KEYS = ['k', 'p', 't', 'b', 'j', 'n', 'y', 'f', 'g', 'o', 'm']
document.addEventListener('keydown', (e) => {
  if (inFlight || e.altKey || e.ctrlKey || e.metaKey) return
  const k = e.key.toLowerCase()
  if (!overlay.hidden) {
    if (k === 'escape') {
      e.preventDefault()
      closePanel()
    }
    if (k === 'tab') {
      const all = overlay.querySelectorAll<HTMLElement>(
        'button:enabled,summary,a[href],input:enabled,textarea',
      )
      const a = all[0],
        b = all[all.length - 1]
      if (e.shiftKey && (document.activeElement === a || document.activeElement === overlay.firstChild)) {
        e.preventDefault()
        b?.focus()
      } else if (!e.shiftKey && document.activeElement === b) {
        e.preventDefault()
        a?.focus()
      }
    }
    return
  }
  // The evolution ceremony is watched, not walked away from: only the hurry keys pass.
  if (ceremonyOn) {
    if ([' ', 'e', 'enter', 'escape'].includes(k)) return
    if (movementKeys.includes(k) || CARD_KEYS.includes(k)) e.preventDefault()
    return
  }
  // An end card or a noticing puzzle takes the keys it uses and swallows walking and the menu keys.
  if (moments.active) {
    const now = moments.state()
    if (now.ended || now.puzzle) {
      e.preventDefault()
      if (!e.repeat) moments.key(k)
      return
    }
  }
  if (moments.active && !movementKeys.includes(k)) {
    if (e.repeat && ['1', '2', '3', 'q', 'r', 'f', 'e', ' ', 'enter'].includes(k)) {
      e.preventDefault()
      return
    }
    if (moments.key(k)) {
      e.preventDefault()
      return
    }
  }
  if (g.battle) return
  // The answers to what the companion asked are on the screen.
  if (telling.key(e)) {
    e.preventDefault()
    return
  }
  if (movementKeys.includes(k)) {
    e.preventDefault()
    field.keyboard(k, true)
    return
  }
  if (e.repeat) return
  if (k === ' ' && document.activeElement?.tagName === 'BUTTON') return
  if ([' ', 'e'].includes(k)) {
    e.preventDefault()
    // Shift and E lets fall what is in the hand. With nothing to drop it is an E like any other.
    if (k === 'e' && e.shiftKey && field.drop()) return
    field.interact()
    return
  }
  if (k === 'v') {
    e.preventDefault()
    field.sight()
    return
  }
  const cmd = (
    {
      k: 'sky',
      ...(ALPHA ? {} : { p: 'skills' }),
      t: 'team',
      b: 'bag',
      j: ALPHA ? 'team' : 'guide',
      n: 'fieldbook',
      y: 'skyview',
      ...(ALPHA ? {} : { f: 'fieldwork', g: 'garden' }),
      ...(ORIGINS_ON ? { o: 'origins' } : {}),
      m: 'map',
      escape: 'settings',
    } as Record<string, string>
  )[k]
  if (!cmd) return
  // In the alpha a key does only what a button on the screen does now: nothing opens before the child has earned it.
  if (ALPHA && k !== 'escape' && !onScreen(cmd)) return
  dispatch(cmd)
})
document.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase()
  if (k === 'e' || k === ' ') field.interactUp()
  field.keyboard(k, false)
})
window.addEventListener('pagehide', persist)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    field.stop()
    persist()
  } else if (slept()) {
    // With a card or the field book left open, the morning comes when it is closed.
    if (busy()) dozed ??= g.living.t
    else wakeUp()
  }
})
render()
persist()
if (wokeFrom !== undefined) window.setTimeout(() => goodMorning(wokeFrom), 1200)

// Preserve an active encounter when someone follows a direct link.
function openDestination() {
  if (g.battle || inFlight) return
  // #full only brings the old parts back: it is not a destination, and may follow one (#skills&full).
  const hash = location.hash.replace(/&full$/, '') === '#full' ? '' : location.hash.replace(/&full$/, '')
  if (ALPHA && ['#skills', '#origins', '#breeding'].includes(hash)) return
  if (hash === '#skills' && !g.sky?.duel) {
    if (g.sky) g.sky.aboard = false
    skills()
  } else if (hash === '#skybound' || g.sky?.aboard) {
    board()
    if (hash !== '#skybound') return
  } else if (hash === '#origins' || hash === '#breeding') {
    garden(ORIGINS_ON && hash === '#origins')
  } else if (hash === '#fieldbook') {
    fieldbook()
  } else if (hash === '#sky') {
    skyview()
  } else {
    return
  }

  const destination = new URL(location.href)
  destination.hash = ''
  try {
    history.replaceState(null, '', destination)
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== 'SecurityError') throw error
    location.replace('#')
  }
}
openDestination()
window.addEventListener('hashchange', openDestination)
// The HUD asks to be drawn again when the next piece is due or a celebration ends.
document.addEventListener('hud-again', () => {
  if (overlay.hidden && !g.battle && !moments.active) render()
})
if (choosing && overlay.hidden && !g.battle && !inFlight) lookCreator(true)
else tellSave()
if (playtest) {
  // A wild one about 100 units from the hero, ready to tap. The badge says this is not the real game.
  if (playtest.moment) {
    const pm = playtest.moment
    // Stand in the open, as near the preset's spot as there is room.
    const open = field.openSpot(playtest.at)
    if (open) Object.assign(g.position, open)
    // An event link starts the player a short walk away with the event brewing: the sign is up and the arrow is on.
    if (pm.kind === 'calm') startMomentNow(`calm-${pm.need}` as `calm-${Need}`, pm.wild)
    else riseNow(pm.kind)
  } else field.placeWild(playtest.foe, { x: playtest.at.x + (playtest.fresh ? 150 : 100), y: playtest.at.y })
  showPlaytestBadge(playtest)
  window.addEventListener('hashchange', () => location.reload())
}
// Dev only: the world's curiosity events, callable from the console and browser tests.
if (import.meta.env.DEV)
  Object.assign(window, {
    edumonDev: {
      g,
      play: playView.debug,
      befriend,
      rest: () => dispatch('rest'),
      physics: field.physics,
      music,
      stir,
      engine: { kept, useTable },
      reveal,
      sawWonder,
      wondering: wonderingCard,
      found,
      render,
      persist,
      /**
       * Makes a companion ready to evolve, as if the player had worked it all out: joins it if needed, gives it three
       * lessons and the first pattern in its domain, and lets the rules evolve it. It stays unwatched until the
       * ceremony has played. Returns whether it is waiting.
       */
      evolve(id: Id) {
        const m = join(g, id, Math.floor(g.living.t))
        m.mastery = 3
        const found = g.living.patterns.find((p) => LORE[id].evolvePatterns.includes(p))
        if (!found) g.living.patterns.push(LORE[id].evolvePatterns[0])
        g.evolutionsSeen = (g.evolutionsSeen ?? []).filter((x) => x !== id)
        m.evolved = false
        evolveReady(g)
        persist()
        render()
        return !!awaitingEvolution(g)
      },
      /** What the trail asks now, before the pill shows it. */
      question: () => nextQuestion(g, g.position),
      sign: (id: Id) => toast(LORE[id].signHint, 7000, 'answer'),
      /** Says a line the way the game would: `answer`, `news` or `place`. */
      say: toast,
      /** Starts a battle in the valley with wild `id`: the hero stands at `at`, the wild one `foe` away from it. */
      startBattle(id: Id, at?: { x: number; y: number }, foe?: { x: number; y: number }) {
        if (g.battle) return 'busy'
        if (at) Object.assign(g.position, at)
        g.curiosity.emerged[id] ??= 0
        const spot = foe ?? { x: g.position.x + 26, y: g.position.y - 30 }
        const said = encounter(g, id)
        if (g.battle && OVERWORLD_BATTLES) startField(g, spot)
        resume()
        return said
      },
      battle: battleView,
      /** The nearest open, walkable spot to a point (tests check the hero stands on one). */
      openSpot: (p: { x: number; y: number }) => field.openSpot(p),
      /** Kin moments: start one now (fire, flood, frost, calm-hot, calm-fog, calm-mud, calm-fright, calm-coldwet). */
      moment(kind: Parameters<typeof startMomentNow>[0], wild?: Id, guided?: boolean) {
        return startMomentNow(kind, wild, guided)
      },
      /** Runs the moment in progress to its end with the kin deciding for themselves, then shows the end card. */
      /** A valley event rises at its place now and waits for the player (as a brewing one would). */
      rise: (kind: 'fire' | 'flood' | 'frost') => riseNow(kind),
      finishMoment: () => moments.finish(),
      moments,
    },
  })
window.addEventListener('pageshow', (e) => {
  if (!e.persisted || notified || playtest) return
  const restored = loadGame()
  if (restored && JSON.stringify(restored) !== JSON.stringify(g)) {
    Object.assign(g, restored)
    location.reload()
  }
})
