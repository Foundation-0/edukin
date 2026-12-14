// Run offline against the portable build, or set BASE_URL. MOBILE=1 uses touch.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const game = process.env.BASE_URL || pathToFileURL(resolve('dist/Edumon.html')).href
const saveKey = 'edumon.save.v1'
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
const discoveries = [
  { id: 'star', name: 'Starbud', pair: ['gravity', 'cloud'], answer: 1, hint: /Gravity pulls inward/ },
  { id: 'magnet', name: 'Polara', pair: ['iron', 'em'], answer: 2, hint: /tiny magnets the same way/ },
  { id: 'spark', name: 'Zaplet', pair: ['em', 'air'], answer: 0, hint: /electric charges to move/ },
  { id: 'fire', name: 'Flickeroot', pair: ['spark', 'fuel'], answer: 2, hint: /Picture a triangle/ },
  { id: 'melt', name: 'Ferrush', pair: ['fire', 'iron'], answer: 1, hint: /glow while it is still solid/ },
  { id: 'magma', name: 'Magmole', pair: ['heat', 'rock'], answer: 0, hint: /Cracked rock is still solid/ },
]

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(6000)
  if (game.startsWith('file:')) await page.context().setOffline(true)

  const button = (name) => page.getByRole('button', { name, exact: true })
  const press = (control) => (mobile ? control.tap() : control.click())
  const click = (name) => press(button(name))
  const see = (value) => page.getByText(value, { exact: true }).waitFor()
  const starter = (id) => page.locator(`button[data-origin="${id}"]`)
  const choice = (index) => page.locator(`button[data-condition="${index}"]`)
  const album = page.locator('.or-book')
  const save = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)

  async function fits(state) {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      const excess = await page.locator('.or-lab').evaluate((lab) =>
        [document.documentElement, lab.closest('.panel-body'), lab].map(
          (element) => element.scrollWidth - element.clientWidth,
        ),
      )
      assert.ok(excess.every((amount) => amount <= 1), `${state} overflows at ${width}px: ${excess}`)
    }
    await page.setViewportSize(viewport)
  }

  await page.goto(game)
  // A new game opens with the spring swallows card (a wonder). Close it, as a player would.
  await press(button('Keep watching')).catch(() => {})
  const originsButton = page.locator('#hud').getByRole('button', { name: 'Origins', exact: true })
  await press(originsButton)
  await see('0 / 6 found')
  const fresh = await save()
  assert.deepEqual(fresh.origins, [])
  assert.equal(fresh.bag.orbs, 6)
  assert.equal(await page.locator('button[data-origin]').count(), 8)
  assert.equal(await album.locator('[aria-label="Undiscovered"]').count(), 6)
  await fits('Origins partner pool')

  const found = []
  for (const { id, name, pair: [first, second], answer, hint } of discoveries) {
    const inherited = id === 'fire' || id === 'melt'
    if (inherited) {
      const parentName = id === 'fire' ? 'Zaplet' : 'Flickeroot'
      await page.getByRole('button', { name: `Remove ${parentName}` }).waitFor()
    } else {
      await press(starter(first))
    }
    await press(starter(second))
    await choice(answer).waitFor()
    if (id === 'star') await fits('Origins question')

    const wrong = choice((answer + 1) % 3)
    await press(wrong)
    assert.match(await page.locator('.or-question [role="status"]').innerText(), hint)
    assert.match(await wrong.getAttribute('class'), /\bor-miss\b/)
    assert.deepEqual((await save()).origins, found)

    await press(choice(answer))
    await page.getByRole('heading', { name: `Discovered ${name}!`, exact: true }).waitFor()
    found.push(id)
    await see(`${found.length} / 6 found`)
    const current = await save()
    assert.deepEqual(current.origins, found)
    assert.deepEqual(current.team, fresh.team)
    assert.equal(current.bag.orbs, 6)
    assert.equal(await album.locator('button[data-family]').count(), found.length)

    if (id === 'spark' || id === 'fire') {
      await click(`Use ${name}`)
    } else {
      await click('New pair')
    }
  }

  await see('Your cottage now refills 7 orbs!')
  await page.reload()
  await originsButton.waitFor()
  if (mobile) await press(originsButton)
  else await page.keyboard.press('o')
  await see('6 / 6 found')
  assert.deepEqual((await save()).origins, found)
  assert.equal(await album.locator('[aria-label="Undiscovered"]').count(), 0)
  for (const { name } of discoveries) await album.getByRole('button', { name: `Review ${name}` }).waitFor()
  await fits('Completed Origins partner pool and album')
  await click('Review Ferrush')
  await page.getByRole('heading', { name: 'Meet Ferrush!', exact: true }).waitFor()
  await page.getByText(/Above its melting point the iron is liquid/).waitFor()
  await fits('Origins family review')
  assert.deepEqual((await save()).origins, found)

  await click('Close')
  // Catching is retired, so the bag no longer shows orbs. The orbs this reward refills are still kept in the save
  // (the cottage tops them up at rest), so the cottage reward is checked in the save instead of on screen.
  await click('Bag')
  await page.getByText('Sunberries ×3', { exact: true }).waitFor()
  assert.equal(await page.getByText(/orb/i).count(), 0, 'the bag does not mention orbs')
  assert.equal(await page.getByText(/catch/i).count(), 0, 'the bag does not mention catching')
  assert.equal((await save()).bag.orbs, 6)
  await click('Visit cottage to restock')
  await button('Rest and restock').waitFor({ timeout: 22000 })
  assert.match(await page.locator('.supplies').innerText(), /3 \/ \d+ berries/)
  assert.equal(await page.getByText(/orb/i).count(), 0, 'the cottage does not mention orbs')
  await click('Rest and restock')
  assert.equal((await save()).bag.orbs, 7, 'completing Origins raises the cottage refill to 7')
  await page.reload()
  assert.equal((await save()).bag.orbs, 7)
  assert.deepEqual(errors, [])
  console.log('Passed: all six Origins pairs, feedback, follow-up pairs, family album, reload and the saved cottage reward.')
} finally {
  await browser.close()
}
