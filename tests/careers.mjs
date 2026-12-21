// Run against Vite or set BASE_URL to a preview. MOBILE=1 uses touch.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { winBattle } from './lib/battle.mjs'
import { skipCreator } from './lib/creator.mjs'
import { reloadFull } from './lib/full.mjs'

const browser = await chromium.launch()
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
// The skill tree and careers are hidden in the alpha: #full brings them back.
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:5173/valley/')
base.hash = 'full'
const skills = new URL(base)
skills.hash = 'skills&full'
const saveKey = 'edumon.save.v1'
const errors = []
const WONDERS = ['rainbow', 'river-mist', 'dew-webs', 'hoar-frost', 'meteor-shower', 'moon-halo', 'fairy-ring', 'frogspawn', 'dawn-chorus', 'glow-worms', 'swallows', 'bluebells', 'mayfly-swarm']

// Careers, skills and contracts are things an old save keeps, so every case here starts from one: Spriglet on
// the team, no curiosity data, a Curious Valley game that is loaded as an old save. A new game starts with no
// companion and is covered by journey.mjs and the unit tests. The save is made once in the dev build
// (window.edumonDev) and then planted before each page loads. Wonders are marked seen so no card interrupts
// a walk, and the clock is a dry afternoon so Cindrift, which hides from rain, is out.
async function makeOldSave() {
  const page = await browser.newPage({ viewport })
  try {
    await page.goto(base.href)
    await skipCreator(page)
    await page.waitForFunction(() => window.edumonDev)
    await page.evaluate(() => {
      const { g, persist } = window.edumonDev
      delete g.curiosity
      delete g.findKit
      g.team = [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }]
      g.lead = 'pip'
      persist()
    })
    await reloadFull(page) // loading restores curiosity with the team emerged
    await page.waitForFunction(() => window.edumonDev)
    await page.evaluate((wonders) => {
      const { g, persist } = window.edumonDev
      for (const id of wonders) g.curiosity.wonders[id] = [0]
      g.living.t = 283080
      g.living.seed = 7 // the dry week of seed 7
      persist()
    }, WONDERS)
    return await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
  } finally {
    await page.close()
  }
}

async function play(seed) {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
  page.setDefaultTimeout(6500)
  page.on('pageerror', (error) => errors.push(error.message))
  const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
  const press = (control) => (mobile ? control.tap() : control.click())
  const click = (name) => press(button(name))
  const see = (text, timeout = 6500) => page.getByText(text).first().waitFor({ timeout })
  async function slider(name, value) {
    const range = page.getByRole('slider', { name, exact: true })
    const { min, max } = await range.evaluate((el) => ({ min: Number(el.min), max: Number(el.max) }))
    if (mobile) {
      const { width, height } = await range.boundingBox()
      const fraction = (value - min) / (max - min)
      await range.tap({ position: { x: 8 + (width - 16) * fraction, y: height / 2 } })
    } else {
      await range.press('Home')
      for (let position = min; position < value; position++) await range.press('ArrowRight')
    }
    assert.equal(await range.inputValue(), String(value))
  }
  if (seed) {
    await page.addInitScript(
      ({ key, game }) => {
        if (!sessionStorage.getItem(key)) {
          localStorage.setItem(key, JSON.stringify(game))
          sessionStorage.setItem(key, 'seeded')
        }
      },
      {
        key: saveKey,
        game: seed,
      },
    )
  }
  await page.goto(skills.href)
  await skipCreator(page)
  await page.getByRole('dialog', { name: 'Skill tree' }).waitFor()
  assert.equal(new URL(page.url()).hash, '', 'The skill tree deep link is consumed after opening')
  return { page, saved, click, press, button, see, slider }
}

const companion = (id, level, mastery) => ({ id, level, mastery, xp: 0, hp: 18 + level * 3, battles: 0 })

try {
  const fresh = await makeOldSave()
  assert.equal(fresh.curiosity.emerged.pip, 0, 'an old save counts its team as emerged')
  const { page, saved, click, see, slider } = await play(fresh)
  await see('Explorer Lv. 1')
  await click('Grower, locked')
  await click('Next · Study with Spriglet')
  await page.getByRole('dialog', { name: 'Leaf Kitchen' }).waitFor()
  await click(/Check for sugar/)
  await see('The sunny plant makes more sugar.')
  await click('The leaf in the sunshine')
  await see('Sun Sip learned!')
  await click('Continue')
  await click('Leaf Kitchen, earned')
  await see('Career to explore · Botanist')
  await click('Open field notebook')
  const plan = 'Compare two leaves with different amounts of light.'
  const finding = 'The leaf in brighter light made more sugar.'
  await page.getByLabel('What will you try?').fill(plan)
  await page.getByLabel('What happened?').fill(finding)
  await click('All notes')
  await see(finding)
  await reloadFull(page)
  await click('Journal')
  await click('Field notebook · 1 saved')
  await click(/Biology.*leaf in brighter light/i)
  assert.equal(await page.getByLabel('What will you try?').inputValue(), plan)
  assert.equal(await page.getByLabel('What happened?').inputValue(), finding)
  await click('All notes')
  await click('Explore skills')
  await see('Explorer Lv. 2')
  await click('Twin bean beds, ready')
  await click('Visit bean beds')
  await page.getByRole('dialog', { name: 'Twin bean beds' }).waitFor({ timeout: 20000 })
  await slider('left light', 1)
  await click('Grow for 7 days')
  await see('Both plants had the same air and water.')
  await click('View skills')
  await click('Grower, earned')
  await see('Job unlocked')
  await click('Start contract')
  await click('Deliver order')
  await see('Normal air limits a plant to two.')
  await slider('Light', 3)
  await click('Right CO₂')
  await see('New leaves · Left 4 · Right 7')
  await click('Deliver order')
  await see('Grower · Complete')
  await click('Explorer Lv. 4 · Skill tree')
  await see('Contract complete')
  await see('Career to explore · Greenhouse technician')
  await click('Close')
  await click('Bag')
  await click('Visit cottage to restock')
  await see('3 / 4 berries', 20000)
  await click('Rest and restock')
  await see('Team healed! Berries refilled.')
  await reloadFull(page)
  await click('Bag')
  await see('Sunberries ×4')
  assert.deepEqual((await saved()).contracts, ['grower'])
  await page.close()
  console.log('Passed old-save Spriglet, notebook, bean beds, Grower and cottage rest.')

  // Each seeded save has only the prerequisites needed to reach its own contract.
  const cases = [
    {
      id: 'water',
      title: 'Water keeper',
      sky: { solved: [1] },
      team: [companion('dew', 4, 1)],
      clue: 'Start with the left pool.',
      reading: '5 + 3 + 2 = 10 drops',
      solve: async ({ click }) => {
        for (let moves = 0; moves < 3; moves++) await click('2 → 1')
      },
      effect: async ({ click, see }) => {
        await click('Bag')
        await see('Give a berry to restore up to 24 HP.')
      },
    },
    {
      id: 'mill',
      title: 'Millwright',
      sky: { solved: [0] },
      team: [companion('volt', 6, 1)],
      emerged: ['ember'], // the effect below meets a wild Cindrift
      clue: 'Close the switch to complete the lamp circuit.',
      reading: '5 × 3 = 15 drops',
      solve: async ({ click, slider }) => {
        await slider('Scoops', 5)
        await slider('Turns', 3)
        await click('Close switch')
      },
      effect: async ({ click, press, button, see, page }) => {
        await click('Open valley map')
        await press(button('Walk to Cindrift').first())
        // The Wind brace block itself is checked in tests/clash.test.ts; here the Millwright's reward is that the
        // wild one can be met and calmed with the Millwright's companion. The kin moment goes through the shared helper.
        await winBattle(page)
        assert.equal(await page.evaluate(() => window.edumonDev.g.battle), null, 'the battle is over')
      },
    },
    {
      id: 'beacon',
      title: 'Beacon keeper',
      sky: { solved: [0, 1, 2, 3], crew: [0, 1, 2] },
      team: [companion('dew', 4, 1), companion('volt', 6, 1)],
      contracts: ['grower', 'water', 'mill'],
      clue: 'An odd mirror pattern needs a light in the middle.',
      reading: 'Mirror signal · 9 of 9 drops needed',
      solve: async ({ click }) => {
        for (const lamp of [1, 2, 3, 4, 5]) await click('Lamp ' + lamp)
      },
      effect: async ({ click, see }) => {
        // The Beacon keeper job lets the child spot a tell two more tiles away (6 tiles base, +1 per Observation rank).
        await click('Journal')
        await click(/^Fieldwork/)
        await see('You spot tells 8 tiles away')
      },
    },
  ]

  for (const trial of cases) {
    const previous = trial.contracts ?? []
    const player = await play({
      ...fresh,
      team: [companion('pip', 5, trial.id === 'mill' ? 2 : 1), ...trial.team],
      curiosity: {
        ...fresh.curiosity,
        emerged: { ...fresh.curiosity.emerged, ...Object.fromEntries((trial.emerged ?? []).map((id) => [id, 0])) },
      },
      sky: trial.sky,
      ...(trial.id === 'beacon'
        ? {
            contracts: previous,
            beds: {
              left: { light: 1, extraCO2: false },
              right: { light: 2, extraCO2: false },
              grown: true,
              fairTest: true,
            },
          }
        : {}),
    })
    const { page, click, see, saved } = player
    const ribbon = trial.title + ' · Complete'
    await click(trial.title + ', earned')
    await see('Job unlocked')
    await click('Start contract')
    await click('Deliver order')
    await see(trial.clue)
    assert.deepEqual((await saved()).contracts ?? [], previous)
    await trial.solve(player)
    await see(trial.reading)
    await click('Deliver order')
    await see(ribbon)
    await reloadFull(page)
    await click('Skill tree')
    await click(trial.title + ', earned')
    await see('Contract complete')
    await click('View contract')
    await see(ribbon)
    assert.deepEqual((await saved()).contracts, [...previous, trial.id])
    await click('View job board')
    await click(new RegExp('^' + trial.title + '.*Complete'))
    await see(ribbon)
    await click('Close')
    await trial.effect(player)
    await page.close()
    console.log('Passed ' + trial.title + ' contract, reload and reward.')
  }
  assert.deepEqual(errors, [])
  console.log('Careers playtest passed on ' + (mobile ? 'mobile' : 'desktop') + '.')
} finally {
  await browser.close()
}
