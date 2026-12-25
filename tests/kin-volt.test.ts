import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FAMILIES, STAGES, calmSense, intentOf, kinPixels, newKin, senseOf, stepKin, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { CRACKLE, sandOf, woolUp } from '../src/kin/families/volt'
import { ASIDE } from '../src/kin/intent'
import { valleyWorld } from '../src/kin/sense-valley'
import { newRock } from '../src/kin/touch'
import { heatOf, type HeatBody } from '../src/physics/bodyheat'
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

// ---- a storm and a dry day ----
/** Its shape in black, from its feet, and the box round it. */
const shape = (k: Kin) => {
  const { px, w, ox, oy } = kinPixels(k, true)
  const on = new Set<string>()
  let top = 99
  let x0 = 99
  let x1 = -99
  px.forEach((c, i) => {
    // The spark is light and no wool.
    if (c >>> 24 < 200) return
    const x = (i % w) - ox
    const y = ((i / w) | 0) - oy
    on.add(`${x},${y}`)
    top = Math.min(top, y)
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
  })
  return { on, high: -top, wide: x1 - x0 + 1 }
}
const alike = (a: Set<string>, b: Set<string>) => {
  let both = 0
  for (const q of a) if (b.has(q)) both++
  return both / (a.size + b.size - both)
}

test('volt: a storm and a dry day are two shapes in black, from every side: flat with a tucked tail, or tall with a ball on it', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++) {
      const facing = (h * Math.PI) / 4
      const storm = calf(stage, air(75, 1), facing, { still: true }, 2)
      const dry = calf(stage, air(42), facing, { still: true }, 2)
      const [a, b] = [shape(storm), shape(dry)]
      assert.ok(alike(a.on, b.on) < 0.72, `${stage} at ${h}: ${(alike(a.on, b.on) * 100).toFixed(0)} percent of the two shapes are the same`)
      assert.ok(a.high < b.high * 0.93, `${stage} at ${h}: ${a.high} px high before a storm, ${b.high} on a dry day`)
      assert.ok(a.wide <= b.wide, `${stage} at ${h}: ${a.wide} px wide before a storm, ${b.wide} on a dry day`)
      // And it is no proud face.
      assert.equal(storm.face.mouth, 'flat')
      assert.notEqual(dry.face.mouth, 'flat')
    }
})

test('volt: the nearer the storm the lower it is, and it never leaps for joy then', () => {
  for (const stage of STAGES) {
    const heads = [0, 0.2, 0.4, 0.6, 0.8, 1].map((s) => calf(stage, air(65, s), 0.6, {}, 3).frames.head.o[1])
    for (let i = 1; i < heads.length; i++) assert.ok(heads[i] >= heads[i - 1] - 0.6, `${stage}: ${heads.map((y) => y.toFixed(1))}`)
    assert.ok(heads[5] > heads[0] + 3)
    const k = newKin('volt', stage, 2, undefined, { facing: 0.6 }, air(65, 1))
    stand(k, air(65, 1), 1, 0.6)
    let up = 0
    for (let i = 0; i < 120; i++) {
      stand(k, air(65, 1), 1 / 60, 0.6, { act: 'glad', mood: 'glad' })
      up = Math.max(up, k.h)
      assert.equal(k.face.glad, 0)
    }
    assert.ok(up < 1.5, `${stage}: it leaps ${up.toFixed(1)} px high`)
  }
})

// ---- a warm friend ----
interface Warm { side: { charge: number; parts: number }; hide: HeatBody; made: number }
/** One that stands with a baskling of so many degrees at that side of it. */
const beside = (stage: Stage, sense: KinSense, warm: number, way: number, secs: number, more: Partial<Intent> = {}, facing = -Math.PI / 2) => {
  const k = newKin('volt', stage, 2, undefined, { facing }, sense)
  const e = newKin('ember', stage, 4, { warm: new Array(14).fill(warm) }, { facing }, sense)
  for (let i = 0; i < Math.round(secs * 60); i++) {
    stepKin(e, 1 / 60, { x: 0, y: 0, vx: 0, vy: 0, facing, act: 'lie' }, sense)
    stand(k, sense, 1 / 60, facing, { touch: [{ on: e, way: facing + way }], ...more })
  }
  k.blink = 0
  return { k, e, o: k.o as Warm }
}

test('volt: where a warm friend lies its wool rises, on that side only, slowly, and it likes that', () => {
  const R = Math.PI / 2
  const damp = calmSense({ airC: 15, humidity: 70, charge: chargeOf(70, 0) })
  for (const stage of STAGES) {
    const grown = (way: number, secs: number, warm = 31, sense = damp) => {
      const { k, o } = beside(stage, sense, warm, way, secs, { still: true })
      const alone = newKin('volt', stage, 2, undefined, { facing: -R }, sense)
      stand(alone, sense, secs, -R, { still: true })
      alone.blink = 0
      const [a, b] = [shape(k).on, shape(alone).on]
      const mid = k.frames.mid.o[0]
      // Seen from behind its right is at our right.
      let right = 0
      let left = 0
      for (const q of a) if (!b.has(q)) +q.split(',')[0] + 0.5 > mid ? right++ : left++
      return { right, left, k, charge: o.side.charge }
    }
    const a = grown(R, 14)
    const b = grown(-R, 14)
    assert.ok(a.right >= 8 && a.left <= a.right / 4, `${stage}: ${a.right} px of wool more at its right, ${a.left} at its left`)
    assert.ok(b.left >= 8 && b.right <= b.left / 4, `${stage}, the other side: ${b.right} right, ${b.left} left`)
    assert.ok(grown(R, 1.5).charge < a.charge * 0.5, 'slowly')
    assert.equal(a.k.face.glad, 1, 'contented')
    assert.notEqual(a.k.face.mouth, 'flat')
    // A cold friend does not do it, and near a storm there is only the one sign.
    assert.equal(grown(R, 6, 8).charge, 0)
    assert.equal(grown(R, 6, 31, calmSense({ airC: 15, humidity: 70, storm: 0.6, charge: chargeOf(70, 0.6) })).charge, 0)
  }
  // The warmer the friend, the more; a portrait has it at once.
  const by = [10, 18, 24, 30, 36].map((c) => beside('young', damp, c, R, 6).o.side.charge)
  for (let i = 1; i < by.length; i++) assert.ok(by[i] >= by[i - 1], `${by}`)
  assert.ok(by[4] > by[0] + 0.05)
  assert.ok(beside('young', damp, 31, R, 1, { settle: true, still: true }).o.side.charge > 0.2)
  // A warm rock is a warm friend too.
  const s = calmSense({ airC: 15, humidity: 70, charge: chargeOf(70, 0), ground: { rockC: 34 } } as Parameters<typeof calmSense>[0])
  s.ground.rockWas = 34
  const k = newKin('volt', 'young', 2, undefined, { facing: 0 }, s)
  stand(k, s, 10, 0, { touch: [{ on: newRock(s), way: R }] })
  assert.ok((k.o as Warm).side.charge > 0.2)
})

test('volt: its belly is warm, it parts its wool for a cold friend, and every joule is accounted for', () => {
  const cold = calmSense({ airC: 9, humidity: 80, charge: chargeOf(80, 0), cover: 1, sun: { lit: 0, beam: 0 } })
  for (const stage of ['young', 'grown'] as const) {
    const { k, e, o } = beside(stage, cold, 10, Math.PI / 2, 60, { act: 'lie' })
    const heat = (e.o as { heat: HeatBody }).heat
    const mean = heatOf(heat) / heat.plan.parts.reduce((n, p) => n + p.holds, 0)
    // A minute with it does to a cold baskling what the owner of this valley was promised: from 10 to about 17 degrees.
    assert.ok(mean > 14 && mean < 21, `${stage}: ${mean.toFixed(1)} C after a minute`)
    assert.ok(o.side.parts > 0.9)
    assert.ok(o.hide.t[0] > 28 && o.hide.t[0] <= 34, `${o.hide.t[0]}`)
    // What it made of its own is what its belly holds more, and what it gave away.
    const holds = o.hide.plan.parts[0].holds
    const gave = -o.hide.flows.lean
    assert.ok(gave > 1000)
    assert.ok(Math.abs(o.made - gave - (o.hide.t[0] - 34) * holds) < 1e-3 * gave, `made ${o.made.toFixed(0)}, gave ${gave.toFixed(0)}`)
    assert.ok(Math.abs(heat.flows.lean - gave) < 1e-3 * gave, 'and the friend has it')
    assert.ok(k.face.mouth !== 'flat')
  }
  // Closed wool lets little through.
  const stands = beside('young', cold, 10, Math.PI / 2, 20).o
  const lies = beside('young', cold, 10, Math.PI / 2, 20, { act: 'lie' }).o
  assert.ok(-stands.hide.flows.lean * 3 < -lies.hide.flows.lean)
})

// ---- its shape ----
test('volt: coming to us, running, leaping or glad, the tuft of its tail keeps away from its horns', () => {
  const near = { small: 2, young: 3, grown: 3 }
  for (const stage of STAGES)
    for (const [name, v, more] of [['walk', 50, {}], ['trot', 95, {}], ['run', 165, {}], ['leap', 90, {}], ['glad', 0, { act: 'glad', mood: 'glad' }], ['hold', 0, { act: 'hold' }]] as [string, number, Partial<Intent>][])
      for (const turn of [-0.7, -0.3, 0, 0.3, 0.7]) {
        const a = Math.PI / 2 + turn
        const k = newKin('volt', stage, 3, undefined, { facing: a }, calmSense())
        let x = 0
        let y = 0
        for (let i = 0; i < 170; i++) {
          x += (Math.cos(a) * v) / 60
          y += (Math.sin(a) * v) / 60
          const z = name === 'leap' ? Math.max(0, 26 * Math.sin((i / 200) * Math.PI * 4)) : 0
          stepKin(k, 1 / 60, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, facing: v ? 'free' : a, z, ...more }, calmSense())
          if (i < 30 || i % 4) continue
          const { px, w, ox, oy } = kinPixels(k, true)
          const { line } = k.o as { line: Float64Array }
          const n = line.length
          let least = 99
          for (let j = 0; j < px.length; j++) if (RED.has(px[j]) || (STEEL.has(px[j]) && px[j] !== word('#ffffff'))) least = Math.min(least, Math.hypot((j % w) - ox - line[n - 3], ((j / w) | 0) - oy - line[n - 2]))
          assert.ok(least >= near[stage], `${stage}, ${name}, turned by ${turn}: ${least.toFixed(1)} px`)
        }
      }
})

test('volt: asleep it is a round ball with its tail about it, both shut eyes are seen, and no wool stands up between its horns', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++) {
      const facing = (h * Math.PI) / 4
      const k = calf(stage, air(48), facing, { act: 'sleep', mood: 'shut' }, 5)
      const { px, w, ox, oy } = kinPixels(k, true)
      const { seen } = k.o as unknown as { seen: { x: number; y: number; w: number; h: number }[] }
      assert.equal(seen.length, 2, `${stage} at ${h}: two eyes`)
      for (const e of seen) {
        // The line of the lashes: a dark row nearly as wide as the eye.
        let best = 0
        for (let y = e.y - 1; y <= e.y + e.h + 1; y++) {
          let n = 0
          for (let x = e.x - 1; x <= e.x + e.w; x++) {
            const c = px[(y + oy) * w + x + ox]
            if ((c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255) < 190) n++
          }
          best = Math.max(best, n)
        }
        assert.ok(best >= 2, `${stage} at ${h}: ${best} px of a shut lid`)
      }
      // The end of its tail lies on the ground at the side of its body, not out behind it.
      const { line } = k.o as { line: Float64Array }
      const n = line.length
      const { mid } = k.frames
      const out = Math.hypot(line[n - 3] - mid.o[0], (line[n - 2] - mid.o[1]) * 1.4)
      const size = { small: 0.62, young: 1, grown: 1.35 }[stage]
      assert.ok(out < 21 * size, `${stage} at ${h}: the end of its tail is ${out.toFixed(0)} px from its middle`)
      // Between the tips of its horns there is only air.
      const T = own(k).tips
      const y = Math.round(Math.max(T[1], T[6]) + 1)
      for (let x = Math.round(Math.min(T[0], T[5])) + 4; x <= Math.max(T[0], T[5]) - 4; x++) assert.equal(px[(y + oy) * w + x + ox] >>> 24, 0, `${stage} at ${h}: something stands up between its horns`)
    }
})

// ---- which way each thing goes ----
test('volt: drier is never less wool, nearer is never less sand, and the beards lean by where the stone lies', () => {
  for (const stage of STAGES) {
    const size = [85, 75, 65, 58, 52, 47, 43, 40].map((rh) => {
      const k = calf(stage, air(rh), 0.6, { still: true }, 1.2)
      return shape(k).on.size
    })
    for (let i = 1; i < size.length; i++) assert.ok(size[i] >= size[i - 1] - 6, `${stage}: ${size}`)
    assert.ok(size[7] > size[0] * 1.07, `${stage}: ${size}`)
    const grains = (dx: number, dy = 0) => {
      const k = calf(stage, calmSense({ compass: compassAt(LODESTONE.x + dx * 60, LODESTONE.y + dy * 60) }), Math.PI / 2, { still: true })
      const { px, w, ox, oy } = kinPixels(k, true)
      const T = own(k).tips
      return [0, 5].map((at) => {
        let n = 0
        let x = 0
        for (let j = -9; j <= 1; j++) for (let i = -7; i <= 7; i++) if (SAND.has(px[(Math.round(T[at + 1]) + oy + j) * w + Math.round(T[at]) + ox + i])) (n++, (x += i + 0.5))
        return { n, lean: x / Math.max(1, n) }
      })
    }
    // Far from the stone the same few grains lie on both ends.
    const far = grains(-90)
    assert.ok(far[0].n >= 1 && far[0].n === far[1].n, `${stage}: ${far[0].n} and ${far[1].n} grains`)
    const n = [30, 6, 4, 3, 2, 1.5, 1].map((m) => { const [a, b] = grains(-m); return a.n + b.n })
    for (let i = 1; i < n.length; i++) assert.ok(n[i] >= n[i - 1] - 1, `${stage}: ${n}`)
    // The stone in the east, and then in the west: each beard leans over to the other side.
    if (stage === 'small') continue
    const east = grains(-1)
    const west = grains(1)
    for (const e of [0, 1]) assert.ok(east[e].lean * west[e].lean < 0 && Math.abs(east[e].lean - west[e].lean) > 1, `${stage}, horn ${e}: ${east[e].lean.toFixed(1)} and ${west[e].lean.toFixed(1)}`)
    assert.ok(east[0].lean * east[1].lean < 0, 'one to it and one away')
  }
})

test('volt: what is told of it is true of it', () => {
  const said = [...FAMILIES.volt.late, FAMILIES.volt.reading].join(' ')
  // Force between two magnets falls faster than that; it is the field that is eight times as strong at half the way.
  assert.match(said, /magnetism is eight times as strong/)
  assert.doesNotMatch(said, /pull is eight times/)
  assert.doesNotMatch(said, /[\u2013\u2014]/)
})
