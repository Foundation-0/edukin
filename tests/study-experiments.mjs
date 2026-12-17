// Run with BASE_URL set to the Vite or preview server.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const browser = await chromium.launch()
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: touch ? 'reduce' : 'no-preference',
    })
    page.setDefaultTimeout(10000)
    const press = (name) => {
      const button = page.getByRole('button', { name, exact: typeof name === 'string' }).first()
      return touch ? button.tap() : button.click()
    }
    await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173/')
    await skipCreator(page)
    await press('Open valley map')
    await press(/^Walk to Cindrift/)
    await press(/^Learn Sun Sip/)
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
    await press('In my dark cupboard')
    await page.getByText('Try another prediction.').waitFor()
    await press('On my sunny windowsill')
    await press('Continue')
    await page.getByText('Turn 1', { exact: true }).waitFor()
    await page.getByRole('button', { name: /^Sun Sip/ }).waitFor()
    await page.close()
  }
} finally {
  await browser.close()
}
