// Shared patterns, through the real interface. Run against the Vite dev server (BASE_URL, default
// http://127.0.0.1:5173/valley/). MOBILE=1 plays with touch. SHOTS=<dir> saves a picture of each step.
//
// A save that holds a first time (seeds on the wind, in the plants) and a reaction (drifting, in the air) has
// met "wind carries light things" in two fields. The game then:
//   1. shows "Seen this before!" with both pictures side by side;
//   2. says why a wrong answer is wrong, with the pictures still there, and asks again;
//   3. on the right answer links the pattern, saves it and opens the Patterns page with both slots filled;
//   4. keeps the alpha field book to four tabs, opens Reactions with its pictures and shadows, and the
//      old tabs come back with #full.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { REACTIONS } from '../src/field/surfaces.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const saveKey = 'edumon.save.v1'
const RANDOM = 0.42

const browser = await chromium.launch()
const errors = []
try {
  const newContext = () =>
    browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    })
  const open = async (context, { fixture, hash = '' } = {}) => {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()))
    await page.addInitScript(
      ({ r, key, fixture }) => {
        Math.random = () => r
        if (fixture && !sessionStorage.getItem('patterns-fixture')) {
          localStorage.setItem(key, JSON.stringify(fixture))
          sessionStorage.setItem('patterns-fixture', 'loaded')
        }
      },
      { r: RANDOM, key: saveKey, fixture },
    )
    page.setDefaultTimeout(10000)
    await page.goto(base + hash)
    if (!fixture) await skipCreator(page)
    await page.locator('#hud .dial').waitFor()
    return page
  }
  const press = (page, loc) => (mobile ? loc.tap() : loc.click())
  const save = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
  const shot = async (page, name) =>
    shots && (await page.waitForTimeout(500), await page.screenshot({ path: `${shots}/${name}-${mobile ? 'mobile' : 'desktop'}.png` }))

  // ---- make a save: a new game, then the two things it has seen ----
  const first = await newContext()
  const seed = await open(first)
  await seed.waitForTimeout(800)
  const fresh = await save(seed)
  await first.close()
  const t = Math.floor(fresh.living.t)
  const fixture = {
    ...fresh,
    reactions: ['drift'],
    play: { ...fresh.play, firsts: { ...fresh.play.firsts, 'first-puff': t - 90 } },
    explained: [{ kin: 'pip', id: 'steam', line: 'Fire made the water so hot it turned to steam.', t: t - 10 }],
    // The card waits for the first friend (before it the valley stays quiet), so the Spriglet has joined.
    team: [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }],
    lead: 'pip',
    curiosity: { ...fresh.curiosity, emerged: { ...fresh.curiosity.emerged, pip: t - 60 } },
  }

  // ---- 1. seen this before ----
  const context = await newContext()
  let page = await open(context, { fixture })
  // First a small note at the top, which never blocks the world; tapping it opens the card.
  const peek = page.locator('.seen-peek')
  await peek.waitFor({ timeout: 40000 })
  assert.match(await peek.innerText(), /Seen this before!/)
  const box = await peek.boundingBox()
  const view = page.viewportSize()
  assert.ok(box.height < view.height * 0.12, 'the note is small: ' + box.height)
  await shot(page, 'seen-peek')
  await press(page, peek)
  const card = page.locator('.seen')
  await card.waitFor({ timeout: 5000 })
  assert.match(await card.innerText(), /Seen this before!/)
  assert.equal(await card.locator('.seen-pair figure').count(), 2, 'two sketches side by side')
  assert.equal(await card.locator('.seen-pair img').count(), 2)
  const figures = await card.locator('.seen-pair figure').allInnerTexts()
  assert.ok(figures.some((x) => /Seeds on the wind/.test(x)), 'the first sketch is there: ' + figures)
  assert.ok(figures.some((x) => /Drifting/.test(x)), 'the reaction is there: ' + figures)
  assert.match(await card.innerText(), /What is the same\?/)
  assert.equal(await card.locator('.seen-choices button').count(), 3)
  await shot(page, 'seen-before')

  // ---- 2. a wrong answer says why, keeps the pictures, and asks again ----
  const wrong = card.locator('.seen-choices button', { hasText: 'Light things have no weight at all.' })
  await press(page, wrong)
  assert.match(await card.locator('.seen-why').innerText(), /does not fit/)
  assert.doesNotMatch(await card.locator('.seen-why').innerText(), /Moving air carries light things/, 'the answer is not given away')
  assert.equal(await wrong.isDisabled(), true)
  assert.equal(await card.locator('.seen-pair img').count(), 2, 'the pictures stay')
  assert.equal((await save(page)).linked, undefined, 'nothing is linked by a wrong answer')
  await shot(page, 'seen-before-wrong')

  // ---- 3. the right answer links it and opens the Patterns page ----
  await press(page, card.locator('.seen-choices button', { hasText: 'Wind carries light things.' }))
  await page.locator('.paper.fieldbook').waitFor()
  assert.equal(await card.count(), 0, 'the card is gone')
  assert.equal(await page.locator('#fb-tab-patterns').getAttribute('aria-selected'), 'true', 'the Patterns page is open')
  // The world keeps going while the card is up, so a third field may have joined; the two that asked are there.
  assert.ok((await page.locator('#fb-pg-wind-carries .pg-slot').count()) >= 2, 'filled slots on the wind page')
  const slotText = await page.locator('#fb-pg-wind-carries .pg-slot').allInnerTexts()
  assert.ok(slotText.some((x) => /Seeds on the wind/.test(x) && /Plants/.test(x)), 'the plants slot is filled')
  assert.ok(slotText.some((x) => /Drifting/.test(x) && /Air/.test(x)), 'the air slot is filled')
  const pg = await page.locator('.fb-page').innerText()
  assert.match(pg, /Wind carries light things/)
  assert.match(pg, /Seen in 1 field\. Where else\?/, 'the other pattern met once says so')
  assert.doesNotMatch(pg, /\d+ of \d+/, 'no counters of what is left')
  assert.doesNotMatch(pg, /Empty\./, 'no empty worksheet slots')
  await shot(page, 'patterns-page')
  const saved = await save(page)
  assert.deepEqual(saved.linked, ['wind-carries'])
  const sources = saved.sightings.map((s) => s.source)
  for (const want of ['first:first-puff', 'reaction:drift', 'told:pip:steam']) assert.ok(sources.includes(want), want + ' in ' + sources)
  // What an earlier visit saved gets no place: the game cannot say where the hero was for those.
  assert.ok(saved.sightings.every((s) => typeof s.place === 'string'), 'each has a place field')
  assert.equal(saved.sightings.find((s) => s.source === 'reaction:drift').place, '', 'no made-up place for an old sighting')

  // ---- 4. the book: four tabs, Reactions opens, Sketches holds what was told ----
  const tabs = await page.locator('.fb-tabs [role="tab"]').evaluateAll((els) => els.map((e) => e.firstChild.textContent.trim()))
  assert.deepEqual(tabs, ['Sketches', 'Patterns', 'Guide', 'Reactions'])
  assert.match(await page.locator('#fb-pages').innerText(), /\d+ pages? filled/)
  await press(page, page.locator('#fb-tab-sketches'))
  const sketches = await page.locator('.fb-page').innerText()
  assert.match(sketches, /I told Spriglet:/)
  assert.match(sketches, /turned to steam/)
  assert.match(sketches, /Seeds on the wind/)
  await shot(page, 'sketches-page')
  await press(page, page.locator('#fb-tab-reactions'))
  // The alpha book holds only what was found: no wall of grey slots for what is left.
  assert.equal(await page.locator('.rx-card').count(), 1)
  assert.equal(await page.locator('.rx-card.faint').count(), 0, 'no shadows of what is not found')
  const rx = await page.locator('.rx-card:not(.faint)').innerText()
  assert.match(rx, /Drifting/)
  assert.match(rx, /Wind carries steam and mist along/)
  void REACTIONS
  await shot(page, 'reactions-page')
  await press(page, page.locator('#fb-tab-guide'))
  assert.match(await page.locator('.fb-page').innerText(), /kinds out here\./, 'the Guide collapses what is not found yet')
  assert.doesNotMatch(await page.locator('.fb-page').innerText(), /Unknown/)
  await shot(page, 'guide-page')
  await press(page, page.locator('.fieldbook [data-act="close"]'))
  // It is not asked again.
  await page.waitForTimeout(1500)
  assert.equal(await page.locator('.seen').count(), 0)

  // ---- a reload keeps it ----
  await page.reload()
  await page.locator('#hud .dial').waitFor()
  await page.waitForTimeout(1500)
  assert.equal(await page.locator('.seen').count(), 0, 'a linked pattern is not asked about again')
  assert.deepEqual((await save(page)).linked, ['wind-carries'])
  await context.close()

  // ---- #full brings the old tabs back ----
  const fullContext = await newContext()
  page = await open(fullContext, { fixture: saved, hash: '#full' })
  await page.evaluate(() => window.edumonDev?.g && 0)
  await press(page, page.locator('#hud [data-do="fieldbook"]').first())
  await page.locator('.paper.fieldbook').waitFor()
  const all = await page.locator('.fb-tabs [role="tab"]').evaluateAll((els) => els.map((e) => e.firstChild.textContent.trim()))
  for (const name of ['Sketches', 'Guide', 'Readings', 'Patterns', 'Kit', 'Map', 'Wonderings', 'Wonders', 'Companions', 'Together'])
    assert.ok(all.includes(name), `${name} is back with #full: ${all}`)
  await shot(page, 'full-book')
  await fullContext.close()

  assert.deepEqual(errors, [], 'no page errors')
  console.log(`Passed: seen this before, a wrong answer, the right answer and the Patterns page, the alpha book, Reactions, #full (${mobile ? 'mobile' : 'desktop'}).`)
} finally {
  await browser.close()
}
