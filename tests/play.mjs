// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays with touch.
// SHOTS=<dir> saves a picture of the screen when a wait runs out.
//
// Play in the valley (docs/play.md), the way a child meets it in a new game:
//   1. a quiet screen: no greeting, no goal, no dock;
//   2. a gust lifts seeds off a dandelion clock and a shy Spriglet leaps out of the grass for them, and the first
//      sketch brings the field book with it;
//   3. walking straight at the Spriglet makes it bolt;
//   4. keeping still brings it closer by itself;
//   5. a clock picked and blown upwind of it sends seeds its way, always downwind, and it chases them;
//   6. a few such gifts and it joins, in the world, with no card; the rest of the screen unfolds;
//   7. the sketches are in the field book, and all of it is still there after a reload.
//
// Nothing is forced through a dev hook. The page's dev handle is only read: where the kin is, what it is doing,
// where the ripe clocks stand. Math.random is pinned so the weather seed, and with it the wind, is the same each run.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { skyAt } from '../src/living/almanac.ts'
import { water } from '../src/land.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const RANDOM = 0.42
const RAD = Math.PI / 180
const shots = process.env.SHOTS

const browser = await chromium.launch()
try {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  const errors = []
  const open = async () => {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    page.on(
      'console',
      (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()),
    )
    await page.addInitScript((r) => {
      Math.random = () => r
    }, RANDOM)
    await page.goto(base)
    await skipCreator(page)
    await page.locator('#hud .dial').waitFor()
    return page
  }
  let page = await open()
  const state = () =>
    page.evaluate(() => {
      const d = window.edumonDev,
        w = window.edumonWorld.stage
      return {
        ...d.play.state(),
        hero: w.hero,
        view: w.size,
        camera: w.camera,
        team: d.g.team.map((m) => m.id),
        t: d.g.living.t,
        seed: d.g.living.seed,
      }
    })
  const until = async (what, test, ms = 20000) => {
    const end = Date.now() + ms
    let s
    while (Date.now() < end) {
      s = await state()
      if (test(s)) return s
      await page.waitForTimeout(100)
    }
    if (shots) await page.screenshot({ path: `${shots}/play-${mobile ? 'mobile' : 'desktop'}-stuck.png` })
    assert.fail(
      `${what} (waited ${ms / 1000} s; hero ${JSON.stringify(s.hero)}, held ${s.held}, kin ${JSON.stringify(s.shy)}, firsts ${s.firsts})`,
    )
  }
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const tapWorld = async (p) => {
    const at = await page.evaluate((p) => window.edumonWorld.toScreen(p), p)
    return mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y)
  }
  const press = (locator) => (mobile ? locator.tap() : locator.click())
  const overlayHidden = () => page.evaluate(() => document.querySelector('#overlay').hidden)

  // ---- 1. a quiet screen ----
  // The meadow's first frame comes a moment after the creator closes, so wait for it.
  let s = await until('the meadow has drawn its first frame', (s) => s.shy, 5000)
  assert.deepEqual(s.team, [], 'a new game has no companion')
  assert.equal(
    await page.locator('#hud .goal, #hud .dock, #hud .lead, #hud .sky-link, #hud .book-link').count(),
    0,
    'nothing on the screen is a job to do',
  )
  assert.equal(
    (await page.locator('#notice').innerText()).includes('Tap'),
    false,
    'and no greeting tells the child what to tap',
  )
  const weather = skyAt(Math.floor(s.t), s.seed).weather
  assert.ok(
    weather.rain === 0 && !weather.fog && weather.windSpeed >= 2.6,
    'the first morning is dry and breezy',
  )
  const wind = { x: -Math.sin(weather.windFrom * RAD), y: Math.cos(weather.windFrom * RAD) }
  assert.ok(s.shy && s.shy.state === 'hide', 'a Spriglet is hiding in the meadow from the first moment')
  assert.ok(far(s.shy, s.hero) < 200, 'near enough to be seen')

  // ---- 2. a gust, and it cannot help itself ----
  s = await until(
    'the first gust sends seeds past the kin and it catches one',
    (s) => s.shy?.caught > 0,
    15000,
  )
  assert.ok(s.firsts.includes('first-catch'), 'the first catch is a first time')
  assert.ok(s.shy.trust < 0.2, 'seeds the wind brought are only a game: ' + s.shy.trust)
  await page.locator('#hud .book-link').waitFor({ timeout: 8000 })
  assert.equal(await overlayHidden(), true, 'nothing opened')
  s = await until('it goes back to its tuft', (s) => s.shy?.state === 'hide' && s.seeds === 0)
  console.log('ok 1: a quiet screen, then a gust, a leap, and the first sketch brings the field book')

  // ---- 3. walk straight at it ----
  const den = { x: s.shy.x, y: s.shy.y }
  await tapWorld({ x: den.x, y: den.y - 4 })
  s = await until('it bolts from someone walking at it', (s) => s.shy?.state === 'flee', 12000)
  s = await until(
    'and goes to ground somewhere else',
    (s) => s.shy && s.shy.state !== 'flee' && far(s.shy, den) > 40,
    12000,
  )
  assert.ok(far(s.shy, s.hero) > 40, 'walking at it never catches it')
  // Stop where we are.
  await tapWorld(s.hero)
  await page.waitForTimeout(600)
  console.log('ok 2: walking at it makes it bolt')

  // ---- 4. keep still ----
  s = await state()
  const gap = far(s.shy, s.hero)
  // Closer than it was, or already at the hero's side if seeds brushed loose on the way won it over sooner.
  s = await until(
    'keeping still brings it closer by itself',
    (s) =>
      s.shy &&
      s.shy.state !== 'chase' &&
      (far(s.shy, s.hero) < gap - 15 || s.shy.state === 'sit' || s.firsts.includes('first-still')),
    40000,
  )
  console.log('ok 3: keeping still brings it closer')

  // ---- 5 and 6. seeds on the wind ----
  // Played the way a child plays it: pick the nearest clock, carry it round to the side the wind comes from,
  // and blow. Nothing here depends on a clock happening to stand in the right place.
  const windSpeed = weather.windSpeed
  /** Waits for something that may not happen (a gust can empty a head before the hero gets there). */
  const maybe = async (test, ms) => {
    const end = Date.now() + ms
    while (Date.now() < end) {
      const s = await state()
      if (test(s)) return s
      await page.waitForTimeout(100)
    }
    return null
  }
  /** A tap on the ground at a world point, or as near to it as the screen and the buttons on it allow. */
  const tapGround = async (p, s) => {
    const x = Math.min(Math.max(p.x, s.camera.x + 20), s.camera.x + s.view.w - 20),
      y = Math.min(Math.max(p.y, s.camera.y + 20), s.camera.y + s.view.h - 20)
    const at = await page.evaluate(
      ({ to, hero }) => {
        const w = window.edumonWorld,
          a = w.toScreen(to),
          h = w.toScreen(hero)
        // Step back toward the hero until the point is on the valley itself, not on a button drawn over it.
        for (let k = 0; k <= 6; k++) {
          const x = a.x + ((h.x - a.x) * k) / 8,
            y = a.y + ((h.y - a.y) * k) / 8
          if (document.elementFromPoint(x, y)?.id === 'world') return { x, y }
        }
        return null
      },
      { to: { x, y }, hero: s.hero },
    )
    if (at) await (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y))
  }
  /** Walks to a world point with taps on the ground, however far off the screen it is. */
  const walkTo = async (p, near, ms) => {
    const end = Date.now() + ms
    let s = await state()
    while (Date.now() < end && far(s.hero, p) > near && !s.team.includes('pip')) {
      await tapGround(p, s)
      await page.waitForTimeout(650)
      // A tap on the way can fall on a landmark, which has a card of its own. Close it and walk on.
      if (!(await overlayHidden())) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
      }
      s = await state()
    }
    return s
  }
  const ripeClocks = () =>
    page.evaluate(() =>
      window.edumonDev.play
        .clocks()
        .filter((c) => c.head === 'clock')
        .map((c) => ({ x: c.x, y: c.y })),
    )
  const onScreen = (c, s) =>
    c.x > s.camera.x + 24 &&
    c.x < s.camera.x + s.view.w - 24 &&
    c.y > s.camera.y + 70 &&
    c.y < s.camera.y + s.view.h - 110
  const joined = (s) => s.team.includes('pip')
  let gifts = 0,
    sawDownwind = false,
    trustBefore
  for (let round = 0; round < 16; round++) {
    s = await state()
    if (joined(s)) break
    if (s.shy.trust >= 1) {
      // Won over, with the river between them: it waits on its bank. Go round to it.
      await walkTo(s.shy, 30, 25000)
      await maybe(joined, 8000)
      continue
    }
    if (!s.held) {
      const clocks = (await ripeClocks()).sort((a, b) => far(a, s.hero) - far(b, s.hero))
      const clock = clocks[0]
      if (!clock) {
        // Every head nearby has been blown. They grow back.
        await page.waitForTimeout(3000)
        continue
      }
      if (!onScreen(clock, s)) {
        await walkTo(clock, 70, 9000)
        continue
      }
      await tapWorld({ x: clock.x, y: clock.y - 7 })
      const got = await maybe((s) => s.held || joined(s), 14000)
      if (!got?.held) continue
      assert.ok(got.firsts.length >= 1)
    }
    // Carry it upwind of the kin: far enough off not to frighten it, near enough for the seeds to reach.
    for (let aim = 0; aim < 3; aim++) {
      s = await state()
      if (joined(s) || !s.held) break
      const kin = s.shy
      if (['sit', 'come'].includes(kin.state) && far(kin, s.hero) < 60) break
      const ring = 88 - 64 * Math.min(1, kin.trust),
        reach = (16 / 3.4) * windSpeed * 7,
        back = Math.max(ring + 18, Math.min(reach * 0.7, 120))
      // Upwind of it if that can be done on its own bank; if not, a little to one side.
      const dry = (a, b) => {
        for (let k = 0; k <= 1; k += 0.05)
          if (water(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k)) return false
        return true
      }
      let stand
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2, Math.PI]) {
        const c = Math.cos(turn),
          n = Math.sin(turn),
          dir = { x: -wind.x * c + wind.y * n, y: -wind.y * c - wind.x * n },
          want = { x: kin.x + dir.x * back, y: kin.y + dir.y * back }
        const spot = (await page.evaluate((p) => window.edumonDev.openSpot(p), want)) ?? want
        if (far(spot, kin) > ring + 8 && dry(spot, kin)) {
          stand = spot
          break
        }
      }
      if (!stand) break
      if (far(s.hero, stand) < 26) break
      await walkTo(stand, 22, 12000)
      const now = await state()
      if (!now.shy || far(now.shy, kin) < 40) break
    }
    s = await state()
    if (joined(s)) break
    if (!s.held) continue
    await page.waitForTimeout(400)
    // A landmark walked into on the way may have opened its card just now. Close it before blowing.
    if (!(await overlayHidden())) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
    }
    trustBefore = (await state()).shy?.trust ?? trustBefore
    // Blow: E, or on a phone a tap on the hero.
    if (mobile) await tapWorld({ x: s.hero.x, y: s.hero.y - 12 })
    else await page.keyboard.press('e')
    const flying = await until('the seeds fly', (s) => (s.seeds >= 8 && !s.held) || joined(s), 6000)
    gifts++
    if (joined(flying)) break
    assert.ok(flying.firsts.includes('first-puff'))
    if (!sawDownwind) {
      // Every seed travels the way the wind blows. The same seeds are looked at again and again until they
      // have gone some way (a busy machine runs the game slowly, so this waits on distance, not on time).
      const mine = async () =>
        (await page.evaluate(() => window.edumonDev.play.seeds())).filter((q) => q.by === 'hero')
      const a = await mine()
      let moved = { x: 0, y: 0 },
        along = 0,
        watched = 0
      for (let look = 0; look < 40 && along <= 8; look++) {
        await page.waitForTimeout(150)
        const b = new Map((await mine()).map((q) => [q.n, q]))
        const pairs = a.filter((q) => b.has(q.n)).map((q) => [q, b.get(q.n)])
        if (pairs.length < 3) break
        const mean = (k) => pairs.reduce((sum, [from, to]) => sum + to[k] - from[k], 0) / pairs.length
        moved = { x: mean('x'), y: mean('y') }
        along = moved.x * wind.x + moved.y * wind.y
        watched = pairs.length
      }
      assert.ok(watched >= 3, 'seeds in the air to watch: ' + watched)
      assert.ok(along > 8, `the seeds drift downwind (moved ${along.toFixed(1)} along the wind)`)
      assert.ok(Math.abs(-moved.x * wind.y + moved.y * wind.x) < along, 'and more along it than across it')
      sawDownwind = true
    }
    await until(
      'the seeds come down',
      (s) => joined(s) || (s.seeds === 0 && (!s.shy || !['chase', 'pounce'].includes(s.shy.state))),
      30000,
    )
    assert.equal(await overlayHidden(), true, 'no card opened for any of it')
  }
  s = await until('a few gifts of seeds and the Spriglet joins', (s) => s.team.includes('pip'), 30000)
  assert.ok(sawDownwind, 'the seeds were seen to go downwind')
  // One puff never wins it from nothing (tests/play.test.ts holds that rule to its numbers). A single puff can
  // finish what patience began. How much patience had been given by the time the seeds were eaten cannot be read
  // off here: the hero stands still while they fall, and that counts too. So this only says it was not from nothing.
  assert.ok(gifts >= 1, 'it joined after a gift of seeds, not before')
  assert.ok(
    gifts >= 2 || trustBefore > 0,
    `it took more than one puff, or patience first: ${gifts} puffs, trust ${trustBefore} before the last`,
  )
  assert.ok(s.firsts.includes('first-friend'), 'a friend is a first time')
  assert.equal(s.shy, undefined, 'the wild one is the companion now')
  assert.equal(await overlayHidden(), true, 'it joined in the world: no card, no cut')
  await page.locator('#hud .lead-name', { hasText: 'Spriglet' }).waitFor()
  await page.locator('#hud .dock [data-do="team"]').waitFor()
  await page.locator('#notice', { hasText: 'Spriglet is coming with you' }).waitFor()
  console.log(`ok 4: ${gifts} gifts of seeds sent downwind, and the Spriglet joined where it stood`)

  // ---- 7. the book remembers, and so does the save ----
  await press(page.locator('#hud .book-link'))
  await page.locator('.paper.fieldbook').waitFor()
  assert.equal(
    await page.locator('#fb-tab-sketches').getAttribute('aria-selected'),
    'true',
    'the book opens at the sketches',
  )
  const titles = await page.locator('.sk-card h2').allInnerTexts()
  for (const title of ['It jumps for them', 'Seeds on the wind', 'Spriglet'])
    assert.ok(titles.includes(title), `"${title}" is sketched: ${titles}`)
  assert.equal(
    await page.locator('.sk-card .sk-wonder').count(),
    titles.length,
    'each sketch leaves a question open',
  )
  assert.equal(
    await page.locator('.sk-card.unknown, .sk-card.locked').count(),
    0,
    'and there are no empty slots to fill',
  )
  await page.keyboard.press('Escape')
  await page.locator('.paper.fieldbook').waitFor({ state: 'detached' })
  // The save is written within a few seconds of anything changing.
  await page.waitForTimeout(4500)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.save.v1')))
  assert.ok(Object.keys(saved.play.firsts).length >= 3, 'first times are saved')
  assert.ok(Object.keys(saved.play.blown).length >= 1, 'and so are the heads that were blown')
  assert.equal(saved.play.trust, undefined, 'the shy one is no longer kept: it is on the team')
  await page.close()
  page = await context.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  await page.goto(base)
  await page.locator('#hud .lead-name', { hasText: 'Spriglet' }).waitFor()
  s = await state()
  assert.equal(s.shy, undefined, 'no second Spriglet hides in the meadow')
  assert.ok(s.firsts.length >= 3, 'the sketches are still there after a reload')
  console.log('ok 5: the sketches are in the field book, and the save keeps them')

  assert.deepEqual(errors, [], 'no errors on the page')
  console.log(`Passed: play in the valley (${mobile ? 'touch' : 'mouse and keys'}).`)
} finally {
  await browser.close()
}
