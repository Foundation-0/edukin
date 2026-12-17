import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { skipCreator } from './lib/creator.mjs'

const game = process.env.BASE_URL || pathToFileURL(resolve('dist/Edumon.html')).href
const lessons = [
  ['Spriglet', 'Canopine', 'Sugar Rush', 'Heal 6 HP', [1, 0, 2]],
  ['Cindrift', 'Pyrocrest', 'Solar Flare', '+12 vs full HP', [2, 0, 1]],
  ['Rillip', 'Rainelle', 'Flash Flood', 'Allies +4 HP', [0, 2, 1]],
  ['Zipfinch', 'Voltalon', 'Coil Surge', '+6/turn, max +12', [1, 2, 0]],
  ['Shardle', 'Geodane', 'Marble Crush', '+12 vs big hit', [2, 0, 1]],
  ['Horolune', 'Aeonwing', 'Orbit Shift', 'Dodge big hits', [2, 1, 0]],
]
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  if (game.startsWith('file:')) await page.context().setOffline(true)
  page.setDefaultTimeout(5000)
  const find = (selector) => page.locator(selector).first()
  const click = (selector) => find(selector).click()
  const menu = (name) => click('[data-do="' + name + '"]')
  const command = (name) => click('[data-command="' + name + '"]')
  async function visit(target) {
    await menu('map')
    await page
      .getByRole('button', { name: 'Walk to ' + target, exact: true })
      .first()
      .click()
    await find('.battle-screen').waitFor({ timeout: 22000 })
    assert.ok((await find('.battle-log').innerText()).includes(target))
  }
  await page.goto(game)
  await skipCreator(page)
  for (let i = 0; i < lessons.length; i++) {
    const [name, form, move, hint, choices] = lessons[i]
    if (i > 0) {
      await menu('team')
      await page.locator('.party-row').filter({ hasText: name }).click()
      await page.getByRole('button', { name: 'Travel with ' + name }).click()
    }
    await menu('companion')
    for (const choice of choices) {
      await click('.lesson-row:has-text("Learn")')
      await page.locator('.study-options button').nth(choice).click()
      await click('.study-done')
    }
    await menu('close')
    await visit(lessons[(i + 1) % lessons.length][0])
    const signature = find('[data-command="fight:3"]')
    const label = await signature.innerText()
    assert.ok(label.includes(hint) && label.includes(move), label)
    await command('fight:3')
    if (i < lessons.length - 1) {
      for (let j = 0; j < 3 && !(await find('[data-command="catch"]').innerText()).includes('100%'); j++)
        await command('fight:1')
      assert.match(await find('[data-command="catch"]').innerText(), /100%/)
      await command('catch')
    } else {
      await command('fight:3')
      assert.match(await find('.battle-log').innerText(), /Dodged/)
      await command('fight:0')
    }
    const result = await find('.result').innerText()
    assert.ok(result.includes('evolved into ' + form), result)
    await page.getByRole('button', { name: 'Keep exploring' }).click()
    console.log(name, 'evolved into', form, 'after using', move)
  }
  await page.reload()
  await find('.dock').waitFor()
  assert.match(await find('.goal').innerText(), /All six companions evolved/)
  await menu('guide')
  assert.match(await find('.journal').innerText(), /18 \/ 18 lessons/)
  assert.equal(await page.locator('.species:has-text("Evolved")').count(), 6)
  await menu('close')
  await menu('bag')
  await menu('goto:home')
  await find('[data-do="rest"]').waitFor({ timeout: 18000 })
  await menu('rest')
  await menu('bag')
  assert.match(await find('.paper').innerText(), /Catch orbs ×6/)
  assert.deepEqual(errors, [])
  console.log('Complete collection, all 18 lessons, saved progress and cottage restock passed.')
} finally {
  await browser.close()
}
