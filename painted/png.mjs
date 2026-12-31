// A screenshot as plain numbers, without any program beside node: { w, h, n, px }, n numbers from 0 to 255 for each point.
// Only for what the browser writes: 8 bits, colour with or without see-through, not interlaced. Anything else is an error, never a guess.
import { inflateSync } from 'node:zlib'
export const png = (b) => {
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG')
  let w = 0, h = 0, n = 0; const parts = []
  for (let i = 8; i < b.length;) { const l = b.readUInt32BE(i), k = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + l); i += l + 12
    if (k === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); n = { 2: 3, 6: 4 }[d[9]]; if (d[8] !== 8 || !n || d[12]) throw new Error(`a PNG this cannot read: ${d[8]} bits, kind ${d[9]}, interlaced ${d[12]}`) }
    if (k === 'IDAT') parts.push(d); if (k === 'IEND') break }
  const raw = inflateSync(Buffer.concat(parts)), s = w * n, px = Buffer.alloc(s * h); if (raw.length !== (s + 1) * h) throw new Error('a PNG that is cut short')
  for (let y = 0; y < h; y++) { const f = raw[y * (s + 1)], o = y * (s + 1) + 1, q = y * s
    for (let x = 0; x < s; x++) { const a = x < n ? 0 : px[q + x - n], u = y ? px[q + x - s] : 0, c = x < n || !y ? 0 : px[q + x - s - n]; let p = 0
      if (f === 1) p = a; else if (f === 2) p = u; else if (f === 3) p = (a + u) >> 1; else if (f === 4) { const A = Math.abs(u - c), U = Math.abs(a - c), C = Math.abs(a + u - 2 * c); p = A <= U && A <= C ? a : U <= C ? u : c } else if (f) throw new Error('a PNG line of kind ' + f)
      px[q + x] = raw[o + x] + p } }
  return { w, h, n, px }
}
