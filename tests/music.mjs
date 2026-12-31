// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays with touch.
//
// The music (docs/music.md), the way a player meets it in a new game:
//   1. nothing sounds and no audio is made before the player touches anything;
//   2. after a first touch it starts, in the key the season and the day give, and something really comes out;
//   3. standing still there is no bass and no footfall; walking brings both in, and the footfalls stop with the feet;
//   3b. it follows how things are going: right answers in a row are heard and build it up, misses make it wait;
//   4. the player's own sounds are moved into the key the music is in, and keep their shape;
//   5. an open card makes the music step back;
//   6. Music off in the settings stops it and leaves the other sounds as they were; the choice is still there
//      after a reload; Sound off stops everything.
//
// What comes out is measured, not assumed: every AudioContext the page makes plays through a meter, and every
// oscillator that starts is written down with its pitch. Math.random is pinned so the weather is the same each run.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { primeSave } from './lib/creator.mjs'
import { keyOf } from '../src/music/mood.ts'
import { midiOf, scalePitches } from '../src/music/theory.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile })
  const errors = []
  const open = async () => {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    page.on(
      'console',
      (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()),
    )
    await page.addInitScript(() => {
      Math.random = () => 0.42
      const Real = window.AudioContext
      const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'destination').get
      const heard = (window.__heard = { made: 0, started: [], level: () => 0 })
      window.AudioContext = class extends Real {
        constructor(...a) {
          super(...a)
          heard.made++
          const out = this.createGain(),
            meter = this.createAnalyser()
          meter.fftSize = 32768
          out.connect(meter)
          out.connect(real.call(this))
          Object.defineProperty(this, 'destination', { get: () => out })
          heard.level = () => {
            const b = new Float32Array(meter.fftSize)
            meter.getFloatTimeDomainData(b)
            let s = 0,
              peak = 0
            for (const v of b) {
              s += v * v
              peak = Math.max(peak, Math.abs(v))
            }
            return { rms: Math.sqrt(s / b.length), peak }
          }
        }
      }
      const start = OscillatorNode.prototype.start
      OscillatorNode.prototype.start = function (...a) {
        heard.started.push(this.frequency.value)
        return start.apply(this, a)
      }
    })
    await page.goto(base)
    await page.locator('#hud .dial').waitFor()
    return page
  }
  await primeSave(context, base, 0.42)
  let page = await open()
  const music = () =>
    page.evaluate(() => {
      const s = window.edumonDev.music.state()
      return {
        on: s.on,
        running: s.running,
        bar: s.bar,
        key: s.key,
        scene: s.scene,
        played: s.played,
        energy: s.mood?.energy ?? 0,
        hush: s.mood?.hush ?? 0,
        tempo: s.tempo,
        made: window.__heard.made,
      }
    })
  const until = async (what, test, ms = 20000) => {
    const end = Date.now() + ms
    let s
    while (Date.now() < end) {
      s = await music()
      if (test(s)) return s
      await page.waitForTimeout(150)
    }
    assert.fail(`${what}: ${JSON.stringify(s)}`)
  }
  /** How loud the page is, as the middle of several readings a little apart, and the highest peak among them. */
  const loudness = async (readings = 7) => {
    const all = []
    for (let i = 0; i < readings; i++) {
      await page.waitForTimeout(800)
      all.push(await page.evaluate(() => window.__heard.level()))
    }
    const rms = all.map((l) => l.rms).sort((a, b) => a - b)
    return { rms: rms[Math.floor(rms.length / 2)], peak: Math.max(...all.map((l) => l.peak)) }
  }
  const press = (locator) => (mobile ? locator.tap() : locator.click())
  const touchSomething = () =>
    mobile ? page.touchscreen.tap(size.width / 2 + 24, size.height / 2 + 40) : page.keyboard.press('z')
  const overlayHidden = () => page.evaluate(() => document.querySelector('#overlay').hidden)
  const walk = async (ms) => {
    if (!mobile) {
      // Back and forth, so the walk does not end against the edge of the valley.
      for (let t = 0, i = 0; t < ms; t += 1500, i++) {
        const key = i % 2 ? 'ArrowLeft' : 'ArrowRight'
        await page.keyboard.down(key)
        await page.waitForTimeout(1500)
        await page.keyboard.up(key)
      }
      return
    }
    for (let t = 0, i = 0; t < ms; t += 700, i++) {
      await page.touchscreen.tap(size.width * (i % 6 < 3 ? 0.85 : 0.15), size.height * 0.5)
      await page.waitForTimeout(700)
      // A tap on the way can fall on a landmark, which has a card of its own. Close it and walk on.
      if (!(await overlayHidden())) await page.keyboard.press('Escape')
    }
  }
  const settings = async () => {
    // A tap on the walk may have opened the card of a sign or a landmark. It is put away first.
    for (let i = 0; i < 5 && !(await overlayHidden()) && !(await page.locator('#overlay [data-do="music"]').isVisible()); i++) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
    }
    if (await overlayHidden()) {
      const button = page.locator('#hud [data-do="settings"]')
      if (await button.isVisible()) await press(button)
      else await page.keyboard.press('Escape')
    }
    await page.locator('#overlay [data-do="music"]').waitFor()
  }
  /** The pitches of the learn chime as the game would play it now, as note numbers. */
  const chime = () =>
    page.evaluate(async () => {
      const audio = await import('/src/audio.ts')
      const from = window.__heard.started.length
      audio.chime('learn')
      return window.__heard.started.slice(from)
    })

  // 1. Before a touch: no music, and no audio context at all.
  await page.waitForTimeout(1500)
  let s = await music()
  assert.equal(s.running, false, 'no music before the player touches anything')
  assert.equal(s.made, 0, 'no audio is made before the player touches anything')
  assert.equal(s.on, true, 'music is on in a new game')

  // 2. A touch starts it, in the key of the season and the day.
  await touchSomething()
  s = await until('the music starts after a touch', (m) => m.running && m.bar >= 1 && m.played.pad > 0)
  assert.equal(s.made, 1, 'the music shares the one audio context the game has')
  assert.equal(s.scene.season, 'spring', 'a new game begins in spring')
  assert.deepEqual(s.key, keyOf(s.scene), 'the key is the one this season, day and light give')
  assert.ok(s.tempo >= 58 && s.tempo <= 112, `a walking tempo: ${s.tempo}`)
  const playing = await loudness()
  assert.ok(playing.rms > 0.004, `the music is really heard: ${JSON.stringify(playing)}`)
  assert.ok(playing.peak < 0.5, `and is nowhere near too loud: ${JSON.stringify(playing)}`)

  // 3. Standing still there is no bass. Walking brings it in.
  s = await until('the music settles when the player stands still', (m) => m.energy < 0.28, 40000)
  const stillBass = s.played.bass,
    stillSteps = s.played.step
  await page.waitForTimeout(6000)
  s = await music()
  assert.equal(s.played.bass, stillBass, 'no bass while the player stands still')
  assert.equal(s.played.step, stillSteps, 'and no footfall')
  await walk(9000)
  s = await until('walking brings the bass in', (m) => m.played.bass > stillBass && m.energy > 0.34, 15000)
  // The footfalls are notes too (src/music/feet.ts): they come with the feet and stop with them.
  assert.ok(s.played.step >= stillSteps + 4, `the walk was heard as footfalls: ${s.played.step - stillSteps}`)
  if (!(await overlayHidden())) await page.keyboard.press('Escape')
  await page.waitForTimeout(1200)
  const stopped = (await music()).played.step
  await page.waitForTimeout(2500)
  assert.equal((await music()).played.step, stopped, 'no footfall once the player has stopped')

  // 3b. The music follows what the player does: right answers build it up and are heard, a choice has its notes,
  //     misses only make it wait, and the light the player stands in is known on a sunny day and not at all else.
  const follow = () =>
    page.evaluate(() => {
      const s = window.edumonDev.music.state()
      return {
        going: s.doing.going,
        fill: s.doing.fill,
        light: s.doing.light,
        run: s.run,
      }
    })
  let f = await follow()
  assert.ok(
    f.light === undefined || (f.light >= 0 && f.light <= 1),
    `the light is a share or nothing: ${f.light}`,
  )
  const heard = await page.evaluate(() => {
    const m = window.edumonDev.music,
      stream = window.edumonDev.stir.stream,
      note = stream.note.bind(stream),
      got = {}
    stream.note = (n) => {
      if (n.gesture) got[n.gesture] = (got[n.gesture] ?? 0) + 1
      note(n)
    }
    m.went(true)
    m.went(true)
    m.went(true)
    m.choice(1, 3)
    stream.note = note
    return got
  })
  f = await follow()
  assert.equal(f.run, 3, 'three right answers in a row')
  assert.ok(f.going > 0.9 && f.fill > 0.7, `the music is told it is going well: ${JSON.stringify(f)}`)
  assert.equal(heard.flourish, 3, 'a run of notes after the second and third: one, then two')
  assert.equal(heard.choice, 2, 'and the choice has its two notes')
  await page.evaluate(() => {
    const m = window.edumonDev.music
    for (let i = 0; i < 4; i++) m.went(false)
  })
  f = await follow()
  assert.ok(f.going < -0.5 && f.run === 0, `misses make it wait: ${JSON.stringify(f)}`)
  await page.evaluate(() => window.edumonDev.music.went(true))
  assert.ok((await follow()).going > 0, 'and one right answer brings it back')

  // 4. The player's own sounds are in the key, and still rise as they did.
  const plain = [440, 660, 880, 1320].map((f) => Math.round(midiOf(f)))
  const key = (await music()).key
  const safe = new Set(scalePitches(key, 40, 100, true))
  const tuned = (await chime()).map(midiOf)
  assert.equal(tuned.length, 4, 'the learn chime has four notes')
  for (const m of tuned) {
    assert.ok(Math.abs(m - Math.round(m)) < 0.02, `a chime note is a note of the scale: ${m}`)
    assert.ok(
      safe.has(Math.round(m)),
      `a chime note belongs to the key ${JSON.stringify(key)}: ${Math.round(m)}`,
    )
  }
  for (let i = 1; i < tuned.length; i++) assert.ok(tuned[i] > tuned[i - 1], `the chime still rises: ${tuned}`)
  for (let i = 0; i < tuned.length; i++)
    assert.ok(
      Math.abs(Math.round(tuned[i]) - plain[i]) <= 3,
      `each note moves only a little: ${tuned} from ${plain}`,
    )

  // 5. An open card: the music steps back.
  await settings()
  await until('the music steps back while a card is open', (m) => m.hush >= 0.3, 20000)

  // 6. Music off: it stops, the other sounds stay, and the chime is plain again.
  await press(page.locator('#overlay [data-do="music"]'))
  await page.locator('#overlay [data-do="music"]', { hasText: 'Off' }).waitFor()
  s = await until('music off in the settings stops the music', (m) => !m.on && !m.running)
  const barAtOff = s.bar,
    playedAtOff = JSON.stringify(s.played)
  const without = await loudness()
  assert.ok(
    without.rms < playing.rms * 0.75,
    `it is quieter without the music: ${without.rms.toFixed(5)} against ${playing.rms.toFixed(5)}`,
  )
  // The score goes on being written, unheard, so that the world still has something to move to (docs/stir.md).
  s = await until(
    'the score is still written with the music off',
    (m) => m.bar > barAtOff && !m.running,
    20000,
  )
  assert.equal(JSON.stringify(s.played), playedAtOff, 'and not a note of it is played')
  assert.deepEqual(
    (await chime()).map((f) => Math.round(midiOf(f))),
    plain,
    'with no music the chime is as it always was',
  )
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.save.v1')).music),
    false,
    'the choice is saved',
  )

  // ...and is still off after a reload, however much the player touches.
  await page.close()
  page = await open()
  await touchSomething()
  await page.waitForTimeout(3000)
  s = await music()
  assert.equal(s.on, false, 'music is still off after a reload')
  assert.equal(s.running, false)

  // On again, it plays again. Sound off stops it with everything else.
  await settings()
  await press(page.locator('#overlay [data-do="music"]'))
  await until('music on again plays', (m) => m.on && m.running && m.played.pad > 0)
  await press(page.locator('#overlay [data-do="audio"]'))
  await until('sound off stops the music too', (m) => !m.on && !m.running)
  await press(page.locator('#overlay [data-do="audio"]'))
  await until('sound on brings it back', (m) => m.on && m.running)

  assert.deepEqual(errors, [], 'no errors on the page')
  console.log(`music ok (${mobile ? 'phone' : 'desktop'})`)
} finally {
  await browser.close()
}
