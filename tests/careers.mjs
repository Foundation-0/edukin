// Run against Vite or set BASE_URL to a preview. MOBILE=1 uses touch.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const browser = await chromium.launch()
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:5173/')
const skills = new URL(base)
skills.hash = 'skills'
const saveKey = 'edumon.save.v1'
const errors = []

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
  const { page, saved, click, see, slider } = await play()
  const fresh = await saved()
  await see('Explorer Lv. 1')
  await click('Grower, locked')
  await click('Next · Study with Spriglet')
  await page.getByRole('dialog', { name: 'Leaf Kitchen' }).waitFor()
  await click(/Check for sugar/)
  await see('The sunny plant makes more sugar.')
  await click('On my sunny windowsill')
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
  await page.reload()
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
  await see('Team healed! Berries and orbs refilled.')
  await page.reload()
  await click('Bag')
  await see('Sunberries ×4')
  assert.deepEqual((await saved()).contracts, ['grower'])
  await page.close()
  console.log('Passed fresh Spriglet, notebook, bean beds, Grower and cottage rest.')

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
      clue: 'Close the switch to complete the lamp circuit.',
      reading: '5 × 3 = 15 drops',
      solve: async ({ click, slider }) => {
        await slider('Scoops', 5)
        await slider('Turns', 3)
        await click('Close switch')
      },
      effect: async ({ click, press, button, see }) => {
        await click('Open valley map')
        await press(button('Walk to Cindrift').first())
        await see('Wild Cindrift appeared!', 20000)
        await click(/^Twin Leaves.*Blocks 10$/)
        await see('Big hit · 11 damage')
        await click(/^Twin Leaves.*Blocks 10$/)
        await see('Took 1 damage.')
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
        await click('Bag')
        await see('At 50% HP or less, a new species is sure to join you.')
      },
    },
  ]

  for (const trial of cases) {
    const previous = trial.contracts ?? []
    const player = await play({
      ...fresh,
      team: [companion('pip', 5, trial.id === 'mill' ? 2 : 1), ...trial.team],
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
    await page.reload()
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
