/** What lies before the picture: two round buttons, the sheet of light with its one knob, and the old workbook. */
import { canvas, clamp, type G } from './lib'
import { BH, BW, SIGN, last, open, shut } from './hand/book'
import { MARK_TIME, mark } from './hand/mark'
import { PLACES, type makeStage } from './stage'
import { draw as shape, leaf, sheet } from './ui/paper'
type Stage = ReturnType<typeof makeStage>
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T
export function makeDesk(o: { stage: Stage; T: () => number; rest: () => boolean; inside: () => boolean; hero: () => { x: number; y: number }; puff: () => boolean }) {
  const { stage } = o, S = stage.S, blow = $<HTMLButtonElement>('#blow'), stick = $<HTMLButtonElement>('#stick'), board = $('#board'), knob = $<HTMLButtonElement>('#knob'), row = $('#row'), light = $('#light'), key = $<HTMLButtonElement>('#go'), book = $<HTMLButtonElement>('#book'), pageC = $<HTMLCanvasElement>('#page')
  let isOn = false, called = false
  // ---------- Wheelie's sheet of light: nine places, and a light that is pushed from one to the other. So many steps it walks.
  const nums: HTMLElement[] = []; for (let n = 1; n <= PLACES; n++) { const b = document.createElement('b'); b.textContent = String(n); row.append(b); nums.push(b) }
  let byKeys = false, held = false, touched = false
  /** One thing at a time has the colour of the low sun: first the light that wants to be pushed, and when it has been, the way it goes. */
  const moved = (v = true) => { touched = v; const e = S.mode === 'pins'; board.classList.toggle('moved', v && e); const k = e && v ? 'sun' : 'wide'; if (key.dataset.paper !== k) { key.dataset.paper = k; shape(key) } }
  const edge = () => { const s = board.querySelector('svg')!, w = board.offsetWidth, h = board.offsetHeight; if (w) s.innerHTML = w > innerWidth - 24 ? sheet(w, h + 30, 5, 'above', 34) : leaf(w, h + 50, 5) }; addEventListener('resize', edge)
  const show = () => { light.style.left = `${((S.knob - 0.5) / PLACES) * 100}%`; nums.forEach((b, i) => { b.classList.toggle('on', i + 1 === S.knob); b.classList.toggle('kept', S.pegs > 0 && i + 1 === S.card) }); knob.setAttribute('aria-valuenow', String(S.knob)); knob.setAttribute('aria-valuetext', S.knob + (S.knob > 1 ? ' steps' : ' step')) }
  const push = (n: number) => { n = clamp(Math.round(n), 1, PLACES); if (n !== S.knob) { S.knob = n; show(); moved() } }
  // The finger may take the light anywhere on the strip and slide; it stays at the nearest place.
  const under = (e: PointerEvent) => { const q = row.getBoundingClientRect(); push(((e.clientX - q.left) / q.width) * PLACES + 0.5) }
  knob.addEventListener('pointerdown', (e) => { e.preventDefault(); held = true; knob.classList.add('held'); under(e); try { knob.setPointerCapture(e.pointerId) } catch { /* then without */ } }); knob.addEventListener('pointermove', (e) => { if (held) under(e) }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) knob.addEventListener(n, () => { held = false; knob.classList.remove('held') })
  const start = () => { stage.go(); key.classList.remove('turn'); void key.offsetWidth; key.classList.add('turn') }
  knob.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -9, End: 9 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); push(S.knob + d) } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) start() } })
  // With keys the numbers do it too, and the light has the keys as soon as the sheet is there.
  addEventListener('keydown', (e) => { byKeys = true; if (isOn && at < 0 && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) push(+e.key) }, true); addEventListener('pointerdown', () => { byKeys = false }, true)
  let wants = false
  const toggle = (on: boolean) => { if (on === isOn) return; isOn = on; board.classList.toggle('on', on); board.toggleAttribute('inert', !on); if (on) { called = false; edge(); show(); moved(false); wants = byKeys } else { held = wants = false; if (board.contains(document.activeElement)) (document.activeElement as HTMLElement).blur() } }
  key.addEventListener('click', start); $('#shut').addEventListener('click', () => toggle(false)); toggle(false); board.toggleAttribute('inert', true)
  blow.addEventListener('click', () => { if (o.puff()) { blow.classList.remove('gone'); void blow.offsetWidth; blow.classList.add('gone') } })
  stick.addEventListener('click', () => stage.plant())
  // ---------- the workbook. Nobody says a word about it.
  const pages: HTMLCanvasElement[] = []; let at = -1, after: (() => void) | null = null
  const paper = (n: number) => { if (!pages[n]) { const c = canvas(BW * 2, BH * 2), g = c.getContext('2d')! as G; g.scale(2, 2); g.lineCap = g.lineJoin = 'round'; [shut, open, last][n](g); pages[n] = c } const g = pageC.getContext('2d')!; pageC.width = BW * 2; pageC.height = BH * 2; g.drawImage(pages[n], 0, 0); if (n === 2) sign() }
  // On the last leaf the mark is written while one looks on, once each time.
  let since = 0; const sign = () => { since = performance.now(); const step = () => { if (at !== 2) return; const t = o.rest() ? 9 : (performance.now() - since) / 1000 - 0.7, g = pageC.getContext('2d')!; if (t > 0) { g.setTransform(2, 0, 0, 2, 0, 0); mark(g as G, SIGN[0], SIGN[1], SIGN[2], t); g.setTransform(1, 0, 0, 1, 0, 0) } if (t < MARK_TIME) requestAnimationFrame(step) }; requestAnimationFrame(step) }
  const close = () => { if (at < 0) return; at = -1; book.classList.remove('on'); setTimeout(() => { if (at < 0) book.hidden = true }, 350); after?.(); after = null }
  // The tap that opened the book must not turn its cover too.
  let opened = 0; book.addEventListener('click', () => { if (performance.now() - opened < 450) return; if (at >= 0 && at < 2) paper(++at); else close() })
  let sig = ''
  const tick = () => {
    const out = o.inside()
    if (wants) { knob.focus({ preventScroll: true }); wants = document.activeElement !== knob } // A sheet that is still on its way up may refuse; it is asked again.
    const s = [S.button && !isOn && !out && S.gift !== 'his' && S.mode !== 'off', stage.inLane() && S.mode === 'match', S.gift === 'child' && !isOn && !out, S.wantPins && !isOn, S.mode === 'pins'].join(); if (s !== sig) { sig = s; const [a, b, c, d, e] = s.split(',').map((v) => v === 'true'); blow.classList.toggle('on', a); blow.toggleAttribute('inert', !a); blow.classList.toggle('call', b); blow.classList.toggle('next', b); stick.classList.toggle('on', c); stick.toggleAttribute('inert', !c); if (d && called) toggle(true); key.classList.toggle('call', e); moved(touched) }
    if (called && S.wantPins && !isOn) toggle(true)
    if (isOn) { if (out || (S.mode !== 'free' && S.mode !== 'pins') || S.away || (S.mode !== 'pins' && Math.hypot(o.hero().x - stage.wheel.x, o.hero().y - stage.wheel.y) > 260)) toggle(false) }
  }
  return { tick, on: () => isOn, high: () => board.offsetHeight, show: (on: boolean) => toggle(on), call: () => { called = true }, press: () => { if (isOn) start(); else if (S.button) blow.click() }, reading: () => at >= 0, shut: close, book: (f: () => void) => { after = f; at = 0; opened = performance.now(); book.hidden = false; paper(0); void book.offsetWidth; book.classList.add('on'); setTimeout(() => { if (at === 0) paper(0) }, 0) } }
}
