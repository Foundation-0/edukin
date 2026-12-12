export type Point = { x: number; y: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Sample the whole sweep between events. A fast swipe and a slow drag along
// the same segment should touch the same stationary stars.
export function touches(a: Point, b: Point, p: Point, radius: number) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)
  const k = Math.max(0, Math.min(1, t))
  return distance({ x: a.x + dx * k, y: a.y + dy * k }, p) <= radius
}

// Signed rotation cancels backtracking. Cutting across the creature or
// leaving the ring breaks a loop, regardless of the number of input events.
export function sweep(a: Point, b: Point, center: Point, radius: number) {
  if (
    Math.max(distance(a, center), distance(b, center)) > radius * 1.7 ||
    touches(a, b, center, radius * 0.42)
  )
    return null
  const delta = Math.atan2(b.y - center.y, b.x - center.x) - Math.atan2(a.y - center.y, a.x - center.x)
  return Math.atan2(Math.sin(delta), Math.cos(delta))
}

// Test the swept segment against a rounded label. The extra tolerance eases
// thumb control without allowing one stroke between the two gates to select both.
export function crossesGate(a: Point, b: Point, gate: Point, width: number, height: number) {
  const radius = height / 2 + 4
  const half = Math.max(0, (width - height) / 2)
  if (
    touches(a, b, { x: gate.x - half, y: gate.y }, radius) ||
    touches(a, b, { x: gate.x + half, y: gate.y }, radius)
  )
    return true
  const t = Math.min(1, Math.max(0, (gate.y - a.y) / (b.y - a.y || 1)))
  return (
    Math.abs(a.x + (b.x - a.x) * t - gate.x) <= half && Math.abs(a.y + (b.y - a.y) * t - gate.y) <= radius
  )
}
