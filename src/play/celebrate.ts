/**
 * The loud moments of play, drawn over the world as page elements: a burst of motes where something wonderful
 * happened, a big line that floats up (a first question), and the join celebration when the shy kin becomes the
 * child's friend. They only look at where the thing happened on screen; nothing here decides what happened.
 *
 * While the join celebration plays the page body carries the class `celebrating`. The screen waits for it to be gone
 * before it shows the first piece of the game's controls, so the join is the only thing on screen.
 */
import './celebrate.css'

export interface ScreenPoint {
  x: number
  y: number
}

const layer = () => {
  let el = document.getElementById('celebrate-layer')
  if (!el) {
    el = document.createElement('div')
    el.id = 'celebrate-layer'
    el.setAttribute('aria-hidden', 'true')
    document.body.append(el)
  }
  return el
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

/** A small burst of motes at a screen point: they fly out, then drift and fade. */
export function burst(x: number, y: number, o: { count?: number; reduced?: boolean; colours?: string[] } = {}) {
  const host = layer(),
    colours = o.colours ?? ['#fffbe0', '#c9f7a8', '#ffe98a', '#ffffff'],
    n = o.reduced ? 6 : (o.count ?? 18)
  for (let i = 0; i < n; i++) {
    const m = document.createElement('i')
    m.className = 'celebrate-mote'
    m.style.left = Math.round(x) + 'px'
    m.style.top = Math.round(y) + 'px'
    m.style.background = colours[i % colours.length]
    host.append(m)
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5,
      r = 26 + Math.random() * 52
    const move = o.reduced ? 0 : 1
    m.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${Math.cos(a) * r * move}px), calc(-50% + ${Math.sin(a) * r * move - 18}px)) scale(1.3)`,
          opacity: 1,
          offset: 0.45,
        },
        {
          transform: `translate(calc(-50% + ${Math.cos(a) * r * 1.2 * move}px), calc(-50% + ${Math.sin(a) * r * 1.2 * move - 44}px)) scale(0.3)`,
          opacity: 0,
        },
      ],
      { duration: o.reduced ? 700 : 900 + Math.random() * 500, easing: 'ease-out', fill: 'forwards' },
    ).finished.then(
      () => m.remove(),
      () => m.remove(),
    )
  }
}

/**
 * A line of words floats up over the world, big and plain, and fades. Resolves when it has gone. Used for the
 * very first question: the child reads it where it happened, before it is put away in the book.
 */
export async function floatQuestion(text: string, at: ScreenPoint, o: { ms?: number; reduced?: boolean } = {}) {
  const ms = o.ms ?? 3000,
    el = document.createElement('p')
  el.className = 'celebrate-line'
  el.textContent = text
  // Over the place it happened, but always fully on the screen.
  const w = Math.min(window.innerWidth * 0.86, 560)
  el.style.maxWidth = w + 'px'
  el.style.left = Math.round(Math.min(window.innerWidth - w / 2 - 8, Math.max(w / 2 + 8, at.x))) + 'px'
  el.style.top = Math.round(Math.max(90, Math.min(window.innerHeight * 0.36, at.y - 120))) + 'px'
  layer().append(el)
  const up = o.reduced ? 0 : -26
  await el
    .animate(
      [
        { transform: 'translate(-50%, 8px)', opacity: 0 },
        { transform: 'translate(-50%, 0)', opacity: 1, offset: 0.14 },
        { transform: `translate(-50%, ${up / 2}px)`, opacity: 1, offset: 0.8 },
        { transform: `translate(-50%, ${up}px)`, opacity: 0 },
      ],
      { duration: ms, easing: 'ease-out', fill: 'forwards' },
    )
    .finished.catch(() => undefined)
  el.remove()
}

export interface JoinOptions {
  /** The kin's name, shown big. */
  name: string
  /** Where the kin stands on screen. */
  at: ScreenPoint
  /** Plays the nth note of a rising chime (0, 1, 2, 3). */
  chime: (i: number) => void
  reduced: boolean
}

let active = false
let pending: (() => void | Promise<void>) | undefined

/**
 * While the celebration plays, a first-time sketch that belongs to it waits here and is let go at the right beat.
 * False when no celebration is on: the caller then runs it at once.
 */
export function holdSketch(fly: () => void | Promise<void>): boolean {
  if (!active) return false
  pending = fly
  return true
}
export const celebrating = () => active

/**
 * The join: a burst of motes at the kin, a rising chime, a heart, its name in big letters, and then the sketch
 * "It trusts me" lifts off to the book. Resolves when it is all done and the screen is the player's again.
 */
export async function joinCelebration(o: JoinOptions): Promise<void> {
  if (active) return
  active = true
  document.body.classList.add('celebrating')
  const host = layer()
  try {
    burst(o.at.x, o.at.y - 14, { count: 26, reduced: o.reduced })
    for (let i = 0; i < 4; i++) setTimeout(() => o.chime(i), i * 170)
    // A heart rises from the kin.
    const heart = document.createElement('div')
    heart.className = 'celebrate-heart'
    heart.innerHTML =
      '<svg viewBox="0 0 24 22" width="44" height="40"><path d="M12 21C-2 11 3 0 12 6c9-6 14 5 0 15z" fill="#e8558a" stroke="#fff6e0" stroke-width="2" stroke-linejoin="round"/></svg>'
    heart.style.left = Math.round(o.at.x) + 'px'
    heart.style.top = Math.round(o.at.y - 40) + 'px'
    host.append(heart)
    heart
      .animate(
        [
          { transform: 'translate(-50%, 0) scale(0.2)', opacity: 0 },
          { transform: 'translate(-50%, -14px) scale(1.15)', opacity: 1, offset: 0.25 },
          { transform: `translate(-50%, ${o.reduced ? -14 : -60}px) scale(1)`, opacity: 1, offset: 0.75 },
          { transform: `translate(-50%, ${o.reduced ? -14 : -84}px) scale(0.9)`, opacity: 0 },
        ],
        { duration: 2600, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(() => heart.remove(), () => heart.remove())
    // Its name, in big letters that pop in one by one.
    const name = document.createElement('div')
    name.className = 'celebrate-name'
    name.setAttribute('data-name', o.name)
    ;[...o.name].forEach((ch, i) => {
      const l = document.createElement('span')
      l.textContent = ch
      l.style.animationDelay = (o.reduced ? 0 : 0.55 + i * 0.07) + 's'
      name.append(l)
    })
    host.append(name)
    await sleep(o.reduced ? 1600 : 2600)
    // The sketch of the friendship lifts off now, and the page is the player's again once it has gone.
    const fly = pending
    pending = undefined
    const flight = fly ? Promise.resolve(fly()).catch(() => undefined) : Promise.resolve()
    name.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }).finished.then(
      () => name.remove(),
      () => name.remove(),
    )
    await Promise.race([flight, sleep(3200)])
    await sleep(300)
  } finally {
    pending = undefined
    active = false
    document.body.classList.remove('celebrating')
  }
}

/**
 * A little paper (a sketch, a postcard) lifts off a spot on screen, hangs there a moment so the eye can connect it
 * with what just happened, then drifts into the field book's button. Resolves when it has landed. With no button
 * to fly to (it is not on the screen yet), or reduced motion, it simply waits a moment where it is and goes.
 */
export function flyToBook(o: {
  src: string
  from: ScreenPoint
  book: HTMLElement | null | undefined
  reduced: boolean
  /** Runs when the paper has landed (or at once if it never flew). */
  land: () => void
}): Promise<void> {
  const paper = document.createElement('img')
  paper.className = 'sketch-flyer pixel'
  paper.alt = ''
  paper.src = o.src
  paper.style.left = Math.round(o.from.x) + 'px'
  paper.style.top = Math.round(o.from.y) + 'px'
  document.body.append(paper)
  const to = o.book?.getBoundingClientRect()
  return new Promise<void>((done) => {
    const end = () => {
      paper.remove()
      o.land()
      done()
    }
    if (o.reduced || !to || !to.width) return void setTimeout(end, 900)
    const dx = to.left + to.width / 2 - o.from.x,
      dy = to.top + to.height / 2 - o.from.y
    paper
      .animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.2) rotate(-8deg)', opacity: 0 },
          { transform: 'translate(-50%, -110%) scale(1) rotate(-3deg)', opacity: 1, offset: 0.14 },
          { transform: 'translate(-50%, -120%) scale(1) rotate(2deg)', opacity: 1, offset: 0.5 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.3) rotate(10deg)`, opacity: 0.85 },
        ],
        { duration: 2100, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
      )
      .finished.then(end, end)
  })
}
