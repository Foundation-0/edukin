// The guided first moment (#playtest=first): a fresh save, a hot wild kin a short walk away. Walks up, meets it, and goes
// through the five guide steps with the real controls: Next, watch, walk to the glow and press E, a wrong answer with a
// kind hint, then the right one, the calm and the end card. Checks that only the calm bar, the one glow and the E prompt
// are on screen, that the guide text is big, and that the next moment teaches one control. Needs the Vite dev server.
// BASE_URL defaults to http://127.0.0.1:5173/valley/. MOBILE=1 uses touch and a 390x844 screen. SHOTS=<dir> saves screenshots.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/\/+$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
const tag = mobile ? 'mobile' : 'desktop'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch()
const errors = []
try {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()))
  page.setDefaultTimeout(8000)
  const shot = async (name) => shots && (await page.screenshot({ path: `${shots}/${name}-${tag}.png` }))
  const state = () => page.evaluate(() => window.edumonDev.moments.state())
  await page.goto(`${BASE}/#playtest=first`)
  await page.locator('.playtest-badge').waitFor()
  await wait(1200)
  assert.equal((await state()).active, false, 'nothing starts until the tester walks up')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1')))
  assert.equal(saved.taught, undefined, 'a fresh save: nothing taught')

  // The wild kin is a short walk away. Walk up to it.
  const wildAt = await page.evaluate(() => window.edumonWorld.wildHere().find((w) => w.id === 'pip' && Math.abs(w.x - 279) < 30))
  const hero = await page.evaluate(() => ({ ...window.edumonWorld.stage.hero }))
  const far = Math.hypot(wildAt.x - hero.x, wildAt.y - hero.y)
  assert.ok(far > 100 && far < 220, 'the wild kin is a short walk away: ' + far)
  await page.evaluate((w) => Object.assign(window.edumonDev.g.position, { x: w.x - 28, y: w.y + 4 }), wildAt)
  await wait(300)
  await page.keyboard.press('e')
  await page.locator('.km-guide.first').waitFor()
  let s = await state()
  assert.equal(s.guide.id, 'calm', 'step one')
  const frozen = s.time
  await wait(600)
  assert.equal((await state()).time, frozen, 'the moment holds while the first line is read')
  // Only the calm bar: no cards, no goal panel, no strip, no E prompt, no pop words.
  assert.equal(await page.locator('.km-cards').isVisible(), false, 'no kin cards yet')
  assert.equal(await page.locator('.km-goal').isVisible(), false, 'no goal panel yet')
  assert.equal(await page.locator('.km-strip').isVisible(), false, 'no command strip yet')
  const size = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.km-gl')).fontSize))
  assert.ok(size >= (mobile ? 16 : 18), 'the guide line is big: ' + size)
  assert.match(await page.locator('.km-gl').innerText(), /too hot/)
  const box = await page.locator('.km-guide').boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= viewport.width && box.y >= 0, 'the guide fits on screen')
  // Room to see everyone: hero, helper, wild kin and the puddle are all well apart.
  const spots = await page.evaluate(() => {
    const m = window.edumonDev.moments.moment
    const h = { ...window.edumonDev.g.position }
    return { hero: h, kin: m.units.map((u) => ({ ...u.pos })), glow: window.edumonDev.moments.state().guide.glow }
  })
  // The hero stands on open ground: the nearest open spot to where the hero stands is the spot itself.
  const stand = await page.evaluate((h) => window.edumonDev.openSpot(h), spots.hero)
  assert.ok(stand && Math.hypot(stand.x - spots.hero.x, stand.y - spots.hero.y) <= 1, 'the hero is on open ground: ' + JSON.stringify([spots.hero, stand]))
  const pts = [spots.hero, ...spots.kin]
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) >= 45, 'nobody stands on anybody: ' + JSON.stringify(pts))
  for (const p of pts) assert.ok(Math.hypot(p.x - spots.glow.x, p.y - spots.glow.y) >= 40, 'the puddle is clear of everyone')
  assert.equal(await page.locator('#notice').isVisible(), false, 'no place label over the guide')
  await shot('step1-calm')
  // Skip tips is under the line.
  assert.ok(await page.locator('.km-skip').isVisible())

  // Step two: Next, then watch.
  await page.locator('.km-next').click()
  s = await state()
  assert.equal(s.guide.id, 'watch')
  await shot('step2-watch')
  for (let i = 0; i < 60 && (await state()).guide.id === 'watch'; i++) await wait(500)
  s = await state()
  assert.equal(s.guide.id, 'walk', 'step three comes by itself')
  assert.ok(s.calm < 56, 'the kin helped a little, not enough: ' + s.calm)
  assert.equal(s.near, 0, 'the glow is a walk away')
  await shot('step3-walk')
  // Wandering off: the guide says the step again.
  // Walk to the glow with the arrow keys' target (teleport next to it) and press E.
  await page.evaluate((g) => Object.assign(window.edumonDev.g.position, { x: g.x - 20, y: g.y + 6 }), s.guide.glow)
  await wait(500)
  assert.equal((await state()).near, 1, 'the E prompt shows beside the glow')
  await shot('step3-prompt')
  await page.keyboard.press('e')
  await wait(300)
  s = await state()
  assert.equal(s.puzzle, true)
  assert.equal(s.guide.id, 'ask', 'step four')
  await wait(400)
  // A wrong answer: a kind hint, the question stays, another try.
  const idx = await page.evaluate(() => {
    const p = window.edumonDev.moments.moment.puzzle
    return { right: p.steps[0].options.findIndex((o) => o.id === p.right[0]) }
  })
  const wrongIdx = [0, 1, 2].find((i) => i !== idx.right)
  await page.keyboard.press(String(wrongIdx + 1))
  await wait(300)
  s = await state()
  assert.equal(s.puzzle, true, 'the question stays open after a wrong answer')
  assert.match(await page.locator('.km-hint').innerText(), /Not quite/)
  assert.equal(await page.locator('.km-opt[disabled]').count(), 1)
  await shot('step4-hint')
  await page.keyboard.press(String(idx.right + 1))
  await wait(400)
  s = await state()
  assert.equal(s.guide.id, 'calms', 'step five')
  await shot('step5-calms')
  for (let i = 0; i < 80 && !(await state()).ended; i++) await wait(500)
  s = await state()
  assert.equal(s.ended, true, 'the kin calms and the end card is up')
  const card = (await page.locator('.km-end').innerText()).replace(/\s+/g, ' ')
  assert.match(card, /calm and trusts you/)
  assert.match(card, /You found the puddle/)
  assert.match(card, /Water and shade carry heat away/)
  assert.doesNotMatch(card, /Reactions found/, 'the first lesson card leaves reactions off')
  await shot('step5-end')
  const taught = await page.evaluate(() => window.edumonDev.g.taught)
  assert.deepEqual(taught, ['first'], 'the first lesson is done')
  await page.keyboard.press('e')
  await wait(500)
  assert.equal((await state()).active, false)

  // The next moment teaches one control.
  await page.evaluate(() => window.edumonDev.moment('calm-hot', 'pip'))
  await wait(500)
  s = await state()
  assert.equal(s.lesson, 'pick', 'the second moment teaches choosing a kin')
  assert.match(await page.locator('.km-gl').innerText(), /Press 1 or 2|Tap 1 or 2|1, 2 or 3/)
  assert.equal(await page.locator('.km-btn[data-km="q"]').count(), 0, 'Q is not taught yet')
  await page.keyboard.press('q')
  await wait(200)
  assert.ok((await state()).units.every((u) => u.plan !== 'come'), 'an untaught key does nothing')
  await shot('lesson-pick')
  await page.locator('.km-skip').click()
  assert.equal(await page.locator('.km-guide').isVisible(), false)
  assert.equal((await state()).taught.length, 5, 'Skip tips marks everything taught')
  console.log('first moment ok in', BASE, tag)
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
