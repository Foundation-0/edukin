/** That the strings of hark tell the truth about the sounds that reach it, and nothing else. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FAMILIES, STAGES, calmSense, kinPixels, newKin, stepKin, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { noteOf, pluckOf, type Bird } from '../src/kin/plans/bird'
import { heardAt, type Noise } from '../src/physics/sound'
import { ringing, swingOf, type Strung } from '../src/physics/strings'

const DT = 1 / 60
const G4 = 392
const D4 = 293.66
const A4 = 440
const C4 = 261.63
const strings = (k: Kin) => (k.o as { strings: Strung[] }).strings
const bird = (k: Kin) => k.p as Bird
/** Stands and listens. `map`: where in the valley it stands. */
function live(stage: Stage, noises: Noise[], secs: number, want: Partial<Intent> = {}, see?: (k: Kin, t: number) => void, sense: Partial<KinSense> = {}) {
  const facing = typeof want.facing === 'number' ? want.facing : 2.26
  const k = newKin('hark', stage, 2, undefined, { facing })
  for (let i = 0; i < secs * 60; i++) {
    const t = i * DT
    stepKin(k, DT, { x: 0, y: 0, vx: 0, vy: 0, facing, ...want }, calmSense({ ...sense, t, sounds: heardAt(noises, 0, 0, t) }))
    see?.(k, t)
  }
  return k
}
const note = (hz: number, loud = 0.8, x = -10, y = 10): Noise => ({ x, y, at: 0, hz, loud, dur: 9 })
const PALE = 0xffd2c4ff
const EDGE = 0xff682fd6
const BRIGHT = 0xffe2fbff
/** What the picture shows of a swing: the pixels between and on its two edges in each row, from the top. */
function blur(k: Kin) {
  const { px, w, h, oy } = kinPixels(k, true)
  const rows: { y: number; n: number; x: number }[] = []
  for (let y = 0; y < h; y++) {
    let n = 0
    let x = 0
    for (let i = 0; i < w; i++) if ((px[y * w + i] === PALE || px[y * w + i] === EDGE)) (n++, (x += i))
    if (n) rows.push({ y: y - oy, n, x: x / n })
  }
  return rows
}
const area = (k: Kin) => blur(k).reduce((a, r) => a + r.n, 0)

test('hark: its strings rest while nothing sounds, whatever the wind does and wherever it runs', () => {
  for (const stage of STAGES) {
    const gale = { wind: () => ({ x: 11, y: 3 }) }
    assert.equal(area(live(stage, [], 2)), 0)
    assert.equal(area(live(stage, [], 2, {}, undefined, gale)), 0)
    const k = live(stage, [], 2, { vx: 150, vy: 0, x: 0 })
    for (const s of strings(k)) assert.equal(ringing(s), 0)
    // A splash or a footfall has no pitch, and no string answers it.
    assert.equal(area(live(stage, [{ x: 3, y: 3, at: 0, loud: 1, dur: 5 }], 2)), 0)
  }
})

test('hark: only the string of the note answers', () => {
  for (const stage of ['young', 'grown'] as Stage[]) {
    const own = strings(newKin('hark', stage, 1)).map((s) => s.hz)
    assert.deepEqual([...own].sort((a, b) => a - b), stage === 'young' ? [D4, G4, A4] : [C4, D4, G4, A4])
    for (const hz of own) {
      const k = live(stage, [note(hz)], 2)
      for (const s of strings(k)) if (s.hz === hz) assert.ok(ringing(s) > 0.6, `${hz}: ${ringing(s)}`)
        else assert.ok(ringing(s) < 0.03, `${s.hz} answers ${hz}`)
    }
  }
})

test('hark: long strings are low and short ones high, as they are drawn', () => {
  for (const stage of ['young', 'grown'] as Stage[]) {
    const k = newKin('hark', stage, 1)
    const long = (k.o as { long: number[] }).long
    strings(k).forEach((s, i) => strings(k).forEach((r, j) => assert.ok(Math.abs(long[i] * s.hz - long[j] * r.hz) < 1e-6, 'half as long for twice the pitch')))
    // Seen from behind, nothing hides them: how many bright pixels there are in each column.
    const b = live(stage, [], 1.5, { facing: -Math.PI / 2, still: true })
    const { px, w, h } = kinPixels(b, true)
    const cols: number[] = []
    for (let x = 0; x < w; x++) {
      let n = 0
      for (let y = 0; y < h; y++) if (px[y * w + x] === BRIGHT) n++
      if (n > 5) cols.push(n)
    }
    assert.equal(cols.length, strings(k).length, 'one clean line for each')
    const top = Math.max(...cols)
    const want = strings(k).map((s) => Math.min(...strings(k).map((r) => r.hz)) / s.hz)
    cols.forEach((n, i) => assert.ok(Math.abs(n / top - want[i]) < 0.09, `string ${i} is ${(n / top).toFixed(2)} of the longest, ought to be ${want[i].toFixed(2)}`))
  }
})

test('hark: the louder the sound, the wider the swing; the farther, the less and the later', () => {
  // From behind: how many pixels the strings and their blur take, more than at rest.
  const all = (loud: number) => {
    const { px } = kinPixels(live('grown', loud ? [note(D4, loud)] : [], 2, { still: true, facing: -Math.PI / 2 }), true)
    return px.reduce((n, c) => n + (c === PALE || c === EDGE || c === BRIGHT ? 1 : 0), 0)
  }
  const wide = [0.2, 0.5, 1].map((loud) => all(loud) - all(0))
  assert.ok(wide[0] > 5 && wide[1] > wide[0] && wide[2] > wide[1], wide.join(' '))
  const near = live('grown', [note(D4, 1, 0, 30)], 2)
  const far = live('grown', [note(D4, 1, 0, 200)], 2)
  const at = (k: Kin) => ringing(strings(k).find((s) => s.hz === D4)!)
  assert.ok(at(far) < at(near) * 0.35 && at(far) > 0)
  // 343 metres, two map units to the metre: it is quiet for a second.
  let first = 0
  live('grown', [{ x: 0, y: 686, at: 0, hz: D4, loud: 1, dur: 5 }], 1.5, {}, (k, t) => {
    if (!first && at(k) > 0) first = t
  })
  assert.ok(Math.abs(first - 1) < 0.04, `heard after ${first} s`)
})

test('hark: an octave higher swings the same string in two loops, and the picture shows two', () => {
  const loops = (hz: number) => {
    // From behind the whole string is seen.
    const k = live('grown', [note(hz, 1)], 2.5, { still: true, facing: -Math.PI / 2 })
    const s = strings(k).find((q) => q.hz === D4)!
    const rows = blur(k)
    // How often it is wide, from top to bottom.
    let n = 0
    let on = false
    const widest = Math.max(...rows.map((r) => r.n))
    const by = new Map(rows.map((r) => [r.y, r.n]))
    for (let y = rows[0].y; y <= rows[rows.length - 1].y; y++) {
      const w = (by.get(y) ?? 0) >= widest * 0.7
      if (w && !on) n++
      on = w
    }
    return { n, one: swingOf(s, 1), two: swingOf(s, 2) }
  }
  const low = loops(D4)
  const high = loops(D4 * 2)
  assert.equal(low.n, 1)
  assert.equal(high.n, 2)
  assert.ok(low.one > 0.8 && low.two < 0.02)
  assert.ok(high.two > 0.4 && high.one < 0.02)
})

test('hark: the feathers that hold the strings shake with them', () => {
  const edge = (noises: Noise[]) => {
    const seen = new Set<number>()
    live('young', noises, 2, { facing: 2.2 }, (k, t) => {
      if (t > 1) seen.add((k.o as { shake: number }).shake > 0.4 ? 1 : (k.o as { shake: number }).shake < -0.4 ? -1 : 0)
    })
    return seen.size
  }
  assert.equal(edge([]), 1)
  assert.equal(edge([note(D4, 0.8)]), 3)
})

test('hark: turns its head to where a sound came from', () => {
  for (const [x, y] of [[40, 0], [-40, 0], [0, 40], [30, -30]]) {
    const k = live('young', [note(G4, 0.8, x, y)], 1.4, { facing: Math.PI / 2 })
    const to = Math.atan2(y, x)
    const off = Math.abs(Math.atan2(Math.sin(k.head.yaw.x - to), Math.cos(k.head.yaw.x - to)))
    // It cannot look straight behind it.
    assert.ok(off < (y < 0 ? 0.6 : 0.2), `${x}, ${y}: ${off.toFixed(2)} off`)
  }
  // Music that is everywhere has no side.
  const k = live('young', [note(G4, 0.8, 0, 0)], 1.4, { facing: Math.PI / 2 })
  assert.ok(Math.abs(k.head.yaw.x - Math.PI / 2) < 0.1)
  assert.ok(ringing(strings(k).find((s) => s.hz === G4)!) > 0.5)
})

test('hark: sings back what it has heard, in the same notes, when it is quiet again', () => {
  const sung: number[] = []
  const call = [{ x: 20, y: 5, at: 0.2, hz: G4, loud: 1, dur: 0.3 }, { x: 20, y: 5, at: 0.6, hz: D4, loud: 1, dur: 0.4 }]
  live('grown', call, 6, {}, (k, t) => {
    const n = noteOf(bird(k))
    if (!n) return
    assert.ok(t > 1.4, 'it lets the other finish')
    assert.equal(k.face.mouth, bird(k).voice > 0.4 ? 'open' : k.face.mouth)
    if (sung[sung.length - 1] !== n.hz) sung.push(n.hz)
    // Its strings are quiet as long as nothing sounds: what it sings must reach its ears to swing them.
    if (t > 4) for (const s of strings(k)) assert.ok(ringing(s) < 0.05)
  })
  assert.deepEqual(sung, [G4, D4])
  let sang = false
  live('grown', call, 5, { still: true }, (k) => (sang ||= noteOf(bird(k)) !== undefined))
  assert.ok(!sang, 'not when less motion is wished for')
})

test('hark: gets the hiccups only when nobody wants anything of it', () => {
  const hops = (want: Partial<Intent>) => {
    let n = 0
    live('young', [], 50, want, (k) => {
      if (bird(k).joke >= 0 && bird(k).joke < DT * 1.5) n++
    })
    return n
  }
  assert.ok(hops({}) >= 1)
  assert.equal(hops({ still: true }), 0)
  assert.equal(hops({ act: 'sit' }), 0)
  assert.equal(hops({ gaze: { x: 40, y: 0, h: 10 } }), 0)
})

test('hark: with less motion the blur stands still and still shows the note', () => {
  const pics: Uint32Array[] = []
  const k = live('young', [note(D4, 0.8)], 6, { still: true }, (q, t) => {
    q.blinkIn = 9
    if (t > 5 && pics.length < 30) pics.push(kinPixels(q).px.slice())
  })
  assert.ok(area(k) > 12)
  for (const p of pics) assert.ok(p.every((v, i) => v === pics[0][i]))
})

test('hark: says what is true of sound', () => {
  const all = FAMILIES.hark.late.join(' ')
  assert.match(all, /343 metres/)
  assert.match(all, /80 times slower/)
  // There and back in one second.
  assert.ok(Math.abs((2 * 170) / 343 - 1) < 0.02)
})

test('hark: its own voice swings its own strings, each note its own, and is not counted twice', () => {
  const k = live('grown', [], 0)
  const wide = (told: boolean) => {
    const b = live('grown', [], 0)
    const most = new Map<number, number>()
    for (let i = 0; i < 200; i++) {
      const n = noteOf(bird(b))
      const sounds = told && n ? [{ bearing: 0, metres: 0, loud: n.loud, hz: n.hz, age: bird(b).ownAge, on: true }] : []
      stepKin(b, DT, { x: 0, y: 0, vx: 0, vy: 0, facing: 1.6, act: 'glad' }, calmSense({ sounds }))
      for (const s of strings(b)) most.set(s.hz, Math.max(most.get(s.hz) ?? 0, ringing(s)))
    }
    return most
  }
  const alone = wide(false)
  // It dances through all its strings, and every one is seen to swing.
  for (const s of strings(k)) assert.ok(alone.get(s.hz)! > 0.3, `${s.hz}: ${alone.get(s.hz)}`)
  const told = wide(true)
  for (const s of strings(k)) assert.ok(told.get(s.hz)! < alone.get(s.hz)! * 1.35, 'twice as wide if the page tells it its own voice')
  // With less motion it does not dance, and does not sing.
  const calm = live('grown', [], 2, { act: 'glad', still: true })
  for (const s of strings(calm)) assert.equal(ringing(s), 0)
})

test('hark: plays on its own tail when all is quiet: it pulls a string, lets go, and that one swings', () => {
  for (const stage of STAGES) {
    let struck = 0
    let pulled = false
    let seen = 0
    live(stage, [], 24, {}, (k) => {
      const p = bird(k)
      if (p.pull > 0.8) pulled = true
      if (p.struck > struck) {
        struck = p.struck
        const hz = pluckOf(p, strings(k))
        assert.ok(pulled, 'it pulls before it lets go')
        for (const s of strings(k)) if (s.hz === hz) assert.ok(ringing(s) > 0.8)
        seen += area(k) > 12 ? 1 : 0
      }
    })
    assert.ok(struck >= 4, `${stage}: it plucked ${struck} times in 24 s`)
    assert.ok(seen >= 1, `${stage}: seen ${seen} times`)
  }
  const calm = live('young', [], 40, { still: true })
  assert.equal(bird(calm).struck, 0)
})

test('hark: every string is tied at both ends, and stands clear of the next', () => {
  for (const stage of STAGES) {
    const k = live(stage, [], 1.5, { facing: -Math.PI / 2, still: true })
    const { px, w, h } = kinPixels(k, true)
    for (let x = 0; x < w; x++) {
      const ys: number[] = []
      for (let y = 0; y < h; y++) if (px[y * w + x] === BRIGHT) ys.push(y)
      if (ys.length < 4) continue
      assert.equal(ys[ys.length - 1] - ys[0] + 1, ys.length, 'one line without a gap')
      assert.ok(px[(ys[0] - 1) * w + x] && px[(ys[ys.length - 1] + 1) * w + x], 'something holds it above and below')
    }
  }
})

test('hark: walks with one foot on the ground at every moment', () => {
  for (const stage of STAGES)
    for (const a of [0, 0.8, Math.PI / 2, -Math.PI / 2]) {
      const k = newKin('hark', stage, 2, undefined, { facing: a })
      for (let i = 0; i < 200; i++) {
        const v = 24
        stepKin(k, DT, { x: (Math.cos(a) * v * i) / 60, y: (Math.sin(a) * v * i) / 60, vx: Math.cos(a) * v, vy: Math.sin(a) * v }, calmSense())
        if (i > 30) assert.ok(bird(k).feet.some((f) => !f.swing), `${stage} at ${a.toFixed(1)}: both feet in the air at step ${i}`)
      }
    }
})

test('hark: whatever sounds, the painter is told of all that it shows', () => {
  for (const still of [false, true]) {
    const k = newKin('hark', 'grown', 3, undefined, { facing: 2.2 })
    const k2 = newKin('hark', 'grown', 3, undefined, { facing: 2.2 })
    const all = [note(D4, 0.5), { ...note(A4, 1), at: 0.7, dur: 0.4 }, { ...note(C4 * 2, 0.9), at: 1.2, dur: 1 }, { ...note(G4, 0.3), at: 1.5, dur: 0.6 }]
    for (let i = 0; i < 260; i++) {
      const t = i * DT
      const want: Intent = { x: 0, y: 0, vx: 0, vy: 0, facing: 2.2, still }
      const s = calmSense({ t, sounds: heardAt(all, 0, 0, t) })
      stepKin(k, DT, want, s)
      stepKin(k2, DT, want, s)
      const a = kinPixels(k).px
      const b = kinPixels(k2, true).px
      let n = 0
      for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) n++
      assert.equal(n, 0, `${still ? 'still, ' : ''}step ${i}: ${n} old pixels`)
    }
  }
})

test('hark: the lyre leans back by no more than 15 degrees as it runs, and is drawn in', () => {
  const k = newKin('hark', 'grown', 2, undefined, { facing: 0 })
  let most = 0
  for (let i = 0; i < 240; i++) {
    stepKin(k, DT, { x: (165 * i) / 60, y: 0, vx: 165, vy: 0 }, calmSense())
    if (i > 60) most = Math.max(most, bird(k).lean.x)
  }
  assert.ok(most <= 0.275, `${most.toFixed(2)} radians`)
  assert.ok(bird(k).fan.x < -1)
})

// ---------- form ----------

/** Goes with `v` px a second toward `a` for some time. */
function goes(stage: Stage, a: number, v: number, secs = 1.5, want: Partial<Intent> = {}, sense = calmSense()) {
  const k = newKin('hark', stage, 2, undefined, { facing: a }, sense)
  for (let i = 0; i < secs * 60; i++) stepKin(k, DT, { x: Math.cos(a) * v * i * DT, y: Math.sin(a) * v * i * DT, vx: Math.cos(a) * v, vy: Math.sin(a) * v, facing: a, ...want }, sense)
  k.blink = 0
  return k
}
const count = (k: Kin, ...of: number[]) => kinPixels(k, true).px.reduce((n, c) => n + (of.includes(c) ? 1 : 0), 0)
const abgr = (h: string) => { const v = parseInt(h, 16); return ((255 << 24) | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0 }
const BEAK = ['b45616', 'e47c1c', 'fb9f30', 'ffc25a', 'ffe29a'].map(abgr)
const CHEEK = ['d09684', 'eebd9c', 'fddcb8', 'ffefd6', 'fffaf0'].map(abgr)
const AWAY = [-0.8, -1.1, -1.5, -Math.PI / 2, -1.65, -2, -2.4]
const deep = calmSense({ water: { depth: 3 } })

test('hark: from behind too there is a bird, with an eye, a cheek and a beak, and not only a lyre', () => {
  for (const stage of STAGES)
    for (const a of AWAY)
      for (const [what, k] of [['stands', goes(stage, a, 0)], ['walks', goes(stage, a, 28)], ['runs', goes(stage, a, 110)], ['flutters', goes(stage, a, 165)], ['swims', goes(stage, a, 40, 1.5, {}, deep)], ['sits', goes(stage, a, 0, 2, { act: 'sit' })]] as const) {
        const say = `${stage} ${what} at ${a.toFixed(2)}`
        assert.ok(count(k, ...BEAK) >= 3, `${say}: ${count(k, ...BEAK)} pixels of beak`)
        assert.ok(count(k, ...CHEEK) >= 8, `${say}: ${count(k, ...CHEEK)} pixels of pale face`)
        assert.ok((k.o as { seen: unknown[] }).seen.length >= 1, `${say}: no eye`)
      }
})

test('hark: with its back to us it still turns to what it hears and to what it is shown', () => {
  const north = live('young', [note(G4, 0.8, 0, -40)], 1.4, { facing: -Math.PI / 2 })
  assert.ok(Math.abs(north.head.yaw.x + Math.PI / 2) < 0.2, `it looks to ${north.head.yaw.x.toFixed(2)}`)
  const shown = goes('young', -Math.PI / 2, 0, 1.5, { gaze: { x: 0, y: -60, h: 12 } })
  assert.ok(Math.abs(shown.head.yaw.x + Math.PI / 2) < 0.2, `it looks to ${shown.head.yaw.x.toFixed(2)}`)
})

/** The bright lines of the strings, each as the pixels that hang together, corner to corner. */
function lines(k: Kin) {
  const { px, w } = kinPixels(k, true)
  const left = new Set<number>()
  px.forEach((c, i) => c === BRIGHT && left.add(i))
  // Pieces that end in the open air, held by nothing: a string has its ends at the shell and at the quill, or behind a
  // feather of its head.
  let loose = 0
  let n = 0
  const held = (i: number) => px[i] !== 0 && px[i] !== LOW && px[i] !== BRIGHT
  while (left.size) {
    const all = [left.values().next().value as number]
    left.delete(all[0])
    for (let j = 0; j < all.length; j++) for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) if (left.delete(all[j] + d)) all.push(all[j] + d)
    n += all.length
    const rows = all.map((i) => Math.floor(i / w))
    const end = (row: number, to: number) => all.some((i) => Math.floor(i / w) === row && [-1, 0, 1].some((d) => held(i + to * w + d)))
    if (!end(Math.min(...rows), -1) || !end(Math.max(...rows), 1)) loose++
  }
  return { loose, n, low: px.reduce((m, c) => m + (c === LOW ? 1 : 0), 0) }
}
const LOW = abgr('6a2a2c')

test('hark: at rest each string is one line without a gap, with a dark one beside it, however far the lyre leans', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++) {
      const a = (h * Math.PI) / 4 + 0.05
      for (const [what, k] of [['sleeps', goes(stage, a, 0, 4, { act: 'sleep' })], ['runs', goes(stage, a, 110)], ['flutters', goes(stage, a, 165)], ['swims', goes(stage, a, 40, 1.8, {}, deep)], ['stands', goes(stage, a, 0)]] as const) {
        const { loose, n, low } = lines(k)
        assert.equal(loose, 0, `${stage} ${what} at ${a.toFixed(1)}: ${loose} pieces of string hang in the air`)
        assert.ok(low >= n * 0.6, `${stage} ${what} at ${a.toFixed(1)}: ${low} dark pixels beside ${n} bright ones`)
      }
    }
})

test('hark: in deep water it paddles with one foot after the other, and none stands', () => {
  for (const stage of STAGES) {
    const k = newKin('hark', stage, 2, undefined, { facing: 0 }, deep)
    let least = [99, 99]
    let most = [-99, -99]
    let together = 0
    for (let i = 0; i < 300; i++) {
      stepKin(k, DT, { x: (40 * i) / 60, y: 0, vx: 40, vy: 0 }, deep)
      if (i < 120) continue
      const at = bird(k).feet.map((f) => f.x - k.x)
      assert.ok(bird(k).feet.every((f) => f.swing), `${stage}: a foot stands in deep water`)
      least = least.map((v, j) => Math.min(v, at[j]))
      most = most.map((v, j) => Math.max(v, at[j]))
      together += Math.sign(at[0] - bird(k).build.hipF) === Math.sign(at[1] - bird(k).build.hipF) ? 1 : 0
    }
    for (const j of [0, 1]) assert.ok(most[j] - least[j] > 3, `${stage}: foot ${j} goes ${(most[j] - least[j]).toFixed(1)} px to and fro`)
    assert.ok(together < 90, `${stage}: in turns, not both at once`)
  }
})

// ---------- which way the reading goes ----------

/** How many pixels the swing takes, with less motion: the edges of the blur. */
const swing = (stage: Stage, facing: number, noises: Noise[]) => {
  const k = live(stage, noises, 2.5, { facing, still: true })
  return area(k)
}

test('hark: a louder sound never shows less, a farther one never more, a soft one is seen; from every side', () => {
  for (const stage of STAGES)
    for (const facing of [0, 0.8, 2.2, Math.PI, -0.8, -Math.PI / 2, -2.4]) {
      const loud = [0, 0.12, 0.2, 0.35, 0.5, 0.75, 1].map((l) => swing(stage, facing, l ? [note(G4, l)] : []))
      const say = `${stage} at ${facing.toFixed(1)}: ${loud.join(' ')}`
      for (let i = 1; i < loud.length; i++) assert.ok(loud[i] >= loud[i - 1], say)
      assert.equal(loud[0], 0, say)
      assert.ok(loud[6] >= loud[2] * 1.25, `${say}: loud and soft look alike`)
      assert.ok(loud[2] >= (stage === 'small' ? 5 : 12), `${say}: a soft note is not seen`)
      const far = [20, 60, 120, 240, 700].map((d) => swing(stage, facing, [note(G4, 1, 0, d)]))
      for (let i = 1; i < far.length; i++) assert.ok(far[i] <= far[i - 1], `${stage} at ${facing.toFixed(1)}, farther: ${far.join(' ')}`)
    }
})

test('hark: the note that the music plays most is never behind its head', () => {
  for (const stage of ['young', 'grown'] as Stage[])
    for (let h = 0; h < 16; h++) {
      const facing = (h * Math.PI) / 8
      const g = swing(stage, facing, [note(G4, 0.8)])
      assert.ok(g >= 24, `${stage} at ${facing.toFixed(1)}: G shows ${g} pixels`)
    }
})
