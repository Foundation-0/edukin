import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Part } from '../src/music/compose'
import { createEngine } from '../src/music/engine'
import { moodOf, type Scene } from '../src/music/mood'
import {
  EARS,
  among,
  answer,
  chance,
  echoed,
  heardBy,
  near,
  picks,
  scatter,
  sway,
  swell,
} from '../src/stir/answer'
import { keeper } from '../src/stir/kept'
import { STRUCK, createStream, heightOf, ring, type Hit, type Sounded } from '../src/stir/stream'

const note = (part: Part, at: number, more: Partial<Sounded> = {}): Sounded => ({
  part,
  at,
  dur: 0.3,
  midi: 72,
  vel: 0.8,
  ...more,
})

test('a note is not felt before it is heard, and is felt from the frame it sounds', () => {
  const s = createStream()
  s.advance(10)
  s.note(note('fig', 10.2))
  s.advance(10.1)
  assert.equal(s.fresh().length, 0)
  assert.equal(s.struck('fig').length, 0)
  assert.equal(s.level('fig'), 0)
  assert.equal(s.waiting(), 1)
  s.advance(10.21)
  assert.equal(s.fresh().length, 1, 'it began since the frame before')
  assert.equal(s.struck('fig').length, 1)
  assert.ok(s.level('fig') > 0)
  s.advance(10.23)
  assert.equal(s.fresh().length, 0, 'and is new only once')
  assert.equal(s.struck('fig').length, 1)
  assert.equal(s.waiting(), 0)
})

test('notes handed over out of order come out in the order they sound, each with a number of its own', () => {
  const s = createStream()
  s.advance(0)
  s.note(note('mel', 0.3))
  s.note(note('mel', 0.1))
  s.note(note('bass', 0.2))
  s.advance(0.5)
  assert.deepEqual(
    s.fresh().map((h) => h.at),
    [0.1, 0.2, 0.3],
  )
  assert.equal(new Set(s.fresh().map((h) => h.n)).size, 3)
  assert.deepEqual(
    s.struck('mel').map((h) => h.at),
    [0.1, 0.3],
  )
})

test('a struck note fades from the list; a held chord goes on being felt for as long as it sounds', () => {
  const s = createStream()
  s.advance(0)
  s.note(note('fig', 0.01))
  s.note(note('pad', 0.01, { dur: 4 }))
  s.advance(0.05)
  assert.equal(s.struck('fig').length, 1)
  s.advance(1)
  assert.ok(s.level('fig') < 0.05, 'a struck note has died away after a second')
  assert.ok(s.level('pad') > 0.6, 'the chord has swelled in')
  s.advance(STRUCK + 0.1)
  assert.equal(s.struck('fig').length, 0)
  assert.equal(s.struck('pad').length, 0, 'the chord is no longer newly struck')
  s.advance(3.5)
  assert.ok(s.level('pad') > 0.6, 'but it is still sounding')
  s.advance(8.5)
  assert.equal(s.level('pad'), 0, 'and is gone some while after it ends')
})

test('the shape of a sound: a chord swells in, the rest are struck and fade', () => {
  assert.equal(ring('pad', -0.1, 4), 0)
  assert.ok(ring('pad', 0.2, 4) < ring('pad', 0.8, 4))
  assert.equal(ring('pad', 2, 4), 1)
  assert.ok(ring('pad', 4.6, 4) < 0.5)
  for (const p of ['bass', 'fig', 'mel', 'spark', 'tick'] as Part[]) {
    assert.ok(ring(p, 0.03, 0.3) > 0.95, `${p} is at its strongest at once`)
    assert.ok(ring(p, 0.5, 0.3) < ring(p, 0.1, 0.3), `${p} fades`)
    for (let t = 0; t < 2; t += 0.01) assert.ok(ring(p, t, 0.3) >= 0 && ring(p, t, 0.3) <= 1)
  }
  assert.ok(ring('tick', 0.3, 0.1) < 0.05, 'a tick is over almost at once')
})

test('the stream knows where in the bar the music is, and when the chord last changed', () => {
  const s = createStream()
  s.advance(0)
  assert.equal(s.beat().bar, -1, 'nothing before the first bar')
  s.bar({ at: 1, seconds: 2, bar: 4, tempo: 96, turn: true })
  s.bar({ at: 3, seconds: 2, bar: 5, tempo: 96, turn: false })
  s.advance(0.9)
  assert.equal(s.beat().bar, -1)
  s.advance(1.5)
  assert.equal(s.beat().bar, 4)
  assert.ok(Math.abs(s.beat().phase - 0.25) < 1e-9)
  assert.ok(Math.abs(s.beat().pulse - 0) < 1e-9, 'the second beat is just starting')
  assert.ok(Math.abs(s.beat().turned - 0.5) < 1e-9)
  s.advance(3.5)
  assert.equal(s.beat().bar, 5)
  assert.ok(Math.abs(s.beat().phase - 0.25) < 1e-9)
  assert.ok(Math.abs(s.beat().turned - 2.5) < 1e-9, 'the chord did not change with this bar')
  s.advance(9)
  assert.ok(s.beat().phase < 1, 'a bar that has run out stays just short of its end')
})

test('a clock that jumps starts clean, and notes nobody looked at are let go', () => {
  const s = createStream()
  s.advance(5)
  s.note(note('mel', 5.01))
  s.advance(5.1)
  assert.equal(s.struck('mel').length, 1)
  s.advance(60)
  assert.equal(s.struck('mel').length, 0, 'after a long gap nothing old is left')
  s.advance(2)
  assert.equal(s.level('mel'), 0, 'nor after the clock goes back')
  for (let i = 0; i < 2000; i++) s.note(note('fig', 100 + i))
  assert.ok(s.waiting() <= 240, `the waiting list is bounded: ${s.waiting()}`)
  s.note(note('fig', NaN))
  s.note(note('fig', 3, { vel: 0 }))
  s.bar({ at: 1, seconds: 0, bar: 1, tempo: 90, turn: false })
  s.advance(2.5)
  assert.equal(s.beat().bar, -1, 'a bar of no length is not a bar')
  s.clear()
  assert.equal(s.waiting(), 0)
})

test('height puts the bass low and the drops high', () => {
  assert.equal(heightOf(20), 0)
  assert.equal(heightOf(120), 1)
  assert.ok(heightOf(40) < heightOf(60) && heightOf(60) < heightOf(90))
})

test('chance is the same every time, spread evenly, and different for neighbours', () => {
  assert.equal(chance(12, 99), chance(12, 99))
  let sum = 0,
    low = 0
  const N = 20000
  for (let i = 0; i < N; i++) {
    const c = chance(i, 4242)
    assert.ok(c >= 0 && c < 1)
    sum += c
    if (c < 0.1) low++
  }
  assert.ok(Math.abs(sum / N - 0.5) < 0.01, `mean ${sum / N}`)
  assert.ok(Math.abs(low / N - 0.1) < 0.01, `a tenth fall in the lowest tenth: ${low / N}`)
  // Neighbouring things and neighbouring notes do not move together.
  let together = 0
  for (let i = 0; i < N; i++) if (chance(i, 7) < 0.2 && chance(i, 8) < 0.2) together++
  assert.ok(
    Math.abs(together / N - 0.04) < 0.008,
    `two neighbours both answer one note in 25: ${together / N}`,
  )
  let again = 0
  for (let i = 0; i < N; i++) if (chance(5, i) < 0.2 && chance(6, i) < 0.2) again++
  assert.ok(
    Math.abs(again / N - 0.04) < 0.008,
    `a thing answers two notes running one time in 25: ${again / N}`,
  )
})

const hit = (n: number, more: Partial<Hit> = {}): Hit => ({
  ...note('fig', 0),
  n,
  height: 0.5,
  ...more,
})

test('each note moves a different scattered few, and about the share asked for', () => {
  const things = Array.from({ length: 400 }, (_, i) => 1000 + i * 17)
  const moved = (n: number) => things.filter((seed) => picks(hit(n, { vel: 1 }), seed, 0.15))
  const a = moved(1),
    b = moved(2)
  assert.ok(a.length > 35 && a.length < 90, `about 60 of 400: ${a.length}`)
  const both = a.filter((seed) => b.includes(seed)).length
  assert.ok(both < a.length * 0.35, `two notes share few things: ${both} of ${a.length}`)
  // Over many notes every thing has its turn, and none is a favourite.
  const turns = new Map<number, number>()
  for (let n = 1; n <= 300; n++) for (const seed of moved(n)) turns.set(seed, (turns.get(seed) ?? 0) + 1)
  assert.equal(turns.size, things.length, 'every thing answered something')
  const counts = [...turns.values()]
  assert.ok(
    Math.max(...counts) < 80 && Math.min(...counts) > 20,
    `${Math.min(...counts)}..${Math.max(...counts)}`,
  )
})

test('a louder note moves more, and a thing answers notes near its own height more often', () => {
  const things = Array.from({ length: 2000 }, (_, i) => 31 + i * 7)
  const count = (h: Hit, pitch?: number) => things.filter((seed) => picks(h, seed, 0.2, pitch)).length
  assert.ok(count(hit(3, { vel: 1 })) > count(hit(3, { vel: 0.2 })) * 1.4)
  assert.equal(near(0.5, 0.5), 1)
  assert.ok(near(0.9, 0.2) < 0.2)
  const high = hit(4, { height: 0.9, vel: 1 })
  assert.ok(count(high, 0.9) > count(high, 0.2) * 3, 'a high note moves the small high things')
  assert.ok(count(high, 0.2) > 0, 'and still now and then a low one')
})

test('an answer starts with its note, lasts its life and is over; nothing answers a note not yet heard', () => {
  const ear = { parts: ['fig'] as Part[], share: 1, life: 0.5, late: 0 }
  const s = createStream()
  s.advance(0)
  s.note(note('fig', 1, { vel: 1 }))
  s.advance(0.99)
  assert.equal(answer(s, ear, 5), 0)
  s.advance(1.07)
  assert.ok(answer(s, ear, 5) > 0.9, 'at its strongest a moment after the note')
  s.advance(1.3)
  const mid = answer(s, ear, 5)
  assert.ok(mid > 0 && mid < 0.6)
  s.advance(1.51)
  assert.equal(answer(s, ear, 5), 0)
  // A part it does not hear moves it not at all.
  s.note(note('bass', 2, { vel: 1 }))
  s.advance(2.05)
  assert.equal(answer(s, ear, 5), 0)
})

test('things that answer the same note do not all start on the same instant', () => {
  const s = createStream()
  s.advance(0)
  s.note(note('fig', 1, { vel: 1 }))
  s.advance(1.03)
  const ear = { ...EARS.leaf, share: 1 }
  const now = Array.from({ length: 200 }, (_, i) => answer(s, ear, 50 + i))
  const begun = now.filter((k) => k > 0).length
  assert.ok(begun > 20 && begun < 180, `some have begun and some are still to: ${begun}`)
  s.advance(1.2)
  assert.equal(Array.from({ length: 200 }, (_, i) => answer(s, ear, 50 + i)).filter((k) => k > 0).length, 200)
})

test('the shapes: a glow rises fast and falls slowly, a sway goes out and comes back past where it began', () => {
  assert.equal(swell(0), 0)
  assert.equal(swell(1), 0)
  assert.ok(Math.abs(swell(0.14) - 1) < 1e-9)
  assert.ok(swell(0.5) < swell(0.2))
  let least = 0,
    most = 0
  for (let u = 0; u <= 1; u += 0.005) {
    assert.ok(swell(u) >= 0 && swell(u) <= 1)
    least = Math.min(least, sway(u))
    most = Math.max(most, sway(u))
  }
  assert.ok(most > 0.6 && most <= 1.05, `out: ${most}`)
  assert.ok(least < -0.1 && least > -0.6, `and a smaller swing back: ${least}`)
  assert.equal(sway(1), 0)
})

test('what a note makes is scattered the same way every time', () => {
  const h = hit(9)
  assert.equal(scatter(h, 0), scatter(h, 0))
  assert.notEqual(scatter(h, 0), scatter(h, 1))
  assert.notEqual(scatter(h, 0, 1), scatter(h, 0, 2))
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

test('with no sound at all the engine still writes the score and tells the world every note', async () => {
  const notes: Sounded[] = [],
    bars: number[] = []
  const engine = createEngine(
    () => undefined,
    () => 77,
    {
      note: (s) => notes.push(s),
      bar: (b) => bars.push(b.bar),
    },
  )
  engine.setOn(true)
  engine.setMood(moodOf(scene, { moving: 1, tension: 0, hush: 0, urgency: 0 }))
  await new Promise((r) => setTimeout(r, 700))
  const s = engine.state()
  assert.equal(s.running, false, 'nothing is sounding')
  assert.equal(engine.harmony(), undefined, 'so nothing lends its key to the chimes')
  assert.ok(engine.written(), 'but a bar has been written')
  assert.deepEqual(
    s.played,
    { pad: 0, bass: 0, fig: 0, mel: 0, spark: 0, tick: 0, step: 0 },
    'no note was played',
  )
  assert.ok(notes.length >= 3, `the world was told the notes: ${notes.length}`)
  assert.ok(bars.length >= 1, 'and the bar')
  const now = performance.now() / 1000
  for (const n of notes) {
    assert.ok(n.at > now - 1 && n.at < now + 0.5, 'each at a time on the page clock, close to now')
    assert.ok(n.vel > 0 && n.vel <= 1 && n.dur > 0)
  }
  assert.ok(
    notes.some((n) => n.part === 'pad'),
    'the chord is among them',
  )
  // A gesture is told too, named, with its first note marked.
  const before = notes.length
  engine.play(
    [
      { part: 'mel', step: 0, len: 1, midi: 74, vel: 0.8 },
      { part: 'mel', step: 1, len: 1, midi: 76, vel: 0.8 },
    ],
    undefined,
    'answer',
  )
  const told = notes.slice(before)
  assert.equal(told.length, 2)
  assert.deepEqual(
    told.map((n) => [n.gesture, !!n.first]),
    [
      ['answer', true],
      ['answer', false],
    ],
  )
  assert.ok(told[1].at > told[0].at)
  engine.setOn(false)
})

test('what a note picked is worked out once, made again only when it no longer serves, and forgotten with the note', () => {
  const s = createStream()
  s.advance(0)
  for (let i = 0; i < 3; i++) s.note(note('fig', 0.1 + i * 0.1))
  s.advance(0.35)
  let made = 0
  const keep = keeper<{ n: number; wide: number }, number>(
    (hit, wide) => (made++, { n: hit.n, wide }),
    (kept, wide) => kept.wide >= wide,
  )
  const hits = heardBy(s, EARS.blade)
  assert.equal(hits.length, 3)
  const first = keep(hits, 1).map((k) => k.n)
  assert.deepEqual(
    first,
    hits.map((h) => h.n),
    'one for each note, in the order asked',
  )
  assert.equal(made, 3)
  keep(hits, 1)
  keep(hits, 1)
  assert.equal(made, 3, 'asked again, nothing is worked out again')
  keep(hits, 2)
  assert.equal(made, 6, 'it no longer serves, so each is made again')
  // The oldest note dies away and a new one sounds: one is forgotten, one made.
  s.note(note('fig', 0.6))
  s.advance(0.1 + EARS.blade.life + EARS.blade.late + 0.02)
  const later = heardBy(s, EARS.blade)
  assert.equal(later.length, 3)
  assert.notDeepEqual(
    later.map((h) => h.n),
    hits.map((h) => h.n),
  )
  keep(later, 2)
  assert.equal(made, 7)
  keep([], 2)
  keep(later, 2)
  assert.equal(made, 10, 'with no note asked about, everything is forgotten')
})

test('choosing once for a note picks exactly the things that asking every frame would', () => {
  const s = createStream()
  s.advance(0)
  s.note(note('fig', 0.1, { vel: 0.9, midi: 76 }))
  s.note(note('fig', 0.3, { vel: 0.5, midi: 64 }))
  s.advance(0.42)
  const ear = EARS.blade,
    hits = heardBy(s, ear),
    now = s.now()
  for (let seed = 1; seed < 4000; seed++) {
    const pitch = (seed % 17) / 16,
      asked = among(hits, now, ear, seed, pitch, sway, 1.5)
    // The same thing by the stored route: is it picked, how late is it, how far through.
    let stored = 0
    for (const hit of hits) {
      if (!picks(hit, seed, ear.share * 1.5, pitch)) continue
      const u = (now - hit.at - ear.late * chance(hit.n + 7919, seed)) / ear.life
      if (u <= 0 || u >= 1) continue
      const k = sway(u) * (0.55 + 0.45 * hit.vel)
      if (Math.abs(k) > Math.abs(stored)) stored = k
    }
    assert.equal(stored, asked)
  }
})

test('in a place that echoes an answer comes three times, each fainter, and the cave hears every part but the rain, footfalls too', () => {
  const peak = (from: number, to: number) => {
    let most = 0
    for (let u = from; u < to; u += 0.002) most = Math.max(most, echoed(u))
    return most
  }
  const first = peak(0, 0.3),
    second = peak(0.33, 0.63),
    third = peak(0.66, 0.96)
  assert.ok(first > 0.95)
  assert.ok(second < first && second > 0.5)
  assert.ok(third < second && third > 0.25)
  // Dark between the note and its first echo, and after the last.
  assert.ok(echoed(0.315) < 0.05)
  assert.equal(echoed(0), 0)
  assert.equal(echoed(1), 0)
  assert.deepEqual([...EARS.echo.parts].sort(), ['bass', 'fig', 'mel', 'pad', 'step'])
  // The last echo is still inside the time a struck note is remembered.
  assert.ok(EARS.echo.life + EARS.echo.late < STRUCK)
})
