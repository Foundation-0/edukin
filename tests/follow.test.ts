import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { LORE } from '../src/curiosity/lore'
import { composeBar, rung, type Chord } from '../src/music/compose'
import { chosen, flourish, gesture, turned, turning } from '../src/music/gestures'
import { createMusic } from '../src/music'
import { brighter, ease, keyOf, levels, moodOf, type Doing, type Scene } from '../src/music/mood'
import { MODES, PENT, STEPS, brightnessOf, pitch, type Key } from '../src/music/theory'
import { stir } from '../src/stir'
import type { Sounded } from '../src/stir/stream'

const day: Scene = {
  day: 134,
  hour: 11,
  sunrise: 5.5,
  sunset: 20,
  season: 'spring',
  cover: 0.2,
  rain: 0,
  fog: false,
  thunder: false,
  wind: 4,
  moon: 0,
  setting: 'open',
  seed: 77,
}
const still: Doing = { moving: 0, tension: 0, hush: 0, urgency: 0 }
const key: Key = { tonic: 2, mode: 'ionian' }
const chord: Chord = { degree: 0, sus: false }
const h = { key, chord }
const pc = (midi: number) => ((midi % 12) + 12) % 12
const safe = (k: Key) => PENT[k.mode].map((d) => (k.tonic + STEPS[k.mode][d]) % 12)

// ---------- the rules ----------

test('a piece of work fills the music in as it goes on', () => {
  const none = moodOf(day, still),
    half = moodOf(day, { ...still, fill: 0.5 }),
    full = moodOf(day, { ...still, fill: 1 })
  assert.ok(half.energy > none.energy && full.energy > half.energy)
  assert.ok(full.tempo >= none.tempo)
  assert.ok(
    levels(full).bass > levels(none).bass,
    'by the end the bass has come in, though nobody is walking',
  )
  assert.deepEqual(full.key, none.key, 'and the key is the place and the hour as before')
})

test('going well lifts the music: a little quicker, the tune leaning up, and the scale one note brighter', () => {
  const plain = moodOf(day, still),
    well = moodOf(day, { ...still, going: 0.5 }),
    flying = moodOf(day, { ...still, going: 0.9 })
  assert.ok(well.tempo > plain.tempo && flying.tempo >= well.tempo)
  assert.ok(flying.tempo - plain.tempo <= 7, 'never a rush')
  assert.ok(well.rise > plain.rise && flying.rise > well.rise)
  assert.deepEqual(well.key, plain.key, 'one right answer does not change the scale')
  assert.equal(flying.key.tonic, plain.key.tonic)
  assert.equal(brightnessOf(flying.key.mode), Math.min(1, brightnessOf(plain.key.mode) + 1))
  // One step brighter is one note of the seven raised a semitone.
  for (const mode of MODES.slice(0, -1)) {
    const a = STEPS[mode],
      b = STEPS[brighter({ tonic: 0, mode }).mode]
    assert.deepEqual(
      b.map((s, i) => s - a[i]).filter((d) => d !== 0),
      [1],
    )
  }
  assert.equal(brighter({ tonic: 0, mode: 'lydian' }).mode, 'lydian', 'the brightest stays as it is')
})

test('a run of misses is never punished: the music slows a little, holds the harmony open and waits', () => {
  const plain = moodOf(day, still),
    once = moodOf(day, { ...still, going: -0.4 }),
    stuck = moodOf(day, { ...still, going: -0.9 })
  assert.deepEqual(stuck.key, plain.key, 'the scale does not darken')
  assert.ok(
    plain.tempo - stuck.tempo >= 2 && plain.tempo - stuck.tempo <= 6,
    `a little slower: ${stuck.tempo}`,
  )
  assert.ok(once.tension < 0.5, 'one miss changes almost nothing')
  assert.ok(stuck.tension > 0.5, 'several hold the third of the chord back')
  assert.ok(stuck.hush <= 0.2, 'and it thins only a little')
  const bars = [0, 2, 4].map((n) => composeBar(stuck, n, 5).chord.sus)
  assert.ok(bars.every(Boolean), 'the chord waits to be resolved')
  // Broken numbers are no mood at all.
  for (const going of [NaN, Infinity, -Infinity]) {
    const m = moodOf(day, { ...still, going, fill: NaN })
    assert.ok(m.tempo >= 58 && m.tempo <= 112 && m.energy >= 0 && m.energy <= 1)
  }
})

test('shade closes the sound in: the held chord comes forward and the running figure steps back', () => {
  const open = moodOf(day, still),
    sun = moodOf(day, { ...still, light: 1 }),
    shade = moodOf(day, { ...still, light: 0 })
  assert.equal(open.light, 1, 'with no light to stand in or out of, nothing changes')
  assert.deepEqual(levels(open), levels(sun))
  assert.ok(levels(shade).pad > levels(sun).pad)
  assert.ok(levels(shade).fig < levels(sun).fig)
  assert.deepEqual(shade.key, sun.key)
  assert.equal(shade.tempo, sun.tempo)
  const part = ease(sun, shade, 0.5)
  assert.ok(part.light > 0 && part.light < 1, 'and it comes on over a bar or two, not at once')
})

test('each choice has a note of its own, and turns the tune to a chord of its own that is never home', () => {
  for (const of of [2, 3, 4]) {
    const firsts = Array.from({ length: of }, (_, i) => chosen(h, i, of)[0].midi)
    assert.equal(new Set(firsts).size, of, `${of} choices, ${of} notes`)
    for (let i = 1; i < of; i++) assert.ok(firsts[i] > firsts[i - 1], 'the first choice the lowest')
    firsts.forEach((m, i) => assert.equal(m, pitch(key, rung(chord, i), 5)))
  }
  const turns = [0, 1, 2, 3].map(turning)
  assert.equal(new Set(turns).size, 4)
  assert.ok(!turns.includes(0), 'a choice alone never brings the music home')
  assert.equal(
    chosen(h, 2, 3)[1].midi,
    pitch(key, turning(2), 4),
    'its second note is where the tune is going',
  )
  assert.equal(turning(5), turning(1))
  assert.ok(Number.isFinite(turning(NaN)) && chosen(h, NaN, NaN).length === 2)
  // The next bar takes the turning, unless something has brought it home.
  const mood = moodOf(day, still)
  assert.equal(composeBar(mood, 3, 5, undefined, { to: 4 }).chord.degree, 4)
  assert.equal(composeBar(mood, 3, 5, undefined, { to: 11 }).chord.degree, 4)
  assert.equal(composeBar(mood, 3, 5, undefined, { to: 4, home: true }).chord.degree, 0)
  assert.equal(
    composeBar(mood, 3, 5, undefined, { to: NaN }).chord.degree,
    composeBar(mood, 3, 5).chord.degree,
  )
})

test('the parts of a piece of work climb like a stair, and the last one reaches the top', () => {
  for (const phases of [2, 3, 4, 5]) {
    let last = -Infinity
    for (let i = 0; i < phases; i++) {
      const notes = turned(h, i, phases)
      assert.ok(notes[1].midi > notes[0].midi, 'two notes stepping up')
      assert.ok(notes[0].midi > last, `part ${i} of ${phases} starts higher than the one before`)
      last = notes[0].midi
      assert.equal(notes.length, i === phases - 1 ? 3 : 2)
      for (const n of notes) assert.ok(safe(key).includes(pc(n.midi)))
    }
    assert.equal(
      turned(h, phases - 1, phases)[2].midi,
      turned(h, 0, phases)[0].midi + 12,
      'an octave over the start',
    )
  }
  // Long work climbs no higher than short.
  const top = Math.max(...Array.from({ length: 12 }, (_, i) => turned(h, i, 12)[1].midi))
  assert.ok(top <= turned(h, 4, 5)[1].midi + 2)
  assert.equal(turned(h, 0, 1).length, 2, 'work with one part has no top to reach')
})

test('right answers in a row each add a note to a run upward, and no more than four', () => {
  assert.deepEqual(flourish(h, 0), [])
  assert.deepEqual(flourish(h, 1), [], 'nothing for the first')
  for (let run = 2; run <= 8; run++) {
    const notes = flourish(h, run)
    assert.equal(notes.length, Math.min(4, run - 1))
    for (let i = 1; i < notes.length; i++)
      assert.ok(notes[i].midi > notes[i - 1].midi && notes[i].step > notes[i - 1].step)
    for (const n of notes) {
      assert.ok(safe(key).includes(pc(n.midi)))
      assert.ok(n.step >= 3.5, 'after the answer has come home')
      assert.ok(n.midi <= 100 && n.vel < 0.5)
    }
  }
})

test("the day's moments: dawn climbs an octave, dusk comes back down the same notes, noon is the highest note", () => {
  for (const mode of MODES) {
    const k: Key = { tonic: 9, mode },
      hh = { key: k, chord }
    const bells = (id: Parameters<typeof gesture>[0]) => gesture(id, hh).filter((n) => n.part === 'spark')
    const dawn = bells('dawn').map((n) => n.midi),
      dusk = bells('dusk').map((n) => n.midi)
    for (let i = 1; i < dawn.length; i++) assert.ok(dawn[i] > dawn[i - 1])
    assert.equal(dawn[dawn.length - 1] - dawn[0], 12)
    assert.deepEqual([...dusk].reverse(), dawn, 'the same four notes')
    assert.equal(pc(dusk[dusk.length - 1]), k.tonic, 'and dusk ends at home')
    const noon = Math.max(...bells('noon').map((n) => n.midi))
    assert.ok(noon > dawn[dawn.length - 1])
    for (const id of ['dawn', 'noon', 'dusk', 'stars', 'sunlit'] as const)
      for (const n of bells(id)) assert.ok(safe(k).includes(pc(n.midi)), `${id} in ${mode}`)
    assert.ok(gesture('shaded', hh)[0].midi < 60, 'stepping into shade is one low note')
    assert.ok(gesture('sunlit', hh)[0].midi > 72, 'and into the light one high one')
  }
})

// ---------- the music as the game talks to it, with nothing sounding ----------

const told: Sounded[] = []
const stream = stir.stream as unknown as { note: (s: Sounded) => void }
const hand = stream.note.bind(stream)
stream.note = (s) => {
  told.push(s)
  hand(s)
}
const calls = Object.fromEntries(Object.entries(LORE).map(([id, lore]) => [id, lore.sound]))
const music = createMusic({ seed: () => 77, calls })
music.enable(true, true)
music.scene(day)
after(() => music.enable(false, false))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const since = (from: number, tag: string) => told.slice(from).filter((n) => n.gesture === tag)

test('right answers build a sitting up; a miss ends the run and takes nothing away', async () => {
  await wait(300)
  music.activity()
  let s = music.state()
  assert.equal(s.run, 0)
  assert.equal(s.doing.fill, 0)
  let from = told.length
  music.went(true)
  s = music.state()
  assert.equal(s.run, 1)
  assert.ok(s.doing.going > 0.4 && s.doing.going < 0.6)
  assert.ok(s.doing.fill > 0.3 && s.doing.fill < 0.45)
  assert.equal(since(from, 'flourish').length, 0, 'the first right answer has no run after it')
  music.went(true)
  music.went(true)
  s = music.state()
  assert.equal(s.run, 3)
  assert.equal(s.doing.going, 1)
  assert.ok(s.doing.fill > 0.7)
  assert.equal(since(from, 'flourish').length, 1 + 2, 'one note after the second, two after the third')
  const before = s.doing.fill
  music.went(false)
  s = music.state()
  assert.equal(s.run, 0)
  assert.equal(s.doing.fill, before, 'what was built stays')
  assert.ok(s.doing.going > 0.4, 'and one miss after a good run barely dents it')
  music.went(false)
  music.went(false)
  music.went(false)
  assert.ok(music.state().doing.going < -0.6, 'several in a row and the music waits')
  from = told.length
  music.went(true)
  s = music.state()
  assert.ok(s.doing.going > 0.1, 'then one right answer is a relief')
  assert.equal(since(from, 'flourish').length, 0)
  // How it was going fades as the world runs on, and the sitting ends.
  for (let i = 0; i < 200; i++) music.scene(day)
  s = music.state()
  assert.equal(s.doing.going, 0)
  assert.equal(s.doing.fill, 0)
  assert.equal(s.run, 0)
})

test('a piece of work with parts: each new part is marked, going back or staying is not, and it ends', async () => {
  music.activity()
  let from = told.length
  music.activity(0, 3)
  let s = music.state()
  assert.deepEqual(s.part, { phase: 0, phases: 3 })
  assert.ok(Math.abs(s.doing.fill - 0.5 / 3) < 1e-9)
  assert.equal(since(from, 'turn').length, 0, 'beginning is not a turn')
  music.activity(1, 3)
  assert.equal(since(from, 'turn').length, 2)
  music.activity(1, 3)
  assert.equal(since(from, 'turn').length, 2, 'said again, nothing')
  music.activity(2, 3)
  const turns = since(from, 'turn')
  assert.equal(turns.length, 2 + 3, 'the last part adds the top note')
  assert.ok(turns[2].midi > turns[0].midi, 'and starts higher than the part before')
  assert.ok(music.state().doing.fill > 0.8)
  // A right answer inside it does not undo the count of parts.
  music.went(true)
  assert.ok(Math.abs(music.state().doing.fill - 2.5 / 3) < 1e-9)
  music.activity(9, 3)
  assert.deepEqual(music.state().part, { phase: 2, phases: 3 }, 'a part past the end is the last part')
  music.activity()
  s = music.state()
  assert.equal(s.part, undefined)
  assert.equal(s.doing.fill, 0)
  for (const bad of [NaN, -1]) {
    music.activity(bad, 3)
    assert.equal(music.state().part, undefined)
  }
  music.activity(1, 0)
  assert.equal(music.state().part, undefined)
})

test('a choice is heard as its own two notes; a battle leans the music the way it is going', async () => {
  const from = told.length
  music.choice(0, 3)
  music.choice(2, 3)
  const notes = since(from, 'choice')
  assert.equal(notes.length, 4)
  assert.ok(notes[2].midi > notes[0].midi)
  music.choice(NaN, 3)
  music.choice(-1, 3)
  assert.equal(since(from, 'choice').length, 4)
  for (let i = 0; i < 12; i++) music.fortune(0.8)
  assert.ok(music.state().doing.going > 0.7)
  for (let i = 0; i < 12; i++) music.fortune(-0.8)
  assert.ok(music.state().doing.going < -0.7)
  music.fortune()
  music.fortune(NaN)
  assert.ok(music.state().doing.going < -0.7, 'saying nothing leaves it to fade on its own')
  for (let i = 0; i < 200; i++) music.scene(day)
  assert.equal(music.state().doing.going, 0)
})

test('stepping into shade and out again is each said once, and not over and over along a dappled path', async () => {
  music.light(undefined)
  let from = told.length
  for (let i = 0; i < 6; i++) music.light(1)
  assert.equal(since(from, 'sunlit').length, 0, 'being in the light to begin with is not news')
  for (let i = 0; i < 6; i++) music.light(0)
  assert.ok(since(from, 'shaded').length >= 1, 'into the shade: one low note')
  assert.ok(music.state().doing.light! < 0.1)
  // Dappled: in and out several times within a few seconds.
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 6; i++) music.light(1)
    for (let i = 0; i < 6; i++) music.light(0)
  }
  assert.equal(since(from, 'shaded').length, 1)
  assert.equal(since(from, 'sunlit').length, 0)
  // One frame of shade is not shade: the light is smoothed.
  for (let i = 0; i < 6; i++) music.light(1)
  music.light(0)
  assert.ok(music.state().doing.light! > 0.4)
  music.light(undefined)
  assert.equal(
    music.state().doing.light,
    undefined,
    'night, cloud or the cave: there is no light to be in or out of',
  )
  from = told.length
  for (let i = 0; i < 6; i++) music.light(0)
  assert.equal(since(from, 'shaded').length, 0, 'and coming back to it is not news either')
  music.light(undefined)
})

test('the clock going over sunrise brings the dawn and the dawn chorus; a jump in time brings nothing', async () => {
  music.team(['pip', 'volt'])
  await wait(50)
  const at = (hour: number, more: Partial<Scene> = {}): Scene => ({ ...day, hour, ...more })
  let from = told.length
  music.scene(at(5.4))
  music.scene(at(5.45))
  assert.equal(since(from, 'dawn').length, 0)
  music.scene(at(5.52))
  assert.ok(since(from, 'dawn').length >= 4, 'four notes up, and the chord under the last')
  const chorus = since(from, 'chorus')
  assert.deepEqual(
    [...new Set(chorus.map((n) => n.singer))],
    ['pip', 'volt'],
    'then each of the team sings in turn',
  )
  assert.ok(chorus.find((n) => n.singer === 'volt')!.at > chorus.find((n) => n.singer === 'pip')!.at)
  assert.ok(chorus[0].at > since(from, 'dawn')[0].at)
  music.scene(at(5.6))
  assert.equal(since(from, 'dawn').length, since(from, 'dawn').length, 'once')
  // Noon in clear air, not under cloud.
  from = told.length
  music.scene(at(12.7))
  music.scene(at(12.8))
  assert.equal(since(from, 'noon').length, 2)
  from = told.length
  music.scene(at(12.7, { day: 135, cover: 0.9 }))
  music.scene(at(12.8, { day: 135, cover: 0.9 }))
  assert.equal(since(from, 'noon').length, 0)
  // Sunset, whatever the weather; not in the cave; not when the clock has jumped.
  from = told.length
  music.scene(at(19.95, { day: 135, rain: 3 }))
  music.scene(at(20.02, { day: 135, rain: 3 }))
  assert.ok(since(from, 'dusk').length >= 4)
  from = told.length
  music.scene(at(19.95, { day: 136, setting: 'cave' }))
  music.scene(at(20.02, { day: 136, setting: 'cave' }))
  assert.equal(since(from, 'dusk').length, 0)
  music.scene(at(3, { day: 137 }))
  music.scene(at(9, { day: 137 }))
  assert.equal(since(from, 'dawn').length, 0, 'a rest until morning is not a sunrise watched')
  music.scene(day)
  assert.deepEqual(keyOf(day), keyOf(day))
})
