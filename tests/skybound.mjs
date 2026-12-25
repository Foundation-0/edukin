// Run against Vite or set BASE_URL to a preview. MOBILE=1 uses touch throughout.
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
  // While the old save is being set up, the page still running has had its curiosity data taken away under it. If a
  // wonder shows in that moment it throws, and that is this test's doing. Everything before and after counts.
  let settingUp = false
  page.on('pageerror', (error) => {
    if (!settingUp) errors.push(error.message)
  })
  const press = async (selector) => {
    const control = page.locator(selector)
    if (mobile) await control.tap()
    else await control.click()
  }
  const sky = (cmd) => press(`[data-sky="${cmd}"]:visible`)
  const see = (text) => page.getByText(text).first().waitFor({ timeout: 18000 })
  const check = () => press('[data-check]')
  const chart = () => press('.sk-bar [data-sky="chart"]')
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('edumon.save.v1')).sky)
  const islands = ['Windmill Reach', 'Bellwater', 'Lantern Peak', 'Stormcrown']

  async function puzzle(i) {
    // Docking plays a short ceremony first (the full one the first time), then the island panel opens.
    await page.locator(`[data-sky="trial:${i}"]:visible`).waitFor({ timeout: 25000 })
    await sky('trial:' + i)
    if (i === 0 || i === 3) {
      if (i === 0) {
        // The sign asks and the pump answers. A try is never marked wrong: some pears are still thirsty.
        const sign = () => page.locator('.st-product').innerText()
        assert.equal(await sign(), '2 × 2 = ?')
        await check()
        await see('8 pears are still thirsty.')
        assert.equal(await sign(), '2 × 2 = 4')
        assert.equal(await page.locator('.st-need .st-full').count(), 4, 'four pears had a drop')
        assert.deepEqual((await saved()).solved, [])
      }
      await press('[data-step="sails-up"]')
      if (i === 0) assert.equal(await page.locator('.st-product').innerText(), '3 × 2 = ?', 'a new guess hides the answer again')
      await press('[data-step="turns-up"]')
      if (i === 0) await press('[data-step="turns-up"]')
      await check()
      await see(i === 0 ? 'Every pear had a drink!' : 'Step 2 of 3')
    }
    if (i === 1 || i === 3) {
      const pours = i === 1 ? ['01', '01', '01', '12', '12', '12'] : ['10', '10', '12']
      if (i === 1) {
        await check()
        await see('They wobble. The left pool sounds the lowest.')
      }
      for (const pair of pours) await press(`[data-pour="${pair}"]`)
      await check()
      await see(i === 1 ? 'One clear note!' : 'Step 3 of 3')
    }
    if (i === 2 || i === 3) {
      if (i === 2) {
        await check()
        await see('From the ferry, left and right swap.')
      }
      for (const lamp of i === 2 ? [1, 4] : [2, 3, 4]) await press(`[data-light="${lamp}"]`)
      await check()
    }
    assert.equal(await page.locator('[data-check]').innerText(), i === 3 ? 'Meet Nimbusong' : 'Look!')
    await check()
    assert.deepEqual(
      (await saved()).solved,
      islands.slice(0, i + 1).map((_, j) => j),
    )
    if (i < 3) {
      // The island comes to life in front of the child before anyone is met.
      assert.equal(await page.locator('.sk-arena').count(), 0, 'no duel yet')
      const meet = page.locator('.vy-go')
      await meet.waitFor()
      assert.equal(await meet.innerText(), 'Meet ' + ['Gustkit', 'Brooklet', 'Wickwit'][i])
      await press('.vy-go')
    }
  }

  async function recruit(i) {
    const move = (key) => sky('move:' + key)
    assert.ok(await page.locator('[data-sky="move:ring"]').isDisabled())
    for (let turn = 1; turn <= 10; turn++) {
      if (await page.locator('[data-sky="move:ring"]').isEnabled()) break
      const intent = await page.locator('.sk-stat').last().innerText()
      const hit = Number(intent.match(/(\d+) damage/)[1])
      const charged = await page.locator('[data-sky="move:special"]').isEnabled()
      await move(charged ? 'special' : hit >= 12 ? 'guard' : 'rush')
      if (i === 0 && turn === 1) {
        const before = (await saved()).duel
        await page.reload()
        await see('Turn 2')
        assert.deepEqual((await saved()).duel, before)
      }
    }
    await move('ring')
    const progress = await saved()
    assert.equal(progress.duel, null)
    assert.equal(progress.lead, i)
    assert.deepEqual(
      progress.crew,
      islands.slice(0, i + 1).map((_, j) => j),
    )
    if (i > 0) assert.ok(progress.evolved.includes(i - 1))
    if (i === 2) await see('Something is happening at Stormcrown.')
    if (i === 3) {
      // The last thing is the child's own doing: the lamp stays dark until they light it.
      const light = page.locator('.vy-go')
      await light.waitFor()
      assert.equal(await light.innerText(), 'Light the lighthouse')
      assert.equal(await page.getByText('Nimbusong joined!').count(), 0)
      await press('.vy-go')
      await see('Nimbusong joined!')
    }
  }

  async function observe(i) {
    const before = (await saved()).works
    await sky('lens:' + i)
    const experiment = (value) => press(`[data-exp="${value}"]`)
    if (i === 0) {
      if (!mobile) {
        // The board used to run half a screen away from the pointer.
        const board = page.locator('.sk-board')
        const left = (await board.boundingBox()).x
        await board.locator('h2').hover()
        await page.waitForTimeout(250)
        assert.ok(Math.abs((await board.boundingBox()).x - left) < 5, 'the board stays under the mouse')
      }
      await experiment(-4)
      await see('11 m/s')
    } else if (i === 1) {
      await experiment('01')
      await see('3 + 5 + 4 = 12')
    } else if (i === 2) {
      await experiment(0)
      await see('3 lit · Uneven signal')
    } else {
      await experiment('lift')
      await see('Upper pool 3 · Lower pool 9')
      await experiment('run')
      await see('Upper pool 0 · Lower pool 12')
    }
    await sky('close')
    assert.deepEqual((await saved()).works, before, 'Observations must leave repairs intact')
  }

  // The Journal's Living collection is hidden in the alpha: #full brings it back.
  await page.goto((process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').split('#')[0] + '#full')
  await skipCreator(page)
  // Skybound needs a companion aboard, and a new game has none until one emerges (journey.mjs plays that).
  // The airship is a feature old saves keep, so this journey starts from one: Spriglet on the team and no
  // curiosity data, set up in the dev build (window.edumonDev) and loaded as an old save.
  await page.waitForFunction(() => window.edumonDev)
  settingUp = true
  page.once('framenavigated', () => (settingUp = false)) // the reload, before the new page runs anything
  await page.evaluate(() => {
    const { g, persist } = window.edumonDev
    delete g.curiosity
    delete g.findKit
    g.team = [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }]
    g.lead = 'pip'
    persist()
  })
  await page.reload()
  await press('[data-do="sky"]')
  // The first takeoff plays before the controls appear. It is skippable, but this run lets it finish.
  // A first flight shows them once the ship has been steered for a moment.
  await page.locator('.sk-keys').waitFor({ timeout: 25000 })
  await page.keyboard.down('d')
  await page.locator('.sk-bar [data-sky="chart"]').waitFor()
  await page.keyboard.up('d')
  await chart()
  await sky('fly:3')
  await see('The storm is too thick')
  await sky('close')
  for (const [i, island] of islands.entries()) {
    await chart()
    await sky('fly:' + i)
    await see(island)
    await puzzle(i)
    await recruit(i)
    await observe(i)
    if (i === 2) {
      // The third guardian opens a way to Stormcrown: the storm draws apart, then a chart card offers the flight.
      await page.waitForSelector('.vy-card', { timeout: 25000 })
      assert.ok((await saved()).seen.unlocked.includes(3))
      await press('[data-vy="later"]')
    }
    console.log(island, 'restored')
  }
  await see('The beacon shines')
  await sky('return')
  await press('[data-do="guide"]')
  await press('[data-do="connections"]')
  await press('[data-link="chapter:3"]')
  await see('Three scoops make nine drops')
  assert.equal((await saved()).aboard, false)
  assert.deepEqual(errors, [])
  console.log('Skybound journey passed', mobile ? 'on mobile' : 'on desktop')
} finally {
  await browser.close()
}
