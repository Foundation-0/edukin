// Run with BASE_URL set to the Vite or preview server.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const browser = await chromium.launch()
const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').split('#')[0] + '#full'
/** A save as it was before the Curious Valley: Spriglet on the team, and Cindrift already met (emerged). */
async function legacySave() {
  const page = await browser.newPage()
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud').waitFor()
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.save.v1')))
  await page.close()
  save.curiosity = { ...save.curiosity, emerged: { pip: 0, ember: 0 }, wonders: { swallows: [save.living.t] } }
  delete save.findKit
  // A dry afternoon (day 196, 14:00, seed 7): Cindrift hides from rain and a new game's weather seed is random.
  save.living.t = 283080
  save.living.seed = 7
  save.team = [{ id: 'pip', level: 5, mastery: 0, hp: 33, xp: 0, battles: 0 }]
  save.lead = 'pip'
  return save
}
try {
  const fixture = await legacySave()
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    })
    await page.addInitScript((save) => localStorage.setItem('edumon.save.v1', JSON.stringify(save)), fixture)
    page.setDefaultTimeout(10000)
    const press = (name) => {
      const button = page.getByRole('button', { name, exact: typeof name === 'string' }).first()
      return touch ? button.tap() : button.click()
    }
    await page.goto(base)
    await skipCreator(page)
    await press('Study with Spriglet')
    await press(/Sun Sip/)
    const scene = page.locator('.trial-scene canvas')
    const dial = page.getByRole('slider', { name: 'Right window' })
    await dial.press('Home')
    const { x, y, width } = await scene.boundingBox()
    if (touch) await scene.tap({ position: { x: width / 2, y: 30 } })
    else {
      await page.mouse.move(x + 8, y + 30)
      await page.mouse.down()
      await page.mouse.move(x + width / 2, y + 30, { steps: 8 })
      await page.mouse.up()
    }
    assert.ok(Math.abs(Number(await dial.inputValue()) - 50) <= 1)
    assert.match(await page.locator('.trial-line output').textContent(), /Left 0 \/ Right 1$/)
    await press(/Check for sugar/)
    await page.getByText('The sunny plant makes more sugar.').waitFor()
    await press('The leaf in the shade')
    await page.getByText('Try another prediction.').waitFor()
    await press('The leaf in the sunshine')
    await press('Continue')
    // The lesson is learned through the Study page now (no battle screen): the move is on the companion.
    await page.waitForFunction(() => window.edumonDev.g.team[0].mastery >= 1, null, { timeout: 10000 })
    await page.close()
  }
} finally {
  await browser.close()
}
