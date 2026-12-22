/**
 * What the companion says and asks, on the page. Two small things that live beside the canvas and never over it as a
 * card does: a line for screen readers with whatever the kin is saying now, and a row of three answers when it asks
 * why. The valley goes on behind them. Nothing here pauses the game or takes the walking keys away.
 */
import type { AskRow } from './show'

export interface Telling {
  say: (text: string) => void
  choices: (row: AskRow | null) => void
  /** A key while the row is up. True when it was for the row. */
  key: (e: KeyboardEvent) => boolean
  readonly asking: boolean
}

export function createTelling(root: HTMLElement): Telling {
  const says = document.createElement('div')
  says.id = 'kin-says'
  says.setAttribute('aria-live', 'polite')
  const box = document.createElement('div')
  box.id = 'kin-choices'
  box.hidden = true
  box.setAttribute('role', 'group')
  box.setAttribute('aria-labelledby', 'kin-asks')
  root.append(says, box)
  let now: AskRow | null = null,
    asked = ''
  /** One voice at a time: the page's small chips and notes wait while the kin talks (src/game.css). */
  const quiet = () => document.body.classList.toggle('kin-talking', !!now || !!says.textContent)

  const buttons = () => [...box.querySelectorAll<HTMLButtonElement>('button')]
  /** The answers stand side by side on a wide screen, and one under the other on a phone. */
  const stacked = () => {
    const [a, b] = buttons()
    return !!a && !!b && b.offsetTop > a.offsetTop + 4
  }
  const pick = (i: number) => {
    const row = now
    if (!row || i < 0 || i >= row.choices.length) return
    row.pick(i)
  }
  return {
    say(text) {
      says.textContent = text
      quiet()
    },
    choices(row) {
      const had = box.contains(document.activeElement)
      now = row
      box.replaceChildren()
      box.hidden = !row
      if (!row) {
        // The question goes with its answers.
        if (says.textContent === asked) says.textContent = ''
        quiet()
        if (had) (document.activeElement as HTMLElement | null)?.blur?.()
        return
      }
      const ask = document.createElement('p')
      ask.id = 'kin-asks'
      ask.textContent = row.ask
      const list = document.createElement('div')
      list.className = 'kin-answers'
      row.choices.forEach((text, i) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.dataset.answer = String(i)
        const n = document.createElement('kbd')
        n.textContent = String(i + 1)
        n.setAttribute('aria-hidden', 'true')
        const words = document.createElement('span')
        words.textContent = text
        b.append(n, words)
        b.addEventListener('click', () => pick(i))
        list.append(b)
      })
      box.append(ask, list)
      says.textContent = asked = row.ask
      quiet()
    },
    key(e) {
      if (!now) return false
      const k = e.key.toLowerCase()
      if (['1', '2', '3'].includes(k)) {
        if (!e.repeat) pick(Number(k) - 1)
        return true
      }
      const all = buttons(),
        at = all.indexOf(document.activeElement as HTMLButtonElement)
      // The button's own click answers Enter and Space.
      if ((k === 'enter' || k === ' ') && at >= 0) return e.repeat ? true : false
      // Only the arrows that run along the row move along it. The others, and W A S D, still walk the hero away.
      const down = stacked(),
        step = k === (down ? 'arrowdown' : 'arrowright') ? 1 : k === (down ? 'arrowup' : 'arrowleft') ? -1 : 0
      if (!step || e.repeat) return false
      const to = at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length
      all[to]?.focus({ preventScroll: true })
      return true
    },
    get asking() {
      return !!now
    },
  }
}
