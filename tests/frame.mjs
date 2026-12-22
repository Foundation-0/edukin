// The layer that talks to the child: the line, the chips, the buttons and the panels (docs/play.md, "A quiet screen").
// Run against the dev server: BASE_URL=http://127.0.0.1:5173/valley/ node tests/frame.mjs. MOBILE=1 uses a phone.
//
//   1. at every size, the line, a chip and the buttons never lie over each other, and a finger can hit each button;
//   2. a long line is not taken away by news before it can be read, and what the child asks for shows at once;
//   3. a click that starts before the buttons are redrawn still counts, and the keyboard keeps its place through a
//      redraw, a panel and a switch;
//   4. a panel leaves softly but frees the game at once;
//   5. a berry is eaten without a number, and without the Bag being opened again;
//   6. a damaged save opens with the kin in it, and says so once. One that cannot be opened is kept.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/[?#].*$/, '')
const mobile = process.env.MOBILE === '1'
const LONG = 'The needle shakes by a dark, heavy boulder. Is something in it pulling? Walk round it and watch the needle.'
const SIZES = mobile
  ? [
      [390, 844],
      [320, 568],
      [844, 390],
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
  await page.evaluate(() => window.edumonDev.sawWonder('swallows', 1, window.edumonDev.g.position))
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
  await mended.done()
  const lost = await reopen('{"team":')
  await skipCreator(lost.p)
  await lost.p.locator('#notice', { hasText: 'Your old valley could not be opened. A copy is kept safe.' }).waitFor()
  assert.equal(await lost.rescue(), '{"team":')
  await lost.done()
  console.log('A damaged save passed')

  assert.deepEqual(errors, [])
  console.log(`frame: ok (${mobile ? 'phone' : 'desktop'})`)
} finally {
  await browser.close()
}
