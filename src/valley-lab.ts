import './valley-lab.css'
import { portrait } from './art/icons'
import { paintTrial } from './art/valley-lab'
import { comparison, freshBeds, growWeek, observe, sunlight, type BeanBeds } from './bean-model'
import { shownName, type Game } from './game'
import { closeIcon } from './hud'
import { lessons } from './lessons'

const sides = ['left', 'right'] as const

function guidance(beds: BeanBeds, mastery: number) {
  const factor = comparison(beds)
  if (!beds.grown) {
    if (mastery >= 2 && factor === 'both')
      return 'Two things differ. Match the air or the light to test just one.'
    if (mastery >= 2 && factor !== 'neither')
      return `A fair test of ${factor}. Which plant will grow more leaves?`
    return 'Slide one shade. Which seedling will grow more leaves?'
  }
  if (factor === 'neither') return 'The twins grew alike. Try changing the light on one side.'
  if (factor === 'both')
    return mastery >= 2
      ? 'Light and carbon dioxide both changed. Match one to find out what the other does.'
      : 'Try the same air in both beds. Does the light make a difference?'
  const a = observe(beds.left, 7).sugar
  const b = observe(beds.right, 7).sugar
  if (mastery === 0)
    return a === b
      ? 'A tie! Try full sun on both and give just one extra carbon dioxide.'
      : `The ${a > b ? 'left' : 'right'} plant grew more leaves. Swap the settings to see if that changes.`
  if (a === b) {
    if (factor === 'light')
      return mastery >= 3
        ? 'More light stopped helping. Carbon dioxide limited sugar production in full sun. Add extra CO₂ to both beds.'
        : 'More light, same sugar. Try adding extra carbon dioxide to both beds.'
    return 'Extra carbon dioxide made no difference. Try full sun on both beds.'
  }
  return factor === 'light'
    ? 'Both plants had the same air and water. The one in brighter light made more sugar.'
    : 'In full sun, the leaves used the extra carbon dioxide to make more sugar.'
}

export function openBeanBeds(panel: HTMLElement, g: Game) {
  const found = g.team.find((m) => m.id === 'pip')
  if (!found) {
    // Spriglet has not come out yet: the beds are there, but nobody to read them with.
    panel.setAttribute('aria-label', 'Twin bean beds')
    panel.innerHTML = `<header class="panel-title"><h1>Twin bean beds</h1>
      <button data-do="close" aria-label="Close">${closeIcon}</button></header>
      <div class="panel-body"><p>Two little beds with bean seedlings in them. They look like a fair race.</p>
      <p>Someone who loves growing things could read them with you. Look closely at the plants in the valley and see who comes out.</p>
      <button class="action" data-do="close">Keep exploring</button></div>`
    return
  }
  const pip = found
  const mastery = pip.mastery
  let beds = g.beds ?? freshBeds()
  let timer = 0
  panel.setAttribute('aria-label', 'Twin bean beds')
  panel.innerHTML = `<header class="panel-title">${portrait(pip)}<h1>Twin bean beds</h1>
    <button data-do="close" aria-label="Close">${closeIcon}</button></header>
    <div class="panel-body">
    <p>Two fresh seedlings and equal water for every test.</p>
    <canvas width="160" height="66" aria-hidden="true"></canvas>
    <div class="bean-pair">${sides
      .map(
        (side) => `
      <div class="bean-bed">
        <label for="sun-${side}">${side === 'left' ? 'Left' : 'Right'} · <span></span></label>
        <input type="range" min="0" max="3" id="sun-${side}" aria-label="${side} light">
        <button type="button" aria-label="${side} extra carbon dioxide"></button>
        <div class="bean-reading"></div>
      </div>`,
      )
      .join('')}</div>
    <button class="action bean-run">Grow for 7 days</button>
    <div aria-live="polite" class="bean-result"></div>
    <div class="bean-note">In this model, every 3 sugar units grow one new leaf. CO₂ means carbon dioxide.
    <div>${mastery < 3 ? `<button data-do="study:pip:${mastery}:beans">Study · ${lessons.pip[mastery].title}</button>` : ''}
    <button data-do="skills">View skills</button></div></div>
    </div>`
  const ctx = panel.querySelector('canvas')!.getContext('2d')!
  const result = panel.querySelector<HTMLElement>('.bean-result')!
  const plots = panel.querySelectorAll<HTMLElement>('.bean-bed')
  function show(day: number) {
    paintTrial(ctx, beds, day)
    sides.forEach((side, i) => {
      const bed = beds[side]
      const plot = plots[i]
      const range = plot.querySelector('input')!
      const air = plot.querySelector('button')!
      range.value = String(bed.light)
      range.setAttribute('aria-valuetext', sunlight[bed.light])
      plot.querySelector('span')!.textContent = sunlight[bed.light]
      air.setAttribute('aria-pressed', String(bed.extraCO2))
      air.textContent = bed.extraCO2 ? 'Extra CO₂' : 'Normal air'
      const { newLeaves, sugar, limit } = observe(bed, day)
      plot.querySelector('.bean-reading')!.innerHTML =
        `+${newLeaves} ${newLeaves === 1 ? 'leaf' : 'leaves'}` +
        (mastery >= 1 ? ` · ${sugar} sugar` : '') +
        (mastery >= 3 ? `<br>Limit · ${limit}` : '')
    })
    if (day === 7 || day === 0) {
      const badge =
        mastery >= 2 && beds.grown && ['light', 'carbon dioxide'].includes(comparison(beds))
          ? 'Fair test of ' + comparison(beds)
          : shownName(pip)
      result.innerHTML = `<b>${badge}</b> · ${guidance(beds, mastery)}`
    }
  }
  sides.forEach((side, i) => {
    const plot = plots[i]
    const range = plot.querySelector('input')!
    const change = (input: { light: number } | { extraCO2: boolean }) => {
      clearTimeout(timer)
      g.beds = beds = { ...beds, [side]: { ...beds[side], ...input }, grown: false }
      show(0)
    }
    range.oninput = () => change({ light: range.valueAsNumber })
    plot.querySelector('button')!.onclick = () => change({ extraCO2: !beds[side].extraCO2 })
  })
  panel.querySelector<HTMLButtonElement>('.bean-run')!.onclick = () => {
    clearTimeout(timer)
    g.beds = beds = growWeek(beds)
    function tick(day: number) {
      if (!panel.isConnected) return
      show(day)
      if (day < 7) {
        result.textContent = 'Day ' + day + ' of 7'
        timer = window.setTimeout(() => tick(day + 1), 155)
      }
    }
    tick(document.documentElement.classList.contains('quiet') ? 7 : 1)
  }
  show(beds.grown ? 7 : 0)
}
