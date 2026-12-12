import { balanced, insights, mirrored, pour, pumped, type Tanks } from './learning'
import { aqueduct, lamp, mill, sky } from './trial-art'
import './trials.css'

interface TrialOptions {
  solved: () => void
  sound: (tone: 'tap' | 'learn' | 'miss') => void
  reduced: boolean
  changed?: (
    stage: number,
    values: {
      sails: number
      turns: number
      tanks: number[]
      lights: boolean[]
    },
  ) => void
}

function stepper(name: string) {
  const label = name.toLowerCase()
  const key = name === 'Scoops' ? 'sails' : label
  return `<div class="st-step">
    <button data-step="${key}-down" aria-label="Decrease ${label}">−</button>
    <span>${name} <b data-${key}></b></span>
    <button data-step="${key}-up" aria-label="Increase ${label}">+</button>
  </div>`
}

function valves() {
  const names = ['left', 'middle', 'right']
  return [0, 1]
    .map(
      (i) =>
        `<div class="st-valve">${[i + 1, i]
          .map((from) => {
            const to = from === i ? i + 1 : i
            return `<button data-pour="${from}${to}" aria-label="Pour from ${names[from]} to ${names[to]}">${from < to ? '→' : '←'}</button>`
          })
          .join('')}</div>`,
    )
    .join('')
}

export function renderTrial(root: HTMLElement, i: number, options: TrialOptions): () => void {
  const final = i === 3
  let stage = final ? 0 : i
  let sails = 2
  let turns = 2
  let tanks: Tanks = [7, 4, 1]
  const lights = [true, false, false, true, false]
  const drops = final ? 9 : 12
  let goal = 4
  let won = false
  let tested = final
  const panel = document.createElement('section')
  panel.className = 'st-trial' + (options.reduced ? ' st-still' : '')
  root.replaceChildren(panel)
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!

  function show() {
    const instructions = [
      `Pump ${drops} drops. Each scoop lifts one drop per turn.`,
      `Share ${drops} drops equally. Each arrow moves one drop.`,
      `Light ${goal} lanterns. Make the two sides mirror each other.`,
    ]
    const controls = [stepper('Scoops') + stepper('Turns'), valves(), '']
    panel.innerHTML = `
      ${final ? `<div class="st-progress">Step ${stage + 1} of 3 · ${insights[stage].title}</div>` : ''}
      <p class="st-instruction" tabindex="-1">${instructions[stage]}</p>
      <div class="st-scene">
        ${sky(stage === 2, final && stage === 2)}
        <div class="st-machine">${stage === 1 ? aqueduct() : ''}</div>
        ${stage === 0 ? '<strong class="st-product" aria-live="polite"></strong>' : ''}
        ${stage === 1 ? '<div class="st-levels"><b></b><b></b><b></b></div>' : ''}
        ${
          stage === 2
            ? `<div class="st-lamps">${lights
                .map((_, j) => `<button data-light="${j}" aria-label="Lantern ${j + 1}">${lamp}</button>`)
                .join('')}</div>`
            : ''
        }
      </div>
      ${controls[stage] ? `<div class="st-controls">${controls[stage]}</div>` : ''}
      <div class="st-report" role="status"></div>
      <button data-check>Check</button>`
    update()
  }

  function update() {
    const machine = find('.st-machine')
    let report = ''
    if (stage === 0) {
      machine.innerHTML = mill(sails, turns, tested)
      find('[data-sails]').textContent = String(sails)
      find('[data-turns]').textContent = String(turns)
      find('.st-product').textContent = `${sails} × ${turns} = ${tested ? pumped(sails, turns) : '?'}`
      report = tested ? 'Each row holds one turn’s catch.' : 'Use + or − to run the pump.'
    } else if (stage === 1) {
      machine.querySelectorAll<SVGGElement>('.st-water').forEach((el, j) => {
        el.style.transform = `translateY(${53 - tanks[j] * 6}px)`
      })
      panel.querySelectorAll('.st-levels b').forEach((el, j) => {
        el.textContent = String(tanks[j])
      })
      report = `${tanks.join(' + ')} = ${drops} drops`
    } else {
      panel
        .querySelectorAll('[data-light]')
        .forEach((el, j) => el.setAttribute('aria-pressed', String(lights[j])))
      report = `${lights.filter(Boolean).length} of ${goal} lit · ${mirrored(lights) ? 'Sides match' : 'Sides differ'}`
    }
    find('.st-report').textContent = report
    panel.classList.remove('st-miss')
    options.changed?.(stage, { sails, turns, tanks: [...tanks], lights: [...lights] })
  }

  function miss(message: string) {
    options.sound('miss')
    panel.classList.add('st-miss')
    find('.st-report').textContent = message
  }

  function check() {
    if (won) {
      panel.removeEventListener('click', click)
      options.solved()
      return
    }
    let report = ''
    if (stage === 0) {
      if (!tested) {
        tested = true
        update()
      }
      const total = pumped(sails, turns)
      if (!total.eq(drops)) {
        const delta = drops - total.toNumber()
        if (sails === 1 || turns === 1) return miss('One is too few. Try at least two scoops and two turns.')
        return miss(
          delta > 0
            ? `Still short by ${delta}. Add scoops or turns.`
            : `${-delta} too many. Try fewer scoops or turns.`,
        )
      }
      report = `${sails} scoops × ${turns} turns sent ${total} drops to the tanks.`
      if (final) tanks = [1, total.toNumber() - 3, 2]
    } else if (stage === 1) {
      if (!balanced(tanks, drops)) {
        const high = ['left', 'middle', 'right'][tanks.indexOf(Math.max(...tanks))]
        return miss(`The ${high} tank has extra water. Aim for ${drops} ÷ 3 drops in each.`)
      }
      report = `${drops} drops ÷ 3 tanks = ${tanks[0]} each.`
      if (final) {
        goal = tanks[0]
        report += ' Each tank feeds one row of lights.'
      }
    } else {
      const count = lights.filter(Boolean).length
      if (!mirrored(lights)) {
        return miss(
          lights[0] !== lights[4]
            ? 'Match the two ends. Both can be on or off.'
            : 'Lanterns 2 and 4 must match. Try changing one.',
        )
      }
      if (count !== goal)
        return miss(`${count} lit. Keep the pairs together. The middle light counts as one.`)
      report = final
        ? 'Nine drops, three per tank, three lights per row. The beacon shines!'
        : 'Two matching pairs shine across the village. The middle stays dark.'
    }
    options.sound('learn')
    if (final && stage < 2) {
      stage++
      show()
      find('.st-report').textContent = report
      find('.st-instruction').focus()
    } else {
      won = true
      panel.classList.remove('st-miss')
      panel.classList.add('st-won')
      panel.querySelectorAll<HTMLButtonElement>('button:not([data-check])').forEach((b) => {
        b.disabled = true
      })
      find('.st-report').textContent = report
      find('[data-check]').textContent = 'Meet guardian'
      find('[data-check]').focus()
    }
  }

  function click(e: MouseEvent) {
    const button = (e.target as Element).closest('button')
    if (!button || button.disabled) return
    const data = button.dataset
    if (data.check !== undefined) return check()
    if (won) return
    if (data.step) {
      const delta = data.step.endsWith('up') ? 1 : -1
      const sail = data.step.startsWith('sails')
      const value = (sail ? sails : turns) + delta
      if (value < 1 || value > 6) return miss('Choose a number from 1 to 6.')
      tested = true
      if (sail) sails = value
      else turns = value
    } else if (data.pour) {
      const [from, to] = data.pour.split('').map(Number)
      if (!tanks[from]) return miss('That tank is empty. Pour water into it first.')
      if (tanks[to] === 8) return miss('That tank is full. Pour some water out first.')
      tanks = pour(tanks, from, to)
    } else if (data.light !== undefined) {
      const j = Number(data.light)
      lights[j] = !lights[j]
    } else return
    options.sound('tap')
    update()
  }

  panel.addEventListener('click', click)
  show()
  return () => {
    panel.removeEventListener('click', click)
    panel.remove()
  }
}
