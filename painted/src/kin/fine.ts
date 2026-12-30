/** How fine it is drawn: art pixels for one world pixel, how many times finer it is reckoned, line width in world px. */
export const FINE = { art: 2, ss: 2, line: 0.62, band: 0.055, slope: 0.4, soft: 0.6, snap: 2, hair: 0.17, melt: 0.62 }
export const rnd = (x: number) => Math.round(x * FINE.snap) / FINE.snap
