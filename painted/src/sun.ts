/** Where the Sun stands, and what it does with a shadow. Numbers only: rules and pictures read the same law. */
/** How far a thing that is one high throws its shadow on the map: to the right, and toward the viewer. */
export interface Sun { kx: number; ky: number }
/** The child is so high, with its hat. */
export const TALL = 38
/** `hour`: 0 the first morning (Sun low on the left), 1 noon, 2 evening (low on the right). It stands behind the fall, so shadows come toward the one who looks. The arc is a half circle: shadows are short for long, and grow quickly at both ends. */
export const sunAt = (hour: number): Sun => { const c = Math.cos((Math.min(2, Math.max(0, hour)) * Math.PI) / 2); return { kx: 2.05 * c, ky: 0.2 + 0.52 * c * c } }
/** How deep a place (`h` over the ground) is in the shadow of somebody who is TALL: 0 in the light, 1 in the middle of the shade. */
export const shade = (b: { x: number; y: number }, s: Sun, x: number, y: number, h = 0): number => {
  const k = Math.hypot(s.kx, s.ky) || 1e-6, ux = s.kx / k, uy = s.ky / k, dx = x - b.x, dy = y - b.y
  // How far along the shadow, and how far beside it. The ground is seen flat, so beside counts for more.
  const along = dx * ux + dy * uy, beside = Math.abs(-dx * uy + dy * ux), up = along / k + h
  if (along < 5 || up > TALL + 3) return 0
  return Math.max(0, Math.min(1, (11.5 - beside) / 5)) * Math.min(1, (TALL + 3 - up) / 4)
}
