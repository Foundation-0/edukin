/**
 * "Seen this before!": when a pattern shows up in a second field, a card puts the two sketches side by side, names
 * the mechanism they share and asks what is the same. A right answer links the pattern and opens its page.
 * `patternsTick` is called from the main pump; it records sightings and, when the child is free, shows the card.
 */
import './seen.css'
import type { Game } from '../game'
import { chime } from '../audio'
import { sightingPicture } from './pictures'
import { FIELD_NAMES, type PatternKey } from './tags'
import { choicesFor, readyPair, recordSightings, sightingTitle, tryPair, type Pair, type Sighting } from './sightings'

export interface TickOptions {
  /** The child is doing something else: a card, a moment, a battle, a ceremony. */
  busy: boolean
  /** The kin has a question up. No note comes by itself beside it, but a card the child has opened stays. */
  asking?: boolean
  /** The name of the part of the valley the hero is in. */
  here: string
  persist(): void
  /** Opens the field book on a tab, at the element with this id when one is given. */
  openBook(tab: string, at?: string): void
  /** The small note has come up at the top of the screen. */
  noted?(): void
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** Patterns set aside for now, with the time (ms) they may be asked about again. */
const later = new Map<string, number>()
const LATER_MS = 3 * 60 * 1000
/** After the page loads, and after anything else took the screen, the card waits a little so it never lands on top of a tap. */
const SETTLE_MS = 2500
const BUSY_MS = 8000
let card: HTMLElement | null = null
let quietUntil = performance.now() + 5000
/** The first look after the page loads sees what an earlier visit saved: the hero was not necessarily here for those. */
let looked = false
let lastAt = { x: NaN, y: NaN },
  stillSince = 0

function figure(s: Sighting): string {
  return `<figure><img class="pixel" alt="" src="${sightingPicture(s.source, s.field)}">
    <b>${esc(sightingTitle(s))}</b><small>${esc(FIELD_NAMES[s.field])}${s.place ? `, ${esc(s.place)}` : ''}</small></figure>`
}

/** The motes that fly when a child works out what two things share: the card and the book's page both let them go. */
export function burst(reduced: boolean) {
  if (reduced) return
  const box = document.createElement('div')
  box.className = 'seen-burst'
  box.setAttribute('aria-hidden', 'true')
  const colours = ['#ffd24a', '#8fd0f4', '#9fd27a', '#ff8f6a', '#ffffff']
  for (let i = 0; i < 26; i++) {
    const m = document.createElement('i'),
      a = (i / 26) * Math.PI * 2,
      r = 90 + ((i * 37) % 70)
    m.style.setProperty('--dx', `${Math.round(Math.cos(a) * r)}px`)
    m.style.setProperty('--dy', `${Math.round(Math.sin(a) * r)}px`)
    m.style.setProperty('--c', colours[i % colours.length])
    box.append(m)
  }
  document.body.append(box)
  window.setTimeout(() => box.remove(), 1100)
}

/** Lets go of the keys the open card holds. */
let freeKeys = () => {}
function close() {
  freeKeys()
  card?.remove()
  card = null
}

/** How long the small "Seen this before" note waits at the top before it tucks itself away for later. */
const PEEK_MS = 25000

/**
 * First a small note at the top of the screen, which never covers the hero or blocks a tap on the world. Tapping it
 * opens the card with the two sketches and the question.
 */
function peek(g: Game, pair: Pair, opts: TickOptions) {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'seen-peek'
  el.innerHTML = `<img class="pixel" alt="" src="${sightingPicture(pair.a.source, pair.a.field)}"><span><b>Seen this before!</b><small>Tap to look</small></span><img class="pixel" alt="" src="${sightingPicture(pair.b.source, pair.b.field)}">`
  const timer = window.setTimeout(() => {
    if (card !== el) return
    later.set(pair.pattern, performance.now() + LATER_MS)
    close()
  }, PEEK_MS)
  el.addEventListener('click', () => {
    window.clearTimeout(timer)
    close()
    show(g, pair, opts)
  })
  document.body.append(el)
  card = el
  chime('tap')
  opts.noted?.()
}

function show(g: Game, pair: Pair, opts: Pick<TickOptions, 'persist' | 'openBook'>) {
  const el = document.createElement('section')
  el.className = 'seen'
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-label', 'Seen this before')
  const choices = choicesFor(pair.pattern)
  el.innerHTML = `<h2>Seen this before!</h2>
    <div class="seen-pair">${figure(pair.a)}<span class="seen-eq" aria-hidden="true">=</span>${figure(pair.b)}</div>
    <p class="seen-ask">What is the same?</p>
    <div class="seen-choices">${choices
      .map((c, i) => `<button type="button" data-i="${i}">${esc(c.text)}</button>`)
      .join('')}</div>
    <p class="seen-why" role="status"></p>
    <button type="button" class="seen-later">Later</button>`
  const why = el.querySelector<HTMLElement>('.seen-why')!
  // The keyboard's place goes back to the pill it came from, or else to the valley.
  const fromPill = !!document.activeElement?.matches('.goal:focus-visible')
  const putOff = () => {
    later.set(pair.pattern, performance.now() + LATER_MS)
    close()
    const back = (fromPill && document.querySelector<HTMLElement>('#hud .goal')) || document.querySelector<HTMLElement>('#world')
    back?.focus({ preventScroll: true })
  }
  // Escape means "Later", and Tab stays on the card, wherever the focus has got to. The game's own keys never hear them.
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' && e.key !== 'Tab') return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') return putOff()
    const all = [...el.querySelectorAll<HTMLElement>('button:enabled')],
      at = all.indexOf(document.activeElement as HTMLElement)
    all.at(e.shiftKey ? Math.max(at, 0) - 1 : (at + 1) % all.length)?.focus()
  }
  document.addEventListener('keydown', keys, true)
  freeKeys = () => document.removeEventListener('keydown', keys, true)
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.closest('.seen-later')) return putOff()
    const button = t.closest<HTMLButtonElement>('[data-i]')
    if (!button || button.disabled) return
    const choice = choices[Number(button.dataset.i)]
    if (tryPair(g, pair.pattern, Number(button.dataset.i)).right) {
      opts.persist()
      chime('learn')
      burst(document.documentElement.classList.contains('quiet'))
      close()
      opts.openBook('patterns', 'fb-pg-' + pair.pattern)
      return
    }
    // A wrong idea is taken seriously: it gets a test of that very idea, and the child picks again (the answer is
    // never given away).
    chime('miss')
    button.disabled = true
    // The reply sits right under the idea it answers.
    button.after(why)
    why.textContent = choice.reply
    why.scrollIntoView({ block: 'nearest' })
    el.querySelector<HTMLButtonElement>('[data-i]:enabled')?.focus({ preventScroll: true })
  })
  document.body.append(el)
  card = el
  // Focus the card, not an answer, so Enter never picks one by accident.
  el.tabIndex = -1
  el.focus({ preventScroll: true })
}

/** The card with the two sketches is open. Whatever the kin asks waits behind it. */
export const pairOpen = () => !!card?.matches('.seen')

/**
 * Opens the card at once, because the child asked for it (the trail's question). A pair set aside with "Later" is
 * offered again. False when there is nothing yet to compare.
 */
export function openPair(g: Game, opts: Pick<TickOptions, 'persist' | 'openBook'>): boolean {
  const pair = readyPair(g)
  if (!pair) return false
  close()
  later.delete(pair.pattern)
  show(g, pair, opts)
  return true
}

/**
 * Records new sightings from what the game has saved, and shows the card when a pattern has just turned up in a
 * second field and the child is free. Cheap to call every tick.
 */
export function patternsTick(g: Game, opts: TickOptions): void {
  if (!g.living) return
  // What was saved before this visit has no place we can honestly name, so it gets none.
  const first = !looked
  looked = true
  if (recordSightings(g, first ? '' : opts.here)) opts.persist()
  const now = performance.now()
  // The hero must be standing still: a card is never put up in the middle of a walk.
  if (g.position.x !== lastAt.x || g.position.y !== lastAt.y) {
    lastAt = { x: g.position.x, y: g.position.y }
    stillSince = now
  }
  // The join's celebration (and any other) is the child's moment: nothing is put on top of it.
  if (opts.busy || document.body.classList.contains('celebrating')) {
    // Something else has the screen (a card, a moment, a ceremony): step aside, and come back later.
    if (card) close()
    quietUntil = Math.max(quietUntil, now + BUSY_MS)
    return
  }
  if (opts.asking) {
    if (card?.matches('.seen-peek')) close()
    quietUntil = Math.max(quietUntil, now + BUSY_MS)
    return
  }
  if (card || now < quietUntil || now - stillSince < SETTLE_MS) return
  // Before the first friend the valley stays quiet: standing still is how the child wins the shy kin, and a card
  // there would cover the hero the child taps to blow seeds. The sightings are kept and asked about later.
  if (!g.team.length) return
  const skip = new Set([...later].filter(([, until]) => until > now).map(([id]) => id))
  const pair = readyPair(g, skip)
  if (pair) peek(g, pair, opts)
}

export type { PatternKey }
