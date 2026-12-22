import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lightFrom, pip, type PipOwn } from '../src/kin/families/pip'
import { calmSense, kinPixels, newKin, stepKin, STAGES, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { limpHere } from '../src/kin/sense'

const HEADINGS = [Math.PI / 2, 2.3, Math.PI, -2.3, -Math.PI / 2, -0.8, 0, 0.8]
const summer = { dayOfYear: 200, season: 'summer' as const }
const noon = { bearing: 180, height: 60, day: 1, lit: 1 }
/** Enough water, an ordinary day without rain, and a hot one after weeks of drought. */
const WET = calmSense({ airC: 21, dewPointC: 14, ground: { soil: 0.7 }, sun: noon, ...summer })
const ORDINARY = calmSense({ airC: 21, dewPointC: 11, ground: { soil: 0.18 }, sun: noon, ...summer })
const DROUGHT = calmSense({ airC: 32, dewPointC: 10, ground: { soil: 0.1 }, sun: noon, ...summer })

interface Inside {
  o: { limp: number; water: number; lx: number; lz: number; nut: [number, number, number] }
  p: { bury: number; nut: string; rest: number }
}
const inside = (k: Kin) => k as unknown as Inside
const kin = (stage: Stage, sense: KinSense, facing = 2.3, seed = 4) => newKin('pip', stage, seed, undefined, { facing }, sense)
const go = (k: Kin, sense: KinSense, secs: number, want: Partial<Intent> = {}) => {
  for (let i = 0; i < Math.round(secs * 60); i++) stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing: 2.3, ...want } as Intent, sense)
}

const rgb = (c: number) => [c & 255, (c >> 8) & 255, (c >> 16) & 255]
const green = (c: number) => {
  const [r, g, b] = rgb(c)
  return c >>> 24 > 200 && g > r * 1.15 && g > b * 1.2 && g > 60
}
/** The green of its tail as it is drawn: how high its middle is over the ground, and how far to the right of its body. */
function leaf(k: Kin) {
  const { px, w, h, ox, oy } = kinPixels(k, true)
  const head = k.frames.head
  let n = 0
  let up = 0
  let right = 0
  let top = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!green(px[y * w + x])) continue
      const X = x - ox
      const Y = y - oy
      // Not its eyes and its ears.
      if (Math.abs(X - head.o[0]) < 9 && Math.abs(Y - head.o[1]) < 14) continue
      n++
      up -= Y
      right += X
      top = Math.max(top, -Y)
    }
  return { n, up: up / n, right: right / n, top }
}

test('pip: how limp it hangs is what the shared rule says, and an ordinary dry day shows only a little', () => {
  assert.equal(limpHere(WET), 0)
  assert.ok(limpHere(ORDINARY) > 0.05 && limpHere(ORDINARY) < 0.45, `${limpHere(ORDINARY)}`)
  assert.equal(limpHere(DROUGHT), 1)
  for (const stage of STAGES)
    for (const sense of [WET, ORDINARY, DROUGHT]) {
      const k = kin(stage, sense)
      go(k, sense, 2)
      assert.ok(Math.abs(inside(k).o.limp - limpHere(sense)) < 0.01)
    }
})

test('pip: the leaf that has too little water is seen to hang, at every size and from every side', () => {
  for (const stage of STAGES)
    for (const facing of HEADINGS) {
      const [wet, dry] = [WET, DROUGHT].map((s) => {
        const k = kin(stage, s, facing)
        go(k, s, 2, { facing })
        return leaf(k)
      })
      const least = { small: 2, young: 5, grown: 11 }[stage]
      assert.ok(wet.up - dry.up > least, `${stage} at ${facing.toFixed(1)}: ${wet.up.toFixed(1)} and ${dry.up.toFixed(1)} px over the ground`)
    }
})

test('pip: the less water, the lower it hangs, without a jump back', () => {
  for (const stage of ['young', 'grown'] as const) {
    let was = Infinity
    for (const airC of [17, 21, 25, 32]) {
      const s = calmSense({ airC, dewPointC: 10, ground: { soil: 0.15 }, sun: noon, ...summer })
      const k = kin(stage, s)
      go(k, s, 2)
      const { up } = leaf(k)
      assert.ok(up < was + 2.5, `${stage} at ${airC} C: ${up.toFixed(1)} after ${was.toFixed(1)}`)
      was = up
    }
  }
})

test('pip: thirst is told by hanging alone: it never turns yellow or brown', () => {
  const colours = (s: KinSense) => {
    const k = kin('grown', s)
    go(k, s, 2)
    const { px } = kinPixels(k, true)
    return new Set([...px].filter(green))
  }
  const wet = colours(WET)
  for (const c of colours(DROUGHT)) assert.ok(wet.has(c) || rgb(c)[0] < 130 || rgb(c)[1] > rgb(c)[0] * 1.2, `a new colour: ${rgb(c)}`)
})

test('pip: after the rain half of it is up again in half a minute of play and all of it in a minute and a half, and it sinks more slowly', () => {
  const k = kin('grown', DROUGHT)
  go(k, DROUGHT, 1)
  const low = leaf(k).up
  go(k, WET, 10, { mood: 'sleepy' })
  const mid = inside(k).o.limp
  assert.ok(mid > 0.15 && mid < 0.9, `on its way: ${mid}`)
  assert.ok(inside(k).o.water > 0.25 && inside(k).o.water < 0.9, 'the water is on its way up the stem')
  go(k, WET, 25, { mood: 'sleepy' })
  assert.ok(inside(k).o.limp < 0.35)
  assert.ok(leaf(k).up - low > 5)
  go(k, WET, 55, { mood: 'sleepy' })
  assert.ok(inside(k).o.limp < 0.05)
  assert.ok(leaf(k).up - low > 9, `${low} and then ${leaf(k).up}`)
  const other = kin('grown', WET)
  go(other, DROUGHT, 10)
  assert.ok(inside(other).o.limp < 1 - mid + 0.05, 'it does not hang sooner than it stands')
})

test('pip: with less motion the leaf shows at once what is true now', () => {
  const k = kin('grown', WET)
  go(k, DROUGHT, 2, { still: true })
  assert.equal(inside(k).o.limp, 1)
  go(k, WET, 2, { still: true })
  assert.equal(inside(k).o.limp, 0)
})

test('pip: the young one leans to the Sun, east in the morning and west in the evening, whichever way it stands', () => {
  const morning = calmSense({ sun: { bearing: 95, height: 15, day: 1, lit: 1 } })
  const evening = calmSense({ sun: { bearing: 265, height: 15, day: 1, lit: 1 } })
  assert.ok(lightFrom(morning)[0] > 0.5 && lightFrom(evening)[0] < -0.5)
  for (const stage of ['small', 'young'] as const)
    for (const facing of HEADINGS) {
      const [a, b] = [morning, evening].map((s) => {
        const k = kin(stage, s, facing)
        go(k, s, 2, { facing })
        return leaf(k).right
      })
      assert.ok(a - b > (stage === 'small' ? 1 : 3), `${stage} at ${facing.toFixed(1)}: ${a.toFixed(1)} and ${b.toFixed(1)}`)
    }
})

test('pip: it turns with the Sun in some minutes of the valley, and the grown one does not turn within a day', () => {
  const morning = calmSense({ sun: { bearing: 95, height: 15, day: 1, lit: 1 } })
  const young = kin('young', calmSense())
  const grown = kin('grown', calmSense())
  go(young, morning, 1)
  assert.ok(inside(young).o.lx < 0.3, 'not at once')
  go(young, morning, 30, { mood: 'sleepy' })
  assert.ok(inside(young).o.lx > 0.45, `${inside(young).o.lx}`)
  go(grown, morning, 30, { mood: 'sleepy' })
  assert.ok(Math.abs(inside(grown).o.lx) < 0.05)
})

test('pip: without light there is nothing to lean to', () => {
  const [x, z] = lightFrom(calmSense({ sun: { bearing: 90, height: -20, day: 0, lit: 0, beam: 0 } }))
  assert.ok(Math.abs(x) < 0.01 && Math.abs(z) < 0.01)
})

test('pip: under cloud it still answers to the light, only weakly, and its water keeps moving', () => {
  const clear = lightFrom(calmSense({ sun: { bearing: 95, height: 15, day: 1, lit: 1 } }))[0]
  const cloudy = calmSense({ cover: 1, sun: { bearing: 95, height: 15, day: 1, lit: 0, beam: 0 } })
  const weak = lightFrom(cloudy)[0]
  assert.ok(weak > clear * 0.2 && weak < clear * 0.5, `${weak} of ${clear}`)
  const k = kin('young', cloudy)
  let most = 0
  for (let i = 0; i < 60 * 14; i++) {
    go(k, cloudy, 1 / 60, { mood: 'sleepy' })
    most = Math.max(most, (k as unknown as { o: { drop: number } }).o.drop)
  }
  assert.ok(most > 0.7, `the drop came up to ${most}`)
})

test('pip: in the rain it holds its leaf over the child beside it, on whichever side that is', () => {
  const rain = calmSense({ rain: 1.5, cover: 1, sun: { lit: 0, beam: 0 }, ground: { soil: 0.7 } })
  const tip = (s: KinSense, child?: { x: number; y: number }) => {
    const k = kin('grown', s)
    go(k, s, 3, { child, act: 'stand' } as Partial<Intent>)
    const p = k.strands[0].p
    return p[p.length - 3]
  }
  const alone = tip(rain)
  assert.ok(tip(rain, { x: -26, y: 0 }) < alone - 6, 'to the left')
  assert.ok(tip(rain, { x: 26, y: 0 }) > alone + 6, 'to the right')
  assert.ok(Math.abs(tip(calmSense(), { x: 26, y: 0 }) - tip(calmSense())) < 4, 'no rain, no roof')
})

test('pip: water stands on its leaf in drops, and one shake throws them off', () => {
  const wet = (k: Kin) => (k as unknown as { o: { wet: number } }).o.wet
  const k = kin('grown', WET)
  go(k, WET, 3, { act: 'stand' })
  assert.equal(wet(k), 0)
  go(k, WET, 3, { act: 'stand', soak: 1 })
  assert.ok(wet(k) > 0.8, `${wet(k)}`)
  go(k, WET, 1.5, { act: 'shake' })
  assert.ok(wet(k) < 0.25, `${wet(k)}`)
})

test('pip: the ladybird comes to the grown one on a mild dry day, and not in rain, cold or the dark', () => {
  const guest = (stage: Stage, s: KinSense) => {
    const k = kin(stage, s)
    let most = 0
    for (let i = 0; i < 60 * 25; i++) {
      go(k, s, 1 / 60, { act: 'sit' })
      most = Math.max(most, (k as unknown as { o: { guest: number } }).o.guest)
    }
    return most
  }
  assert.equal(guest('grown', WET), 1)
  assert.equal(guest('young', WET), 0)
  for (const s of [calmSense({ airC: 6 }), calmSense({ rain: 1 }), calmSense({ sun: { height: -20, day: 0, lit: 0, beam: 0 } })]) assert.equal(guest('grown', s), 0)
})

test('pip: every third acorn it really forgets, and the place is written down for whoever wants to grow an oak there', () => {
  const own: PipOwn = { planted: [] }
  const s = calmSense()
  const k = newKin('pip', 'young', 4, own, { facing: 2.3 }, s)
  for (let i = 0; i < 60 * 150 && !own.planted.length; i++) {
    go(k, s, 1 / 60)
    if ((k.p as { jokes: number }).jokes < 2) assert.equal(own.planted.length, 0)
  }
  assert.equal(own.planted.length, 1)
  assert.ok(Math.hypot(own.planted[0].x, own.planted[0].y) < 40, 'beside it')
  go(k, s, 5)
  assert.equal(inside(k).p.nut, 'hands', 'it had one more')
})

test('pip: its joke: it buries its acorn, cannot find it, and digs up a splendid acorn', () => {
  const k = kin('young', calmSense())
  const seen: string[] = []
  let began = -1
  let ended = -1
  for (let i = 0; i < 60 * 32 && ended < 0; i++) {
    go(k, calmSense(), 1 / 60)
    const { bury, nut } = inside(k).p
    if (bury >= 0 && began < 0) began = i / 60
    if (began >= 0 && bury < 0) ended = i / 60
    if (seen[seen.length - 1] !== nut) seen.push(nut)
  }
  assert.ok(began > 8 && began < 17, `it begins after ${began} s`)
  assert.ok(ended - began > 9 && ended - began < 14, `it lasts ${ended - began} s`)
  assert.deepEqual(seen, ['hands', 'mouth', 'ground', 'hands'])
})

test('pip: no joke while it goes, while it is held to another act, or when less motion is wished for', () => {
  for (const want of [{ still: true }, { act: 'sit' }, { act: 'listen' }] as Partial<Intent>[]) {
    const k = kin('young', calmSense())
    for (let i = 0; i < 60 * 20; i++) {
      go(k, calmSense(), 1 / 60, want)
      assert.ok(inside(k).p.bury < 0)
    }
  }
  const k = kin('young', calmSense())
  let x = 0
  for (let i = 0; i < 60 * 20; i++) {
    x += 1
    go(k, calmSense(), 1 / 60, { x, vx: 60, facing: 'free' })
    assert.ok(inside(k).p.bury < 0)
  }
})

test('pip: called away from its joke it has its acorn with it', () => {
  const k = kin('young', calmSense())
  for (let i = 0; i < 60 * 30 && !(inside(k).p.bury > 5); i++) go(k, calmSense(), 1 / 60)
  assert.equal(inside(k).p.nut, 'ground')
  let x = 0
  for (let i = 0; i < 60; i++) {
    x += 1.5
    go(k, calmSense(), 1 / 60, { x, vx: 90, facing: 'free' })
  }
  assert.equal(inside(k).p.nut, 'mouth')
})

test('pip: it runs in bounds, both hind feet together, and its leaf comes after', () => {
  const k = kin('grown', calmSense(), 0)
  let x = 0
  let together = 0
  let all = 0
  const wides: number[] = []
  const low: number[] = []
  const tip: number[] = []
  for (let i = 0; i < 240; i++) {
    x += 2.6
    stepKin(k, 1 / 60, { x, y: 0, vx: 156, vy: 0, facing: 'free' } as Intent, calmSense())
    if (i < 90) continue
    const feet = (k.p as { feet: { swing: boolean }[] }).feet
    all++
    if (feet[0].swing === feet[2].swing) together++
    const p = k.strands[0].p
    const n = p.length / 3
    low.push(p[Math.round(n * 0.4) * 3] - k.frames.rump.o[0])
    tip.push(p[(n - 1) * 3] - k.frames.rump.o[0])
    const { px, w, h } = kinPixels(k, true)
    let lo = w
    let hi = 0
    for (let q = 0; q < w * h; q++)
      if (px[q] >>> 24) {
        lo = Math.min(lo, q % w)
        hi = Math.max(hi, q % w)
      }
    wides.push(hi - lo + 1)
  }
  assert.ok(together / all > 0.7, `${together} of ${all}`)
  // The tip does what the lower part of the stem did a little earlier.
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
  const [ml, mt] = [mean(low), mean(tip)]
  let best = -Infinity
  let late = 0
  for (let d = -9; d <= 15; d++) {
    let sum = 0
    for (let i = 15; i < tip.length - 15; i++) sum += (tip[i] - mt) * (low[i - d] - ml)
    if (sum > best) [best, late] = [sum, d]
  }
  assert.ok(late >= 3 && late < 15, `the tip comes ${late} frames after`)
  // Most of the time little wider than it stands; the widest is the moment it is at full stretch.
  wides.sort((a, b) => a - b)
  assert.ok(wides[wides.length >> 1] <= 62 && wides[wides.length - 1] <= 73, `${wides[wides.length >> 1]} px, at most ${wides[wides.length - 1]}`)
})

test('pip: what is written about it is true and plain', () => {
  const words = [pip.reading, ...pip.late].join(' ')
  // Ferns have no seeds and no flowers; whoever says so has to say "no".
  for (const m of words.matchAll(/[^.]*\b(seeds?|flowers?)\b[^.]*\./gi)) assert.match(m[0], /\b(no|not|never|without|acorn|oak)\b/i)
  assert.doesNotMatch(words, /yellow|score|must|should/i)
  assert.match(pip.reading, /water/)
})
