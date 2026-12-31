/**
 * Bare paper. Wherever the game speaks or offers something, the painter has left the paper bare.
 *
 *   dress(root)                 every [data-paper] below root gets its shape, in its true size, and keeps it when that size changes
 *   sign('blow')                a sign of the same brush, as svg text; <i data-sign="blow"></i> is filled by dress()
 *   sheet(w, h, seed, 'below')  a large paper whose edge is where the brush stopped: the path of it, for a box of w x h
 *
 * data-paper: round, wide, sun (the one next thing), card, bubble, dab (a spot of colour), pic (a picture to choose), chip (a word to choose), row (a line of the menu).
 * data-seed: the same number, the same edge. No shadow, no gloss: the paint of the land lies a little thicker along the edge, that is all.
 */
import type SIGNS from './signs.json'
const NS = 'http://www.w3.org/2000/svg', TAU = Math.PI * 2
type P2 = [number, number]
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, f = (v: number) => Math.round(v * 10) / 10
/** Points that pull -> a smooth closed path. */
const path = (P: P2[]) => { const m = P.map((p, i) => { const q = P[(i + 1) % P.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] }); return 'M' + m[m.length - 1].map(f).join(' ') + P.map((p, i) => 'Q' + p.map(f).join(' ') + ' ' + m[i].map(f).join(' ')).join('') + 'Z' }
/** A slow wandering round the whole edge. */
const wander = (seed: number) => { const r = rng(seed * 7919 + 13), W = [2, 3, 5, 7, 11].map((k) => [k, r() * TAU, (0.5 + r()) / Math.sqrt(k)]); return (t: number) => W.reduce((s, [k, a, h]) => s + Math.sin(k * t * TAU + a) * h, 0) / 1.6 }
/** Round a box with round corners, moved outwards by off(t). */
const round = (w: number, h: number, r: number, off: (t: number) => number): P2[] => {
  r = Math.min(r, w / 2, h / 2); const P: P2[] = [], L = 2 * (w + h - 4 * r) + TAU * r; let s = 0
  const put = (x: number, y: number, nx: number, ny: number) => P.push([x + nx * off(s / L), y + ny * off(s / L)])
  const side = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l / 12)); for (let i = 0; i < n; i++) { put(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, nx, ny); s += l / n } }
  const turn = (x: number, y: number, a: number) => { const n = Math.max(5, Math.round((r * TAU) / 4 / 8)); for (let i = 0; i < n; i++) { const b = a + ((i / n) * TAU) / 4; put(x + Math.cos(b) * r, y + Math.sin(b) * r, Math.cos(b), Math.sin(b)); s += (r * TAU) / 4 / n } }
  side(r, 0, w - r, 0, 0, -1); turn(w - r, r, -TAU / 4); side(w, r, w, h - r, 1, 0); turn(w - r, h - r, 0); side(w - r, h, r, h, 0, 1); turn(r, h - r, TAU / 4); side(0, h - r, 0, r, -1, 0); turn(r, r, TAU / 2); return P
}
/** The low sun, laid on with one broad brush: three quiet tones, light above where the paint is thin, and nothing that looks like wood. */
const wash = (w: number, h: number, seed: number) => {
  const r = rng(seed * 31 + 5), T: [string, number, number][] = [['var(--sun-2)', 0.03, 0.3], ['var(--sun-1)', 0.7, 0.34], ['var(--sun-3)', 0.1, 0.12], ['var(--sun-2)', 0.42, 0.12]]
  return T.map(([c, y0, b], i) => { const x0 = w * (0.02 + r() * 0.16) * (i ? 1 : -1), x1 = w * (i === 2 ? 0.5 + r() * 0.2 : 0.86 + r() * 0.3), y = y0 * h, d = b * h, k = (r() - 0.5) * h * 0.1; return `<path fill="${c}" opacity="${i === 3 ? 0.35 : 0.62}" d="M${f(x0)} ${f(y + d * 0.5)}C${f(lerp(x0, x1, 0.25))} ${f(y - k)} ${f(lerp(x0, x1, 0.7))} ${f(y + k)} ${f(x1)} ${f(y + d * 0.35)}C${f(lerp(x0, x1, 0.72))} ${f(y + d + k)} ${f(lerp(x0, x1, 0.3))} ${f(y + d - k)} ${f(x0)} ${f(y + d * 0.5)}Z"/>` }).join('')
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** The last hairs of the brush leave the paper after the others. */
const ends = (w: number, h: number, seed: number) => { const r = rng(seed * 17 + 3), q = Math.min(w, h) / 2; let o = ''; for (let i = 0; i < 6; i++) { const y = (0.2 + (i + r() * 0.7) * 0.108) * h, x = w - q + Math.sqrt(Math.max(0, q * q - (y - q) ** 2)), l = 2 + r() * 6.5, t = 2.6 + r() * 2.4; o += `M${f(x - 12)} ${f(y - t)}Q${f(x + 1)} ${f(y - t * 1.1)} ${f(x + l)} ${f(y - 0.7)}Q${f(x + l + 1)} ${f(y)} ${f(x + l)} ${f(y + 0.6)}Q${f(x + 1)} ${f(y + t * 0.9)} ${f(x - 12)} ${f(y + t)}Z` } return o }
let count = 0
export const draw = (e: HTMLElement) => {
  const kind = e.dataset.paper!, W = e.offsetWidth, h = e.offsetHeight; if (!W || !h) return
  // The low sun is laid on a little shorter: the last hairs of its brush end where the other papers end.
  const w = W - (kind === 'sun' ? 9 : 0)
  const seed = +(e.dataset.seed ?? (e.dataset.seed = String((count * 5 + 3) % 97))), a = wander(seed), b = wander(seed + 40), c = wander(seed + 80), id = 'pp' + ++count
  const soft = kind === 'chip' || kind === 'row', r = kind === 'card' ? 30 : kind === 'bubble' ? 22 : kind === 'pic' ? 18 : soft ? 20 : Math.min(w, h) / 2, amp = kind === 'card' ? 1.8 : kind === 'round' || kind === 'dab' ? 1 : 1.4
  // A line of the river round it: thick and thin, as a brush goes. `d0`: so far outside; `k`: so thick.
  const ring = (d0: number, k: number) => path(round(w, h, r + d0, (t) => d0 + k + Math.max(-0.7, b(t)) * 1.3)) + path(round(w, h, r + d0, (t) => d0 + a(t) * 0.5).reverse())
  const edge = path(round(w, h, r, (t) => a(t) * amp)), inner = path(round(w, h - (soft ? 0 : 3), r, (t) => a(t) * amp - 1.1).map(([x, y]) => [x - 0.6, y] as P2))
  e.querySelector(':scope > svg.paper')?.remove(); const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'paper'); s.setAttribute('width', String(W)); s.setAttribute('height', String(h)); s.setAttribute('aria-hidden', 'true')
  s.innerHTML = `<path class="look" fill-rule="evenodd" d="${kind === 'row' ? ring(-6, 3) : kind === 'pic' || kind === 'dab' || kind === 'chip' ? ring(6.4, 2.6) : ring(8, 3)}"/><path class="pool" d="${path(round(w, h, r, (t) => 1.5 + c(t) * 2.2))}"/><path class="under" d="${edge}"/>`
    + (kind === 'sun' ? `<path class="last" d="${ends(w, h, seed)}"/><clipPath id="${id}"><path d="${edge}"/></clipPath><g class="wash" clip-path="url(#${id})">${wash(w, h, seed + 2)}</g>` : `<path class="top" d="${inner}"/>`) + `<path class="flow" fill-rule="evenodd" d="${ring(2.4, 3)}"/><circle class="seed" cx="${f(w - r * 0.3 + 2)}" cy="${f(r * 0.3 - 2)}" r="5"/>`
  e.prepend(s)
}
const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((L) => { for (const l of L) { const e = l.target as HTMLElement, s = e.querySelector(':scope > svg.paper'); if (!s || +s.getAttribute('width')! !== e.offsetWidth || +s.getAttribute('height')! !== e.offsetHeight) draw(e) } })
export type Sign = keyof typeof SIGNS
let signs: Partial<Record<Sign, string>> | null = null
/** The signs belong to the look, so the page brings them (make.mjs): <script id="signs">. */
export const sign = (n: Sign): string => (signs ??= JSON.parse(document.getElementById('signs')?.textContent ?? '{}') as Partial<Record<Sign, string>>)[n] ?? ''
export const dress = (root: ParentNode = document) => {
  const L = [...root.querySelectorAll<HTMLElement>('[data-paper]')]; if (root instanceof HTMLElement && root.dataset.paper) L.unshift(root)
  for (const e of root.querySelectorAll<HTMLElement>('[data-sign]')) if (!e.firstElementChild) { e.innerHTML = sign(e.dataset.sign as Sign); e.setAttribute('aria-hidden', 'true') }
  for (const e of L) if (seen) seen.observe(e); else draw(e)
}
/** A line of the menu, or whatever has a sign and a word: other words, another sign, and the shape behind them stays. `on`: it is something that is either so or not, and a small switch at its end shows which. */
export const label = (e: HTMLElement, n: Sign, text: string, on?: boolean) => { let i = e.querySelector<HTMLElement>('[data-sign]'), t = e.querySelector<HTMLElement>('span'); if (!i) { i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); e.append(i) } if (!t) { t = document.createElement('span'); e.append(t) } if (i.dataset.sign !== n || !i.firstElementChild) { i.dataset.sign = n; i.innerHTML = sign(n) } t.textContent = text; if (on === undefined) return; if (!e.querySelector('.switch')) { const b = document.createElement('b'); b.className = 'switch'; e.append(b) } e.classList.toggle('off', !on); e.setAttribute('aria-pressed', String(on)) }
/** A new line of the menu. It stands before the one for the time of day, where the page has a menu. */
export const item = (id: string, name: string) => { const b = document.createElement('button'); b.id = id; b.type = 'button'; b.dataset.paper = 'row'; b.setAttribute('aria-label', name); const at = document.getElementById('disc'); if (at) at.before(b); else document.body.append(b); dress(b); return b }
/** A loose sheet with round corners and a slow edge, for a paper that does not reach the sides of the window. */
export const leaf = (w: number, h: number, seed: number): string => { const a = wander(seed); return `<path d="${path(round(w, h, 34, (t) => a(t) * 2.2))}"/>` }
/** One stroke of a broad brush, nearly level: full in the middle, ragged at both ends. */
const stroke = (x0: number, x1: number, y: number, w: number, tilt: number, r: () => number) => {
  let o = ''; const n = Math.max(4, Math.round(w / 3.4)), L = x1 - x0, bow = (r() - 0.5) * 10
  for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * 2 - 1, a = x0 + 34 * r() ** 2 + 16 * Math.abs(u) ** 3, b = x1 - 52 * r() ** 1.7 - 22 * Math.abs(u) ** 3, v = y + (u * w) / 2, t = (w / n) * 0.78, at = (x: number) => v + tilt * (x - (x0 + x1) / 2) + bow * Math.sin(((x - x0) / L) * Math.PI), m = (a + b) / 2
    o += `M${f(a)} ${f(at(a))}Q${f(lerp(a, m, 0.4))} ${f(at(lerp(a, m, 0.4)) - t)} ${f(m)} ${f(at(m) - t)}Q${f(lerp(m, b, 0.75))} ${f(at(lerp(m, b, 0.75)) - t)} ${f(b)} ${f(at(b))}Q${f(lerp(m, b, 0.75))} ${f(at(lerp(m, b, 0.75)) + t)} ${f(m)} ${f(at(m) + t)}Q${f(lerp(a, m, 0.4))} ${f(at(lerp(a, m, 0.4)) + t)} ${f(a)} ${f(at(a))}Z` }
  return o
}
/** A paper that fills w x h but for a band of `deep` px at one side, where the brush ran out: 'below' its lower edge is the ragged one, 'above' its upper one, 'left' its left one. Two paths: the paper, and thin paint that lets the land through. */
export const sheet = (w: number, h: number, seed: number, side: 'below' | 'above' | 'left', deep = 56): string => {
  const r = rng(seed * 131 + 7), L = side === 'left' ? h : w, D = side === 'left' ? w : h, k1 = r() * 6, k2 = r() * 6, e = (x: number) => D - deep * 0.56 + deep * 0.12 * Math.sin(x / (L * 0.23) + k1) + deep * 0.05 * Math.sin(x / (L * 0.08) + k2), P: P2[] = [[-20, -20], [L + 20, -20]]
  // It is reckoned with the ragged edge below; the other two are the same, turned.
  for (let i = 0; i <= 30; i++) { const x = L + 20 - ((L + 40) * i) / 30; P.push([x, e(x) + deep * 0.09]) }
  let o = 'M' + P.map((p) => p.map(f).join(' ')).join('L') + 'Z', thin = ''; const n = Math.max(6, Math.min(16, Math.round(L / 58)))
  for (let i = 0; i < n; i++) { const l = Math.min(L * 0.7, 150 + 190 * r()), x = L * ((i + 0.5) / n) + (r() - 0.5) * 60, y = e(x), a = -0.045 + (r() - 0.5) * 0.05, b = deep * (0.17 + 0.13 * r()); o += stroke(x - l / 2, x + l / 2, y + b * 0.12, b, a, r); if (i % 2) thin += stroke(x - l * 0.3, x + l * 0.66, y + b * (0.55 + 0.5 * r()), b * 0.8, a, r) }
  const turned = (d: string) => (side === 'below' ? d : d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => (side === 'above' ? `${f(+x)} ${f(h - +y)}` : `${f(w - +y)} ${f(+x)}`))); return `<path opacity=".5" d="${turned(thin)}"/><path d="${turned(o)}"/>`
}
