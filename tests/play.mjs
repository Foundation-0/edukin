// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays with touch.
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
import { skyAt } from '../src/living/almanac.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const RANDOM = 0.42
const RAD = Math.PI / 180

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
    assert.fail(`${what} (waited ${ms / 1000} s; kin ${JSON.stringify(s.shy)}, firsts ${s.firsts})`)
  }
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const tapWorld = async (p) => {
    const at = await page.evaluate((p) => window.edumonWorld.toScreen(p), p)
    return mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y)
  }
  const press = (locator) => (mobile ? locator.tap() : locator.click())
  const overlayHidden = () => page.evaluate(() => document.querySelector('#overlay').hidden)

  // ---- 1. a quiet screen ----
  let s = await state()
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
  /** A ripe clock on screen and upwind of the kin, so that its seeds are carried to it. */
  const clockUpwindOf = async (kin, s) => {
    const clocks = await page.evaluate(() =>
      window.edumonDev.play
        .clocks()
        .filter((c) => c.head === 'clock')
        .map((c) => ({ x: c.x, y: c.y })),
    )
    let best,
      score = Infinity
    for (const c of clocks) {
      const dx = kin.x - c.x,
        dy = kin.y - c.y,
        along = dx * wind.x + dy * wind.y,
        across = Math.abs(-dx * wind.y + dy * wind.x)
      const onScreen =
        c.x > s.camera.x + 30 &&
        c.x < s.camera.x + s.view.w - 30 &&
        c.y > s.camera.y + 60 &&
        c.y < s.camera.y + s.view.h - 70
      if (along < 30 || along > 170 || !onScreen) continue
      const v = across * 2 + Math.abs(along - 80)
      if (v < score) ((score = v), (best = c))
    }
    return best
  }
  let gifts = 0,
    sawDownwind = false
  for (let round = 0; round < 14 && !(await state()).team.includes('pip'); round++) {
    s = await state()
    const clock = s.shy && (await clockUpwindOf(s.shy, s))
    if (!clock) {
      // None in the right place just now: wait for the kin to settle somewhere else, or a head to regrow.
      await page.waitForTimeout(2500)
      continue
    }
    await tapWorld({ x: clock.x, y: clock.y - 7 })
    const got = await until(
      'the hero walks over and picks the clock',
      (s) => s.held || s.team.includes('pip') || s.seeds > 0,
      15000,
    )
    if (!got.held) continue
    assert.ok(got.firsts.length >= 1)
    await page.waitForTimeout(500)
    // Blow: E, or on a phone a tap on the hero.
    if (mobile) await tapWorld({ x: got.hero.x, y: got.hero.y - 12 })
    else await page.keyboard.press('e')
    const flying = await until('the seeds fly', (s) => s.seeds >= 8 && !s.held, 4000)
    assert.ok(flying.firsts.includes('first-puff'))
    if (!sawDownwind) {
      // Every seed travels the way the wind blows.
      const a = await page.evaluate(() => window.edumonDev.play.seeds())
      await page.waitForTimeout(700)
      const b = await page.evaluate(() => window.edumonDev.play.seeds())
      const n = Math.min(a.length, b.length)
      assert.ok(n >= 4, 'seeds in the air to watch')
      const mean = (list, k) => list.slice(0, n).reduce((sum, p) => sum + p[k], 0) / n
      const moved = { x: mean(b, 'x') - mean(a, 'x'), y: mean(b, 'y') - mean(a, 'y') }
      const along = moved.x * wind.x + moved.y * wind.y
      assert.ok(along > 8, `the seeds drift downwind (moved ${along.toFixed(1)} along the wind)`)
      assert.ok(Math.abs(-moved.x * wind.y + moved.y * wind.x) < along, 'and more along it than across it')
      sawDownwind = true
    }
    gifts++
    await until(
      'the seeds come down',
      (s) =>
        s.team.includes('pip') ||
        (s.seeds === 0 && (!s.shy || ['hide', 'sit', 'peek', 'come'].includes(s.shy.state))),
      20000,
    )
    assert.equal(await overlayHidden(), true, 'no card opened for any of it')
  }
  s = await until('a few gifts of seeds and the Spriglet joins', (s) => s.team.includes('pip'), 30000)
  assert.ok(sawDownwind, 'the seeds were seen to go downwind')
  assert.ok(gifts >= 2, 'it took more than one puff: ' + gifts)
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
