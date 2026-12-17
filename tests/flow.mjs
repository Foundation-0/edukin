// Exercise real mouse and touchscreen paths, including fast swipes between stars.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const browser = await chromium.launch()
try {
  const mobile = process.env.MOBILE === '1'
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  page.setDefaultTimeout(6500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] })
  async function drag([first, ...rest]) {
    if (mobile) {
      await touch('touchStart', first)
      for (const p of rest) await touch('touchMove', p)
      await touch('touchEnd')
    } else {
      await page.mouse.move(first.x, first.y)
      await page.mouse.down()
      for (const p of rest) await page.mouse.move(p.x, p.y, { steps: 3 })
      await page.mouse.up()
    }
  }
  const press = (selector) =>
    mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click()
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('edumon.save.v1')))
  async function geometry() {
    await page.locator('.flow-end .flow-guide[r]').waitFor()
    return page.locator('.flow-board').evaluate((board) => {
      const point = (el) => {
        const box = el.getBoundingClientRect()
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
      }
      const ring = board.querySelector('.flow-end .flow-guide')
      return {
        start: point(board.querySelector('.flow-orb')),
        stars: [...board.querySelectorAll('.flow-star')].map(point),
        gates: [...board.querySelectorAll('.flow-gate')].map((gate) => ({
          point: point(gate),
          label: gate.textContent,
        })),
        end: point(ring),
        radius: ring.getBoundingClientRect().width / 2,
      }
    })
  }
  async function collect() {
    const { start, stars, end } = await geometry()
    assert.equal(stars.length, 3)
    await drag([start, ...stars, end])
  }
  async function loop() {
    const { end, radius } = await geometry()
    const path = Array.from({ length: 33 }, (_, i) => ({
      x: end.x + radius * Math.sin((Math.PI * i) / 16),
      y: end.y - radius * Math.cos((Math.PI * i) / 16),
    }))
    await drag(path.slice(0, 10))
    await page.locator('.flow-loop').waitFor()
    await drag(path)
  }
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:5173/')
  await skipCreator(page)
  await press('[data-do="map"]')
  await press('[aria-label^="Walk to Cindrift"]')
  await page.locator('.battle-field').waitFor({ timeout: 24000 })
  const { start, stars } = await geometry()
  await drag([start, stars[0]])
  assert.equal((await save()).battle.turn, 1, 'releasing early costs no turn')
  await page.keyboard.press('ArrowRight')
  await page.locator('.flow-moving').waitFor()
  await page.keyboard.press('Backspace')
  await collect()
  const first = (await save()).battle
  assert.equal(first.turn, 2)
  assert.equal(first.foe.hp, 18)
  await collect()
  assert.equal((await save()).battle.foe.hp, 3)
  await loop()
  assert.ok((await save()).team.some((m) => m.id === 'ember'))
  await press('[data-do="close"]')
  await press('[data-do="map"]')
  await press('[aria-label^="Walk to Cindrift"]')
  await page.locator('.battle-field').waitFor({ timeout: 24000 })
  await press('[data-command="learn"]')
  await press('.study-options button:nth-child(2)')
  await press('.study-done')
  async function fork(label) {
    const { start, stars, gates, end } = await geometry()
    assert.equal(stars.length, 2)
    assert.equal(gates.length, 2)
    await drag([start, stars[0], gates.find((g) => g.label === label).point, stars[1], end])
  }
  await fork('Sun')
  const earned = await save()
  assert.match(earned.battle.log, /3★ \+4/)
  assert.equal(earned.battle.foe.hp, 13)
  assert.deepEqual(earned.applied, ['pip1-0'])
  await page.locator('.flow-hint').filter({ hasText: 'Pause photosynthesis' }).waitFor()
  await fork('Sun') // The goal is now to pause photosynthesis.
  assert.equal((await save()).battle, null, 'the trail can finish a rematch after a lesson')
  await press('[data-do="close"]')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  assert.deepEqual((await save()).applied, ['pip1-0'])
  await press('[data-do="skills"]')
  await press('[data-node="pip1"]')
  await page.getByText('Applied in battle · 1/2').waitFor()
  await page.getByText('Next · Pause photosynthesis').waitFor()
  await press('.gt-write')
  await page.getByText(/Teach Spriglet why/).waitFor()
  await press('[data-do="close"]')
  await press('[data-do="sky"]')
  await press('.sk-bar [data-sky="chart"]')
  await press('[data-sky="fly:0"]')
  await page.locator('[data-sky="trial:0"]').waitFor({ timeout: 18000 })
  await press('[data-sky="trial:0"]')
  await press('[data-step="sails-up"]')
  await press('[data-step="turns-up"]')
  await press('[data-step="turns-up"]')
  await press('[data-check]')
  await press('[data-check]')
  await page.locator('.sk-pit .flow-still').waitFor()
  await collect()
  assert.equal((await save()).sky.duel.wild, 27)
  await press('[data-sky="move:guard"]')
  await fork('5 × 3')
  assert.equal((await save()).sky.duel.wild, 1)
  await loop()
  assert.deepEqual((await save()).sky.crew, [0])
  assert.deepEqual(errors, [])
  console.log('Valley and Skybound trails passed with', mobile ? 'touch' : 'mouse')
} finally {
  await browser.close()
}
