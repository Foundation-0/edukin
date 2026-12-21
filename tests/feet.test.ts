import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LANDMARKS, PLACES } from '../src/curiosity/geography'
import { bridges, river, steppingStones } from '../src/land'
import { rung, type Chord } from '../src/music/compose'
import { createEngine } from '../src/music/engine'
import { CLIMB, GROUNDS, footfall, pawfall, type Ground, type Walk } from '../src/music/feet'
import { moodOf, type Scene } from '../src/music/mood'
import { MODES, PENT, STEPS, pitch, type Key } from '../src/music/theory'
import { underfoot } from '../src/music/valley'
import { altitudeAt, trailDistance } from '../src/living/specimens'
import type { Sounded } from '../src/stir/stream'

const key: Key = { tonic: 2, mode: 'ionian' }
const chord: Chord = { degree: 3, sus: false }
const h = { key, chord }
const pc = (midi: number) => ((midi % 12) + 12) % 12
/** The pitch classes of a chord in a key. */
const tones = (k: Key, c: Chord) => [0, 1, 2].map((i) => pc(pitch(k, rung(c, i), 4)))

const bar = (walk: Walk, n = 0) => Array.from({ length: 8 }, (_, s) => footfall(h, n, s, walk))

test('a footfall is always a note of the chord that is sounding, whatever the key, the chord or the ground', () => {
  for (const mode of MODES)
    for (let tonic = 0; tonic < 12; tonic += 5)
      for (let degree = 0; degree < 7; degree++)
        for (const sus of [false, true])
          for (const ground of Object.keys(GROUNDS) as Ground[]) {
            const k: Key = { tonic, mode },
              c: Chord = { degree, sus },
              allowed = tones(k, c)
            for (let height = 0; height < 120; height += 7)
              for (let s = 0; s < 8; s++) {
                const n = footfall({ key: k, chord: c }, 3, s, { ground, height })
                if (!n) continue
                assert.ok(allowed.includes(pc(n.midi)), `${mode} ${degree} ${ground}: ${n.midi}`)
                assert.equal(n.part, 'step')
                assert.equal(n.tread, ground)
                assert.equal(n.step, s)
                assert.ok(n.midi >= 60, 'never below the octave a phone can give')
                assert.ok(n.midi <= 98, `never shrill: ${n.midi}`)
                assert.ok(n.vel > 0 && n.vel <= 1)
              }
          }
})

test('the ground decides how much of a walk is heard: a path every footfall, grass a few of the weak ones, snow none', () => {
  const heard = (ground: Ground) => {
    let strong = 0,
      weak = 0
    for (let n = 0; n < 200; n++)
      bar({ ground, height: 0 }, n).forEach((f, s) => {
        if (f) s % 2 ? weak++ : strong++
      })
    return { strong: strong / 800, weak: weak / 800 }
  }
  for (const ground of Object.keys(GROUNDS) as Ground[])
    assert.equal(heard(ground).strong, 1, `${ground}: the foot on the beat is always heard`)
  assert.equal(heard('path').weak, 1)
  assert.equal(heard('stone').weak, 1)
  assert.equal(heard('wood').weak, 1)
  assert.equal(heard('snow').weak, 0)
  const grass = heard('grass').weak
  assert.ok(grass > 0.2 && grass < 0.4, `grass lets about a third through: ${grass}`)
  const wet = heard('water').weak
  assert.ok(wet > 0.4 && wet < 0.6, `water about half: ${wet}`)
  // The same bar is the same every time.
  assert.deepEqual(bar({ ground: 'grass', height: 0 }, 12), bar({ ground: 'grass', height: 0 }, 12))
})

test('the foot on the beat comes down hardest, and stone rings an octave over the path', () => {
  const walk = bar({ ground: 'path', height: 0 })
  assert.ok(walk[0]!.vel > walk[2]!.vel && walk[2]!.vel > walk[1]!.vel)
  assert.ok(walk[4]!.vel > walk[3]!.vel)
  const path = footfall(h, 0, 0, { ground: 'path', height: 0 })!,
    stone = footfall(h, 0, 0, { ground: 'stone', height: 0 })!
  assert.equal(stone.midi - path.midi, 12)
  assert.ok(stone.len > path.len, 'and rings longer')
})

test('climbing takes the footfalls up the chord, a rung for every few metres, and starts again after two octaves', () => {
  const at = (height: number) => footfall(h, 0, 0, { ground: 'path', height })!.midi
  assert.equal(at(0), at(CLIMB - 0.1), 'level ground is one rung')
  let last = at(0)
  for (let k = 1; k < 6; k++) {
    const m = at(k * CLIMB + 1)
    assert.ok(m > last, `rung ${k} is higher`)
    last = m
  }
  assert.equal(at(6 * CLIMB + 1), at(0), 'then from the bottom again')
  assert.equal(at(NaN), at(0), 'and a height that is not a number is level ground')
  assert.equal(at(-30) >= 60, true)
})

test('a crossing is a scale from one bank to the other, in the notes that never clash', () => {
  for (const mode of MODES)
    for (let tonic = 0; tonic < 12; tonic++) {
      const k: Key = { tonic, mode },
        five = PENT[mode].map((d) => (tonic + STEPS[mode][d]) % 12)
      let last = -Infinity
      const seen = new Set<number>()
      for (let i = 0; i <= 20; i++) {
        const n = footfall({ key: k, chord }, 0, 0, { ground: 'stone', height: 0, along: i / 20 })!
        assert.ok(five.includes(pc(n.midi)), `${mode}: ${n.midi}`)
        assert.ok(n.midi >= last, 'it only goes up')
        assert.ok(n.midi >= 60 && n.midi <= 98, `in reach of a small speaker, and never shrill: ${n.midi}`)
        last = n.midi
        seen.add(n.midi)
      }
      assert.equal(seen.size, 9, 'nine notes across')
    }
  // A walk is two footfalls to the eighth. On a crossing both are heard, so it is a run; anywhere else only the
  // one on the eighth.
  const over: Walk = { ground: 'wood', height: 0, along: 0.3 }
  for (let s = 0; s < 8; s++) {
    const on = footfall(h, 0, s, over)!,
      between = footfall(h, 0, s, over, true)!
    assert.ok(on && between, `both footfalls of eighth ${s}`)
    assert.equal(between.step, s + 0.5)
    assert.equal(between.midi, on.midi)
    assert.ok(between.vel < on.vel && between.vel > 0.2)
    for (const ground of Object.keys(GROUNDS) as Ground[])
      assert.equal(footfall(h, 0, s, { ground, height: 0 }, true), undefined, `${ground}: nothing between`)
  }
  // Whatever the chord is, the stones are the same notes: the row is one instrument.
  const a = footfall({ key, chord: { degree: 0, sus: false } }, 0, 0, {
      ground: 'stone',
      height: 0,
      along: 0.5,
    })!,
    b = footfall({ key, chord: { degree: 4, sus: true } }, 0, 0, { ground: 'stone', height: 40, along: 0.5 })!
  assert.equal(a.midi, b.midi)
})

test("a kin lands on beats two and four, in its own voice, on the chord's note nearest where that voice sits", () => {
  const hop = { id: 'spriglet', centre: 74 }
  const landed = Array.from({ length: 8 }, (_, s) => pawfall(h, s, hop))
  assert.deepEqual(
    landed.map((n) => !!n),
    [false, false, true, false, false, false, true, false],
  )
  const n = landed[2]!
  assert.equal(n.singer, 'spriglet')
  assert.equal(n.tread, 'paw')
  assert.equal(n.part, 'step')
  assert.ok(tones(key, chord).includes(pc(n.midi)))
  assert.ok(Math.abs(n.midi - 74) <= 4, `near its voice: ${n.midi}`)
  // A low voice lands low, a high one high.
  const low = pawfall(h, 2, { id: 'a', centre: 55 })!.midi,
    high = pawfall(h, 2, { id: 'b', centre: 84 })!.midi
  assert.ok(low < n.midi && n.midi < high)
  assert.ok(pawfall(h, 2, { id: 'c', centre: NaN }))
})

test('the valley says what is underfoot: planks, stones, cave rock, snow, a puddle, the trodden path, grass', () => {
  // A bridge: wood, and further across from west to east.
  const b = bridges[1],
    mid = river(b)
  const west = underfoot(mid - 50, b),
    centre = underfoot(mid, b),
    east = underfoot(mid + 50, b)
  assert.deepEqual([west.ground, centre.ground, east.ground], ['wood', 'wood', 'wood'])
  assert.ok(west.along! < centre.along! && centre.along! < east.along!)
  assert.ok(Math.abs(centre.along! - 0.5) < 0.01)
  // Each stepping stone is a note of its own, rising across the river.
  const stones = steppingStones()
  const notes = stones.map((s) => {
    const w = underfoot(s.x, s.y)
    assert.equal(w.ground, 'stone')
    return footfall(h, 0, 0, w)!.midi
  })
  for (let i = 1; i < notes.length; i++) assert.ok(notes[i] > notes[i - 1], `stone ${i}: ${notes}`)
  assert.equal(underfoot(stones[0].x, stones[0].y).along, 0)
  assert.equal(underfoot(stones[stones.length - 1].x, stones[stones.length - 1].y).along, 1)
  // The cave is stone, with no scale laid across it.
  const cave = underfoot(PLACES['echo-cave'].x, PLACES['echo-cave'].y)
  assert.equal(cave.ground, 'stone')
  assert.equal(cave.along, undefined)
  // Somewhere on a trail, and somewhere well off one.
  let onPath: { x: number; y: number } | undefined, offPath: { x: number; y: number } | undefined
  for (let x = -300; x <= 300 && !(onPath && offPath); x += 7)
    for (let y = -300; y <= 300 && !(onPath && offPath); y += 7) {
      if (underfoot(x, y).ground === 'water' || underfoot(x, y).ground === 'wood') continue
      const d = trailDistance(x, y, 60)
      if (d < 3) onPath ??= { x, y }
      if (d > 40) offPath ??= { x, y }
    }
  assert.ok(onPath && offPath)
  assert.equal(underfoot(onPath.x, onPath.y).ground, 'path')
  assert.equal(underfoot(offPath.x, offPath.y).ground, 'grass')
  assert.equal(underfoot(offPath.x, offPath.y, { snow: true }).ground, 'snow')
  assert.equal(underfoot(onPath.x, onPath.y, { puddle: true }).ground, 'water')
  assert.equal(underfoot(onPath.x, onPath.y, { snow: true }).ground, 'snow')
  // How high up is the land's own height there, never below the meadow.
  const top = LANDMARKS.summit
  assert.equal(underfoot(top.x, top.y).height, Math.max(0, altitudeAt('valley', top.x, top.y)))
  assert.ok(underfoot(top.x, top.y).height > underfoot(offPath.x, offPath.y).height)
})

const scene: Scene = {
  day: 140,
  hour: 10,
  sunrise: 6,
  sunset: 20,
  season: 'spring',
  cover: 0.2,
  rain: 0,
  fog: false,
  thunder: false,
  wind: 5,
  moon: 0,
  setting: 'open',
  seed: 77,
}

test('with no sound the engine still tells the world each footfall, on the eighth, and stops when the feet stop', async () => {
  const notes: Sounded[] = []
  const engine = createEngine(
    () => undefined,
    () => 77,
    { note: (s) => notes.push(s), bar: () => {} },
  )
  engine.setOn(true)
  engine.setMood(moodOf(scene, { moving: 1, tension: 0, hush: 0, urgency: 0 }))
  const saying = setInterval(() => {
    engine.live.walk = { ground: 'path', height: 0 }
    engine.live.hop = { id: 'spriglet', centre: 72 }
    engine.live.said = performance.now() / 1000
  }, 30)
  await new Promise((r) => setTimeout(r, 2600))
  const steps = notes.filter((n) => n.part === 'step')
  const feet = steps.filter((n) => n.tread === 'path'),
    paws = steps.filter((n) => n.tread === 'paw')
  assert.ok(feet.length >= 4, `footfalls were told: ${feet.length}`)
  assert.ok(paws.length >= 1, `and a landing: ${paws.length}`)
  assert.equal(paws[0].singer, 'spriglet')
  assert.equal(engine.state().played.step, 0, 'none of them was played')
  // Each is decided late: told no more than a fifth of a second before it is heard (the score is told further ahead).
  const now = performance.now() / 1000
  for (const n of steps) assert.ok(n.at < now + 0.2 && n.at > now - 3)
  // On a path every eighth is a footfall: they come evenly, at twice the beat.
  const gaps = feet.slice(1).map((n, i) => n.at - feet[i].at)
  const eighth = 60 / engine.state().tempo / 2
  for (const gap of gaps)
    assert.ok(gap > eighth * 0.55 && gap < eighth * 2.6, `gap ${gap} for an eighth of ${eighth}`)
  // The world stops saying where the feet are (a card has opened over it): the feet stop.
  clearInterval(saying)
  await new Promise((r) => setTimeout(r, 700))
  const before = notes.filter((n) => n.part === 'step').length
  await new Promise((r) => setTimeout(r, 900))
  assert.equal(
    notes.filter((n) => n.part === 'step').length,
    before,
    'no footfall after the world went quiet',
  )
  assert.ok(notes.length > 0)
  engine.setOn(false)
})
