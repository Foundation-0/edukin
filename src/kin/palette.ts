/**
 * The colours of one design. Each design has its own, so no family can take colours from another, and all numbers fit
 * in a byte. 0 is nothing.
 *
 * A ramp is six colours: the ink of its outline, then five tones from the deepest to the lightest.
 */
export class Palette {
  readonly hex: string[] = ['#000000']
  /** How much of it shines by itself, 0 to 1. What shines is also drawn into the glow picture, for the night. */
  readonly glow: number[] = [0]
  /** ABGR words of every colour, and six numbers for every ramp. */
  words = new Uint32Array(1)
  readonly ramps: number[] = []
  color(hex: string, glow = 0): number {
    const at = this.hex.findIndex((h, i) => i > 0 && h === hex && this.glow[i] === glow)
    if (at > 0) return at
    if (this.hex.length > 255) throw new Error('A design may have 255 colours at most')
    this.hex.push(hex)
    this.glow.push(glow)
    const v = parseInt(hex.slice(1), 16)
    const words = new Uint32Array(this.hex.length)
    words.set(this.words)
    words[words.length - 1] = ((255 << 24) | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0
    this.words = words
    return this.hex.length - 1
  }
  /** The number of a new ramp: ink, deepest, dark, middle, light, lightest. */
  ramp(...hex: string[]): number {
    if (hex.length !== 6) throw new Error('A ramp is six colours: the ink and five tones')
    for (const h of hex) this.ramps.push(this.color(h))
    return this.ramps.length / 6 - 1
  }
  /** The colour of a ramp: 0 its ink, 1 to 5 its tones. */
  of(ramp: number, tone: number): number {
    return this.ramps[ramp * 6 + tone]
  }
}
