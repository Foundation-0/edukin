import { balanced, insights, mirrored, pour, pumped, type Tanks } from './learning'
import { aqueduct, bead, ferry, lamp, landsAt, mill, pear, sky, wave } from './trial-art'
import './trials.css'

interface TrialOptions {
  solved: () => void
  sound: (tone: 'tap' | 'learn') => void
  /** Rings one pool holding `level` drops. More water, lower note. */
  ring?: (level: number) => void
  /** The `n`th drop lands, counted from 0. */
  drop?: (n: number) => void
  /** Who is waiting at Stormcrown, for the last button. */
  guardian?: string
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

const sides = ['left', 'middle', 'right']
/** How long the notes ring before the pools' answer is read out, ms. */
const LISTEN = 650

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
  return [0, 1]
    .map(
      (i) =>
        `<div class="st-valve">${[i + 1, i]
          .map((from) => {
            const to = from === i ? i + 1 : i
            return `<button data-pour="${from}${to}" aria-label="Pour from ${sides[from]} to ${sides[to]}">${from < to ? '→' : '←'}</button>`
          })
          .join('')}</div>`,
    )
    .join('')
}

/**
 * A repair the child works out by trying it. Nothing here marks a try right or wrong: the pump lifts what it lifts,
 * the pools sound the way they sound, and the ferry answers or stays dark. The line of words says only what happened.
 */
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
  /** The pump has run with these numbers, so the sign may say how much came up. */
  let tested = false
  /** Water is falling or bells are ringing: the controls wait. */
  let busy = false
  const timers = new Set<number>()
  const panel = document.createElement('section')
  panel.className = 'st-trial' + (options.reduced ? ' st-still' : '')
  root.replaceChildren(panel)
  const find = (selector: string) => panel.querySelector<HTMLElement>(selector)!
  const say = (text: string) => (find('.st-report').textContent = text)
  function later(ms: number, then: () => void) {
    const id = window.setTimeout(() => {
      timers.delete(id)
      then()
    }, ms)
    timers.add(id)
  }
  function hold(on: boolean) {
    busy = on
    panel.classList.toggle('st-busy', on)
    // aria-disabled and not disabled, so the keyboard stays on the button that was pressed.
    panel.querySelectorAll('button').forEach((b) => b.setAttribute('aria-disabled', String(on)))
    if (!on && stage === 0) limits()
  }
  /** One scoop and one turn are the fewest, six of each the most. */
  function limits() {
    for (const [key, n] of [
      ['sails', sails],
      ['turns', turns],
    ] as const) {
      find(`[data-step="${key}-down"]`).setAttribute('aria-disabled', String(n <= 1))
      find(`[data-step="${key}-up"]`).setAttribute('aria-disabled', String(n >= 6))
    }
  }

  function show() {
    const instructions = [
      final
        ? `The three tanks need ${drops} drops. Each scoop lifts one drop per turn.`
        : `Give each of the ${drops} pears one drop. Each scoop lifts one drop per turn.`,
      `Share the ${drops} drops until all three pools ring the same note.`,
      final
        ? `Set ${goal} lamps so the row looks the same from both sides.`
        : `Light ${goal} lanterns so the signal looks the same from both sides.`,
    ]
    const controls = [stepper('Scoops') + stepper('Turns'), valves(), '']
    const strips = [
      `<div class="st-strip st-need${final ? ' st-beads' : ''}">${`<i>${final ? bead : pear}</i>`.repeat(drops)}</div>`,
      `<div class="st-strip st-waves">${'<svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path/></svg>'.repeat(3)}</div>`,
      `<div class="st-strip st-far">${ferry}<span class="st-seen" aria-hidden="true"></span></div>`,
    ]
    panel.innerHTML = `
      ${final ? `<div class="st-progress">Step ${stage + 1} of 3 · ${insights[stage].title}</div>` : ''}
      <p class="st-instruction" tabindex="-1">${instructions[stage]}</p>
      <div class="st-scene">
        ${sky(stage === 2, final && stage === 2)}
        <div class="st-machine">${stage === 1 ? aqueduct() : ''}</div>
        ${stage === 0 ? '<strong class="st-product"></strong>' : ''}
        ${stage === 1 ? `<div class="st-levels">${sides.map((_, j) => `<button class="st-pool" data-ring="${j}"><b></b></button>`).join('')}</div>` : ''}
        ${
          stage === 2
            ? `<div class="st-lamps">${lights
                .map((_, j) => `<button data-light="${j}" aria-label="Lantern ${j + 1}">${lamp}</button>`)
                .join('')}</div>`
            : ''
        }
      </div>
      ${strips[stage]}
      ${controls[stage] ? `<div class="st-controls">${controls[stage]}</div>` : ''}
      <div class="st-report" role="status"></div>
      <button data-check>${['Run the pump', 'Ring all three', final ? 'Set the lamps' : 'Send the signal'][stage]}</button>`
    update()
    // The pools are heard before they are touched: one after another, and none the same.
    if (stage === 1) for (const j of [0, 1, 2]) later(350 + j * 380, () => ringPool(j))
  }

  function update() {
    if (stage === 0) {
      find('.st-machine').innerHTML = mill(sails, turns, tested)
      find('[data-sails]').textContent = String(sails)
      find('[data-turns]').textContent = String(turns)
      if (!tested) {
        find('.st-product').textContent = `${sails} × ${turns} = ?`
        dry()
        say(final ? 'Will that be enough?' : 'How many pears will get a drink?')
      }
      limits()
    } else if (stage === 1) {
      panel.querySelectorAll<SVGGElement>('.st-water').forEach((el, j) => {
        el.style.transform = `translateY(${53 - tanks[j] * 6}px)`
      })
      panel.querySelectorAll<HTMLElement>('.st-pool').forEach((el, j) => {
        el.firstElementChild!.textContent = String(tanks[j])
        el.setAttribute('aria-label', `Ring the ${sides[j]} pool, ${tanks[j]} ${tanks[j] === 1 ? 'drop' : 'drops'}`)
      })
      panel.querySelectorAll('.st-waves path').forEach((el, j) => el.setAttribute('d', wave(tanks[j])))
      say(`${tanks.join(' + ')} = ${drops} drops`)
    } else {
      panel
        .querySelectorAll('[data-light]')
        .forEach((el, j) => el.setAttribute('aria-pressed', String(lights[j])))
      find('.st-far').classList.remove('st-answer')
      find('.st-seen').innerHTML = ''
      say(`${lights.filter(Boolean).length} of ${goal} lit`)
    }
    // The island behind the panel shows the pump only once it has been run, or it would give the answer away.
    if (stage > 0 || tested) options.changed?.(stage, { sails, turns, tanks: [...tanks], lights: [...lights] })
  }

  // ---- The pump ---------------------------------------------------------------------------------------------------
  /** The pears (or the tanks' marks) as they were before any water came. */
  function dry() {
    const strip = find('.st-need')
    strip.classList.remove('st-over')
    strip.querySelectorAll('.st-spill').forEach((el) => el.remove())
    strip.querySelectorAll('i').forEach((el) => (el.className = ''))
  }
  function land(n: number) {
    find('.st-product').textContent = `${sails} × ${turns} = ${n + 1}`
    const marks = panel.querySelectorAll('.st-need i:not(.st-spill)')
    if (marks[n]) marks[n].className = 'st-full'
    else if (n - drops < 6) {
      const strip = find('.st-need')
      strip.classList.add('st-over')
      strip.insertAdjacentHTML('beforeend', `<i class="st-spill" style="--at:${n - drops}">${bead}</i>`)
    }
  }
  function run() {
    const total = pumped(sails, turns).toNumber()
    dry()
    tested = true
    update()
    say('')
    if (options.reduced) {
      for (let n = 0; n < total; n++) land(n)
      return poured(total)
    }
    hold(true)
    for (let n = 0; n < total; n++)
      later(landsAt(sails, turns, n), () => {
        land(n)
        options.drop?.(n)
        if (n === total - 1)
          later(260, () => {
            hold(false)
            poured(total)
          })
      })
  }
  function poured(total: number) {
    if (total < drops) {
      const short = drops - total
      panel.querySelectorAll('.st-need i:not(.st-full)').forEach((el) => (el.className = 'st-droop'))
      return say(
        final
          ? `${total} drops came up. The tanks still need ${short} more.`
          : short === 1
            ? 'One pear is still thirsty.'
            : `${short} pears are still thirsty.`,
      )
    }
    if (total > drops) return say(total - drops === 1 ? 'One drop spilled over.' : `${total - drops} drops spilled over.`)
    if (final) tanks = [1, total - 3, 2]
    done(
      final
        ? `${sails} scoops × ${turns} turns lifted ${total} drops into the tanks.`
        : `${sails} scoops × ${turns} turns lifted ${total} drops. Every pear had a drink!`,
    )
  }

  // ---- The pools ----------------------------------------------------------------------------------------------------
  function ringPool(j: number) {
    options.ring?.(tanks[j])
    const strip = panel.querySelectorAll('.st-waves svg')[j]
    const pool = panel.querySelectorAll('.st-pool')[j]
    for (const el of [strip, pool]) {
      if (!el) continue
      el.classList.remove('st-rung')
      void (el as HTMLElement).getBoundingClientRect()
      el.classList.add('st-rung')
    }
  }
  function ringAll() {
    for (const j of [0, 1, 2]) ringPool(j)
    say('')
    hold(true)
    later(options.reduced ? 0 : LISTEN, () => {
      hold(false)
      if (balanced(tanks, drops)) {
        if (final) goal = tanks[0]
        return done(`One clear note! ${drops} drops shared by 3 pools is ${tanks[0]} in each.`)
      }
      const most = Math.max(...tanks),
        least = Math.min(...tanks)
      say(
        tanks.filter((n) => n === most).length === 1
          ? `They wobble. The ${sides[tanks.indexOf(most)]} pool sounds the lowest.`
          : `They wobble. The ${sides[tanks.indexOf(least)]} pool sounds the highest.`,
      )
    })
  }

  // ---- The signal ---------------------------------------------------------------------------------------------------
  function signal() {
    // The ferry is on the far side, so it sees the row the other way round.
    const seen = [...lights].reverse()
    find('.st-seen').innerHTML = 'It sees ' + seen.map((on) => `<i class="${on ? 'on' : ''}"></i>`).join('')
    const far = find('.st-far')
    const count = lights.filter(Boolean).length
    if (!mirrored(lights)) return say('From the ferry, left and right swap. It sees a different signal, so it waits.')
    if (count !== goal) return say(`It looks the same from both sides. The ferry is waiting for ${goal} lights and sees ${count}.`)
    far.querySelectorAll('.st-window').forEach((el, j) => el.classList.toggle('on', lights[j]))
    if (!final) far.classList.add('st-answer')
    done(
      final
        ? 'Nine drops, three in each tank, three lamps in the row. The lighthouse is ready.'
        : 'The same from both sides! The ferry flashes it back.',
    )
  }

  /** The world gave the answer the child was after. On to the next step, or out to see what it did. */
  function done(report: string) {
    options.sound('learn')
    if (final && stage < 2) {
      stage++
      show()
      say(report)
      find('.st-instruction').focus()
      return
    }
    won = true
    panel.classList.add('st-won')
    panel.querySelectorAll<HTMLButtonElement>('button:not([data-check])').forEach((b) => {
      b.disabled = true
    })
    say(report)
    find('[data-check]').textContent = final ? 'Meet ' + (options.guardian ?? 'the guardian') : 'Look!'
    find('[data-check]').focus()
  }

  function click(e: MouseEvent) {
    const button = (e.target as Element).closest('button')
    if (!button || button.disabled || busy || button.getAttribute('aria-disabled') === 'true') return
    const data = button.dataset
    if (data.check !== undefined) {
      if (won) {
        panel.removeEventListener('click', click)
        return options.solved()
      }
      return [run, ringAll, signal][stage]()
    }
    if (won) return
    if (data.ring) return ringPool(Number(data.ring))
    if (data.step) {
      const delta = data.step.endsWith('up') ? 1 : -1
      if (data.step.startsWith('sails')) sails += delta
      else turns += delta
      // New numbers are a new guess: the sign goes back to a question until the pump has run.
      tested = false
      options.sound('tap')
    } else if (data.pour) {
      const [from, to] = data.pour.split('').map(Number)
      if (!tanks[from]) return say(`The ${sides[from]} pool is empty. There is nothing to pour.`)
      if (tanks[to] === 8) return say(`The ${sides[to]} pool is full to the brim.`)
      tanks = pour(tanks, from, to)
      ringPool(from)
      later(120, () => ringPool(to))
    } else if (data.light !== undefined) {
      const j = Number(data.light)
      lights[j] = !lights[j]
      options.sound('tap')
    } else return
    update()
  }

  panel.addEventListener('click', click)
  show()
  return () => {
    for (const id of timers) clearTimeout(id)
    timers.clear()
    panel.removeEventListener('click', click)
    panel.remove()
  }
}
