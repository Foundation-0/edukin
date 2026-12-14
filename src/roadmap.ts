import './roadmap.css'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  createElement,
  type IconNode,
} from 'lucide'
import { drawAtlas } from './art/atlas'
import { icon, portrait, portraitSrc } from './art/icons'
import { type Id, species } from './game'
import { ORIGINS_ON } from './flags'

const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const glyph = (node: IconNode, size = 22) =>
  createElement(node, { width: size, height: size, 'stroke-width': 3, 'aria-hidden': 'true' }).outerHTML
el<HTMLLinkElement>('link[rel=icon]').href = portraitSrc({ id: 'pip' })
el('.brand').insertAdjacentHTML('afterbegin', portrait({ id: 'pip' }))
el('.top .play').insertAdjacentHTML('afterbegin', glyph(Play, 18))
el('footer a').insertAdjacentHTML('afterbegin', glyph(ArrowLeft, 18))
el('#prev').innerHTML = glyph(ChevronLeft, 26)
el('#next').innerHTML = glyph(ChevronRight, 26)

const stops = [
  {
    point: [13, 67],
    name: 'Sunleaf Valley',
    status: 'Playable now',
    id: 'pip',
    plan: 'Find six wild companions, unlock moves in 18 lessons and breed five hatchlings. ' +
      (ORIGINS_ON
        ? 'In Origins, discover how an electric field can lead to a spark, a fire and even molten iron.'
        : 'The Origins story, from an electric field to a spark, a fire and molten iron, is on hold for now.'),
    link: ORIGINS_ON ? '../#origins' : '../#breeding',
    label: ORIGINS_ON ? 'Try Origins' : 'Visit the garden',
  },
  {
    point: [30, 31],
    name: 'Field notes',
    status: 'Playable now',
    id: 'ember',
    plan: 'Open a skill to plan your own experiment and save your findings. Complete contracts for the valley. Next, add sketches and compare results from different days.',
    link: '../#skills',
    label: 'Open the skill tree',
  },
  {
    point: [51, 61],
    name: 'Team trials',
    status: 'Planned',
    id: 'volt',
    plan: 'Train hatchlings to lead battles. Pick a team and design a test. Can you use Spriglet’s trick for comparing plants to find out why a magnetic crane won’t lift a seed packet?',
  },
  {
    point: [69, 28],
    name: 'New shores',
    status: 'Playable now',
    id: 'luna',
    plan: 'Pilot an airship, repair four islands and befriend their guardians. Next, steer the night ferry using tide charts and follow Starbud from a protostar to a shining star.',
    link: '../#skybound',
    label: 'Fly to Skybound',
  },
  {
    point: [86.5, 59],
    name: 'Living collection',
    status: 'In progress',
    id: 'dew',
    plan: 'Your journal connects parents, discoveries and projects. Next, trace a skill like fair testing from a garden to a crane, then find a new place to try it.',
    link: '#collection',
    label: 'Try the preview',
  },
] as const

drawAtlas(el<HTMLCanvasElement>('.ocean canvas'))
const pins = stops.map((stop, i) => {
  const button = document.createElement('button')
  button.style.left = stop.point[0] + '%'
  button.style.top = stop.point[1] + '%'
  button.setAttribute('aria-controls', 'stop')
  button.setAttribute('aria-label', i + 1 + '. ' + stop.name + ', ' + stop.status)
  button.innerHTML = '<span>' + (i + 1) + '</span><b>' + stop.name + '</b>'
  button.onclick = () => choose(i)
  button.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      choose(i + (e.key === 'ArrowLeft' ? -1 : 1))
      pins[selected].focus()
    }
  }
  el('#islands').append(button)
  return button
})
let selected = 0
function choose(index: number) {
  selected = (index + stops.length) % stops.length
  const stop = stops[selected]
  pins.forEach((p, i) => p.setAttribute('aria-pressed', String(i === selected)))
  el('#stop').innerHTML = `
    <div class="character">${portrait({ id: stop.id })}</div>
    <div>
      <div class="status"><span class="phase phase-${selected}">${stop.status}</span> Stop ${selected + 1} of ${stops.length}</div>
      <h2>${stop.name}</h2>
      <p>${stop.plan}</p>
      ${'link' in stop ? '<a href="' + stop.link + '">' + stop.label + glyph(ArrowRight, 17) + '</a>' : ''}
    </div>`
}
el('#prev').onclick = () => choose(selected - 1)
el('#next').onclick = () => choose(selected + 1)
choose(0)

// This is a sample story, independent of player data. It never reads or writes a save.
const memories = [
  {
    name: 'A leaf in the light',
    topic: 'Botany',
    body: 'Spriglet learned Twin Leaves. You learned how to test what light does to plants. Give two matching plants the same water and change only the light.',
    action: 'Add Sunbeam Nursery',
  },
  {
    name: 'A warm stone shelf',
    topic: 'Botany + heat',
    body: 'Cindrift joined Spriglet at the nursery. You put the beans in the light and chose a wooden stand to slow the heat from below. The two lessons now share a branch.',
    action: 'Add Harvest Lift',
  },
  {
    name: 'One idea, two experiments',
    topic: 'Botany + magnetism',
    body: 'Zipfinch needs to test a magnetic crane. You keep the packet and distance the same, then switch the current on and off. The fair test you learned with Spriglet works here, too.',
    action: 'Grow it again',
  },
]
function node(id: Id, kind: string, label: string) {
  return `<div class="node ${kind}"><span>${portrait({ id })}</span><b>${species[id].name}</b><small>${label}</small></div>`
}
function showMemory(index: number) {
  const m = memories[index]
  el('.connections').innerHTML = `<svg viewBox="0 0 300 180" preserveAspectRatio="none">
    ${index >= 1 ? '<path d="M150 130 V88 Q150 75 137 75 H72 Q60 75 60 60 V35"/>' : ''}
    ${index === 2 ? '<path d="M150 130 V88 Q150 75 163 75 H228 Q240 75 240 60 V35"/>' : ''}
    </svg>
    ${node('pip', index ? 'root' : 'seed', 'Fair tests')}
    ${index >= 1 ? node('ember', 'left', 'Heat transfer') : ''}
    ${index === 2 ? node('volt', 'right', 'Magnetism') : ''}
    ${index === 0 ? icon('leaf', 'sprout') : icon('star', 'sprout')}`
  el('#memory').innerHTML = `<span class="kicker">${m.topic}</span><h3>${m.name}</h3><p>${m.body}</p>`
  el('#grow').innerHTML = m.action + glyph(index === 2 ? RotateCcw : ArrowRight, 20)
  el('#grow').onclick = () => showMemory((index + 1) % memories.length)
}
showMemory(0)
