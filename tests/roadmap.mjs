// Verify both pages under the same deployment prefix, including navigation back into a saved game.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:5173/')
const browser = await chromium.launch()
try {
  for (const width of [1280, 640, 390, 320]) {
    const mobile = width < 640
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(response.url())
    })
    const press = (locator) => (mobile ? locator.tap() : locator.click())
    const save = () => page.evaluate(() => localStorage.getItem('edumon.save.v1'))
    await page.goto(base.href)
    await page.locator('#hud .roadmap').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const blocked = await page.locator('#hud .frame').evaluateAll((buttons) =>
      buttons
        .filter((el) => {
          const rect = el.getBoundingClientRect()
          const at = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
          return rect.left < 0 || rect.right > innerWidth || !el.contains(at)
        })
        .map((el) => el.outerHTML.slice(0, 65)),
    )
    assert.deepEqual(blocked, [], 'Blocked game navigation at ' + width)
    const before = await save()
    await press(page.locator('#hud .roadmap'))
    await page.waitForURL(new URL('roadmap/', base).href)
    const stops = page.locator('#islands button')
    await stops.last().waitFor()
    assert.equal(await stops.count(), 5)
    await page.evaluate(() => document.fonts.ready)
    for (const [i, title] of [
      'Sunleaf Valley',
      'Field notes',
      'Team trials',
      'New shores',
      'Living collection',
    ].entries()) {
      await press(stops.nth(i))
      assert.equal(await page.locator('#stop h2').innerText(), title)
      assert.equal(await stops.nth(i).getAttribute('aria-pressed'), 'true')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      assert.equal(
        await page.evaluate(
          () =>
            document.querySelector('.phase').getBoundingClientRect().right >
            document.querySelector('#prev').getBoundingClientRect().left,
        ),
        false,
      )
    }
    await press(page.locator('#stop a'))
    await press(page.locator('#grow'))
    assert.equal(await page.locator('.node').count(), 2)
    await press(page.locator('#grow'))
    assert.equal(await page.locator('.node').count(), 3)
    await press(page.locator('#grow'))
    assert.equal(await page.locator('.node').count(), 1)
    assert.equal(await save(), before)
    await press(page.locator('#next'))
    await page.locator('#stop a[href="../#breeding"]').waitFor()
    await stops.first().focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.locator('#stop h2').innerText(), 'Field notes')
    await press(page.locator('#prev'))
    await press(page.locator('#stop a'))
    // Origins is switched off (ORIGINS_ON = false), so the first stop links to the garden, which lands in the game with no Origins panel.
    await page.locator('#hud .roadmap').waitFor()
    assert.equal(await page.locator('[data-origin]').count(), 0)
    assert.equal(await save(), before)
    await page.goto(new URL('roadmap/', base).href)
    await press(page.locator('.top .play'))
    await page.locator('#hud .roadmap').waitFor()
    assert.equal(page.url(), base.href)
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Passed: game, five map stops, save, deep link and return at four widths.')
} finally {
  await browser.close()
}
