// The playtest links (#playtest=river and the like) in any build, dev or production: no dev hooks needed. Checks that
// the badge shows, that the game lives under its own storage key (the real save is never touched), that all six
// companions are on the team, and that a wild one stands close enough to tap and start a fight in the valley.
// BASE_URL defaults to http://127.0.0.1:4173 (npm run preview after npm run build).
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const presets = ['river', 'rainbow', 'summit', 'lodestone', 'coast', 'storm', 'night']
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
  const saved = await real.evaluate(() => localStorage.getItem('edumon.save.v1'))
  assert.ok(saved, 'the real game saved')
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
    await page.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/playtest-${id}.png` }).catch(() => {})
    await page.close()
  }
  // Tap the wild one in the river preset: the hero walks over and a ring opens, with no change of screen.
  const page = await context.newPage()
  await page.goto(`${BASE}/#playtest=river`)
  await page.locator('.playtest-badge').waitFor()
  await wait(1500)
  const box = await page.locator('#world').boundingBox()
  // The camera keeps the hero in the middle, so a wild one 100 units east is 100 world units right of the centre.
  const scale = await page.locator('#world').evaluate((c) => c.clientWidth / c.width)
  await page.mouse.click(box.x + box.width / 2 + 100 * scale, box.y + box.height / 2 + 13 * scale - 22 * scale)
  let started = false
  for (let i = 0; i < 80 && !started; i++) {
    await wait(200)
    started = (await page.locator('.cb-hud:not([hidden])').count()) > 0
  }
  assert.ok(started, 'tapping the wild one starts a fight in the valley (the panel is up)')
  console.log('playtest ok in', BASE)
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
