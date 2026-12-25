import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { eventLog, type Fact } from '../src/physics/log'
import {
  clamp,
  clampMag,
  critStep,
  hash2,
  hashStr,
  mulberry32,
  quadDrag,
  relax,
  springStep,
  type Spring,
} from '../src/physics/num'
import { advance, simTime, stepper } from '../src/physics/step'
import type { Fields, GroundInfo } from '../src/physics/types'
import { AIR, BODY, CP_AIR, G, G_BODY, H, MAP, MAX_STEPS, RHO_AIR, STEP_UNITS, WATER } from '../src/physics/units'

const near = (a: number, b: number, eps = 1e-9, msg?: string) =>
  assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} expected ${b}, got ${a}`)

test('units hold the values of the scales table', () => {
  assert.equal(H, 1 / 60)
  assert.equal(MAX_STEPS, 3)
  assert.equal(MAP, 2)
  assert.equal(AIR, 7)
  assert.equal(WATER, 22)
  assert.equal(BODY, 60)
  assert.equal(G, 9.81)
  near(G_BODY, 588.6)
  assert.equal(RHO_AIR, 1.2)
  assert.equal(CP_AIR, 1005)
  assert.equal(STEP_UNITS, 36)
})

test('clamp and clampMag', () => {
  assert.equal(clamp(5, 0, 3), 3)
  assert.equal(clamp(-1, 0, 3), 0)
  assert.equal(clamp(2, 0, 3), 2)
  assert.deepEqual(clampMag(1, 2, 10), { x: 1, y: 2 })
  const v = clampMag(30, 40, 5)
  near(v.x, 3)
  near(v.y, 4)
  assert.deepEqual(clampMag(3, 4, 0), { x: 0, y: 0 })
})

test('relax matches its closed form and composes exactly', () => {
  near(relax(2, 10, 0.5, 0.1), 10 + (2 - 10) * Math.exp(-0.1 / 0.5))
  assert.equal(relax(2, 10, 0, 0.1), 10)
  assert.equal(relax(2, 10, -1, 0.1), 10)
  for (const tau of [0.05, 0.4, 3]) {
    near(relax(relax(-3, 7, tau, H), 7, tau, H), relax(-3, 7, tau, 2 * H))
  }
})

test('quadDrag matches its closed form and composes exactly', () => {
  // dv/dt = -k v |v| has the solution v0 / (1 + k |v0| t).
  near(quadDrag(8, 0.3, 0.5), 8 / (1 + 0.3 * 8 * 0.5))
  near(quadDrag(-8, 0.3, 0.5), -8 / (1 + 0.3 * 8 * 0.5))
  assert.equal(quadDrag(0, 0.3, 0.5), 0)
  for (const v of [12, -5, 0.2]) {
    near(quadDrag(quadDrag(v, 0.7, H), 0.7, H), quadDrag(v, 0.7, 2 * H))
  }
})

test('springStep matches the closed forms for under, critical and over damping', () => {
  const x0 = 3
  const v0 = -2
  const target = 1
  const w = 6
  const t = 0.37
  const y0 = x0 - target

  // Under damped, zeta 0.3.
  {
    const z = 0.3
    const wd = w * Math.sqrt(1 - z * z)
    const e = Math.exp(-z * w * t)
    const b = (v0 + z * w * y0) / wd
    const s: Spring = { x: x0, v: v0 }
    springStep(s, target, w, z, t)
    near(s.x, target + e * (y0 * Math.cos(wd * t) + b * Math.sin(wd * t)))
    near(
      s.v,
      e * (-z * w * (y0 * Math.cos(wd * t) + b * Math.sin(wd * t)) + wd * (-y0 * Math.sin(wd * t) + b * Math.cos(wd * t))),
    )
  }
  // Undamped: energy is kept and a full period comes back to the start.
  {
    const s: Spring = { x: x0, v: v0 }
    springStep(s, target, w, 0, (2 * Math.PI) / w)
    near(s.x, x0)
    near(s.v, v0)
  }
  // Critically damped.
  {
    const c = v0 + w * y0
    const e = Math.exp(-w * t)
    const s: Spring = { x: x0, v: v0 }
    springStep(s, target, w, 1, t)
    near(s.x, target + (y0 + c * t) * e)
    near(s.v, (c - w * (y0 + c * t)) * e)
    const k: Spring = { x: x0, v: v0 }
    critStep(k, target, w, t)
    assert.deepEqual(k, s)
  }
  // Over damped, zeta 2.5.
  {
    const z = 2.5
    const root = w * Math.sqrt(z * z - 1)
    const r1 = -z * w + root
    const r2 = -z * w - root
    const A = (v0 - r2 * y0) / (r1 - r2)
    const B = y0 - A
    const s: Spring = { x: x0, v: v0 }
    springStep(s, target, w, z, t)
    near(s.x, target + A * Math.exp(r1 * t) + B * Math.exp(r2 * t))
    near(s.v, A * r1 * Math.exp(r1 * t) + B * r2 * Math.exp(r2 * t))
  }
})

test('springStep satisfies its differential equation (checked by a fine numeric integration)', () => {
  for (const z of [0.2, 1, 1.8]) {
    const w = 5
    const target = 2
    const s: Spring = { x: -1, v: 4 }
    springStep(s, target, w, z, 0.3)
    // Classic fourth order Runge-Kutta with a very small step, as an independent check.
    let x = -1
    let v = 4
    const acc = (px: number, pv: number) => -2 * z * w * pv - w * w * (px - target)
    const n = 30000
    const dt = 0.3 / n
    for (let i = 0; i < n; i++) {
      const k1x = v, k1v = acc(x, v)
      const k2x = v + (dt / 2) * k1v, k2v = acc(x + (dt / 2) * k1x, v + (dt / 2) * k1v)
      const k3x = v + (dt / 2) * k2v, k3v = acc(x + (dt / 2) * k2x, v + (dt / 2) * k2v)
      const k4x = v + dt * k3v, k4v = acc(x + dt * k3x, v + dt * k3v)
      x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x)
      v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)
    }
    near(s.x, x, 1e-8, `zeta ${z} x`)
    near(s.v, v, 1e-8, `zeta ${z} v`)
  }
})

test('one spring step of 2H equals two steps of H for a constant target', () => {
  for (const z of [0, 0.15, 0.7, 1, 1 + 1e-7, 1.4, 4]) {
    for (const w of [1.5, 9, 40]) {
      const a: Spring = { x: 2.5, v: -7 }
      const b: Spring = { x: 2.5, v: -7 }
      springStep(a, -1, w, z, 2 * H)
      springStep(b, -1, w, z, H)
      springStep(b, -1, w, z, H)
      near(a.x, b.x, 1e-9, `zeta ${z} omega ${w} x`)
      near(a.v, b.v, 1e-9, `zeta ${z} omega ${w} v`)
    }
  }
})

test('a critically damped spring never overshoots from rest', () => {
  for (const w of [2, 8, 30]) {
    for (const [from, to] of [[0, 10], [5, -3]]) {
      const s: Spring = { x: from, v: 0 }
      const sign = Math.sign(to - from)
      let prev = from
      for (let i = 0; i < 1200; i++) {
        springStep(s, to, w, 1, H)
        assert.ok((to - s.x) * sign >= 0, `overshot at step ${i}: ${s.x}`)
        assert.ok((s.x - prev) * sign >= 0, `moved away at step ${i}`)
        prev = s.x
      }
      near(s.x, to, 1e-6)
      near(s.v, 0, 1e-6)
    }
  }
})

test('a spring with no stiffness coasts', () => {
  const s: Spring = { x: 1, v: 2 }
  springStep(s, 99, 0, 1, 0.5)
  assert.deepEqual(s, { x: 2, v: 2 })
})

test('advance: 60 frames of 1/60 give 60 ticks', () => {
  const s = stepper()
  assert.deepEqual(s, { acc: 0, tick: 0, last: 0 })
  for (let i = 0; i < 60; i++) assert.equal(advance(s, 1 / 60), 1)
  assert.equal(s.tick, 60)
  assert.equal(s.acc, 0)
  near(simTime(s), 1)
})

test('advance: 16.9 ms frames snap to one step and leave acc alone', () => {
  const s = stepper()
  s.acc = 0.005
  for (let i = 0; i < 600; i++) {
    assert.equal(advance(s, 0.0169), 1)
    assert.equal(s.last, 1)
  }
  assert.equal(s.tick, 600)
  assert.equal(s.acc, 0.005)
  // A 59.94 Hz screen never drops or doubles a step either.
  const t = stepper()
  for (let i = 0; i < 6000; i++) assert.equal(advance(t, 1 / 59.94), 1)
  assert.equal(t.tick, 6000)
})

// The snap band is kept narrow on purpose. A band of 4 ms would also swallow 50, 72 and 75 Hz frames and the
// world would then run at the screen's rate, not at real time.
test('advance: 50, 72, 75, 90 and 144 Hz screens all run 60 steps a second', () => {
  for (const hz of [50, 72, 75, 90, 144]) {
    const s = stepper()
    const seconds = 10
    for (let i = 0; i < hz * seconds; i++) {
      const n = advance(s, 1 / hz)
      assert.ok(n >= 0 && n <= 2, `${hz} Hz ran ${n} steps in one frame`)
    }
    assert.ok(Math.abs(s.tick - 60 * seconds) <= 1, `${hz} Hz gave ${s.tick} ticks in ${seconds} s`)
  }
})

test('advance: a 0.25 s frame gives 3 steps and drops the backlog', () => {
  const s = stepper()
  assert.equal(advance(s, 0.25), MAX_STEPS)
  assert.equal(s.last, 3)
  assert.equal(s.tick, 3)
  assert.equal(s.acc, 0)
})

test('advance: 1/120 frames give 30 ticks in 60 frames', () => {
  const s = stepper()
  const counts: number[] = []
  for (let i = 0; i < 60; i++) counts.push(advance(s, 1 / 120))
  assert.equal(s.tick, 30)
  assert.ok(counts.every((n) => n === 0 || n === 1))
  assert.equal(s.last, counts[59])
})

test('advance: 1/30 frames give 2 steps each', () => {
  const s = stepper()
  for (let i = 0; i < 30; i++) assert.equal(advance(s, 1 / 30), 2)
  assert.equal(s.tick, 60)
  near(simTime(s), 1)
})

test('advance: no time or a broken reading runs nothing', () => {
  const s = stepper()
  assert.equal(advance(s, 0), 0)
  assert.equal(advance(s, -1), 0)
  assert.equal(advance(s, Number.NaN), 0)
  assert.deepEqual(s, { acc: 0, tick: 0, last: 0 })
})

test('mulberry32 repeats for a seed and stays in [0, 1)', () => {
  const a = mulberry32(1234)
  const b = mulberry32(1234)
  const c = mulberry32(1235)
  let same = 0
  let sum = 0
  for (let i = 0; i < 5000; i++) {
    const r = a()
    assert.equal(r, b())
    assert.ok(r >= 0 && r < 1)
    if (r === c()) same++
    sum += r
  }
  assert.ok(same < 5, 'a different seed gives a different stream')
  near(sum / 5000, 0.5, 0.03)
})

test('hash2 repeats, stays in [0, 1) and is even over a grid', () => {
  let sum = 0
  const seen = new Set<number>()
  for (let ix = 0; ix < 100; ix++) {
    for (let iy = 0; iy < 100; iy++) {
      const r = hash2(ix - 50, iy - 50, 7)
      assert.equal(r, hash2(ix - 50, iy - 50, 7))
      assert.ok(r >= 0 && r < 1)
      sum += r
      seen.add(r)
    }
  }
  near(sum / 10000, 0.5, 0.03)
  assert.ok(seen.size > 9990, 'cells do not collide')
  assert.notEqual(hash2(3, 4), hash2(4, 3))
  assert.notEqual(hash2(3, 4, 1), hash2(3, 4, 2))
  assert.equal(hash2(3, 4), hash2(3, 4, 0))
  // Neighbours along a row are not correlated.
  let cov = 0
  for (let i = 0; i < 10000; i++) cov += (hash2(i, 0) - 0.5) * (hash2(i + 1, 0) - 0.5)
  assert.ok(Math.abs(cov / 10000) < 0.01)
})

test('hashStr repeats, stays in [0, 1) and tells strings apart', () => {
  const words = ['seed', 'leaf', 'stick', 'pebble', 'cone', 'head', 'air', '', 'a', 'b']
  const seen = new Set<number>()
  for (const w of words) {
    const r = hashStr(w)
    assert.equal(r, hashStr(w, 0))
    assert.ok(r >= 0 && r < 1)
    seen.add(r)
  }
  assert.equal(seen.size, words.length)
  assert.notEqual(hashStr('seed', 1), hashStr('seed', 2))
  let sum = 0
  for (let i = 0; i < 2000; i++) sum += hashStr(`kin-${i}`)
  near(sum / 2000, 0.5, 0.04)
})

const fact = (t: number, kind: Fact['kind'] = 'landed', id = 0): Fact => ({ kind, t, id, what: 'seed', by: 'wind', x: t, y: 0 })

test('eventLog keeps order, drops the oldest at its cap and finds the newest match', () => {
  const log = eventLog(4)
  assert.deepEqual(log.all(), [])
  assert.equal(log.last('landed'), undefined)
  for (let i = 0; i < 3; i++) log.push(fact(i))
  assert.deepEqual(log.all().map((f) => f.t), [0, 1, 2])
  for (let i = 3; i < 10; i++) log.push(fact(i, i % 2 ? 'released' : 'landed', i))
  assert.deepEqual(log.all().map((f) => f.t), [6, 7, 8, 9])
  assert.deepEqual(log.since(8).map((f) => f.t), [8, 9])
  assert.deepEqual(log.since(100), [])
  assert.equal(log.last('landed')?.t, 8)
  assert.equal(log.last('released')?.t, 9)
  assert.equal(log.last('released', (f) => f.id < 9)?.t, 7)
  assert.equal(log.last('released', (f) => f.id < 7), undefined)
  assert.equal(log.last('sank'), undefined)
  log.clear()
  assert.deepEqual(log.all(), [])
  log.push(fact(42))
  assert.deepEqual(log.all().map((f) => f.t), [42])
})

test('eventLog holds 256 facts by default', () => {
  const log = eventLog()
  for (let i = 0; i < 300; i++) log.push(fact(i))
  const all = log.all()
  assert.equal(all.length, 256)
  assert.equal(all[0].t, 44)
  assert.equal(all[255].t, 299)
})

test('the field contract can be met by a plain object', () => {
  const ground: GroundInfo = { kind: 'grass', slope: { x: 0, y: 0 }, grip: 1, wet: 0 }
  const still: Fields = {
    t: 0,
    wind: () => ({ x: 0, y: 0 }),
    rise: () => 0,
    current: () => null,
    depth: () => 0,
    ground: () => ground,
  }
  assert.equal(still.ground(0, 0).kind, 'grass')
  assert.equal(still.current(0, 0), null)
})

const CORE = ['units.ts', 'num.ts', 'step.ts', 'log.ts', 'types.ts']

const filesUnder = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? filesUnder(p) : p.endsWith('.ts') ? [p] : []
  })

test('nothing under src/physics reads a wall clock or unseeded chance, and the core files import nothing from outside the folder', () => {
  const root = join(import.meta.dirname, '..', 'src', 'physics')
  const files = filesUnder(root)
  assert.ok(files.length >= 5)
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    for (const banned of ['Math.random', 'Date.now', 'performance.now']) {
      assert.ok(!text.includes(banned), `${file} contains ${banned}`)
    }
    // The five core files are the base every other physics file stands on, so they import nothing from outside.
    if (!CORE.some((name) => file.endsWith(join('physics', name)))) continue
    for (const m of text.matchAll(/from\s+'([^']+)'/g)) {
      assert.ok(/^\.\/[\w-]+$/.test(m[1]), `${file} imports ${m[1]} from outside src/physics`)
    }
  }
})
