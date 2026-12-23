import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calmSense, kinPixels, newKin, senseOf, stepKin, STAGES, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { SIDES } from '../src/kin/plans/hare'
import { valleyWorld } from '../src/kin/sense-valley'
import { BAND, bandsFor, bandsUp, type Sock } from '../src/physics/sock'
import { specimensOf } from '../src/living/specimens'

interface EarAt {
  sock: Sock
  hoop: number[]
  line: Float64Array
  felt: { x: number; y: number }
}
const ears = (k: Kin) => (k.o as { ears: EarAt[] }).ears
/** The wind as it is over a meadow: slower near the ground. `v` at 2 m, m/s, going to the angle `a` on the map. */
const meadow = (v: number, a = 0) => calmSense({ wind: (z) => ({ x: v * Math.cos(a) * (z / 2) ** 0.28, y: v * Math.sin(a) * (z / 2) ** 0.28 }) })
const stand = (k: Kin, sense: KinSense, secs: number, facing: number, more: Partial<Intent> = {}) => {
  for (let i = 0; i < secs * 60; i++) stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing, ...more }, sense)
}
const born = (stage: Stage, facing: number, sense: KinSense = meadow(0), more: Partial<Intent> = {}) => newKin('gale', stage, 3, undefined, { facing, ...more }, sense)
const BANDS = { small: 3, young: 4, grown: 5 }

test('gale: each ear shows the wind at its own hoop, one band for each 3 knots', () => {
  for (const stage of STAGES)
    for (const v of [0, 2.5, 4.9, 7, 14]) {
      const sense = meadow(v, 0.4)
      const k = born(stage, 0.8)
      stand(k, sense, 6, 0.8)
      for (const e of ears(k)) {
        // From the ground to the hoop, metres, from the place on the paper.
        const high = (-e.hoop[1] * Math.sqrt(1 - 0.45 * 0.45) + e.hoop[2] * 0.45) / 60
        const w = sense.wind(high)
        assert.ok(Math.abs(Math.hypot(e.felt.x, e.felt.y) - Math.hypot(w.x, w.y)) < 0.02, `it reads the air at ${high.toFixed(2)} m`)
        const want = bandsFor(Math.hypot(w.x, w.y), BANDS[stage])
        assert.equal(e.sock.bands.length, BANDS[stage])
        assert.ok(Math.abs(bandsUp(e.sock) - want) < 0.12, `${stage} at ${v} m/s: ${bandsUp(e.sock).toFixed(2)} bands, the wind says ${want.toFixed(2)}`)
      }
    }
})

const isBand = (c: number) => {
  const r = c & 255
  const g = (c >> 8) & 255
  const b = (c >> 16) & 255
  return r > 200 && g > 120 && b < 100 && r - b > 120
}
test('gale: on the picture the bands lie where the wind goes, whichever way it faces', () => {
  for (const facing of [0.7, Math.PI / 2, 2.4, Math.PI, -2.2, -0.8])
    for (const to of [0, Math.PI]) {
      const k = born('grown', facing)
      stand(k, meadow(12, to), 6, facing)
      const p = kinPixels(k, true)
      let sum = 0
      let n = 0
      for (let i = 0; i < p.px.length; i++) if (isBand(p.px[i])) (sum += (i % p.w) - p.ox), n++
      const from = (ears(k)[0].hoop[0] + ears(k)[1].hoop[0]) / 2
      assert.ok(n > 60, 'the honey bands are seen')
      assert.ok((sum / n - from) * Math.cos(to) > 6, `facing ${facing.toFixed(1)}, wind to ${to ? 'the west' : 'the east'}: ${(sum / n - from).toFixed(1)}`)
    }
})

test('gale: in still air both ears hang straight down', () => {
  const k = born('young', 2)
  stand(k, meadow(0), 4, 2)
  for (const e of ears(k)) {
    const n = e.line.length
    assert.ok(Math.abs(e.line[n - 3] - e.line[0]) < 1.5)
    assert.ok(e.line[n - 2] - e.line[1] > 14)
  }
})

test('gale: wind to us or away from us makes the ears look short, as it does with a flag', () => {
  const across = (a: number) => {
    const k = born('grown', 2.2)
    stand(k, meadow(14, a), 5, 2.2)
    const { line } = ears(k)[0]
    return Math.hypot(line[15] - line[0], line[16] - line[1])
  }
  assert.ok(across(0) > 24)
  assert.ok(across(Math.PI / 2) < across(0) * 0.55)
  assert.ok(across(-Math.PI / 2) < across(0) * 0.55)
})

test('gale: grown up, its ears are higher and stand in faster air', () => {
  const read = (stage: Stage) => {
    const k = born(stage, 0.8)
    stand(k, meadow(4.4), 6, 0.8)
    return Math.max(...ears(k).map((e) => bandsUp(e.sock)))
  }
  assert.ok(read('young') > read('small') + 0.1)
  assert.ok(read('grown') > read('young') + 0.2)
})

test('gale: rising air tips the ears up', () => {
  const tip = (rise: number) => {
    const k = born('young', 0.8)
    stand(k, calmSense({ wind: () => ({ x: 1.7, y: 0 }), rise: () => rise }), 5, 0.8)
    return ears(k)[0].line[4] - ears(k)[0].line[1]
  }
  assert.ok(tip(0.6) < tip(0) - 0.8)
})

test('gale: beside a real rock of the valley one ear hangs while the other streams', () => {
  const clock = { minute: 0, sim: 0 }
  const world = valleyWorld(7, clock)
  let best = 0
  let at = ''
  const rocks = specimensOf('valley').filter((s) => s.kind === 'rock')
  for (const day of [100, 130, 200])
    for (const r of rocks) {
      clock.minute = day * 1440 + 780
      for (let i = 0; i < 24; i++) {
        const x = r.x + Math.cos(i * 0.262) * ((r.block?.rx ?? 10) + 8)
        const y = r.y + Math.sin(i * 0.262) * ((r.block?.rx ?? 10) + 8)
        const s = senseOf(world, { x, y })
        const l = s.wind(0.8, -10, 0)
        const m = s.wind(0.8, 10, 0)
        const d = Math.abs(bandsFor(Math.hypot(l.x, l.y), 5) - bandsFor(Math.hypot(m.x, m.y), 5))
        if (d <= best) continue
        const k = born('grown', Math.PI / 2, s, { x, y })
        // It sways a little as it stands, and at the very edge of a shelter a pixel is much: so it has a second to agree.
        let a = 0
        let b = 0
        let off = 9
        for (let n = 0; n < 360 && (n < 240 || off > 0.2); n++) {
          stepKin(k, 1 / 60, { x, y, vx: 0, vy: 0, facing: Math.PI / 2 }, s)
          ;[a, b] = ears(k).map((e) => bandsUp(e.sock))
          off = Math.max(...ears(k).map((e) => Math.abs(bandsUp(e.sock) - bandsFor(Math.hypot(e.felt.x, e.felt.y), 5))))
        }
        assert.ok(off < 0.2, `each tells its own air: ${off.toFixed(2)} bands off`)
        best = Math.abs(a - b)
        at = `${x.toFixed()}, ${y.toFixed()} on day ${day}`
      }
    }
  console.log(`# one ear ${best.toFixed(1)} bands over the other at ${at}`)
  assert.ok(best > 0.8, `the most is ${best.toFixed(2)} bands apart, at ${at}`)
})

test('gale: running fills its ears, and when it stops they tell the wind again', () => {
  const k = born('young', 0)
  let x = 0
  for (let i = 0; i < 180; i++) stepKin(k, 1 / 60, { x: (x += 160 / 60), y: 0, vx: 160, vy: 0 }, meadow(0))
  for (const e of ears(k)) {
    assert.ok(bandsUp(e.sock) > 1.2, 'its own way through the air')
    assert.ok(e.line[3] < e.line[0] - 2, 'back over its shoulders')
  }
  for (let i = 0; i < 150; i++) stepKin(k, 1 / 60, { x, y: 0, vx: 0, vy: 0 }, meadow(0))
  for (const e of ears(k)) assert.ok(bandsUp(e.sock) < 0.1)
})

test('gale: with its ears folded away it gives no answer: the picture is the same in any wind', () => {
  for (const stage of STAGES)
    for (const facing of [0.7, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const film = (s: KinSense) => {
        const k = born(stage, facing, s, { tuck: true })
        stand(k, s, 3, facing, { tuck: true })
        const { px } = kinPixels(k, true)
        return px.slice()
      }
      const a = film(meadow(1))
      const b = film(meadow(12, 2))
      assert.ok(a.every((v, i) => v === b[i]), `${stage} at ${facing.toFixed(1)}`)
    }
  // Tied away while the wind blows, they come to lie as they would in any other.
  const tied = (v: number) => {
    const k = born('grown', 0.8, meadow(v))
    stand(k, meadow(v), 1, 0.8)
    stand(k, meadow(v), 3, 0.8, { act: 'ask' })
    return ears(k).flatMap((e) => [...e.line])
  }
  const [low, hard] = [tied(1), tied(12)]
  low.forEach((v, i) => i % 3 < 2 && assert.ok(Math.abs(v - hard[i]) < 1.6, `${v.toFixed(1)} and ${hard[i].toFixed(1)}`))
  // Let go again, they fill.
  const k = born('young', 0.7, meadow(6), { tuck: true })
  stand(k, meadow(6), 2, 0.7, { tuck: true })
  assert.ok(bandsUp(ears(k)[0].sock) < 0.05)
  stand(k, meadow(6), 3, 0.7)
  assert.ok(bandsUp(ears(k)[0].sock) > 2)
})

test('gale: when less motion is wished for the reading is there at once, and the same', () => {
  const s = meadow(5, 0.5)
  const a = born('grown', 0.8)
  stand(a, s, 7, 0.8)
  const b = born('grown', 0.8)
  stand(b, s, 0.05, 0.8, { still: true })
  for (let i = 0; i < 2; i++) {
    assert.ok(Math.abs(bandsUp(ears(a)[i].sock) - bandsUp(ears(b)[i].sock)) < 0.1)
    for (let j = 0; j < 5; j++) assert.ok(Math.abs(ears(a)[i].sock.bands[j].x - ears(b)[i].sock.bands[j].x) < 0.12)
  }
})

test('gale: its joke is rare and comes only in air that lifts no band, and the other ear goes on telling the truth', () => {
  const most = (v: number, more: Partial<Intent> = {}) => {
    const k = born('young', 0.8, meadow(v))
    let over = 0
    let up = 0
    let off = 0
    for (let i = 0; i < 15 * 60; i++) {
      stand(k, meadow(v), 1 / 60, 0.8, more)
      const j = (k.o as { joke: { over: number; ear: number } }).joke
      over = Math.max(over, j.over)
      if (j.over > 0.5) {
        const mine = ears(k)[j.ear].line
        const e = ears(k)[1 - j.ear]
        up = Math.max(up, mine[1] - mine[mine.length - 2])
        off = Math.max(off, Math.abs(bandsUp(e.sock) - bandsFor(Math.hypot(e.felt.x, e.felt.y), 4)))
      }
    }
    return { over, up, off }
  }
  const calm = most(1)
  assert.ok(calm.over > 0.9, 'an ear falls over its nose')
  assert.ok(calm.up > 10, 'and is blown up into the air')
  assert.ok(calm.off < 0.25, `the other ear: ${calm.off.toFixed(2)}`)
  assert.equal(most(9).over, 0, 'not when there is a wind to read')
  assert.equal(most(2.4).over, 0, 'nor when there is a light one')
  assert.equal(most(1, { still: true }).over, 0)
})

test('gale: it hops: hind feet together, and off the ground with all four when it is fast', () => {
  const k = born('grown', 0)
  let x = 0
  let flying = 0
  let apart = 0
  let n = 0
  let ahead = 0
  for (let i = 0; i < 240; i++) {
    stepKin(k, 1 / 60, { x: (x += 170 / 60), y: 0, vx: 170, vy: 0 }, calmSense())
    if (i < 60) continue
    const f = k.design.plan.feet(k)
    n++
    if (f.every((a) => a.swing)) flying++
    if (f[0].swing !== f[2].swing) apart++
    if (Math.max(f[0].x, f[2].x) > Math.max(f[1].x, f[3].x)) ahead++
  }
  assert.equal(SIDES.length, 4)
  assert.ok(flying / n > 0.12, `in the air ${flying} of ${n}`)
  assert.ok(apart / n < 0.2, `hind feet apart ${apart} of ${n}`)
  assert.ok(ahead > 10, 'its hind feet swing past the fore feet')
})

test('gale: one band is 3 knots', () => assert.ok(Math.abs(BAND * 3.6 - 5.556) < 0.01))

test('gale: no ear hangs before an eye, whichever way it faces and wherever the wind goes', () => {
  let hidden = 0
  let looks = 0
  for (const stage of STAGES)
    for (const facing of [0, 0.5, 0.8, 1.2, Math.PI / 2, 2, 2.35, 2.7, Math.PI])
      for (const [v, a] of [[0, 0], [2, 0], [3.5, 0], [5, 0], [8, 0], [2, Math.PI], [3.5, Math.PI], [5, Math.PI], [8, Math.PI], [5, 1.6], [5, -1.6]]) {
        const k = born(stage, facing, meadow(v, a))
        stand(k, meadow(v, a), 3, facing)
        k.blink = 0
        const p = kinPixels(k, true)
        for (const e of (k.o as { seen: { x: number; y: number; w: number; h: number }[] }).seen) {
          looks++
          // The dark of the eye must be seen along its middle row.
          let dark = 0
          for (let i = 0; i < e.w; i++) if (((p.px[(e.y + 3 + p.oy) * p.w + e.x + i + p.ox] >> 8) & 255) < 60) dark++
          if (dark < Math.min(3, e.w)) hidden++
        }
      }
  console.log(`# ${hidden} of ${looks} eyes are partly behind an ear`)
  assert.ok(hidden / looks < 0.04, `${hidden} of ${looks}`)
})

test('gale: when it asks, its ears are folded away and no down flies: the wind is a riddle', () => {
  const k = born('grown', 0.8, meadow(7))
  stand(k, meadow(7), 2, 0.8)
  assert.ok(bandsUp(ears(k)[0].sock) > 2)
  stand(k, meadow(7), 2, 0.8, { act: 'ask' })
  for (const e of ears(k)) assert.ok(bandsUp(e.sock) < 0.05)
  assert.equal((k.o as { downs: unknown[] }).downs.length, 0)
})

test('gale: down that comes loose goes where the wind goes, and as fast as the air of the picture', () => {
  const k = born('young', 0.8, meadow(5, Math.PI))
  stand(k, meadow(5, Math.PI), 0.6, 0.8, { act: 'shake' })
  const { downs } = k.o as { downs: { x: number; h: number }[] }
  assert.ok(downs.length > 2, `${downs.length} bits of down`)
  const d = downs[downs.length - 1]
  const x = d.x
  const h = d.h
  stand(k, meadow(5, Math.PI), 0.2, 0.8, { act: 'shake' })
  const v = (x - d.x) / 0.2
  const w = Math.abs(meadow(5, Math.PI).wind(h / 60).x) * 24
  assert.ok(Math.abs(v - w) < w * 0.2, `${v.toFixed(0)} px a second, the air ${w.toFixed(0)}`)
})

test('gale: the stowaway: only two ears over the rail, then eyes, then all of its face', () => {
  const RAIL = 16
  const row = -Math.round(RAIL * Math.sqrt(1 - 0.45 * 0.45))
  const see = (up: number, v = 0.2) => {
    const k = born('young', Math.PI / 2, meadow(v), { peek: { rail: RAIL, up } })
    stand(k, meadow(v), 2, Math.PI / 2, { peek: { rail: RAIL, up } })
    k.blink = 0
    const p = kinPixels(k, true)
    let blue = 0
    let eyes = 0
    let under = 0
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const c = p.px[y * p.w + x]
        if (!c) continue
        const [r, g, b] = [c & 255, (c >> 8) & 255, (c >> 16) & 255]
        if (b > r + 20) blue++
        if (r === 0x24 && g === 0x1c && b === 0x2c) eyes++
        if (y - p.oy > row + 1 && b > r + 20 && Math.abs(x - p.ox) < 5) under++
      }
    return { blue, eyes, under, k }
  }
  const none = see(0)
  const some = see(0.5)
  const all = see(1)
  assert.equal(none.eyes, 0, 'no eye is seen')
  assert.ok(some.eyes > 20, `two eyes over the rail: ${some.eyes}`)
  assert.ok(all.blue > some.blue && some.blue > none.blue)
  for (const s of [none, some, all]) assert.equal(s.under, 0, 'nothing of its body below the rail')
  // The two on the rail show the wind from the first minute.
  const { k } = see(0, 5)
  for (const e of ears(k)) assert.ok(Math.abs(bandsUp(e.sock) - bandsFor(Math.hypot(e.felt.x, e.felt.y), 4)) < 0.2)
})

test('gale: air that rises near by: it leans to it with its nose', () => {
  const near = (x: number) => calmSense({ wind: () => ({ x: 0.5, y: 0 }), rise: (_z, dx = 0) => (dx * x > 20 ? 1 : 0) })
  const lean = (sense: KinSense) => {
    const k = born('grown', Math.PI / 2, sense)
    stand(k, sense, 4, Math.PI / 2)
    return k.frames.head.F[0]
  }
  assert.ok(lean(near(1)) > 0.15 && lean(near(-1)) < -0.15)
})

test('gale: grown, set down turned another way, all its feet come along', () => {
  const k = born('grown', 0)
  stand(k, meadow(0), 3, 2.6)
  const f = k.design.plan.feet(k)
  for (const i of [0, 2]) {
    const ahead = (f[i].x - k.x) * Math.cos(2.6) + ((f[i].y - k.y) / 0.45) * Math.sin(2.6)
    assert.ok(Math.abs(ahead) < 6, `hind foot ${ahead.toFixed(1)} px ahead`)
  }
})

// ---- what a child reads from the picture ----

/** Honey or cream, or neither, for each pixel, as the palette of the ears has them. */
const cloth = (k: Kin) => {
  const { words, hex } = k.design.pal as unknown as { words: Uint32Array; hex: string[] }
  const set = (l: string[]) => new Set(l.map((h) => words[hex.indexOf(h)] >>> 0))
  const honey = set(['#b4671c', '#d98a24', '#f0a92f', '#fbc245', '#ffdb74'])
  const cream = set(['#d0b390', '#efdcb6', '#fff4d8', '#fffcee'])
  return (c: number) => (honey.has(c >>> 0) ? 'h' : cream.has(c >>> 0) ? 'c' : '')
}
/** How many bands a child counts on one ear: the stripes from its mouth on, the way the wind goes. */
const counted = (k: Kin, a: number) => {
  const p = kinPixels(k, true)
  const of = cloth(k)
  const dx = Math.cos(a)
  const dy = Math.sin(a) * 0.5
  const d = Math.hypot(dx, dy)
  return ears(k).map((e) => {
    let most = 0
    for (let side = -1.5; side <= 1.5; side++) {
      let runs = 0
      let last = ''
      for (let q = -2; q < 60; q += 0.5) {
        const x = Math.floor(e.hoop[0] + (dx * q - dy * side) / d) + p.ox
        const y = Math.floor(e.hoop[1] + (dy * q + dx * side) / d) + p.oy
        const c = p.px[y * p.w + x]
        if (runs && q > 4 && !c) break
        const b = of(c)
        if (b && b !== last) runs++
        if (b) last = b
      }
      most = Math.max(most, runs)
    }
    return most
  })
}

test('gale: wind to any side, also straight away from us: as many stripes stand out as the wind has filled', () => {
  const away: string[] = []
  let short = 0
  let n = 0
  for (const stage of STAGES)
    for (const facing of [0.8, Math.PI / 2, 2.6, -1.2])
      for (let i = 0; i < 8; i++)
        for (const v of [3, 5, 6.5, 8, 11]) {
          const a = (i * Math.PI) / 4
          const k = born(stage, facing, meadow(v, a), { still: true })
          stand(k, meadow(v, a), 2.5, facing, { still: true })
          k.blink = 0
          counted(k, a).forEach((c, j) => {
            n++
            if (c >= Math.floor(bandsUp(ears(k)[j].sock) + 0.12)) return
            short++
            if (i === 6) away.push(`${stage} facing ${facing.toFixed(1)} at ${v} m/s: ${c}`)
          })
        }
  console.log(`# ${short} of ${n} ears show fewer stripes than are full`)
  assert.deepEqual(away, [], 'the commonest wind goes away from us')
  assert.ok(short / n < 0.004, `${short} of ${n}`)
})

test('gale: more wind never lifts fewer bands, and never lets an ear hang lower', () => {
  for (const stage of STAGES)
    for (const a of [0, 1.2, Math.PI, -Math.PI / 2]) {
      let up = -1
      let sag = 1e9
      for (const v of [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15]) {
        const k = born(stage, 0.8, meadow(v, a), { still: true })
        stand(k, meadow(v, a), 1, 0.8, { still: true })
        const e = ears(k)[0]
        const now = bandsUp(e.sock)
        // How far its end hangs under its mouth, in its own px: what lies in the wind is up.
        const low = e.sock.bands.reduce((t, b) => t - b.z, 0)
        assert.ok(now >= up - 0.02, `${stage}: ${v} m/s lifts ${now.toFixed(2)}, less wind lifted ${up.toFixed(2)}`)
        assert.ok(low <= sag + 0.02, `${stage}: at ${v} m/s it hangs lower than before`)
        up = now
        sag = low
      }
      assert.ok(up > BANDS[stage] - 0.05)
    }
})

/** Its shape alone, black: where a pixel is, around its feet. */
const black = (k: Kin) => {
  const p = kinPixels(k, true)
  const out = new Set<number>()
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x]) out.add((y - p.oy + 200) * 400 + x - p.ox + 200)
  return out
}
test('gale: in black alone a storm looks nothing like a still day, wherever the wind goes', () => {
  for (const stage of ['young', 'grown'] as const)
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const see = (v: number) => {
        const k = born(stage, Math.PI / 2, meadow(v, a), { still: true })
        stand(k, meadow(v, a), 2, Math.PI / 2, { still: true })
        return black(k)
      }
      const [calm, storm] = [see(0), see(12)]
      let other = 0
      for (const q of calm) if (!storm.has(q)) other++
      for (const q of storm) if (!calm.has(q)) other++
      // Towards us the ears look short, as a flag does: there it is their fatness that tells.
      assert.ok(other / calm.size > (a === Math.PI / 2 ? 0.14 : 0.24), `${stage}, wind to ${a.toFixed(1)}: only ${((100 * other) / calm.size).toFixed(0)} in 100 differ`)
    }
})

test('gale: a full band is fatter than an empty one, so wind to us is not still air', () => {
  const fat = (v: number) => {
    const k = born('grown', Math.PI / 2, meadow(v, Math.PI / 2), { still: true })
    stand(k, meadow(v, Math.PI / 2), 2, Math.PI / 2, { still: true })
    const p = kinPixels(k, true)
    const warm = (c: number) => (c & 255) > 200 && (c & 255) > ((c >> 16) & 255)
    const [x0, y0] = ears(k)[0].hoop
    // How wide the cloth is under the mouth, over eight rows.
    let n = 0
    for (let y = Math.round(y0) + 6; y < Math.round(y0) + 14; y++) for (let x = Math.round(x0) - 8; x <= x0 + 8; x++) if (warm(p.px[(y + p.oy) * p.w + x + p.ox])) n++
    return n / 8
  }
  assert.ok(fat(11) > fat(0) + 1, `${fat(11)} px and ${fat(0)} px wide`)
})

// ---- where its ears are kept ----

test('gale: folded away they go down its back: a hare from the front, with both ends below its cheeks', () => {
  for (const stage of ['young', 'grown'] as const) {
    const k = born(stage, Math.PI / 2, meadow(6), { tuck: true })
    stand(k, meadow(6), 2, Math.PI / 2, { tuck: true })
    k.blink = 0
    const p = kinPixels(k, true)
    const of = cloth(k)
    const { head } = k.frames
    // Beside its cheeks and before its face there is no stripe: they are no headphones.
    const [, y] = head.o
    let beside = 0
    for (let j = Math.round(y) - 1; j <= y + 2; j++) for (let x = 0; x < p.w; x++) if (of(p.px[(j + p.oy) * p.w + x]) === 'h') beside++
    assert.ok(beside <= 2, `${stage}: ${beside} px of honey beside its eyes`)
    // Its stalks still stand up over its head.
    const top = Math.min(...ears(k).map((e) => e.hoop[1]))
    assert.ok(top < y - 6, `${stage}: its ears stand ${(y - top).toFixed(1)} px over the middle of its head`)
    for (const e of ears(k)) {
      const n = e.line.length
      assert.ok(e.line[n - 2] > y + 5.5, `${stage}: an end hangs ${(e.line[n - 2] - y).toFixed(1)} px below the middle of its head`)
      assert.ok(Math.abs(e.line[n - 3] - head.o[0]) > 7, 'and looks out beside it')
    }
  }
  // From behind they are seen whole.
  const k = born('grown', -Math.PI / 2, meadow(6), { tuck: true })
  stand(k, meadow(6), 2, -Math.PI / 2, { tuck: true })
  const of = cloth(k)
  let seen = 0
  for (const c of kinPixels(k, true).px) if (of(c) === 'h') seen++
  assert.ok(seen > 60, `${seen} px of honey on its back`)
})

test('gale: asking, or folded away, it is a hare from every side that shows its face: two tall ears, and striped ends under its cheeks', () => {
  const half = { small: 5.6, young: 7, grown: 7.9 }
  for (const stage of STAGES)
    for (const facing of [0.4, 0.7, 1.1, Math.PI / 2, 2.1, 2.6])
      for (const more of [{ act: 'ask' }, { tuck: true }] as Partial<Intent>[]) {
        const what = `${stage} facing ${facing}, ${more.act ?? 'folded'}`
        const k = born(stage, facing, meadow(6), more)
        stand(k, meadow(6), 2, facing, more)
        k.blink = 0
        const p = kinPixels(k, true)
        const of = cloth(k)
        const { o } = k.frames.head
        const hu = half[stage]
        const rows = new Set<number>()
        for (const e of ears(k)) {
          // Tall: no round stub like that of a mouse.
          assert.ok(o[1] - hu - e.hoop[1] > hu * 0.42, `${what}: an ear stands ${(o[1] - hu - e.hoop[1]).toFixed(1)} px over its head`)
        }
        // Between them one sees the sky, from the front and a little aslant.
        if (Math.abs(facing - Math.PI / 2) < 0.6) {
          for (let y = Math.round(o[1] - hu * 1.9); y < o[1] - hu * 1.1; y++) {
            let runs = 0
            for (let x = 1; x < p.w; x++) if (p.px[(y + p.oy) * p.w + x] && !p.px[(y + p.oy) * p.w + x - 1]) runs++
            if (runs >= 2) rows.add(y)
          }
          assert.ok(rows.size >= (stage === 'small' ? 2 : 3), `${what}: two ears apart from one another in ${rows.size} rows`)
        }
        // Under its cheeks, beside its body: how much honey and how much cream of each ear.
        const seen = ears(k).map((e) => {
          let [h, c] = [0, 0]
          for (let y = Math.round(o[1] + hu * 0.4); y < 4; y++)
            for (let x = -30; x < 30; x++) {
              const b = of(p.px[(y + p.oy) * p.w + x + p.ox])
              if (!b) continue
              let near = 99
              for (let i = 0; i < e.line.length; i += 3) near = Math.min(near, Math.hypot(e.line[i] - x - 0.5, e.line[i + 1] - y - 0.5))
              if (near > 4) continue
              if (b === 'h') h++
              else c++
            }
          return [h, c]
        })
        const good = seen.filter(([h, c]) => h >= 4 && c >= (stage === 'small' ? 3 : 4)).length
        const need = facing === Math.PI / 2 ? 2 : 1
        assert.ok(good >= need, `${what}: honey and cream of the two ends: ${seen.join(' and ')} px`)
      }
})

test('gale: asleep its ears lie back over its body, and nothing of them is before its face or beside its chin', () => {
  for (const stage of STAGES)
    for (let i = 0; i < 8; i++) {
      const facing = Math.PI / 2 + (i * Math.PI) / 4
      const k = born(stage, facing)
      stand(k, meadow(0), 4, facing, { act: 'sleep', mood: 'shut' })
      const { head, mid } = k.frames
      const tail = Math.sign(-mid.F[0])
      const half = Math.abs(head.L[0]) * (stage === 'small' ? 6.5 : stage === 'young' ? 8.1 : 9.1)
      for (const e of ears(k))
        for (let j = 6; j < e.line.length; j += 3) {
          const x = (e.line[j] - head.o[0]) * tail
          const over = e.line[j + 1] < head.o[1] - 4
          assert.ok(x > half * 0.72 || over, `${stage} facing ${facing.toFixed(1)}: a band lies ${x.toFixed(1)} px beside its face`)
        }
      const ends = ears(k).map((e) => (e.line[e.line.length - 3] - head.o[0]) * tail)
      assert.ok(Math.min(...ends) > half * 0.6, `${stage}: both ends lie on the side of its tail: ${ends.map((v) => v.toFixed(1))}`)
    }
})

test('gale: the near ear streams over its brow, and hangs behind its eye', () => {
  for (const stage of ['young', 'grown'] as const)
    for (const facing of [0, Math.PI])
      for (const v of [0, 2.5, 9]) {
        const a = facing
        const k = born(stage, facing, meadow(v, a), { still: true })
        stand(k, meadow(v, a), 3, facing, { still: true })
        k.blink = 0
        const p = kinPixels(k, true)
        const of = cloth(k)
        const [e] = (k.o as { seen: { x: number; y: number; w: number; h: number }[] }).seen
        const ahead = Math.cos(facing)
        let on = 0
        for (let y = e.y - 1; y < e.y + e.h; y++)
          for (let x = e.x; x < e.x + e.w; x++) if (of(p.px[(y + p.oy) * p.w + x + p.ox]) === 'h') on++
        assert.equal(on, 0, `${stage} facing ${ahead > 0 ? 'east' : 'west'} at ${v} m/s: ${on} px of an ear on its eye or its lid`)
      }
})

test('gale: in a storm that blows slantwise to us across its face the near ear streams over its brow', () => {
  for (const stage of ['small', 'young', 'grown'] as const)
    for (const facing of [0, 0.4, 0.8, Math.PI - 0.8, Math.PI - 0.4, Math.PI]) {
      const s = meadow(9, facing < 1.5 ? Math.PI / 4 : (Math.PI * 3) / 4)
      const k = born(stage, facing, s)
      stand(k, s, 2.5, facing)
      k.blink = 0
      const p = kinPixels(k, true)
      const of = cloth(k)
      for (const e of (k.o as { seen: { x: number; y: number; w: number; h: number }[] }).seen) {
        let on = 0
        for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) if (of(p.px[(y + p.oy) * p.w + x + p.ox]) === 'h') on++
        assert.ok(on <= e.w * e.h * 0.3, `${stage} facing ${facing.toFixed(1)}: ${on} of ${e.w * e.h} px of an eye behind an ear`)
      }
    }
})

test('gale: its ears go up together when it leaps for joy', () => {
  const k = born('grown', Math.PI / 2)
  let apart = 0
  let high = 0
  for (let i = 0; i < 60; i++) {
    stand(k, meadow(0), 1 / 60, Math.PI / 2, { act: 'glad' })
    if (k.h - k.floor < 4) continue
    high++
    const [l, r] = ears(k).map((e) => e.hoop[1])
    apart = Math.max(apart, Math.abs(l - r))
  }
  assert.ok(high > 10 && apart < 7, `${apart.toFixed(1)} px apart in ${high} frames`)
  // Glad on a stone is not glad in the air: standing there throws up no ear.
  const on = (z: number) => {
    const j = born('young', Math.PI / 2)
    for (let i = 0; i < 40; i++) stepKin(j, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI / 2, z, floor: z || undefined }, meadow(0))
    stepKin(j, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI / 2, z, floor: z || undefined, act: 'glad' }, meadow(0))
    return ears(j)[1].hoop[0]
  }
  assert.ok(Math.abs(on(16) - on(0)) < 0.7, `${on(16).toFixed(1)} on a stone, ${on(0).toFixed(1)} on the ground`)
})

// ---- the engine under it ----

test('gale: the rail goes away in the middle of a frame, or over a jump of the clock, and nothing breaks', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 30, 5]) {
    const k = born('young', Math.PI / 2, meadow(3), { peek: { rail: 16, up: 1 } })
    for (let i = 0; i < 60; i++) stepKin(k, 1 / 144, { x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI / 2, peek: { rail: 16, up: 1 } }, meadow(3))
    for (let i = 0; i < 40; i++) {
      stepKin(k, dt, { x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI / 2 }, meadow(3))
      assert.ok(kinPixels(k, true).px.some((c) => c), 'it is drawn')
    }
    for (const e of ears(k)) for (const v of e.line) assert.ok(Number.isFinite(v))
    // The minute jumps by a day just as the rail goes.
    const j = born('young', Math.PI / 2, calmSense({ minute: 600 }), { peek: { rail: 16, up: 1 } })
    stepKin(j, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI / 2, peek: { rail: 16, up: 1 } }, calmSense({ minute: 600 }))
    stepKin(j, dt, { x: 0, y: 0, vx: 0, vy: 0, facing: Math.PI / 2 }, calmSense({ minute: 2040 }))
    kinPixels(j, true)
    assert.ok(!(j.p as { hidden: boolean }).hidden || dt < 1 / 60)
  }
})

test('gale: put in place its ears are at rest, and no number of them is ever unknown', () => {
  const k = born('grown', 0.8, meadow(4))
  for (const e of ears(k)) assert.ok(Object.values(e.sock).every((v) => typeof v !== 'number' || Number.isFinite(v)))
  stand(k, meadow(4), 0.1, 0.8, { settle: true })
  for (const e of ears(k)) assert.ok(Object.values(e.sock).every((v) => typeof v !== 'number' || Number.isFinite(v)))
})

test('gale: out of its depth it lies long in the water and paddles, with its ears dry', () => {
  const lake = calmSense({ water: { depth: 2 } } as Partial<KinSense>)
  for (const stage of STAGES) {
    const k = born(stage, 0, lake)
    stand(k, lake, 3, 0)
    const p = k.p as { chestU: { x: number }; rumpU: { x: number }; chestF: { x: number }; rumpF: { x: number } }
    const long = p.chestF.x - p.rumpF.x
    assert.ok(p.chestU.x - p.rumpU.x < long, `${stage}: it lies, it does not sit: ${(p.chestU.x - p.rumpU.x).toFixed(1)} up over ${long.toFixed(1)} along`)
    const at = new Set<string>()
    for (let i = 0; i < 90; i++) {
      stand(k, lake, 1 / 60, 0)
      at.add(k.design.plan.feet(k).map((f) => Math.round(f.x)).join())
    }
    assert.ok(at.size > 6, `${stage}: its feet go`)
    for (const e of ears(k)) assert.ok(-e.hoop[1] > k.wade * 0.893 + 6, `${stage}: an ear is dry`)
  }
})
