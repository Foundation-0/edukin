// The words and panels of the voyage: the banners at Stormcrown, the takeoff title, sky log entries, the big chip and the
// chart card that inks a new route. This file only builds DOM. Timing comes from the flight and the save
// stays with the expedition.
import { logEntries, spots, type LogId } from './air'

export interface Voyage {
  banner(opts: { title: string; line?: string; ms: number }): void
  title(text: string, line: string): void
  clear(): void
  log(id: LogId): void
  /** Hide the log while a scene plays. What was waiting is dropped, as it is already in the save. */
  hushLog(): void
  chip(text: string, tap: () => void): void
  dropChip(): void
  /** One big button at the foot of a scene, for the thing only the child can do next. */
  go(text: string, tap: () => void): void
  dropGo(): void
  skip(on: boolean, hurry: () => void): void
  card(opts: { names: string[]; known: number[]; fresh: number; line: string; fly: () => void; later: () => void }): void
  closeCard(): void
  destroy(): void
}

export function createVoyage(host: HTMLElement, reduced: () => boolean): Voyage {
  const layer = document.createElement('div')
  layer.className = 'vy'
  layer.innerHTML = `<div class="vy-stage" aria-live="polite"></div><div class="vy-log" hidden></div>
    <div class="vy-chip-slot"></div>`
  host.append(layer)
  const stage = layer.querySelector<HTMLElement>('.vy-stage')!
  const logBox = layer.querySelector<HTMLElement>('.vy-log')!
  const chipSlot = layer.querySelector<HTMLElement>('.vy-chip-slot')!
  let hide = 0,
    logTimer = 0
  let skipButton: HTMLButtonElement | undefined
  let skipTimer = 0
  const queue: LogId[] = []
  let showing = false

  function clear() {
    clearTimeout(hide)
    stage.replaceChildren()
  }
  function banner({ title, line, ms }: Parameters<Voyage['banner']>[0]) {
    clear()
    const el = document.createElement('div')
    el.className = `vy-banner${reduced() ? ' vy-still' : ''}`
    el.innerHTML = `<b>${title}</b>${line ? `<span>${line}</span>` : ''}`
    stage.append(el)
    hide = window.setTimeout(() => el.classList.add('vy-out'), Math.max(300, ms - 450))
    window.setTimeout(() => el.isConnected && stage.contains(el) && el.remove(), ms)
  }
  function title(text: string, line: string) {
    clear()
    const el = document.createElement('div')
    el.className = `vy-title${reduced() ? ' vy-still' : ''}`
    el.innerHTML = `<b>${text}</b><span>${line}</span>`
    stage.append(el)
  }
  function next() {
    const id = queue.shift()
    if (!id) {
      showing = false
      logBox.hidden = true
      return
    }
    showing = true
    const [name, sentence] = logEntries[id]
    logBox.hidden = false
    logBox.className = 'vy-log' + (reduced() ? ' vy-still' : '')
    // A name and no more: what it is was just seen, and why is on the chart's sky log for whoever wants to read it.
    // A paragraph here used to cover the very thing it described.
    logBox.innerHTML = `<small>Noted in the sky log</small><b>${name}</b>`
    logBox.title = sentence
    // Restart the entrance animation for a second entry.
    void logBox.offsetWidth
    logBox.classList.add('vy-in')
    logTimer = window.setTimeout(next, queue.length ? 1500 : 2600)
  }
  function log(id: LogId) {
    queue.push(id)
    if (!showing) next()
  }
  function hushLog() {
    clearTimeout(logTimer)
    queue.length = 0
    showing = false
    logBox.hidden = true
  }
  function chip(text: string, tap: () => void) {
    chipSlot.replaceChildren()
    const b = document.createElement('button')
    b.className = 'vy-chip' + (reduced() ? ' vy-still' : '')
    b.type = 'button'
    b.textContent = text
    b.onclick = () => {
      b.remove()
      tap()
    }
    chipSlot.append(b)
  }
  function go(text: string, tap: () => void) {
    dropGo()
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'vy-go' + (reduced() ? ' vy-still' : '')
    b.textContent = text
    b.onclick = () => {
      dropGo()
      tap()
    }
    layer.append(b)
    b.focus({ preventScroll: true })
  }
  const dropGo = () => layer.querySelector('.vy-go')?.remove()
  function skip(on: boolean, hurry: () => void) {
    clearTimeout(skipTimer)
    skipButton?.remove()
    skipButton = undefined
    if (!on) return
    const b = (skipButton = document.createElement('button'))
    b.type = 'button'
    b.className = 'vy-skip'
    b.setAttribute('aria-label', 'Skip this scene')
    b.innerHTML = '<span hidden>Tap to skip</span>'
    b.onclick = hurry
    layer.append(b)
    skipTimer = window.setTimeout(() => b.querySelector('span')?.removeAttribute('hidden'), 2000)
  }
  function card({ names, known, fresh, line, fly, later }: Parameters<Voyage['card']>[0]) {
    closeCard()
    const el = document.createElement('section')
    el.className = 'vy-card' + (reduced() ? ' vy-still' : '')
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', 'Sky chart: a way to ' + names[fresh])
    const p = spots
    const pt = (i: number) => `${p[i].x},${p[i].y}`
    const anchor = (x: number) => (x > 100 ? 'end' : x < -100 ? 'start' : 'middle')
    const shift = (x: number) => (x > 100 ? 26 : x < -100 ? -26 : 0)
    const route = [...known].sort().map((i, k, a) => (k ? `<line x1="${p[a[k - 1]].x}" y1="${p[a[k - 1]].y}" x2="${p[i].x}" y2="${p[i].y}" class="vy-old"/>` : '')).join('')
    const from = known.includes(2) ? 2 : known[known.length - 1]
    el.innerHTML = `<h2>A way to ${names[fresh]}</h2>
      <svg viewBox="-215 -150 430 300" role="img" aria-label="Chart with a new route drawn to ${names[fresh]}">
        <rect x="-213" y="-148" width="426" height="296" rx="10" class="vy-paper"/>
        ${route}
        <path d="M${pt(from)} Q${(p[from].x + p[fresh].x) / 2 + 30},${(p[from].y + p[fresh].y) / 2} ${pt(fresh)}" class="vy-ink" pathLength="1"/>
        ${p.map((q, i) => `<g class="${i === fresh ? 'vy-new' : known.includes(i) ? 'vy-known' : ''}"><circle cx="${q.x}" cy="${q.y}" r="${i === fresh ? 13 : 9}"/><text x="${q.x + shift(q.x)}" y="${q.y + (q.y < 0 ? -20 : 32)}" text-anchor="${anchor(q.x)}">${names[i]}</text></g>`).join('')}
      </svg>
      <p>${line}</p>
      <div class="vy-actions"><button class="action" data-vy="fly">Fly to ${names[fresh]}</button><button class="action secondary" data-vy="later">Look around first</button></div>`
    el.querySelector<HTMLElement>('[data-vy=fly]')!.onclick = () => {
      closeCard()
      fly()
    }
    el.querySelector<HTMLElement>('[data-vy=later]')!.onclick = () => {
      closeCard()
      later()
    }
    layer.append(el)
    el.querySelector<HTMLElement>('[data-vy=fly]')!.focus({ preventScroll: true })
  }
  function closeCard() {
    layer.querySelector('.vy-card')?.remove()
  }
  return {
    banner,
    title,
    clear,
    log,
    hushLog,
    chip,
    dropChip: () => chipSlot.replaceChildren(),
    go,
    dropGo,
    skip,
    card,
    closeCard,
    destroy() {
      clearTimeout(hide)
      clearTimeout(logTimer)
      clearTimeout(skipTimer)
      layer.remove()
    },
  }
}
