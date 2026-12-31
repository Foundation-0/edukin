import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AMBIENT_CEILING,
  ambientGains,
  chime,
  footsteps,
  motifSchedule,
  nextChirp,
  playMotif,
  resetAudioForTests,
  seededRandom,
  setAmbient,
  setSoundOn,
  soundOn,
} from '../src/audio'

test('motifSchedule spaces notes by gap and stops after decay', () => {
  const s = motifSchedule({ notes: [440, 660, 880], wave: 'sine', gap: 0.1, decay: 0.3 }, 2)
  assert.equal(s.length, 3)
  assert.deepEqual(s.map((n) => n.freq), [440, 660, 880])
  assert.ok(Math.abs(s[1].start - 2.1) < 1e-9 && Math.abs(s[2].start - 2.2) < 1e-9)
  for (const n of s) assert.ok(n.stop > n.start)
  assert.deepEqual(motifSchedule({ notes: [], wave: 'sine', gap: 0.1, decay: 0.3 }, 0), [])
})

test('ambientGains clamps, scales to quiet ceilings and mutes when sound is off', () => {
  const g = ambientGains({ dawnChorus: 2, rain: -1, river: 0.5, wind: NaN }, true)
  assert.equal(g.dawnChorus, AMBIENT_CEILING.dawnChorus)
  assert.equal(g.rain, 0)
  assert.equal(g.river, AMBIENT_CEILING.river * 0.5)
  assert.equal(g.wind, 0)
  const off = ambientGains({ dawnChorus: 1, rain: 1, river: 1, wind: 1 }, false)
  assert.deepEqual(Object.values(off), [0, 0, 0, 0])
  for (const v of Object.values(AMBIENT_CEILING)) assert.ok(v <= 0.1)
})

test('birdsong is seeded and stays in a bird-like range', () => {
  const a = seededRandom(5), b = seededRandom(5)
  for (let i = 0; i < 20; i++) assert.deepEqual(nextChirp(a), nextChirp(b))
  const r = seededRandom(9)
  for (let i = 0; i < 200; i++) {
    const c = nextChirp(r)
    assert.ok(c.from > 1500 && c.from < 6000 && c.to > 1500 && c.to < 6000)
    assert.ok(c.at > 0 && c.length > 0 && c.count >= 1)
  }
})

test('every audio function is a safe no-op without AudioContext', () => {
  resetAudioForTests()
  assert.equal(typeof (globalThis as { AudioContext?: unknown }).AudioContext, 'undefined')
  assert.doesNotThrow(() => chime('learn'))
  for (const noise of [undefined, 'rustle', 'crackle', 'bubble'] as const)
    assert.doesNotThrow(() => playMotif({ notes: [300, 400], wave: 'triangle', gap: 0.1, decay: 0.2, noise }))
  assert.doesNotThrow(() => setAmbient({ dawnChorus: 1, rain: 1, river: 1, wind: 1 }))
  assert.doesNotThrow(() => setAmbient({ dawnChorus: 0, rain: 0, river: 0, wind: 0 }))
})

test('sound toggle', () => {
  resetAudioForTests()
  assert.equal(soundOn(), true)
  setSoundOn(false)
  assert.equal(soundOn(), false)
  assert.doesNotThrow(() => chime())
  setSoundOn(true)
  assert.equal(soundOn(), true)
})

test('no sound path creates the AudioContext before the first gesture', async () => {
  const { noteGesture, audioUnlocked } = await import('../src/audio')
  let made = 0
  const g = globalThis as unknown as { AudioContext?: unknown }
  class Fake {
    state = 'running'
    currentTime = 0
    sampleRate = 8000
    destination = {}
    constructor() {
      made++
    }
    resume() {
      return Promise.resolve()
    }
    createBuffer(_c: number, len: number) {
      return { sampleRate: 8000, getChannelData: () => new Float32Array(len) }
    }
    createOscillator() {
      return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }
    }
    createGain() {
      return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {} }
    }
    createBufferSource() {
      return { connect() {}, start() {}, stop() {}, buffer: null, loop: false }
    }
    createBiquadFilter() {
      return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} }
    }
  }
  g.AudioContext = Fake
  try {
    resetAudioForTests()
    assert.equal(audioUnlocked(), false)
    chime('learn')
    playMotif({ notes: [300], wave: 'sine', gap: 0.1, decay: 0.2, noise: 'bubble' })
    setAmbient({ dawnChorus: 1, rain: 1, river: 1, wind: 1 })
    assert.equal(made, 0)
    noteGesture()
    assert.equal(audioUnlocked(), true)
    chime('learn')
    assert.equal(made, 1)
  } finally {
    delete g.AudioContext
    resetAudioForTests()
  }
})

test('while a tuner is set, chimes and calls take its notes; a knock and a silent tuner leave them alone', async () => {
  const { noteGesture, setTuner } = await import('../src/audio')
  const g = globalThis as unknown as { AudioContext?: unknown }
  let heard: number[] = []
  class Fake {
    state = 'running'
    currentTime = 0
    sampleRate = 8000
    destination = {}
    resume() {
      return Promise.resolve()
    }
    createBuffer(_c: number, len: number) {
      return { sampleRate: 8000, getChannelData: () => new Float32Array(len) }
    }
    createOscillator() {
      const o = { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start: () => void heard.push(o.frequency.value), stop() {} }
      return o
    }
    createGain() {
      return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {} }
    }
    createBufferSource() {
      return { connect() {}, start() {}, stop() {}, buffer: null, loop: false }
    }
    createBiquadFilter() {
      return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} }
    }
  }
  g.AudioContext = Fake
  const sounds = (play: () => void) => {
    heard = []
    play()
    return heard
  }
  try {
    resetAudioForTests()
    noteGesture()
    assert.deepEqual(sounds(() => chime('learn')), [440, 660, 880, 1320])
    // A tuner that moves everything up a tenth: enough to see where it was asked.
    setTuner(() => ({ one: (f) => f * 1.1, many: (fs) => fs.map((f) => f * 1.1) }))
    assert.deepEqual(sounds(() => chime('learn')), [440, 660, 880, 1320].map((f) => f * 1.1))
    assert.deepEqual(sounds(() => playMotif({ notes: [300, 400], wave: 'sine', gap: 0.1, decay: 0.2 })), [300 * 1.1, 400 * 1.1])
    assert.deepEqual(sounds(() => chime('hit')), [256, 128, 96], 'a hit is a knock, not a note')
    // The music is not playing: the tuner has nothing to say and every sound is as it always was.
    setTuner(() => undefined)
    assert.deepEqual(sounds(() => chime('learn')), [440, 660, 880, 1320])
    setTuner(undefined)
    assert.deepEqual(sounds(() => chime('tap')), [520, 660])
  } finally {
    delete g.AudioContext
    resetAudioForTests()
  }
})

test('footsteps fall one foot after the other, at a walking pace, and only while walking', () => {
  const steps: string[] = []
  const walk = footsteps((ground, left) => steps.push(`${ground} ${left ? 'left' : 'right'}`))
  const go = (walking: boolean, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) walk(walking, 1 / 60, 'wood')
  }
  go(false, 5)
  assert.deepEqual(steps, [], 'standing still is silent')
  go(true, 0.15)
  assert.deepEqual(steps, ['wood left'], 'the first foot comes down soon after setting off')
  go(true, 3)
  assert.ok(steps.length >= 9 && steps.length <= 11, `${steps.length} steps in about three seconds`)
  for (const [i, s] of steps.entries()) assert.equal(s, i % 2 ? 'wood right' : 'wood left')
  const before = steps.length
  go(false, 3)
  assert.equal(steps.length, before, 'and they stop with the player')
})
