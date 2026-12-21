// Run offline against the portable build, or set BASE_URL. MOBILE=1 uses touch throughout.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

// The old systems this suite plays (fieldwork, careers, the garden) are hidden in the alpha: #full brings them back.
const game = (process.env.BASE_URL || pathToFileURL(resolve('dist/Edumon.html')).href).split('#')[0] + '#full'
const saveKey = 'edumon.save.v1'
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
const projects = [
  ['mist', 'Mist Catcher', [2, 1], /24 HP/],
  ['lift', 'Harvest Lift', [0, 2], /9 damage/],
  ['ridge', 'Lost Labels', [1, 2], /spot tells 8 tiles away/],
  ['rain', 'Fossil Trail', [2, 0], /28 HP/],
  ['beacon', 'Summit Signals', [0, 1], /10 damage/],
]

const browser = await chromium.launch()
const errors = []
try {
  async function openGame(fixture) {
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile })
    page.on('pageerror', (error) => errors.push(error.message))
    if (game.startsWith('file:')) await page.context().setOffline(true)
    if (fixture) {
      await page.addInitScript(
        ({ key, fixture }) => {
          if (sessionStorage.getItem('fieldwork-fixture')) return
          localStorage.setItem(key, JSON.stringify(fixture))
          sessionStorage.setItem('fieldwork-fixture', 'loaded')
        },
        { key: saveKey, fixture },
      )
    }
    page.setDefaultTimeout(6000)
    await page.goto(game)
    await skipCreator(page)
    const find = (selector) => page.locator(selector).first()
    const press = (control) => (mobile ? control.tap() : control.click())
    const menu = (name) => press(find(`[data-do="${name}"]`))
    const command = (name) => press(find(`[data-command="${name}"]`))
    const choose = (index) => find(`.task-choices [data-choice="${index}"]`)
    const book = async () => {
      await press(page.locator('#hud [data-do="guide"]'))
      await menu('fieldwork')
    }
    const project = async (id) => {
      await book()
      await menu(`project:${id}`)
    }
    const save = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
    async function arrive(id, title, allowNearby = false) {
      const nearby = find(`[data-do="begin:${id}"]`)
      if (allowNearby && (await nearby.isVisible())) await press(nearby)
      else await menu(`visit:${id}`)
      await find('.task-question').waitFor({ timeout: 22000 })
      assert.match(await find('.panel-title').innerText(), new RegExp(title))
      assert.match(await find('.project-meta').innerText(), /Step 1 of 2/)
    }
    async function solve(answers, benefit) {
      await press(choose(answers[0]))
      await page.getByText('Step 2 of 2', { exact: true }).waitFor()
      await press(choose(answers[1]))
      const reward = find('.earned-perk')
      assert.match(await reward.innerText(), /rank [12]!.*\+3 XP each/i)
      assert.match(await reward.innerText(), benefit)
    }
    return { page, find, press, menu, command, choose, book, project, save, arrive, solve }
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
    fresh.team = [{ id: 'pip', level: 5, mastery: 0, hp: 33, xp: 0, battles: 0 }]
    fresh.lead = 'pip'
    return fresh
  }
  let fresh = await openGame(await legacySave())
  const startingSave = await fresh.save()
  assert.deepEqual(
    startingSave.team.map(({ id, mastery }) => [id, mastery]),
    [['pip', 0]],
  )
  assert.deepEqual(startingSave.completedProjects, [])
  await fresh.project('nursery')
  await fresh.menu('prepare:pip:nursery')
  await fresh.press(fresh.page.getByRole('button', { name: 'The leaf in the sunshine' }))
  await fresh.press(fresh.find('.study-done'))
  assert.equal(await fresh.page.locator('.requirement.met').count(), 1)
  // The mist project needs Cindrift, who is no longer caught: a companion shows itself once its part of the
  // valley is understood. Until then the requirement says so and points at the field book's Companions page.
  await fresh.menu('fieldwork')
  await fresh.menu('project:mist')
  const wanted = fresh.find('.requirement[data-do="fieldbook:companions"]')
  assert.match(await wanted.innerText(), /Cindrift shows itself once you learn about its part of the valley/)
  assert.equal(await fresh.page.locator('[data-do^="find:"]').count(), 0, 'there is no catch route')
  await fresh.press(wanted)
  await fresh.page.locator('.paper.fieldbook').waitFor()
  assert.ok(await fresh.page.locator('#fb-tab-companions').isVisible(), 'the Companions page of the field book opens')
  // Cindrift then emerges (that path is covered by tests/curiosity.mjs and the emergence unit tests). Here it
  // simply joins the saved team, as it would on emerging, and the same project carries on from there.
  const afterPip = await fresh.save()
  await fresh.page.context().close()
  const joined = { id: 'ember', level: 5, mastery: 0, hp: 33, xp: 0, battles: 0 }
  fresh = await openGame({ ...afterPip, team: [...afterPip.team, joined] })
  await fresh.project('mist')
  assert.match(await fresh.find('.requirement:has-text("Cindrift")').innerText(), /Review|Learn/)
  await fresh.press(fresh.page.getByRole('button', { name: 'Close', exact: true }))

  await fresh.project('nursery')
  await fresh.menu('prepare:ember:nursery')
  await fresh.press(fresh.page.getByRole('button', { name: 'The metal handle' }))
  await fresh.page.getByText('Fieldwork ready · Sunbeam Nursery').waitFor()
  await fresh.press(fresh.find('.study-done'))
  assert.equal(await fresh.page.locator('.requirement.met').count(), 2)
  const prepared = await fresh.save()
  await fresh.menu('prepare:ember:nursery')
  await fresh.press(fresh.page.getByRole('button', { name: 'The metal handle' }))
  await fresh.page.getByText('Review complete').waitFor()
  await fresh.press(fresh.find('.study-done'))
  assert.deepEqual((await fresh.save()).team, prepared.team)
  await fresh.arrive('nursery', 'Sunbeam Nursery', true)
  await fresh.press(fresh.choose(0))
  assert.ok(await fresh.choose(0).isDisabled())
  assert.match(await fresh.find('.task-hint').innerText(), /light reaches the leaves/)
  await fresh.solve([1, 0], /spot tells 7 tiles away/)
  const completed = await fresh.save()
  assert.deepEqual(completed.completedProjects, ['nursery'])
  for (const partner of prepared.team) {
    const after = completed.team.find(({ id }) => id === partner.id)
    assert.equal(after.xp, partner.xp + 3)
  }

  await fresh.page.reload()
  await fresh.book()
  assert.match(await fresh.find('.skill-observation').innerText(), /You spot tells 7 tiles away/)
  assert.equal(await fresh.find('.skill-observation .diamonds').getAttribute('aria-label'), 'Rank 1 of 2')
  await fresh.menu('project:nursery')
  assert.match(await fresh.find('.project-meta').innerText(), /Completed/)
  assert.match(await fresh.find('.earned-perk').innerText(), /Observation · Rank 1/)
  assert.doesNotMatch(await fresh.find('.earned-perk').innerText(), /\+3 XP/)
  assert.equal(await fresh.page.locator('.task-choices').count(), 0)
  assert.deepEqual((await fresh.save()).team, completed.team)
  assert.deepEqual((await fresh.save()).completedProjects, ['nursery'])
  await fresh.press(fresh.page.getByRole('button', { name: 'Close', exact: true }))
  await fresh.menu('map')
  await fresh.menu('site-map')
  const flags = fresh.page.locator('.map-area button')
  assert.equal(await flags.count(), 6)
  assert.equal(
    await fresh.page.getByRole('button', { name: /Walk to Sunbeam Nursery · Complete/ }).count(),
    1,
  )
  for (const width of [320, 390]) {
    await fresh.page.setViewportSize({ width, height: 844 })
    const missed = await flags.evaluateAll((items) =>
      items
        .filter((el) => {
          const box = el.getBoundingClientRect()
          return !el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
        })
        .map((el) => el.title),
    )
    assert.deepEqual(missed, [])
  }
  await fresh.page.context().close()
  console.log('Passed: nursery preparation, no catch route, a joined companion, travel, retry, reward, reload and review.')

  // Start a separate context with the other prerequisites learned so each route can be played.
  const levels = { pip: 5, ember: 5, dew: 4, volt: 6, stone: 6, luna: 8 }
  const team = Object.entries(levels).map(([id, level]) => ({
    id,
    level,
    mastery: 3,
    hp: 18 + level * 3,
    xp: 0,
    battles: 0,
  }))
  const trained = await openGame({ ...completed, team })
  await trained.book()
  for (const [id, title, answers, benefit] of projects) {
    await trained.menu(`project:${id}`)
    await trained.arrive(id, title)
    await trained.solve(answers, benefit)
    await trained.press(trained.page.getByRole('button', { name: 'View team skills' }))
    console.log('Completed:', title)
  }
  const finalSave = await trained.save()
  assert.deepEqual(finalSave.completedProjects, ['nursery', ...projects.map(([id]) => id)])
  assert.deepEqual(
    finalSave.team.map(({ xp }) => xp),
    [3, 3, 6, 6, 6, 6],
  )
  await trained.page.getByText(/All six projects complete!/).waitFor()
  assert.equal(await trained.page.locator('.skills [aria-label="Rank 2 of 2"]').count(), 3)
  assert.deepEqual(errors, [])
  console.log('Passed: all six fieldwork sites and maximum team-skill ranks.')
} finally {
  await browser.close()
}
