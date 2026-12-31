// The bow in the spray of a waterfall (src/close/spray.ts), with the Sun as the painted valley has it: it stands behind
// the fall, so there is no bow from the meadow, and one from the water beside the fall.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { open } from '../painted/src/sim/ground'
import { sunAt } from '../painted/src/sun'
import { BOW, fromShadow, type Vec3 } from '../src/close/bow'
import { bowInSpray, RED, sunOf, VIOLET, type Spray } from '../src/close/spray'

/** The painted picture is seen from above and from the south: what is one deep on the ground is this much on it. */
const SQUASH = 0.6
const spray: Spray = { x: 320, y: 412 / SQUASH, r: 65, high: 70 }
const EYE = 34
/** The direction to the Sun at an hour of the painted day: 0 morning, 1 noon, 2 evening. */
const sun = (hour: number) => {
  const k = sunAt(hour)
  return sunOf({ x: k.kx, y: k.ky / SQUASH })
}
/** The bow for a child at a place of the picture. */
const from = (x: number, y: number, hour: number, show = 1, ring?: number) => bowInSpray(spray, [x, EYE, y / SQUASH], sun(hour), show, ring)
const dir = (a: Vec3, b: Vec3): Vec3 => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d)
  return [d[0] / l, d[1] / l, d[2] / l]
}
const HOURS = [0, 0.3, 0.62, 0.9, 1, 1.2, 1.6, 2]

test('the Sun is where the shadows come from', () => {
  // A stick with a shadow just as long as itself, to the east: the Sun is half way up in the west.
  const s = sunOf({ x: 1, y: 0 })
  assert.ok(Math.abs(s[0] + Math.SQRT1_2) < 1e-9 && Math.abs(s[1] - Math.SQRT1_2) < 1e-9 && Math.abs(s[2]) < 1e-9)
  assert.deepEqual(sunOf({ x: 0, y: 0 }).map(Math.abs), [0, 1, 0])
})

test('from the meadow there is never a bow, and from beside the water there is', () => {
  // Every place on the grass where the child can stand.
  let places = 0
  for (let y = 480; y <= 900; y += 10)
    for (let x = 20; x <= 700; x += 10) {
      if (open(x, y / SQUASH) <= 0) continue
      places++
      for (const hour of HOURS) assert.ok(from(x, y, hour).strength < 0.01, `a bow from ${x}, ${y} at ${hour}`)
    }
  assert.ok(places > 1000)
  // In the morning on the left of the fall, in the afternoon on its right. On the other side there is none.
  assert.ok(from(240, 432, 0.62).strength > 0.8)
  assert.ok(from(400, 432, 0.62).strength < 0.01)
  assert.ok(from(400, 432, 1.6).strength > 0.8)
  assert.ok(from(240, 432, 1.6).strength < 0.01)
})

test('a day is as long before noon as after it: what is seen on the left is seen on the right', () => {
  for (const [x, y] of [[-80, 20], [-50, 10], [-100, 40], [-20, 25]]) {
    const a = from(320 + x, 412 + y, 0.5),
      b = from(320 - x, 412 + y, 1.5)
    assert.ok(Math.abs(a.strength - b.strength) < 1e-9)
    assert.ok(a.arcs.length === 1 && b.arcs.length === 1 && a.arcs[0].length === b.arcs[0].length)
    // Clockwise is the other way round in a mirror.
    const back = [...b.arcs[0]].reverse()
    a.arcs[0].forEach((d, i) => assert.ok(Math.abs(d.at[0] - 320 + back[i].at[0] - 320) < 1e-6))
  }
})

test('every place of the bow lies in the spray, over the ground and on the ring round the shadow', () => {
  let seen = 0
  for (const hour of HOURS)
    for (const ring of [VIOLET, BOW, RED])
      for (let y = 406; y <= 470; y += 8)
        for (let x = 200; x <= 440; x += 12) {
          const eye: Vec3 = [x, EYE, y / SQUASH],
            b = from(x, y, hour, 1, ring),
            all = b.arcs.flat()
          assert.equal(b.at === null, b.strength === 0)
          assert.equal(b.strength, Math.max(0, ...all.map((d) => d.strength)))
          assert.ok(!b.at || all.some((d) => d.at === b.at && d.strength === b.strength), 'the strongest place is another one')
          for (const { at, strength } of all) {
            seen++
            assert.ok(strength > 0 && strength <= 1)
            assert.ok(at[1] < 60 || strength < 0.1, 'the spray ends as with a knife at the top')
            assert.ok(at[1] >= 0 && at[1] < spray.high && Math.hypot(at[0] - spray.x, at[2] - spray.y) < spray.r, `outside: ${at}`)
            assert.ok(Math.abs(fromShadow(dir(eye, at), sun(hour)) - ring) < 1e-6)
          }
        }
  assert.ok(seen > 10000)
})

test('the bow goes clockwise in unbroken pieces, and red is outside', () => {
  // How far round the ring a place is, clockwise from its top. On the ground x is east and y south, so with the Sun at
  // one's back in the north one looks south, and has the west on the right.
  const round = (eye: Vec3, at: Vec3, s: Vec3) => {
    const d = dir(eye, at),
      l = Math.hypot(s[0], s[2]),
      right = (d[0] * s[2] - d[2] * s[0]) / l,
      ahead = -(d[0] * s[0] + d[2] * s[2]) / l
    return Math.atan2(right, d[1] * l + ahead * s[1])
  }
  assert.ok(round([0, 0, 0], [-1, 1, 5], [0, 0.5, -Math.sqrt(0.75)]) > 0, 'the west is on the right')
  let low = 0,
    ends = 0
  for (const hour of HOURS)
    for (let y = 380; y <= 470; y += 6)
      for (let x = 200; x <= 440; x += 8) {
        const eye: Vec3 = [x, EYE, y / SQUASH],
          b = from(x, y, hour)
        for (const p of b.arcs) {
          for (let i = 1; i < p.length; i++) {
            const step = (round(eye, p[i].at, sun(hour)) - round(eye, p[i - 1].at, sun(hour)) + 4 * Math.PI) % (2 * Math.PI)
            assert.ok(step > 0 && step < 0.04, `a break of ${step} at ${x}, ${y}, ${hour}`)
          }
          // From outside, a piece begins and ends faintly, or goes all the way round: the bow is not cut where it is bright.
          if (Math.hypot(x - spray.x, y / SQUASH - spray.y) > spray.r) {
            const a = p[0],
              z = p[p.length - 1]
            ends++
            assert.ok((a.strength < 0.02 && z.strength < 0.02) || Math.hypot(...a.at.map((v, i) => v - z.at[i])) < 3, `cut at ${x}, ${y}, ${hour}`)
          }
        }
        if (hour === 1 && b.strength > 0.3) low++
      }
  assert.ok(low > 20 && ends > 500)
  const top = (ring: number) => Math.max(...from(240, 432, 0.62, 1, ring).arcs.flat().map((d) => Math.asin(dir([240, EYE, 432 / SQUASH], d.at)[1])))
  assert.ok(top(RED) > top(VIOLET))
  // Sunlight that is bent into a drop, thrown back once and bent again on the way out, for red and for violet.
  const turned = (n: number) => {
    const a = Math.acos(Math.sqrt((n * n - 1) / 3))
    return ((4 * Math.asin(Math.sin(a) / n) - 2 * a) * 180) / Math.PI
  }
  assert.ok(Math.abs(turned(1.331) - RED) < 0.2 && Math.abs(turned(1.343) - VIOLET) < 0.2)
})

test('its strongest place is where the drops are, in the middle and not at the edge', () => {
  const { at } = from(240, 432, 0.62)
  assert.ok(at && Math.hypot(at[0] - spray.x, at[2] - spray.y) < 30)
})

test('from afar it is as good as from close by, while the Sun is low', () => {
  // The Sun 20 degrees up in the north. Along the ring to the side of the shadow the spray is on it from any distance.
  const s: Vec3 = [0, Math.sin(0.35), -Math.cos(0.35)],
    aside = Math.acos(Math.cos((BOW * Math.PI) / 180) / Math.cos(0.35)),
    best = (far: number) => {
      let most = 0
      for (let k = -0.1; k <= 0.1; k += 0.002) most = Math.max(most, bowInSpray(spray, [spray.x + Math.sin(aside + k) * far, EYE, spray.y - Math.cos(aside + k) * far], s).strength)
      return most
    }
  for (const far of [150, 400, 1000, 4000]) assert.ok(best(far) > 0.9, `${best(far)} from ${far} away`)
})

test('it comes and goes little by little', () => {
  // The child runs five units in a picture at the most. No single step may make the bow jump.
  for (const hour of HOURS)
    for (let y = 404; y <= 480; y += 4)
      for (let x = 180; x <= 460; x += 4) {
        const a = from(x, y, hour).strength
        for (const [i, j] of [[1, 0], [0, 1]]) assert.ok(Math.abs(from(x + i, y + j, hour).strength - a) < 0.07, `a jump at ${x}, ${y}, ${hour}`)
      }
  // A bow does not go on with one step when the Sun rises.
  const rise = (deg: number) => {
    let most = 0
    for (let a = 0; a < 6.3; a += 0.05) most = Math.max(most, bowInSpray(spray, [spray.x + 120 * Math.cos(a), EYE, spray.y + 120 * Math.sin(a)], [0, Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)]).strength)
    return most
  }
  for (let deg = 0; deg < 6; deg += 0.1) assert.ok(Math.abs(rise(deg + 0.1) - rise(deg)) < 0.05)
  assert.ok(rise(0.5) < 0.1 && rise(5) > 0.9)
  // Nor does the time of day, nor a cloud.
  for (let h = 0; h < 2; h += 0.01) assert.ok(Math.abs(from(260, 430, h).strength - from(260, 430, h + 0.01).strength) < 0.06)
  assert.ok(Math.abs(from(240, 432, 0.62, 0.5).strength - from(240, 432, 0.62).strength / 2) < 1e-9)
})

test('no bow without the Sun, and none in the air where no drops are', () => {
  assert.deepEqual(from(240, 432, 0.62, 0), { strength: 0, at: null, arcs: [] })
  assert.equal(from(240, 432, 0.62, 3).strength, from(240, 432, 0.62).strength)
  const low = sun(0.62)
  assert.equal(bowInSpray(spray, [240, EYE, 720], [low[0], -0.1, low[2]]).strength, 0)
  assert.equal(bowInSpray(spray, [240, EYE, 720], [low[0], 0, low[2]]).strength, 0)
  // Right above: the ring lies round one's feet, and only somebody in the spray or close by it meets drops there.
  const noon: Vec3 = [0, 1, 0]
  assert.ok(bowInSpray(spray, [spray.x, EYE, spray.y], noon).strength > 0)
  assert.equal(bowInSpray(spray, [spray.x + 200, EYE, spray.y], noon).strength, 0)
})

test('it does not matter which way the map lies', () => {
  const turn = (v: Vec3, a: number): Vec3 => [v[0] * Math.cos(a) - v[2] * Math.sin(a), v[1], v[0] * Math.sin(a) + v[2] * Math.cos(a)],
    s: Spray = { x: 0, y: 0, r: 65, high: 70 },
    eye: Vec3 = [-80, EYE, 30],
    a = bowInSpray(s, eye, sun(0.62))
  assert.ok(a.strength > 0.5)
  for (const k of [0.7, 2, 4.1]) {
    const b = bowInSpray(s, turn(eye, k), turn(sun(0.62), k))
    assert.ok(Math.abs(a.strength - b.strength) < 1e-9)
    assert.ok(Math.hypot(...turn(a.at!, k).map((v, i) => v - b.at![i])) < 1e-6)
  }
})
