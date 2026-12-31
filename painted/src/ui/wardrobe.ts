/**
 * The place where the child is chosen: it stands in the meadow, alive, as large as the screen allows, and turns under the finger.
 *
 *   const w = makeWardrobe({ helper, rest, done })      helper() gives a second page-less worker (helper.ts), or null: then the page paints by itself
 *   w.open()   w.isOpen()   w.face(canvas)              face: the head of the child of now, as a small picture
 *
 * Every choice is worn at once and kept at once. Four words lead to all there is: face, hair, clothes, hat (with the headscarf and its own colours).
 */
import { childOf, newChild, stepChild, type Act } from '../child-acts'
import { paintBig, type Shot } from '../helper'
import type { Look, Pose } from '../child'
import { dress, sheet } from './paper'
import { anyLook, COLORS, HAIRCOLORS, HAIRS, HATS, keepLook, lookNow, OUTFITS, SKINS, veilOf, VEILS } from './look'
const FRONT = 1.4, MAKE = <K extends keyof HTMLElementTagNameMap>(t: K, o: Record<string, string> = {}, inner = '') => { const e = document.createElement(t); for (const k in o) e.setAttribute(k, o[k]); e.innerHTML = inner; return e }
type Tab = 'face' | 'hair' | 'clothes' | 'hat'
interface Job { n: number; look: Look; pose: Pose; art: number; /** Only the head and the shoulders. */ head: boolean; done: (s: Shot) => void; /** Of the large child: this one is never given up. */ large: boolean }
export function makeWardrobe(o: { helper: () => Worker | null; rest: () => boolean; done: (l: Look) => void }) {
  let look = lookNow(), box: HTMLDialogElement | null = null, /** Whoever wears a headscarf is asked about clothes first, not about hair. */ tab: Tab = look.hat === 'scarf' ? 'clothes' : 'hair', w: Worker | null = null, n = 0, jobs: Job[] = [], big: HTMLCanvasElement, stage: HTMLElement, panel: SVGSVGElement, body: HTMLElement, going = 0
  // ---------- painting: one after the other, the large child first
  const put = (j: Job) => { if (w) w.postMessage({ k: 'big', n: j.n, look: j.look, pose: j.pose, art: j.art, head: j.head }); else setTimeout(() => { const s = paintBig(j.look, j.pose, j.art, j.head); jobs.shift(); j.done(s); if (jobs[0]) put(jobs[0]) }, 0) }
  const ask = (l: Look, pose: Pose, art: number, done: Job['done'], first = false, large = first, head = false) => { const j = { n: ++n, look: { ...l }, pose, art, head, done, large }; if (first && jobs.length) jobs.splice(1, 0, j); else jobs.push(j); if (jobs.length === 1) put(j) }
  const hire = () => { if (w) return; try { w = o.helper() } catch { w = null } if (!w) return; const me = w; w.onmessage = (e) => { if (e.data.k !== 'big' || me !== w) return; const j = jobs.shift(); if (jobs[0]) put(jobs[0]); j?.done(e.data.s) }; w.onerror = () => { if (me !== w) return; me.terminate(); w = null; if (jobs[0]) put(jobs[0]) } }
  const picture = (s: Shot) => { const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(s.px), s.w, s.h), 0, 0); return c }
  const quiet = (yaw: number): Pose => ({ yaw, rig: childOf('stand', 1), t: 1, wind: 0.15 })
  /** The head, or the whole child, in a small picture: `wide` steps of the world from side to side. */
  const small = (c: HTMLCanvasElement, l: Look, what = '', there?: () => void) => { const whole = what === 'Clothes', near = what === 'Girl or boy', wide = near ? 14.5 : 23, dpr = Math.min(2, devicePixelRatio || 1), W = Math.round((c.clientWidth || 64) * dpr), H = Math.round((c.clientHeight || 64) * dpr), word = near && H < 130 * dpr ? 13 * dpr : 0, k = whole ? H / 35 : near ? Math.min(W / wide, (H - word) / 15.5) : Math.max(Math.min(W / wide, H / 17), H / 37); ask(l, quiet(whole ? 1.25 : what === 'Hair' && l.hair === 'ponytail' ? 0.55 : 1.42), Math.max(3, Math.min(whole ? 8 : 24, Math.round(k))), (s) => { c.width = W; c.height = H; const g = c.getContext('2d')!, z = k / s.a; g.imageSmoothingQuality = 'high'; g.drawImage(picture(s), W / 2 - s.ox * z, whole ? H + k * 6 - s.oy * z : near ? (H - word) * 0.48 - k * 7.8 : Math.max(k * 1.2, k * 39.3 - s.oy * z), s.w * z, s.h * z); there?.() }, false, false, !whole) }
  // ---------- the choices
  const same = { face: () => [look.skin, look.body, look.hair, look.hairColor], hair: () => [look.skin, look.hairColor, look.body], clothes: () => [look.skin, look.hair, look.hairColor, look.color, look.hat === 'scarf' ? look.veil : ''], hat: () => [look.skin, look.hair, look.hairColor, look.color, look.veil] }
  let shown = ''
  const group = (name: string, kind: 'dab' | 'pic', L: [string, string, string?][], now: string | undefined, pick: (v: string) => void, as?: (v: string) => Look) => {
    const g = MAKE('div', { role: 'radiogroup', 'aria-label': name, class: kind + 's on-paper' }); L.forEach(([v, word, c], i) => {
      const b = MAKE('button', { type: 'button', role: 'radio', 'aria-label': word, 'aria-checked': String(v === now), tabindex: v === now || (!L.some((q) => q[0] === now) && !i) ? '0' : '-1', 'data-paper': kind, 'data-seed': String((i * 7 + L.length) % 90), 'data-v': v }, kind === 'pic' ? '<canvas></canvas>' + (name === 'Girl or boy' ? '<span class="w-word">' + word + '</span>' : '') : ''); if (c) b.style.setProperty('--c', c)
      b.addEventListener('click', () => { for (const q of g.children) { q.setAttribute('aria-checked', String(q === b)); (q as HTMLElement).tabIndex = q === b ? 0 : -1 } pick(v) }); g.append(b); if (as) requestAnimationFrame(() => small(b.firstElementChild as HTMLCanvasElement, as(v), name)) })
    // The arrows go from one to the next, as in every row of choices.
    g.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const B = [...g.children] as HTMLElement[], q = B[(B.indexOf(document.activeElement as HTMLElement) + d + B.length) % B.length]; q.focus(); q.click() }); return g }
  const fill = (force = true) => {
    const key = tab + JSON.stringify(same[tab]()) + (tab === 'hat' ? look.hat === 'scarf' : ''); if (!force && key === shown) return; shown = key; jobs = jobs.filter((j, i) => !i || j.large)
    const at = (document.activeElement as HTMLElement | null)?.dataset?.v, G: (HTMLElement | null)[] = [], bare: Look = { ...look, hat: 'none' }
    if (tab === 'face') G.push(group('Girl or boy', 'pic', [['girl', 'Girl'], ['boy', 'Boy']], look.body, (v) => wear({ body: v as any }), (v) => ({ ...bare, body: v as any })), group('Skin', 'dab', SKINS, look.skin, (v) => wear({ skin: v as any })))
    // Whoever chooses hair wants to see it: a hat or a scarf comes off for that.
    if (tab === 'hair') G.push(group('Hair', 'pic', HAIRS, look.hair, (v) => wear({ hair: v as any, hat: look.hat === 'scarf' ? 'none' : look.hat }), (v) => ({ ...bare, hair: v as any })), group('Colour of the hair', 'dab', HAIRCOLORS, look.hairColor, (v) => wear({ hairColor: v as any, hat: look.hat === 'scarf' ? 'none' : look.hat })))
    if (tab === 'clothes') G.push(group('Clothes', 'pic', OUTFITS, look.outfit, (v) => wear({ outfit: v as any }), (v) => ({ ...look, outfit: v as any })), group('Colour of the clothes', 'dab', COLORS, look.color, (v) => wear({ color: v as any })))
    if (tab === 'hat') G.push(group('Hat or headscarf', 'pic', HATS, look.hat, (v) => wear({ hat: v as any }), (v) => ({ ...look, hat: v as any })), look.hat === 'scarf' ? group('Colour of the headscarf', 'dab', VEILS, veilOf(look), (v) => wear({ veil: v as any })) : null)
    body.dataset.tab = tab; body.replaceChildren(...G.filter((g): g is HTMLElement => !!g)); dress(body); if (at) (body.querySelector(`[data-v="${at}"]`) as HTMLElement | null)?.focus({ preventScroll: true })
  }
  const wear = (c: Partial<Look>) => { const veil = look.hat === 'scarf' && c.hat === undefined; look = { ...look, ...c }; keepLook(look); if (!('hat' in c) || veil) spin(1); else spin(-1); fill(false); fresh = true; still = null }
  // ---------- the child, alive. The finger turns it, and it swings back to us like something with weight.
  const kid = newChild(0, 0, FRONT); let yaw = FRONT, vy = 0, act: Act = 'stand', until = 0, held: { x: number; id: number } | null = null, fresh = true, waits = false, last = 0, T = 0, came = 0
  const spin = (d: number) => { if (!o.rest()) vy += d * 3.4 }
  const tick = (t: number) => {
    if (!box?.open) { going = 0; return } going = requestAnimationFrame(tick); const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t; T += dt
    if (!held) { vy += (-(yaw - FRONT) * 15 - vy * 5.2) * dt; yaw += vy * dt; while (yaw > FRONT + Math.PI) yaw -= Math.PI * 2; while (yaw < FRONT - Math.PI) yaw += Math.PI * 2 }
    // While it turns or laughs it is painted from moment to moment, as finely as this device can in good time. When it stands, it is painted once, as finely as it is seen, and once with its eyes shut: then it breathes and blinks by itself, and nobody waits for a slow phone.
    const lively = !!held || T < until + 0.5 || Math.abs(vy) > 0.12 || Math.abs(yaw - FRONT) > 0.03 || kid.blend < 1; if (lively) { still = null; kid.yaw = yaw; stepChild(kid, dt, { x: 0, y: 0, act: T < until ? act : 'stand', yaw, wind: 0.5 + 0.35 * Math.sin(T * 0.9) + 0.2 * Math.sin(T * 2.3) }) }
    big.classList.toggle('still', !!still && still.length > 1)
    if (still?.length === 2) { const shut = (T - restAt) % 3.7 > 3.58 || Math.abs(((T - restAt) % 11.1) - 7.75) < 0.06; if (shut !== blinks) { blinks = shut; lay(still[shut ? 1 : 0]) } }
    if (waits || (still && !fresh)) return
    const r = stage.getBoundingClientRect(), k = scale(r), my = ++turn, from = performance.now(); waits = true; fresh = false
    if (lively) ask(look, kid.pose, Math.round(Math.max(3, Math.min(quick, k))), (s) => { waits = false; const ms = performance.now() - from; if (ms > 48 && quick > 3.6) quick -= 0.25; else if (ms < 26 && quick < 11) quick += 0.1; lay(place(s, k)) }, true)
    else { const L: HTMLCanvasElement[] = []; still = []; const P = kid.pose, shut: Pose = { ...P, rig: { ...P.rig, face: { ...P.rig.face, lid: 0.1, smile: Math.min(P.rig.face.smile, 0.35) } } }, open: Pose = { ...P, rig: { ...P.rig, face: { ...P.rig.face, lid: Math.max(0.96, P.rig.face.lid) } } }, fine = Math.max(4, Math.min(14, Math.round(k))); [open, shut].forEach((q, i) => ask(look, q, fine, (s) => { if (!i) waits = false; if (my !== turn || !still) return; L.push(place(s, k)); if (!i) lay(L[0]); else { still = L; restAt = T; blinks = false } }, !i, true)) }
  }
  let still: HTMLCanvasElement[] | null = null, restAt = 0, blinks = false, turn = 0, /** So finely it is painted while it moves; on a large screen it begins finer, and a slow one finds its own way down. */ quick = innerWidth > 1000 ? 8 : 5
  /** Little room for the child: then the question above it is only read out. */
  const low = () => stage.clientHeight < 300 && innerHeight >= innerWidth
  /** So many pixels of the glass are one step of the world. */
  const scale = (r: DOMRect) => Math.min((r.height - (low() ? 48 : 64)) * (low() ? 0.93 : 0.86) / 45, r.width * 0.8 / 34) * Math.min(2, devicePixelRatio || 1)
  const place = (s: Shot, k: number) => {
    const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), W = (c.width = Math.round(stage.clientWidth * dpr)), H = (c.height = Math.round(stage.clientHeight * dpr)), g = c.getContext('2d')!, z = k / s.a, y = H - (innerWidth > innerHeight ? H / dpr * 0.1 : low() ? 52 : 64) * dpr
    g.translate(W / 2 + k * 2, y); g.scale(1, 0.26); const dark = g.createRadialGradient(0, 0, 0, 0, 0, k * 13); dark.addColorStop(0, 'rgba(14,50,46,.55)'); dark.addColorStop(0.55, 'rgba(14,50,46,.3)'); dark.addColorStop(1, 'rgba(14,50,46,0)'); g.fillStyle = dark; g.beginPath(); g.arc(0, 0, k * 13, 0, 7); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0)
    g.imageSmoothingQuality = 'high'; g.filter = 'blur(' + (k / 40).toFixed(2) + 'px)'; g.drawImage(picture(s), W / 2 - s.ox * z, y - s.oy * z, s.w * z, s.h * z); g.filter = 'none'
    // The grass of the meadow stands before its feet. Where a blade is, the child is taken away again, so what one sees there is the painted meadow itself, in its own light and as soft as it is; and each blade has a little shade and a little sun. It grows from just below the soles, wherever those have come out.
    const size = Math.round(k); if (size !== footAt) { footAt = size; foot = 0 } foot = Math.max(foot, (s.h - s.oy) * z); const [cutOut, sun] = tuft(size), gy = Math.round(y + foot + 6 * dpr) - cutOut.height, gx = Math.round(W / 2 - cutOut.width / 2)
    g.globalCompositeOperation = 'destination-out'; g.drawImage(cutOut, gx, gy); g.globalCompositeOperation = 'source-over'; g.drawImage(sun, gx, gy); return c
  }
  let footAt = 0, foot = 0, tufts: [number, HTMLCanvasElement[]] | null = null
  /** Broad soft blades in front of the feet, k pixels to a step of the world: once as a shape, once as the light on it. Its lower edge is where they spring from. */
  const tuft = (k: number) => {
    if (tufts?.[0] === k) return tufts[1]; const w = Math.round(k * 34), h = Math.round(k * 8), L: number[][] = []; let r = 11; const die = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646
    // Thick before the boots, lower and thinner to both sides, where it goes over into the meadow. All of it leans with the strokes of the painting.
    for (let i = 0; i < 46; i++) { const u = ((i + die()) / 46) * 2 - 1, d = Math.abs(u), side = 1 - d ** 2.4; L.push([w / 2 + u * k * 14.5, h - k * 0.3 - die() * k * 1.7 * side, k * (1.4 + (2.4 + 2 * die()) * side), k * (0.85 + 0.75 * die()), (0.25 + 0.6 * die()) * (die() < 0.12 ? -0.5 : 1), die(), side]) }
    L.sort((a, b) => a[1] - b[1]); const blade = (g: CanvasRenderingContext2D, [x, y, l, b, a]: number[], thin = 1) => { const X = x + l * a, Y = y - l, m = x + l * a * 0.25, n = y - l * 0.55; g.beginPath(); g.moveTo(x - (b / 2) * thin, y); g.quadraticCurveTo(m - (b * 0.62) * thin, n, X, Y); g.quadraticCurveTo(m + b * 0.62, n, x + b / 2, y); g.closePath() }
    const out = [0, 1].map((n) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.filter = `blur(${(k * 0.09).toFixed(2)}px)`; if (!n) { g.beginPath(); g.ellipse(w / 2, h, k * 13, k * 3.3, 0, 0, 7); g.fill() } for (const q of L) { const e = q[6]; if (!n) { g.fillStyle = `rgba(0,0,0,${(0.35 + 0.65 * Math.min(1, e * 1.6)).toFixed(2)})`; blade(g, q); g.fill() } else { const v = q[5]; g.fillStyle = v < 0.5 ? `rgba(24,84,54,${(0.3 * e).toFixed(2)})` : `rgba(214,232,112,${(0.34 * e * v).toFixed(2)})`; blade(g, q, v < 0.5 ? -0.1 : 0.2); g.fill() } } return c }); tufts = [k, out]; return out
  }
  const lay = (c: HTMLCanvasElement) => { if (big.width !== c.width || big.height !== c.height) { big.width = c.width; big.height = c.height } const g = big.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0); if (!came) { came = 1; big.classList.add('on') } }
  const edge = () => { if (!box?.open) return; box.classList.remove('tight'); box.classList.toggle('tight', low() || (box.querySelector('#w-ask') as HTMLElement).offsetHeight > stage.clientHeight * 0.22); const p = panel.parentElement!, side = innerWidth > innerHeight, w = p.offsetWidth, h = p.offsetHeight, d = 46; panel.setAttribute('width', String(w + (side ? d : 0))); panel.setAttribute('height', String(h + (side ? 0 : d))); panel.style.left = side ? -d + 'px' : '0'; panel.style.top = side ? '0' : -d + 'px'; panel.innerHTML = side ? sheet(w + d, h, 6, 'left', d * 1.4) : sheet(w, h + d, 4, 'above', d * 1.4) }
  const build = () => {
    box = MAKE('dialog', { id: 'wear', 'aria-label': 'Who is exploring?' }, '<div id="w-land"></div><h2 id="w-ask" data-paper="bubble" data-seed="9">Who is exploring?</h2><div id="w-stage"><canvas></canvas></div><div id="w-panel"><svg aria-hidden="true"></svg><div id="w-tabs" role="tablist"></div><div id="w-body" role="tabpanel"></div><div id="w-go"><button type="button" id="w-any" class="on-paper" data-paper="wide" data-seed="5">Surprise</button><button type="button" id="w-done" class="on-paper" data-paper="sun" data-seed="11">Ready</button></div></div>')
    document.body.append(box); const $ = (s: string) => box!.querySelector(s) as HTMLElement; stage = $('#w-stage'); big = $('#w-stage canvas') as HTMLCanvasElement; panel = $('#w-panel>svg') as unknown as SVGSVGElement; body = $('#w-body')
    const T4: [Tab, string][] = [['face', 'Face'], ['hair', 'Hair'], ['clothes', 'Clothes'], ['hat', 'Hat']]; T4.forEach(([t, word], i) => { const b = MAKE('button', { type: 'button', role: 'tab', 'aria-selected': String(t === tab), 'data-paper': 'chip', 'data-seed': String(i + 5), tabindex: t === tab ? '0' : '-1' }, '<i data-sign="' + t + '"></i><span>' + word + '</span><span class="chip-line"></span>'); b.addEventListener('click', () => { tab = t; for (const q of $('#w-tabs').children) { q.setAttribute('aria-selected', String(q === b)); (q as HTMLElement).tabIndex = q === b ? 0 : -1 } fill() }); $('#w-tabs').append(b) })
    $('#w-tabs').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const B = [...$('#w-tabs').children] as HTMLElement[], q = B[(B.indexOf(document.activeElement as HTMLElement) + d + 4) % 4]; q.focus(); q.click() })
    $('#w-any').addEventListener('click', () => { look = { ...anyLook(), body: look.body }; keepLook(look); act = 'laugh'; until = T + 1.5; if (!o.rest()) vy += 9; fresh = true; still = null; fill() }); $('#w-done').addEventListener('click', () => box!.close())
    stage.addEventListener('pointerdown', (e) => { held = { x: e.clientX, id: e.pointerId }; vy = 0; stage.setPointerCapture(e.pointerId) }); stage.addEventListener('pointermove', (e) => { if (!held || held.id !== e.pointerId) return; const d = (e.clientX - held.x) * -0.013; held.x = e.clientX; yaw += d; vy = vy * 0.6 + d * 60 * 0.4; fresh = true }); for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { held = null })
    // What is pressed here is not for the valley behind.
    for (const n of ['keydown', 'keyup', 'pointerdown', 'pointerup']) box.addEventListener(n, (e) => e.stopPropagation()); box.addEventListener('close', () => { box!.classList.remove('on'); jobs = []; waits = false; still = null; turn++; w?.terminate(); w = null; o.done(look) }); addEventListener('resize', () => { edge(); fresh = true; still = null })
    dress(box); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(edge).observe(panel.parentElement!)
  }
  return { isOpen: () => !!box?.open, look: () => look, face: (c: HTMLCanvasElement, there?: () => void) => { hire(); small(c, look, '', there) }, rest: () => { if (!box?.open && !jobs.length) { w?.terminate(); w = null } },
    open: () => { if (!box) build(); if (box!.open) return; look = lookNow(); hire(); box!.showModal(); void box!.offsetWidth; box!.classList.add('on'); edge(); fill(); last = 0; yaw = FRONT; vy = 0; act = 'wave'; until = T + 1.9; fresh = true; still = null; if (!going) going = requestAnimationFrame(tick) } }
}
