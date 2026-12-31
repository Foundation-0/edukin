// The guided first moment (#playtest=first): a fresh save, a hot wild kin a short walk away. Walks up, meets it, and goes
// through the five guide steps with the real controls: Next, watch, a prediction first ("What will cool it?", three
// pictures, nothing glowing yet), a wrong idea that is tried on screen with the calm bar flat, the right idea that lights
// the puddle, walk to the glow and press E (tap on a phone), the calm and the end card. Runs twice: with the preset's
// Rillip beside Spriglet, and with Spriglet alone (the default starter, which has no cooling move of its own: it walks to
// the puddle and kicks water, and the end card says so only because it happened). Checks that only the calm bar, the one
// glow and the E prompt are on screen, that the guide text is big, and that the next moment teaches one control.
// Needs the Vite dev server.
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
async function run(variant) {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile })
  const page = await context.newPage()
  const vtag = `${variant}-${tag}`
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()))
  page.setDefaultTimeout(8000)
  const shot = async (name) => shots && (await page.screenshot({ path: `${shots}/${name}-${vtag}.png` }))
  const state = () => page.evaluate(() => window.edumonDev.moments.state())
  await page.goto(`${BASE}/#playtest=first`)
  await page.locator('.playtest-badge').waitFor()
  await wait(1200)
  assert.equal((await state()).active, false, 'nothing starts until the tester walks up')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1')))
  assert.equal(saved.taught, undefined, 'a fresh save: nothing taught')
  if (variant === 'pip') {
    // The default starter: Spriglet alone. Its four moves have no way to cool anyone.
    await page.evaluate(() => {
      const d = window.edumonDev
      d.g.team = d.g.team.filter((m) => m.id === 'pip')
      d.g.lead = 'pip'
    })
    assert.deepEqual(await page.evaluate(() => window.edumonDev.g.team.map((m) => m.id)), ['pip'])
  }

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
  // Only the calm bar: no cards, no goal panel, no strip, no E prompt, no pop words, no Leave yet.
  assert.equal(await page.locator('.km-cards').isVisible(), false, 'no kin cards yet')
  assert.equal(await page.locator('.km-goal').isVisible(), false, 'no goal panel yet')
  assert.equal(await page.locator('.km-strip').isVisible(), false, 'no command strip yet')
  assert.equal(await page.locator('.km-leave').isVisible(), false, 'no Leave button in the guided moment')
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
  const watched = Date.now()
  for (let i = 0; i < 60 && (await state()).guide.id === 'watch'; i++) await wait(500)
  s = await state()
  // The line says what was seen. Rillip's own try cools a little. Spriglet has no move for it: it walks up and looks,
  // and nobody claims that it helped (before, it wandered off, and after 16 seconds the card said "It helped a little").
  const said = await page.locator('.km-gl').innerText()
  assert.match(said, s.met > 0 ? /helped a little/ : /does not know how to help yet/, 'the line fits what happened: ' + said)
  if (variant === 'pip') {
    assert.equal(s.met, 0, 'Spriglet met no need')
    const [helper, wild] = ['ally', 'wild'].map((side) => s.units.find((u) => u.side === side))
    assert.ok(Math.hypot(helper.x - wild.x, helper.y - wild.y) < 50, 'it walked up to the wild kin: ' + JSON.stringify([helper, wild]))
    assert.ok(Date.now() - watched < 12000, 'and the child does not wait long for the question')
  }
  assert.equal(s.guide.id, 'predict', 'the prediction comes by itself, before anything glows')
  assert.ok(s.calm < 56, 'the kin helped a little, not enough: ' + s.calm)
  assert.equal(s.near, 0, 'nothing glows yet')
  assert.equal(s.puzzle, true, 'the question is open')
  await wait(400)
  // The prediction: three pictures, the question in plain words, no way to put it off.
  assert.match(await page.locator('.km-q b').innerText(), /It is too hot\. What do you think will cool it\?/)
  assert.equal(await page.locator('.km-opt').count(), 3)
  assert.equal(await page.locator('.km-opt img').count(), 3, 'each answer has a picture')
  assert.equal(await page.locator('.km-x').count(), 0, 'the prediction cannot be put off')
  const optText = (await page.locator('.km-opt').allInnerTexts()).map((t) => t.replace(/[0-9\s]+$/g, '').replace(/^[0-9]\s*/, '').trim()).sort()
  assert.deepEqual(optText.map((t) => t.replace(/^\d+\s*/, '')), ['A warm rock', 'The Sun', 'The puddle'])
  if (mobile) {
    const rows = await page.evaluate(() => [...document.querySelectorAll('.km-opt')].map((b) => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, px: parseFloat(getComputedStyle(b).fontSize) } }))
    for (const r of rows) assert.ok(r.h >= 47.5 && r.px >= 14 && r.w >= viewport.width * 0.8, 'a full-width row a thumb can hit: ' + JSON.stringify(r))
    assert.equal(await page.locator('.km-opt kbd').count(), 0, 'no key badges on a phone')
  }
  await shot('step3-predict')
  // A wrong idea is tried on screen: the helper goes there, the calm bar stays flat, then the question returns with what was seen.
  const idx = await page.evaluate(() => {
    const p = window.edumonDev.moments.moment.puzzle
    return { right: p.steps[0].options.findIndex((o) => o.id === p.right[0]) }
  })
  const wrongIdx = [0, 1, 2].find((i) => i !== idx.right)
  const helperKey = await page.evaluate(() => window.edumonDev.moments.moment.units.find((u) => u.side === 'ally').key)
  const helperBefore = await page.evaluate((k) => ({ ...window.edumonDev.moments.moment.units.find((u) => u.key === k).pos }), helperKey)
  await page.keyboard.press(String(wrongIdx + 1))
  await wait(250)
  s = await state()
  assert.equal(s.guide.trial, true, 'the wrong idea is being tried')
  const calmBefore = s.calm,
    metBefore = s.met
  assert.equal(s.puzzle, false, 'the question steps aside while it runs')
  assert.match(await page.locator('.km-gl').innerText(), /tries it/)
  await shot('step3-trial')
  await wait(1500)
  s = await state()
  assert.equal(s.guide.trial, true, 'still trying it')
  assert.ok(s.calm <= calmBefore + 0.01, 'the calm bar stayed flat: ' + calmBefore + ' -> ' + s.calm)
  assert.equal(s.met, metBefore, 'nothing helped it while the wrong idea was tried')
  await shot('step3-trial-late')
  await wait(1900)
  s = await state()
  assert.equal(s.guide.trial, false, 'the trial is over')
  const helperAfter = await page.evaluate((k) => ({ ...window.edumonDev.moments.moment.units.find((u) => u.key === k).pos }), helperKey)
  assert.ok(Math.hypot(helperAfter.x - helperBefore.x, helperAfter.y - helperBefore.y) > 3, 'the helper went somewhere to try it')
  assert.equal(s.puzzle, true, 'the question comes back after a wrong idea')
  assert.match(await page.locator('.km-hint').innerText(), /tried it\. The calm bar did not move\./)
  assert.equal(await page.locator('.km-opt[disabled]').count(), 1)
  assert.equal(s.guide.id, 'predict')
  await shot('step3-hint')
  await page.keyboard.press(String(idx.right + 1))
  await wait(400)
  s = await state()
  assert.equal(s.guide.id, 'walk', 'the right idea lights the puddle')
  assert.equal(s.puzzle, false)
  assert.equal(s.near, 0, 'the glow is a walk away')
  await shot('step4-walk')
  if (mobile) assert.doesNotMatch(await page.locator('.km-gl').innerText(), /press E/i, 'no E key on a phone')
  if (variant === 'pip') {
    // A tap (or a click) on the glow itself, from afar: the player walks there, and arriving is enough.
    const at = await page.evaluate((g) => window.edumonWorld.toScreen(g), s.guide.glow)
    if (mobile) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.click(at.x, at.y)
    await wait(150)
    assert.equal((await state()).guide.going, true, 'the tap on the glow is meant')
    for (let i = 0; i < 60 && (await state()).guide?.id === 'walk'; i++) await wait(150)
  } else {
    // Walk to the glow with the arrow keys' target (teleport next to it) and press E (a tap on the prompt on a phone).
    await page.evaluate((g) => Object.assign(window.edumonDev.g.position, { x: g.x - 20, y: g.y + 6 }), s.guide.glow)
    await wait(600)
    assert.equal((await state()).near, 1, 'the E prompt shows beside the glow')
    await shot('step4-prompt')
    await page.keyboard.press('e')
  }
  await wait(300)
  s = await state()
  assert.equal(s.guide.id, 'calms', 'step five')
  assert.ok(s.guide.go === (variant === 'pip' ? 'lend' : 'dash'), 'the helper dashes with its move, or kicks water if it has none: ' + s.guide.go)
  await shot('step5-calms')
  for (let i = 0; i < 80 && !(await state()).ended; i++) await wait(500)
  s = await state()
  assert.equal(s.ended, true, 'the kin calms')
  // A new kin gets the join treatment first: it runs to the hero, bounces and the end card waits for it.
  assert.equal(s.joining, true, 'the new kin joins before the card')
  assert.equal(await page.locator('.km-end').isVisible(), false, 'the card waits for the join')
  await wait(1500)
  await shot('step5-join')
  await page.locator('.km-end').waitFor({ state: 'visible' })
  assert.equal((await state()).joining, false)
  const card = (await page.locator('.km-end').innerText()).replace(/\s+/g, ' ')
  assert.match(card, /calm and trusts you/)
  assert.match(card, /You found the puddle, and \w+ splashed water on/, 'the splash is claimed because it happened')
  assert.match(card, /Water takes heat off the hot kin/)
  assert.doesNotMatch(card, /shade/i, 'shade was not used')
  assert.doesNotMatch(card, /\+\d+ xp|xp/i, 'no xp on the card')
  assert.doesNotMatch(card, /Reactions found/, 'the first lesson card leaves reactions off')
  await shot('step5-end')
  const taught = await page.evaluate(() => window.edumonDev.g.taught)
  assert.deepEqual(taught, ['first'], 'the first lesson is done')
  if (mobile) await page.locator('.km-done').tap()
  else await page.keyboard.press('e')
  await wait(500)
  assert.equal((await state()).active, false)
  if (variant === 'pip') {
    console.log('first moment ok (Spriglet alone) in', BASE, tag)
    await context.close()
    return
  }

  // The next moment teaches one control.
  await page.evaluate(() => window.edumonDev.moment('calm-hot', 'pip'))
  await wait(500)
  s = await state()
  assert.equal(s.lesson, 'pick', 'the second moment teaches choosing a kin')
  assert.match(await page.locator('.km-gl').innerText(), mobile ? /Tap a kin/ : /Press 1 or 2|1, 2 or 3/)
  assert.equal(await page.locator('.km-btn[data-km="q"]').count(), 0, 'Q is not taught yet')
  await page.keyboard.press('q')
  await wait(200)
  assert.ok((await state()).units.every((u) => u.plan !== 'come'), 'an untaught key does nothing')
  await shot('lesson-pick')
  await page.locator('.km-skip').click()
  assert.equal(await page.locator('.km-guide').isVisible(), false)
  assert.equal((await state()).taught.length, 5, 'Skip tips marks everything taught')
  console.log('first moment ok in', BASE, tag)
  await context.close()
}
try {
  await run('default')
  await run('pip')
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
