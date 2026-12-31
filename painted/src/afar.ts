/** What one sees above the heights: a wide sky, hills that go on and on in ever paler blue, and on the last near one a small house. Nobody can go there. */
import { G, Pic, SHADES, TAU, clamp, curve, fade, glow, layer, leafy, lin, mix, poly, put, ramp, ribbon, rng, vn } from './lib'
import { TOP, W } from './place'
let far: Pic | null = null, cloud: Pic | null = null, puff: Pic | null = null, lamp: Pic | null = null
const HOUSE = { x: 446, y: -21 }
const paint = () => {
  far = layer(-2, TOP - 2, W + 4, 46 - TOP, (g) => {
    g.fillStyle = lin(g, 0, TOP, 0, 6, [[0, '#6fb6dc'], [0.45, '#a5d6e2'], [0.8, '#dcefdc'], [1, '#f4f3cf']]); g.fillRect(-4, TOP - 4, W + 8, 60 - TOP)
    // Tall clouds: round heads in the light, flat feet that melt into the air.
    const r = rng(17), heap = (x: number, y: number, w: number, h: number) => { for (const [k, dx, dy, c] of [[1, 0, 2, '#b4d6e2'], [0.93, -1, 0, '#d9ebe8'], [0.76, -4, -2, '#fdfbee']] as const) { g.fillStyle = c; g.beginPath(); const q = rng(x | 0); for (let i = 0; i < 24; i++) { const u = q(), s = (q() + q() - 1), a = h * (1 - Math.abs(s) ** 1.3) * u, R = (5 + 11 * (1 - Math.abs(s)) * (1 - u * 0.5)) * k; g.moveTo(x + dx + s * w + R, y + dy - a); g.ellipse(x + dx + s * w, y + dy - a, R, R * 0.82, 0, 0, TAU) } g.fill() } glow(g, x, y + 7, w * 1.4, 13, '#d9ece0', 0.85) }
    heap(96, -46, 60, 40); heap(338, -52, 46, 28); heap(584, -44, 66, 46)
    for (let i = 0; i < 9; i++) { const x = r() * W, y = TOP + 8 + r() * 44, l = 24 + r() * 50; ribbon(g, curve([[x - l, y + 1], [x, y - 1.4], [x + l, y + 0.6]], false, 6), (t) => 2.2 * Math.sin(Math.PI * t), fade('#fffdf2', 0.5)) }
    // Hills: the farther, the paler, and each with a soft light on its left shoulder.
    const hill = (y0: number, amp: number, seed: number, c0: string, c1: string, wave: number) => { const L: number[][] = []; for (let x = -6; x <= W + 6; x += 5) L.push([x, y0 - amp * vn(x / wave + seed, seed, 2) - amp * 0.24 * vn(x / (wave * 0.27), seed + 3, 3)]); poly(g, L.concat([[W + 6, 48], [-6, 48]]), lin(g, 0, y0 - amp, 0, y0 + 14, [[0, c0], [1, c1]])); return L }
    hill(-22, 42, 3, '#8fc0d4', '#b9dcdc', 120); hill(-14, 32, 8, '#78b0c2', '#a9d3cc', 84); hill(-7, 23, 14, '#66a3a6', '#9ccbb0', 66)
    const L = hill(-1, 18, 21, '#5f9f8a', '#8cc194', 90)
    // Rows of small trees along the near hill, and fields between.
    for (let i = 0; i < 90; i++) { const x = r() * W, q = L[clamp(Math.round((x + 6) / 5), 0, L.length - 1)], y = q[1] + 1 + r() * r() * 13, z = 2 + r() * 2.6; if (Math.abs(x - HOUSE.x) < 13) continue; leafy(g, x, y, z * 1.2, z, 1.5, ramp(SHADES.far, 0.1 + r() * 0.3), r); leafy(g, x - z * 0.3, y - z * 0.35, z * 0.7, z * 0.5, 1.3, ramp(SHADES.far, 0.45 + r() * 0.25), r) }
    // The house on the hill: a red roof, a pale wall, one window.
    const { x, y } = HOUSE; leafy(g, x + 13, y - 1, 7, 8, 2, ramp(SHADES.far, 0.16), r); leafy(g, x + 11, y - 3, 4, 5, 1.8, ramp(SHADES.far, 0.5), r)
    poly(g, [[x - 6, y], [x - 6, y - 6], [x + 6, y - 6], [x + 6, y]], '#efe6cc'); poly(g, [[x + 2, y], [x + 2, y - 6], [x + 6, y - 6], [x + 6, y]], '#b9c2bb'); poly(g, [[x - 8, y - 5.4], [x - 4.6, y - 11.6], [x + 4.4, y - 11.6], [x + 8, y - 5.4]], '#c4654c'); poly(g, [[x - 8, y - 5.4], [x - 4.6, y - 11.6], [x + 0.6, y - 11.6], [x + 1.6, y - 5.4]], '#e08a62'); poly(g, [[x + 2.4, y - 10], [x + 2.4, y - 14], [x + 4.6, y - 14], [x + 4.6, y - 10]], '#8c6a62'); poly(g, [[x - 3.4, y - 1.8], [x - 3.4, y - 4.4], [x - 1, y - 4.4], [x - 1, y - 1.8]], '#4e6b78'); leafy(g, x - 9, y + 0.5, 5, 2.4, 1.6, ramp(SHADES.far, 0.3), r)
    ribbon(g, curve([[x - 1, y + 1], [x - 6, y + 7], [x + 3, y + 13], [x - 4, y + 22]], false, 6), (t) => 0.8 + 1.6 * t, '#dfe0ae')
    // Then the first trees of our own heights, standing in haze.
    for (let i = 0; i < 74; i++) { const x = (i / 73) * W + (r() - 0.5) * 8, y = 9 + r() * 10, z = 8 + r() * 9, c = r() < 0.5 ? SHADES.oak : SHADES.lime; if (Math.abs(x - 322) < 36) continue; const t = (k: number) => mix(ramp(c, k), '#7fb8a4', 0.36); leafy(g, x, y, z, z * 0.72, 3.4, t(0.16), r, { flat: 0.2 }); leafy(g, x - z * 0.16, y - z * 0.2, z * 0.76, z * 0.46, 3.2, t(0.36), r, { flat: 0.2 }); leafy(g, x - z * 0.3, y - z * 0.36, z * 0.42, z * 0.26, 2.8, t(0.6), r) }
    glow(g, 320, 6, 130, 18, '#f3f6d6', 0.6)
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = lin(g, 0, 20, 0, 40, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,1)']]); g.fillRect(-4, 20, W + 8, 30)
  })
  cloud = layer(-60, -14, 120, 28, (g) => { for (const [k, dy, c] of [[1, 1.4, '#bcdbe4'], [0.86, 0, '#fdfcf2']] as const) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 11; i++) { const s = i / 5 - 1, R = (4 + 7 * (1 - s * s)) * k; g.moveTo(s * 40 + R, dy); g.ellipse(s * 40, dy - (1 - s * s) * 3 * ((i & 1) + 0.4), R, R * 0.6, 0, 0, TAU) } g.fill() } }, 1)
  puff = layer(-5, -5, 10, 10, (g) => glow(g, 0, 0, 5, 5, '#ffffff', 0.8)); lamp = layer(-14, -14, 28, 28, (g) => { glow(g, 0, 0, 13, 13, '#ffb84e', 0.7); g.fillStyle = '#fff0b0'; g.fillRect(-1.2, -1.3, 2.4, 2.6) })
}
export const afar = (g: G, t: number, eve: number) => {
  if (!far) paint(); put(g, far!)
  for (let i = 0; i < 2; i++) { const x = ((t * 2.2 + i * 390 + 120) % (W + 160)) - 80; g.globalAlpha = 0.75; put(g, cloud!, x, TOP + 26 + i * 17) }
  // Its smoke leans in the same wind as the grass.
  for (let i = 0; i < 5; i++) { const u = (t * 0.13 + i / 5) % 1, k = 0.3 + u * 0.9; g.globalAlpha = 0.7 * Math.sin(Math.PI * Math.min(1, u + 0.12)); g.drawImage(puff!.c, HOUSE.x + 3.5 + 20 * u * u + 3 * u - 5 * k, HOUSE.y - 14 - 15 * u - 5 * k, 10 * k, 10 * k) }
  if (eve > 0.3) { g.globalAlpha = (eve - 0.3) / 0.7; put(g, lamp!, HOUSE.x - 2.2, HOUSE.y - 3.1) } g.globalAlpha = 1
}
