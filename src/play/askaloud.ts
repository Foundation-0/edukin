/**
 * A kin asks its question where it sits: a speech bubble over its head, in the valley, with the world still going.
 * "Let's look" takes the child to the thing itself. Walking off, "Later" or a long wait lets the question go, and it
 * drifts into the field book as a scrap of paper, where it stays until the child can answer it.
 *
 * This file only draws and listens. What the question is, and where it can be tried, is decided in curiosity/asks.ts.
 */
import './askaloud.css'
import type { ScreenPoint } from './celebrate'

export interface AskOptions {
  /** The kin's name. */
  name: string
  /** Its question. */
  text: string
  /** A quiet line under the question when it cannot be tried just now, or what is needed first. */
  note?: string
  /** What the main button says and does. Without one there is only "Later". */
  go?: { label: string; run(): void }
  /** The top of the kin's head on screen, now. */
  head(): ScreenPoint
  /** False when something else has the screen: the bubble hides until it is free. */
  free(): boolean
  /** False once the child has walked away from it. */
  near(): boolean
  /** The question was let go without being tried. */
  later(from: ScreenPoint): void
}

/** Left alone this long, it goes to the book by itself. Long enough to read twice, and it never blocks the world. */
const WAIT_MS = 60000
/** The key press that asked is not also the one that answers. */
const GUARD_MS = 350
/** Room kept clear at the top for the place name and the buttons. */
const TOP = 172
const EDGE = 10

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
let shut: (() => void) | undefined

/** Puts away a bubble that is up, saying nothing. */
export const hushAsk = () => shut?.()

export function askAloud(host: HTMLElement, o: AskOptions): void {
  shut?.()
  const el = document.createElement('section')
  el.className = 'ask'
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', `${o.name} wonders`)
  el.innerHTML = `<p class="ask-text" role="status"></p><div class="ask-do">${
    o.go ? `<button type="button" class="ask-go">${esc(o.go.label)}</button>` : ''
  }<button type="button" class="ask-later">Later</button></div><i class="ask-tail" aria-hidden="true"></i>`
  host.append(el)
  // Filled after it is on the page, so a screen reader hears it arrive.
  el.querySelector('.ask-text')!.innerHTML = `<b>${esc(o.name)} wonders</b> ${esc(o.text)}${o.note ? `<small>${esc(o.note)}</small>` : ''}`
  const born = performance.now()
  let raf = 0
  const end = () => {
    cancelAnimationFrame(raf)
    document.removeEventListener('keydown', key, true)
    el.remove()
    if (shut === end) shut = undefined
  }
  shut = end
  const later = () => {
    const r = el.getBoundingClientRect()
    end()
    o.later({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }
  const go = () => {
    if (!o.go) return later()
    end()
    o.go.run()
  }
  // E asked the kin, so E follows it too. Escape puts it away. Everything else (walking) goes on to the world.
  const key = (e: KeyboardEvent) => {
    if (el.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (k !== 'e' && k !== 'escape') return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (performance.now() - born < GUARD_MS) return
    if (k === 'e') go()
    else later()
  }
  document.addEventListener('keydown', key, true)
  el.querySelector<HTMLButtonElement>('.ask-go')?.addEventListener('click', go)
  el.querySelector<HTMLButtonElement>('.ask-later')!.addEventListener('click', later)
  const place = () => {
    raf = requestAnimationFrame(place)
    if (!el.isConnected) return end()
    const free = o.free()
    if (el.hidden === free) el.hidden = !free
    if (!free) return
    if (!o.near() || performance.now() - born > WAIT_MS) return later()
    const head = o.head(),
      w = el.offsetWidth,
      h = el.offsetHeight
    const x = Math.max(EDGE + w / 2, Math.min(window.innerWidth - EDGE - w / 2, head.x))
    // Over its head when there is room, else under its feet, so it never hides who is talking.
    const over = head.y - h - 12 >= Math.min(TOP, window.innerHeight * 0.22)
    const y = over ? head.y - h - 12 : head.y + 58
    el.classList.toggle('is-under', !over)
    el.style.left = Math.round(x) + 'px'
    el.style.top = Math.round(y) + 'px'
    el.style.setProperty('--tail', Math.round(Math.max(18, Math.min(w - 18, head.x - x + w / 2))) + 'px')
  }
  place()
}
