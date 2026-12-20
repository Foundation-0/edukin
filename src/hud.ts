import { level } from './skills'
import { ORIGINS_ON } from './flags'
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
 * to do. The field book appears when the first page is in it, and the rest unfolds with the first friend.
 */
export function earned(g: Game) {
  const l = g.living
  const friend = g.team.length > 0
  const book =
    friend ||
    // A new kit holds the stick and the hand lens: anything more has been found.
    !!(l && (l.seen.length || l.known.length || l.readings.length || l.kit.length > 2 || l.patterns.length)) ||
    !!(g.play && Object.keys(g.play.firsts).length) ||
    !!(g.curiosity && Object.keys(g.curiosity.wonders).length)
  return { friend, book }
}
/** The lead companion's card. Before the first one comes over there is no card: the meadow is the invitation. */
function leadCard(g: Game) {
  if (!g.team.length) return ''
  const lead = active(g)
  return `<button class="frame lead" data-do="companion" aria-label="Study with ${shownName(lead)}">
      <span class="medallion">${portrait(lead)}</span>
      <div class="lead-info">
        <div class="lead-name">${shownName(lead)} <span>Lv. ${lead.level}</span></div>
        ${health(lead)}
        <div class="xp"><span>XP</span><i><b style="width:${(100 * lead.xp) / xpNeeded(lead)}%"></b></i></div>
      </div>
    </button>`
}
export function hud(g: Game, root: HTMLElement, near?: Target, spec?: Specimen, touched = true) {
  const news = bookNews(g) || root.dataset.sketched === 'true'
  const has = earned(g)
  root.classList.toggle('new-game', !has.friend)
  const dock = !has.friend
    ? ''
    : `<nav class="dock" aria-label="Adventure">
      ${(
        [
          ['team', 'Team', 'T'],
          ['bag', 'Bag', 'B'],
          ['guide', 'Journal', 'J'],
          ...(ORIGINS_ON ? [['origins', 'Origins', 'O'] as const] : []),
          ['map', 'Map', 'M'],
        ] as const
      )
        .map(
          ([id, name, key]) =>
            `<button class="frame shortcut${id === 'guide' && readyProjects(g).length ? ' has-work' : ''}" title="${name} (${key})" data-do="${id}">${id === 'origins' ? '<img class="pixel" alt="" src="' + hatchling('egg') + '">' : icon(id)}<span>${name}</span></button>`,
        )
        .join('')}
    </nav>`
  root.innerHTML = `
    <div class="location">
      <div class="here">
        <button class="frame place" data-do="map" aria-label="Open valley map">
          ${svg(MapPin, 30)}<span id="region">${region(g.position)}</span>
        </button>
        <button class="frame dial" data-do="skyview" aria-label="Open sky view" title="Sky (Y)"><canvas></canvas></button>
      </div>
      ${has.friend ? `<button class="goal" data-do="quest"><i></i>${goal(g)}</button>` : ''}
      <div class="chips">
        ${has.friend ? `<button class="skill-link" data-do="skills" aria-label="Skill tree" title="Skill tree (P)"><img class="pixel" src="${explorer('down', 0).toDataURL()}" alt=""><span class="lv">Lv. </span>${level(g)} · Skills</button>` : ''}
        ${has.book ? `<button class="book-link${news ? ' has-news' : ''}" data-do="fieldbook" aria-label="Field book${news ? ', something is ready' : ''}" title="Field book (N)">${svg(BookOpen, 20)}<span class="full">Field book</span><span class="short">Book</span></button>` : ''}
      </div>
    </div>
    ${has.friend ? `<button class="frame sky-link" data-do="sky" aria-label="Fly to Skybound" title="Fly to Skybound (K)"><img class="pixel" src="${skyship(0).toDataURL()}" alt="">Skybound</button>` : ''}
    <div class="tools">
      <a class="frame tool roadmap" href="${roadmapUrl}" aria-label="Adventure roadmap" title="Adventure roadmap">${svg(Route, 24)}<span>Roadmap</span></a>
      <button class="frame tool" data-do="audio" title="${g.audio ? 'Mute sounds' : 'Enable sounds'}" aria-label="${g.audio ? 'Mute sounds' : 'Enable sounds'}">${svg(g.audio ? Volume2 : VolumeX, 26)}</button>
      <button class="frame tool" data-do="settings" title="Settings" aria-label="Settings">${svg(Settings, 26)}</button>
    </div>
    ${leadCard(g)}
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
    ? `<button class="prompt" data-do="interact"><kbd>E</kbd> ${name} ${forward}</button>`
    : `<div class="controls"><div class="desktop"><div class="wasd"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div> Move <i></i><kbd>E</kbd> Interact</div><div class="mobile">Tap to walk or interact</div></div>`
}
