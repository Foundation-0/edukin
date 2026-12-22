/** The airship asleep, when a child gives it a push: it rocks on its ropes, one lamp half wakes, and it dreams on. */
import type { Ctx } from './pixel'

/** How long the answer lasts, in seconds. */
export const STIR_FOR = 2.2

/** How far the hull rocks, in pixels, `age` seconds after the push. */
export const rock = (age: number, still: boolean) =>
  still || age < 0 || age > 1.4 ? 0 : Math.round(3 * Math.sin(age * 9) * Math.exp(-age * 2.2))

/** The lamp and the drifting Zs. (x, y) is the foot of the mooring. */
export function drawSleeper(ctx: Ctx, x: number, y: number, age: number, still: boolean) {
  if (age < 0 || age > STIR_FOR) return
  const old = ctx.globalAlpha
  // One lamp blinks open, twice, and shuts again.
  const awake = age < 0.8 && (still || Math.sin(age * 16) > -0.2)
  if (awake) {
    ctx.globalAlpha = 0.5
    ctx.fillStyle = '#ffe27a'
    ctx.beginPath()
    ctx.ellipse(x + 16, y - 6, 9, 9, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 3; i++) {
    const a = still ? 0.5 + i * 0.35 : age - 0.35 - i * 0.4
    if (a < 0 || a > 1.3) continue
    const s = i + 2,
      zx = Math.round(x + 24 + i * 7 + Math.sin(a * 3 + i) * 2),
      zy = Math.round(y - 52 - i * 9 - (still ? 0 : a * 12))
    ctx.globalAlpha = still ? 0.9 : Math.min(1, (1.3 - a) * 2)
    for (const [c, d] of [
      ['#2a3350', 1],
      ['#e9f0ff', 0],
    ] as const) {
      ctx.fillStyle = c
      ctx.fillRect(zx + d, zy + d, s + 2, 1)
      for (let k = 1; k <= s; k++) ctx.fillRect(zx + d + s + 1 - k, zy + d + k, 1, 1)
      ctx.fillRect(zx + d, zy + d + s + 1, s + 2, 1)
    }
  }
  ctx.globalAlpha = old
}
