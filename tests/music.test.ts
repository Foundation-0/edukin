import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LORE } from '../src/curiosity/lore'
import {
  BARS_IN_SECTION,
  composeBar,
  cycleFor,
  dropLevel,
  landing,
  rung,
  sounding,
  windLevel,
  type Bar,
  type Memory,
  type Note,
} from '../src/music/compose'
import { gesture, nextSafe, tuned, tunedOne } from '../src/music/gestures'
import {
  SEASON_TONIC,
  brightness,
  ease,
  keyOf,
  knownByTrust,
  levels,
  moodOf,
  nightOf,
  settingOf,
  singer,
  type Doing,
  type Mood,
  type Scene,
  type Singer,
} from '../src/music/mood'
import {
  COLOUR,
  MODES,
  PENT,
  STEPS,
  brightnessOf,
  contourOf,
  hz,
  inChord,
  inKey,
  midiOf,
  modeFor,
  pentPlace,
  pitch,
  scalePitches,
  seeded,
  snap,
  type Key,
} from '../src/music/theory'

const who = (id: keyof typeof LORE, known?: number): Singer => singer(id, LORE[id].sound, known)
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
  wind: 4.5,
  moon: 0,
  setting: 'open',
  seed: 4417,
}
const walking: Doing = { moving: 1, tension: 0, hush: 0, urgency: 0 }
const still: Doing = { moving: 0, tension: 0, hush: 0, urgency: 0 }

/** Writes `count` bars in a row, the way the engine does. */
function write(mood: Mood | ((bar: number) => Mood), count: number, seed = 4417): Bar[] {
  const out: Bar[] = []
  let mem: Memory | undefined
  for (let bar = 0; bar < count; bar++) {
    const b = composeBar(typeof mood === 'function' ? mood(bar) : mood, bar, seed, mem)
    mem = b.memory
    out.push(b)
  }
  return out
}
const part = (b: Bar, p: Note['part']) => b.notes.filter((n) => n.part === p)

/** A spread of moods: every scale, calm and windy, wet and dry, still and busy, alone and with a team. */
function manyMoods(): Mood[] {
  const out: Mood[] = []
  const rand = seeded(99)
  const teams: Singer[][] = [
    [],
    [who('pip')],
    [who('pip', 2)],
    [who('ember'), who('dew')],
    [who('volt'), who('stone'), who('luna'), who('pip')],
  ]
  for (const hour of [2, 5.2, 6, 11, 19, 20.4, 23]) {
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
      const scene: Scene = {
        ...day,
        hour,
        season,
        day: Math.floor(rand() * 400),
        cover: rand(),
        rain: rand() < 0.4 ? rand() * 8 : 0,
        fog: rand() < 0.15,
        thunder: rand() < 0.1,
        wind: rand() * 11,
        moon: rand(),
        setting: (['open', 'wood', 'water', 'high', 'cave', 'sky'] as const)[Math.floor(rand() * 6)],
        height: rand(),
      }
      const doing: Doing = {
        moving: rand(),
        tension: rand(),
        hush: rand() < 0.3 ? rand() : 0,
        urgency: rand() < 0.25 ? rand() : 0,
        rise: rand() * 2 - 1,
      }
      out.push(moodOf(scene, doing, teams[Math.floor(rand() * teams.length)]))
    }
  }
  return out
}

// ---------- pitch ----------

test('each scale differs from the next brighter one by a single note, raised a semitone', () => {
  for (let i = 0; i + 1 < MODES.length; i++) {
    const dark = STEPS[MODES[i]],
      bright = STEPS[MODES[i + 1]]
    const changed = dark.map((s, d) => bright[d] - s).filter((d) => d !== 0)
    assert.deepEqual(changed, [1], `${MODES[i]} to ${MODES[i + 1]}`)
  }
  assert.equal(modeFor(1), 'lydian')
  assert.equal(modeFor(0), 'ionian')
  assert.equal(modeFor(-3), 'aeolian')
  assert.equal(modeFor(-9), 'aeolian', 'held at the dark end')
  assert.equal(modeFor(5), 'lydian', 'held at the bright end')
  for (const m of MODES) assert.equal(modeFor(brightnessOf(m)), m)
})

test('the five safe notes of every scale have no semitone and no tritone between them', () => {
  for (const mode of MODES) {
    const notes = PENT[mode].map((d) => STEPS[mode][d])
    assert.equal(notes.length, 5)
    for (const a of notes)
      for (const b of notes) {
        const gap = (((a - b) % 12) + 12) % 12
        assert.ok(![1, 11, 6].includes(gap), `${mode}: ${a} against ${b}`)
      }
    assert.ok(!PENT[mode].includes(COLOUR[mode]), 'the telling note is not one of the five')
  }
})

test('the telling note of a scale is one that a neighbouring scale does not have', () => {
  MODES.forEach((mode, i) => {
    const d = COLOUR[mode]
    const differs = [MODES[i - 1], MODES[i + 1]]
      .filter(Boolean)
      .some((other) => STEPS[other][d] !== STEPS[mode][d])
    assert.ok(differs, mode)
  })
})

test('scale places count up and down through the octaves from the tonic', () => {
  const d: Key = { tonic: 2, mode: 'ionian' }
  assert.equal(pitch(d, 0), 62, 'D above middle C')
  assert.equal(pitch(d, 7), 74)
  assert.equal(pitch(d, -1), 61, 'the note under the tonic')
  assert.equal(pitch(d, 4, 3), 57, 'the fifth, an octave down')
  assert.equal(pitch({ tonic: 2, mode: 'lydian' }, 3), 68, 'the raised fourth')
  assert.equal(pentPlace('ionian', 5), 7, 'five safe notes make an octave')
  assert.equal(pentPlace('aeolian', -1), -1)
  assert.equal(Math.round(hz(69)), 440)
  assert.ok(Math.abs(midiOf(880) - 81) < 1e-9)
})

test('a sound is tuned to the nearest safe note, never more than a tone and a half away', () => {
  for (const mode of MODES)
    for (const tonic of [0, 2, 5, 7, 9]) {
      const key = { tonic, mode }
      const safe = new Set(scalePitches(key, 30, 110, true))
      let last = -Infinity
      for (let m = 40; m <= 100; m += 0.25) {
        const s = snap(key, m)
        assert.ok(safe.has(s), `${s} is a safe note of ${tonic} ${mode}`)
        assert.ok(Math.abs(s - m) <= 1.5 + 1e-9, `${m} moved to ${s}`)
        assert.ok(s >= last, 'a higher sound never comes out lower')
        assert.equal(snap(key, s), s, 'a safe note stays where it is')
        last = s
      }
    }
})

test('a kin’s call keeps its shape when it is turned into safe notes', () => {
  assert.deepEqual(contourOf(LORE.pip.sound.notes), [0, 1, 2, 3, 4], 'the Spriglet runs up five notes')
  for (const id of Object.keys(LORE) as (keyof typeof LORE)[]) {
    const notes = LORE[id].sound.notes,
      c = contourOf(notes)
    assert.equal(c.length, notes.length)
    for (let i = 1; i < notes.length; i++)
      assert.equal(
        Math.sign(c[i] - c[i - 1]),
        Math.sign(notes[i] - notes[i - 1]),
        `${id}: note ${i} rises or falls as in the call`,
      )
  }
})

// ---------- the mood ----------

test('the scale brightens a note at a time through the last hour of night and is brightest at sunrise', () => {
  const at = (hour: number, more: Partial<Scene> = {}) => brightness({ ...day, cover: 0.1, hour, ...more })
  assert.equal(at(2), -3, 'night is the darkest scale')
  let last = -3
  const seen = new Set<number>()
  for (let h = 4.5; h <= 5.5; h += 0.02) {
    const b = at(h)
    assert.ok(b >= last, 'it never darkens on the way to sunrise')
    seen.add((last = b))
  }
  assert.deepEqual([...seen], [-3, -2, -1, 0, 1], 'every scale is passed through, in order')
  assert.equal(at(6.5), 1, 'the hour after sunrise keeps the brightest scale')
  assert.equal(at(12), 0, 'the day is the plain major scale')
  assert.equal(at(19), -1, 'the last light is one note darker')
  assert.equal(at(20.1), -2)
  assert.equal(at(21.5), -3)
})

test('cloud, rain and fog each take a note of brightness away, and a bright Moon gives one back', () => {
  const noon = { ...day, hour: 12, cover: 0.1 }
  assert.equal(brightness({ ...noon, cover: 0.95 }), -1)
  assert.equal(brightness({ ...noon, cover: 0.95, rain: 2 }), -2)
  assert.equal(brightness({ ...noon, cover: 0.95, rain: 2, fog: true }), -3)
  const night = { ...day, hour: 1, cover: 0.1 }
  assert.equal(brightness({ ...night, moon: 0.9 }), -2, 'a clear moonlit night')
  assert.equal(brightness({ ...night, moon: 0.9, cover: 0.9 }), -3, 'the Moon behind cloud changes nothing')
  assert.equal(brightness({ ...night, moon: 0.2 }), -3, 'a thin Moon changes nothing')
  for (let hour = 0; hour < 24; hour += 0.1)
    for (const more of [{}, { rain: 5, fog: true, cover: 1 }, { moon: 1 }]) {
      const b = brightness({ ...day, hour, ...more })
      assert.ok(b >= -3 && b <= 1 && Number.isInteger(b))
    }
})

test('each season has its tonic, each day stays near it, and the musical day starts an hour before sunrise', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
    const near = [0, 7, 5].map((s) => (SEASON_TONIC[season] + s) % 12)
    const seen = new Set<number>()
    for (let d = 0; d < 60; d++) {
      const k = keyOf({ ...day, season, day: d })
      assert.ok(near.includes(k.tonic), `${season} day ${d}: ${k.tonic}`)
      seen.add(k.tonic)
    }
    assert.equal(seen.size, 3, `${season} uses its tonic and both neighbours`)
  }
  for (let d = 10; d < 40; d++) {
    const evening = keyOf({ ...day, day: d, hour: 23 }).tonic
    assert.equal(keyOf({ ...day, day: d + 1, hour: 2 }).tonic, evening, 'midnight changes nothing')
    assert.equal(keyOf({ ...day, day: d + 1, hour: 4.4 }).tonic, evening, 'nor the small hours')
  }
  let changed = 0
  for (let d = 10; d < 40; d++)
    if (keyOf({ ...day, day: d, hour: 4.4 }).tonic !== keyOf({ ...day, day: d, hour: 4.6 }).tonic) changed++
  assert.ok(changed > 5, 'the tonic moves when the scale begins to brighten')
  assert.notDeepEqual(
    Array.from({ length: 30 }, (_, d) => keyOf({ ...day, day: d, seed: 1 }).tonic),
    Array.from({ length: 30 }, (_, d) => keyOf({ ...day, day: d, seed: 2 }).tonic),
    'another save has other days',
  )
})

test('walking brings the music in and standing still thins it out', () => {
  const pip = [who('pip')]
  const walk = moodOf(day, walking, pip),
    stand = moodOf(day, still, pip)
  assert.ok(walk.energy > stand.energy + 0.4)
  assert.ok(walk.tempo > stand.tempo)
  assert.equal(levels(stand).bass, 0, 'no bass for someone standing still')
  assert.ok(levels(walk).bass > 0.9)
  assert.ok(levels(stand).pad > levels(walk).pad, 'the held chord comes forward when little else is going on')
  assert.ok(walk.swing > 0.5 && walk.swing < 0.62, 'a daytime walk has a lilt')
  assert.equal(moodOf(day, { ...walking, urgency: 1 }, pip).swing, 0.5, 'a battle is even')
})

test('there is no tune until a kin trusts the player, and a hush takes the tune and the bass away', () => {
  assert.equal(levels(moodOf(day, walking, [])).mel, 0)
  assert.equal(levels(moodOf(day, walking, [who('pip')])).mel, 1)
  const hushed = levels(moodOf(day, { ...walking, hush: 1 }, [who('pip')]))
  assert.ok(hushed.mel < 0.2 && hushed.bass === 0 && hushed.pad > 0.2)
})

test('the place and the weather shape the mood', () => {
  const cave = moodOf({ ...day, setting: 'cave', rain: 5, wind: 8 }, still)
  assert.equal(cave.rain, 0, 'no rain falls in a cave')
  assert.ok(cave.wind < 0.15, 'and almost no wind reaches it')
  assert.ok(cave.space > 0.8 && cave.lift === -1, 'it echoes, and the figure is low')
  assert.equal(cave.stars, 0)
  assert.equal(moodOf({ ...day, setting: 'high' }, still).lift, 1)
  assert.ok(moodOf({ ...day, setting: 'water' }, still).flow)
  assert.equal(moodOf({ ...day, setting: 'sky', height: 0.2 }, still).lift, 0)
  assert.equal(
    moodOf({ ...day, setting: 'sky', height: 0.9 }, still).lift,
    1,
    'high in the sky the figure rises',
  )
  const gale = moodOf({ ...day, wind: 30 }, still)
  assert.equal(gale.wind, 1)
  assert.ok(moodOf({ ...day, wind: 2 }, still).wind < moodOf({ ...day, wind: 6 }, still).wind)
  assert.ok(moodOf({ ...day, thunder: true }, still).tension >= 0.7, 'thunder leaves the harmony unresolved')
  const night = moodOf({ ...day, hour: 1, cover: 0 }, still)
  assert.ok(night.night === 1 && night.stars === 1)
  assert.equal(moodOf({ ...day, hour: 1, cover: 1 }, still).stars, 0)
  assert.equal(nightOf({ ...day, hour: 12 }), 0)
  for (const m of manyMoods()) {
    assert.ok(m.tempo >= 58 && m.tempo <= 112, 'tempo ' + m.tempo)
    for (const k of [
      'energy',
      'wind',
      'rain',
      'night',
      'stars',
      'tension',
      'hush',
      'urgency',
      'space',
    ] as const)
      assert.ok(m[k] >= 0 && m[k] <= 1, `${k} ${m[k]}`)
    for (const v of Object.values(levels(m))) assert.ok(v >= 0 && v <= 1)
  }
})

test('a mood eases toward the next: the tempo by at most five beats a bar', () => {
  const calm = moodOf({ ...day, hour: 1 }, still),
    wild = moodOf(day, { ...walking, urgency: 1 }, [who('pip')])
  let m = calm
  const tempos = [m.tempo]
  for (let i = 0; i < 12; i++) tempos.push((m = ease(m, wild, 0.5)).tempo)
  for (let i = 1; i < tempos.length; i++) assert.ok(Math.abs(tempos[i] - tempos[i - 1]) <= 5)
  assert.equal(m.tempo, wild.tempo, 'it gets there')
  assert.ok(Math.abs(m.energy - wild.energy) < 0.01)
  assert.deepEqual(m.key, wild.key, 'the key is taken as it is')
  assert.equal(m.voices, wild.voices)
})

test('a shy kin’s call is learned a note at a time as it comes to trust the player', () => {
  const n = LORE.pip.sound.notes.length
  assert.equal(knownByTrust(0, n), 0)
  assert.equal(knownByTrust(0.19, n), 0)
  assert.equal(knownByTrust(0.2, n), 1)
  assert.equal(knownByTrust(0.5, n), 2)
  assert.equal(knownByTrust(0.99, n), n - 1, 'never the whole of it until it joins')
  assert.equal(knownByTrust(1, n), n)
  let last = 0
  for (let t = 0; t <= 1; t += 0.01) {
    const k = knownByTrust(t, n)
    assert.ok(k >= last)
    last = k
  }
  assert.equal(who('pip', 2).known, 2)
  assert.equal(who('pip').known, undefined)
  assert.equal(who('pip').gap, 1, 'the Spriglet sings in eighth notes')
  assert.equal(who('volt').gap, 0.5, 'the Zipfinch twice as fast')
  assert.equal(who('luna').gap, 3, 'the Horolune slowly')
  assert.ok(
    who('ember').centre < who('pip').centre && who('pip').centre < who('dew').centre,
    'each in its own range',
  )
})

// ---------- the composer ----------

test('the same inputs always give the same bar, and another save gives another tune', () => {
  const mood = moodOf(day, walking, [who('pip'), who('ember')])
  assert.deepEqual(write(mood, 24), write(mood, 24))
  assert.notDeepEqual(
    write(mood, 24, 1).map((b) => part(b, 'mel')),
    write(mood, 24, 2).map((b) => part(b, 'mel')),
  )
})

test('every note belongs to the scale, and the tune keeps to the safe notes but for the telling one', () => {
  for (const mood of manyMoods()) {
    for (const b of write(mood, 24, mood.tempo * 31)) {
      for (const n of b.notes) {
        assert.ok(inKey(b.key, n.midi), `${n.part} ${n.midi} in ${b.key.tonic} ${b.key.mode}`)
        assert.ok(n.step >= 0 && n.step < 8 && n.len > 0 && n.vel > 0 && n.vel <= 1)
      }
      const safe = PENT[b.key.mode].map((d) => STEPS[b.key.mode][d])
      const tell = STEPS[b.key.mode][COLOUR[b.key.mode]]
      for (const n of part(b, 'mel')) {
        const pc = (((n.midi - b.key.tonic) % 12) + 12) % 12
        assert.ok(safe.includes(pc) || pc === tell, `tune note ${n.midi} in ${b.key.mode}`)
      }
    }
  }
})

test('each part keeps to its own range', () => {
  for (const mood of manyMoods()) {
    for (const b of write(mood, 16, 7)) {
      for (const n of part(b, 'bass')) assert.ok(n.midi >= 35 && n.midi <= 55, 'bass ' + n.midi)
      for (const n of part(b, 'pad')) assert.ok(n.midi >= 43 && n.midi <= 81, 'pad ' + n.midi)
      for (const n of part(b, 'fig')) assert.ok(n.midi >= 36 && n.midi <= 84, 'figure ' + n.midi)
      for (const n of part(b, 'spark')) assert.ok(n.midi >= 84 && n.midi <= 100, 'spark ' + n.midi)
      for (const n of part(b, 'mel')) {
        const v = mood.voices.find((s) => s.id === n.singer)
        assert.ok(v, 'a tune note has a singer on the team')
        assert.ok(
          n.midi >= v.centre - 9 && n.midi <= v.centre + 14,
          `${v.id} sings ${n.midi} around ${v.centre}`,
        )
      }
    }
  }
})

test('chords change every two bars, start each section at home, and are never a diminished chord', () => {
  for (const mode of MODES) {
    const key = { tonic: 2, mode }
    for (let seed = 0; seed < 40; seed++) {
      const cycle = cycleFor(mode, seeded(seed))
      assert.equal(cycle.length, 4)
      assert.equal(cycle[0], 0)
      assert.notEqual(cycle[3], 0, 'the last chord leads home, it is not home')
      for (const d of cycle) {
        const [r, t, f] = [d, d + 2, d + 4].map((p) => pitch(key, p))
        assert.ok([3, 4].includes(t - r) && f - r === 7, `${mode} chord on ${d}`)
      }
    }
  }
  const bars = write(moodOf(day, walking, [who('pip')]), 32)
  bars.forEach((b, i) => {
    if (i % 2) assert.deepEqual(b.chord, bars[i - 1].chord, 'a chord lasts two bars')
    if (i % BARS_IN_SECTION === 0) assert.equal(b.chord.degree, 0, 'a section starts at home')
  })
})

test('the held chord and the bass are made of the chord’s own notes', () => {
  for (const mood of manyMoods()) {
    for (const b of write(mood, 16, 11)) {
      const places = (midi: number) =>
        [...Array(40).keys()].map((p) => p - 14).filter((p) => (pitch(b.key, p) - midi) % 12 === 0)
      for (const n of part(b, 'pad')) {
        const ok = places(n.midi).some(
          (p) => inChord(b.chord.degree, p) || (b.chord.sus && (((p - b.chord.degree) % 7) + 7) % 7 === 3),
        )
        assert.ok(ok, `pad ${n.midi} on chord ${b.chord.degree}`)
      }
      for (const n of part(b, 'bass').filter((n) => n.step < 7))
        assert.ok(
          places(n.midi).some((p) => inChord(b.chord.degree, p)),
          `bass ${n.midi} on chord ${b.chord.degree}`,
        )
    }
  }
})

test('something unanswered holds the third back, and coming home puts it right', () => {
  const tense = moodOf(day, { ...walking, tension: 0.9 }, [who('pip')])
  const bars = write(tense, 8)
  for (const b of bars) assert.ok(b.chord.sus)
  assert.equal(rung({ degree: 0, sus: true }, 1), 3, 'the fourth stands where the third would')
  assert.equal(rung({ degree: 0, sus: false }, 1), 2)
  assert.equal(rung({ degree: 4, sus: false }, 3), 11, 'the ladder goes on up through the octave')
  const home = composeBar(tense, 5, 4417, bars[4].memory, { home: true })
  assert.deepEqual(home.chord, { degree: 0, sus: false })
  const third = pitch(home.key, 2) % 12
  assert.ok(
    sounding(home.notes, { wind: 1, drops: 0 }).some((n) => n.part === 'fig' && n.midi % 12 === third),
    'the third is heard again',
  )
})

test('the wind plays the figure: calm air leaves a note or two, a strong breeze fills every step', () => {
  const mood = (wind: number) => moodOf({ ...day, wind }, walking)
  const count = (wind: number, gust: number) => {
    const m = mood(wind)
    return (
      write(m, 16).reduce(
        (sum, b) => sum + sounding(part(b, 'fig'), { wind: windLevel(m, gust), drops: 0 }).length,
        0,
      ) / 16
    )
  }
  assert.ok(count(0.3, 0.2) <= 1.5, 'calm: ' + count(0.3, 0.2))
  assert.ok(count(4.5, 0.5) >= 3 && count(4.5, 0.5) <= 6, 'a breeze: ' + count(4.5, 0.5))
  assert.ok(count(9, 1) >= 9, 'a strong wind and a gust: ' + count(9, 1))
  let last = 0
  for (let w = 0; w <= 10; w += 0.5) {
    const c = count(w, 0.5)
    assert.ok(c >= last, 'more wind never means fewer notes')
    last = c
  }
  assert.ok(count(5, 1) > count(5, 0), 'a gust fills the figure in')
  const m = mood(5)
  assert.ok(windLevel(m, 1) > windLevel(m, 0))
  for (const b of write(m, 8))
    for (const n of part(b, 'fig')) assert.ok(n.gate !== undefined && n.gate > 0 && n.gate < 1)
})

test('rain plays the high notes, a clear night has a few for the stars, and a dry day has none', () => {
  const per = (m: Mood) =>
    write(m, 200).reduce(
      (sum, b) => sum + sounding(part(b, 'spark'), { wind: 0, drops: dropLevel(m) }).length,
      0,
    ) / 200
  const dry = moodOf(day, still),
    drizzle = moodOf({ ...day, rain: 1, cover: 0.9 }, still),
    pour = moodOf({ ...day, rain: 6, cover: 1 }, still),
    stars = moodOf({ ...day, hour: 1, cover: 0 }, still),
    overcast = moodOf({ ...day, hour: 1, cover: 1 }, still)
  assert.equal(per(dry), 0)
  assert.ok(per(drizzle) > 0.5 && per(drizzle) < per(pour), `${per(drizzle)} then ${per(pour)}`)
  assert.ok(per(pour) > 3 && per(pour) < 6)
  assert.ok(per(stars) > 0.3 && per(stars) < 1.5, 'stars: ' + per(stars))
  assert.equal(per(overcast), 0, 'no stars through cloud')
})

test('with no kin there is no tune at all', () => {
  for (const b of write(moodOf(day, walking, []), 48)) assert.equal(part(b, 'mel').length, 0)
})

test('a companion sings in phrases and then rests, more often when the player is walking', () => {
  const bars = (doing: Doing) => write(moodOf(day, doing, [who('pip')]), 64)
  const sung = (bs: Bar[]) => bs.filter((b) => part(b, 'mel').length).length
  const walk = bars(walking),
    stand = bars(still)
  assert.ok(sung(walk) >= 30 && sung(walk) <= 56, 'walking: ' + sung(walk))
  assert.ok(sung(stand) >= 12 && sung(stand) < sung(walk), 'still: ' + sung(stand))
  assert.ok(64 - sung(walk) >= 8, 'there are bars of rest even on a walk')
  for (const b of walk) assert.ok(part(b, 'mel').length <= 9, 'never a crowd of notes')
})

test('the lead’s own call comes back plainly, again and again', () => {
  const bars = write(moodOf(day, walking, [who('pip')]), 64)
  // The Spriglet's call is five notes running up. Count the bars where the tune does exactly that.
  const runs = bars.filter((b, i) => {
    const line = [...part(b, 'mel'), ...part(bars[i + 1] ?? b, 'mel').filter((n) => n.step < 2)].map(
      (n) => n.midi,
    )
    let best = 1,
      run = 1
    for (let k = 1; k < line.length; k++) {
      run = line[k] > line[k - 1] ? run + 1 : 1
      best = Math.max(best, run)
    }
    return best >= 5
  })
  assert.ok(runs.length >= 4, 'heard ' + runs.length + ' times in 64 bars')
})

test('an answer comes to rest on a note of the chord under it', () => {
  let answers = 0
  for (const seed of [1, 2, 3, 4, 5]) {
    const mood = moodOf(day, walking, [who('stone')])
    const bars = write(mood, 48, seed)
    bars.forEach((b, i) => {
      const before = bars[i - 1]
      if (!before || before.memory.answer === undefined) return
      const line = part(b, 'mel')
      if (!line.length) return
      answers++
      const end = line[line.length - 1]
      const places = [...Array(40).keys()]
        .map((p) => p - 14)
        .filter((p) => (pitch(b.key, p) - end.midi) % 12 === 0)
      assert.ok(
        places.some((p) => inChord(b.chord.degree, p)),
        `bar ${i} ends on ${end.midi} over chord ${b.chord.degree}`,
      )
      assert.ok(end.len >= 3, 'and is held')
    })
  }
  assert.ok(answers > 20)
  assert.equal(landing('ionian', 0, 3), 3, 'the fifth is already a note of the home chord')
  assert.equal(landing('ionian', 0, 1), 0, 'the second moves to the nearest safe note that is in the chord')
})

test('a shy kin sings only the notes it has dared, once, and then is quiet for a long while', () => {
  for (const known of [0, 1, 2, 3, 4]) {
    const bars = write(moodOf(day, { ...still, hush: 0.4 }, [who('pip', known)]), 64)
    const sung = bars.filter((b) => part(b, 'mel').length)
    for (const b of sung) assert.equal(part(b, 'mel').length, known)
    if (known === 0) assert.equal(sung.length, 0)
    else assert.ok(sung.length >= 6 && sung.length <= 13, `${known} notes: ${sung.length} times`)
    for (const b of bars) assert.equal(b.memory.answer, undefined, 'it never goes on to an answer')
  }
})

test('with others on the team, one of them sometimes answers in its own voice', () => {
  const bars = write(moodOf(day, walking, [who('pip'), who('ember'), who('dew')]), 96)
  const by = new Map<string, number>()
  for (const b of bars) for (const n of part(b, 'mel')) by.set(n.singer!, (by.get(n.singer!) ?? 0) + 1)
  assert.ok((by.get('pip') ?? 0) > (by.get('ember') ?? 0) + (by.get('dew') ?? 0), 'the lead sings most')
  assert.ok((by.get('ember') ?? 0) > 0 || (by.get('dew') ?? 0) > 0, 'but not alone')
  const low = bars.flatMap((b) => part(b, 'mel')).filter((n) => n.singer === 'ember')
  for (const n of low) assert.ok(n.midi < 65, 'the Cindrift answers low')
})

test('a battle brings a pulse and a bass on every beat', () => {
  const bars = write(moodOf(day, { ...walking, urgency: 1 }, [who('pip')]), 8)
  for (const b of bars) {
    assert.deepEqual(
      part(b, 'tick').map((n) => n.step),
      [1, 3, 5, 7],
    )
    assert.equal(part(b, 'bass').length, 4)
  }
  for (const b of write(moodOf(day, walking, [who('pip')]), 8)) assert.equal(part(b, 'tick').length, 0)
})

test('a new scale waits for a chord to change and for the old one to have had four bars', () => {
  const dawn = moodOf({ ...day, hour: 6 }, walking),
    noon = moodOf({ ...day, hour: 12 }, walking)
  assert.notEqual(dawn.key.mode, noon.key.mode)
  assert.equal(dawn.key.tonic, noon.key.tonic)
  // The light flickers between the two every bar. The music must not.
  const bars = write((bar) => (bar % 2 ? noon : dawn), 40)
  let held = 0
  bars.forEach((b, i) => {
    const changed = i > 0 && b.key.mode !== bars[i - 1].key.mode
    if (changed) {
      assert.equal(i % 2, 0, 'only where a chord changes')
      assert.ok(held >= 4, 'after ' + held + ' bars')
      held = 0
    }
    held++
  })
  // A change that stays is taken up within a section.
  const turned = write((bar) => (bar < 9 ? dawn : noon), 24)
  assert.equal(turned[8].key.mode, dawn.key.mode)
  assert.ok(turned.slice(9, 17).some((b) => b.key.mode === noon.key.mode))
})

test('a new tonic waits for the start of a section', () => {
  const a = moodOf({ ...day, day: 1 }, walking)
  let b = a
  for (let d = 2; b.key.tonic === a.key.tonic; d++) b = moodOf({ ...day, day: d }, walking)
  const bars = write((bar) => (bar < 3 ? a : b), 24)
  const at = bars.findIndex((x) => x.key.tonic === b.key.tonic)
  assert.equal(at, BARS_IN_SECTION, 'it changed at bar ' + at)
  assert.equal(bars[at].chord.degree, 0, 'and starts at home in the new key')
})

test('asked to, the lead sings its call at once, whatever it was doing', () => {
  const mood = moodOf(day, still, [who('pip')])
  const bars = write(mood, 6)
  const resting = bars.findIndex((b, i) => i > 0 && !part(b, 'mel').length && !bars[i - 1].memory.answer)
  assert.ok(resting > 0)
  const now = composeBar(mood, resting, 4417, bars[resting - 1].memory, { say: true })
  const line = part(now, 'mel').map((n) => n.midi)
  assert.ok(line.length >= 4)
  for (let i = 1; i < line.length; i++) assert.ok(line[i] > line[i - 1], 'the Spriglet’s rising call')
})

// ---------- gestures and tuning ----------

test('a sound made by hand is tuned to the key and keeps its shape', () => {
  for (const mode of MODES) {
    const key = { tonic: 7, mode }
    const safe = new Set(scalePitches(key, 20, 120, true))
    for (const run of [
      [520, 660],
      [440, 660, 880, 1320],
      [392, 494, 587, 784, 988],
      [350, 272],
      [640, 452, 320],
      [256, 128, 96],
      [600, 600, 610, 590],
    ]) {
      const out = tuned(key, run)
      assert.equal(out.length, run.length)
      out.forEach((f, i) => {
        assert.ok(safe.has(Math.round(midiOf(f))), `${f} Hz in ${mode}`)
        if (i)
          assert.equal(
            Math.sign(Math.round(midiOf(f)) - Math.round(midiOf(out[i - 1]))),
            Math.sign(Math.round((run[i] - run[i - 1]) / 15)),
            `${run} note ${i}`,
          )
      })
    }
    for (const id of Object.keys(LORE) as (keyof typeof LORE)[]) {
      const notes = LORE[id].sound.notes,
        out = tuned(key, notes)
      for (let i = 1; i < notes.length; i++)
        assert.equal(
          Math.sign(out[i] - out[i - 1]),
          Math.sign(notes[i] - notes[i - 1]),
          `${id} keeps its call`,
        )
    }
    assert.ok(safe.has(Math.round(midiOf(tunedOne(key, 1000)))))
    assert.equal(nextSafe(key, 67, 1) > 67, true)
    assert.equal(nextSafe(key, 67, -1) < 67, true)
  }
})

test('a question rises and stops short of home, and an answer comes down onto the tonic', () => {
  for (const mode of MODES)
    for (const tonic of [0, 2, 7]) {
      const h = { key: { tonic, mode }, chord: { degree: 0, sus: false } }
      const q = gesture('question', h).map((n) => n.midi)
      assert.ok(q[0] < q[1] && q[1] < q[2], 'it rises')
      assert.equal((q[2] - tonic) % 12, 2, 'and ends on the second note of the scale')
      const a = gesture('answer', h)
        .filter((n) => n.part === 'spark')
        .map((n) => n.midi)
      assert.ok(a[0] > a[1] && a[1] > a[2], 'it falls')
      assert.equal((a[2] - tonic) % 12, 0, 'onto the tonic')
      for (const id of ['first', 'question', 'answer', 'puff', 'settle'] as const)
        for (const n of gesture(id, h)) assert.ok(inKey(h.key, n.midi), `${id} ${n.midi} in ${mode}`)
      const up = gesture('puff', h).map((n) => n.midi)
      for (let i = 1; i < up.length; i++) assert.ok(up[i] > up[i - 1], 'the seeds go up')
    }
})

test('a kin’s gestures are in its own voice: its call, the part it knows, and its flight', () => {
  const h = { key: { tonic: 2, mode: 'ionian' as const }, chord: { degree: 0, sus: false } }
  const whole = gesture('call', h, who('pip'))
  assert.equal(whole.length, 5)
  for (let i = 1; i < whole.length; i++)
    assert.ok(whole[i].midi > whole[i - 1].midi && whole[i].step > whole[i - 1].step)
  assert.ok(whole.every((n) => n.singer === 'pip' && n.part === 'mel'))
  assert.equal(gesture('call', h, who('pip', 2)).length, 2, 'only the notes it has dared')
  assert.deepEqual(
    gesture('call', h, who('pip', 2)).map((n) => n.midi),
    whole.slice(0, 2).map((n) => n.midi),
    'and they are the first notes of the whole call',
  )
  const bolt = gesture('bolt', h, who('pip', 1)).map((n) => n.midi)
  assert.ok(bolt[0] > bolt[1] && bolt[1] > bolt[2], 'it falls away')
  const friend = gesture('friend', h, who('pip', 4))
  const own = friend.filter((n) => n.part === 'mel')
  assert.equal(own.length, 10, 'the whole call twice, even if it had been only partly known')
  assert.ok(
    friend.some((n) => n.part === 'spark') && friend.some((n) => n.part === 'pad'),
    'with a second voice and the chord',
  )
  for (const n of friend) assert.ok(inKey(h.key, n.midi))
  assert.deepEqual(gesture('call', h), [], 'nobody to sing it')
})

test('a place has a kind, and open ground by the river counts as water', () => {
  assert.equal(settingOf('old-wood'), 'wood')
  assert.equal(settingOf('echo-cave'), 'cave')
  assert.equal(settingOf('ridge-summit'), 'high')
  assert.equal(settingOf('reed-pond'), 'water')
  assert.equal(settingOf('sunleaf-meadow'), 'open')
  assert.equal(settingOf('sunleaf-meadow', 40), 'water')
  // A wood by the river is still a wood, and a place the music has not heard of is open ground.
  assert.equal(settingOf('old-wood', 10), 'wood')
  assert.equal(settingOf('somewhere-new'), 'open')
})

test('a mood made from broken numbers is still one the music can play', () => {
  const broken = [NaN, Infinity, -Infinity, undefined as unknown as number]
  for (const bad of broken) {
    const scenes: Scene[] = [
      { ...day, hour: bad },
      { ...day, sunrise: bad, sunset: bad },
      { ...day, day: bad, seed: bad },
      { ...day, cover: bad, rain: bad, wind: bad, moon: bad, height: bad },
    ]
    const doings: Doing[] = [
      { moving: bad, tension: bad, hush: bad, urgency: bad, rise: bad },
      { moving: 1, tension: 0, hush: 0, urgency: 0 },
    ]
    for (const scene of scenes)
      for (const doing of doings) {
        const m = moodOf(scene, doing, [who('pip')])
        assert.ok(m.tempo >= 58 && m.tempo <= 112, `tempo ${m.tempo}`)
        assert.ok(m.swing >= 0.5 && m.swing < 0.75, `swing ${m.swing}`)
        assert.ok(MODES.includes(m.key.mode), `scale ${m.key.mode}`)
        assert.ok(
          Number.isInteger(m.key.tonic) && m.key.tonic >= 0 && m.key.tonic < 12,
          `tonic ${m.key.tonic}`,
        )
        for (const v of [m.energy, m.wind, m.rain, m.night, m.stars, m.tension, m.hush, m.urgency, m.space])
          assert.ok(v >= 0 && v <= 1, `a level out of range: ${v}`)
        assert.ok(m.rise >= -1 && m.rise <= 1 && Number.isInteger(m.lift))
        // And the composer writes a bar from it: whole notes, in range.
        const bar = composeBar(m, 0, 7)
        for (const n of bar.notes)
          assert.ok(Number.isInteger(n.midi) && n.midi > 20 && n.midi < 110 && n.vel >= 0)
      }
  }
})
