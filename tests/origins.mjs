// Origins is switched off (src/flags.ts ORIGINS_ON = false), so this script now proves the player cannot reach it:
// no toolbar button, no garden tab, no O key, and #origins does not open an Origins panel. It exits 0 when all hold.
// Run offline against the portable build, or set BASE_URL. MOBILE=1 uses touch.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { reloadFull } from './lib/full.mjs'

// The old systems this suite plays (fieldwork, careers, the garden) are hidden in the alpha: #full brings them back.
const game = (process.env.BASE_URL || pathToFileURL(resolve('dist/Edumon.html')).href).split('#')[0] + '#full'
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(6000)
  if (game.startsWith('file:')) await page.context().setOffline(true)
  const press = (control) => (mobile ? control.tap() : control.click())
  const noOrigins = async (where) => {
    assert.equal(await page.locator('[data-origin], .or-lab, .or-book, [data-do="origins"]').count(), 0, `${where}: no Origins UI`)
    assert.equal(await page.getByRole('button', { name: /Origins/ }).count(), 0, `${where}: no Origins button`)
  }

  await page.goto(game)
  await skipCreator(page)
  await page.locator('#hud').waitFor()
  await noOrigins('toolbar')
  await page.keyboard.press('o')
  await page.waitForTimeout(300)
  await noOrigins('after the O key')
  assert.equal(await page.locator('[role="dialog"]').filter({ hasText: /Origins/ }).count(), 0, 'the O key opens nothing')

  // The garden is still reachable and carries only its Breeding tab.
  // A new game has no dock yet (it arrives with the first companion): the J key opens the journal.
  await page.keyboard.press('j')
  await press(page.getByRole('button', { name: /^Breeding Garden/ }))
  await page.locator('button[data-parent="pip"]').waitFor()
  await noOrigins('garden')
  assert.equal(await page.locator('.book-tabs button').count(), 1, 'the garden shows only the Breeding tab')

  // A saved link to #origins must not open an Origins panel.
  await page.goto(game.split('#')[0] + '#origins&full')
  await reloadFull(page)
  await page.locator('#hud').waitFor()
  await page.waitForTimeout(800)
  await noOrigins('#origins link')
  assert.deepEqual(errors, [])
  console.log(`Origins entry points are absent on ${mobile ? 'mobile' : 'desktop'}.`)
} finally {
  await browser.close()
}
