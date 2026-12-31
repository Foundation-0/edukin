// The voyage: the airship wakes, the first takeoff, steering into real air, docking into the wind and the
// Stormcrown unlock. Run against Vite (it needs the dev hooks): BASE_URL=http://127.0.0.1:5173/valley/ node tests/voyage.mjs
// MOBILE=1 uses a phone viewport and touch. SHOTS=<dir> also saves the screenshots.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const browser = await chromium.launch()
try {
  const mobile = process.env.MOBILE === '1'
  const shots = process.env.SHOTS
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const sleep = (ms) => page.waitForTimeout(ms)
  const shot = async (name) => {
    if (shots) await page.screenshot({ path: `${shots}/${name}-${mobile ? 'mobile' : 'desktop'}.png` })
  }
  const press = async (selector) => {
    const control = page.locator(selector).first()
    if (mobile) await control.tap()
    else await control.click()
  }
  const see = (text, timeout = 15000) => page.getByText(text).first().waitFor({ timeout })
  const air = () => page.evaluate(() => window.edumonSky.state())
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('edumon.save.v1')).sky)
  const until = async (test, what, timeout = 12000) => {
    const end = Date.now() + timeout
    for (;;) {
      const s = await air()
      if (test(s)) return s
      if (Date.now() > end) throw new Error('Timed out: ' + what + ' ' + JSON.stringify({ ...s, thermals: undefined, seen: undefined }))
      await sleep(60)
    }
  }
  // Synthetic pointer events: the same path a finger takes, in desktop and mobile alike.
  const pointer = (type, x, y) =>
    page.evaluate(
      ([type, x, y]) => {
        const c = document.querySelector('#air')
        const r = c.getBoundingClientRect()
        c.dispatchEvent(
          new PointerEvent(type, { pointerId: 7, pointerType: 'touch', button: 0, clientX: r.left + x, clientY: r.top + y, bubbles: true }),
        )
      },
      [type, x, y],
    )

  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173/valley/')
  await skipCreator(page)
  await page.waitForFunction(() => window.edumonDev)
  // A new save, a first companion and no flight yet. Sound stays off, as in a quiet classroom.
  await page.evaluate(() => {
    const { g, persist } = window.edumonDev
    delete g.sky
    delete g.curiosity
    delete g.findKit
    g.team = [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }]
    g.lead = 'pip'
    // In the alpha the airship waits until a first pattern page is linked across two places.
    g.linked = ['wind-carries']
    persist()
  })
  await page.reload()

  // 1. The airship is ready: a chip that shows for a while (the Skybound button stays). A wonder's postcard chip goes first (one chip at a time), so the
  // child reads any postcards that come up, and then the airship's invitation shows.
  const readPostcards = async () => {
    for (let i = 0; i < 8; i++) {
      if (await page.locator('.airship-chip:visible').count()) return
      if (await page.locator('.postcard-chip:visible').count()) {
        await press('.postcard-chip:visible')
        await page.locator('[role="dialog"] [data-do="close"]').last().click({ force: true })
      }
      await sleep(1200)
    }
  }
  await readPostcards()
  await see('The airship is ready! Tap to go aboard.', 20000)
  await sleep(1500)
  assert.equal(await page.locator('.airship-chip').isVisible(), true)
  await shot('1-airship-ready')

  // 2. First takeoff: valley, cloud layer, sunlight, the islands one by one, the title.
  await press('.airship-chip')
  await page.waitForFunction(() => window.edumonSky?.state().scene === 'takeoff')
  await sleep(500)
  await shot('2a-takeoff-valley')
  await sleep(1300)
  await shot('2a-takeoff-valley-rising')
  await until((s) => s.scene === 'takeoff' && s.u > 4.1, 'cloud layer')
  await shot('2b-takeoff-cloud')
  await see('The Sky Islands', 12000)
  await until((s) => s.scene === 'takeoff' && s.u > 6.6, 'islands')
  await shot('2c-takeoff-islands')
  await until((s) => s.scene === null && s.mode === 'fly', 'takeoff done', 12000)
  assert.equal((await saved()).seen.boarded, true)
  console.log('First takeoff played')

  // The first moment of flight says how to fly and nothing else: no goal, no dials, no buttons, no pointer into the
  // valley, and no advice.
  assert.equal(await page.locator('.sk-prompt').innerText(), 'Drag to fly, or tap an island')
  for (const other of ['.sk-goal', '.sk-dials', '.sk-bar', '.valley-arrow', '.vy-log', '.vy-banner', '[data-sky="dock"]'])
    assert.equal(await page.locator(other + ':visible').count(), 0, other + ' waits for the first steering')
  // A phone held sideways says it too, clear of the edge, and its buttons are still big enough for a finger.
  for (const [width, height] of [[844, 390], [667, 320], [390, 844]]) {
    await page.setViewportSize({ width, height })
    const line = await page.locator('.sk-prompt span').boundingBox()
    assert.ok(line && line.width > 100 && line.x >= 0 && line.y + line.height <= height, `the hint at ${width}x${height}: ${JSON.stringify(line)}`)
    for (const b of await page.locator('.sk-tools .sk-icon').all()) {
      const box = await b.boundingBox()
      assert.ok(box.width >= 44 && box.height >= 44, `a button at ${width}x${height}: ${JSON.stringify(box)}`)
    }
  }
  await page.setViewportSize(viewport)

  // 3. Steer by hand. Dragging anywhere is a stick: the ship gathers speed, and glides to a stop when the finger lifts.
  const before = await air()
  const cx = viewport.width / 2,
    cy = viewport.height / 2
  await pointer('pointerdown', cx, cy)
  await pointer('pointermove', cx + 90, cy)
  // Every frame of the start: no step in the speed, as there was when the ship jumped to 20 m/s at once.
  const speeds = await page.evaluate(
    () =>
      new Promise((done) => {
        const out = []
        const from = performance.now()
        const look = (now) => {
          out.push(window.edumonSky.state().vx)
          // Up to two seconds: a slow machine draws fewer frames, and the ship eases by the frame.
          if (now - from < 700 || (out.at(-1) <= 14 && now - from < 2000)) requestAnimationFrame(look)
          else done(out)
        }
        requestAnimationFrame(look)
      }),
  )
  assert.ok(speeds.at(-1) > 14, 'it reaches full speed: ' + speeds.at(-1))
  assert.ok(speeds.some((v) => v > 1 && v < 12), 'by way of the speeds between')
  const dragged = await air()
  assert.ok(dragged.x > before.x + 20 && dragged.facing === 1, 'dragging right flies east')
  await shot('3-stick')
  await pointer('pointerup', cx + 90, cy)
  await until((s) => Math.abs(s.vx - s.draft) < 0.3, 'lifting the finger brings it to rest', 2500)

  // 4. A thermal: fly into it with the keys and feel the climb. The sky log notes it, once.
  // Start in the column, steer out to its edge, then steer back in. The log entry is made new again so the
  // pop-up can be seen.
  await page.evaluate(() => {
    const { seen } = window.edumonSky.sky
    seen.log = seen.log.filter((id) => id !== 'thermal')
  })
  await page.evaluate(() => window.edumonSky.place('thermal', 0))
  const th = (await air()).thermals[0]
  await page.keyboard.down('a')
  await until((s) => s.x < th.x - 70, 'leave the column', 4000)
  await page.keyboard.up('a')
  await page.keyboard.down('d')
  const lifted = await until((s) => s.lift > 1, 'thermal lift', 8000)
  assert.ok(lifted.vy < -1, 'the thermal lifts the ship while it steers sideways: vy ' + lifted.vy)
  await sleep(700)
  await page.keyboard.up('d')
  await page.locator('.sk-bar').waitFor() // the ship has been steered for a while now, so the rest of the screen is there
  assert.equal(await page.locator('.sk-keys').count(), 0, 'and the hint is gone for good')
  // The note names what was met and no more. Nothing explains the air while the ship is in it: the kin at the
  // bow jumps, and the seeds from its dandelion clock go up (docs/play.md).
  await see('Noted in the sky log', 6000)
  assert.equal(await page.getByText('Warm air rises over sunny rock.').count(), 0, 'no paragraph over the flight')
  assert.equal(await page.locator('.vy-boost:not([hidden])').count(), 0, 'and no label for the air the ship is in')
  await sleep(500)
  await shot('4-thermal')
  assert.ok((await saved()).seen.log.includes('thermal'))
  assert.ok(th, 'thermal known')

  // 4b. The kin blows its clock in the warm column and the seeds are carried up. That is a first time: it is
  // kept with the valley's sketches, and no card says so.
  await page.evaluate(() => window.edumonSky.place('thermal', 0))
  await sleep(250)
  const ripe = await air()
  assert.equal(ripe.head, 1, 'the clock at the bow is ripe')
  await page.keyboard.press('b')
  const puffed = await until((s) => s.heads === ripe.heads + 1 && s.tufts >= 10, 'B blows the clock', 3000)
  assert.ok(puffed.head < 1, 'the head is bare for a moment')
  await until((s) => s.highest > 45, 'the seeds climb in the warm air', 6000)
  await shot('4b-seeds-rise')
  await page.waitForFunction(() => window.edumonDev.g.play.firsts['first-sky'] !== undefined, null, { timeout: 4000 })
  assert.equal(await page.getByRole('dialog').count(), 0, 'nothing opened')
  await until((s) => s.head === 1, 'the head grows back', 8000)
  // In open air, a tap on the ship does the same, and the seeds go downwind.
  await page.evaluate(() => window.edumonSky.place('upper'))
  await sleep(700)
  const aloft = await air()
  if (mobile) await page.touchscreen.tap(aloft.at.x, aloft.at.y)
  else await page.mouse.click(aloft.at.x, aloft.at.y)
  await until((s) => s.heads === aloft.heads + 1, 'a tap on the ship blows the clock', 3000)
  assert.ok(Math.abs((await air()).vx) < 0.5, 'and does not send the ship anywhere')
  // Tapped again at once, before the clock is ripe, the kin answers and the ship still stays.
  if (mobile) await page.touchscreen.tap(aloft.at.x, aloft.at.y)
  else await page.mouse.click(aloft.at.x, aloft.at.y)
  await sleep(300)
  assert.ok(Math.abs((await air()).vx) < 0.5, 'a second tap on the kin is not a place to fly to')

  // 5. The other air: ridge lift, a V of geese, a cloud, the upper wind and a rainbow.
  await page.evaluate(() => window.edumonSky.place('ridge', 0))
  await until((s) => s.lift > 0.5, 'ridge lift', 3000)
  await sleep(900)
  await page.evaluate(() => window.edumonSky.place('geese'))
  const draft = await until((s) => s.draft > 0, 'goose draft', 3000)
  assert.ok(draft.draft > 0)
  await sleep(600)
  await shot('5a-geese')
  await page.evaluate(() => window.edumonSky.place('cloud', 0))
  const misty = await until((s) => s.mist > 0.4, 'cloud mist', 5000)
  await sleep(900)
  await shot('5b-cloud')
  assert.ok(misty.mist > 0.4)
  await page.evaluate(() => window.edumonSky.place('upper'))
  const high = await until((s) => s.wind > 4.5, 'wind aloft', 3000)
  assert.ok(high.wind > 4.5, 'wind is stronger high up')
  await page.evaluate(() => window.edumonSky.place('rainbow'))
  await until((s) => s.bow > 0.8, 'rainbow', 3000)
  // Let the log note clear so the sky shows.
  await page.locator('.vy-log').waitFor({ state: 'hidden', timeout: 25000 })
  await sleep(600)
  await shot('5c-rainbow')
  const log = (await saved()).seen.log
  for (const id of ['thermal', 'ridge', 'geese', 'cloud', 'upper', 'rainbow']) assert.ok(log.includes(id), 'log has ' + id + ' ' + log)
  // The why is on the chart for whoever wants to read it.
  await press('.sk-bar [data-sky="chart"]')
  await see('Warm air rises over sunny rock.', 4000)
  assert.equal(await page.locator('.sk-log li').count(), log.length, 'the chart lists every note in the sky log')
  await press('[data-sky="close"]')
  await page.waitForFunction(() => window.edumonSky.state().mode === 'fly')
  console.log('Air features, the seeds and the sky log passed')

  // 6. Dock. Too fast downwind just bumps; into the wind, slowly, is a smooth landing. No words say which: the ring
  // turns hot as the ship comes in too fast, and the bump empties the clock so the seeds show the way of the wind.
  await page.evaluate(() => window.edumonSky.place('ring', 2, 72))
  await sleep(200)
  await page.keyboard.down('d')
  await until((s) => s.hot.ring === 2 && s.hot.much > 0.3, 'the ring sees the ship come in too fast', 6000)
  const bumped = await until((s) => s.rings[2] === 'bump', 'bump', 6000)
  await page.keyboard.up('d')
  assert.equal(bumped.scene, null, 'a bump is not a landing')
  assert.ok(bumped.tufts >= 10, 'the knock lets the seeds go')
  assert.equal(await page.locator('.sk-guide, .vy-banner').count(), 0, 'and no words come with it')
  await sleep(1200)
  await page.evaluate(() => window.edumonSky.place('ring', 0))
  await sleep(150)
  await page.keyboard.down('a')
  await until((s) => s.scene === 'landing', 'landing', 8000)
  await page.keyboard.up('a')
  await sleep(800)
  await shot('6-smooth-landing')
  assert.equal(await page.locator('.vy-banner').count(), 0, 'no banner over the cheering crew')
  await until((s) => s.scene === 'landing' && s.u > 2.2, 'crew cheers', 6000)
  await shot('6b-docked-lamps')
  await page.waitForSelector('[data-sky="trial:0"]', { timeout: 15000 })
  const after = await saved()
  assert.ok(after.seen.arrived.includes(0))
  console.log('Docking passed')
  await press('[data-sky="close"]')
  await page.waitForFunction(() => window.edumonSky.state().mode === 'fly')
  // Tied up, the ship stays: the rising air at the cliff used to carry it off with nobody steering.
  const tied = await air()
  await sleep(1500)
  const still0 = await air()
  assert.equal(still0.moored, 0)
  assert.ok(Math.hypot(still0.x - tied.x, still0.y - tied.y) < 3, 'the ropes hold')

  // 6c. A repaired island answers in front of the child, and then its guardian can be met.
  await page.evaluate(() => {
    const { sky } = window.edumonSky
    sky.works = { ...sky.works, sails: 3, turns: 4 }
    window.edumonSky.celebrate(0)
  })
  const half = await until((s) => s.bloom && s.bloom.flow > 0.5, 'water runs to the trees', 6000)
  assert.equal(half.bloom.guardian, 0, 'nobody comes out before the water has arrived')
  assert.equal(await page.locator('.vy-go').count(), 0)
  await page.locator('.vy-go').waitFor()
  assert.equal(await page.locator('.vy-go').innerText(), 'Meet Gustkit')
  await shot('6c-orchard')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.edumonSky.state().mode === 'fly')
  assert.equal(await page.locator('.vy-go').count(), 0)

  // 7. The mooring ring on approach, then the way to Stormcrown.
  await page.evaluate(() => window.edumonSky.place('ring', 0))
  await sleep(300)
  await page.locator('.vy-log').waitFor({ state: 'hidden', timeout: 25000 })
  await sleep(300)
  await shot('7-mooring-ring')
  await page.evaluate(() => {
    const { sky } = window.edumonSky
    sky.solved = [0, 1, 2]
    sky.crew = [0, 1, 2]
  })
  await page.evaluate(() => window.edumonSky.unlock())
  await until((s) => s.scene === 'unlock' && s.u > 2.4, 'three threads of light', 12000)
  await shot('8a-way-threads')
  await see('A way through the storm', 12000)
  await until((s) => s.scene === 'unlock' && s.u > 4.4, 'the storm draws apart', 12000)
  await shot('8b-way-open')
  await page.waitForSelector('.vy-card', { timeout: 15000 })
  await sleep(2800)
  await shot('8c-unlock-chart')
  assert.ok((await saved()).seen.unlocked.includes(3))
  assert.deepEqual((await air()).storm, { open: true, gone: false }, 'there is a way in, and the lighthouse is still dark')
  await press('[data-vy="later"]')
  await page.waitForSelector('.vy-chip')
  await shot('8d-unlock-chip')
  await press('.vy-chip')
  await page.waitForSelector('[data-sky="duel:3"], [data-sky="trial:3"]', { timeout: 30000 })
  console.log('The way to Stormcrown passed')

  // 8. The end of it: the lighthouse waits, dark, until the child lights it.
  await press('[data-sky="close"]')
  await page.waitForFunction(() => window.edumonSky.state().mode === 'fly')
  await page.evaluate(() => {
    const { sky } = window.edumonSky
    sky.solved = [0, 1, 2, 3]
    sky.crew = [0, 1, 2, 3]
    window.edumonSky.relight()
  })
  await page.locator('.vy-go').waitFor()
  // The button comes a moment before the scene has drawn to its stop, at 1.3 seconds.
  const waits = await until((s) => s.scene === 'relight' && s.u >= 1.3, 'the scene stops and waits')
  await sleep(1200)
  assert.equal(waits.u, 1.3, 'it stops where it should')
  assert.equal((await air()).u, waits.u, 'nothing happens until the lamp is lit')
  await shot('8e-lighthouse-dark')
  await press('.vy-go')
  await until((s) => s.scene === 'relight' && s.u > 5.6, 'the beam crosses the sky', 12000)
  await see('The lighthouse shines again', 4000)
  await shot('8f-lighthouse-lit')
  await until((s) => s.scene === null && s.mode === 'fly', 'the scene ends', 12000)
  assert.equal((await air()).storm.gone, true)
  console.log('The lighthouse passed')

  // 9. A tap hurries any scene after two seconds, and later takeoffs are short.
  await page.evaluate(() => window.edumonSky.takeoff(true))
  await until((s) => s.scene === 'takeoff' && s.u > 2.2, 'two seconds in')
  await press('.vy-skip')
  await until((s) => s.scene === null && s.mode === 'fly', 'skipped takeoff', 3000)
  const t0 = Date.now()
  await page.evaluate(() => window.edumonSky.takeoff(false))
  await until((s) => s.scene === null && s.mode === 'fly', 'short takeoff', 4000)
  assert.ok(Date.now() - t0 < 3500, 'a later takeoff is about two seconds')
  console.log('Skip and short takeoff passed')

  // 10. Reduced motion: the same moments as fades. Nothing climbs, the camera does not lead, no zoom.
  const calm = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' })
  calm.setDefaultTimeout(9000)
  calm.on('pageerror', (error) => errors.push(error.message))
  await calm.goto((process.env.BASE_URL || 'http://127.0.0.1:5173/valley/') + '#playtest=voyage')
  await calm.waitForFunction(() => window.edumonSky)
  await calm.evaluate(() => window.edumonSky.takeoff(true))
  let still = true
  const end = Date.now() + 5000
  while (Date.now() < end) {
    const s = await calm.evaluate(() => window.edumonSky.state())
    if (s.zoom !== 1) still = false
    if (s.scene === null) break
    await calm.waitForTimeout(150)
  }
  assert.ok(still, 'no zoom in reduced motion')
  assert.equal((await calm.evaluate(() => window.edumonSky.state())).scene, null, 'the calm takeoff is shorter than 5 s')
  if (shots) await calm.screenshot({ path: `${shots}/9-reduced-motion-${mobile ? 'mobile' : 'desktop'}.png` })
  await calm.evaluate(() => {
    const { sky } = window.edumonSky
    sky.crew = [0, 1, 2]
    sky.solved = [0, 1, 2]
    window.edumonSky.unlock()
  })
  await calm.waitForSelector('.vy-card', { timeout: 12000 })
  const ink = await calm.evaluate(() => getComputedStyle(document.querySelector('.vy-ink')).animationName)
  assert.equal(ink, 'none', 'the route is already inked, not drawn')
  await calm.locator('[data-vy="later"]').click()
  await calm.waitForFunction(() => window.edumonSky.state().mode === 'fly')
  // An island's repair is a slow fade to the finished picture, with nothing hopping or running.
  await calm.evaluate(() => window.edumonSky.celebrate(2))
  assert.equal((await calm.evaluate(() => window.edumonSky.state())).bloom.flow, 1)
  await calm.locator('.vy-go').waitFor({ timeout: 6000 })
  console.log('Reduced motion passed')
  assert.deepEqual(errors, [])
  console.log('Voyage passed', mobile ? 'on mobile' : 'on desktop')
} finally {
  await browser.close()
}
