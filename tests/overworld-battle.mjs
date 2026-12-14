// Battles in the valley, through the real interface: the ring on the ground, the panel at the bottom, the moves,
// the Together combos and the win. Needs the Vite dev server (it uses the dev hooks window.edumonDev and
// window.edumonWorld). BASE_URL defaults to http://127.0.0.1:5173. MOBILE=1 uses touch and a phone-sized screen.
// SHOTS=<dir> saves screenshots along the way. The game clock is pinned: seed 7, minute 540 (a clear morning
// with the Sun low), the hero on the river bank at (129, 0).
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173'
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const viewport = mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await chromium.launch()
const errors = []
try {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  page.on('console', (m) => m.type() === 'error' && !/403/.test(m.text()) && errors.push('console: ' + m.text()))
  page.setDefaultTimeout(8000)
  await page.addInitScript(() => {
    Math.random = () => 0.42
  })
  await page.goto(`${BASE}/#t=540&seed=7`)
  await page.locator('#hud .dial').waitFor()
  assert.ok(await page.evaluate(() => typeof window.edumonDev === 'object'), 'this needs a dev build (npm run dev)')
  const press = (loc) => (mobile ? loc.tap() : loc.click())
  const shot = async (name) => shots && (await page.screenshot({ path: `${shots}/${name}-${mobile ? 'mobile' : 'desktop'}.png` }))
  const state = () => page.evaluate(() => window.edumonDev.battle.state())
  const buttons = () => page.evaluate(() => window.edumonDev.battle.buttons())
  const idle = async () => {
    for (let i = 0; i < 150; i++) {
      if (!(await state()).busy) return
      await wait(100)
    }
    throw new Error('the animation never finished')
  }
  const dialog = () => page.locator('[role="dialog"]')

  await page.evaluate(async () => {
    const game = await import('/src/game.ts')
    const d = window.edumonDev
    d.g.team = ['pip', 'dew', 'ember'].map((id) => {
      const m = game.companion(id)
      m.mastery = 3
      return m
    })
    d.g.lead = 'pip'
    d.g.together = []
    d.render()
  })
  const said = await page.evaluate(() => window.edumonDev.startBattle('stone', { x: 129, y: 0 }, { x: 100, y: -26 }))
  assert.match(said, /appeared/i)
  await wait(1500)
  let s = await state()
  assert.equal(s.active, true, 'the ring is up')
  assert.equal(s.out.length, 3, 'three companions are out')
  assert.equal(await page.locator('#stage').isHidden(), true, 'the old battle screen is not shown')
  assert.ok((await page.locator('.cb-move').count()) >= 4, 'four move buttons')
  const tall = await page.locator('.cb-btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
  assert.ok(tall.every((h) => h >= 64), 'move buttons are at least 64 px tall: ' + tall)
  await shot('01-ring')

  // The Together button is not ready, and says why.
  await press(page.locator('[data-together]'))
  assert.match((await state()).log, /meter/i)

  // Walk the water companion to the river: a water move lights up there.
  await press(page.locator('[data-pick="dew"]'))
  assert.equal((await state()).selected, 'dew')
  const before = await state()
  const me = before.units.find((u) => u.who === 'dew')
  const target = { x: me.x + 46, y: me.y + 8 }
  const at = await page.evaluate((p) => window.edumonWorld.toScreen(p), target)
  if (mobile) await page.touchscreen.tap(at.x, at.y)
  else await page.mouse.click(at.x, at.y)
  await wait(120)
  assert.equal((await state()).busy, true, 'walking is animated, not a jump')
  await idle()
  s = await state()
  assert.equal(s.stepped, true, 'the step is used')
  const moved = s.units.find((u) => u.who === 'dew')
  assert.ok(Math.hypot(moved.x - me.x, moved.y - me.y) > 5, 'the companion walked')
  const labels = await buttons()
  console.log('dew buttons', JSON.stringify(labels))
  assert.ok(labels.some((b) => b.glowing && b.label), 'a move shows a boost label here')
  await shot('02-boosted')

  // Use boosted moves with each companion until the meter is full.
  let guard = 0
  while ((await state()).meter < 2 && guard++ < 12) {
    const st = await state()
    for (const id of st.out) {
      if ((await state()).meter >= 2) break
      await press(page.locator(`[data-pick="${id}"]`))
      const bs = await buttons()
      const i = Math.max(0, bs.findIndex((b) => b.glowing))
      await page.evaluate((i) => window.edumonDev.battle.move(i), i)
      await wait(500)
      if (guard === 1 && id === 'dew') await shot('03-move-midflight')
      await idle()
      if (await dialog().count()) await press(dialog().locator('[data-do="close"]').last())
      if (!(await state()).active) break
    }
  }
  s = await state()
  console.log('meter', s.meter, 'log', s.log)
  if (s.active && s.meter >= 2) {
    await page.keyboard.press('t')
    await wait(300)
    assert.ok(await page.locator('.cb-opt').count(), 'the picker lists the pairs')
    await shot('04-together-picker')
    const opts = page.locator('.cb-opt')
    const n = await opts.count()
    await press(opts.nth(n - 1))
    for (let i = 0; i < 40 && !(await state()).busy; i++) await wait(50)
    assert.equal((await state()).busy, true, 'the combo plays')
    await wait(900)
    await shot('05-combo')
    await idle()
    if (await dialog().count()) {
      console.log('card:', (await dialog().innerText()).replace(/\s+/g, ' ').slice(0, 160))
      await shot('06-discovery')
      await press(dialog().locator('[data-do="close"]').last())
    }
    assert.equal((await state()).meter, 0, 'the meter is spent')
  }

  // Win.
  for (let i = 0; i < 40; i++) {
    if (await dialog().count()) {
      const text = await dialog().innerText()
      if (/Victory/.test(text)) break
      await press(dialog().locator('[data-do="close"]').last())
      await wait(200)
      continue
    }
    const st = await state()
    if (!st.active) break
    if (st.busy) {
      await wait(150)
      continue
    }
    await page.evaluate(() => {
      const b = window.edumonDev.battle
      b.move(0)
    })
    await wait(300)
  }
  await dialog().waitFor()
  assert.match(await dialog().innerText(), /Victory/)
  await shot('07-victory')
  await press(dialog().locator('[data-do="close"]').last())
  await wait(2500)
  assert.equal((await state()).active, false, 'the ring is gone')
  const g = await page.evaluate(() => ({ battle: window.edumonDev.g.battle, wins: window.edumonDev.g.wins, together: window.edumonDev.g.together }))
  assert.equal(g.battle, null)
  assert.ok(g.wins >= 1)
  console.log('found together:', JSON.stringify(g.together))
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
