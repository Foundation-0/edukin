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
//   6. a few such gifts and it joins, in the world, with no card, in a celebration (a burst, its name in big
//      letters, a sketch that flies to the book) that the rest of the screen waits for;
//   7. the sketches are in the field book, and all of it is still there after a reload;
//   8. a kin that has come to sit by the hero looks from the hero to a clock and back, the clock glows, it hops at
//      the clock after about 20 s, and after long patience brings a clock and puts it in the hero's hand;
//   9. seeds that come down on the river float and drift before they go; the wind is drawn near the hero at the
//      seeds' own speed;
//  10. a clock picked by a tap is picked from where the hero can be seen, and its seeds leave one after another;
//  11. the player's own kin is glad of a stroke and no page opens; a rock, a fence, a log answer a first touch in the
//      valley, and the second touch opens the lens.
//
// Nothing is forced through a dev hook. The page's dev handle is only read: where the kin is, what it is doing,
// where the ripe clocks stand. Math.random is pinned so the weather seed, and with it the wind, is the same each run.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { skyAt } from '../src/living/almanac.ts'
import { river, water } from '../src/land.ts'
import { specimensOf } from '../src/living/specimens.ts'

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
  /** Watches the page for the join celebration: when the body gets 'celebrating', the big name, a flying sketch. */
  const recordCelebration = (pg) =>
    pg.addInitScript(() => {
      const rec = (window.__cel = { started: 0, ended: 0, name: '', flyer: false, flyerAfterName: false })
      new MutationObserver(() => {
        const on = document.body?.classList.contains('celebrating')
        if (on && !rec.started) rec.started = performance.now()
        const n = document.querySelector('.celebrate-name')
        if (n) rec.name = n.dataset.name
        if (rec.started && !rec.ended && document.querySelector('img.sketch-flyer')) {
          rec.flyer = true
          rec.flyerAfterName = !!rec.name
        }
        if (!on && rec.started && !rec.ended) rec.ended = performance.now()
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
    })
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
    await recordCelebration(page)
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
  // In its tuft from the first moment: hiding, or already peeking out (the creator can close a few seconds before
  // the first frame on a slow phone, and it peeks every few seconds).
  assert.ok(
    s.shy && (s.shy.state === 'hide' || s.shy.state === 'peek'),
    'a Spriglet is hiding in the meadow from the first moment: ' + s.shy?.state,
  )
  assert.ok(far(s.shy, s.hero) < 200, 'near enough to be seen')

  // ---- 2. a gust, and it cannot help itself ----
  s = await until(
    'the first gust sends seeds past the kin and it catches one',
    (s) => s.shy?.caught > 0,
    15000,
  )
  // A seed the wind brought is a quiet bonus: nothing is written down until the child sends one.
  assert.ok(!s.firsts.includes('first-catch'), 'the free catch is not a logged discovery')
  assert.ok(s.shy.trust < 0.2, 'seeds the wind brought are only a game: ' + s.shy.trust)
  assert.equal(await overlayHidden(), true, 'nothing opened')
  // In its tuft: hiding, or peeking out of it. It has had its fill, so the seeds still to come by leave it there.
  s = await until('it goes back to its tuft', (s) => ['hide', 'peek'].includes(s.shy?.state) && s.seeds === 0, 40000)
  // The wind is drawn near the hero, at the seeds' own pace.
  const wild = await page.evaluate(() => window.edumonDev.play.state())
  assert.ok(wild.nearStreaks >= 1, 'a few ribbons of wind drift near the hero: ' + wild.nearStreaks)
  console.log('ok 1: a quiet screen, then a gust and a leap that are only a hello')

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
  // The distance is taken once the kin has settled in the grass. The wind brings it seeds of its own, and a leap can
  // pass within 30 units of the hero before it goes back to its tuft. Measured from the middle of such a leap, "closer
  // than it was" would ask a wild kin to come nearer than it dares.
  s = await until(
    'it settles in the grass, or by the hero',
    (s) => ['hide', 'peek', 'sit'].includes(s.shy?.state),
    40000,
  )
  const gap = far(s.shy, s.hero)
  // Closer than it was, or already at the hero's side if seeds brushed loose on the way won it over sooner.
  s = await until(
    'keeping still brings it closer by itself',
    (s) =>
      s.shy &&
      s.shy.state !== 'chase' &&
      (far(s.shy, s.hero) < gap - 15 || s.shy.state === 'sit' || s.firsts.includes('first-still')),
    // A tuft inside the ring it keeps to is near enough for a wild kin: then it comes once it is bold, and a
    // hundredth of trust for each second of rest takes most of a minute, with chases in between.
    90000,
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
  /**
   * A tap this near to the hero's body (world units) means the hero, and with a clock in the hand it blows: SELF_R in
   * src/physics/hands.ts and a little more. While the hero walks, the way covered between the look and the tap counts
   * too, which on a busy machine is a good stretch.
   */
  const selfR = (walking) => (walking ? 60 : 27)
  const onHero = (p, hero, walking) => Math.hypot(p.x - hero.x, p.y - (hero.y - 12)) < selfR(walking)
  /** A tap on the ground at a world point, or as near to it as the screen and the buttons on it allow. */
  const tapGround = async (p, s, walking = false) => {
    const x = Math.min(Math.max(p.x, s.camera.x + 20), s.camera.x + s.view.w - 20),
      y = Math.min(Math.max(p.y, s.camera.y + 20), s.camera.y + s.view.h - 20)
    const at = await page.evaluate(
      ({ to, hero, self }) => {
        const w = window.edumonWorld,
          a = w.toScreen(to),
          h = w.toScreen(hero),
          body = w.toScreen({ x: hero.x, y: hero.y - 12 }),
          edge = w.toScreen({ x: hero.x + self, y: hero.y - 12 }).x - body.x
        // Step back toward the hero until the point is on the valley itself, not on a button drawn over it, and
        // never as far back as the hero: that would be a breath and not a walk.
        for (let k = 0; k <= 6; k++) {
          const x = a.x + ((h.x - a.x) * k) / 8,
            y = a.y + ((h.y - a.y) * k) / 8
          if (Math.hypot(x - body.x, y - body.y) < edge) break
          if (document.elementFromPoint(x, y)?.id === 'world') return { x, y }
        }
        return null
      },
      { to: { x, y }, hero: s.hero, self: selfR(walking) },
    )
    if (at) await (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y))
  }
  /** Walks to a world point with taps on the ground, however far off the screen it is. */
  const walkTo = async (p, near, ms) => {
    const end = Date.now() + ms
    let s = await state(),
      walking = false
    // A place under the hero's own hand has been reached: one more tap there would blow the clock on the way, and with
    // two or three of those the kin was won over before any seed had been watched.
    while (Date.now() < end && far(s.hero, p) > near && !onHero(p, s.hero, walking) && !s.team.includes('pip')) {
      await tapGround(p, s, walking)
      await page.waitForTimeout(650)
      // A tap on the way can fall on a landmark, which has a card of its own. Close it and walk on.
      if (!(await overlayHidden())) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
      }
      const next = await state()
      walking = far(next.hero, s.hero) > 1
      s = next
    }
    return s
  }
  /**
   * The hero has come to a stop and no card lies over the valley. A ground tap can fall on the picture of a rock, and
   * the rock's card opens only when the hero gets there, which may be after the walk was given up. The valley waits
   * under a card, so it has to be closed before anything else can happen.
   */
  const settled = async () => {
    let was = await state()
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(200)
      const open = !(await overlayHidden())
      if (open) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(300)
      }
      const now = await state()
      if (!open && far(now.hero, was.hero) < 0.5) return now
      was = now
    }
    return was
  }
  const ripeClocks = () =>
    page.evaluate(() =>
      window.edumonDev.play
        .clocks()
        // The wind may have had some seeds of a head already. One with fewer than eight left is passed over here.
        .filter((c) => c.head === 'clock' && (window.edumonDev.play.thinned()[c.key] ?? 0) <= 3)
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
    inSight = false,
    streamed = false,
    trustBefore
  for (let round = 0; round < 16; round++) {
    s = await settled()
    if (joined(s)) break
    if (s.shy.trust >= 1) {
      // Won over, with the river between them: it waits on its bank. Go round to it.
      await walkTo(s.shy, 30, 25000)
      await maybe(joined, 8000)
      continue
    }
    if (!s.held) {
      const clocks = (await ripeClocks()).sort((a, b) => far(a, s.hero) - far(b, s.hero))
      // One in plain view on the screen if there is one. Else the nearest, and the hero walks up to it first.
      const clock = clocks.find((c) => onScreen(c, s)) ?? clocks[0]
      if (!clock) {
        // Every head nearby has been blown. They grow back.
        await page.waitForTimeout(3000)
        continue
      }
      if (!onScreen(clock, s)) {
        await walkTo(clock, 30, 9000)
        continue
      }
      await tapWorld({ x: clock.x, y: clock.y - 7 })
      const got = await maybe((s) => s.held || joined(s), 14000)
      if (!got?.held) continue
      // A clock is in the hand. That its seeds are a discovery is checked where they fly, below ('first-puff'):
      // nothing may have been found yet, since the opening gust can empty the heads on the walk to the kin before
      // the hero brushes them.
      assert.equal(got.held, true, 'the clock is in the hand')
      // 10. The child sees who picked it: beside the clock or in front of it, with little drawn over them. (Deep in
      // the woods every spot is under a crown, and the hero is shown through the leaves as they always are there.)
      if (far(got.hero, clock) < 26) {
        if (far(clock, { x: 0, y: 0 }) < 160)
          assert.ok(
            got.hidden <= 2,
            `the hero is in plain sight with the clock at ${clock.x},${clock.y}: ${got.hidden} of 5 parts covered at ${got.hero.x.toFixed(0)},${got.hero.y.toFixed(0)}`,
          )
        inSight = true
      }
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
    // Standing still first, with no card open: a breath is a tap on the hero, and it has to land where the hero is.
    s = await settled()
    if (joined(s)) break
    if (!s.held) continue
    trustBefore = (await state()).shy?.trust ?? trustBefore
    // Blow: E, or on a phone a tap on the hero.
    // (The hero may have taken a few more steps since the last look.)
    const { hero } = await state()
    if (mobile) await tapWorld({ x: hero.x, y: hero.y - 12 })
    else await page.keyboard.press('e')
    const flying = await until('the seeds fly', (s) => (s.seeds >= 8 && !s.held) || joined(s), 6000)
    gifts++
    if (joined(flying)) break
    assert.ok(flying.firsts.includes('first-puff'))
    // 10. The head empties over a breath. While the hero blows, some seeds fly and some still sit on the ball.
    for (let look = 0; look < 40 && !streamed; look++) {
      const [q, blowing] = await page.evaluate(() => {
        const p = window.edumonDev.play
        return [p.seeds().filter((q) => q.by === 'hero'), p.state().blowing]
      })
      streamed = q.some((q) => q.age > 0) && q.some((q) => q.age < 0)
      if (!blowing) break
      await page.waitForTimeout(40)
    }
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
      // The wind sends a seed of its own now and then, and the kin goes after that one too, so it can take a while.
      60000,
    )
    assert.equal(await overlayHidden(), true, 'no card opened for any of it')
  }
  s = await until('a few gifts of seeds and the Spriglet joins', (s) => s.team.includes('pip'), 30000)
  assert.ok(sawDownwind, 'the seeds were seen to go downwind')
  assert.ok(inSight, 'the hero stood beside a clock to pick it')
  assert.ok(streamed, 'the seeds left one after another, not all at once')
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
  // The join is the loudest moment of the first minutes: the name in big letters, a sketch that flies to the book.
  await page.waitForFunction(() => window.__cel.ended > 0, null, { timeout: 20000 })
  const cel = await page.evaluate(() => window.__cel)
  assert.equal(cel.name, 'Spriglet', 'its name was shown big')
  assert.ok(cel.flyer && cel.flyerAfterName, 'the sketch lifted off during the celebration')
  assert.ok(cel.ended - cel.started > 3000, 'it was given time: ' + Math.round(cel.ended - cel.started) + ' ms')
  assert.equal(await page.evaluate(() => document.body.classList.contains('celebrating')), false, 'and then it is over')
  assert.equal(await page.locator('.celebrate-name').count(), 0, 'the big name has gone')
  await page.locator('#hud .lead-name', { hasText: 'Spriglet' }).waitFor()
  console.log(`ok 4: ${gifts} gifts of seeds sent downwind, and the Spriglet joined where it stood, with a celebration`)

  // ---- 7. the book remembers, and so does the save ----
  await press(page.locator('#hud .book-link'))
  await page.locator('.paper.fieldbook').waitFor()
  assert.equal(
    await page.locator('#fb-tab-sketches').getAttribute('aria-selected'),
    'true',
    'the book opens at the sketches',
  )
  const titles = await page.locator('.sk-card h2').allInnerTexts()
  for (const title of ['It jumps for them', 'Seeds on the wind', 'It trusts me'])
    assert.ok(titles.includes(title), `"${title}" is sketched: ${titles}`)
  // Postcards of wonders and the lines told to a kin sit among the sketches. Each sketch asks a question, and now each
  // postcard does too, on its front.
  assert.equal(
    await page.locator('.sk-card .sk-wonder').count(),
    await page.locator('.sk-card:not(.sk-told)').count(),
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

  // ---- 11. your own kin loves a stroke, and things answer a touch before the lens ----
  // In the open: behind the cottage or the bean beds it is they that are seen, and a tap there is for them.
  await page.evaluate(() => {
    const d = window.edumonDev,
      o = Object.assign(d.g.position, d.openSpot({ x: 0, y: -100 }))
    window.edumonWorld.halt()
    window.edumonWorld.placePartner({ x: o.x + 26, y: o.y + 6 })
  })
  await page.waitForTimeout(600)
  // It moves as the hero does, so ask where it is right before each tap.
  let glad = 0
  for (let n = 0; n < 6 && glad < 2; n++) {
    const at = await page.evaluate(() => window.edumonWorld.partnerAt())
    if (at) await tapWorld({ x: at.x, y: at.y - 10 })
    await page.waitForTimeout(500)
    glad = Math.max(glad, (await state()).glad)
    assert.equal(await overlayHidden(), true, 'a stroke opens no page')
  }
  assert.ok(glad >= 2, 'it was glad of a stroke, and gladder of the next: ' + glad)
  // The same when it stands in front of the bean beds: the tap is on the kin, and not on the beds behind it.
  const beds = await page.evaluate(async () => {
    const { targets } = await import('/src/world.ts'),
      t = targets.find((q) => q.id === 'beans')
    return { x: t.x, y: t.y }
  })
  // The kin moves, so a stroke may have picked a seed head beside it. With one in the hand the kin waits downwind.
  for (let i = 0; i < 4 && (await state()).held; i++) {
    await page.keyboard.press('e')
    await page.waitForTimeout(2500)
  }
  await page.waitForTimeout(4500)
  await page.evaluate((q) => Object.assign(window.edumonDev.g.position, window.edumonDev.openSpot({ x: q.x, y: q.y + 40 })), beds)
  // It may be off after a seed just now. It is put there when it is back.
  let stands
  for (let i = 0; i < 100 && !(stands && far(stands, beds) < 30); i++) {
    await page.evaluate((q) => window.edumonWorld.placePartner({ x: q.x, y: q.y + 16 }), beds)
    await page.waitForTimeout(250)
    stands = await page.evaluate(() => window.edumonWorld.partnerAt())
  }
  assert.ok(stands.y > beds.y && far(stands, beds) < 30, 'the kin stands in front of the beds: ' + JSON.stringify([stands, beds, await state()]))
  await tapWorld({ x: stands.x, y: stands.y - 13 })
  await page.waitForTimeout(500)
  assert.equal(await overlayHidden(), true, 'the beds behind the kin stay shut')
  assert.ok((await state()).glad >= 1, 'and it is glad')
  await page.waitForTimeout(4500)
  for (const [kind, taxa, word] of [
    ['rock', undefined, 'Knock on'],
    ['structure', ['fence'], 'Knock on'],
    ['structure', ['deadlog'], 'Roll'],
  ]) {
    // Stand beside one and touch it. Where something else is nearer, the key goes to that, so try the next one.
    let met
    const wanted = specimensOf('valley').filter((s) => s.kind === kind && (!taxa || taxa.includes(s.taxon)))
    for (const s of wanted) {
      const by = await page.evaluate((p) => window.edumonDev.openSpot(p), { x: s.x + (s.block?.rx ?? 6) + 12, y: s.y + 6 })
      if (!by || far(by, s) > 44) continue
      await page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), by)
      await page.waitForTimeout(300)
      const hint = mobile ? word : await page.locator('#keys').innerText()
      if (!hint.includes(word)) continue
      await page.keyboard.press('e')
      await page.waitForTimeout(700)
      const touched = await page.evaluate(() => window.edumonWorld.attending)
      // Its neighbour may be the nearer one. It is as good, and touching it again would be its second touch.
      met = wanted.find((w) => w.id === touched)
      if (met) break
      // It may have been a pebble or a stick in the grass that was nearer: that is put down again.
      if ((await state()).holding !== 'none') await page.keyboard.press('Shift+E')
      if (!(await overlayHidden())) await page.keyboard.press('Escape')
      await page.waitForTimeout(300)
    }
    assert.ok(met, `a ${taxa ?? kind} beside the hero answers a touch, and the hint said "${word}"`)
    assert.equal(await overlayHidden(), true, `a first touch of the ${met.taxon} is answered in the valley`)
    // The kin may have begun to wonder about something meanwhile. Then the button says so, and E asks it first.
    const says = async () => (await page.locator('#keys').innerText()).replace(/\s+/g, ' ')
    for (let i = 0; i < 3 && /Ask /.test(await says()); i++) {
      await page.keyboard.press('e')
      await page.waitForTimeout(700)
    }
    const offered = await says()
    await page.keyboard.press('e')
    await page
      .waitForFunction(() => !document.querySelector('#overlay').hidden, null, { timeout: 5000 })
      .catch(() => assert.fail(`the ${met.taxon} opens the lens at the next E. The button said "${offered}"`))
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.querySelector('#overlay').hidden, null, { timeout: 5000 })
  }
  console.log('ok 5b: your own kin is glad of a stroke, and a rock, a fence and a log answer before the lens opens')

  // ---- 8 and 9. a second game, in its own browser: the kin asks without words; seeds float; the wind is drawn ----
  // Each of these games has a browser of its own, so none of them finds another's save.
  const labs = []
  try {
    const openLab = async (setup) => {
      const lab = await browser.newContext({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        isMobile: mobile,
        hasTouch: mobile,
      })
      labs.push(lab)
      const pg = await lab.newPage()
      pg.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
      await pg.addInitScript((r) => {
        Math.random = () => r
      }, RANDOM)
      if (setup) await pg.addInitScript(setup.fn, setup.arg)
      await pg.goto(base)
      await skipCreator(pg)
      await pg.locator('#hud .dial').waitFor()
      return pg
    }
    const read = (pg) =>
      // A page that was just loaded again has no world for a moment.
      pg.waitForFunction(() => window.edumonWorld?.stage && window.edumonDev?.play).then(() => pg.evaluate(() => {
        const d = window.edumonDev,
          w = window.edumonWorld.stage
        return { ...d.play.state(), hero: w.hero, camera: w.camera, view: w.size, team: d.g.team.map((m) => m.id) }
      }))
    const wait = async (pg, what, test, ms = 20000) => {
      const end = Date.now() + ms
      let r
      while (Date.now() < end) {
        r = await read(pg)
        if (test(r)) return r
        await pg.waitForTimeout(100)
      }
      assert.fail(`${what} (waited ${ms / 1000} s; kin ${JSON.stringify(r.shy)}, glow ${r.glow}, held ${r.held})`)
    }

    // 9a. A fresh game: the wind is drawn near the hero at about the seeds' pace, and seeds that come down on the
    // river float and are carried before they go.
    let pg = await openLab()
    await wait(pg, 'the meadow has drawn its first frame', (r) => r.shy, 8000)
    const bank = { x: river(330) - 70, y: 330 }
    const stood = await pg.evaluate((p) => {
      const at = window.edumonDev.openSpot(p) ?? p
      Object.assign(window.edumonDev.g.position, at)
      return at
    }, bank)
    await pg.waitForTimeout(300)
    // A seed of the player's lets go over the middle of the river, well out of the kin's sight.
    await pg.evaluate((p) => window.edumonDev.play.dropSeed(p.x, p.y), { x: river(330) - wind.x * 24, y: 330 - wind.y * 24 })
    // The wind pulls seeds off the heads that stand near the bank too, and some of those come down on the river. So
    // this looks at the player's own seed: it floats, it is carried downstream, and it is gone after a few seconds.
    const mine = async () => (await pg.evaluate(() => window.edumonDev.play.floating())).find((f) => f.by === 'hero')
    const untilMine = async (what, test, ms) => {
      for (const end = Date.now() + ms; Date.now() < end; await pg.waitForTimeout(100)) {
        const f = await mine()
        if (test(f)) return f
      }
      assert.fail(what + ` (waited ${ms / 1000} s)`)
    }
    const floating = await wait(pg, 'a seed floats on the water', (r) => r.floaters > 0, 8000)
    assert.ok(floating.floaters >= 1)
    const f0 = await untilMine('the player seed floats on the water', (f) => !!f, 8000)
    // Its own age is the clock here (seconds of the game), so a busy machine does not cut the ride short.
    const f1 = await untilMine('it floats on for more than a second', (f) => f && f.age > f0.age + 1.2, 12000)
    assert.ok(f0 && f1 && f1.n === f0.n && f1.age > f0.age, 'it is still afloat a moment later')
    // Over a second and a half of its own time: a busy machine shows fewer seconds of the valley than of the wall.
    const drift = ((f1.y - f0.y) / (f1.age - f0.age)) * 1.5
    assert.ok(drift > 8, 'carried downstream, not gone where it fell: ' + drift.toFixed(1))
    const done = await wait(pg, 'the seed has floated away and it is written down', (r) => r.firsts.includes('first-water'), 8000)
    assert.ok(done.floaters === 0 || done.firsts.includes('first-water'))
    await untilMine('and it is gone after a few seconds', (f) => !f, 8000)
    // The streaks near the hero, and their speed against the wind (the kin has come over by now; they are not its business).
    // Each streak is measured against the wind at its own place and height, which is the wind a seed there
    // rides (it is weaker low down and behind a tree), and on the game's own clock, not the wall's.
    const ratios = []
    const streakNow = () =>
      pg.evaluate(() => {
        const d = window.edumonDev
        const list = d.play.streaksNow().map((q) => ({ ...q, wind: d.physics.field(q.x, q.y, 1.3).wind }))
        return { sim: d.physics.state().sim, list }
      })
    for (let k = 0; k < 8; k++) {
      const a = await streakNow()
      await pg.waitForTimeout(220)
      const later = await streakNow(),
        b = new Map(later.list.map((q) => [q.id, q])),
        seconds = later.sim - a.sim
      if (seconds < 0.1) continue
      for (const q of a.list) {
        const to = b.get(q.id)
        if (!to) continue
        ratios.push(Math.hypot(to.x - q.x, to.y - q.y) / seconds / (Math.hypot(q.wind.x, q.wind.y) * 7))
      }
    }
    assert.ok(ratios.length >= 4, 'streaks to measure: ' + ratios.length)
    ratios.sort((x, y) => x - y)
    const mid = ratios[Math.floor(ratios.length / 2)]
    assert.ok(mid > 0.7 && mid < 1.4, 'the wind streaks move at about the seeds pace, not faster: ' + mid.toFixed(2))
    await pg.close()
    console.log('ok 6: seeds on the river float and drift before they go, and the wind is drawn at their pace')

    // 8. A kin that has come to trust the hero: the asking, the hop, the fetching. A fresh game saved, then a bolder
    // kin written into that save, exactly as if the patient child had got that far.
    const first = await openLab()
    await wait(first, 'a kin in the meadow', (r) => r.shy, 8000)
    await first.waitForTimeout(4600)
    const raw = await first.evaluate(() => localStorage.getItem('edumon.save.v1'))
    await first.close()
    const bold = JSON.parse(raw)
    bold.play.trust = 0.6
    pg = await openLab({
      fn: (json) => {
        // Once only: a reload of this page must find the game as the game saved it.
        if (sessionStorage.getItem('seeded')) return
        sessionStorage.setItem('seeded', '1')
        localStorage.setItem('edumon.save.v1', json)
      },
      arg: JSON.stringify(bold),
    })
    let r = await wait(pg, 'a bold kin comes and sits by the hero', (r) => r.shy?.state === 'sit', 40000)
    assert.ok(r.shy.trust >= 0.59, 'its trust was kept: ' + r.shy.trust)
    const looks = new Set(),
      faces = new Set()
    let glowed = false
    r = await wait(
      pg,
      'it looks from the hero to a clock and back, and the clock glows',
      (r) => {
        if (r.shy?.state === 'sit') {
          looks.add(r.shy.look)
          faces.add(r.shy.face)
          glowed ||= !!r.glow
        }
        return looks.has('clock') && looks.has('hero') && faces.size === 2 && glowed
      },
      70000,
    )
    // After about twenty seconds sitting with no seed sent, it hops at the clock, once.
    r = await wait(pg, 'it hops at the clock', (r) => r.shy?.state === 'nudge', 90000)
    assert.ok((await pg.evaluate(() => window.edumonDev.g.play.nudged)) === true, 'and that is remembered')
    // With full patience it fetches a clock and puts it in the hero's hand.
    let carried
    r = await wait(
      pg,
      'it picks a clock and carries it',
      (r) => {
        carried ||= r.carried
        return !!r.carried
      },
      120000,
    )
    carried = r.carried
    r = await wait(pg, 'it puts the clock in the hero hand', (r) => r.held && !r.carried, 20000)
    const heads = await pg.evaluate(() => window.edumonDev.play.clocks())
    assert.equal(heads.find((c) => c.key === carried)?.head, 'bare', 'the clock it took is off its stalk')
    assert.equal(await pg.evaluate(() => document.querySelector('#overlay').hidden), true, 'no card for any of it')
    // A page closed with a clock in hand finds it still in the hero's hand, and the kin is as bold.
    await pg.waitForTimeout(4600)
    await pg.reload()
    await pg.locator('#hud .dial').waitFor()
    r = await wait(pg, 'the meadow again', (r) => r.shy, 8000)
    const back = await pg.evaluate(() => window.edumonDev.play.clocks())
    assert.equal(r.held, true, 'the clock is still in the hero hand after a reload')
    assert.equal(back.find((c) => c.key === carried)?.head, 'bare', 'and it is off its stalk, as it was')
    assert.equal(await pg.evaluate(() => JSON.parse(localStorage.getItem('edumon.save.v1')).play.held), carried, 'the save names the clock in the hand')
    assert.ok(r.shy.trust >= 0.59, 'the kin is as bold as it was: ' + r.shy.trust)
    await pg.close()
    console.log('ok 7: the kin looks at a clock, it glows, it hops at it, then brings one; none of it is lost on a reload')
  } finally {
    for (const lab of labs) await lab.close()
  }

  assert.deepEqual(errors, [], 'no errors on the page')
  console.log(`Passed: play in the valley (${mobile ? 'touch' : 'mouse and keys'}).`)
} finally {
  await browser.close()
}
