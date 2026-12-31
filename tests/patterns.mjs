// Shared patterns, through the real interface. Run against the Vite dev server (BASE_URL, default
// http://127.0.0.1:5173/valley/). MOBILE=1 plays with touch. SHOTS=<dir> saves a picture of each step.
//
// A save that holds a first time (seeds on the wind, in the plants) and a reaction (drifting, in the air) has
// met "wind carries light things" in two fields. The game then:
//   1. shows "Seen this before!" with both pictures side by side;
//   2. replies to a wrong idea right under it, with the pictures still there, and leaves the other ideas open;
//   3. on the right answer links the pattern, saves it and opens the Patterns page with both slots filled;
//      Escape puts the card away for later, and nothing else opens;
//   4. lets the same question be asked and answered on the Patterns page itself, where the book opens;
//   5. keeps a kin's question in the book, leads the child back to it, and turns a wonder's postcard over;
//   6. keeps the alpha field book to four tabs, opens Reactions with its pictures and shadows, and the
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
  // The reply is to that very idea (it used to be one line for every wrong pick), and it stands right under it.
  assert.match(await card.locator('.seen-why').innerText(), /feather/i)
  assert.doesNotMatch(await card.locator('.seen-why').innerText(), /does not fit|wrong/i)
  assert.equal(await wrong.evaluate((el) => el.nextElementSibling?.classList.contains('seen-why')), true, 'the reply is under the idea')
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
  assert.match(pg, /: where else\?/, 'the other pattern met once asks for a second place')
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

  // ---- 6. the book: four tabs, Reactions opens, Sketches holds what was told ----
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

  // ---- 4. the book opens at the question, and it can be answered there ----
  const bookContext = await newContext()
  page = await open(bookContext, { fixture })
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).sightings?.length > 1, saveKey)
  // The pill that asks "Where have you seen this before?" goes straight to the two pictures.
  await page.evaluate(() => {
    const { g, render } = window.edumonDev
    g.play.firsts['first-water'] = 5
    g.valley = { day: 100, brewing: null }
    render()
  })
  const pill = page.locator('#hud [data-do="quest"]')
  await pill.filter({ hasText: 'Where have you seen this before?' }).waitFor()
  await press(page, pill)
  await page.locator('.seen').waitFor()
  await press(page, page.locator('.seen-later'))
  await page.locator('.seen').waitFor({ state: 'detached' })
  // The kin's own question waits behind a card the child has opened, and does not take it away.
  await page.evaluate(() => window.edumonDev.wondering('tree-height', { companion: window.edumonDev.g.lead }))
  const wonders = page.locator('.ask')
  await wonders.waitFor()
  await press(page, pill)
  await page.locator('.seen').waitFor()
  await page.waitForTimeout(1500)
  assert.equal(await page.locator('.seen').count(), 1, 'the card stays until the child has done with it')
  assert.equal(await wonders.isVisible(), false, 'one question at a time')
  // However long they look at the card, the question behind it has its whole time afterwards.
  await page.evaluate(() => {
    const now = performance.now.bind(performance)
    performance.now = () => now() + 61000
  })
  await page.waitForTimeout(300)
  await page.keyboard.press('Escape')
  await page.locator('.seen').waitFor({ state: 'detached' })
  await wonders.waitFor()
  await press(page, page.locator('.ask-later'))
  await wonders.waitFor({ state: 'detached' })
  // From the keyboard: Tab stays on the card, and Escape puts it away like "Later" and goes back to the pill.
  await pill.focus()
  await page.keyboard.press('Enter')
  await page.locator('.seen').waitFor()
  const stops = []
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab')
    stops.push(await page.evaluate(() => (document.activeElement.closest('.seen') ? document.activeElement.textContent : 'off the card')))
  }
  assert.equal(new Set(stops).size, 4, 'three ideas and Later, and round again: ' + stops)
  assert.equal(stops[4], stops[0])
  await page.keyboard.press('Shift+Tab')
  assert.equal(await page.evaluate(() => document.activeElement.className), 'seen-later')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.seen').count(), 0, 'Escape puts the card away')
  assert.equal(await page.locator('#overlay').isHidden(), true, 'and opens nothing')
  assert.equal(await page.evaluate(() => document.activeElement.matches('#hud .goal')), true, 'the keyboard is back on the pill')
  await page.keyboard.press('Escape')
  await page.locator('#overlay .paper').waitFor()
  await page.keyboard.press('Escape')
  await press(page, page.locator('#hud .book-link'))
  const ready = page.locator('#fb-pg-wind-carries')
  await ready.waitFor()
  assert.equal(await page.locator('#fb-tab-patterns').getAttribute('aria-selected'), 'true', 'the book opens at what can be answered')
  assert.equal(await page.locator('.fb-page .fb-card').first().getAttribute('id'), 'fb-pg-wind-carries', 'and it comes first')
  assert.equal(await ready.locator('.pg-slot').count(), 2, 'the two pictures the question is about')
  assert.doesNotMatch(await ready.locator('.pg-slots').innerText(), /Wind carries/, 'the pictures do not give the answer away')
  const idea = ready.locator('button', { hasText: 'Light things have no weight at all.' })
  await press(page, idea)
  await ready.locator('.fb-hint').waitFor()
  assert.equal(await idea.isDisabled(), true)
  assert.match(await ready.locator('.fb-hint').innerText(), /feather/i)
  assert.equal((await save(page)).linked, undefined)
  await shot(page, 'page-wrong')
  await press(page, ready.locator('button', { hasText: 'Wind carries light things.' }))
  await page.locator('#fb-pg-wind-carries.found').waitFor()
  assert.deepEqual((await save(page)).linked, ['wind-carries'])
  await shot(page, 'page-right')
  await press(page, page.locator('.fieldbook [data-act="close"]'))

  // ---- 5. a kin's question stays in the valley, then in the book, and leads back to the thing ----
  const daisy = await page.evaluate(() => {
    // The nearest flower to where the child stands, by its id in the world.
    const g = window.edumonDev.g
    window.edumonDev.wondering('flower-look', { companion: 'pip', specimen: 'valley:flower:32' })
    return g.curiosity.asked['flower-look'].at
  })
  const ask = page.locator('.ask')
  await ask.waitFor()
  assert.match(await ask.innerText(), /Spriglet wonders/)
  // (The book just put away may still be fading, as a picture that nothing can touch.)
  assert.equal(await page.locator('#overlay .paper').count(), 0, 'no panel: the world goes on')
  assert.equal(await page.locator('#overlay').isHidden(), true)
  // It grows in: measure it once it is all there.
  await ask.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished)))
  for (const b of await ask.locator('button').all()) assert.ok((await b.boundingBox()).height >= 43.5, 'big enough to tap')
  const bubble = await ask.boundingBox()
  assert.ok(bubble.x >= 0 && bubble.x + bubble.width <= view.width && bubble.y >= 0, 'all of it is on the screen')
  await shot(page, 'ask')
  await press(page, ask.locator('.ask-later'))
  await ask.waitFor({ state: 'detached' })
  await press(page, page.locator('#hud .book-link'))
  await press(page, page.locator('#fb-tab-sketches'))
  const kept = page.locator('#fb-ask-flower-look')
  await kept.waitFor()
  assert.match(await kept.innerText(), /Spriglet wondered/)
  await shot(page, 'wondered')
  await press(page, kept.locator('.sk-go'))
  await page.locator('.paper.lens').waitFor({ timeout: 90000 })
  assert.ok(daisy, 'the thing it asked about is remembered')
  assert.match(await page.locator('.lens .lens-asked').first().innerText(), /could answer it/)
  await page.keyboard.press('Escape')
  await page.locator('.paper.lens').waitFor({ state: 'detached' })

  // A wonder's postcard asks on its front and tells on its back.
  await page.evaluate(() => ((window.edumonDev.g.curiosity.wonders.rainbow = [100]), window.edumonDev.persist()))
  await press(page, page.locator('#hud .book-link'))
  await press(page, page.locator('#fb-tab-sketches'))
  const postcard = page.locator('#fb-postcard-rainbow')
  assert.match(await postcard.innerText(), /Where was the Sun/)
  assert.doesNotMatch(await postcard.innerText(), /See it again/i)
  await press(page, postcard.locator('.sk-turn'))
  await postcard.locator('.sk-reverse:not([hidden])').waitFor()
  assert.match(await postcard.innerText(), /See it again/i)
  await shot(page, 'postcard-back')
  await bookContext.close()

  // ---- seeds blown and seeds caught are one thing seen twice: the page is named after the first picture on it ----
  const seedContext = await newContext()
  const firsts = { 'first-puff': t - 90, 'first-catch': t - 80 }
  page = await open(seedContext, { fixture: { ...fixture, reactions: [], play: { ...fixture.play, firsts } } })
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).sightings?.length > 1, saveKey)
  await press(page, page.locator('#hud .book-link'))
  await press(page, page.locator('#fb-tab-patterns'))
  const seeds = page.locator('#fb-pg-wind-carries')
  assert.equal(await seeds.locator('h2').innerText(), 'Seeds on the wind: where else?')
  assert.equal(await seeds.locator('.pg-slot').count(), 2)
  await shot(page, 'where-else')
  await seedContext.close()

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
  console.log(`Passed: seen this before, a wrong answer, the right answer and the Patterns page, the question answered in the book, a kin's question kept, a postcard turned, the alpha book, Reactions, #full (${mobile ? 'mobile' : 'desktop'}).`)
} finally {
  await browser.close()
}
