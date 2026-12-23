/**
 * What the companion says and asks, on the page. Two small things that live beside the canvas and never over it as a
 * card does: a line for screen readers with whatever the kin is saying now, and a row of three answers when it asks
 * why. The valley goes on behind them. Nothing here pauses the game or takes the walking keys away.
 */
import type { AskRow } from './show'

export interface Telling {
  say: (text: string) => void
  /** The kin thinks a picture over its head, and waits for the child to come. */
  wonder: (on: boolean) => void
  choices: (row: AskRow | null) => void
  /** A key while the row is up. True when it was for the row. */
  key: (e: KeyboardEvent) => boolean
  readonly asking: boolean
}

/** Milliseconds of silence after which the kin has done talking, and not only finished a sentence. */
const BETWEEN = 400

export function createTelling(root: HTMLElement, /** The kin has just done talking. */ done?: () => void): Telling {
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
    asked = '',
    wondering = false,
    pause = 0
  /** One voice at a time: the page's small chips and notes wait while the kin talks (src/game.css). */
  const quiet = () => {
    const { classList } = document.body
    // What is drawn over the kin's head must not lie under the page's own pictures. The answers are clear of them.
    classList.toggle('kin-showing', wondering || (!now && !!says.textContent))
    // The page's own line waits for a sentence, and is read afterwards. An open question holds up only what comes
    // by itself (src/says.ts): an answer to the child comes up over the choices.
    if (!now && says.textContent) {
      classList.add('kin-talking')
      clearTimeout(pause)
      pause = 0
    } else if (!pause && classList.contains('kin-talking'))
      pause = window.setTimeout(() => {
        pause = 0
        classList.remove('kin-talking')
        done?.()
      }, BETWEEN)
  }

  // How far up the page the answers reach, for what stands on top of them (#says in src/game.css).
  new ResizeObserver(() => {
    if (box.offsetHeight) root.style.setProperty('--answers', `${root.clientHeight - box.offsetTop}px`)
  }).observe(box)

  const buttons = () => [...box.querySelectorAll<HTMLButtonElement>('[data-answer]')]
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
    wonder(on) {
      wondering = on
      quiet()
    },
    choices(row) {
      const had = box.contains(document.activeElement),
        open = !!now
      now = row
      box.replaceChildren()
      box.hidden = !row
      if (!row) {
        // The question goes with its answers.
        if (says.textContent === asked) says.textContent = ''
        quiet()
        // What waited for the question may come up now, unless the kin has more to say: then it comes after that.
        if (open && !document.body.classList.contains('kin-talking')) done?.()
        if (had) (document.activeElement as HTMLElement | null)?.blur?.()
        return
      }
      const ask = document.createElement('p')
      ask.id = 'kin-asks'
      ask.textContent = row.ask
      const later = document.createElement('button')
      later.type = 'button'
      later.className = 'kin-later'
      later.textContent = 'Later'
      later.addEventListener('click', () => row.later())
      const top = document.createElement('div')
      top.className = 'kin-top'
      top.append(ask, later)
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
      box.append(top, list)
      says.textContent = asked = row.ask
      quiet()
    },
    key(e) {
      // Behind a card the child has opened it hears nothing.
      if (!now || !box.checkVisibility()) return false
      const k = e.key.toLowerCase()
      if (k === 'escape') {
        if (!e.repeat) now.later()
        return true
      }
      if (['1', '2', '3'].includes(k)) {
        if (!e.repeat) pick(Number(k) - 1)
        return true
      }
      const all = buttons(),
        at = all.indexOf(document.activeElement as HTMLButtonElement)
      // The button's own click answers Enter and Space.
      if ((k === 'enter' || k === ' ') && box.contains(document.activeElement)) return e.repeat ? true : false
      // Only the arrows that run along the row move along it. The others, and W A S D, still walk the hero away.
      const down = stacked(),
        step = k === (down ? 'arrowdown' : 'arrowright') ? 1 : k === (down ? 'arrowup' : 'arrowleft') ? -1 : 0
      if (!step) return false
      // Held a little too long it still belongs to the row: it moves once, and does not set the hero walking.
      if (e.repeat) return true
      const to = at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length
      all[to]?.focus({ preventScroll: true })
      return true
    },
    get asking() {
      return !!now
    },
  }
}
