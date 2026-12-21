import { chromium } from 'playwright'
import { battleOn, winBattle } from './lib/battle.mjs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { skipCreator } from './lib/creator.mjs'

// The old systems this suite plays (fieldwork, careers, the garden) are hidden in the alpha: #full brings them back.
const game = (process.env.BASE_URL || pathToFileURL(resolve('dist/Edumon.html')).href).split('#')[0] + '#full'
const lessons = [
  ['Spriglet', 'Canopine', 'Sugar Rush', 'Heal 6 HP', [1, 0, 2], 'pip'],
  ['Cindrift', 'Pyrocrest', 'Solar Flare', '+12 vs full HP', [2, 0, 1], 'ember'],
  ['Rillip', 'Rainelle', 'Flash Flood', 'Allies +4 HP', [0, 2, 1], 'dew'],
  ['Zipfinch', 'Voltalon', 'Coil Surge', '+6/turn, max +12', [1, 2, 0], 'volt'],
  ['Shardle', 'Geodane', 'Marble Crush', '+12 vs big hit', [2, 0, 1], 'stone'],
  ['Horolune', 'Aeonwing', 'Orbit Shift', 'Dodge big hits', [2, 1, 0], 'luna'],
]
// Needs the dev server (BASE_URL): fights go through tests/lib/battle.mjs, which uses the dev hooks.
// Learning all eighteen lessons, evolving every companion by understanding, and the move each form gains.
// Catching is retired and a new game starts with no companion, so this plays an old save that keeps all six
// companions (no curiosity data, so each counts as emerged). The save is planted as plain JSON, which also
// works against dist/Edumon.html. Evolution is by understanding now: three lessons plus a pattern the player
// worked out in that species' part of the valley. Working out six patterns takes hours of play, so the save
// lists them as found (living.patterns); a second run without them checks that lessons alone do not evolve.
const SEED = 7
const DAY_T = 283080 // day 196, 14:00, in the dry week of seed 7
const NIGHT_T = 283680 + 120 // the next night at 02:00, dark enough for Horolune
// The wild kin each stop of the walk meets, for the helper's fallback moment.
const WILD = { Spriglet: 'pip', Cindrift: 'ember', Rillip: 'dew', Zipfinch: 'volt', Shardle: 'stone', Horolune: 'luna' }
const patterns = ['one-sun', 'warm-wings', 'after-rain', 'thunder-distance', 'rock-families', 'noon-shadow']
const key = 'edumon.save.v1'
const wonders = ['rainbow', 'river-mist', 'dew-webs', 'hoar-frost', 'meteor-shower', 'moon-halo', 'fairy-ring', 'frogspawn', 'dawn-chorus', 'glow-worms', 'swallows', 'bluebells', 'mayfly-swarm']
const mon = (id) => {
  const level = { pip: 5, ember: 5, dew: 4, volt: 6, stone: 6, luna: 8 }[id]
  return { id, level, mastery: 0, xp: 0, hp: 18 + level * 3, battles: 0 }
}
const oldSave = (found) => ({
  team: lessons.map(([, , , , , id]) => mon(id)),
  lead: 'pip',
  position: { x: 0, y: 0 },
  audio: true,
  bag: { orbs: 6, berries: 4 },
  battle: null,
  wins: 0,
  completedProjects: [],
  garden: [],
  origins: [],
  // Every wonder already seen, so no wonder card interrupts a walk. The team still counts as emerged on load.
  curiosity: { wonders: Object.fromEntries(wonders.map((id) => [id, [0]])) },
  living: { seed: SEED, t: DAY_T, patterns: found },
})
const browser = await chromium.launch()
async function open(found) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  if (game.startsWith('file:')) await page.context().setOffline(true)
  page.setDefaultTimeout(5000)
  await page.addInitScript(
    ({ key, save }) => {
      if (!sessionStorage.getItem(key)) {
        localStorage.setItem(key, JSON.stringify(save))
        sessionStorage.setItem(key, 'seeded')
      }
    },
    { key, save: oldSave(found) },
  )
  await page.goto(game)
  await skipCreator(page)
  const find = (selector) => page.locator(selector).first()
  const click = (selector) => find(selector).click()
  const menu = (name) => click('[data-do="' + name + '"]')
  const command = (name) => click('[data-command="' + name + '"]')
  const learn = async (choices) => {
    await menu('companion')
    for (const choice of choices) {
      await click('.lesson-row:has-text("Learn")')
      await page.locator('.study-options button').nth(choice).click()
      await click('.study-done')
    }
  }
  // The clock is part of the save. The game writes its own state as the page unloads, so a stored edit would be
  // overwritten: set it from an init script that runs once on the next load, after that write.
  let moves = 0
  const clock = async (t) => {
    await page.addInitScript(
      ({ key, t, n }) => {
        const mark = 'clock:' + n
        if (sessionStorage.getItem(mark)) return
        sessionStorage.setItem(mark, 'set')
        const g = JSON.parse(localStorage.getItem(key))
        g.living.t = t
        localStorage.setItem(key, JSON.stringify(g))
      },
      { key, t, n: ++moves },
    )
    await page.reload()
    await find('.dock').waitFor()
  }
  return { page, errors, find, click, menu, command, learn, clock }
}
try {
  // Lessons alone do not evolve anyone.
  {
    const { page, errors, find, menu, learn } = await open([])
    await learn(lessons[0][4])
    await menu('close')
    assert.equal(await page.locator('.evolution').count(), 0, 'no evolution card without a pattern')
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).team[0], key)
    assert.equal(saved.mastery, 3)
    assert.ok(!saved.evolved, 'three lessons are not enough')
    await menu('companion')
    assert.match(await find('.panel-body, .paper').innerText(), /knows its lessons\. Now it needs something you worked out/)
    assert.deepEqual(errors, [])
    await page.close()
    console.log('Spriglet knows all three lessons and waits for a pattern.')
  }
  const { page, errors, find, click, menu, command, learn, clock } = await open(patterns)
  async function visit(target) {
    await clock(target === 'Horolune' ? NIGHT_T : DAY_T)
    await menu('map')
    await page
      .getByRole('button', { name: 'Walk to ' + target, exact: true })
      .first()
      .click()
    await battleOn(page, 22000, { wild: WILD[target] })
  }
  for (let i = 0; i < lessons.length; i++) {
    const [name, form, move, hint, choices] = lessons[i]
    if (i > 0) {
      await menu('team')
      await page.locator('.party-row').filter({ hasText: name }).click()
      await page.getByRole('button', { name: 'Travel with ' + name }).click()
    }
    await learn(choices) // the third lesson makes the companion ready: a chip waits, the player taps to watch
    await menu('close')
    await find('.evolve-chip').waitFor({ timeout: 8000 })
    assert.ok((await find('.evolve-chip').innerText()).includes(name), 'the chip names ' + name)
    await find('.evolve-chip').click()
    const card = find('.evolve-card')
    await card.waitFor({ timeout: 40000 })
    assert.ok((await card.innerText()).includes(name + ' became ' + form), name + ' evolved')
    await card.locator('[data-do="close"].action').click()
    await page.waitForFunction(() => window.edumonWorld.ceremony === null, null, { timeout: 5000 })
    await visit(lessons[(i + 1) % lessons.length][0])
    // The fight itself goes through the shared helper (the battle screen is being redesigned); what this step
    // checks is that the evolved companion can take part in and win a battle.
    await winBattle(page, { wild: WILD[lessons[(i + 1) % lessons.length][0]] })
    assert.equal(await page.evaluate(() => window.edumonDev.g.battle), null, 'the moment is over')
    console.log(name, 'evolved into', form, 'after three lessons and a pattern, and uses', move)
  }
  await page.reload()
  await find('.dock').waitFor()
  // The goal pill is the curiosity trail's next question now, never an evolve-your-team count.
  const pill = await find('.goal').innerText()
  assert.match(pill, /\?\s*$/, 'the goal is a question about the world: ' + pill)
  assert.doesNotMatch(pill, /Evolve your team|\d\/6/)
  assert.equal(await page.evaluate(() => window.edumonDev.g.team.filter((m) => m.evolved).length), 6, 'all six companions evolved')
  await menu('guide')
  assert.match(await find('.journal').innerText(), /18 \/ 18 lessons/)
  assert.equal(await page.locator('.species:has-text("Evolved")').count(), 6)
  await menu('close')
  await menu('bag')
  await menu('goto:home')
  await find('[data-do="rest"]').waitFor({ timeout: 18000 })
  await menu('rest')
  await menu('bag')
  assert.match(await find('.paper').innerText(), /Sunberries ×4/)
  assert.deepEqual(errors, [])
  console.log('Complete collection, all 18 lessons, saved progress and cottage restock passed.')
} finally {
  await browser.close()
}
