// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays with touch.
//
// The stir (docs/stir.md): the valley answering the music's own notes, the way a player meets it in a new game.
//   1. Before the player touches anything no sound is made, and the score is written all the same: its notes
//      reach the picture and the valley answers them.
//   2. Stilled, not one mark is drawn. As it ships, marks come with the notes and go again between them.
//   3. After a first touch the notes are the ones heard. Each reaches the picture when it sounds: never before,
//      and within a frame or two after.
//   4. Something answered sends a ring out across the valley: while it crosses the view, most of what stirs is
//      at its front.
//   5. With less motion asked for, the music goes on and nothing stirs.
//   6. `?stir=0` in the page address stills it and `?stir=3` makes it three times as strong.
//
// What is drawn is measured, not assumed: the stir can draw every mark of its own in one colour (`stir.show`), and
// the pixels of that colour are counted in the world's own canvas. Math.random is pinned so the weather is the same
// each run, and the hour is set to a calm sunny one so that a note brings a few answers and a ring brings many.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { primeSave } from './lib/creator.mjs'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const size = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
/** A calm, sunny mid-morning in the valley the pinned Math.random makes. */
const CALM = 208200

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile })
  const errors = []
  let audioMade = () => 0
  const open = async (query = '') => {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    page.on(
      'console',
      (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()),
    )
    await page.addInitScript(() => {
      Math.random = () => 0.42
      const Real = window.AudioContext
      window.__audioMade = 0
      window.AudioContext = class extends Real {
        constructor(...a) {
          super(...a)
          window.__audioMade++
        }
      }
    })
    const url = new URL(base)
    if (query) url.search = query
    await page.goto(url.href)
    await page.locator('#hud .dial').waitFor()
    await page.evaluate((t) => (window.edumonDev.g.living.t = t), CALM)
    audioMade = () => page.evaluate(() => window.__audioMade)
    return page
  }
  await primeSave(context, base, 0.42)
  let page = await open()

  /**
   * Watches the valley for `ms`: every frame it is drawn once more with the stir's marks in one colour and they
   * are counted. Gives the count for each frame, how many notes were told in that time, and for each note how long
   * after it sounded the picture first knew of it (seconds).
   */
  const watch = (ms, loud) =>
    page.evaluate(
      async ([ms, loud]) => {
        const canvas = document.querySelector('canvas#world'),
          c = canvas.getContext('2d'),
          stir = window.edumonDev.stir,
          world = window.edumonWorld
        const was = stir.loud()
        if (loud !== null) stir.exaggerate(loud)
        const frames = [],
          late = [],
          seen = new Set(),
          told = stir.stream.count(),
          t0 = performance.now()
        // For a ring: when it set out, and the marked pixels near its front and anywhere, while it crosses the view.
        let ringAt = -1,
          near = 0,
          all = 0
        await new Promise((done, failed) => {
          const step = () => {
            try {
              look()
            } catch (e) {
              return failed(e)
            }
            if (performance.now() - t0 < ms) requestAnimationFrame(step)
            else done()
          }
          const hear = () => {
            for (const hit of stir.fresh()) {
              if (!seen.has(hit.n)) {
                seen.add(hit.n)
                late.push(stir.now() - hit.at)
              }
              if (hit.gesture === 'answer' && hit.first && ringAt < 0) ringAt = stir.now()
            }
          }
          const look = () => {
            // The page has just drawn this frame: these are the notes that began sounding in it.
            hear()
            stir.show('#ff00ff')
            world.draw()
            stir.show(undefined)
            // Drawing it again moved the clock on a few milliseconds, and a note can begin in those too.
            hear()
            const { hero, camera } = world.stage,
              hx = hero.x - camera.x,
              hy = hero.y - camera.y,
              // An answer's ring runs 250 world units a second (src/stir/valley.ts), and a unit is a pixel here.
              r = ringAt < 0 ? -1 : (stir.now() - ringAt) * 250,
              crossing = r >= 50 && r <= 250
            const d = c.getImageData(0, 0, canvas.width, canvas.height).data
            let n = 0
            for (let p = 0; p < d.length; p += 4)
              if (d[p] > 240 && d[p + 1] < 16 && d[p + 2] > 240) {
                n++
                if (!crossing) continue
                const i = p / 4
                all++
                if (
                  Math.abs(Math.hypot((i % canvas.width) - hx, Math.floor(i / canvas.width) - hy) - r) <= 45
                )
                  near++
              }
            frames.push(n)
          }
          requestAnimationFrame(step)
        })
        stir.exaggerate(was)
        world.draw()
        return {
          frames,
          late,
          told: stir.stream.count() - told,
          still: stir.still(),
          ring: { near, all, set: ringAt >= 0 },
        }
      },
      [ms, loud ?? null],
    )
  const most = (a) => a.reduce((x, y) => Math.max(x, y), 0)
  const music = () =>
    page.evaluate(() => {
      const s = window.edumonDev.music.state()
      return { running: s.running, bar: s.bar, on: s.on }
    })
  const touchSomething = () =>
    mobile ? page.touchscreen.tap(size.width / 2 + 24, size.height / 2 + 40) : page.keyboard.press('z')

  // 1. Before a touch: no audio at all, and the valley is already answering a score nobody hears.
  await page.waitForTimeout(2500)
  // The calm score rests for whole bars: a few seconds of it may hold a single note, but eighteen hold ten or more.
  let seen = await watch(18000)
  if (process.env.SHOW) console.log('before a touch', seen.told, seen.frames.join(' '))
  let s = await music()
  assert.equal(await audioMade(), 0, 'no audio context before the player touches anything')
  assert.equal(s.running, false, 'nothing sounds before a touch')
  assert.ok(seen.told >= 8, `the score is written before a touch: ${seen.told} notes told in eighteen seconds`)
  assert.ok(most(seen.frames) > 0, 'the valley answers the unheard score')

  // 2. Stilled, nothing is drawn; as it ships, marks come and go.
  const stilled = await watch(7000, 0)
  assert.ok(stilled.told >= 1, `the score goes on while the stir is stilled: ${stilled.told} notes told`)
  assert.equal(most(stilled.frames), 0, `stilled, not one mark is drawn: ${stilled.frames.join(' ')}`)
  const quietFrames = seen.frames.filter((n) => n === 0).length
  assert.ok(
    quietFrames > 0 && quietFrames < seen.frames.length,
    `marks come with the notes and go between them: ${seen.frames.join(' ')}`,
  )

  // 3. After a touch the music sounds, and each note reaches the picture as it is heard.
  await touchSomething()
  await page.waitForTimeout(600)
  if (!(await page.evaluate(() => document.querySelector('#overlay').hidden)))
    await page.keyboard.press('Escape')
  const end = Date.now() + 15000
  while (!(s = await music()).running && Date.now() < end) await page.waitForTimeout(200)
  assert.ok(s.running, 'the music sounds after a first touch')
  assert.ok((await audioMade()) >= 1, 'and an audio context has been made for it')
  seen = await watch(7000)
  if (process.env.SHOW) console.log('sounding', seen.told, seen.frames.join(' '))
  assert.ok(seen.late.length >= 3, `notes reach the picture while the music sounds: ${seen.late.length}`)
  const late = [...seen.late].sort((a, b) => a - b)
  assert.ok(late[0] >= -0.001, `no note is drawn before it is heard: ${late[0].toFixed(3)} s`)
  assert.ok(
    late[Math.floor(late.length / 2)] <= 0.06,
    `a note is drawn within a frame or two of sounding: ${late.map((l) => l.toFixed(3)).join(' ')}`,
  )
  assert.ok(late[late.length - 1] <= 0.3, `and never long after: ${late[late.length - 1].toFixed(3)} s`)
  assert.ok(most(seen.frames) > 0, 'the valley answers the music that is heard')
  const usual = most(seen.frames)

  // 4. An answer found sends a ring out from the hero: while it crosses the view, most of what stirs is at its front.
  await page.evaluate(() => window.edumonDev.music.event('answer'))
  const ring = (await watch(2500)).ring
  if (process.env.SHOW) console.log('ring', JSON.stringify(ring))
  assert.ok(ring.set, 'the answer is heard and its ring sets out')
  assert.ok(
    ring.near >= 200 && ring.near > ring.all * 0.5,
    `while the ring crosses the view most of what stirs is at its front: ${ring.near} of ${ring.all} marked pixels`,
  )

  // 5. With less motion asked for, the music goes on and nothing stirs.
  await page.evaluate(() => localStorage.setItem('edumon.reduced', 'true'))
  await page.close()
  page = await open()
  await page.waitForTimeout(2500)
  const reduced = await watch(7000)
  assert.ok(reduced.told >= 1, `with less motion the score is still written: ${reduced.told}`)
  assert.equal(reduced.still, true, 'with less motion the stir is still')
  assert.equal(most(reduced.frames), 0, `with less motion not one mark is drawn: ${reduced.frames.join(' ')}`)
  await page.evaluate(() => localStorage.setItem('edumon.reduced', 'false'))
  await page.close()

  // 6. The page address can still it or strengthen it, in any build.
  page = await open('?stir=0')
  await page.waitForTimeout(2500)
  const off = await watch(3000)
  assert.equal(await page.evaluate(() => window.edumonDev.stir.loud()), 0)
  assert.equal(most(off.frames), 0, `?stir=0 stills it: ${off.frames.join(' ')}`)
  await page.close()
  page = await open('?stir=3')
  await page.waitForTimeout(2500)
  const strong = await watch(6000)
  assert.equal(await page.evaluate(() => window.edumonDev.stir.loud()), 3)
  assert.ok(most(strong.frames) > 0, '?stir=3 stirs')

  // 7. The seasons turn over among trees while a note is still sounding: each tree gets another picture, with other
  // leaves on it. The picture of the valley stays straight, whatever happened.
  const straight = await page.evaluate(async (t) => {
    const d = window.edumonDev,
      ctx = document.querySelector('canvas#world').getContext('2d')
    Object.assign(d.g.position, d.openSpot({ x: -98, y: 496 }))
    for (let i = 1; i <= 50; i++) {
      d.g.living.t = t + i * 365 * 1440 + [0, 91, 182, 274][i % 4] * 1440
      await new Promise((r) => setTimeout(r, 330))
    }
    const m = ctx.getTransform()
    return [m.a, m.b, m.c, m.d, m.e, m.f]
  }, CALM)
  assert.deepEqual(errors, [], 'the leaves of one season are not looked for in the picture of another')
  assert.deepEqual(straight, [1, 0, 0, 1, 0, 0])

  assert.deepEqual(errors, [], 'no errors on the page')
  console.log(
    `stir ok (${mobile ? 'phone' : 'desktop'}): a note brings up to ${usual} marked pixels, three times as strong ` +
      `${most(strong.frames)}; ${ring.near} of ${ring.all} at the front of a ring; notes drawn ` +
      `${(late[Math.floor(late.length / 2)] * 1000).toFixed(0)} ms after sounding (middle of ${late.length}), ` +
      `${(late[late.length - 1] * 1000).toFixed(0)} ms at most`,
  )
} finally {
  await browser.close()
}
