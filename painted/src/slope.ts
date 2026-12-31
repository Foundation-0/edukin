/** The land falls between the slabs and the great tree. The picture has to say so: low steps of trodden earth lie across the path there, each with a dark lower lip. */
import { clamp, curve, fade, layer, ribbon, rng, tuft, type G, type Pic } from './lib'
/** `line`: the path, from below to above. */
export function paintSteps(line: number[][]): Pic[] {
  return [532, 569, 608].map((y, n) => { let p = line[0], q = line[1]; for (let i = 1; i < line.length; i++) if ((line[i - 1][1] - y) * (line[i][1] - y) <= 0) { p = line[i - 1]; q = line[i]; break } const u = clamp((y - p[1]) / (q[1] - p[1] || 1)), x = p[0] + (q[0] - p[0]) * u; return layer(x - 26, y - 9, 52, 22, (g) => earth(g, x, y, n)) })
}
function earth(g: G, x: number, y: number, n: number) {
  const r = rng(n * 31 + 7), k = 13 + r() * 2, line: number[][] = []; for (let i = 0; i <= 12; i++) { const u = i / 12 * 2 - 1; line.push([x + u * k, y + 2.6 * (1 - u * u) + (r() - 0.5) * 1.1 + u * 0.8]) }
  const move = (d: number) => line.map(([a, b]) => [a, b + d])
  // The tread is worn light, the riser below it lies in the shade.
  ribbon(g, move(-2.2), (u) => 4.4 * Math.sin(Math.PI * u) ** 0.5, fade('#f0d6a0', 0.5)); ribbon(g, move(2), (u) => 5 * Math.sin(Math.PI * u) ** 0.45, fade('#5c4334', 0.78)); ribbon(g, move(0.5), (u) => 1.7 * Math.sin(Math.PI * u) ** 0.4, fade('#7a5a42', 0.95)); ribbon(g, move(-0.5), (u) => 1.2 * Math.sin(Math.PI * u) ** 0.4, fade('#fbe6b6', 0.95)); ribbon(g, move(5.4), (u) => 3 * Math.sin(Math.PI * u) ** 0.8, fade('#7d5e44', 0.3))
  // A stone or two hold it, and grass hangs over its ends.
  for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, a = x + s * (k * (0.42 + r() * 0.3)), b = y + 2.6; g.fillStyle = '#8d8a86'; g.beginPath(); g.ellipse(a, b, 3 + r(), 1.9, 0, 0, 6.3); g.fill(); g.fillStyle = '#c9c4b4'; g.beginPath(); g.ellipse(a - 0.4, b - 0.7, 2.3, 1, 0, 0, 6.3); g.fill() }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = x + s * (k - 2 + i * 0.9), h = 4 + r() * 4; ribbon(g, curve([[a, y + 3 + r() * 2], [a + s * 0.5, y + 2 - h * 0.5], [a - s * (0.6 + r() * 1.6), y + 1 - h]], false, 6), (u) => 1.5 * (1 - u * 0.92) * Math.min(1, 0.35 + u * 3), i & 1 ? '#479150' : '#7eb44e') }
  for (const s of [-1, 1]) tuft(g, x + s * (k + 1), y + 5.4, 4.6, 7, n * 3 + s + 5, ['#2f7550', '#479150', '#7eb44e', '#a6cd5c'], -s * 0.2, 1.8)
}
