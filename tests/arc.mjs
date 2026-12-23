// Run against the Vite dev server: BASE_URL=http://127.0.0.1:5173/valley/ node --import tsx tests/arc.mjs
// MOBILE=1 plays with touch. SHOTS=<dir> saves pictures of what the child sees.
//
// Friends and mornings (docs/trail.md):
//   1. before the first friend a flag and the cottage answer in the valley, with no card;
//   2. while a friend is welcomed nothing asks anything; then the kin's plate, then the pill, then the arrow;
//   3. a kin that is ready comes out where it was found, is welcomed there with no card, stays, and can be tapped;
//   4. a child who has been away for hours comes back to a new morning, and is asked about what grew. With the page
//      left open and the field book over it, the morning comes when the book is closed;
//   5. the shy kin has come over and sits by the hero: the trail asks what it wants there, and points at the kin.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS

const browser = await chromium.launch()
try {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  const errors = []
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()))
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  const shot = (name) => shots && page.screenshot({ path: `${shots}/arc-${mobile ? 'mobile' : 'desktop'}-${name}.png` })
  const tapWorld = async (p) => {
    const at = await page.evaluate((q) => window.edumonWorld.toScreen(q), p)
    if (mobile) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.click(at.x, at.y)
  }
  const put = (x, y) => page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), { x, y })
  const said = (re) => page.locator('#notice', { hasText: re }).waitFor({ timeout: 10000 })
  const noCard = async (why) => assert.equal(await page.locator('#overlay').isHidden(), true, why)

  // ---- 1. before the first friend ----
  await page.evaluate(() => {
    const g = window.edumonDev.g
    g.living.t = Math.floor(g.living.t / 1440) * 1440 + 600
  })
  await put(-148, 45)
  await page.waitForTimeout(700)
  await tapWorld({ x: -148, y: 8 })
  await said(/^The flag (flies|lifts|hangs)/)
  await noCard('a flag opens no card')
  const { home } = await page.evaluate(async () => {
    const { home } = await import('/src/land.ts')
    return { home: { x: home.x, y: home.y } }
  })
  await put(home.x - 10, home.y + 24)
  await page.waitForTimeout(700)
  await tapWorld({ x: home.x, y: home.y - 6 })
  await said(/This is your cottage/)
  await noCard('and neither does the cottage by day')
  console.log('ok 1: before the first friend the valley answers with no card')

  // For step 5: this game while there is no friend yet, with a shy kin that trusts the hero.
  const bold = await page.evaluate(() => {
    const d = window.edumonDev,
      s = JSON.parse(JSON.stringify(d.g)),
      den = window.edumonWorld.openSpot({ x: 40, y: 60 })
    s.position = window.edumonWorld.openSpot({ x: den.x - 60, y: den.y })
    s.play.den = den
    s.play.trust = 0.6
    return JSON.stringify(s)
  })

  // ---- 2. the welcome ----
  // Well west of the river, so that it is off the screen and the arrow has somewhere to point.
  await put(-330, 0)
  await page.waitForTimeout(600)
  // What is on the screen is noted every frame from before the join, so nothing between two looks is missed.
  await page.evaluate(() => {
    const seen = (window.__seen = []),
      up = (sel) => !!document.querySelector(sel)?.getClientRects().length
    const look = () => {
      seen.push({
        at: performance.now(),
        party: document.body.classList.contains('celebrating'),
        plate: up('#hud .lead'),
        pill: up('#hud .goal'),
        arrow: up('.valley-arrow:not([hidden])'),
      })
      requestAnimationFrame(look)
    }
    const d = window.edumonDev
    d.befriend('pip', { x: -362, y: 5 })
    look()
  })
  await page.waitForTimeout(500)
  await shot('2-join')
  await page.waitForFunction(() => window.__seen.at(-1).arrow, null, { timeout: 20000 })
  const seen = await page.evaluate(() => window.__seen)
  assert.ok(seen.some((s) => s.party))
  assert.deepEqual(seen.filter((s) => s.party && (s.pill || s.arrow || s.plate)).slice(0, 3), [], 'the welcome has the screen to itself')
  const since = (key) => seen.find((s) => s[key]).at - seen.findLast((s) => s.party).at
  assert.ok(since('plate') <= since('pill') && since('pill') < since('arrow'), `plate ${since('plate')}, pill ${since('pill')}, arrow ${since('arrow')}`)
  await noCard('and there is no card')
  console.log(`ok 2: after the welcome the plate comes, the pill ${Math.round(since('pill'))} ms after it ends, and the arrow at ${Math.round(since('arrow'))} ms`)

  // ---- 3. one more comes out, and stays ----
  const spot = await page.evaluate(async () => {
    const { spotsFor, stageOf } = await import('/src/curiosity/emergence.ts')
    const d = window.edumonDev,
      g = d.g
    g.play.firsts['first-water'] = 5
    g.valley = { day: 100, brewing: null }
    ;(g.curiosity.ready ??= {}).stone = 1
    const at = spotsFor(g, 'stone')[0]
    return { x: at.x, y: at.y, stage: stageOf(g, 'stone') }
  })
  assert.equal(spot.stage, 'ready')
  await page.locator('#hud .goal', { hasText: 'Someone is about to come out. Who is it?' }).waitFor({ timeout: 8000 })
  // Its sign waits with it. The world looks for signs once a second.
  await page.waitForFunction(() => window.edumonWorld.signs.some((s) => s.id === 'stone'), null, { timeout: 5000 })
  const near = await page.evaluate((s) => window.edumonWorld.openSpot({ x: s.x + 34, y: s.y + 30 }), spot)
  await put(near.x, near.y)
  await page.waitForFunction(() => document.body.classList.contains('celebrating'), null, { timeout: 30000 })
  await page.waitForTimeout(900)
  await shot('3-welcome')
  await noCard('it is welcomed in the valley')
  const there = await page.evaluate(() => window.edumonWorld.friends())
  assert.deepEqual(there.map((f) => f.id), ['stone'])
  assert.ok(Math.hypot(there[0].x - spot.x, there[0].y - spot.y) < 20, 'it stands where it came out')
  await page.locator('.celebrate-line', { hasText: 'Everything good happens slowly' }).waitFor({ timeout: 20000 })
  await page.waitForFunction(() => !document.body.classList.contains('asking') && !window.edumonWorld.filming, null, { timeout: 20000 })
  // The child walks off, and it comes along.
  await put(0, 0)
  // They come running, and are told apart once each is in its place in the line.
  await page.waitForFunction(
    () => {
      const w = window.edumonWorld,
        lead = w.partnerAt(),
        [f] = w.friends(),
        was = window.__was
      window.__was = f
      return was && Math.hypot(f.x - was.x, f.y - was.y) < 0.1 && Math.hypot(f.x, f.y) < 110 && Math.hypot(f.x - lead.x, f.y - lead.y) > 24 && Math.hypot(f.x, f.y) > 24
    },
    null,
    { timeout: 15000, polling: 300 },
  )
  await shot('3-line')
  const [mate] = await page.evaluate(() => window.edumonWorld.friends())
  assert.ok(Math.hypot(mate.x, mate.y) < 110, 'it stays with the hero: ' + JSON.stringify(mate))
  // It stands among flowers here. The tap means the friend, not the plant behind it.
  await tapWorld({ x: mate.x, y: mate.y - 12 })
  await page.locator('#overlay .bio').waitFor({ timeout: 8000 })
  assert.match(await page.locator('#overlay').innerText(), /Shardle/)
  await page.keyboard.press('Escape')
  await page.locator('#overlay').waitFor({ state: 'hidden' })
  console.log('ok 3: a kin comes out, is welcomed with no card, travels along, and a tap opens its page')

  // ---- 4. away for a night ----
  const evening = await page.evaluate(() => {
    const d = window.edumonDev,
      g = d.g,
      at = window.edumonWorld.openSpot({ x: g.position.x + 70, y: g.position.y + 30 })
    g.living.t = Math.floor(g.living.t / 1440) * 1440 + 20 * 60
    g.play.sown.push({ x: at.x, y: at.y, t: g.living.t - 100 })
    d.persist()
    return g.living.t
  })
  // Six hours pass before the page is opened again: the stamp in the save is set back by that much.
  await page.goto('about:blank')
  await page.goto(base.replace(/[^/]*$/, '') + 'favicon.svg').catch(() => undefined)
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => /"living"/.test(localStorage.getItem(k) ?? ''))
    const save = JSON.parse(localStorage.getItem(key))
    save.play.left -= 6 * 3600 * 1000
    localStorage.setItem(key, JSON.stringify(save))
  })
  await page.goto(base)
  await page.locator('#hud .dial').waitFor()
  await said(/^Good morning\. It is 06:0\d\.$/)
  await page.locator('#hud .goal', { hasText: 'What did the little seed turn into?' }).waitFor()
  await page.waitForTimeout(900)
  await shot('4-morning')
  const now = await page.evaluate(() => ({ t: window.edumonDev.g.living.t, friends: window.edumonWorld.friends().length }))
  assert.ok(now.t - evening >= 600 && now.t - evening < 620, 'it is the next morning')
  assert.equal(now.friends, 1, 'and the friend is still there')
  // Straight back again: no second morning.
  await page.reload()
  await page.locator('#hud .dial').waitFor()
  await page.waitForTimeout(2500)
  assert.ok((await page.evaluate(() => window.edumonDev.g.living.t)) - now.t < 60, 'a reload is not a night')
  // The page is left open with the field book over the valley, and hours go by.
  await page.evaluate(() => {
    const hidden = (v) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => v })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    window.edumonDev.g.living.t += 14 * 60
    document.querySelector('#hud .book-link').click()
    hidden(true)
    const real = Date.now
    Date.now = () => real() + 9 * 3600 * 1000
    hidden(false)
  })
  await page.locator('.paper.fieldbook').waitFor()
  const left = await page.evaluate(() => window.edumonDev.g.living.t)
  // Whatever saves in between, the hours away are not forgotten.
  await page.evaluate(() => window.edumonDev.persist())
  await page.keyboard.press('Escape')
  await said(/^Good morning\. It is 06:0\d\.$/)
  const woke = await page.evaluate(() => window.edumonDev.g.living.t)
  assert.ok(woke - left >= 360, 'the clock moved on to the morning: ' + (woke - left))
  await page.locator('#hud .book-link').click()
  await page.locator('.paper.fieldbook').waitFor()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  assert.ok((await page.evaluate(() => window.edumonDev.g.living.t)) - woke < 60, 'and only once')
  // The same with the last card of a kin moment left open: the morning comes when it is put away.
  await page.evaluate(() => window.edumonDev.moment('fire'))
  await page.waitForTimeout(800)
  await page.evaluate(() => window.edumonDev.finishMoment())
  for (let i = 0; i < 30 && !(await page.locator('.km-end').isVisible()); i++) {
    if (await page.locator('.km-ask').isVisible()) await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
  await page.locator('.km-end').waitFor()
  const before = await page.evaluate(() => {
    const hidden = (v) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => v })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    window.edumonDev.g.living.t += 14 * 60
    // Away from the fire's own place: on a dry day the next real one would start there as soon as this one is over.
    Object.assign(window.edumonDev.g.position, { x: 0, y: 0 })
    hidden(true)
    const real = Date.now
    Date.now = () => real() + 9 * 3600 * 1000
    hidden(false)
    return window.edumonDev.g.living.t
  })
  await (mobile ? page.locator('.km-done').tap() : page.locator('.km-done').click())
  await said(/^Good morning\. It is 06:0\d\.$/)
  assert.ok((await page.evaluate(() => window.edumonDev.g.living.t)) - before >= 360, 'the morning came with the card put away')
  console.log('ok 4: after hours away it is a new morning, and the pill asks about what grew')

  // ---- 5. the shy kin sits beside the hero ----
  const own = await browser.newContext({ viewport: page.viewportSize(), isMobile: mobile, hasTouch: mobile })
  await own.addInitScript((v) => localStorage.setItem('edumon.save.v1', v), bold)
  const p = await own.newPage()
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  await p.goto(base)
  await p.locator('#hud .dial').waitFor()
  // It may jump after a seed on its way. Twenty seconds of the game's own time are enough for that: on a busy machine they
  // take longer.
  const steps = () => p.evaluate(() => window.edumonDev.physics.state().tick)
  await p.waitForFunction(() => window.edumonDev.play.state().shy?.state === 'sit' || window.edumonDev.physics.state().tick > 1200, undefined, { timeout: 120000 })
  assert.equal(await p.evaluate(() => window.edumonDev.play.state().shy?.state), 'sit', `after ${await steps()} steps the shy kin does not sit by the hero`)
  await p.waitForTimeout(300)
  const asked = await p.evaluate(() => {
    const d = window.edumonDev
    return { q: d.question(), shy: d.play.state().shy, hero: d.g.position }
  })
  assert.equal(asked.q.text, 'What is the shy one asking for?')
  assert.ok(Math.hypot(asked.q.target.x - asked.shy.x, asked.q.target.y - asked.shy.y) < 30, 'the question is where the kin is')
  assert.ok(Math.hypot(asked.shy.x - asked.hero.x, asked.shy.y - asked.hero.y) < 100, 'and that is beside the hero')
  if (shots) {
    await p.locator('#hud .goal', { hasText: 'What is the shy one asking for?' }).waitFor({ timeout: 70000 })
    await p.screenshot({ path: `${shots}/arc-${mobile ? 'mobile' : 'desktop'}-5-shy.png` })
  }
  await own.close()
  console.log('ok 5: the shy kin beside the hero is asked about there')

  assert.deepEqual(errors, [], 'no page errors')
  console.log('ok: no page errors')
} finally {
  await browser.close()
}
