/** The old school workbook: shut, with a name on it, and open at its last page. World px; 2 art px to one. One picture is 400 x 520. */
import { G, clamp, curve, fade, glow, lerp, lin, poly, ramp, ribbon, rng, trace, vn } from './lib'
import { draw, plan, type Try } from './hand'
import { write } from './letters'
export const BW = 400, BH = 520
const line = (a: number[], b: number[], n: number, wob: number, s: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = (vn(t * l * 0.045, s, 2) - 0.5) * wob * Math.sin(Math.PI * t) ** 0.4; return [x - ((b[1] - a[1]) / l) * e, y + ((b[0] - a[0]) / l) * e] })
const beam = (g: G, a: number) => { g.save(); g.globalCompositeOperation = 'soft-light'; poly(g, [[-20, 40], [190, -20], [430, 330], [270, 540], [130, 540]], fade('#ffdf9a', a)); g.restore() }
/** Kitchen boards in the last light: big washes first, then few sure strokes along the grain. */
export function boards(g: G) {
  const T = ['#432b3e', '#5f3d42', '#81543f', '#a57145', '#c79157', '#e6b877']; g.fillStyle = T[2]; g.fillRect(0, 0, BW, BH); const r = rng(41), Y = [0, 74, 151, 226, 304, 379, 455, 530]
  for (let i = 0; i < Y.length - 1; i++) {
    const y0 = Y[i], y1 = Y[i + 1], k = 0.44 + (r() - 0.5) * 0.12; g.save(); g.beginPath(); g.rect(0, y0, BW, y1 - y0); g.clip(); g.fillStyle = ramp(T, k); g.fillRect(0, y0, BW, y1 - y0)
    // Grain: long flames round a knot, and thin strokes beside them.
    const kx = r() * 400, ky = lerp(y0, y1, 0.3 + r() * 0.4), wood = (y: number, x: number) => y + (y - ky) * 0.5 * Math.exp(-(((x - kx) / 50) ** 2)) * Math.exp(-(((y - ky) / 26) ** 2)) + (vn(x * 0.012, i * 7, 3) - 0.5) * 9
    for (let q = 0; q < 26; q++) { const y = lerp(y0 - 4, y1 + 4, r()), x = r() * 420 - 60, l = 60 + r() * 190, up = r() < 0.52, P: number[][] = []; for (let s = 0; s <= 14; s++) { const X = x + (l * s) / 14; P.push([X, wood(y, X)]) } const w = 0.7 + r() * r() * 5.5; ribbon(g, P, (t) => w * Math.sin(Math.PI * clamp(t)) ** 0.6, fade(ramp(T, k + (up ? 0.1 : -0.1) + (r() - 0.5) * 0.06), 0.62)) }
    if (i % 3 === 1) { g.fillStyle = ramp(T, k - 0.17); g.beginPath(); g.ellipse(kx, ky, 8, 4.4, 0.1, 0, 6.3); g.fill(); g.fillStyle = ramp(T, k - 0.28); g.beginPath(); g.ellipse(kx + 1, ky + 0.4, 4.4, 2.4, 0.1, 0, 6.3); g.fill() }
    g.restore()
    ribbon(g, line([-6, y0 + 0.4], [BW + 6, y0 + 0.4], 26, 1.6, i), 2.5, '#38223a'); ribbon(g, line([-6, y0 + 2.3], [BW + 6, y0 + 2.3], 26, 1.6, i), (t) => 1.3 * vn(t * 16, i, 1), fade(T[5], 0.75))
    const j = 60 + r() * 290; ribbon(g, line([j, y0], [j + 1, y1], 8, 1.4, i + 9), 1.8, '#3d263b'); for (const s of [-9, 9]) for (const y of [y0 + 13, y1 - 12]) { g.fillStyle = '#4a3040'; g.beginPath(); g.ellipse(j + s, y, 1.7, 1.5, 0, 0, 6.3); g.fill(); g.fillStyle = fade(T[5], 0.7); g.beginPath(); g.ellipse(j + s + 0.5, y + 0.8, 0.9, 0.5, 0.5, 0, 6.3); g.fill() }
  }
  // Light from a low window, upper left, and evening in the corners.
  beam(g, 1)
  glow(g, 400, 40, 190, 170, '#2c2048', 0.5); glow(g, 20, 520, 210, 170, '#2c2048', 0.42)
}
/** Soft places on paper or card: old damp, hands, sun. One flat tone whose edge is broken by the brush, and a few dry strokes beyond it. */
export const wash = (g: G, x: number, y: number, rx: number, ry: number, c: string, a: number, s: number) => {
  const at = (q: number, k = 1) => { const w = (0.7 + 0.42 * vn(Math.cos(q) * 1.1 + 4, Math.sin(q) * 1.1 + s, 3) + 0.2 * vn(Math.cos(q) * 4 + s, Math.sin(q) * 4 + 9, 5)) * k; return [x + Math.cos(q) * rx * w, y + Math.sin(q) * ry * w] }, n = Math.round(24 + (rx + ry) * 0.5)
  for (const [k, o] of [[1, 0.42], [0.9, 0.36], [0.78, 0.3]]) poly(g, Array.from({ length: n }, (_, i) => { const p = at((i / n) * 6.283, k); return [p[0] + (vn(i * 0.9, s + k * 9, 1) - 0.5) * rx * 0.07, p[1] + (vn(i * 0.9, s + k * 9 + 20, 2) - 0.5) * ry * 0.03] }), fade(c, a * o))
  const r = rng(s * 77 + 1); for (let i = 0; i < 18; i++) { const p = at(r() * 6.283, 0.9 + r() * 0.2), l = rx * (0.06 + 0.13 * r()); ribbon(g, [[p[0] - l, p[1] + 0.6], [p[0], p[1]], [p[0] + l, p[1] + 0.4]], 0.6 + r() * ry * 0.03, fade(c, a * 0.5)) }
}
export function shut(g: G) {
  boards(g); g.save(); g.translate(204, 262); g.rotate(-0.055)
  const w = 119, h = 164, r = rng(9)
  // It is thin and lies a little hollow: its shade is wider where the corner stands up.
  poly(g, [[-w + 9, -h + 14], [w + 9, -h + 12], [w + 17, h + 10], [w - 10, h + 15], [-w + 10, h + 10]], fade('#2b1b3c', 0.32)); poly(g, [[-w + 4, -h + 8], [w + 5, -h + 7], [w + 9, h + 5], [-w + 4, h + 6]], fade('#2b1b3c', 0.55))
  // The leaves inside, a finger's breadth of them.
  poly(g, line([-w + 4, h - 3], [w + 2.6, h + 3], 18, 1, 3).concat([[w + 3, -h + 5], [w - 6, -h + 4]]), '#cdb58d'); for (let i = 0; i < 3; i++) { ribbon(g, line([-w + 6, h - 1 + i * 1.3], [w + 1 + i * 0.6, h + i * 1.4], 14, 0.6, i), 0.6, i % 2 ? '#8d7466' : '#f4e6c4'); ribbon(g, line([w + 0.6 + i * 0.8, -h + 6], [w + 0.9 + i * 0.8, h], 14, 0.6, i + 5), 0.5, i % 2 ? '#8d7466' : '#f4e6c4') }
  const edge = [...line([-w, -h + 2], [w - 7, -h], 22, 1.8, 1), [w - 2, -h + 2.5], ...line([w, -h + 9], [w + 0.4, h - 26], 26, 2.2, 2), ...line([w - 5, h - 9], [w - 21, h + 0.5], 4, 1, 4), ...line([w - 26, h + 0.6], [-w, h - 0.6], 22, 1.6, 5)]
  g.save(); trace(g, edge); g.fillStyle = '#4d8088'; g.fill(); g.clip()
  // Faded card: washed-out in the middle of the light, deeper where hands did not reach.
  wash(g, -20, -60, 120, 110, '#6b9e9c', 0.6, 2); wash(g, -45, -95, 82, 62, '#8bb7a8', 0.45, 5); wash(g, 70, 118, 82, 70, '#386478', 0.5, 7); wash(g, 96, -20, 34, 110, '#3f6e7e', 0.4, 9); wash(g, -60, 100, 52, 40, '#6b9e9c', 0.35, 12)
  for (let i = 0; i < 60; i++) { const x = -w + r() * 2 * w, y = -h + r() * 2 * h, l = 8 + r() * 30, a = 1.35 + (r() - 0.5) * 0.5; ribbon(g, [[x, y], [x + (Math.cos(a) * l) / 2 + 1, y + (Math.sin(a) * l) / 2], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 0.6 + r() * 1.6, fade(r() < 0.55 ? '#a4cbb6' : '#2f5a70', 0.16)) }
  // Cloth over the back, once red.
  poly(g, [[-w - 2, -h - 2], [-w + 21, -h - 2], ...line([-w + 21, -h], [-w + 20, h], 20, 1.2, 8), [-w - 2, h + 2]], '#8f4650'); poly(g, [[-w - 2, -h - 2], [-w + 7, -h - 2], [-w + 6, h + 2], [-w - 2, h + 2]], '#6d3448'); ribbon(g, line([-w + 11, -h], [-w + 10, h], 24, 2, 6), (t) => 5 * (0.4 + vn(t * 9, 3, 1)), '#b0625a'); ribbon(g, line([-w + 21.4, -h], [-w + 20.4, h], 20, 1.2, 8), 1, fade('#24384f', 0.6))
  for (let i = 0; i < 52; i++) { const y = -h + (i / 52) * 2 * h; ribbon(g, [[-w + 2, y + 1], [-w + 11, y], [-w + 19, y + 0.6]], 0.6, fade(i % 2 ? '#d9907a' : '#5b2a40', 0.3)) }
  // Two creases from being bent, and the place where the leg of the table stood: a square pressed into the card.
  ribbon(g, line([w - 74, h + 2], [w + 2, h - 92], 16, 5, 11), (t) => 1.2 + 0.8 * t, fade('#24485c', 0.7)); ribbon(g, line([w - 72.6, h + 3], [w + 3, h - 90.4], 16, 5, 11), 1.1, fade('#c4dcc4', 0.75))
  g.save(); g.translate(48, 98); g.rotate(0.13); const d = 23, sq = curve([[-d, -d + 1], [0, -d], [d - 1, -d], [d, 0], [d, d], [0, d - 0.5], [-d, d], [-d - 0.6, 0]], true, 1), box = (e: number) => sq.map(([x, y]) => [x * e, y * e])
  poly(g, box(1.1), fade('#2f5a6c', 0.35)); poly(g, box(1), '#3a6573'); poly(g, [[-d + 4, -d + 5], [d, -d + 5], [d, d], [-d + 4, d]], '#588a8e'); ribbon(g, [[-d + 1, d], [0, d + 0.6], [d + 0.6, d], [d + 0.8, 0], [d, -d + 2]], (t) => 1.9 * Math.sin(Math.PI * clamp(t * 0.9 + 0.05)), '#b9d7c2'); for (let i = 0; i < 9; i++) ribbon(g, [[-12 + r() * 20, -12 + r() * 24], [-2 + r() * 14, -8 + r() * 20]], 0.6, fade('#cfe3cc', 0.45)); g.restore()
  // Edges rubbed down to the pale card.
  const rub = (a: number[], b: number[], n: number, s: number) => { for (let i = 0; i < n; i++) { const t = r(), l = 3 + r() * 13, dx = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), dy = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t); ribbon(g, [[x - dx * l, y - dy * l], [x - dy * r() * s, y + dx * r() * s], [x + dx * l, y + dy * l]], 1 + r() * 2.2, r() < 0.6 ? '#b8d0bb' : '#dfe3c9') } }
  rub([w, -h + 10], [w, h - 20], 20, 2); rub([-w + 24, h], [w - 24, h], 16, -2); rub([-w + 24, -h], [w, -h], 13, 2)
  wash(g, w - 1, -h + 2, 11, 9, '#dcdcc2', 0.95, 21); wash(g, w - 3, -h + 4, 5, 4, '#f3ecd2', 1, 4)
  g.restore()
  // The corner that has been folded so often that it stays up: the leaves show, and the pale back of the card.
  poly(g, [[w + 1, h - 27], [w + 2, h + 1], [w - 26, h + 1]], '#e9dab4'); ribbon(g, [[w + 1, h - 9], [w - 9, h + 1]], 0.6, '#b89f80'); poly(g, [[w + 0.6, h - 27.5], [w - 26, h + 0.8], [w - 24, h - 12], [w - 17, h - 24]], fade('#1f3a4c', 0.5)); poly(g, curve([[w + 0.6, h - 27.5], [w - 9, h - 25], [w - 18.5, h - 20], [w - 22.5, h - 12], [w - 26, h + 0.8]], false, 4), '#d5d6bd'); poly(g, [[w + 0.6, h - 27.5], [w - 13, h - 13.4], [w - 26, h + 0.8], [w - 19, h - 13.5]], '#f0ead2')
  // The label. One edge has come away.
  g.save(); g.translate(12, -72); g.rotate(0.02); const L = 79, M = 46, cut = 7, lab = (e: number) => [[-L + e + cut, -M + e], [L - e - cut, -M + e], [L - e, -M + e + cut], [L - e, M - e - cut], [L - e - cut, M - e], [-L + e + cut, M - e], [-L + e, M - e - cut], [-L + e, -M + e + cut]]
  poly(g, lab(-1).map(([x, y]) => [x + 1.6, y + 2.2]), fade('#1f3f55', 0.5)); poly(g, lab(0), '#f6e9c6'); g.save(); trace(g, lab(0)); g.clip(); wash(g, 44, 26, 50, 26, '#e6cf9f', 0.8, 3); wash(g, -64, -30, 30, 20, '#fff7e0', 0.9, 6); wash(g, -40, 34, 30, 9, '#dcc08f', 0.5, 8); g.restore()
  poly(g, [[L - 17, M], [L, M - 17], [L, M - cut], [L - cut, M]], '#c9ac80'); poly(g, [[L - 17, M], [L, M - 17], [L - 13.5, M - 13.5]], '#fff6dc'); g.strokeStyle = '#a4574f'; g.lineWidth = 1.1; for (const e of [4]) { const q = lab(e); g.beginPath(); g.moveTo(q[4][0] - 8, q[4][1]); for (const i of [5, 6, 7, 0, 1, 2]) g.lineTo(q[i][0], q[i][1]); g.lineTo(q[3][0], q[3][1] - 8); g.stroke() }
  for (const y of [-7.4, 28.6]) ribbon(g, line([-L + 12, y], [L - 13, y + 0.3], 16, 0.8, y), (t) => 0.8 + 0.3 * vn(t * 20, y, 1), '#93a8b8')
  write(g, 'Ahraz', -60, -8.2, 13.2, 3, { width: 1.9, ink: '#2a2440', pale: '#5d5a80', climb: -0.02 }); write(g, 'Arifuddin', -64, 28, 12.7, 14, { width: 1.85, ink: '#2a2440', pale: '#5d5a80', tight: 0.42, climb: 0.2 })
  g.restore(); g.restore()
  g.save(); g.translate(0, 0); beam(g, 0.35); g.restore(); glow(g, 90, 90, 210, 190, '#ffe6ae', 0.16, 'screen'); glow(g, 390, 510, 190, 190, '#241a44', 0.45)
}
/** Where the small tries stand: corner x, y, side, turned, what is there. The margin of the page is as wide as one square, so paper, margin line and neighbours lend their sides. */
const M0 = 54
export function open(g: G) {
  boards(g); g.save(); g.translate(-4, 0); g.rotate(0.012)
  const X0 = 26, X1 = 322, Y0 = 30, Y1 = 494, r = rng(23)
  poly(g, [[X0 + 6, Y0 + 14], [420, Y0 + 8], [420, Y1 + 12], [X0 + 10, Y1 + 13]], fade('#2b1b3c', 0.5)); poly(g, [[X0 - 2, Y0 + 10], [420, Y0], [420, Y1 + 5], [X0 + 2, Y1 + 6]], fade('#2b1b3c', 0.35))
  // The cover sticks out, then the inside of its back on the right, grey card.
  poly(g, line([X0 - 4, Y0 - 3], [X0 - 3, Y1 + 4], 20, 1.6, 2).concat([[420, Y1 + 5], [420, Y0 - 4]]), '#467682'); ribbon(g, line([X0 - 3, Y0], [X0 - 2.4, Y1 + 2], 20, 1.6, 2), 1.6, '#b8d0bb')
  g.save(); g.beginPath(); g.rect(X1 - 4, Y0 - 1, 100, Y1 - Y0 + 3); g.clip(); g.fillStyle = '#f0e2bf'; g.fillRect(X1 - 4, Y0 - 2, 110, Y1 - Y0 + 5); wash(g, X1 + 50, 130, 60, 150, '#fbf1d6', 0.7, 3); wash(g, X1 + 80, 440, 70, 90, '#e4cfa2', 0.6, 5); for (let i = 0; i < 40; i++) { const x = X1 + r() * 90, y = Y0 + r() * 460; ribbon(g, [[x, y], [x + 3 + r() * 8, y + (r() - 0.5) * 3]], 0.7, fade(r() < 0.5 ? '#8f7d72' : '#efe2c2', 0.55)) } g.restore()
  // The last page. Nothing holds it flat any more.
  const page = [...line([X0, Y0 + 1.5], [X1, Y0], 26, 1.2, 1), ...line([X1, Y0], [X1 + 1, Y1], 20, 0.6, 3), ...line([X1 + 1, Y1], [X0 + 19, Y1 + 1], 24, 1.6, 5), ...line([X0 + 15, Y1 - 1.4], [X0 + 0.4, Y1 - 15], 4, 1.6, 6), ...line([X0, Y1 - 19], [X0, Y0 + 4], 28, 1.4, 7)]
  poly(g, page.map(([x, y]) => [x + 2, y + 2.4]), fade('#4b2f45', 0.4)); g.save(); trace(g, page); g.fillStyle = '#f7ebca'; g.fill(); g.clip()
  wash(g, 110, 130, 150, 130, '#fff6de', 0.9, 2); wash(g, 250, 420, 120, 110, '#ecd9ae', 0.75, 4); wash(g, 60, 470, 70, 50, '#e4cb9a', 0.55, 6); wash(g, 300, 60, 40, 60, '#e9d6ab', 0.6, 8); wash(g, 175, 300, 90, 60, '#fdf3d8', 0.7, 11)
  for (let i = 0; i < 26; i++) { g.fillStyle = fade('#c59a63', 0.16 + 0.2 * r()); g.beginPath(); g.ellipse(X0 + r() * 290, Y0 + r() * 460, 0.6 + r() * 1.6, 0.5 + r() * 1.3, r() * 3, 0, 6.3); g.fill() }
  // The ruling, printed long ago: pale blue, and a pink line for the margin.
  const top = Y0 + M0, gap = 18; for (let i = 0, y = top; y < Y1 - 6; y += gap, i++) ribbon(g, line([X0 - 2, y + 0.6], [X1 + 2, y], 22, 0.7, i + 30), (t) => 0.75 + 0.35 * vn(t * 24, i, 2), fade('#7fa3c4', i ? 0.62 : 0.85)); ribbon(g, line([X0 + M0, Y0 - 2], [X0 + M0 + 0.8, Y1 + 2], 24, 0.7, 50), (t) => 0.9 + 0.3 * vn(t * 22, 1, 3), fade('#d8808a', 0.8))
  // The table leg has pressed through all the leaves: only light and shade tell of it.
  g.save(); g.translate(228, 352); g.rotate(-0.13); const q = 24; g.fillStyle = fade('#d9bf90', 0.33); g.fillRect(-q, -q, 2 * q, 2 * q); ribbon(g, [[-q, q], [-q, 0], [-q, -q], [0, -q], [q, -q]], (t) => 2.4 * Math.sin(Math.PI * clamp(t)), fade('#b08f78', 0.55)); ribbon(g, [[-q + 2, q], [0, q + 0.4], [q, q], [q + 0.3, 0], [q, -q + 2]], 1.8, fade('#fffbea', 0.95)); g.restore()
  // Sums, in lead. The last one was never worked out: something else had begun.
  const lead = { lead: true, width: 1.15, ink: '#57525c', pale: '#a59c96', shake: 1.2 }, sums = ['7 + 5 = 12', '8 + 6 = 14', '9 + 4 = 13', '6 + 7 = 13', '9 + 8 =']; sums.forEach((s, i) => write(g, s, X0 + M0 + 15 + r() * 4, top + gap * (i * 1 + 2) - 1.2 + 0.2 * i, 6.9, 60 + i, lead)); 
  // The tries.
  const put = (x: number, y: number, s: number, o: Try, k: { turn?: number; flip?: boolean; ink?: string; pale?: string; bold?: number; a?: number; tilt?: number; press?: number } = {}) => { const e = o.vary ? 1 : 0, u = rng((o.seed ?? 1) * 57); g.save(); g.translate(x + e * (u() - 0.5) * 3, y + e * (u() - 0.5) * 3); g.rotate(e * (u() - 0.5) * 0.05 + ((k.tilt ?? 0) * Math.PI) / 180); g.globalAlpha = 1; if (k.turn) { g.translate(s / 2, s / 2); g.rotate((k.turn * Math.PI) / 2); g.translate(-s / 2, -s / 2) } if (k.flip) { g.translate(s, 0); g.scale(-1, 1) } draw(g, plan({ tool: 'pencil', ...o }), 1e9, { size: s, thin: s < 30 ? 0.62 : 0.8, bold: (k.bold ?? 1.25) * [0.8, 1, 1.25, 1.5][k.press ?? 1], ink: k.ink ?? ['#8d8584', '#57525c', '#3c3842', '#2c2932'][k.press ?? 1], pale: k.pale ?? ['#c3b8aa', '#a59c96', '#77717a', '#4b4750'][k.press ?? 1], seed: o.seed }); g.restore() }
  const DOTS = [2, 3, 4, 5], blue = { ink: '#38508c', pale: '#7f93bb' }
  // Hands have rubbed over the lead: grey clouds, always the same way.
  const smear = (x: number, y: number, l: number, h: number, a: number, q: number) => { const u = rng(q); for (let i = 0; i < 16; i++) { const X = x + (u() - 0.3) * l * 0.6, Y = y + (u() - 0.5) * h; ribbon(g, [[X, Y], [X + l * 0.4, Y - 1.5], [X + l * (0.6 + 0.4 * u()), Y - 3.5]], (t) => (1.5 + 4 * u()) * Math.sin(Math.PI * clamp(t)), fade('#6d6670', a * (0.4 + u() * 0.6))) } }
  smear(X0 + 20, Y0 + M0 * 1.5, 60, 26, 0.1, 5); smear(X0 + M0 + 176, top + gap * 9, 66, 40, 0.11, 7); smear(X0 + M0 + 40, Y1 - 24, 74, 22, 0.1, 9)
  // The ones that came out exactly, and tries. Down the outer margin, light at first, then harder.
  put(X0, Y0 + M0, M0, { seed: 3, vary: 1.1 }, { press: 0 }); put(X0 - 0.5, Y0 + M0 * 2, M0, { seed: 5 }, { press: 1, tilt: 1.2 })
  put(X0 + 1, Y0 + M0 * 3 + 2, M0 - 3, { seed: 8, vary: 0.7 }, { flip: true, ...blue }); put(X0, Y0 + M0 * 4 + 4, M0, { seed: 13, vary: 1, only: [0, 1, 2, 3, 4] }, { turn: 2, press: 0 })
  // This one he went over and over, until the lead shone.
  for (const [q, v] of [[21, 0], [22, 0.28], [23, 0.35], [24, 0.22]]) put(X0 + 1, Y0 + M0 * 5 + 9, M0 - 2, { seed: q, vary: v }, { press: 3, tilt: -1.6 }); smear(X0 + 8, Y0 + M0 * 5.5 + 8, 40, 34, 0.12, 11)
  put(X0 - 13, Y0 + M0 * 7 - 9, M0 + 5, { seed: 4 }, { tilt: 3.4 }) // Half of it is off the paper: that edge is on the table.
  // Along the top, between the edge of the paper and the first line.
  put(X0 + M0, Y0, M0, { seed: 11, vary: 0.8, only: [0, 1, ...DOTS, 6, 7, 8, 9, 10, 12, 13] }, { flip: true, press: 0 }); put(X0 + M0 * 2 + 5, Y0 + 1, M0 - 2, { seed: 17 }, { ...blue, tilt: -2.3 }); put(X0 + M0 * 3 + 17, Y0 + 3, M0 - 5, { seed: 19, vary: 1.1 }, { turn: 1, press: 0 })
  // One begun on top of the last sum.
  put(X0 + M0 + 52, top + gap * 5 - 4, 41, { seed: 41 }, { press: 2, tilt: 4 })
  // Four that meet. Where they meet, their dots stand in a ring.
  { const q = 38, x = X0 + M0 + 153, y = top + gap * 7 + 6; g.save(); g.translate(x + q, y + q); g.rotate(-0.035); g.translate(-q, -q); for (const [i, a, b] of [[0, 0, 0], [1, 1, 0], [2, 0, 1], [3, 1, 1]]) put(a * q, b * q, q, { seed: 90 + i }, { press: [1, 1, 0, 1][i] }); g.restore() }
  // Small ones that borrow two or three lines of the ruling, and the free foot of the page.
  put(X0 + M0 + 187, top + gap * 2, gap * 2, { seed: 43, vary: 1.2 }, { press: 0 }); put(X0 + M0 + 166, top + gap * 4 + 9, gap, { seed: 79, vary: 2 }, { press: 1 })
  put(X0 + M0 + 8, top + gap * 15 + 1, gap, { seed: 97, vary: 2 }, blue); put(X0 + M0 + 30, top + gap * 15 + 2, gap, { seed: 101, vary: 2, only: [0, 1, 6, 7, 8] }, blue)
  put(X0 + M0 + 7, Y1 - 60, 54, { seed: 53 }, { tilt: -3.6, press: 2 }); put(X0 + M0 + 76, Y1 - 44, 40, { seed: 59, vary: 1, only: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], stop: 0.5 }, { press: 0 }); put(X0 + M0 + 137, Y1 - 58, 47, { seed: 67, vary: 0.8 }, { flip: true }); put(X0 + M0 + 200, Y1 - 35, gap * 1.8, { seed: 61, vary: 1.5 }, { ...blue })
  // In the paper's own corner, the one that came out right.
  put(X0 + 0.8, Y0 + 1.6, M0 - 0.6, { tool: 'ink' }, { ink: '#1d1822', pale: '#59626b', bold: 1.7 })
  // Shade toward the fold, light along the lifted edge.
  g.fillStyle = lin(g, X1 - 46, 0, X1, 0, [[0, fade('#7d5a72', 0)], [0.6, fade('#7d5a72', 0.16)], [1, fade('#5a3c5c', 0.5)]]); g.fillRect(X1 - 46, 0, 60, BH); g.restore()
  poly(g, [[X0 + 0.4, Y1 - 19], [X0 + 19, Y1 + 0.8], [X0 + 13, Y1 - 13]], '#fffaea'); ribbon(g, [[X0 + 0.4, Y1 - 19], [X0 + 13.4, Y1 - 13], [X0 + 19, Y1 + 0.8]], 0.9, fade('#8c6a68', 0.6))
  g.fillStyle = lin(g, X1, 0, X1 + 40, 0, [[0, fade('#3c2748', 0.6)], [0.35, fade('#3c2748', 0.2)], [1, fade('#3c2748', 0)]]); g.fillRect(X1, Y0 - 3, 40, Y1 - Y0 + 7); for (const y of [Y0 + 120, Y0 + 330]) { ribbon(g, [[X1 + 0.8, y], [X1 + 1, y + 17]], 1.8, '#6d6470'); ribbon(g, [[X1 + 0.3, y], [X1 + 0.5, y + 16]], 0.7, '#e0dccb') }
  g.restore(); glow(g, 80, 90, 230, 210, '#ffe9b4', 0.2, 'screen'); glow(g, 392, 512, 170, 200, '#241a44', 0.42)
}

/** Where the mark is set on the last leaf: x, y and its size. */
export const SIGN = [262, 408, 62] as const
/** The inside of the back cover. A grown hand has written here, long after the sums. The mark itself is drawn by whoever shows the leaf. */
export function last(g: G) {
  boards(g); g.save(); g.translate(2, 2); g.rotate(-0.01)
  const X0 = 62, X1 = 374, Y0 = 30, Y1 = 494, r = rng(71)
  poly(g, [[-10, Y0 + 12], [X1 + 6, Y0 + 14], [X1 + 8, Y1 + 13], [-10, Y1 + 12]], fade('#2b1b3c', 0.5)); poly(g, line([X1 + 4, Y0 - 3], [X1 + 3, Y1 + 4], 20, 1.6, 2).concat([[-10, Y1 + 5], [-10, Y0 - 4]]), '#467682')
  // The page with the drawings goes on to the left; on the right a leaf of plain paper is pasted into the cover.
  g.fillStyle = '#f3e5c0'; g.fillRect(-10, Y0, X0 + 10, Y1 - Y0); for (let y = Y0 + 54; y < Y1 - 6; y += 18) ribbon(g, [[-10, y], [X0, y + 0.4]], 0.8, fade('#7fa3c4', 0.6)); g.fillStyle = lin(g, X0 - 50, 0, X0, 0, [[0, fade('#7d5a72', 0)], [0.6, fade('#7d5a72', 0.16)], [1, fade('#5a3c5c', 0.5)]]); g.fillRect(-10, Y0, X0 + 10, Y1 - Y0)
  const leaf = [...line([X0, Y0], [X1, Y0 + 1], 26, 1.2, 1), ...line([X1, Y0 + 1], [X1 - 1, Y1], 24, 1.4, 3), ...line([X1 - 1, Y1], [X0, Y1 - 0.5], 24, 1.2, 5)]
  g.save(); trace(g, leaf); g.closePath(); g.fillStyle = '#f5e8c8'; g.fill(); g.clip()
  wash(g, 200, 170, 150, 140, '#fff7e0', 0.9, 2); wash(g, 320, 440, 110, 90, '#ead6aa', 0.7, 4); wash(g, 120, 440, 80, 70, '#efdfb8', 0.6, 6); wash(g, 230, 320, 120, 70, '#fdf4da', 0.7, 9)
  for (let i = 0; i < 26; i++) { g.fillStyle = fade('#c59a63', 0.14 + 0.18 * r()); g.beginPath(); g.ellipse(X0 + r() * 310, Y0 + r() * 460, 0.6 + r() * 1.5, 0.5 + r() * 1.2, r() * 3, 0, 6.3); g.fill() }
  g.fillStyle = lin(g, X0, 0, X0 + 44, 0, [[0, fade('#3c2748', 0.55)], [0.35, fade('#3c2748', 0.17)], [1, fade('#3c2748', 0)]]); g.fillRect(X0, Y0 - 3, 44, Y1 - Y0 + 7); g.restore()
  const ink = { ink: '#1d1822', pale: '#59626b', width: 1.75, shake: 0.55 }
  ;['game crafted', 'with love by A', 'for his brilliant', 'little nieces'].forEach((s, i) => write(g, s, X0 + 40 + [0, 3, 1, 4][i], 142 + i * 46, 14.5, 31 + i, ink))
  g.restore(); glow(g, 120, 90, 230, 210, '#ffe9b4', 0.2, 'screen'); glow(g, 392, 512, 170, 200, '#241a44', 0.38)
}
