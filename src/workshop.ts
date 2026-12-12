import './workshop.css'
import { emblem } from './art/skill-sky'
import { contracts, deliver, loadStation, results } from './contracts'
import { type JobId, jobIds, qualified, level } from './skills'
import { type Game } from './game'
import { paintTrial } from './art/valley-lab'
import { sunlight } from './bean-model'
import { sky, lamp, mill, aqueduct } from './sky/trial-art'
import { pour } from './sky/learning'
import { forward } from './hud'

export function jobBoard(g: Game) {
  return (
    '<p>Help the valley with work you’ve learned to do. Open your skill tree to see how to qualify.</p>' +
    jobIds
      .map((id) => {
        const job = contracts[id],
          ready = qualified(g, id)
        return `<button class="sk-row" data-do="${ready ? 'job:' + id : 'skills:' + id}">
        <img class="pixel" src="${emblem(id)}" alt="">
        <span>${job.title}<small>${job.name} · ${g.contracts?.includes(id) ? 'Complete' : ready ? 'Ready' : 'See skills'}</small></span>${forward}</button>`
      })
      .join('')
  )
}

export function workshop(g: Game, id: JobId, root: HTMLElement, done: () => void, tap: () => void) {
  const job = contracts[id],
    s = loadStation()
  function reward() {
    root.innerHTML = `<div class="contract-stamp"><img class="pixel" src="${emblem(id)}" alt="">
      <h2>${job.title} · Complete</h2></div>
      <p>${job.reward}</p>
      <button class="action" data-do="skills:${id}">Explorer Lv. ${level(g)} · Skill tree</button>
      <button class="action secondary" data-do="jobs">View job board</button>`
  }
  if (g.contracts?.includes(id)) return reward()
  root.innerHTML = `<h2>${job.name}</h2><p>${job.task}</p>
    <div class="st-trial workshop"><div class="st-scene"></div>
      <div class="bench"></div><output role="status"></output></div>
    <button class="action" data-submit>Deliver order</button>
    <details><summary>Ask for a clue</summary><p>${job.help}</p></details>`
  const bench = root.querySelector<HTMLElement>('.bench')!,
    scene = root.querySelector<HTMLElement>('.st-scene')!
  const report = root.querySelector('output')!
  const toggle = (name: string, label: string, on = false) =>
    `<button data-set="${name}" aria-pressed="${on}">${label}</button>`
  const range = (name: string, label: string, min: number, max: number, n: number) =>
    `<label>${label} <input type="range" aria-label="${name}" data-key="${name}" min="${min}" max="${max}" value="${n}"></label>`
  if (id === 'grower') {
    scene.innerHTML = '<canvas class="pixel" width="160" height="66"></canvas>'
    bench.innerHTML =
      range('Light', 'Both beds', 0, 3, s.light) + toggle('0', 'Left CO₂') + toggle('1', 'Right CO₂')
  } else if (id === 'water') {
    scene.innerHTML = sky(false, false) + aqueduct() + '<div class="st-levels"><b></b><b></b><b></b></div>'
    bench.innerHTML = ['01', '10', '12', '21']
      .map((pair, i) => toggle(pair, ['1 → 2', '2 → 1', '2 → 3', '3 → 2'][i]))
      .join('')
  } else if (id === 'mill') {
    bench.innerHTML =
      range('Scoops', 'Scoops', 1, 6, s.scoops) +
      range('Turns', 'Turns', 1, 4, s.turns) +
      toggle('switch', 'Close switch')
  } else
    scene.innerHTML =
      sky(true, true) +
      '<div class="st-lamps">' +
      s.lamps
        .map(
          (on, i) =>
            `<button data-set="${i}" data-light aria-label="Lamp ${i + 1}" aria-pressed="${on}">${lamp}</button>`,
        )
        .join('') +
      '</div>'
  function update() {
    if (id === 'grower') {
      const beds = s.extra.map((extraCO2) => ({ light: s.light, extraCO2 }))
      paintTrial(
        scene.querySelector('canvas')!.getContext('2d')!,
        { left: beds[0], right: beds[1], grown: true, fairTest: true },
        7,
      )
      bench.querySelector('label')!.firstChild!.textContent = sunlight[s.light]
    } else if (id === 'water') {
      scene
        .querySelectorAll<SVGGElement>('.st-water')
        .forEach((el, i) => (el.style.transform = 'translateY(' + (53 - s.tanks[i] * 6) + 'px)'))
      scene.querySelectorAll('b').forEach((el, i) => (el.textContent = String(s.tanks[i])))
    } else if (id === 'mill') {
      scene.innerHTML =
        sky(false, false) +
        mill(s.scoops, s.turns, s.closed) +
        '<i class="job-lamp ' +
        (s.closed ? 'on' : '') +
        '"></i>'
      bench.querySelector('button')!.textContent = s.closed ? 'Open switch' : 'Close switch'
      bench
        .querySelectorAll('label')
        .forEach((el, i) => (el.firstChild!.textContent = i ? 'Turns · ' + s.turns : 'Scoops · ' + s.scoops))
    }
    report.textContent = results(id, s).reading
  }
  root.oninput = (e) => {
    const el = e.target as HTMLInputElement
    if (el.dataset.key === 'Light') s.light = el.valueAsNumber
    if (el.dataset.key === 'Scoops') s.scoops = el.valueAsNumber
    if (el.dataset.key === 'Turns') s.turns = el.valueAsNumber
    update()
  }
  root.onclick = (e) => {
    const b = (e.target as Element).closest('button')
    if (!b) return
    const key = b.dataset.set
    if (key !== undefined) {
      tap()
      let selected = false
      if (id === 'grower') selected = s.extra[+key] = !s.extra[+key]
      if (id === 'water') s.tanks = pour(s.tanks, +key[0], +key[1])
      if (id === 'mill') selected = s.closed = !s.closed
      if (id === 'beacon') selected = s.lamps[+key] = !s.lamps[+key]
      b.setAttribute('aria-pressed', String(selected))
      update()
    } else if (b.hasAttribute('data-submit')) {
      if (deliver(g, id, s)) {
        done()
        reward()
      } else {
        tap()
        report.textContent = job.help
      }
    }
  }
  update()
}
