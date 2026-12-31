import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  newPendulum, pendulumAngle, pendulumEnergy, pendulumPeriod, pendulumSlack, pendulumStep, widePeriod, type Pendulum,
} from '../src/physics/pendulum'
import { newSlosh, sloshEnergy, sloshHz, sloshStep, surfaceAt, type Tank } from '../src/physics/slosh'
import { BAND, bandsFor, bandsUp, newSock, sockLine, sockStep, type Sock, type SockAir } from '../src/physics/sock'
import {
  blurAt, loopsOf, newString, RING_TAU, ringing, shapeAt, stringLengths, stringStep, swingOf, type Tone,
} from '../src/physics/strings'
import { heardAt, SOUND } from '../src/physics/sound'
import { SOUND as ECHO_SOUND } from '../src/play/echo'
import { G, H } from '../src/physics/units'
import { airTemperature, dewPoint, skyAt, soilMoisture } from '../src/living/almanac'
import { limpOf, limpStep, thirstOfAir } from '../src/physics/wilt'

const near = (v: number, want: number, by: number, what: string) =>
  assert.ok(Math.abs(v - want) <= by, `${what}: ${v}, wanted ${want} within ${by}`)

// ---------- pendulum ----------

/** Hangs it out at `a` radians and lets go. */
const swung = (L: number, a: number): Pendulum => {
  const b = newPendulum(L)
  b.x = L * Math.sin(a)
  b.z = L - L * Math.cos(a)
  return b
}
/** Mean time there and back over `n` swings. */
function measured(b: Pendulum, n: number): number {
  const at: number[] = []
  let was = b.x
  for (let i = 1; at.length <= n && i < 60000; i++) {
    pendulumStep(b, 0, 0, b.L, H, { loss: 0 })
    if (was > 0 && b.x <= 0) at.push((i - b.x / (b.x - was)) * H)
    was = b.x
  }
  return (at[n] - at[0]) / n
}

test('a pendulum keeps the time of its length: 12 px of thread 0.90 s, 30 px 1.42 s', () => {
  near(pendulumPeriod(0.2), 0.897, 0.001, '2 pi sqrt(0.2 / 9.81)')
  near(pendulumPeriod(0.5), 1.419, 0.001, '2 pi sqrt(0.5 / 9.81)')
  for (const L of [0.2, 0.5]) near(measured(swung(L, 0.05), 20) / pendulumPeriod(L), 1, 0.002, `length ${L}`)
  // A swing of 25 degrees is 1.2 percent slower, one of 80 degrees 13.7 percent.
  near(widePeriod(0.5, 25 * (Math.PI / 180)) / pendulumPeriod(0.5), 1.0121, 0.0002, 'by the mean of Gauss')
  near(widePeriod(1, (80 * Math.PI) / 180) / pendulumPeriod(1), 1.1375, 0.0005, 'wide')
  for (const d of [25, 80]) near(measured(swung(0.5, (d * Math.PI) / 180), 10) / widePeriod(0.5, (d * Math.PI) / 180), 1, 0.003, `${d} degrees`)
})

test('without loss a swing keeps its energy for two minutes, and with loss it dies away smoothly', () => {
  const b = swung(0.3, 0.6),
    e = pendulumEnergy(b)
  near(e, G * 0.3 * (1 - Math.cos(0.6)), 1e-9, 'm g h')
  for (let i = 0; i < 7200; i++) {
    pendulumStep(b, 0, 0, 0.3, H, { loss: 0 })
    near(pendulumEnergy(b) / e, 1, 0.01, `energy at step ${i}`)
    near(Math.hypot(b.x, b.y, b.z - 0.3), 0.3, 1e-9, 'length')
  }
  const c = swung(0.3, 0.3)
  for (let i = 0; i < 60 * 8; i++) pendulumStep(c, 0, 0, 0.3, H, { loss: 0.12 })
  near(Math.sqrt(pendulumEnergy(c) / (G * 0.3 * (1 - Math.cos(0.3)))), Math.exp(-0.12 * 8), 0.03, 'width after 8 s')
})

test('it hangs still and straight down from a point that does not move, whatever the point is fixed to', () => {
  const b = newPendulum(0.2, 3, 4, 1)
  for (let i = 0; i < 300; i++) pendulumStep(b, 3, 4, 1, H)
  near(pendulumAngle(b), 0, 1e-9, 'angle')
  near(b.pull, 1, 1e-6, 'pull')
})

test('its owner speeds up and it hangs back at tan = a / g; at a steady pace it hangs straight again', () => {
  const b = newPendulum(0.2)
  let x = 0,
    v = 0
  for (let i = 0; i < 60 * 12; i++) {
    v += 1.5 * H
    x += v * H
    pendulumStep(b, x, 0, 0.2, H, { loss: 1.2 })
  }
  near(Math.atan2(x - b.x, b.pz - b.z), Math.atan(1.5 / G), 0.004, 'angle')
  for (let i = 0; i < 60 * 12; i++) pendulumStep(b, (x += v * H), 0, 0.2, H, { loss: 1.2 })
  near(pendulumAngle(b), 0, 0.001, 'steady')
})

test('in a jump the weight floats: the thread goes slack, and snaps tight on landing without a gain of energy', () => {
  const b = newPendulum(0.2, 0, 0, 0.5),
    z0 = 0.5
  let vz = 2.4,
    z = z0,
    least = 9,
    slack = 0
  // Going up it is pulled along once and then both fall alike.
  for (let i = 0; z >= z0; i++) {
    vz -= G * H
    z += vz * H
    pendulumStep(b, 0, 0, z, H)
    if (i > 2 && z > z0) least = Math.min(least, b.pull)
    slack = Math.max(slack, pendulumSlack(b))
    assert.ok(Math.hypot(b.x, b.y, b.z - b.pz) <= 0.2 + 1e-9)
  }
  assert.ok(least < 0.05, `pull in the air ${least}`)
  assert.ok(slack > 0, 'slack')
  // The point stops dead at the ground. The weight falls on to the end of its thread.
  for (let i = 0; i < 180; i++) pendulumStep(b, 0, 0, z0, H)
  near(pendulumSlack(b), 0, 1e-6, 'tight')
  near(pendulumAngle(b), 0, 0.02, 'and straight down')
  // Both let go together from rest: it stays just where it was under its point, without a pull.
  const f = swung(0.2, 0.4)
  for (let i = 1; i <= 20; i++) pendulumStep(f, 0, 0, 0.2 - (G * (i * H) ** 2) / 2, H, { loss: 0 })
  near(pendulumAngle(f), 0.4, 0.01, 'the angle it had')
  assert.ok(f.pull < 0.05, `pull ${f.pull}`)
})

test('a limit brakes the way out and not the way back', () => {
  const b = newPendulum(0.5),
    lim = (25 * Math.PI) / 180
  b.vx = 3.4
  let most = 0
  for (let i = 0; i < 240; i++) {
    pendulumStep(b, 0, 0, 0.5, H, { loss: 0, limit: lim })
    most = Math.max(most, pendulumAngle(b))
  }
  assert.ok(most < 1.6 * lim && most > lim, `${(most * 180) / Math.PI} degrees`)
  // The free one would have gone to acos(1 - v^2 / 2 g L) = 100 degrees or so.
  const c = swung(0.5, 0.3)
  near(measured(c, 5) / widePeriod(0.5, 0.3), 1, 0.003, 'under the limit nothing changes')
})

// ---------- slosh ----------

const TANK: Tank = { wx: 0.4, wy: 0.3, deep: 0.2 }

test('water swings at sqrt(g k tanh(k h)): a tank 40 cm wide and 20 deep 1.34 times a second', () => {
  // k = pi / 0.4 = 7.854, tanh(1.571) = 0.9172, w = sqrt(9.81 * 7.854 * 0.9172) = 8.406.
  near(sloshHz(0.4, 0.2), 8.406 / (2 * Math.PI), 0.001, 'by hand')
  // Long shallow water: the wave runs at sqrt(g h), there and back over 2 L.
  near(sloshHz(2, 0.02), Math.sqrt(G * 0.02) / 4, 0.0005, 'shallow')
  const s = newSlosh(),
    t = { ...TANK, zeta: 0 }
  s.x.x = 0.2
  const e = sloshEnergy(s.x, 0.4, 0.2)
  let crossed = 0,
    was = 0.2,
    first = 0,
    last = 0
  for (let i = 1; i < 3000; i++) {
    sloshStep(s, t, 0, 0, 0, H)
    near(sloshEnergy(s.x, 0.4, 0.2) / e, 1, 1e-9, 'energy')
    if (was > 0 && s.x.x <= 0) {
      last = (i - s.x.x / (s.x.x - was)) * H
      if (!crossed++) first = last
    }
    was = s.x.x
  }
  near((crossed - 1) / (last - first), sloshHz(0.4, 0.2), 0.003, 'measured')
})

test('a steady pull holds the surface at slope -a / g, and a stop sends it up the front', () => {
  const s = newSlosh()
  for (let i = 0; i < 900; i++) sloshStep(s, TANK, 2, 0, 0, H)
  near(s.x.x, -2 / G, 1e-4, 'slope')
  assert.ok(surfaceAt(s, 0.2) < 0 && surfaceAt(s, -0.2) > 0, 'piled up at the back')
  const r = newSlosh()
  // From 1.7 m/s to rest in a tenth of a second.
  for (let i = 0; i < 6; i++) sloshStep(r, TANK, -17, 0, 0, H)
  let front = 0
  for (let i = 0; i < 12; i++) {
    sloshStep(r, TANK, 0, 0, 0, H)
    front = Math.max(front, r.x.x)
  }
  assert.ok(front > 0.3, `front ${front}`)
  assert.equal(r.y.x, 0)
  for (let i = 0; i < 60 * 12; i++) sloshStep(r, TANK, 0, 0, 0, H)
  near(r.x.x, 0, 0.001, 'and it comes to rest')
})

test('in the air nothing levels the water; a tilt goes on as it was, and heavy water swings quicker', () => {
  const s = newSlosh()
  s.x.x = 0.2
  for (let i = 0; i < 24; i++) sloshStep(s, { ...TANK, zeta: 0 }, 0, 0, -G, H)
  assert.equal(s.x.x, 0.2)
  near(sloshHz(0.4, 0.2, 2 * G) / sloshHz(0.4, 0.2), Math.SQRT2, 1e-9, 'twice the weight')
  // It never stands steeper than it can, and says so.
  const w = newSlosh()
  for (let i = 0; i < 30; i++) {
    sloshStep(w, TANK, -30, 0, 0, H)
    assert.ok(Math.abs(w.x.x) <= 0.8)
  }
  assert.ok(w.splash > 0)
})

// ---------- windsock ----------

const STILL: SockAir = { x: 0, y: 0, z: 0 }
const settle = (s: Sock, air: SockAir, own = STILL, seconds = 6) => {
  for (let i = 0; i < seconds * 60; i++) sockStep(s, air, own, H)
}

test('one band for each 3 knots, from the hoop outward', () => {
  near(BAND, 1.5433, 1e-4, '3 knots in m/s')
  for (const [speed, bands] of [[0, 0], [1.5434, 1], [2.315, 1.5], [3.0867, 2], [3.5, 2.268], [4.63, 3], [7.72, 5], [12, 5]]) {
    const s = newSock(5, 0.35)
    settle(s, { x: speed, y: 0, z: 0 })
    near(bandsUp(s), bands, 0.01, `${speed} m/s`)
    near(bandsFor(speed, 5), bands, 0.01, 'the gauge')
    s.bands.forEach((b, i) => {
      if (i + 1 <= bands + 1e-6) assert.ok(b.x > 0.999, `band ${i} stands out in ${speed}`)
      if (i >= bands) assert.ok(b.z < -0.999, `band ${i} hangs in ${speed}`)
    })
  }
})

test('it points the way the air goes, lifts over rising air, and fills from the hoop in a gust', () => {
  const s = newSock(5, 0.35)
  settle(s, { x: 0, y: 5, z: 0 })
  assert.ok(s.bands[0].y > 0.999)
  settle(s, { x: 0, y: 5, z: 0.6 })
  near(s.bands[0].z, 0.6 / Math.hypot(5, 0.6), 0.002, 'lift')
  const g = newSock(5, 0.35),
    when: number[] = []
  for (let i = 0; i < 300; i++) {
    sockStep(g, { x: 9, y: 0, z: 0 }, STILL, H)
    g.bands.forEach((b, k) => (when[k] ??= b.full > 0.9 ? i : (undefined as never)))
  }
  for (let k = 1; k < 5; k++) assert.ok(when[k] > when[k - 1], when.join(' '))
  assert.ok(when[4] < 90, 'all of it in a second and a half')
})

test('its own running fills it too, and running with the wind lets it hang', () => {
  const s = newSock(5, 0.35)
  settle(s, STILL, { x: 3.0867, y: 0, z: 0 })
  near(bandsUp(s), 2, 0.01, 'bands')
  assert.ok(s.bands[0].x < -0.999, 'and streams behind')
  settle(s, { x: 3, y: 0, z: 0 }, { x: 3, y: 0, z: 0 })
  near(bandsUp(s), 0, 0.01, 'with the wind')
})

test('bands keep their length, hang back when the owner starts, and end up still', () => {
  const s = newSock(3, 0.3)
  let v = 0
  for (let i = 0; i < 20; i++) sockStep(s, { x: v, y: 0, z: 0 }, { x: (v += 0.05), y: 0, z: 0 }, H)
  assert.ok(s.bands[2].x < -0.05, 'left behind')
  for (const b of s.bands) near(Math.hypot(b.x, b.y, b.z), 1, 1e-9, 'unit')
  settle(s, STILL)
  const line = sockLine(s, 7, 0)
  assert.equal(line.length, 4)
  near(line[3].z, -21, 0.01, 'hangs its whole length')
  for (const b of s.bands) near(Math.hypot(b.vx, b.vy, b.vz), 0, 1e-4, 'still')
})

// ---------- strings ----------

const play = (hz: number[], tone: number, seconds: number, loud = 1) => {
  const st = hz.map(newString)
  for (let i = 0; i < seconds * 60; i++) {
    const t: Tone[] = [{ hz: tone, loud, age: i * H }]
    for (const s of st) stringStep(s, t, H)
  }
  return st
}

test('only the string of that pitch answers', () => {
  const G4 = 392, A4 = 440, C5 = 523.25, st = play([G4, A4, C5], A4, 3)
  near(swingOf(st[1]), 1, 0.01, 'its own')
  assert.ok(ringing(st[0]) < 0.02 && ringing(st[2]) < 0.02, `${ringing(st[0])} ${ringing(st[2])}`)
  // Half a tone off, 26 Hz: 1 / sqrt(1 + (2 pi 26.2 * 0.55)^2) = 0.011.
  const off = play([A4], 466.16, 3)[0]
  near(swingOf(off), 0.011, 0.002, 'half a tone off')
  assert.equal(loopsOf(st[1]), 1)
})

test('loud swings wide; it builds up and dies away at its own rate, at any step', () => {
  near(swingOf(play([440], 440, 4, 0.5)[0]), 0.5, 0.002, 'half as loud')
  const s = newString(440)
  // By hand: after RING_TAU seconds it has reached 1 - 1/e, and as long after the sound has stopped it is down by e.
  stringStep(s, [{ hz: 440, loud: 1, age: 0 }], RING_TAU)
  near(swingOf(s), 1 - 1 / Math.E, 1e-9, 'building up')
  const e = ringing(s) ** 2
  stringStep(s, [], RING_TAU)
  near(swingOf(s), (1 - 1 / Math.E) / Math.E, 1e-9, 'dying away')
  assert.ok(ringing(s) ** 2 < e * Math.exp(-2) + 1e-9, 'energy')
  const fine = newString(440),
    rough = newString(440)
  for (let i = 0; i < 60; i++) stringStep(fine, [{ hz: 441, loud: 1, age: i / 60 }], 1 / 60)
  stringStep(rough, [{ hz: 441, loud: 1, age: 0 }], 1)
  near(swingOf(fine), swingOf(rough), 1e-9, 'one step or sixty')
})

test('an octave above its note it swings in two loops, with a still place in the middle', () => {
  const s = play([220], 440, 3)[0]
  assert.equal(loopsOf(s), 2)
  near(swingOf(s, 2), 0.5, 0.01, 'half as wide')
  near(blurAt(s, 0.5), 0, 0.02, 'middle')
  assert.ok(blurAt(s, 0.25) > 0.45)
  for (const u of [0, 1]) near(shapeAt(s, u), 0, 1e-9, 'tied ends')
  assert.deepEqual(stringLengths([220, 330, 440], 30), [30, 20, 15])
})

// ---------- sound ----------

test('a far sound comes late and weaker', () => {
  assert.equal(SOUND, ECHO_SOUND)
  // 686 units are 343 m: one second.
  const q = [{ x: 686, y: 0, at: 10, hz: 440, loud: 1, dur: 0.5 }]
  assert.equal(heardAt(q, 0, 0, 10.99).length, 0)
  const [a] = heardAt(q, 0, 0, 11.2)
  near(a.age, 0.2, 1e-9, 'age')
  near(a.bearing, 90, 1e-9, 'east')
  near(a.loud, 20 / 343, 1e-9, 'loudness')
  assert.equal(a.on, true)
  assert.equal(heardAt(q, 0, 0, 12)[0].on, false)
  assert.equal(heardAt(q, 0, 0, 20).length, 0)
})

// ---------- a leaf ----------

test('a leaf goes limp when the air takes more than the roots can bring, and stands up again', () => {
  // By hand: air 25 C holds 31.6 hPa, dew point 12 C is 14.0 hPa.
  near(thirstOfAir(25, 12), 17.6, 0.1, 'pull of the air')
  // Soil 0.1: the roots manage 3.5 hPa, so 14.1 is short, and that is all the way down. Soil 0.5: 23.5, plenty.
  assert.equal(limpOf(0.1, 25, 12, 1), 1)
  assert.equal(limpOf(0.5, 25, 12, 1), 0)
  assert.ok(limpOf(0.1, 25, 12, 0) < 0.25, 'in the dark it recovers, though the soil is as dry')
  assert.ok(limpOf(0.1, 8, 1, 1) < 0.1, 'and on a cool day it hardly droops')
  let limp = 1
  for (let i = 0; i < 25 * 60; i++) limp = limpStep(limp, 0, H)
  near(limp, 1 / Math.E, 1e-9, '25 game minutes after the rain')
})

test('over three years a full droop is rare and most days show none', () => {
  let full = 0,
    none = 0,
    n = 0
  for (const seed of [7, 1234, 99])
    for (let d = 0; d < 365; d++) {
      const t = d * 1440 + 840,
        sky = skyAt(t, seed),
        x = limpOf(soilMoisture(t, seed), airTemperature(t, seed, { altitude: 0 }), dewPoint(t, seed), sky.sunny ? 1 - sky.weather.cover : 0)
      n++
      if (x > 0.8) full++
      if (x < 0.05) none++
    }
  assert.ok(full / n > 0.005 && full / n < 0.04, `${full} of ${n}`)
  assert.ok(none / n > 0.6 && none / n < 0.85, `${none} of ${n}`)
})
