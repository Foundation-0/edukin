// The playtest links (#playtest=river and the like) in any build, dev or production: no dev hooks needed. Checks that
// the badge shows, that the game lives under its own storage key (the real save is never touched), that all six
// companions are on the team, that a wild one stands close enough to tap and meet in the valley (a kin moment if the real
// weather has it in trouble, else it wanders off), and that each moment preset starts its moment.
// BASE_URL defaults to http://127.0.0.1:4173/valley/ (npm run preview after npm run build).
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4173/valley/').replace(/\/+$/, '')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const presets = ['river', 'rainbow', 'summit', 'lodestone', 'coast', 'storm', 'night']
// Calm moments start at once beside the player, with a team of three. The valley events (fire, flood, frost) start the
// player a short walk away with the event brewing: the arrow is on, and walking there starts the moment.
const moments = ['calm-hot', 'calm-fog', 'calm-mud', 'calm-fright']
const events = ['fire', 'flood', 'frost']
const browser = await chromium.launch()
const errors = []
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  // A real game first, so there is a real save to protect.
  const real = await context.newPage()
  real.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  await real.goto(BASE + '/')
  await real.locator('#hud .dial').waitFor()
  await real.keyboard.down('ArrowRight')
  await wait(600)
  await real.keyboard.up('ArrowRight')
  await wait(300)
  assert.ok(await real.evaluate(() => localStorage.getItem('edumon.save.v1')), 'the real game saved')
  // The real game goes on saving by itself while it runs (a kin in the meadow, seeds on the wind). Put it away
  // and read its save once it is still, so that any change from here on could only come from a playtest page.
  await real.goto('about:blank')
  const saved = (await context.storageState()).origins
    .find((o) => o.origin === new URL(BASE).origin)
    ?.localStorage.find((e) => e.name === 'edumon.save.v1')?.value
  assert.ok(saved, 'and its save is kept')
  for (const id of presets) {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(id + ' pageerror: ' + e.message))
    page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push(id + ' console: ' + m.text()))
    await page.goto(`${BASE}/#playtest=${id}`)
    await page.locator('.playtest-badge').waitFor()
    assert.match(await page.locator('.playtest-badge').innerText(), new RegExp('Playtest\\s+' + id, 'i'))
    await page.keyboard.down('ArrowDown')
    await wait(500)
    await page.keyboard.up('ArrowDown')
    await wait(400)
    const mine = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1') ?? 'null'))
    assert.ok(mine, id + ': the playtest game has its own save')
    assert.equal(mine.team.length, 6, id + ': all six on the team')
    assert.equal(await page.evaluate(() => localStorage.getItem('edumon.save.v1')), saved, id + ': the real save is untouched')
    assert.ok((await page.locator('#world').boundingBox()).width > 600, id + ': the world is drawn')
    // The alpha's calm screen: a kin plate with a name and a heart, no levels or numbers, and no skill tree or roadmap button.
    assert.doesNotMatch(await page.locator('#hud .lead').innerText(), /Lv|HP|XP|\d/, id + ': no numbers on the kin plate')
    assert.equal(await page.locator('#hud .lead .mood').count(), 1, id + ': a mood heart')
    assert.equal(await page.locator('#hud .skill-link, #hud .roadmap').count(), 0, id + ': no Skills chip or Roadmap button')
    assert.equal(await page.locator('#hud [data-do="team"]').count(), 1, id + ': six kin, so Team is there')
    await page.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/playtest-${id}.png` }).catch(() => {})
    await page.close()
  }
  for (const id of moments) {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(id + ' pageerror: ' + e.message))
    await page.goto(`${BASE}/#playtest=${id}`)
    await page.locator('.playtest-badge').waitFor()
    await page.locator('.km-hud:not([hidden])').waitFor()
    assert.equal((await page.locator('.km-card').count()), 3, id + ': three kin cards')
    const mine = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1') ?? 'null'))
    assert.equal(mine?.team.length ?? 3, 3, id + ': a team of three')
    assert.equal(await page.evaluate(() => localStorage.getItem('edumon.save.v1')), saved, id + ': the real save is untouched')
    assert.equal(await page.locator('.cb-hud:not([hidden])').count(), 0, id + ': no ring panel')
    await page.close()
  }
  // Event links: the event is brewing with the arrow on; walking in starts the moment (checked in moments.mjs).
  for (const id of events) {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(id + ' pageerror: ' + e.message))
    await page.goto(`${BASE}/#playtest=${id}`)
    await page.locator('.playtest-badge').waitFor()
    await page.locator('.valley-arrow:not([hidden])').waitFor()
    assert.match(await page.locator('.valley-arrow').innerText(), /\d+ m$/, id + ': the arrow gives metres')
    assert.equal(await page.locator('.km-hud:not([hidden])').count(), 0, id + ': the moment has not started yet')
    const mine = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1') ?? 'null'))
    assert.equal(mine?.team.length ?? 3, 3, id + ': a team of three')
    assert.equal(await page.evaluate(() => localStorage.getItem('edumon.save.v1')), saved, id + ': the real save is untouched')
    await page.close()
  }
  // Tap the wild one in the storm preset: the hero walks over and a kin moment starts, with no ring and no change of
  // screen. (The sky is real: in a thunderstorm a wild kin is frightened.)
  {
    const page = await context.newPage()
    await page.goto(`${BASE}/#playtest=storm`)
    await page.locator('.playtest-badge').waitFor()
    await wait(1500)
    const box = await page.locator('#world').boundingBox()
    const scale = await page.locator('#world').evaluate((c) => c.clientWidth / c.width)
    await page.mouse.click(box.x + box.width / 2 + 100 * scale, box.y + box.height / 2 + 13 * scale - 22 * scale)
    let started = false
    for (let i = 0; i < 80 && !started; i++) {
      await wait(200)
      started = (await page.locator('.km-hud:not([hidden])').count()) > 0
    }
    assert.ok(started, 'tapping the wild one starts a kin moment in the valley (the cards are up)')
    assert.equal(await page.locator('.cb-hud:not([hidden])').count(), 0, 'no ring panel')
    await page.close()
  }
  console.log('playtest ok in', BASE)
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
