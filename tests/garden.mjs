// Run offline against the portable build, or set BASE_URL. MOBILE=1 uses touch.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { battleOn, winBattle } from './lib/battle.mjs'
import { skipCreator } from './lib/creator.mjs'

// The old systems this suite plays (fieldwork, careers, the garden) are hidden in the alpha: #full brings them back.
const game = (process.env.BASE_URL || pathToFileURL(resolve('dist/Edumon.html')).href).split('#')[0] + '#full'
const saveKey = 'edumon.save.v1'
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }

const browser = await chromium.launch()
const errors = []
try {
  async function openGame(fixture) {
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
    page.on('pageerror', (error) => errors.push(error.message))
    page.setDefaultTimeout(6000)
    if (game.startsWith('file:')) await page.context().setOffline(true)
    if (fixture) {
      await page.addInitScript(
        ({ key, fixture }) => {
          if (sessionStorage.getItem('garden-fixture')) return
          localStorage.setItem(key, JSON.stringify(fixture))
          sessionStorage.setItem('garden-fixture', 'loaded')
        },
        { key: saveKey, fixture },
      )
    }
    await page.goto(game)
    await skipCreator(page)

    const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
    const press = (control) => (mobile ? control.tap() : control.click())
    const click = (name) => press(button(name))
    const see = (value) => page.getByText(value).first().waitFor()
    const parent = (id) => page.locator(`button[data-parent="${id}"]`)
    const choice = (index) => page.locator(`button[data-hatch="${index}"]`)
    const save = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
    async function garden() {
      await click('Journal')
      await click(/^Breeding Garden/)
      await parent('pip').waitFor()
    }
    async function pair(first, second) {
      await press(parent(first))
      await press(parent(second))
    }
    async function fits() {
      const widths = await page.evaluate(() => {
        const dialog = document.querySelector('[role="dialog"] .panel-body')
        return [document.documentElement, dialog]
          .filter(Boolean)
          .map((element) => element.scrollWidth - element.clientWidth)
      })
      assert.ok(widths.every((extra) => extra <= 1), 'Garden must fit horizontally')
    }

    return { page, button, press, click, see, parent, choice, save, garden, pair, fits }
  }


  // New games begin with no companion, so these flows start from a save as it was before the Curious Valley:
  // Spriglet on the team. Loading such a save is itself a supported path (tests/living.mjs and tests/curiosity.mjs
  // load one with no curiosity data at all).
  async function legacySave() {
    const page = await browser.newPage({ viewport })
    if (game.startsWith('file:')) await page.context().setOffline(true)
    await page.goto(game)
    await skipCreator(page)
    await page.locator('#hud').waitFor()
    const fresh = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
    await page.close()
    // The same save after one session on this build: curiosity data exists and the spring swallows card has been
    // seen (so it cannot open over a walk), and Spriglet is the only emerged companion.
    fresh.curiosity = { ...fresh.curiosity, emerged: { pip: 0 }, wonders: { swallows: [fresh.living.t] } }
    delete fresh.findKit
    // A dry afternoon (day 196, 14:00, seed 7): Cindrift hides from rain, and a new game's weather seed is random,
    // so without this the walk to Cindrift fails whenever the dice bring rain.
    fresh.living.t = 283080
    fresh.living.seed = 7
    fresh.team = [{ id: 'pip', level: 5, mastery: 0, hp: 33, xp: 0, battles: 0 }]
    fresh.lead = 'pip'
    return fresh
  }
  const fresh = await openGame(await legacySave())
  assert.deepEqual((await fresh.save()).team.map(({ id, mastery }) => [id, mastery]), [['pip', 0]])
  await fresh.garden()
  await fresh.press(fresh.parent('pip'))
  await fresh.click('The leaf in the sunshine')
  await fresh.see('Sun Sip learned!')
  await fresh.click('Continue')
  await fresh.parent('pip').waitFor()
  const studied = await fresh.save()
  assert.equal(studied.team[0].mastery, 1)
  assert.deepEqual(studied.garden, [])
  await fresh.page.context().close()

  // Build the rest of the team from legitimate companion and mastery values.
  const levels = { ember: 5, dew: 4, volt: 6, stone: 6, luna: 8 }
  const team = [
    ...studied.team,
    ...Object.entries(levels).map(([id, level]) => ({
      id,
      level,
      mastery: 1,
      hp: 18 + level * 3,
      xp: 6,
      battles: 0,
    })),
  ]
  const trained = await openGame({ ...studied, team })
  if (mobile) await trained.garden()
  else {
    await trained.button('Journal').waitFor()
    await trained.page.keyboard.press('g')
    await trained.parent('pip').waitFor()
  }
  for (const width of [320, 390]) {
    await trained.page.setViewportSize({ width, height: 844 })
    await trained.fits()
  }
  await trained.page.setViewportSize(viewport)

  const recipes = [
    ['sunpetal', 'Sunflare', 'pip', 'ember', 2],
    ['bloom', 'Dewbud', 'pip', 'dew', 1],
    ['lava', 'Magmite', 'ember', 'stone', 0],
    ['pulse', 'Tickwing', 'volt', 'luna', 2],
    ['grove', 'Caldera', 'bloom', 'lava', 1],
  ]
  const hatched = []
  for (const [id, name, first, second, answer] of recipes) {
    await trained.pair(first, second)
    await trained.choice(answer).waitFor()
    await trained.fits()
    if (id === 'sunpetal') {
      await trained.press(trained.choice(0))
      await trained.see(/What do leaves get from sunlight/)
      assert.deepEqual((await trained.save()).garden, [])
    }
    await trained.press(trained.choice(answer))
    await trained.see(new RegExp(name + ' hatched'))
    hatched.push(id)
    const afterHatch = await trained.save()
    assert.deepEqual(afterHatch.garden, hatched)
    assert.deepEqual(afterHatch.team, team)
    await trained.click('Back to garden')
    await trained.parent(id).waitFor()
  }

  await trained.page.reload()
  await trained.garden()
  assert.deepEqual((await trained.save()).garden, hatched)
  for (const id of hatched) await trained.parent(id).waitFor()
  // Reversing the order of a completed pair should open its review.
  await trained.pair('ember', 'pip')
  await trained.see(/Sunlight brings both light and warmth/)
  assert.equal(await trained.page.locator('button[data-hatch]').count(), 0)
  assert.deepEqual((await trained.save()).garden, hatched)
  await trained.click('Back to garden')
  await trained.click('Close')

  await trained.click('Open valley map')
  await trained.press(trained.button(/^Walk to Cindrift/).first())
  await battleOn(trained.page, 22000, { wild: 'ember' })
  // The garden's hatchlings add power to the first move (5 hatched, Spriglet at level 5): checked on the move data,
  // since the battle screen is being redesigned. The fight is then played through the shared helper.
  const first = await trained.page.evaluate(async () => {
    const game = await import('/src/game.ts')
    const d = window.edumonDev
    return game.baseMoves(d.g.team[0], d.g.battle, d.g)[0].hint
  })
  assert.equal(first, 'Garden +5', 'the garden adds +5 to the first move')
  await winBattle(trained.page)
  assert.equal(await trained.page.evaluate(() => window.edumonDev.g.battle), null, 'the fight is won')
  assert.deepEqual(errors, [])
  console.log('Passed: Garden study, all five hatchlings, retry, reload, review and battle bonus.')
} finally {
  await browser.close()
}
