/**
 * What every family of kin must keep, whoever draws it. One family alone:  KIN=volt npx tsx --test tests/kin-common.test.ts
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { FAMILIES, STAGES, calmSense, kinPixels, kinSize, newKin, onKin, stepKin, stillPixels, type Act, type Intent, type Kin, type KinId, type KinSense, type Mood, type Pixels, type Stage } from '../src/kin/index'

const ids = (Object.keys(FAMILIES) as KinId[]).filter((id) => !process.env.KIN || process.env.KIN.split(',').includes(id))
const ACTS: Act[] = ['stand', 'sit', 'lie', 'sleep', 'glad', 'ask', 'shake', 'eat', 'sniff', 'listen', 'stretch', 'hold', 'crouch']
const MOODS: Mood[] = ['open', 'glad', 'shut', 'sleepy', 'wonder', 'shy']
/** Seen from the side: the least and the most it may stand high, px, and the widest it may be from any side. */
const LIMITS: Record<Stage, [number, number, number]> = { small: [21, 29, 36], young: [29, 43, 50], grown: [45, 57, 58] }

/** What one seed hides another shows. The first is looked at from all sides, the others from fewer. */
const SEEDS = [3, 1, 2, 5, 8, 13, 40]

interface Live {
  k: Kin
  x: number
  y: number
}
const live = (id: KinId, stage: Stage, facing: number, seed = 3): Live => ({ k: newKin(id, stage, seed, undefined, { facing }), x: 0, y: 0 })
function go(l: Live, want: Partial<Intent>, sense: KinSense, dt = 1 / 60) {
  l.x += (want.vx ?? 0) * dt
  l.y += (want.vy ?? 0) * dt
  stepKin(l.k, dt, { x: l.x, y: l.y, vx: 0, vy: 0, ...want }, sense)
}
function box(p: Pixels) {
  let x0 = p.w
  let y0 = p.h
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.px[y * p.w + x]) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x + 1)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y + 1)
      }
  return { x0, y0, x1, y1 }
}
const same = (a: Uint32Array, b: Uint32Array) => a.length === b.length && a.every((v, i) => v === b[i])
const gale = calmSense({ wind: () => ({ x: 11, y: 4 }) })

for (const id of ids) {
  test(`${id}: stands at its size at all 24 headings`, () => {
    for (const stage of STAGES) {
      const [low, high, wide] = LIMITS[stage]
      const said = kinSize(id, stage)
      for (const seed of SEEDS) {
        let side = 0
        let tallest = 0
        let widest = 0
        for (let h = 0; h < 24; h += seed === SEEDS[0] ? 1 : 3) {
          const facing = (h * Math.PI) / 12
          const l = live(id, stage, facing, seed)
          for (let i = 0; i < 50; i++) go(l, { facing }, calmSense())
          const b = box(kinPixels(l.k, true))
          tallest = Math.max(tallest, b.y1 - b.y0)
          widest = Math.max(widest, b.x1 - b.x0)
          if (h === 0) side = b.y1 - b.y0
        }
        assert.ok(side >= low && side <= high, `${stage}, seed ${seed}: ${side} px high from the side, must be ${low} to ${high}`)
        // From behind its rump lies lower on the screen than its head, so it takes a little more.
        assert.ok(tallest <= high * 1.14, `${stage}, seed ${seed}: ${tallest} px high from some side`)
        assert.ok(widest <= wide, `${stage}, seed ${seed}: ${widest} px wide, at most ${wide}`)
        assert.ok(Math.abs(said.h - side) <= 4 && Math.abs(said.w - widest) <= 7, `${stage}: kinSize says ${said.w} x ${said.h}, it is ${widest} x ${side}`)
      }
    }
  })

  test(`${id}: nothing is cut off, whatever it does`, () => {
    for (const stage of STAGES)
      for (let h = 0; h < 8; h++) {
        const facing = (h * Math.PI) / 4
        for (let n = 0; n < ACTS.length + 3; n++) {
          const l = live(id, stage, facing, h + 1)
          const v = [40, 90, 165][n - ACTS.length] ?? 0
          const want: Partial<Intent> = n < ACTS.length ? { act: ACTS[n], facing, mood: MOODS[n % MOODS.length] } : { vx: Math.cos(facing) * v, vy: Math.sin(facing) * v }
          for (let i = 0; i < 100; i++) {
            go(l, want, h % 2 ? gale : calmSense())
            if (i % 11) continue
            const p = kinPixels(l.k)
            const b = box(p)
            assert.ok(b.x1 > b.x0, `${stage} ${ACTS[n] ?? v}: there is nothing to see`)
            // The painter itself keeps out of the outer two rows, so what reaches the third was cut.
            assert.ok(b.x0 > 2 && b.y0 > 2 && b.x1 < p.w - 2 && b.y1 < p.h - 2, `${stage} ${ACTS[n] ?? v} at heading ${h}: runs into the edge of its paper`)
          }
        }
      }
  })

  test(`${id}: a foot that stands does not slip`, () => {
    for (const stage of STAGES)
      for (const v of [30, 60, 104, 165])
        for (let h = 0; h < 6; h++) {
          const a = (h * Math.PI) / 3 + 0.2
          const l = live(id, stage, a)
          let stood = 0
          let was: { x: number; y: number; swing: boolean }[] = []
          for (let i = 0; i < 150; i++) {
            go(l, { vx: Math.cos(a) * v, vy: Math.sin(a) * v }, calmSense())
            const feet = l.k.design.plan.feet(l.k)
            feet.forEach((f, j) => {
              if (f.swing) return
              stood++
              assert.ok(Number.isInteger(f.x) && Number.isInteger(f.y), 'a standing foot is on a whole pixel')
              if (was[j] && !was[j].swing) assert.ok(was[j].x === f.x && was[j].y === f.y, `${stage} at ${v} px/s: foot ${j} slips by ${f.x - was[j].x}, ${f.y - was[j].y}`)
              assert.ok(Math.hypot(f.x - l.x, f.y - l.y) < 60, `foot ${j} was left behind`)
            })
            was = feet.map((f) => ({ x: f.x, y: f.y, swing: f.swing }))
          }
          if (was.length) assert.ok(stood > 40, `${stage} at ${v} px/s: its feet hardly touch the ground`)
        }
  })

  test(`${id}: does not flicker as it stands, and keeps quite still when less motion is wished for`, () => {
    for (const stage of STAGES)
      for (const [facing, seed] of [[0.7, 3], [Math.PI / 2, 3], [Math.PI, 3], [-Math.PI / 2, 3], [0.7, 8], [Math.PI / 2, 13], [-Math.PI / 2, 40]]) {
        const l = live(id, stage, facing, seed)
        const past: Uint32Array[] = []
        let back = 0
        for (let i = 0; i < 360; i++) {
          // The first seed is judged with its blinks. The others blink oftener in these six seconds, and a blink is no flicker.
          if (seed !== SEEDS[0]) l.k.blinkIn = 99
          go(l, { facing }, calmSense())
          const now = kinPixels(l.k).px.slice()
          if (i > 90) {
            const last = past[past.length - 1]
            for (let j = 0; j < now.length; j++) if (now[j] !== last[j] && past.slice(0, -1).some((q) => q[j] === now[j])) back++
          }
          past.push(now)
          if (past.length > 5) past.shift()
        }
        assert.ok(back / 270 < 2.5, `${stage}, seed ${seed}, at ${facing.toFixed(1)}: ${(back / 270).toFixed(1)} pixels a frame change and change back`)
        if (seed === 3) for (const act of ['stand', 'sit', 'sleep'] as Act[]) {
          const s = live(id, stage, facing)
          for (let i = 0; i < 150; i++) go(s, { facing, act, still: true }, calmSense())
          // It may blink.
          const until = s.k
          until.blinkIn = 99
          until.blink = 0
          go(s, { facing, act, still: true }, calmSense())
          const first = kinPixels(s.k).px.slice()
          for (let i = 0; i < 120; i++) go(s, { facing, act, still: true }, calmSense())
          assert.ok(same(first, kinPixels(s.k).px), `${stage} ${act}: it moves although less motion is wished for`)
        }
      }
  })

  test(`${id}: the same wishes give the same film, in whatever steps the time comes`, () => {
    const film = (dt: number, force: boolean) => {
      const out: number[] = []
      const l = live(id, 'young', 0.6, 9)
      for (let t = 0; t < 4; t += 1 / 30) {
        const act: Act = t < 1.5 ? 'stand' : t < 3 ? 'glad' : 'sit'
        const vx = t < 0.9 ? 95 : 0
        l.x += vx / 30
        const want: Intent = { x: l.x, y: 0, vx, vy: 0, act }
        for (let i = 0; i < Math.round(1 / 30 / dt); i++) stepKin(l.k, dt, want, gale)
        const { px } = kinPixels(l.k, force)
        let h = 7
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619)
        out.push(h)
      }
      return out
    }
    const one = film(1 / 60, false)
    assert.deepEqual(film(1 / 60, false), one, 'the same twice')
    assert.deepEqual(film(1 / 30, false), one, 'in longer steps')
    assert.deepEqual(film(1 / 60, true), one, 'painted anew each time: something that is drawn is not told to paper.key')
  })

  test(`${id}: costs little`, () => {
    const l = live(id, 'grown', 0)
    const ms: number[] = []
    for (let i = 0; i < 700; i++) {
      const a = i / 90
      const t0 = performance.now()
      go(l, { vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 }, calmSense())
      kinPixels(l.k)
      if (i > 150) ms.push(performance.now() - t0)
    }
    ms.sort((a, b) => a - b)
    const mid = ms[ms.length >> 1]
    console.log(`# ${id}: ${mid.toFixed(2)} ms a frame (median, grown, trotting)`)
    // The aim is 0.5 ms. There is room here for a machine that is shared.
    assert.ok(mid < 1.6, `${mid.toFixed(2)} ms a frame`)
  })

  test(`${id}: can be touched, and stands for its portrait`, () => {
    for (const stage of STAGES) {
      const l = live(id, stage, 0.7)
      for (let i = 0; i < 30; i++) go(l, { facing: 0.7 }, calmSense())
      const p = kinPixels(l.k)
      const { h, tap } = kinSize(id, stage)
      assert.ok(onKin(p, 0, -h * 0.4, 2), 'its middle')
      assert.ok(!onKin(p, -60, -h * 0.4, 3), 'beside it')
      assert.ok(tap.w >= 28 && tap.h >= 28 && tap.y + tap.h >= 0 && tap.x < 0, 'a finger finds it')
      const one = stillPixels(id, stage)
      const two = stillPixels(id, stage, { scale: 3 })
      assert.equal(two.w, one.w * 3)
      for (let y = 0; y < two.h; y += 5) for (let x = 0; x < two.w; x += 5) assert.equal(two.px[y * two.w + x], one.px[((y / 3) | 0) * one.w + ((x / 3) | 0)])
    }
  })

  test(`${id}: says plainly what it is`, () => {
    const f = FAMILIES[id]
    for (const s of [f.subject, f.small, f.young, f.grown, f.reading, ...f.late]) {
      assert.ok(s.length > 1)
      assert.doesNotMatch(s, /[\u2013\u2014]|undefined|\bpoints?\b(?= for)|\bscore/i)
    }
    assert.match(f.reading, /\.$/)
    assert.equal(f.reading.split('. ').length, 1, 'one sentence')
    assert.ok(f.late.length >= 3 && f.late.length <= 9)
    for (const stage of STAGES) assert.ok(f.design(stage, 1).pal.words.length <= 256, 'at most 255 colours')
  })
}

test('kin: no clock, no unseeded chance, no page in the bodies', () => {
  const dir = new URL('../src/kin/', import.meta.url)
  const files = ['', 'families/', 'plans/'].flatMap((d) => readdirSync(new URL(d, dir)).filter((f) => f.endsWith('.ts')).map((f) => d + f))
  for (const f of files) {
    const text = readFileSync(new URL(f, dir), 'utf8')
    assert.doesNotMatch(text, /Math\.random\(|Date\.now\(|new Date\(|performance\.now\(/, f)
    assert.doesNotMatch(text, /[\u2013\u2014]/, `${f}: a long dash`)
    if (f !== 'index.ts') assert.doesNotMatch(text, /\bdocument\b\.|\bwindow\b\./, f)
  }
})
