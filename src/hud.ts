import { level } from './skills'
import { ALPHA, ORIGINS_ON } from './flags'
import { chime } from './audio'
import { REACTIONS } from './field/surfaces'
import { PIECES, earnedPieces, isTouch, learnedIcons, mood, newPieces, type Explained, type Piece } from './screen'
import { explorer } from './art/village'
import { skyship } from './art/sky-world'
import {
  BookOpen,
  MapPin,
  createElement,
  Volume2,
  VolumeX,
  Settings,
  Route,
  Heart,
  Sparkles,
  X,
  ChevronRight,
  ArrowLeft,
  Check,
  type IconNode,
} from 'lucide'
import { active, maxHp, shownEvolved, shownName, xpNeeded, type Game, type Mon } from './game'
import { hatchling } from './art/hatchlings'
import { icon, portrait } from './art/icons'
import { readyProjects } from './fieldwork'
import { region } from './land'
import { targetName, type Target } from './world'
import { skyAt } from './living/almanac'
import { pending } from './living/kit'
import { progress } from './living/patterns'
import { paintDial, spokenSky } from './living/skyview'
import { specimenName } from './living/specimens'
import type { Specimen } from './living/types'
import { SIGN_WORDS, newestSign, progressCount } from './curiosity/emergence'
import { PLACES } from './curiosity/geography'
import type { Id } from './game'

const progressText = (g: Game, id: Id) => {
  const { have, need } = progressCount(g, id)
  return `${have}/${need}`
}

export const svg = (i: IconNode, size = 22) =>
  createElement(i, { width: size, height: size, 'stroke-width': 2.8, 'aria-hidden': 'true' }).outerHTML
// The page says where the roadmap is from where it sits: valley/index.html is one folder down from the site root,
// and the portable file is not.
export const roadmapUrl =
  location.protocol === 'file:'
    ? 'https://foundation-0.github.io/edumon/roadmap/'
    : (document.documentElement.dataset.roadmap ?? './roadmap/')
export const closeIcon = svg(X),
  forward = svg(ChevronRight),
  back = svg(ArrowLeft),
  check = svg(Check, 18)
/**
 * The goal pill. While a companion is stirring, it names the newest sign and where it is ("A pebble clinks in
 * Crystal Grove · 1/3"), so the thread of the story is always in sight; otherwise the usual steps.
 */
export function goal(g: Game) {
  const sign = g.living ? newestSign(g) : null
  if (sign) {
    const where = PLACES[sign.place].name
    return sign.stage === 'ready'
      ? `${SIGN_WORDS[sign.id]} in ${where} · go and look`
      : `${SIGN_WORDS[sign.id]} in ${where} · ${progressText(g, sign.id)}`
  }
  if (!g.team.length) return 'Look closely at the plants'
  if (!g.team.some((m) => m.mastery)) return 'Learn a new move'
  if (g.team.length < 3) return 'Notice more companions · ' + g.team.length + '/6'
  if (!g.team.some((m) => shownEvolved(m, g))) return 'Evolve a companion'
  if (g.team.length < 6) return 'Notice every companion · ' + g.team.length + '/6'
  const total = g.team.filter((m) => shownEvolved(m, g)).length
  return total === 6 ? 'All six companions evolved!' : 'Evolve your team · ' + total + '/6'
}
export function health(m: Mon) {
  const ratio = (100 * m.hp) / maxHp(m)
  return `<div class="health"><span>HP</span><i><b style="width:${ratio}%;background:${ratio > 50 ? '#57df87' : ratio > 25 ? '#ffcb58' : '#ff7763'}"></b></i><span>${m.hp}/${maxHp(m)}</span></div>`
}
/** Something waits in the field book: an instrument to claim, or a pattern with every reading it needs. */
const bookNews = (g: Game) =>
  !!g.living && (pending(g).length > 0 || progress(g.living).some((p) => !p.found && p.blocked === null))
/** Paints the HUD's sky dial for the minute on the game clock. */
export function dial(g: Game) {
  const canvas = document.querySelector<HTMLCanvasElement>('#hud .dial canvas')
  if (!canvas || !g.living) return
  const sky = skyAt(Math.floor(g.living.t), g.living.seed)
  paintDial(canvas, sky)
  // The button carries the spoken time and weather in its own accessible name, so assistive tech
  // announces them when the dial is reached. The canvas label alone is not announced.
  const button = canvas.closest<HTMLButtonElement>('button.dial')
  if (button) button.setAttribute('aria-label', `Open sky view. ${spokenSky(sky)}`)
}
/**
 * What the screen has earned. A new game shows the valley, the sky dial and little else: nothing on it is a job
 * to do. The field book appears when the first page is in it, and the rest unfolds one piece at a time (screen.ts
 * says when each is earned). A passing sighting does not count: only what the child did.
 */
export function earned(g: Game) {
  const l = g.living
  const friend = g.team.length > 0
  const book =
    friend ||
    // A new kit holds the stick and the hand lens: anything more has been found.
    !!(l && (l.seen.length || l.known.length || l.readings.length || l.kit.length > 2 || l.patterns.length)) ||
    !!(g.play && Object.keys(g.play.firsts).length)
  return { friend, book }
}
/** The pieces already shown this session: only a piece that is newly earned gets its pop. */
const shown = new Set<Piece>()
/** Forgets what was shown (a new game, or a test). */
export const resetReveal = () => shown.clear()
/** The kin plate waits while a join celebration plays (p2-meadow sets this class on the body). */
const celebrating = () => document.body.classList.contains('celebrating')
let again = 0
/** Asks the game to draw the HUD once more soon (the next piece, or the end of a celebration). */
function later(ms: number) {
  if (again) return
  again = window.setTimeout(() => {
    again = 0
    document.dispatchEvent(new Event('hud-again'))
  }, ms)
}
let announceUntil = Date.now() + 2000
/** The place name is shown in full for two seconds after it changes; on a phone it then shrinks to the pin. */
export function announceRegion() {
  announceUntil = Date.now() + 2000
  later(2050)
}
/** Which pieces to draw now, and which of them just arrived. */
let started = false
function reveal(g: Game, hereName: string) {
  const got = earnedPieces(g, hereName)
  // A game that is loaded with its pieces already earned shows them at once: only what is earned now pops.
  if (!started) {
    started = true
    if (!celebrating()) for (const p of PIECES) if (got[p]) shown.add(p)
  }
  const wanted = PIECES.some((p) => got[p] && !shown.has(p))
  if (celebrating()) {
    if (wanted) later(500)
    for (const p of PIECES) if (!shown.has(p)) got[p] = false
    return { show: got, fresh: undefined as Piece | undefined }
  }
  const fresh = newPieces(got, shown)
  const first = fresh[0]
  // One at a time: the rest wait a moment, so each pop is seen.
  for (const p of fresh.slice(1)) got[p] = false
  if (fresh.length > 1) later(1300)
  if (first) {
    shown.add(first)
    if (g.audio) chime('learn')
  }
  return { show: got, fresh: first }
}
/**
 * The kin plate: its name, a heart for how it is, and little icons for what it has learned. No levels or numbers.
 * Before the first kin comes over there is no plate: the meadow is the invitation.
 */
function leadCard(g: Game) {
  if (!g.team.length) return ''
  const lead = active(g)
  const feel = mood(lead)
  const explained = (g as { explained?: Explained[] }).explained ?? []
  const learned = learnedIcons(explained, lead.id)
    .map((id) => {
      const name = REACTIONS[id]?.name ?? 'Something it learned'
      return `<i class="learned" title="${name}" aria-label="Learned: ${name}">${svg(Sparkles, 14)}</i>`
    })
    .join('')
  return `<button class="frame lead" data-do="companion" aria-label="Study with ${shownName(lead)}">
      <span class="medallion">${portrait(lead)}</span>
      <div class="lead-info">
        <div class="lead-name">${shownName(lead)}</div>
        <div class="mood mood-${feel.mood}" title="${feel.label}" aria-hidden="true">${[1, 2, 3].map((n) => `<span class="${n <= feel.hearts ? 'on' : ''}">${svg(Heart, 16)}</span>`).join('')}</div>
        ${learned ? `<div class="learned-row">${learned}</div>` : ''}
      </div>
    </button>`
}
export function hud(g: Game, root: HTMLElement, near?: Target, spec?: Specimen, touched = true) {
  const news = bookNews(g) || root.dataset.sketched === 'true'
  const has = earned(g)
  const here = region(g.position)
  const { show, fresh } = reveal(g, here)
  const pop = (id: Piece) => (fresh === id ? ' pop' : '')
  root.classList.toggle('new-game', !has.friend)
  const buttons = (
    [
      ['team', 'Team', 'T'],
      ['bag', 'Bag', 'B'],
      ['guide', 'Journal', 'J'],
      ...(ORIGINS_ON ? [['origins', 'Origins', 'O'] as const] : []),
      ['map', 'Map', 'M'],
    ] as const
  ).filter(([id]) => {
    if (!ALPHA) return has.friend
    return id === 'guide' ? show.journal : id === 'origins' ? has.friend : show[id as Piece]
  })
  const touch = isTouch()
  const announcing = Date.now() < announceUntil
  if (announcing) later(announceUntil - Date.now() + 50)
  const dock = !buttons.length
    ? ''
    : `<nav class="dock" aria-label="Adventure">
      ${buttons
        .map(
          ([id, name, key]) =>
            `<button class="frame shortcut${id === 'guide' && !ALPHA && readyProjects(g).length ? ' has-work' : ''}${pop(id === 'guide' ? 'journal' : (id as Piece))}" title="${name}${touch ? '' : ' (' + key + ')'}" data-do="${id}">${id === 'origins' ? '<img class="pixel" alt="" src="' + hatchling('egg') + '">' : icon(id)}<span>${name}</span></button>`,
        )
        .join('')}
    </nav>`
  const lead = ALPHA ? (show.kin ? leadCard(g) : '') : leadCard(g)
  const skills =
    !ALPHA && has.friend
      ? `<button class="skill-link" data-do="skills" aria-label="Skill tree" title="Skill tree${touch ? '' : ' (P)'}"><img class="pixel" src="${explorer('down', 0).toDataURL()}" alt=""><span class="lv">Lv. </span>${level(g)} · Skills</button>`
      : ''
  root.innerHTML = `
    <div class="location">
      <div class="here">
        <button class="frame place${announcing ? ' announce' : ''}" data-do="map" aria-label="Open valley map">
          ${svg(MapPin, 30)}<span id="region">${here}</span>
        </button>
        <button class="frame dial" data-do="skyview" aria-label="Open sky view" title="Sky${touch ? '' : ' (Y)'}"><canvas></canvas></button>
      </div>
      ${has.friend ? `<button class="goal" data-do="quest"><i></i>${goal(g)}</button>` : ''}
      <div class="chips">
        ${skills}
        ${has.book ? `<button class="book-link${news ? ' has-news' : ''}" data-do="fieldbook" aria-label="Field book${news ? ', something is ready' : ''}" title="Field book${touch ? '' : ' (N)'}">${svg(BookOpen, 20)}<span class="full">Field book</span><span class="short">Book</span></button>` : ''}
      </div>
    </div>
    ${has.friend ? `<button class="frame sky-link" data-do="sky" aria-label="Fly to Skybound" title="Fly to Skybound${touch ? '' : ' (K)'}"><img class="pixel" src="${skyship(0).toDataURL()}" alt="">Skybound</button>` : ''}
    <div class="tools">
      ${ALPHA ? '' : `<a class="frame tool roadmap" href="${roadmapUrl}" aria-label="Adventure roadmap" title="Adventure roadmap">${svg(Route, 24)}<span>Roadmap</span></a>`}
      <button class="frame tool" data-do="audio" title="${g.audio ? 'Mute sounds' : 'Enable sounds'}" aria-label="${g.audio ? 'Mute sounds' : 'Enable sounds'}">${svg(g.audio ? Volume2 : VolumeX, 26)}</button>
      <button class="frame tool" data-do="settings" title="Settings" aria-label="Settings">${svg(Settings, 26)}</button>
    </div>
    ${lead.replace('class="frame lead"', 'class="frame lead' + pop('kin') + '"')}
    ${dock}
    <div id="keys"></div>`
  dial(g)
  proximity(g, near, spec, touched)
}
/** What a hand does first to each kind of thing. The lens comes after (docs/play.md). */
const TOUCH: Partial<Record<Specimen['kind'], string>> = {
  tree: 'Shake',
  shrub: 'Rustle',
  flower: 'Brush',
  moss: 'Brush',
  rock: 'Knock on',
  water: 'Dip a hand in',
}
/**
 * The prompt for what E would do now: a creature or landmark first, then the specimen within reach. A specimen
 * is touched first and examined second, so the words follow: "Shake" a tree, then "Examine" it.
 */
export function proximity(g: Game, t?: Target, s?: Specimen, touched = true) {
  const keys = document.querySelector('#keys')
  if (!keys) return
  const verb = (s && !touched && TOUCH[s.kind]) || 'Examine'
  const name = t ? targetName(t) : s && g.living ? `${verb} · ${specimenName(g.living, s)}` : ''
  keys.innerHTML = name
    ? `<button class="prompt" data-do="interact">${isTouch() ? '<b class="tap">Tap</b>' : '<kbd>E</kbd>'} ${name} ${forward}</button>`
    : isTouch()
      ? `<div class="controls"><div class="mobile">Tap to walk or look closer</div></div>`
      : `<div class="controls"><div class="desktop"><div class="wasd"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div> Move <i></i><kbd>E</kbd> Interact</div><div class="mobile">Tap to walk or interact</div></div>`
}
