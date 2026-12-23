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
  /** The middle of the child's own explorer on screen, now, which the bubble leaves in sight. */
  hero(): ScreenPoint
  /** False when something else has the screen: the bubble hides until it is free. */
  free(): boolean
  /** False once the child has walked away from it. */
  near(): boolean
  /** True until the child takes a step: after that E is for whatever they walked up to. */
  still(): boolean
  /** The question was let go without being tried. */
  later(from: ScreenPoint): void
  /** The bubble has come up, stepped aside, come back or gone: other words may wait for it, or need wait no longer. */
  turned?(): void
}

/** A question that is up, as the world needs to know it: E, the big button and the light go by it (`decide` in world.ts). */
export interface Aloud {
  /** The words on its main button. */
  label: string
  /** True while E is for it: it can be seen, and the child has not taken a step since. */
  mine(): boolean
  run(): void
}

/** Left alone this long, it goes to the book by itself. Long enough to read twice, and it never blocks the world. */
const WAIT_MS = 60000
/** The key press that asked is not also the one that answers. */
const GUARD_MS = 350
/** Room kept clear at the top for the place name and the buttons. */
const TOP = 172
/** And at the bottom, for the kin's card. */
const LOW = 150
const EDGE = 10

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
let shut: (() => void) | undefined
let up: Aloud | undefined

/** The question that is up now, if there is one. */
export const aloud = () => up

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
  // Its minute runs only while it can be seen. Behind a card it waits.
  let asked = born,
    looked = born
  let raf = 0
  const end = () => {
    cancelAnimationFrame(raf)
    document.removeEventListener('keydown', key, true)
    el.remove()
    if (shut === end) shut = up = undefined
    o.turned?.()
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
  const early = () => performance.now() - born < GUARD_MS
  // E asked the kin, so E follows it too, until the child walks on.
  up = {
    label: o.go?.label ?? 'Later',
    mine: () => !el.hidden && o.still(),
    run: () => {
      if (!early()) go()
    },
  }
  // Escape puts it away. Every other key goes on to the world.
  const key = (e: KeyboardEvent) => {
    if (el.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key !== 'Escape') return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!early()) later()
  }
  document.addEventListener('keydown', key, true)
  el.querySelector<HTMLButtonElement>('.ask-go')?.addEventListener('click', go)
  el.querySelector<HTMLButtonElement>('.ask-later')!.addEventListener('click', later)
  const place = () => {
    raf = requestAnimationFrame(place)
    if (!el.isConnected) return end()
    const free = o.free()
    if (el.hidden === free) {
      el.hidden = !free
      o.turned?.()
    }
    const now = performance.now()
    if (!free) asked += now - looked
    looked = now
    if (!free) return
    if (!o.near() || now - asked > WAIT_MS) return later()
    const head = o.head(),
      w = el.offsetWidth,
      h = el.offsetHeight
    const x = Math.max(EDGE + w / 2, Math.min(window.innerWidth - EDGE - w / 2, head.x))
    // Over its head when there is room, else under its feet, so it never hides who is talking. Under too when over its
    // head would hide the child's own explorer, and there is room below.
    const above = head.y - h - 12,
      below = head.y + 58,
      me = o.hero()
    const hides = (top: number) => Math.abs(me.x - x) < w / 2 + 14 && me.y > top - 26 && me.y < top + h + 26
    const fits = below + h < window.innerHeight - LOW
    const over = above >= Math.min(TOP, window.innerHeight * 0.22) && !(hides(above) && fits && !hides(below))
    const y = over ? above : below
    el.classList.toggle('is-under', !over)
    el.style.left = Math.round(x) + 'px'
    el.style.top = Math.round(y) + 'px'
    el.style.setProperty('--tail', Math.round(Math.max(18, Math.min(w - 18, head.x - x + w / 2))) + 'px')
  }
  place()
  o.turned?.()
}
