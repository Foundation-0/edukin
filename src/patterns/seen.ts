/**
 * "Seen this before!": when a pattern shows up in a second field, a card puts the two sketches side by side, names
 * the mechanism they share and asks what is the same. A right answer links the pattern and opens its page.
 * `patternsTick` is called from the main pump; it records sightings and, when the child is free, shows the card.
 */
import './seen.css'
import type { Game } from '../game'
import { chime } from '../audio'
import { sightingPicture } from './pictures'
import { PATTERNS, FIELD_NAMES, type PatternKey } from './tags'
import { choicesFor, link, readyPair, recordSightings, sightingTitle, type Pair, type Sighting } from './sightings'

export interface TickOptions {
  /** The child is doing something else: a card, a moment, a battle, a ceremony. */
  busy: boolean
  /** The name of the part of the valley the hero is in. */
  here: string
  persist(): void
  openBook(tab: string): void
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

function burst(reduced: boolean) {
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

function close() {
  card?.remove()
  card = null
}

function show(g: Game, pair: Pair, opts: TickOptions) {
  const def = PATTERNS[pair.pattern]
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
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.closest('.seen-later')) {
      later.set(pair.pattern, performance.now() + LATER_MS)
      close()
      return
    }
    const button = t.closest<HTMLButtonElement>('[data-i]')
    if (!button || button.disabled) return
    const choice = choices[Number(button.dataset.i)]
    if (choice.right) {
      link(g, pair.pattern)
      opts.persist()
      chime('learn')
      burst(document.documentElement.classList.contains('quiet'))
      close()
      opts.openBook('patterns')
      return
    }
    // A wrong answer is true about both, so say that, and point back at the two pictures.
    chime('miss')
    button.disabled = true
    why.textContent = `That is true of both, but it is not why. Look at the two pictures again. ${def.line}`
  })
  document.body.append(el)
  card = el
  el.querySelector<HTMLButtonElement>('[data-i]')?.focus({ preventScroll: true })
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
  if (opts.busy) {
    // Something else has the screen (a card, a moment, a ceremony): step aside, and come back later.
    if (card) close()
    quietUntil = Math.max(quietUntil, now + BUSY_MS)
    return
  }
  if (card || now < quietUntil || now - stillSince < SETTLE_MS) return
  // Before the first friend the valley stays quiet: standing still is how the child wins the shy kin, and a card
  // there would cover the hero the child taps to blow seeds. The sightings are kept and asked about later.
  if (!g.team.length) return
  const skip = new Set([...later].filter(([, until]) => until > now).map(([id]) => id))
  const pair = readyPair(g, skip)
  if (pair) show(g, pair, opts)
}

export type { PatternKey }
