// Battles in the valley, through the real interface: the ring on the ground, the panel at the bottom, the moves,
// the Together combos and the win. Needs the Vite dev server (it uses the dev hooks window.edumonDev and
// window.edumonWorld). BASE_URL defaults to http://127.0.0.1:5173/valley/. MOBILE=1 uses touch and a phone-sized screen.
// SHOTS=<dir> saves screenshots along the way. The game clock is pinned: seed 7, minute 540 (a clear morning
// with the Sun low), the hero on the river bank at (129, 0).
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/\/+$/, '')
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
  await page.goto(`${BASE}/#t=540&seed=7&full`)
  await skipCreator(page)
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
  // A card on top owns the screen: the world's prompt chip is hidden, and the card's centre is the topmost thing.
  const assertCovered = async (what) => {
    await wait(400)
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#keys')).visibility), 'hidden', `the world prompt chip is hidden under ${what}`)
    const top = await page.evaluate(() => {
      const r = document.querySelector('[role="dialog"]').getBoundingClientRect()
      const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return !!el && !!el.closest('[role="dialog"]')
    })
    assert.ok(top, `nothing from the world sits above ${what}`)
    const chips = await page.evaluate(() => [...document.querySelectorAll('#hud .prompt')].filter((e) => e.getBoundingClientRect().width && getComputedStyle(e.closest('#keys')).visibility !== 'hidden').length)
    assert.equal(chips, 0, 'no prompt chip is showing')
  }

  // The top bar fits: nothing is cut off, nothing overlaps, and every button is at least 44 px (phones).
  if (mobile) {
    const bar = await page.evaluate(() => {
      const parts = [...document.querySelectorAll('#hud .place, #hud .goal, #hud .skill-link, #hud .book-link, #hud .sky-link, #hud .tool, #hud .dial')]
      const rects = parts.map((e) => {
        const r = e.getBoundingClientRect()
        return { name: e.className.toString().replace(/\s+/g, '.'), x: r.x, y: r.y, w: r.width, h: r.height, text: e.textContent.trim() }
      })
      const clipped = [...document.querySelectorAll('#hud .place, #hud .place span, #hud .goal, #hud .skill-link, #hud .book-link, #hud .sky-link')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
        .map((e) => e.textContent.trim())
      return { rects, clipped }
    })
    assert.deepEqual(bar.clipped, [], 'no text in the top bar is cut off')
    for (const r of bar.rects) {
      assert.ok(r.x >= 0 && r.x + r.w <= viewport.width, `${r.name} is inside the screen (x ${r.x}, w ${r.w})`)
      if (!/dial/.test(r.name)) assert.ok(r.h >= 44, `${r.name} is at least 44 px tall: ${r.h}`)
    }
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
    for (let i = 0; i < bar.rects.length; i++)
      for (let j = i + 1; j < bar.rects.length; j++)
        assert.ok(!hit(bar.rects[i], bar.rects[j]), `top bar: ${bar.rects[i].name} and ${bar.rects[j].name} overlap`)
    await shot('00-top-bar')
  }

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

  // The panel stays small, nothing in it is cut off, and the whole ring shows above it.
  const panel = await page.locator('.cb-hud').boundingBox()
  assert.ok(panel.height <= viewport.height * 0.42, `the panel is at most 42% of the screen: ${panel.height} of ${viewport.height}`)
  const clipped = await page.locator('.cb-hud').evaluate((root) =>
    [...root.querySelectorAll('.cb-name,.cb-who b,.cb-who small,.cb-tag,.cb-tl')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2).map((e) => e.textContent),
  )
  assert.deepEqual(clipped, [], 'no text in the panel is cut off')
  const lines = await page.locator('.cb-log').evaluate((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)))
  assert.ok(lines <= 2, 'the log is at most two lines: ' + lines)
  assert.ok(s.field.radius >= 120, 'the ring is wide')
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const at = await page.evaluate((p) => window.edumonWorld.toScreen(p), { x: s.field.centre.x + dx * s.field.radius, y: s.field.centre.y + dy * s.field.radius })
    assert.ok(at.x >= 0 && at.x <= viewport.width, `the ring edge is on screen (x ${at.x})`)
    assert.ok(at.y >= 0 && at.y <= panel.y + 4, `the ring edge is above the panel (y ${at.y}, panel ${panel.y})`)
  }
  // Name plates never overlap.
  const overlaps = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2
  const crowded = (list) => list.flatMap((a, i) => list.slice(i + 1).filter((b) => overlaps(a, b)).map((b) => a.who + '/' + b.who))
  assert.equal(s.plates.length, 4, 'one plate for each creature')
  assert.deepEqual(crowded(s.plates), [], 'name plates do not overlap')
  // The team is spread, not clustered.
  const units = s.units
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++)
      assert.ok(Math.hypot(units[i].x - units[j].x, units[i].y - units[j].y) >= 34, `${units[i].who} and ${units[j].who} are not on top of each other`)
  await shot('01-ring')

  // The Together button is not ready, and says why.
  await press(page.locator('[data-together]'))
  assert.match((await state()).log, /meter/i)

  // Walk the water companion to the river: a water move lights up there, and the buttons follow the walk.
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
  assert.ok(s.active && s.meter >= 2, 'boosted moves fill the Together meter')
  await page.keyboard.press('t')
  await wait(300)
  const rows = await page.locator('.cb-opt').evaluateAll((els) => els.map((e) => ({ plain: e.classList.contains('plain'), locked: e.classList.contains('locked'), spark: e.classList.contains('spark'), text: e.textContent.replace(/\s+/g, ' ').trim() })))
  console.log('picker', JSON.stringify(rows))
  assert.ok(rows.length >= 2, 'the picker lists the pairs')
  assert.equal(rows.filter((r) => r.plain).length, 1, 'only one Team up entry')
  assert.ok(rows.at(-1).plain, 'Team up is last')
  const kind = (r) => (r.plain ? 3 : r.locked ? 2 : 0)
  assert.deepEqual(rows.map(kind), [...rows.map(kind)].sort(), 'ready combos come before the ones that need something, Team up last')
  const panel2 = await page.locator('.cb-hud').boundingBox()
  assert.ok(panel2.height <= viewport.height * 0.46, 'the picker does not grow the panel: ' + panel2.height)
  await shot('04-together-picker')
  await press(page.locator('.cb-opt').first())
  for (let i = 0; i < 40 && !(await state()).busy; i++) await wait(50)
  assert.equal((await state()).busy, true, 'the combo plays')
  await wait(900)
  await shot('05-combo')
  await idle()
  assert.ok(await dialog().count(), 'the first time it is found there is a card')
  console.log('card:', (await dialog().innerText()).replace(/\s+/g, ' ').slice(0, 160))
  const art = dialog().locator('img.combo-art')
  assert.equal(await art.count(), 1, 'the card shows a picture of the move, not colour stripes')
  assert.ok((await art.evaluate((e) => e.naturalWidth)) > 100, 'the picture loaded')
  await shot('06-discovery')
  await assertCovered('the discovery card')
  await press(dialog().locator('[data-do="close"]').last())
  assert.equal((await state()).meter, 0, 'the meter is spent')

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
  await assertCovered('the Victory card')
  await press(dialog().locator('[data-do="close"]').last())
  await wait(2500)
  assert.equal((await state()).active, false, 'the ring is gone')
  const g = await page.evaluate(() => ({ battle: window.edumonDev.g.battle, wins: window.edumonDev.g.wins, together: window.edumonDev.g.together }))
  assert.equal(g.battle, null)
  assert.ok(g.wins >= 1)
  console.log('found together:', JSON.stringify(g.together))

  // A playtest game (#playtest=river) lives under its own key: the real save is never read, written or touched.
  const real = await page.evaluate(() => localStorage.getItem('edumon.save.v1'))
  assert.ok(real, 'the real game has a save')
  const play = await context.newPage()
  play.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
  await play.goto(`${BASE}/#playtest=river&full`)
  await play.locator('.playtest-badge').waitFor()
  await play.keyboard.down('ArrowLeft')
  await wait(700)
  await play.keyboard.up('ArrowLeft')
  await wait(500)
  const played = await play.evaluate(() => ({
    real: localStorage.getItem('edumon.save.v1'),
    test: JSON.parse(localStorage.getItem('edumon.playtest.v1') ?? 'null'),
    t: window.edumonDev.g.living.t,
  }))
  assert.equal(played.real, real, 'the real save is untouched by the playtest game')
  assert.ok(played.test, 'the playtest game has its own save')
  assert.equal(played.test.team.length, 6, 'all six companions are on the team')
  assert.ok(played.test.team.every((m) => m.level >= 8 && m.mastery === 3), 'level 8 with every move')
  assert.equal(played.t, 120, 'the clock is held at the preset minute')
  assert.match(await play.locator('.playtest-badge').innerText(), /Playtest/)
  if (shots) await play.screenshot({ path: `${shots}/08-playtest-badge-${mobile ? 'mobile' : 'desktop'}.png` })
  const wildNear = await play.evaluate(() => window.edumonWorld.wildHere().find((w) => w.id === 'stone'))
  assert.ok(wildNear, 'a wild one is placed to tap')
  await play.locator('.playtest-badge button').click()
  await play.waitForFunction(() => !location.hash && !document.querySelector('.playtest-badge'))
  assert.equal(await play.evaluate(() => localStorage.getItem('edumon.save.v1')), real, 'leaving the playtest leaves the real save as it was')
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
