// The evolution moment, through the real interface: a ready companion glows in its old form and the pill asks, a tap
// plays the ceremony in the world (gather, change, burst, reveal), the card says what the player worked out, a
// reload does not play it again, and the field book can watch it again. Needs the Vite dev server (it uses the dev
// hooks window.edumonDev and window.edumonWorld). BASE_URL defaults to http://127.0.0.1:5173/valley/. MOBILE=1 uses touch
// and a phone-sized screen. SHOTS=<dir> saves a screenshot of each phase. SPECIES=dew,pip picks the companions.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/\/+$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const species = (process.env.SPECIES || 'dew,pip').split(',')
const viewport = mobile ? { width: 375, height: 812 } : { width: 1280, height: 800 }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const NAMES = { dew: ['Rillip', 'Rainelle'], pip: ['Spriglet', 'Canopine'], ember: ['Cindrift', 'Pyrocrest'], volt: ['Zipfinch', 'Voltalon'], stone: ['Shardle', 'Geodane'], luna: ['Horolune', 'Aeonwing'] }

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
  const shot = async (name) =>
    shots && (await page.screenshot({ path: `${shots}/${name}-${mobile ? 'mobile' : 'desktop'}.png` }))
  const ceremony = () => page.evaluate(() => window.edumonWorld.ceremony)
  const order = ['focus', 'gather', 'change', 'burst', 'reveal', 'card']
  /** Waits until the ceremony has reached a phase (or passed it). */
  async function reach(phase, limit = 14000) {
    const until = Date.now() + limit
    for (;;) {
      const c = await ceremony()
      if (c && order.indexOf(c.phase) >= order.indexOf(phase)) return c
      if (Date.now() > until) throw new Error('never reached ' + phase + ': ' + JSON.stringify(c))
      await wait(40)
    }
  }
  /** Waits until the ceremony is this many seconds in. */
  async function age(seconds, limit = 14000) {
    const until = Date.now() + limit
    for (;;) {
      const c = await ceremony()
      if (c && c.age >= seconds) return c
      if (Date.now() > until) throw new Error('never reached age ' + seconds + ': ' + JSON.stringify(c))
      await wait(30)
    }
  }
  const tapWorld = async (p) => {
    const at = await page.evaluate((q) => window.edumonWorld.toScreen(q), p)
    if (mobile) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.click(at.x, at.y)
  }
  const press = (loc) => (mobile ? loc.tap() : loc.click())
  const forms = (id) =>
    page.evaluate(async (id) => {
      const game = await import('/src/game.ts')
      const d = window.edumonDev
      const m = d.g.team.find((x) => x.id === id)
      return {
        rules: game.evolved(m),
        shown: game.shownEvolved(m, d.g),
        shownName: game.shownName(m, d.g),
        ruleName: game.nameOf(m),
        seen: [...(d.g.evolutionsSeen ?? [])],
        saved: JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /save/i.test(k)) ?? '') ?? 'null')?.evolutionsSeen,
      }
    }, id)

  for (const [round, id] of species.entries()) {
    const [oldName, newName] = NAMES[id]
    await page.goto(`${BASE}/#t=540&seed=7`)
    await skipCreator(page)
    await page.evaluate(() => localStorage.clear())
    await page.goto(`${BASE}/#t=540&seed=7`)
    await page.reload()
    await page.locator('#hud .dial').waitFor()
    assert.ok(await page.evaluate(() => typeof window.edumonDev === 'object'), 'this needs a dev build (npm run dev)')
    // A game with this companion alone, three lessons done, then every pattern it needs: ready, not yet watched.
    await page.evaluate(async (id) => {
      const game = await import('/src/game.ts')
      const d = window.edumonDev
      const m = game.companion(id)
      d.g.team = [m]
      d.g.lead = id
      d.g.curiosity.emerged[id] ??= 0
      d.evolve(id)
      // What this child told the kin: the card says it back in the same words.
      d.g.explained = [
        { kin: id, id: 'wetStops', line: 'Wet ground does not burn, so the fire has nowhere to go.', t: 1 },
        { kin: id, id: 'steam', line: 'Heat turns water into steam, and steam rises.', t: 2 },
      ]
      d.persist()
    }, id)
    await page.reload()
    await page.locator('#hud .dial').waitFor()
    await wait(600)

    // 1. Ready: the rules say evolved, but the screens still show the old form and name, and a chip waits.
    let f = await forms(id)
    assert.equal(f.rules, true, 'evolved by the rules')
    assert.equal(f.shown, false, 'not shown as evolved until watched (survives a reload)')
    assert.equal(f.shownName, oldName)
    assert.equal(f.ruleName, newName)
    const chip = page.locator('.evolve-chip')
    // The kin glows and the goal pill asks about it. The big chip used to be up at once as well, three invitations to
    // one thing: now it comes only after 20 seconds without a tap (the last part of this suite waits for it).
    const pill = page.locator('#hud .goal')
    await pill.filter({ hasText: 'Your kin is glowing. What happens if you tap it?' }).waitFor({ timeout: 6000 })
    assert.equal(await chip.count(), 0, 'no chip while the child has only just seen it glow')
    assert.equal(await page.locator('#hud .lead-name').first().innerText().then((t) => t.split(/\s/)[0]), oldName, 'the HUD keeps the old name')
    await wait(500)
    await shot(`${id}-01-glow-and-chip`)

    // 2. Start it: the first species by the goal pill, which plays it at once with no card between, the second by
    // tapping the companion itself.
    if (round % 2 === 0) await press(pill)
    else {
      // A little way off, so that it could walk back to the hero unseen while the valley shows it growing here.
      const kin = await page.evaluate(() => {
        const w = window.edumonWorld,
          h = w.stage.hero
        w.placePartner(window.edumonDev.openSpot({ x: h.x + 58, y: h.y + 4 }))
        return w.partnerAt()
      })
      await tapWorld({ x: kin.x, y: kin.y - 13 })
    }
    const grows = () => page.evaluate(() => window.edumonWorld.partnerAt())
    let c = await reach('focus')
    assert.equal(c.id, id)
    assert.equal(c.replay, false)
    const place = await grows()
    assert.equal(await page.locator('#overlay').isHidden(), true, 'no card in the way')
    await reach('gather')
    await age(3.0)
    await shot(`${id}-02-gathering`)
    await reach('change')
    await age(4.9)
    await shot(`${id}-03-silhouettes`)
    await reach('burst')
    await age(5.78)
    await shot(`${id}-04-burst`)
    await reach('reveal')
    await age(7.7)
    assert.deepEqual(await grows(), place, 'it is where the valley showed it grow')
    assert.match(await page.locator('.evolve-banner').getAttribute('aria-label'), new RegExp(`${oldName} became ${newName}!`))
    await shot(`${id}-05-reveal-banner`)

    // 3. The card: the two forms, the lore line, what the player worked out, and the gains counting up.
    await reach('card')
    const card = page.locator('.evolve-card')
    await card.waitFor()
    await wait(300)
    await shot(`${id}-06-card-start`)
    const text = await card.innerText()
    assert.match(text, new RegExp(`${oldName} became ${newName}!`))
    assert.match(text, /You worked out/i)
    // The alpha shows the kin changing, not numbers: no health or power counts on the card.
    assert.doesNotMatch(text, /Max HP|Power/)
    // It used to end with a row "New look". The card now says what the child told this kin, and how it is different.
    assert.match(text, new RegExp(`You told ${oldName}`, 'i'))
    assert.match(text, /Wet ground does not burn, so the fire has nowhere to go\./)
    assert.match(text, /Heat turns water into steam, and steam rises\./)
    assert.doesNotMatch(text, /New look/i)
    assert.equal(await card.locator('.evo-forms img').count(), 2, 'both forms side by side')
    await wait(2200)
    await shot(`${id}-07-card-done`)
    f = await forms(id)
    assert.equal(f.shown, true, 'watched: now shown as evolved')
    assert.equal(f.shownName, newName)
    assert.ok(f.seen.includes(id), 'remembered')
    await press(card.locator('[data-do="close"].action'))
    await page.waitForFunction(() => window.edumonWorld.ceremony === null, null, { timeout: 4000 })
    assert.equal(await page.locator('.evolve-chip').isHidden().catch(() => true), true, 'no chip once watched')
    assert.equal(await page.locator('body').evaluate((b) => b.classList.contains('evolving')), false)

    // 4. A reload does not play it again, and the new form is what the screens show.
    await page.reload()
    await page.locator('#hud .dial').waitFor()
    await wait(1500)
    assert.equal(await ceremony(), null, 'no replay after a reload')
    assert.equal(await page.locator('.evolve-chip').count(), 0, 'no chip after a reload')
    f = await forms(id)
    assert.equal(f.shown, true)
    assert.equal(f.shownName, newName)

    // 5. The field book can watch it again; a tap hurries it along after the first seconds.
    await page.goto(`${BASE}/#fieldbook`)
    // The link opens the book on the page's own hash change, or on a reload if that change was missed.
    await page.locator('#fb-tab-sketches').waitFor({ timeout: 3000 }).catch(() => page.reload())
    // The alpha book keeps the way back to a growth with the sketches, its first page.
    await page.locator('#fb-tab-sketches').waitFor()
    const again = page.locator('.fb-watch')
    await again.first().waitFor()
    assert.match(await again.first().innerText(), new RegExp(`Watch ${oldName} grow again`))
    await press(again.first())
    c = await reach('focus')
    assert.equal(c.replay, true)
    await age(0.5)
    await tapWorld({ x: 0, y: 0 })
    assert.notEqual((await ceremony()).phase === 'card', true, 'too early to hurry')
    await age(2.2)
    await tapWorld({ x: 0, y: 0 })
    await wait(150)
    c = await ceremony()
    assert.ok(order.indexOf(c.phase) >= order.indexOf('burst'), 'a tap hurries to the burst: ' + c.phase)
    await reach('card')
    await card.waitFor()
    assert.match(await card.innerText(), new RegExp(`${oldName} became ${newName}!`))
    const before = await forms(id)
    await press(card.locator('[data-do="close"].action'))
    await page.waitForFunction(() => window.edumonWorld.ceremony === null, null, { timeout: 4000 })
    const after = await forms(id)
    assert.deepEqual(after.seen, before.seen, 'watching again changes nothing')
    console.log(`${id}: ${oldName} -> ${newName} ceremony ok`)
  }

  // Reduced motion: the calm fade, the same card.
  await page.evaluate(() => localStorage.setItem('edumon.reduced', 'true'))
  await page.goto(`${BASE}/#t=540&seed=7`)
  await page.evaluate(() => localStorage.clear())
  await page.evaluate(() => localStorage.setItem('edumon.reduced', 'true'))
  await page.reload()
  await page.locator('#hud .dial').waitFor()
  await page.evaluate(async () => {
    const game = await import('/src/game.ts')
    const d = window.edumonDev
    const m = game.companion('dew')
    d.g.team = [m]
    d.g.lead = 'dew'
    d.g.curiosity.emerged.dew ??= 0
    d.evolve('dew')
    d.persist()
  })
  await page.reload()
  // Left alone, the chip says it in words after 20 seconds.
  await page.locator('.evolve-chip').waitFor({ state: 'visible', timeout: 40000 })
  assert.match(await page.locator('.evolve-chip').innerText(), /Something is happening to Rillip! Tap to watch\./)
  await press(page.locator('.evolve-chip'))
  await reach('card', 9000)
  const calm = await page.evaluate(() => window.edumonWorld.ceremony)
  assert.ok(calm.age < 7, 'the calm version is shorter: ' + calm.age)
  await page.locator('.evolve-card').waitFor()
  await shot('calm-card')
  assert.match(await page.locator('.evolve-card').innerText(), /Rillip became Rainelle!/)
  console.log('calm: ok')
} finally {
  await browser.close()
}
assert.deepEqual(errors, [], 'no errors in the page')
console.log('evolution ok' + (mobile ? ' (mobile)' : ''))
