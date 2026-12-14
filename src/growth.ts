import './growth.css'
import { Check, LockKeyhole, ChevronLeft, ChevronRight } from 'lucide'
import { svg } from './hud'
import { emblem, nightGarden } from './art/skill-sky'
import { explorer } from './art/village'
import { portrait, icon } from './art/icons'
import { hatchling } from './art/hatchlings'
import { originArt } from './art/origin-art'
import { skyBeast } from './art/sky-beasts'
import { canEncounter, howToMeet, ids, species, type Id, type Game } from './game'
import { recipes } from './breeding'
import { discoveries, origins } from './origin-rules'
import { projects } from './projects'
import { practiceDetail } from './practice'
import { lessons } from './lessons'
import { islands } from './sky/encounter'
import {
  evidence,
  level,
  livingCount,
  fieldIdeas,
  jobIds,
  jobNeeds,
  paths,
  qualified,
  trades,
  skyIdeas,
  type Practice,
} from './skills'
import { contracts } from './contracts'

const rewards = {
  observation: 'Raise your catch limit by 5 percentage points.',
  testing: 'Block 1 more damage with a shield.',
  prediction: 'Heal 4 more HP per berry.',
}
const gardenIdeas: Record<string, Practice> = {
  sunpetal: [
    'biology',
    'Plant researcher',
    'Draw two ways sunlight affects a leaf. Which one gives it energy to make sugars?',
  ],
  bloom: [
    'ecology',
    'Soil technician',
    'Compare how a drop of water spreads on soil and on a tile. Draw the path it follows.',
  ],
  lava: [
    'earth_atmospheric',
    'Volcanologist',
    'Use a photo of a lava flow to draw the boundary between solid rock and liquid lava.',
  ],
  pulse: [
    'electronics_circuits',
    'Electronics designer',
    'Draw a circuit with two switches in series. List which settings let a light flash.',
  ],
  grove: [
    'chemistry',
    'Materials scientist',
    'Make a paper chain to model cellulose. Mark the repeating units and the links between them.',
  ],
}
const originIdeas: Record<string, Practice> = {
  star: [
    'astronomy',
    'Astronomer',
    'Compare telescope pictures of a cold gas cloud and a young star. Which clues suggest a star is forming?',
  ],
  magnet: [
    'physics',
    'Materials scientist',
    'Draw the tiny magnetic regions of iron before and after they line up.',
  ],
  spark: [
    'physics',
    'Weather researcher',
    'Sketch how a lightning flash crosses an air gap. Find out what lets charge move through the air.',
  ],
  fire: [
    'chemistry',
    'Fire investigator',
    'Draw the fire triangle. Explain which side disappears when a candle runs out of wax.',
  ],
  melt: [
    'materials_science',
    'Metallurgist',
    'Compare melting points of iron and aluminum. Put both on a temperature scale.',
  ],
  magma: [
    'earth_atmospheric',
    'Geologist',
    'Draw a cross section of a volcano and label where magma becomes lava.',
  ],
}
declare const __METAMAP_SKILL_NAMES__: readonly (readonly [id: string, name: string])[]
const skills = new Map(__METAMAP_SKILL_NAMES__)
const image = (src: string) => `<img class="pixel" src="${src}" alt="">`
const pages = ['Jobs', 'Fieldwork', 'Garden', 'Origins', 'Sky'] as const
type Node = {
  id: string
  title: string
  art: string
  practice: Practice
  benefit: string
  needs: string[]
  action: string
  label: string
  done: boolean
  ready: boolean
}
type Place = [id: string, x: number, y: number, caption?: string]

function tree(g: Game) {
  const marks = evidence(g)
  const nodes = new Map<string, Node>()
  function add(
    id: string,
    title: string,
    art: string,
    practice: Practice,
    benefit: string,
    action: string,
    label: string,
    needs: string[] = [],
    done = marks.has(id),
  ) {
    const ready = needs.every((key) => nodes.get(key)?.done)
    nodes.set(id, { id, title, art, practice, benefit, needs, action, label, done, ready })
  }
  for (const id of ids) {
    const m = g.team.find((m) => m.id === id)
    const name = species[id].name
    lessons[id].forEach((lesson, i) => {
      const canFind = !g.curiosity && canEncounter(g, id)
      const benefit =
        (!m ? howToMeet(g, id) + ' ' : '') +
        name +
        ' learns ' +
        species[id].moves[i + 1] +
        '. ' +
        lesson.clue
      add(
        id + (i + 1),
        lesson.title,
        portrait(m ?? { id }),
        paths[id][i],
        benefit,
        m ? 'study:' + id + ':' + i + ':skills' : canFind ? 'find:' + id : g.curiosity ? 'fieldbook:companions' : 'map',
        m ? (m.mastery > i ? 'Review with ' : 'Study with ') + name : canFind ? 'Find ' + name : g.curiosity ? 'Open field book' : 'Open map',
        i ? [id + i] : [],
      )
    })
  }
  for (const p of projects)
    add(
      'field-' + p.id,
      p.title,
      icon('marker'),
      fieldIdeas[p.id],
      rewards[p.skill] + ' ' + p.story,
      'project:' + p.id,
      'Open project',
      p.needs.map((n) => n.id + n.lesson),
    )
  for (const r of recipes)
    add(
      r.id,
      r.name,
      image(hatchling(r.id)),
      gardenIdeas[r.id],
      r.perk + '. ' + r.question,
      'garden',
      'Open Breeding Garden',
      r.parents.map((p) => (ids.includes(p as Id) ? p + '1' : p)),
    )
  for (const d of discoveries)
    add(
      d.id,
      origins[d.id].concept,
      image(originArt(d.id)),
      originIdeas[d.id],
      'Pair ' +
        d.pair.map((p) => origins[p].name).join(' and ') +
        ' to find ' +
        origins[d.id].name +
        '. Discover all six to carry a seventh orb.',
      'origins',
      'Open Origins',
      d.pair.filter((p) => nodes.has(p)),
    )
  add(
    'orbs',
    'Orb pouch',
    icon('orb'),
    [
      'systems_thinking',
      'Science educator',
      'Make a chart of all six discoveries. Explain why a spark can lead to a flame but a magnet cannot replace the fuel.',
    ],
    'Carry seven orbs when you rest at the cottage.',
    'origins',
    'Open Origins',
    discoveries.map((d) => d.id),
    discoveries.every((d) => marks.has(d.id)),
  )
  for (const [i, island] of islands.entries()) {
    const art = image(skyBeast(i, false, 0).toDataURL())
    add(
      'sky' + i,
      island.name,
      art,
      skyIdeas[i],
      island.clue + ' to challenge ' + island.species + '.',
      'sky',
      'Fly to Skybound',
      i === 3 ? ['crew0', 'crew1', 'crew2'] : [],
    )
    add(
      'crew' + i,
      island.species,
      art,
      skyIdeas[i],
      'Ring the bell in battle to recruit ' + island.species + ' and use ' + island.skill + '.',
      'sky',
      'Fly to Skybound',
      ['sky' + i],
      !!g.sky?.crew.includes(i),
    )
  }
  add(
    'beans',
    'Twin bean beds',
    icon('leaf'),
    paths.pip[1],
    'Grow the two beds for seven days. Change only the light or only the carbon dioxide.',
    'goto:beans',
    'Visit bean beds',
  )
  for (const id of jobIds) {
    const art = image(emblem(id))
    const done = marks.has('work-' + id)
    const job = contracts[id]
    const benefit = done ? job.reward : 'Finish “' + job.name + '” for this reward. ' + job.reward
    add(
      id,
      job.title,
      art,
      trades[id],
      benefit,
      'job:' + id,
      done ? 'View contract' : 'Start contract',
      jobNeeds[id],
      qualified(g, id),
    )
    add(
      'work-' + id,
      job.title + ' contract',
      icon(done ? 'star' : 'guide'),
      trades[id],
      done ? job.reward : job.task,
      'job:' + id,
      done ? 'View contract' : 'Start contract',
      [id],
      done,
    )
  }
  return nodes
}

function layout(page: number, project: number): Place[] {
  if (page === 0)
    return [
      ['pip1', 10, 11, 'Leaf'],
      ['beans', 23, 11, 'Beds'],
      ['dew1', 43, 11, 'Water'],
      ['sky1', 57, 11, 'Pools'],
      ['volt1', 77, 11, 'Loop'],
      ['sky0', 90, 11, 'Mill'],
      ['grower', 17, 36],
      ['water', 50, 36],
      ['mill', 83, 36],
      ['work-grower', 17, 61, 'Contract'],
      ['work-water', 50, 61, 'Contract'],
      ['work-mill', 83, 61, 'Contract'],
      ['beacon', 50, 86],
      ['sky3', 83, 86],
    ]
  if (page === 1) {
    const p = projects[project]
    const places: Place[] = []
    for (const i of [1, 2, 3])
      for (const [k, n] of p.needs.entries()) places.push([n.id + i, k ? 75 : 25, i * 24 - 12])
    places.push(['field-' + p.id, 50, 86])
    return places
  }
  if (page === 2)
    return [
      ['dew1', 9, 16, 'Rain'],
      ['pip1', 25, 16, 'Leaf'],
      ['ember1', 42, 16, 'Heat'],
      ['stone1', 58, 16, 'Rock'],
      ['volt1', 75, 16, 'Loop'],
      ['luna1', 91, 16, 'Time'],
      ['bloom', 15, 49],
      ['sunpetal', 37, 49],
      ['lava', 60, 49],
      ['pulse', 84, 49],
      ['grove', 38, 82],
    ]
  if (page === 3)
    return [
      ['star', 18, 12],
      ['spark', 50, 12],
      ['magma', 82, 12],
      ['magnet', 18, 37, 'Magnet'],
      ['fire', 50, 37],
      ['melt', 50, 62],
      ['orbs', 50, 86],
    ]
  return [
    ['sky0', 17, 12, 'Windmill'],
    ['sky1', 50, 12],
    ['sky2', 83, 12, 'Lanterns'],
    ['crew0', 17, 37],
    ['crew1', 50, 37],
    ['crew2', 83, 37],
    ['sky3', 50, 62],
    ['crew3', 50, 86],
  ]
}

export function renderGrowth(root: HTMLElement, g: Game) {
  const nodes = tree(g)
  const marks = evidence(g)
  let page = 0,
    project = 0
  const total = Array.from(nodes.values()).filter(
    (n) => !jobIds.some((id) => id === n.id) && !n.id.startsWith('crew') && n.id !== 'orbs',
  ).length
  const jobs = jobIds.filter((id) => nodes.get(id)!.done)
  const milestones = Array.from(nodes.values()).filter(
    (n) => n.done && !jobIds.some((id) => id === n.id) && !n.id.startsWith('crew') && n.id !== 'orbs',
  ).length
  const found = livingCount(g)
  root.innerHTML = `<div class="gt-profile">${image(explorer('down', 0).toDataURL())}
    <div>Explorer Lv. ${level(g)}<small>${milestones} / ${total} milestones${found ? ` · ${found} field discoveries` : ''}</small></div>
    <meter min="0" max="${total}" value="${milestones}" aria-label="Explorer milestones"></meter>
    <button data-do="connections">Connections ${svg(ChevronRight, 16)}</button></div>
    <nav class="gt-pages" aria-label="Skill paths">${pages.map((name, i) => `<button data-page="${i}">${name}</button>`).join('')}</nav>
    <div class="gt-split"><div class="gt-chart"><div class="gt-band"></div><div class="gt-map"></div></div>
    <section class="gt-note" aria-live="polite"></section></div>`
  const chart = root.querySelector<HTMLElement>('.gt-map')!
  const note = root.querySelector<HTMLElement>('.gt-note')!
  const band = root.querySelector<HTMLElement>('.gt-band')!
  chart.style.backgroundImage = 'url(' + nightGarden() + ')'
  function detail(id: string) {
    const n = nodes.get(id)!
    chart
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.node === id)))
    const requirements = n.needs.map((key) => nodes.get(key)!)
    let target = n
    while (!target.ready) target = target.needs.map((key) => nodes.get(key)!).find((x) => !x.done)!
    const [skill, career, idea] = n.practice
    const earned = Array.from(nodes.values()).filter((s) => marks.has(s.id) && s.practice[0] === skill)
    const isJob = jobIds.some((j) => j === id)
    const status =
      isJob && n.done
        ? marks.has('work-' + id)
          ? 'Contract complete'
          : 'Job unlocked'
        : n.done
          ? 'Complete'
          : n.ready
            ? 'Ready'
            : 'Locked'
    note.innerHTML = `<div class="gt-head">${n.art}<div><small>${status}</small><h2>${n.title}</h2></div><button class="gt-back">↑ Tree</button></div>
      <p>${n.benefit}</p>
      ${requirements.length ? `<div class="gt-needs">${requirements.map((r) => `<button data-inspect="${r.id}" aria-label="${r.title}, ${r.done ? 'complete' : 'needed'}">${r.done ? svg(Check, 16) : '○'} ${r.title}</button>`).join('')}</div>` : ''}
      <button class="action" data-do="${target.action}">${target === n ? '' : 'Next · '}${target.label}</button>
      <div class="gt-life"><small>Beyond the valley</small>
        <h2>${skills.get(skill)}</h2>
        ${earned.length ? `<p class="gt-proof">Practiced in ${earned.map((s) => s.title).join(' · ')}</p>` : ''}
        <p>${idea}</p>
        <button class="gt-write" data-do="note:${id.replace('work-', '')}">Open field notebook ${svg(ChevronRight, 15)}</button>
        <p class="gt-career">Career to explore · ${career}</p>
        <small>Game progress tracks practice. Real jobs have their own training requirements.</small>
      </div>`
    const write = note.querySelector<HTMLButtonElement>('.gt-write')!
    write.dataset.idea = idea
    write.dataset.topic = skills.get(skill)!
    const practice = practiceDetail(g, id)
    if (practice) {
      const progress = document.createElement('p')
      progress.className = 'gt-application'
      const label = document.createElement('strong')
      label.textContent = `Applied in battle · ${practice.applied}/2`
      progress.append(label)
      if (practice.next) {
        const next = document.createElement('span')
        next.textContent = `Next · ${practice.next}`
        progress.append(next)
      }
      note.querySelector('.action')!.before(progress)
    }
  }
  function draw() {
    const places = layout(page, project)
    root
      .querySelectorAll<HTMLButtonElement>('[data-page]')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(page === i)))
    const p = projects[project]
    band.innerHTML =
      page === 1
        ? `<button data-dir="-1" aria-label="Previous project">${svg(ChevronLeft, 20)}</button>${p.title} · ${project + 1}/${projects.length}<button data-dir="1" aria-label="Next project">${svg(ChevronRight, 20)}</button>`
        : [
            `${jobs.length}/4 jobs open · Pick a badge`,
            '',
            'Hatch two families to meet Caldera',
            'Find six to carry another orb',
            'Recruit three to reach Stormcrown',
          ][page]
    let links = '',
      buttons = ''
    for (const [id, x, y, label] of places) {
      const n = nodes.get(id)!
      for (const key of n.needs) {
        const source = places.find((s) => s[0] === key)
        if (!source) continue
        const [, a, b] = source
        if (id === 'orbs' && ['spark', 'fire'].includes(key)) continue
        const d =
          id === 'orbs' && key === 'star'
            ? 'M18 12 H5 V74 H50 V86'
            : page === 1 && id.startsWith('field-')
              ? `M${a} ${b} H${a < 50 ? 42 : 58} V${y} H${x}`
              : `M${a} ${b} V${(b + y) / 2} H${x} V${y}`
        links += `<path d="${d}" class="${nodes.get(key)!.done ? 'lit' : ''}"/>`
      }
      const state = n.done ? 'earned' : n.ready ? 'ready' : 'locked'
      buttons += `<button class="gt-node ${state}" data-node="${id}" aria-pressed="false" aria-label="${n.title}, ${state}" style="inset:${y}% auto auto ${x}%">
        ${n.art}<i>${n.done ? svg(Check, 13) : n.ready ? '!' : svg(LockKeyhole, 11)}</i><span>${label ?? n.title}</span></button>`
    }
    chart.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${links}</svg>${buttons}`
    const next = jobs.find((j) => !marks.has('work-' + j))
    detail(
      [next ?? (jobs.length === 3 ? 'beacon' : 'grower'), 'field-' + p.id, 'grove', 'spark', 'sky3'][page],
    )
  }
  root.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button')
    if (!b) return
    const { node, inspect, page: tab, dir } = b.dataset
    if (b.classList.contains('gt-back')) {
      const target =
        chart.querySelector<HTMLButtonElement>('[aria-pressed=true]') ?? chart.querySelector('button')!
      target.focus({ preventScroll: true })
      chart.scrollIntoView({ block: 'center' })
    } else if (tab || dir) {
      if (tab) page = +tab
      if (dir) project = (project + Number(dir) + projects.length) % projects.length
      draw()
      if (dir) band.querySelector<HTMLButtonElement>('[data-dir="' + dir + '"]')?.focus()
    } else if (node || inspect) {
      detail((node ?? inspect)!)
      if (inspect) note.querySelector<HTMLButtonElement>('.action')!.focus({ preventScroll: true })
      if (window.matchMedia('(max-width: 740px)').matches) {
        note.querySelector<HTMLButtonElement>('.gt-back')!.focus({ preventScroll: true })
        note.scrollIntoView({ block: 'start' })
      }
    }
  }
  draw()
}
