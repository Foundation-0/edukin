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
    point: [13, 65],
    name: 'Living valley',
    status: 'Playable now',
    id: 'pip',
    plan: 'Walk the valley, where kin come out of what you learn. Each kind appears when you learn something real about it, and then you can meet it in the wild.',
    link: '../valley/',
    label: 'Walk the valley',
  },
  {
    point: [28.5, 85],
    name: 'Evolution ceremony',
    short: 'Evolution',
    status: 'Playable now',
    id: 'ember',
    plan: 'Watch a kin evolve. When you have learned its three lessons and found a pattern in the valley, it changes form in a short ceremony.',
    link: '../valley/',
    label: 'Go to the valley',
  },
  {
    point: [30, 30],
    name: 'Field notes',
    status: 'Playable now',
    id: 'dew',
    plan: 'Open a skill to plan your own experiment and save what you find. Next, add sketches and compare results from different days.',
    link: '../valley/#skills',
    label: 'Open the skill tree',
  },
  {
    point: [69, 27],
    name: 'Skybound',
    status: 'Playable now',
    id: 'luna',
    plan: 'Fly the airship over the sea. You take off through the clouds, steer by hand on real air, dock into the wind and unlock Stormcrown.',
    link: '../valley/#skybound',
    label: 'Fly to Skybound',
  },
  {
    point: [51, 60],
    name: 'Kin moments',
    status: 'In progress',
    id: 'volt',
    plan: 'Moments in the valley come from real weather: a grass fire, a flood and a frost night. You can calm a wild kin in trouble. Not built yet: crossings, friendly contests and a Team page that will show each kin’s temper and what it holds.',
  },
  {
    point: [86.5, 58],
    name: 'Living collection',
    short: 'Collection',
    status: 'In progress',
    id: 'stone',
    plan: 'Your journal connects what you learned. Next, follow a skill like fair testing from a garden to a new place where you can try it again.',
    link: '#collection',
    label: 'Try the preview',
  },
  {
    point: [47, 14],
    name: 'Crafting with kin',
    short: 'Crafting',
    status: 'Later',
    id: 'stone',
    plan: 'Build things with kin from parts in the valley. A water wheel from planks and a stream, or a sundial from a stick and its shadow. A build works only if the science works, and a failed build shows you why.',
  },
  {
    point: [90, 21],
    name: 'Mechakin',
    status: 'Later',
    id: 'volt',
    plan: 'A new land where robot kin live. Mechakin teach how machines work, from levers and gears to circuits, logic and programs. They grow when you learn their subject, like the kin in the valley.',
  },
  {
    point: [74, 84],
    name: 'Training small models',
    short: 'Small models',
    status: 'Later',
    id: 'dew',
    plan: 'Find a small model and teach it. You learn about data, practice and testing. Then you take it to a tournament. Models compete in groups by the kind of device they run on, so a phone can win a fair race.',
  },
  {
    point: [55, 85],
    name: 'Robots and your own kin',
    short: 'Robotics',
    status: 'Later',
    id: 'luna',
    plan: 'Mechakin might one day live in small robots that you build and program, with friendly robot contests. The long goal is a companion of your own, on your own device, that keeps learning how you learn.',
  },
] as const
const phaseClass = { 'Playable now': 'now', 'In progress': 'wip', Later: 'later' } as const

drawAtlas(el<HTMLCanvasElement>('.ocean canvas'))
const pins = stops.map((stop, i) => {
  const button = document.createElement('button')
  button.style.left = stop.point[0] + '%'
  button.style.top = stop.point[1] + '%'
  button.setAttribute('aria-controls', 'stop')
  button.setAttribute('aria-label', i + 1 + '. ' + stop.name + ', ' + stop.status)
  button.innerHTML = '<span>' + (i + 1) + '</span><b>' + ('short' in stop ? stop.short : stop.name) + '</b>'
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
      <div class="status"><span class="phase phase-${phaseClass[stop.status]}">${stop.status}</span> Stop ${selected + 1} of ${stops.length}</div>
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
