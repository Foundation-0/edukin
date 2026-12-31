/**
 * The one small band for words, low in the picture. Short words, one sentence at a time.
 *
 *   say('Lower.', 'stone')                  // who speaks: a little sign stands before the words; none for a plain true sentence
 *   say(['Real ones too.', 'Let them sleep.'])   // two short ones, one after the other
 *   hush()                                  // away with it
 *   child()                                 // the child has done something: what comes now may take the place of an older line
 *   inside(true)                            // a round view is open: only its own lines (the last word of say) are heard; others wait
 *   dodge([[x, y], ...])                    // where faces are, in CSS px: the band goes to the top before it covers one
 *
 * Whoever has a head speaks in a bubble over it (talk.ts); here stand true plain sentences that nobody says, and what the stone says.
 * Every scene must be clear without it: with `keep({ words: false })` it stays away.
 */
import { keep, recall } from './memory'
import { dress, item, label } from './ui/paper'
export type Who = 'child' | 'pip' | 'dew' | 'stone'
const SIGN: Record<Who, string> = {
  pip: '<path d="M11 22C11 15 5 14 5 9a6 6 0 0 1 12 0 4.2 4.2 0 0 1-8.4 0 2.6 2.6 0 0 1 5 0" fill="none" stroke="#4f9a3c" stroke-width="2.6" stroke-linecap="round"/>',
  dew: '<path d="M11 2.5C15 8 18 11.5 18 15a7 7 0 0 1-14 0C4 11.5 7 8 11 2.5Z" fill="#5cc3b4"/><path d="M7 15.5a4 4 0 0 0 3 3.6" fill="none" stroke="#e8fff6" stroke-width="1.7" stroke-linecap="round"/>',
  stone: '<path d="M4 18c-.5-7 3-12.5 8-12.5S19 11 18.5 18Z" fill="#a9846a"/><path d="M4.2 14.5h14M5.6 10.5h11" stroke="#efd9b4" stroke-width="1.8"/>',
  child: '<path d="M5 3h7v9q7 1 7 6v2H5z" fill="#9a5b3a"/><path d="M4.6 20h14.8v2.4H4.600z" fill="#4d2f26"/><path d="M5 6.200h7" stroke="#c9875a" stroke-width="2.200"/>',
}
let box: HTMLElement | null = null, sign: HTMLElement, line: HTMLElement, off = 0, high = false, later = 0
interface Line { text: string; who?: Who }
/** Since when the line that is there has been there; when the child has last done something; what still waits; what the world said while a round view was open. */
let since = -9e9, did = -9e9, queue: Line[] = [], shut = false, kept: Line[] = [], last: Line | null = null, own = 0
const make = () => {
  box = document.createElement('div'); box.id = 'band'; box.className = 'hint'; box.dataset.paper = 'bubble'; box.setAttribute('role', 'status'); sign = document.createElement('i'); line = document.createElement('span'); box.append(sign, line); document.body.append(box); dress(box)
}
/** As long as a child needs to read it slowly, and a little more. */
export const long = (t: string) => 1900 + t.length * 62
/** No line goes before a child could read it, unless the child itself has caused the next. */
const LEAST = 2500
const put = (l: Line) => { between = false; last = l; since = performance.now(); sign.innerHTML = l.who ? `<svg viewBox="0 0 22 24">${SIGN[l.who]}</svg>` : ''; line.textContent = l.text; void box!.offsetWidth; box!.classList.add('on'); off = window.setTimeout(next, queue.length ? Math.max(LEAST, long(l.text)) : long(l.text)) }
/** Somebody speaks in a bubble: then the band waits, and is empty; or the two would wait for each other. The page says who that is. */
let other = () => false
export const after = (f: () => boolean) => { other = f }
/** The band has words in it, or is about to. */
export const speaking = () => !!box?.classList.contains('on')
/** It has something to say, and only waits for somebody to end. */
let between = false
export const waits = () => (queue.length > 0 || between) && !speaking()
const next = () => { clearTimeout(off); clearTimeout(later); if (queue.length && other()) { box?.classList.remove('on'); later = window.setTimeout(next, 250); return } const l = queue.shift(); if (!l) { box?.classList.remove('on'); return } if (box!.classList.contains('on')) { box!.classList.remove('on'); between = true; later = window.setTimeout(() => put(l), 200) } else put(l) }
export const say = (text: string | string[], who?: Who, round = false) => {
  const L = (Array.isArray(text) ? text : [text]).filter(Boolean).map((t) => ({ text: t, who })); if (!recall().words || !L.length) return
  if (shut && !round) { kept = L; return } if (!box) make(); if (halted) { box!.classList.remove('on'); queue = L; return }
  const on = box!.classList.contains('on'), t = performance.now(), young = on && did <= since && t - since < LEAST
  if (on && L.length === 1 && line.textContent === L[0].text) { clearTimeout(off); off = window.setTimeout(next, long(L[0].text)); return }
  queue = L; between = false; clearTimeout(later); clearTimeout(off); if (young) off = window.setTimeout(next, LEAST - (t - since)); else next()
}
export const hush = () => { queue = []; between = false; clearTimeout(off); clearTimeout(later); box?.classList.remove('on') }
export const child = () => { did = performance.now() }
export const inside = (v: boolean) => { if (v === shut) return; shut = v; clearTimeout(own); owed = null; if (!v && kept.length) { const l = kept; kept = []; soon(() => say(l.map((q) => q.text), l[0].who), 500) } }
/** The menu lies over the valley: no line goes meanwhile, and the one that stood there has its whole time again afterwards. */
let halted = false, owed: (() => void) | null = null
const soon = (f: () => void, ms: number) => { owed = f; if (!halted) own = window.setTimeout(() => { owed = null; f() }, ms) }
export const pause = (v: boolean) => { if (v === halted) return; halted = v; if (v) { clearTimeout(off); clearTimeout(later); clearTimeout(own); return } if (owed) soon(owed, 500); if (speaking() && last) { since = performance.now(); off = window.setTimeout(next, queue.length ? Math.max(LEAST, long(last.text)) : long(last.text)) } else if (queue.length) next() }
/** A line of the menu under the one for the sound: a bubble with words in it, or none. */
let button: HTMLButtonElement | null = null
export const words = () => {
  if (button) return; const face = () => { const on = recall().words; label(button!, on ? 'words-on' : 'words-off', 'Words', on) }
  button = item('words', 'Words'); button.addEventListener('click', () => { const v = !recall().words; if (!v) hush(); keep({ words: v }); if (v && last) { child(); say(last.text, last.who, true) } face() }); face()
}
/** A face is 34 px wide and lies round the place given. The band only moves while nobody reads in it. */
export const dodge = (faces: [number, number][]) => {
  if (!box) return; const on = box.classList.contains('on'), w = box.offsetWidth / 2 + 26, h = box.offsetHeight + 16 + 30, W = innerWidth / 2, H = innerHeight
  const hit = (top: number, low: number) => faces.some(([x, y]) => Math.abs(x - W) < w && y > top && y < low), low = hit(H - h, H + 40); if (low === high) return
  if (low || !on) { high = low; box.classList.toggle('high', high) }
}
