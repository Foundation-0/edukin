// The layer that talks to the child: the line, the chips, the buttons and the panels (docs/play.md, "A quiet screen").
// Run against the dev server: BASE_URL=http://127.0.0.1:5173/valley/ node tests/frame.mjs. MOBILE=1 uses a phone.
//
//   1. at every size, the line, a chip and the buttons never lie over each other, and a finger can hit each button;
//   2. a long line is not taken away by news before it can be read, and what the child asks for shows at once;
//   3. a click that starts before the buttons are redrawn still counts, and the keyboard keeps its place through a
//      redraw, a panel and a switch;
//   4. a panel leaves softly but frees the game at once;
//   5. a berry is eaten without a number, and without the Bag being opened again;
//   6. a damaged save opens with the kin in it, and says so once. One that cannot be opened is kept. The line about it
//      outlives a tap, and so does the one that nothing can be saved, on a new game too;
//   7. a tool picked up before the first kin asks nothing then, and its question the first time it is used with one.
// SHOTS=<dir> saves pictures.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/[?#].*$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const LONG = 'The needle shakes by a dark, heavy boulder. Is something in it pulling? Walk round it and watch the needle.'
const SIZES = mobile
  ? [
      [390, 844],
      [320, 568],
      [844, 390],
      [667, 375],
    ]
  : [
      [1280, 800],
      [1024, 768],
      [768, 1024],
    ]

const browser = await chromium.launch()
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: SIZES[0][0], height: SIZES[0][1] }, isMobile: mobile, hasTouch: mobile })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base)
  await skipCreator(page)
  const press = (l) => (mobile ? l.tap() : l.click())
  /** Two kin on the team, the sky open, every card put away. */
  await page.evaluate(() => {
    const d = window.edumonDev
    d.g.linked = ['heat']
    for (const id of ['pip', 'ember']) d.reveal(id)
  })
  // The first friend's card comes after its welcome now, some seconds later, so cards are put away until the dock is up.
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(450)
    const close = page.locator('#overlay [data-do="close"]')
    if (await close.count()) await close.last().click({ force: true })
    else if (i > 5 && (await page.locator('#hud .shortcut').first().isVisible()) && !(await page.locator('body.celebrating').count())) break
  }
  await page.locator('#hud .shortcut').first().waitFor()

  // ---- 1. Nothing covers anything ----
  const layout = () =>
    page.evaluate(() => {
      const shown = [...document.querySelectorAll('#notice, .wonder-chip, .evolve-chip, .lead, .shortcut, #keys > *, .place, .goal, .book-link, .sky-link, .tool, .dial')]
        .map((e) => ({ e, r: e.getBoundingClientRect(), s: getComputedStyle(e) }))
        .filter(({ r, s }) => r.width && r.height && s.visibility !== 'hidden')
      const name = (e) => e.dataset.do || e.id || e.className
      const over = []
      for (const [i, a] of shown.entries())
        for (const b of shown.slice(i + 1)) {
          const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.x, b.r.x),
            h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.y, b.r.y)
          if (w > 1 && h > 1) over.push(`${name(a.e)} over ${name(b.e)}`)
        }
      return {
        over,
        off: shown.filter(({ r }) => r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight).map(({ e }) => name(e)),
        small: shown.filter(({ e, r }) => e.tagName === 'BUTTON' && (r.width < 43.9 || r.height < 43.9)).map(({ e }) => name(e)),
        chips: shown.filter(({ e }) => e.matches('#says button')).length,
      }
    })
  // Real swallows may have flown by in the very minute the friends joined, and then these would not be the first ones.
  await page.evaluate(() => {
    const d = window.edumonDev
    delete d.g.curiosity.wonders.swallows
    d.sawWonder('swallows', 1, d.g.position)
  })
  await page.locator('.postcard-chip').waitFor({ timeout: 30000 })
  for (const kin of [false, true]) {
    if (kin) {
      await page.evaluate(() => window.edumonDev.evolve('pip'))
      await page.locator('.evolve-chip').waitFor({ state: 'attached' })
      await page.waitForTimeout(900)
    }
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      for (const line of [LONG, '']) {
        await page.evaluate((t) => (t ? window.edumonDev.say(t, 9000, 'answer') : document.querySelector('#notice').click()), line)
        await page.waitForTimeout(700)
        const at = `${width}x${height}, ${kin ? 'a kin is ready' : 'a postcard waits'}, ${line ? 'a line is up' : 'no line'}`
        const now = await layout()
        assert.deepEqual(now.over, [], at)
        assert.deepEqual(now.off, [], at + ': off the screen')
        if (mobile) assert.deepEqual(now.small, [], at + ': too small for a finger')
        assert.ok(now.chips <= 1, at + ': one chip at a time')
        if (!line) assert.equal(now.chips, 1, at + ': the chip is there to tap')
      }
    }
  }
  // What is said on a phone held sideways never hides the explorer, who stands in the middle.
  for (const [width, height] of SIZES.filter(([w, h]) => w > h && h < 600)) {
    await page.setViewportSize({ width, height })
    await page.evaluate((t) => window.edumonDev.say(t, 9000, 'answer'), LONG)
    await page.waitForTimeout(1200)
    const { top, feet } = await page.evaluate(() => {
      const { position } = window.edumonDev.g
      return { top: document.querySelector('#notice').getBoundingClientRect().top, feet: window.edumonWorld.toScreen(position).y }
    })
    assert.ok(top >= feet, `${width}x${height}: the line starts under the feet: ${top}, ${feet}`)
    await page.evaluate(() => document.querySelector('#notice').click())
  }
  // The longest thing the button can say stays on the screen, clear of the kin's plate.
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => {
      const tap = navigator.maxTouchPoints > 0 ? '<b class="tap">Tap</b>' : '<kbd>E</kbd>'
      document.querySelector('#keys').innerHTML =
        `<button class="prompt" data-do="interact">${tap} <span class="what">Dip a hand in · Unknown stepping stones</span></button>`
    })
    await page.waitForTimeout(200)
    const now = await layout()
    assert.deepEqual(now.over, [], `${width}x${height}, a long name on the button`)
    // Nor while a line goes and a chip comes: a finger on its way to the button would land on them.
    await page.evaluate((t) => window.edumonDev.say(t, 9000, 'answer'), LONG)
    await page.waitForTimeout(400)
    const passing = await page.evaluate(async () => {
      const box = (s) => document.querySelector(s)?.getBoundingClientRect(),
        over = new Set()
      document.querySelector('#notice').click()
      for (const end = performance.now() + 1000; performance.now() < end; await new Promise(requestAnimationFrame)) {
        const b = box('#keys .prompt')
        for (const s of ['#notice', '#says button:not([hidden])']) {
          const r = box(s)
          if (b && r?.height && Math.min(r.right, b.right) - Math.max(r.x, b.x) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.y, b.y) > 1) over.add(s)
        }
      }
      return [...over]
    })
    assert.deepEqual(passing, [], `${width}x${height}: what comes and goes stays off the button`)
    assert.deepEqual(now.off, [], `${width}x${height}, a long name on the button: off the screen`)
  }
  await page.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] })
  console.log('One place for everything passed')

  // ---- 2. Time to read ----
  const line = () => page.locator('#notice').textContent()
  await page.evaluate((t) => {
    const { say } = window.edumonDev
    say(t, 7000, 'answer')
    say('Frost is forming by the pond.')
    say('Old Mill', 2500, 'place')
  }, LONG)
  await page.waitForTimeout(3200)
  assert.equal(await line(), LONG, 'the question is still there after three seconds')
  await page.evaluate(() => window.edumonDev.say('It is a sign.', 3000, 'answer'))
  assert.equal(await line(), 'It is a sign.', 'what the child asked for shows at once')
  await page.locator('#notice', { hasText: 'Frost is forming' }).waitFor({ timeout: 8000 })
  await page.waitForFunction(() => !document.querySelector('#notice').textContent, null, { timeout: 12000 })
  console.log('Time to read passed')

  // ---- 3. Clicks and the keyboard ----
  const focus = () => page.evaluate(() => document.activeElement?.dataset.do ?? document.activeElement?.id)
  const redraw = () => page.evaluate(() => document.dispatchEvent(new Event('hud-again')))
  const gear = page.locator('#hud [data-do="settings"]'),
    settings = page.locator('#overlay .settings')
  if (!mobile) {
    const box = await gear.boundingBox()
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    await redraw()
    await page.mouse.up()
    await settings.waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await focus(), 'world', 'after a mouse the keys walk')
    await page.locator('#hud [data-do="audio"]').focus()
    await page.keyboard.press('Enter')
    assert.equal(await focus(), 'audio')
    await page.keyboard.press('Enter')
    await redraw()
    assert.equal(await focus(), 'audio', 'a redraw leaves the keyboard where it was')
    await page.keyboard.press('Tab')
    assert.equal(await focus(), 'settings')
    await page.keyboard.press('Enter')
    const music = settings.locator('[data-do="music"]')
    await music.focus()
    for (const on of ['false', 'true']) {
      await page.keyboard.press('Enter')
      assert.equal(await music.getAttribute('aria-checked'), on)
      assert.equal(await focus(), 'music', 'a switch keeps the keyboard')
    }
    await page.keyboard.press('Escape')
    assert.equal(await focus(), 'settings', 'and closing goes back to the button that opened the panel')
    console.log('Clicks and the keyboard passed')
  }

  // ---- 4. Leaving ----
  // Nobody has touched the page since the reading began, so the buttons have faded. On a phone the first finger only
  // brings them back (docs/play.md, Sitting down).
  if (mobile) {
    await page.waitForFunction(() => +getComputedStyle(document.querySelector('#hud')).opacity === 0, null, { timeout: 40_000 })
    await press(gear)
    assert.equal(await page.evaluate(() => +getComputedStyle(document.querySelector('#hud')).opacity), 1, 'a finger brings the buttons back')
    await page.waitForTimeout(300)
    assert.ok(await page.evaluate(() => document.querySelector('#overlay').hidden), 'and does no more')
  }
  await press(gear)
  await settings.waitFor()
  const left = await page.evaluate(() => {
    document.querySelector('#overlay [data-do="close"]').click()
    const layer = document.querySelector('#closing')
    return { free: document.querySelector('#overlay').hidden, leaving: !!layer?.inert, dialogs: document.querySelectorAll('[role="dialog"]').length }
  })
  assert.deepEqual(left, { free: true, leaving: true, dialogs: 0 })
  await page.locator('#closing').waitFor({ state: 'detached' })
  console.log('Leaving passed')

  // ---- 5. A berry ----
  await page.evaluate(() => {
    const { g, render } = window.edumonDev
    g.team[0].hp = 4
    g.bag.berries = 2
    // The Bag comes with the first fruit the child picks (src/screen.ts), and its key opens nothing before that.
    g.living.picked['valley:shrub:0'] = 1
    render()
  })
  await page.locator('#hud [data-do="bag"]').waitFor()
  await page.keyboard.press('b')
  const bag = page.locator('#overlay .bag')
  await bag.waitFor()
  assert.equal(await bag.locator('.party-row').first().locator('.mood .on').count(), 1)
  await bag.evaluate((el) => (el.dataset.same = 'yes'))
  await press(bag.locator('[data-do="berry:pip"]'))
  await page.waitForFunction(() => document.querySelectorAll('.bag .party-row:first-child .mood .on').length > 1)
  assert.match(await bag.innerText(), /Sunberries ×1/)
  assert.doesNotMatch(await bag.innerText(), /HP|\d+\/\d+/)
  assert.equal(await bag.getAttribute('data-same'), 'yes', 'the Bag was not opened again')
  await page.keyboard.press('Escape')
  console.log('A berry passed')

  // ---- 6. A damaged save ----
  const KEY = 'edumon.save.v1'
  /** Opens the game on a save this page writes, in a browser of its own so no open game can write over it. */
  const reopen = async (raw) => {
    const own = await browser.newContext({ viewport: { width: SIZES[0][0], height: SIZES[0][1] }, isMobile: mobile, hasTouch: mobile })
    await own.addInitScript(([k, v]) => sessionStorage.getItem('put') || (sessionStorage.setItem('put', '1'), localStorage.setItem(k, v)), [KEY, raw])
    const p = await own.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(base)
    await p.waitForFunction(() => !!window.edumonDev)
    return { p, rescue: () => p.evaluate((k) => localStorage.getItem(k + '.rescue'), KEY), done: () => own.close() }
  }
  await page.evaluate(() => window.edumonDev.persist())
  const good = await page.evaluate((k) => localStorage.getItem(k), KEY)
  const kin = JSON.parse(good).team.map((m) => m.id)
  const cut = good.slice(0, -40)
  const mended = await reopen(cut)
  assert.deepEqual(await mended.p.evaluate(() => window.edumonDev.g.team.map((m) => m.id)), kin, 'the kin are still there')
  assert.match(await mended.p.locator('#notice').textContent(), /A copy is kept safe|a copy is kept safe/)
  assert.equal(await mended.rescue(), cut)
  // Something is tapped at once, and answers. The line about the save comes back to be read.
  await mended.p.evaluate(() => window.edumonDev.say('Oak bark.', undefined, 'answer'))
  assert.equal(await mended.p.locator('#notice').textContent(), 'Oak bark.')
  await mended.p.locator('#notice', { hasText: 'a copy is kept safe' }).waitFor({ timeout: 8000 })
  await mended.done()
  const lost = await reopen('{"team":')
  await skipCreator(lost.p)
  await lost.p.locator('#notice', { hasText: 'Your old valley could not be opened. A copy is kept safe.' }).waitFor()
  assert.equal(await lost.rescue(), '{"team":')
  await lost.done()
  // With storage off there is never a save, so the explorer's creator is always first. The warning waits for it to close.
  const off = await browser.newContext({ viewport: { width: SIZES[0][0], height: SIZES[0][1] }, isMobile: mobile, hasTouch: mobile })
  await off.addInitScript(() => (Storage.prototype.setItem = () => { throw new DOMException('off', 'QuotaExceededError') }))
  const unsaved = await off.newPage()
  await unsaved.goto(base)
  await skipCreator(unsaved)
  await unsaved.locator('#notice', { hasText: 'This game will last until you close it.' }).waitFor({ timeout: 5000 })
  await unsaved.waitForTimeout(500)
  if (shots) await unsaved.screenshot({ path: `${shots}/storage-off-${mobile ? 'phone' : 'desktop'}.png` })
  await off.close()
  console.log('A damaged save passed')

  // ---- 7. A tool from before the first kin ----
  const alone = await browser.newContext({ viewport: { width: SIZES[0][0], height: SIZES[0][1] }, isMobile: mobile, hasTouch: mobile })
  const t = await alone.newPage()
  t.setDefaultTimeout(30000)
  t.on('pageerror', (e) => errors.push(e.message))
  await t.goto(base)
  await skipCreator(t)
  await t.locator('#hud .dial').waitFor()
  await t.evaluate(() => window.edumonDev.found('thermometer'))
  await t.locator('#notice', { hasText: 'Thermometer. It is for temperature' }).waitFor()
  assert.equal(await t.locator('#overlay').isHidden(), true, 'no card in the opening')
  // A kin has come along since, and the page has been opened again.
  await t.evaluate(() => {
    const { g, persist } = window.edumonDev
    g.team.push({ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 })
    persist()
  })
  await t.reload()
  await t.locator('#hud .dial').waitFor()
  await t.waitForTimeout(800)
  assert.equal(await t.locator('#overlay').isHidden(), true, 'it asks nothing by itself')
  const lens = async () => {
    await t.evaluate(() => {
      const b = document.createElement('button')
      b.dataset.do = 'examine:river'
      document.body.append(b)
      b.click()
      b.remove()
    })
    await t.locator('.paper.lens').waitFor()
  }
  const measure = t.locator('.lens [data-act="run"][data-id="water-temp"]')
  const shot = async (name) => shots && (await t.waitForTimeout(500), await t.screenshot({ path: `${shots}/${name}-${mobile ? 'phone' : 'desktop'}.png` }))
  await lens()
  await press(measure)
  const asked = t.locator('.paper.work-panel')
  await asked.waitFor()
  assert.match(await asked.innerText(), /How do you hold a thermometer/)
  assert.doesNotMatch(await asked.innerText(), /You found/, 'it was found long ago')
  await shot('tool-asks')
  // Closed, it is no gate: the lens is back, and the next press measures. It is kept for another visit.
  await press(asked.locator('[data-do="close"]'))
  await t.locator('.paper.lens').waitFor()
  await press(measure)
  await t.locator('.lens.is-bench').waitFor()
  assert.deepEqual(await t.evaluate(() => window.edumonDev.g.unasked), ['thermometer'])
  await t.reload()
  await t.locator('#hud .dial').waitFor()
  await lens()
  await press(measure)
  await asked.waitFor()
  await press(asked.locator('[data-choice="1"]'))
  const taught = t.locator('.paper.result')
  assert.match(await taught.innerText(), /In shade with moving air it matches the air/)
  await shot('tool-taught')
  await press(taught.getByRole('button', { name: 'Use it now' }))
  await t.locator('.lens.is-bench').waitFor()
  assert.equal(await t.evaluate(() => window.edumonDev.g.unasked), undefined, 'asked and answered')
  assert.ok(await t.evaluate(() => window.edumonDev.g.living.kit.includes('thermometer')), 'it was in the kit all along')
  await alone.close()
  console.log('A tool from before the first kin passed')

  assert.deepEqual(errors, [])
  console.log(`frame: ok (${mobile ? 'phone' : 'desktop'})`)
} finally {
  await browser.close()
}
