/** How long the children of t-lost.ts take in every row, from the moment it begins. For t-glance.ts, and for laying an older page beside this one. */
import { child, world } from './t-play'
import { LOST, lost, type Lost } from './t-lost'
import { ROWS, type Row, type Saved } from './sim/wish'
/** So the rows begin when somebody plays who knows the way: one keeps what the page would keep. */
export const begins = (seed: number): Map<Row, Saved> => { const g = world(seed), hand = child(g, 'quick', seed), M = new Map<Row, Saved>(); let row = ''; for (let i = 0; i < 60 * 1500 && !g.k.cave.over; i++) { hand(); g.tick(); if (g.k.row !== row) { row = g.k.row; M.set(g.k.row, JSON.parse(JSON.stringify(g.k.save()))) } } return M }
/** s until the row is over; `most` when it is not. */
export const takes = (from: Saved | null, row: Row, kind: Lost, seed: number, most = 240): { t: number; eye: number; calls: number } => { const g = world(seed, row === 'free' ? null : from), kid = lost(g, kind, seed); let eye = 0, calls = 0; for (let i = 0; i < most * 60; i++) { kid.step(); const E = g.tick(); kid.sees(E); for (const e of E) if (e.k === 'call') calls++; eye = Math.max(eye, (g.k as unknown as { glance?: { all: number } }).glance?.all ?? 0); if (ROWS.indexOf(g.k.row) > ROWS.indexOf(row) || g.k.cave.over) return { t: i / 60, eye, calls } } return { t: most, eye, calls } }
export { LOST, ROWS }
export type { Lost, Row, Saved }
