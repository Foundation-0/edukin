// Verify both pages under the same deployment prefix, including navigation back into a saved game.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
// The in-game roadmap button only exists with #full (the alpha keeps the Settings link).
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:5173/valley/')
base.hash = 'full'
// What a save holds, without the time the child was last here: that moves on with every save.
const held = (text) => {
  const { play, ...rest } = JSON.parse(text)
  if (play) delete play.left
  return { play, ...rest }
}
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
    await skipCreator(page)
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
    await press(page.locator('#hud .roadmap'))
    await page.waitForURL(new URL('../roadmap/', base).href)
    // Read once the game has been left behind: while it runs it goes on saving by itself (docs/play.md).
    const before = await save()
    const stops = page.locator('#islands button')
    await stops.last().waitFor()
    assert.equal(await stops.count(), 10)
    await page.evaluate(() => document.fonts.ready)
    const titles = [
      'Living valley',
      'Evolution ceremony',
      'Field notes',
      'Skybound',
      'Kin moments',
      'Living collection',
      'Crafting with kin',
      'Mechakin',
      'Training small models',
      'Robots and your own kin',
    ]
    const phases = ['now', 'now', 'now', 'now', 'wip', 'wip', 'later', 'later', 'later', 'later']
    for (const [i, title] of titles.entries()) {
      await press(stops.nth(i))
      assert.equal(await page.locator('#stop h2').innerText(), title)
      assert.equal(await stops.nth(i).getAttribute('aria-pressed'), 'true')
      assert.equal(await page.locator('#stop .phase').getAttribute('class'), 'phase phase-' + phases[i])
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
    // Stops that are only ideas for later have no link.
    assert.equal(await page.locator('#stop a').count(), 0)
    await press(stops.nth(5))
    await press(page.locator('#stop a'))
    await press(page.locator('#grow'))
    assert.equal(await page.locator('.node').count(), 2)
    await press(page.locator('#grow'))
    assert.equal(await page.locator('.node').count(), 3)
    await press(page.locator('#grow'))
    assert.equal(await page.locator('.node').count(), 1)
    assert.deepEqual(held(await save()), held(before), 'the save holds the same things (key order may differ)')
    await press(stops.nth(9))
    await press(page.locator('#next'))
    await page.locator('#stop a[href="../valley/"]').waitFor()
    await stops.first().focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.locator('#stop h2').innerText(), 'Evolution ceremony')
    await press(page.locator('#prev'))
    await press(page.locator('#stop a'))
    // The first stop links to the valley, which lands in the game with no Origins panel (Origins is switched off).
    // The roadmap's link lands in the alpha game, which has no roadmap button in its HUD.
    await page.locator('#hud .dial').waitFor()
    assert.equal(await page.locator('#hud .roadmap').count(), 0, 'the alpha HUD has no roadmap button')
    assert.equal(await page.locator('[data-origin]').count(), 0)
    assert.deepEqual(held(await save()), held(before), 'the save holds the same things (key order may differ)')
    await page.goto(new URL('../roadmap/', base).href)
    await press(page.locator('.top .play'))
    await page.locator('#hud .dial').waitFor()
    assert.equal(page.url(), base.href.split('#')[0])
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Passed: game, ten map stops, save, deep link and return at four widths.')
} finally {
  await browser.close()
}
