// Run against Vite or set BASE_URL to a preview. MOBILE=1 plays the entire journey with touch.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const browser = await chromium.launch()
try {
  const mobile = process.env.MOBILE === '1'
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))

  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
  const press = (control) => (mobile ? control.tap() : control.click())
  const click = (name) => press(button(name))
  const see = (text) => page.getByText(text).first().waitFor()
  async function travel(name, destination) {
    await click('Open valley map')
    await press(destination(button(new RegExp('^Walk to ' + name))))
    await page.getByText('Wild ' + name + ' appeared!').waitFor({ timeout: 20000 })
  }
  async function answer(choice, reward) {
    await click(choice)
    await see('Correct! ' + choice)
    await see(reward)
    await click('Continue')
  }

  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173/')
  await skipCreator(page)
  await button('Catch your first Edumon').waitFor()
  // Check each marker's hit target, including when two creatures share a name.
  await click('Open valley map')
  const pins = page.locator('.map-area button')
  await pins.first().waitFor()
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    const blocked = await pins.evaluateAll((markers) =>
      markers
        .filter((marker) => {
          const rect = marker.getBoundingClientRect()
          const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
          return marker.disabled || !marker.contains(hit)
        })
        .map((marker) => marker.title),
    )
    assert.deepEqual(blocked, [], 'Unreachable map pins at ' + width + 'px')
  }
  await click('Close')
  await page.setViewportSize(viewport)
  await travel('Cindrift', (pins) => pins.first())
  assert.equal(await button(/^Sun Sip/).count(), 0)
  await click(/^Learn Sun Sip/)
  await click(/Check for sugar/)
  await see('The sunny plant makes more sugar.')
  await click('In my dark cupboard')
  await see('Try another prediction.')
  assert.ok(await button('In my dark cupboard').isDisabled())
  await see('Mastery 0/3')
  await answer('On my sunny windowsill', 'Sun Sip learned!')
  await see('Turn 1')
  await click(/^Sun Sip/)
  await see('Turn 2')
  await page.reload()
  await see('Turn 2')
  await see('Sun Sip dealt')
  await click(/^Sun Sip/)
  await click(/^Catch 100%/)
  await see('Caught Cindrift!')
  await click('Keep exploring')

  await click('Study with Spriglet')
  assert.ok(await button(/Sugar Slows Down/).isDisabled())
  await click(/Garden Fair Test/)
  await answer('Same water, different light', 'Twin Leaves learned!')
  await click(/Sugar Slows Down/)
  await answer('Carbon dioxide', 'Spriglet evolved into Canopine!')
  await see('3/3 mastered')
  await click('Back')
  await press(page.getByRole('dialog').getByRole('button', { name: /^Cindrift/ }))
  await click('Travel with Cindrift')
  await page.reload()
  await button('Study with Cindrift').waitFor()
  await click('Journal')
  await see('2 / 6 species')
  await see('3 / 18 lessons')
  await button(/Canopine.*Evolved/).waitFor()
  await click('Close')

  // The southeast Shardle requires a route across the river.
  await travel('Shardle', (pins) => pins.last())
  await click(/^Team/)
  await click(/^Canopine/)
  await button(/^Sugar Rush/).waitFor()
  await click(/^Sun Sip/)
  await click(/^Sun Sip/)
  await click(/^Catch 100%/)
  await see('Horolune has awakened')
  await click('Keep exploring')
  await see('Willow Banks')
  await button(/Find Horolune/).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Passed: travel, battle, learning, reload, capture, evolution, team, journal and guardian unlock.',
  )
} finally {
  await browser.close()
}
