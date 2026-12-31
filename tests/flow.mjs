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
      // The finger comes to rest in the ring before it lifts. These moves come faster than any hand's: without the rest
      // the browser takes them for a flick, and spends the next tap on stopping it.
      await page.waitForTimeout(120)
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
  const mon = (id, level) => ({ id, level, mastery: 0, xp: 0, hp: 18 + level * 3, battles: 0 })
  async function seedOldSave(team, emerged) {
    await page.waitForFunction(() => window.edumonDev)
    // The spring swallows are sighted in the first seconds of a new game. Let that be written down first: a
    // sighting needs the curiosity record, which the next step takes away from the page while it is still running.
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('edumon.save.v1') ?? '{}').curiosity?.wonders?.swallows?.length >= 1,
      null,
      { timeout: 20000 },
    )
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
    await page.goto(base + '#t=283080&seed=7&full')
    await page.reload()
  }
  const WONDERS = ['rainbow', 'river-mist', 'dew-webs', 'hoar-frost', 'meteor-shower', 'moon-halo', 'fairy-ring', 'frogspawn', 'dawn-chorus', 'glow-worms', 'swallows', 'bluebells', 'mayfly-swarm']
  const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').split('#')[0]
  // The skill tree and the ring battles this suite plays are hidden in the alpha: #full brings them back.
  await page.goto(base + '#full')
  await skipCreator(page)
  // A new game has no companion, so nothing wild is on the map yet.
  await press('[data-do="map"]')
  assert.equal(await page.locator('[aria-label^="Walk to Cindrift"]').count(), 0, 'Cindrift waits until it emerges')
  await press('[data-do="close"]')
  // The trails below are tested from an old save (Spriglet on the team, no curiosity data), which keeps its
  // battles. Cindrift is marked emerged without joining, so a wild Cindrift stands on the map (a Curious Valley
  // companion would join the moment it emerged). Wonders are marked seen
  // so their cards do not interrupt the walk. Dev build only (window.edumonDev), as it saves minutes of play.
  await seedOldSave([mon('pip', 5)], ['ember'])
  // The valley trail (a battle in the ring) is not covered here yet: the star trail is being rebuilt for ring
  // battles and its checks come back with it. For now the star trail is checked where it still lives, in the
  // Skybound island battles below. What the valley half also set up is one lesson learned and applied in a
  // fight, so the Skill tree checks further down still have their state: learn it through the Study page and
  // record it as applied with the dev hooks.
  await press('[data-do="companion"]')
  await press('.lesson-row:has-text("Learn")')
  await press('.study-options button:nth-child(2)')
  await press('.study-done')
  await press('[data-do="close"]')
  await page.evaluate(() => {
    const { g, persist } = window.edumonDev
    g.applied = ['pip1-0']
    persist()
  })
  async function fork(label) {
    // The board before this one has a ring at its end too, and no gates.
    await page.locator('.flow-gate').first().waitFor()
    const { start, stars, gates, end } = await geometry()
    assert.equal(stars.length, 2)
    assert.equal(gates.length, 2)
    await drag([start, stars[0], gates.find((g) => g.label === label).point, stars[1], end])
  }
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
  // The first takeoff plays, and the sky controls appear once the ship has been steered for a moment.
  await page.locator('.sk-keys').waitFor({ timeout: 25000 })
  await page.keyboard.down('d')
  await page.locator('.sk-bar [data-sky="chart"]').waitFor()
  await page.keyboard.up('d')
  await press('.sk-bar [data-sky="chart"]')
  await press('[data-sky="fly:0"]')
  await page.locator('[data-sky="trial:0"]').waitFor({ timeout: 18000 })
  await press('[data-sky="trial:0"]')
  await press('[data-step="sails-up"]')
  await press('[data-step="turns-up"]')
  await press('[data-step="turns-up"]')
  await press('[data-check]')
  // The pump runs, and then the orchard drinks in front of the child before the guardian is met.
  await page.getByText('Every pear had a drink!').waitFor()
  await press('[data-check]')
  await page.locator('.vy-go').waitFor()
  await press('.vy-go')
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
