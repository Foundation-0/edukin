import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FAMILIES, STAGES, calmSense, intentOf, kinPixels, newKin, senseOf, stepKin, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { CRACKLE, sandOf, woolUp } from '../src/kin/families/volt'
import { ASIDE } from '../src/kin/intent'
import { valleyWorld } from '../src/kin/sense-valley'
import { chargeOf } from '../src/physics/charge'
import { compassAt, LODESTONE } from '../src/physics/compass'

const stand = (k: Kin, sense: KinSense, secs: number, facing: number, more: Partial<Intent> = {}) => {
  for (let i = 0; i < Math.round(secs * 60); i++) stepKin(k, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing, ...more }, sense)
}
const word = (hex: string) => {
  const v = parseInt(hex.slice(1), 16)
  return ((255 << 24) | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0
}
const RED = new Set(['#7c1830', '#b8243a', '#e23e42', '#f9705a', '#ffb49c'].map(word))
const STEEL = new Set(['#5c6480', '#949eb4', '#c8d0dc', '#eef3f8', '#ffffff'].map(word))
const SAND = new Set(['#1d1a28', '#5b5a72'].map(word))
const BLUE = word('#5fa8f0')
const air = (rh: number, storm = 0) => calmSense({ humidity: rh, storm, charge: chargeOf(rh, storm) })
/** Air with the lodestone so many metres (of bodies) to the east. */
const near = (metres: number) => calmSense({ compass: compassAt(LODESTONE.x - metres * 60, LODESTONE.y) })
interface Living { charge: number; tips: Float64Array; fear: number; locks: { own: number }[] }
const own = (k: Kin) => k.o as Living

/** By how many pixels the shapes of two of them differ. */
const differ = (a: Kin, b: Kin) => {
  const p = kinPixels(a, true).px.slice()
  const q = kinPixels(b, true).px
  let n = 0
  for (let i = 0; i < p.length; i++) if (!p[i] !== !q[i]) n++
  return n
}
const calf = (stage: Stage, sense: KinSense, facing = 0.6, more: Partial<Intent> = {}, secs = 0.6) => {
  const k = newKin('volt', stage, 2, undefined, { facing }, sense)
  stand(k, sense, secs, facing, more)
  k.blink = 0
  return k
}

test('volt: carries no compass, for its own magnet would hold the needle', () => {
  for (const s of [FAMILIES.volt.reading, ...FAMILIES.volt.late]) assert.doesNotMatch(s, /needle|compass/i)
  for (let h = 0; h < 8; h++) {
    const { px, w, oy } = kinPixels(calf('grown', calmSense(), (h * Math.PI) / 4))
    for (let i = 0; i < px.length; i++) if (RED.has(px[i])) assert.ok(((i / w) | 0) - oy < -26, 'nothing on it is red but its horns')
  }
})

test('volt: its horns are one horseshoe, joined in a thick bow, from every side', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 24; h++) {
      const k = calf(stage, calmSense(), (h * Math.PI) / 12)
      const { px, w, ox, oy } = kinPixels(k, true)
      const horn = (i: number) => RED.has(px[i]) || STEEL.has(px[i])
      const T = own(k).tips
      const near2 = (at: number) => {
        for (let r = 0; r < 5; r++)
          for (let y = -r; y <= r; y++)
            for (let x = -r; x <= r; x++) {
              const i = (Math.round(T[at + 1]) + oy + y) * w + Math.round(T[at]) + ox + x
              if (horn(i)) return i
            }
        return -1
      }
      const todo = [near2(0)]
      const end = near2(5)
      assert.ok(todo[0] >= 0 && end >= 0, `${stage} ${h}: both ends are seen`)
      const seen = new Set(todo)
      while (todo.length) {
        const i = todo.pop()!
        for (const j of [i - 1, i + 1, i - w, i + w]) if (horn(j) && !seen.has(j)) (seen.add(j), todo.push(j))
      }
      assert.ok(seen.has(end), `${stage} ${h}: one can go from tip to tip and never leave the magnet`)
      // How thick the bow is, half way between the tips.
      const x = Math.round((T[0] + T[5]) / 2) + ox
      let thick = 0
      for (let y = 0; y < oy; y++) if (RED.has(px[y * w + x])) thick++
      assert.ok(thick >= (stage === 'grown' ? 4 : stage === 'young' ? 3 : 2), `${stage} ${h}: the bow is ${thick} px thick`)
    }
})

test('volt: the drier the air the more of its wool stands up, from an ordinary day on', () => {
  for (const stage of STAGES) {
    const turned = [0, 0.6, 2.4, Math.PI, -2.2]
    const flat = turned.map((a) => calf(stage, air(90), a, {}, 0.4))
    // How far its shape is from that of a calf in damp air.
    const all = [60, 54, 49, 45, 42].map((rh) => turned.reduce((n, a, i) => n + differ(calf(stage, air(rh), a, {}, 0.4), flat[i]), 0) / turned.length)
    for (let i = 1; i < all.length; i++) assert.ok(all[i] > all[i - 1] - (i < 4 ? 0 : 2), `${stage}: ${all.join(' ')}`)
    assert.ok(all[0] >= 8 && all[4] > all[0] * 2.5, `${stage}: at last a ball of hair, ${all.join(' ')}`)
  }
  assert.ok(woolUp(0.25) > 0.2 && woolUp(0.05) === 0 && woolUp(0.8) > 0.99)
})

test('volt: a hand charges it in dry air and not in damp, and the charge leaves again', () => {
  const after = (rh: number, secs: number) => {
    const k = calf('young', air(rh), 0.6, { stroke: 1 }, 1.6)
    const held = own(k).charge
    stand(k, air(rh), secs, 0.6)
    return [held, own(k).charge]
  }
  const [dry, later] = after(56, 0.8)
  const [damp] = after(85, 0.8)
  const plain = chargeOf(56, 0)
  assert.ok(dry > plain + 0.2, `dry air: ${dry}`)
  assert.ok(damp < 0.07, `damp air: ${damp}`)
  assert.ok(later > plain + 0.02 && later < dry, 'it stays for a moment')
  assert.ok(Math.abs(after(56, 30)[1] - plain) < 0.02, 'and is gone after half a minute')
  // Soaked wool holds none.
  const wet = calf('young', air(50), 0.6, { stroke: 1, soak: 1 }, 3)
  assert.ok(own(wet).charge < 0.35 * chargeOf(50, 0) + 0.3)
})

test('volt: sparks only in its wool, only when it is strongly charged, and each one empties it', () => {
  const film = (sense: KinSense, facing: number, secs: number, still = false) => {
    const k = newKin('volt', 'grown', 2, undefined, { facing }, sense)
    let n = 0
    let low = 1
    for (let i = 0; i < secs * 60; i++) {
      stand(k, sense, 1 / 60, facing, { still })
      low = Math.min(low, own(k).charge)
      const p = kinPixels(k)
      const T = own(k).tips
      const top = Math.max(T[1], T[6]) + 14
      for (let j = 0; j < p.px.length; j++) {
        if (p.px[j] !== BLUE) continue
        n++
        const x = (j % p.w) - p.ox
        const y = ((j / p.w) | 0) - p.oy
        const between = x > Math.min(T[0], T[5]) && x < Math.max(T[0], T[5]) && y + k.h < top
        assert.ok(!between, `a spark between its horns at ${x}, ${y}, turned to ${facing}`)
      }
    }
    return { n, low }
  }
  assert.equal(film(calmSense({ charge: CRACKLE - 0.06 }), 0.6, 8).n, 0)
  for (const facing of [0, 0.6, Math.PI / 2, 2.5, Math.PI, -2.4, -Math.PI / 2]) {
    const s = film(air(41), facing, 8)
    assert.ok(s.n > 10, `turned to ${facing}`)
    assert.ok(s.low < 0.6, 'the wool falls after a spark')
    film(air(80, 1), facing, 4)
  }
  assert.equal(film(air(41), 0.6, 4, true).n, 0, 'none if less motion is wished for')
})

test('volt: sand gathers on its horns by the law of the lodestone, and the two beards lean apart', () => {
  // 3 / r^3 against half of the pull of the Earth: more than four fifths at 1 m, almost nothing at 4 m.
  assert.ok(sandOf(1) > 0.8 && sandOf(2) < 0.5 && sandOf(2) > 0.35 && sandOf(4) < 0.1 && sandOf(100) < 0.001)
  const beards = (metres: number, facing: number, stage: Stage = 'grown') => {
    const k = calf(stage, near(metres), facing)
    const { px, w, ox, oy } = kinPixels(k, true)
    const T = own(k).tips
    return [0, 5].map((at) => {
      let n = 0
      let x = 0
      for (let j = -9; j <= 1; j++)
        for (let i = -9; i <= 9; i++) if (SAND.has(px[(Math.round(T[at + 1]) + oy + j) * w + Math.round(T[at]) + ox + i])) (n++, (x += i + 0.5))
      return { n, lean: x / n }
    })
  }
  for (const stage of STAGES) {
    const n = [100, 3, 2, 1].map((m) => beards(m, Math.PI / 2, stage)[0].n)
    assert.ok(n[0] >= 2, 'a few grains are always there')
    assert.ok(n[1] >= n[0] && n[2] > n[1] && n[3] > n[2], `${stage}: ${n.join(' ')}`)
  }
  const [a, b] = beards(1, Math.PI / 2)
  assert.ok(a.lean * b.lean < 0 && Math.abs(a.lean) > 0.5 && Math.abs(b.lean) > 0.5, `one to the stone and one away: ${a.lean}, ${b.lean}`)
  // Turned round, its other horn is on the left of the picture: the poles belong to the horns.
  const [c, d] = beards(1, -Math.PI / 2)
  assert.ok(a.lean * c.lean < 0 && b.lean * d.lean < 0, `turned round: ${c.lean}, ${d.lean}`)
})

test('volt: before a storm it is worried, low on its legs and never glad', () => {
  const calm = calf('grown', air(60), 0.6, {}, 2)
  const top = (k: Kin) => k.frames.head.o[1]
  for (const more of [{}, { mood: 'glad' }, { act: 'glad' }] as Partial<Intent>[]) {
    const k = calf('grown', air(60, 0.8), 0.6, more, 2)
    assert.equal(k.face.glad, 0)
    assert.equal(k.face.mouth, 'flat')
    if (!more.act) assert.ok(top(k) > top(calm) + 2, 'its head is lower')
  }
  assert.ok(own(calf('young', air(60, 0.8))).fear > 0.9)
})

test('volt: through an ordinary year the wool is a little different at most looks', () => {
  const clock = { minute: 0, sim: 0 }
  const world = valleyWorld(99, clock)
  const at: Intent = { x: -100, y: 40, vx: 0, vy: 0 }
  let seen = 0
  let up = 0
  let was = -1
  let n = 0
  for (let day = 3; day < 365; day += 9)
    for (const h of [8, 11, 14, 17]) {
      clock.minute = day * 1440 + h * 60
      const now = woolUp(senseOf(world, at).charge)
      if (was >= 0 && Math.abs(now - was) > 0.06) seen++
      if (now > 0.12) up++
      was = now
      n++
    }
  assert.ok(seen / n > 0.5, `${((seen / n) * 100) | 0} of 100 looks differ`)
  assert.ok(up / n > 0.45, `at ${((up / n) * 100) | 0} of 100 looks some of it stands up`)
})

test('intentOf: says the words of the present game in the new ones', () => {
  const a = intentOf({ x: 5, y: 6, face: -1 })
  assert.equal(a.act, 'stand')
  assert.equal(a.facing, Math.PI - ASIDE)
  const run = intentOf({ x: 5, y: 6, vx: 80, vy: 0, z: 3, vz: 40, doing: 'sleep' })
  assert.equal(run.act, 'stand', 'who runs does not sleep')
  assert.equal(run.facing, 'free')
  assert.equal(run.z, 0, 'the bounce of the old trot is left out')
  assert.equal(intentOf({ x: 0, y: 0, vx: 80, z: 30 }).z, 30, 'a leap is not')
  const s = intentOf({ x: 0, y: 0, look: { face: 'shut', stance: 'asleep' } as never })
  assert.equal(s.act, 'sleep')
  assert.equal(s.mood, 'shut')
  assert.equal(intentOf({ x: 0, y: 0, doing: 'greet' }).act, 'glad')
  assert.ok(intentOf({ x: 0, y: 0, look: { face: 'up' } as never }).gaze!.h > 50)
  assert.equal(intentOf({ x: 0, y: 0, reduced: true }).still, true)
})
