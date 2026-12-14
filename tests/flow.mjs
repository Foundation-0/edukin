// Exercise real mouse and touchscreen paths, including fast swipes between stars.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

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
  // Cindrift can have more than one pin, and the first can sit under the cottage pin: take one a tap can reach.
  async function walkToCindrift() {
    await press('[data-do="map"]')
    const pins = page.locator('[aria-label^="Walk to Cindrift"]')
    await pins.first().waitFor()
    const reachable = await pins.evaluateAll((all) =>
      all.findIndex((pin) => {
        const box = pin.getBoundingClientRect()
        return pin.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      }),
    )
    assert.ok(reachable >= 0, 'a Cindrift pin is reachable')
    await (mobile ? pins.nth(reachable).tap() : pins.nth(reachable).click())
    await page.locator('.battle-field').waitFor({ timeout: 24000 })
  }
  const mon = (id, level) => ({ id, level, mastery: 0, xp: 0, hp: 18 + level * 3, battles: 0 })
  async function seedOldSave(team, emerged) {
    await page.waitForFunction(() => window.edumonDev)
    await page.evaluate((team) => {
      const { g, persist } = window.edumonDev
      delete g.curiosity
      delete g.findKit
      g.team = team
      g.lead = team[0].id
      persist()
    }, team)
    await page.reload() // loading an old save restores curiosity with the team emerged
    await page.waitForFunction(() => window.edumonDev)
    await page.evaluate(
      ({ emerged, wonders }) => {
        const { g, persist } = window.edumonDev
        for (const id of emerged) g.curiosity.emerged[id] = 0
        for (const id of wonders) g.curiosity.wonders[id] = [0]
        persist()
      },
      { emerged, wonders: WONDERS },
    )
    // Pin a dry afternoon (day 196, 14:00) so Cindrift, which hides from rain, is always out.
    await page.goto(base + '#t=283080&seed=7')
    await page.reload()
  }
  const WONDERS = ['rainbow', 'river-mist', 'dew-webs', 'hoar-frost', 'meteor-shower', 'moon-halo', 'fairy-ring', 'frogspawn', 'dawn-chorus', 'glow-worms', 'swallows', 'bluebells', 'mayfly-swarm']
  const base = process.env.BASE_URL || 'http://127.0.0.1:5173/'
  await page.goto(base)
  // A new game has no companion, so nothing wild is on the map yet.
  await press('[data-do="map"]')
  assert.equal(await page.locator('[aria-label^="Walk to Cindrift"]').count(), 0, 'Cindrift waits until it emerges')
  await press('[data-do="close"]')
  // The trails below are tested from an old save (Spriglet on the team, no curiosity data), which keeps its
  // battles. Cindrift is marked emerged without joining, so a wild Cindrift stands on the map (a Curious Valley
  // companion would join the moment it emerged). Wonders are marked seen
  // so their cards do not interrupt the walk. Dev build only (window.edumonDev), as it saves minutes of play.
  await seedOldSave([mon('pip', 5)], ['ember'])
  await walkToCindrift()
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
  // Catching is retired: there is no gold ring any more. The next trail finishes the fight and catches nothing.
  assert.equal(await page.locator('.flow-loop').count(), 0, 'the valley trail has no catch ring')
  await collect()
  assert.equal((await save()).battle, null, 'a trail can win the fight')
  assert.ok(!(await save()).team.some((m) => m.id === 'ember'), 'winning catches nothing')
  await press('[data-do="close"]')
  await walkToCindrift()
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
  // Sun Sip hits for 28 (it no longer spares the last HP): a 33 HP foe is left on 5.
  assert.match(earned.battle.log, /Sun Sip dealt 28/)
  assert.equal(earned.battle.foe.hp, 5)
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
  // The first takeoff plays before the sky controls appear.
  await page.locator('.sk-bar [data-sky="chart"]').waitFor({ timeout: 25000 })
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
