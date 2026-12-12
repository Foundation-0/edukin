import { level } from './skills'
import { explorer } from './art/village'
import { skyship } from './art/sky-world'
import {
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
import { active, evolved, maxHp, nameOf, xpNeeded, type Game, type Mon } from './game'
import { hatchling } from './art/hatchlings'
import { icon, portrait } from './art/icons'
import { readyProjects } from './fieldwork'
import { region } from './land'
import { targetName, type Target } from './world'

export const svg = (i: IconNode, size = 22) =>
  createElement(i, { width: size, height: size, 'stroke-width': 2.8, 'aria-hidden': 'true' }).outerHTML
export const roadmapUrl =
  location.protocol === 'file:' ? 'https://foundation-0.github.io/edumon/roadmap/' : './roadmap/'
export const closeIcon = svg(X),
  forward = svg(ChevronRight),
  back = svg(ArrowLeft),
  check = svg(Check, 18)
export function goal(g: Game) {
  if (g.team.length === 1) return 'Catch your first Edumon'
  if (!g.team.some((m) => m.mastery)) return 'Learn a new move'
  if (g.team.length < 3) return 'Collect 3 species · ' + g.team.length + '/3'
  if (!g.team.some((m) => m.id === 'luna')) return 'Find Horolune on the ridge'
  if (!g.team.some(evolved)) return 'Evolve a companion'
  if (g.team.length < 6) return 'Collect all species · ' + g.team.length + '/6'
  const total = g.team.filter(evolved).length
  return total === 6 ? 'All six companions evolved!' : 'Evolve your team · ' + total + '/6'
}
export function health(m: Mon) {
  const ratio = (100 * m.hp) / maxHp(m)
  return `<div class="health"><span>HP</span><i><b style="width:${ratio}%;background:${ratio > 50 ? '#57df87' : ratio > 25 ? '#ffcb58' : '#ff7763'}"></b></i><span>${m.hp}/${maxHp(m)}</span></div>`
}
export function hud(g: Game, root: HTMLElement, near?: Target) {
  const lead = active(g)
  root.innerHTML = `
    <div class="location">
      <button class="frame place" data-do="map" aria-label="Open valley map">
        ${icon('sun')}<span id="region">${region(g.position)}</span>
      </button>
      <button class="goal" data-do="quest"><i></i>${goal(g)}</button>
      <button class="skill-link" data-do="skills" aria-label="Skill tree" title="Skill tree (P)"><img class="pixel" src="${explorer('down', 0).toDataURL()}" alt="">Lv. ${level(g)} · Skills</button>
    </div>
    <button class="frame sky-link" data-do="sky" aria-label="Fly to Skybound" title="Fly to Skybound (K)"><img class="pixel" src="${skyship(0).toDataURL()}" alt="">Skybound</button>
    <div class="tools">
      <a class="frame tool roadmap" href="${roadmapUrl}" aria-label="Adventure roadmap" title="Adventure roadmap">${svg(Route, 24)}<span>Roadmap</span></a>
      <button class="frame tool" data-do="audio" title="${g.audio ? 'Mute sounds' : 'Enable sounds'}" aria-label="${g.audio ? 'Mute sounds' : 'Enable sounds'}">${svg(g.audio ? Volume2 : VolumeX, 26)}</button>
      <button class="frame tool" data-do="settings" title="Settings" aria-label="Settings">${svg(Settings, 26)}</button>
    </div>
    <button class="frame lead" data-do="companion" aria-label="Study with ${nameOf(lead)}">
      <span class="medallion">${portrait(lead)}</span>
      <div class="lead-info">
        <div class="lead-name">${nameOf(lead)} <span>Lv. ${lead.level}</span></div>
        ${health(lead)}
        <div class="xp"><span>XP</span><i><b style="width:${(100 * lead.xp) / xpNeeded(lead)}%"></b></i></div>
      </div>
    </button>
    <nav class="dock" aria-label="Adventure">
      ${(
        [
          ['team', 'Team', 'T'],
          ['bag', 'Bag', 'B'],
          ['guide', 'Journal', 'J'],
          ['origins', 'Origins', 'O'],
          ['map', 'Map', 'M'],
        ] as const
      )
        .map(
          ([id, name, key]) =>
            `<button class="frame shortcut${id === 'guide' && readyProjects(g).length ? ' has-work' : ''}" title="${name} (${key})" data-do="${id}">${id === 'origins' ? '<img class="pixel" alt="" src="' + hatchling('egg') + '">' : icon(id)}<span>${name}</span></button>`,
        )
        .join('')}
    </nav>
    <div id="keys"></div>`
  proximity(near)
}
export function proximity(t?: Target) {
  const keys = document.querySelector('#keys')
  if (!keys) return
  keys.innerHTML = t
    ? `<button class="prompt" data-do="interact"><kbd>E</kbd> ${targetName(t)} ${forward}</button>`
    : `<div class="controls"><div class="desktop"><div class="wasd"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div> Move <i></i><kbd>E</kbd> Interact</div><div class="mobile">Tap to walk or interact</div></div>`
}
