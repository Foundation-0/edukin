// The Curious Valley, from a new game, through the real interface. Needs the Vite dev server (npm run dev), since
// it uses the dev-only clock pins in the page address (#t=<minute>&seed=<n>) and the dev hook `window.edumonDev`.
// BASE_URL defaults to http://127.0.0.1:5173/valley/. MOBILE=1 uses touch for taps; keys are used only to walk.
// Needs tsx (`npm run curiosity` passes it) so expected answers come from the game's own rule modules.
//
// Where it uses dev help to skip long waits (and nowhere else):
//   - Clock pins in the address for the rainbow card, the dry-week and wet-day stepping stones. A pinned page
//     holds the clock still and never writes the pinned time into the save.
//   - A saved position, to stand a child beside the tree or place they would otherwise walk to for minutes.
//     The save is the real one; only the position differs.
//   - `window.edumonDev` is only checked to exist (proof this is a dev build); nothing is called on it.
// Everything else (picking up the counter, the calibration question, naming plants, the reveal, the cards, the
// field book, the sky view, the old save) is played through the page.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { plan } from '../src/living/investigations.ts'
import { specimen, specimensOf } from '../src/living/specimens.ts'
import { instruments, INSTRUMENT_SPOTS, replyTo } from '../src/living/kit.ts'
import { taxon as taxonOf } from '../src/living/taxa.ts'
import { RULES } from '../src/curiosity/emergence.ts'
import { PLACES } from '../src/curiosity/geography.ts'
import { steppingStones } from '../src/land.ts'
import { halfW, halfH } from '../src/land.ts'
import { skipCreator } from './lib/creator.mjs'
import { skyAt } from '../src/living/almanac.ts'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/\/+$/, '')
const saveKey = 'edumon.save.v1'
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
// Pinning Math.random pins the new game's weather seed.
const RANDOM = 0.42
// The three flowers a child names first: the nearest of each kind to where a new game starts (the numbered ids move
// whenever the valley's plants are laid out again, so they are looked up, not written down).
const nearestOf = (taxon) =>
  specimensOf('valley')
    .filter((s) => s.taxon === taxon)
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0].id
const DAISY = nearestOf('daisy')
// The first plant is the flower nearest the start of all, one a tap reaches on screen (phones see only a small window).
const DANDELION = nearestOf('dandelion')
const CLOVER = nearestOf('clover')
const FIRST = [DANDELION, CLOVER].sort((a, b) => Math.hypot(specimen(a).x, specimen(a).y) - Math.hypot(specimen(b).x, specimen(b).y))[0]
const LATER = [DAISY, DANDELION, CLOVER].filter((id) => id !== FIRST)

const browser = await chromium.launch()
const errors = []
try {
  /** A page in its own context (its own storage). `fixture` is a full save to start from. */
  async function open({ fixture, hash = '', random = RANDOM } = {}) {
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile })
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push('pageerror: ' + error.message))
    page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
    await page.addInitScript(
      ({ r, key, fixture }) => {
        Math.random = () => r
        if (fixture && !sessionStorage.getItem('curiosity-fixture')) {
          localStorage.setItem(key, JSON.stringify(fixture))
          sessionStorage.setItem('curiosity-fixture', 'loaded')
        }
      },
      { r: random, key: saveKey, fixture },
    )
    page.setDefaultTimeout(8000)
    await page.goto(BASE + '/' + hash)
    await skipCreator(page)
    await page.locator('#hud .dial').waitFor()
    assert.ok(await page.evaluate(() => typeof window.edumonDev === 'object'), 'this needs a dev build (npm run dev)')
    return page
  }
  const tools = (page) => {
    const press = (control) => (mobile ? control.tap() : control.click())
    const save = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
    /**
     * Screen position of a world point, from the same camera the world uses. The hero's legs take a moment to stop and
     * the view follows on a spring (and both hold where they are while a card is open), so this waits until the hero
     * stands and the view rests on them.
     */
    const screen = async (wx, wy) => {
      const spot = await page.waitForFunction(
        ({ wx, wy, halfW, halfH }) => {
          const c = document.querySelector('#world')
          const w = c.offsetWidth,
            h = c.offsetHeight
          const scale = Math.max(w / 810, h / 590, Math.min(Math.max(w / 575, h / 394, 1.55), w / 270, h / 253))
          const inset = w <= 610 ? Math.ceil(150 / scale) : 0
          const hero = window.edumonDev.physics.state().hero,
            view = window.edumonWorld.camera
          const cx = Math.floor(Math.min(halfW - c.width, Math.max(-halfW, hero.x - c.width / 2)))
          const cy = Math.floor(Math.min(halfH - c.height, Math.max(-halfH - inset, hero.y - c.height / 2 - 13)))
          if (hero.vx || hero.vy || view.x !== cx || view.y !== cy) return null
          return { x: ((wx - cx) * c.clientWidth) / c.width, y: ((wy - cy) * c.clientHeight) / c.height }
        },
        { wx, wy, halfW, halfH },
        { timeout: 30000 },
      )
      return spot.jsonValue()
    }
    const tapAt = (p) => (mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y))
    const tapWorld = async (wx, wy) => tapAt(await screen(wx, wy))
    /**
     * Taps a specimen where a tap really picks it: a taller plant drawn in front can cover its middle. A finger lands
     * a fraction of a pixel off, so a spot with the same plant all round it comes before one between two petals.
     * (A flower's name used to catch such a miss. It now waits while blown seeds fly, so the tap has to be good.)
     */
    const tapSpecimen = async (s) => {
      const spot = await page.evaluate(
        ({ s }) => {
          const world = window.edumonWorld
          const on = (x, y) => world.pickAt(x, y) === s.id
          // The view may stand a pixel off by the time the tap lands. So a spot with the plant on every side of it is
          // best, and one at the very edge of the picture will only do when there is no other.
          let edge = null
          for (let r = 0; r <= 24; r += 2)
            for (let a = 0; a < 360; a += 30) {
              const x = s.x + r * Math.cos((a * Math.PI) / 180),
                y = s.y - 4 + r * Math.sin((a * Math.PI) / 180)
              if (!on(x, y)) continue
              if (on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1)) return { x, y }
              edge ??= { x, y }
            }
          return edge
        },
        { s: { id: s.id, x: s.x, y: s.y } },
      )
      assert.ok(spot, s.id + ' can be picked by a tap somewhere on it')
      return tapAt(await screen(spot.x, spot.y))
    }
    /**
     * Opens the lens on a specimen the way a player does: the first tap walks over and touches it (a flower
     * patch is brushed, a tree shaken), and a second tap on it is the closer look (docs/play.md).
     */
    const lensSpecimen = async (s) => {
      for (let tries = 0; tries < 8; tries++) {
        await tapSpecimen(s)
        const what = await page
          .waitForFunction(
            (id) =>
              document.querySelector('.paper.lens')
                ? 'lens'
                : window.edumonWorld.attending === id
                  ? 'touched'
                  : window.edumonDev.play.state().held
                    ? 'held'
                    : false,
            s.id,
            { timeout: 30000 },
          )
          .then((h) => h.jsonValue())
        // Touched a moment ago already: that tap was the second reach, and the lens is open.
        if (what === 'lens') return
        // The tap fell on a ripe dandelion clock in the patch and picked it. Blow it, and tap the plant again.
        if (what === 'held') {
          await page.keyboard.press('e')
          await page.waitForTimeout(400)
          continue
        }
        // Beside a plant touched a while ago the first tap may be the touch or the reach. If the lens is not up after
        // the second, tap again as a child would.
        if (await page.locator('.paper.lens').isVisible()) return
        await tapSpecimen(s)
        const up = await page.locator('.paper.lens').waitFor({ timeout: 8000 }).then(() => true, () => false)
        if (up) return
      }
      assert.fail('the lens can be opened on ' + s.id)
    }
    /** A wonder shows as a chip ("<Name>! Tap to read"); tapping it opens its card. Returns the card. */
    const openWonder = async (name, timeout = 30000) => {
      const chip = page.locator('.wonder-chip', { hasText: name + '! Tap to read' })
      await chip.waitFor({ timeout })
      assert.equal(await page.getByRole('dialog', { name }).count(), 0, 'a sighting opens no card by itself')
      await press(chip)
      const card = page.getByRole('dialog', { name })
      await card.waitFor()
      return card
    }
    const close = (card) => press(card.getByRole('button', { name: /Keep watching|Keep exploring|Close/ }).first())
    /** Every "?" the page shows: text, labels and titles (not picture data). */
    const questionMarks = () =>
      page.evaluate(() => {
        const found = []
        // The dev server injects each stylesheet as a <style> element: its text is code, not the screen.
        for (const el of document.querySelectorAll('*:not(style):not(script)')) {
          for (const a of el.attributes)
            if (!['src', 'href', 'style', 'class'].includes(a.name) && a.value.includes('?')) found.push(`${el.tagName}[${a.name}]`)
          for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.includes('?')) found.push(el.tagName + ': ' + n.textContent.trim())
        }
        return found
      })
    return { press, save, screen, tapAt, tapWorld, tapSpecimen, lensSpecimen, openWonder, close, questionMarks }
  }
  /** A save, standing the child at a point. */
  const standAt = (g, x, y) => ({ ...g, position: { x, y } })
  /** Opens the lens on a plant by tapping it, from a spot beside it. */
  async function lensOn(page, t, s) {
    await t.lensSpecimen(s)
    await page.locator('.paper.lens').waitFor({ timeout: 30000 })
  }
  /** Runs the flower look-closer investigation through the lens, the way a child does it. */
  async function nameFlower(page, t, id) {
    const s = specimen(id)
    const living = (await t.save()).living
    const p = plan('flower-look', s, living)
    await t.press(page.locator('[data-act="run"][data-id="flower-look"]'))
    for (const st of p.steps) {
      await page.getByText(st.prompt).waitFor()
      await t.press(page.locator(`.lens-options [data-k="${st.answer}"]`))
    }
    await page.locator('.lens-stamp').waitFor()
    return (await page.locator('.lens-stamp strong').textContent()).trim()
  }

  // =====================================================================================================
  // 1. A new game: no companion, no "?", the lens and the tally counter
  // =====================================================================================================
  let page = await open()
  let t = tools(page)
  // A new game says nothing and sets no task: no greeting, no goal, no dock, no lead card (docs/play.md). The
  // spring swallows are a first wonder. Before the first companion the sighting is written in the field book and
  // nothing appears on the screen: a chip would sit just where the child is playing. (Part 5 taps a chip.)
  await page.locator('#hud .dial').waitFor()
  assert.equal(await page.locator('#hud .goal, #hud .dock, #hud .lead, #hud .sky-link').count(), 0, 'a new game has a quiet screen')
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key) ?? '{}').curiosity?.wonders?.swallows?.length >= 1, saveKey, {
    timeout: 30000,
  })
  await page.waitForTimeout(1500)
  assert.equal(await page.locator('.wonder-chip').count(), 0, 'no chip before the first companion')
  assert.equal(await page.getByRole('dialog').count(), 0, 'and no card')
  const start = await t.save()
  assert.deepEqual(start.team, [], 'a new game starts with no companion')
  assert.deepEqual(start.curiosity.emerged, {}, 'and nothing has emerged')
  assert.deepEqual(start.living.kit, ['stick', 'lens'], 'the kit begins with the stick and the hand lens')
  assert.equal(Math.floor((start.living.t % 1440) / 60), 8, 'it starts at about 08:00')
  assert.equal(Math.floor(start.living.t / 1440), 134, 'on day 134 (mid May)')
  assert.deepEqual(await t.questionMarks(), [], 'no "?" markers on the world screen')
  assert.equal(await page.locator('#hud .lead-name').count(), 0, 'the HUD has no companion card')
  // A key opens a panel only when its button is on the screen. These buttons are earned later, so a stray key in a
  // new game no longer opens a page about things the child has not met yet.
  for (const key of ['t', 'b', 'j', 'n', 'k']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(120)
    assert.equal(await page.locator('.paper').count(), 0, `the ${key} key opens nothing yet`)
  }
  // The place name opens the map from the start. It used to carry "?" silhouettes for unmet companions.
  await page.keyboard.press('m')
  await page.locator('.paper').waitFor()
  // The map now asks whole questions about its pencil marks. A "?" standing in for something is still never shown.
  const asked = await page.locator('.paper').innerText()
  assert.doesNotMatch(asked, /(^|\s)\?/, 'no lone "?" in Map')
  assert.doesNotMatch(asked, /Spriglet|Cindrift|Rillip|Shardle|Zipfinch|Horolune/, 'and no kin named before it is met')
  const marks = page.locator('.map-sign')
  assert.ok((await marks.count()) <= 3, 'three pencil marks at most')
  if (await marks.count()) {
    assert.equal((await marks.first().innerText()).trim(), '', 'a mark is a drawing, with no word or "?" on it')
    await t.press(marks.first())
    await page.locator('.map-note [data-do^="edge:"]').waitFor()
  }
  assert.equal(await page.locator('.map-area [aria-label="Walk to Meadow Cottage"]').count(), 1, 'the way home')
  await t.press(page.locator('.paper [data-do="close"], .paper button[aria-label="Close"]').first())
  await page.locator('.paper').waitFor({ state: 'detached' })

  // The hand lens and the plants: the greeting sends the child to the plants; a tap walks there and opens the lens.
  // (The lens's glint and the tells are drawn on the canvas, and are covered by tests/curiosity-world.test.ts.)
  const first = specimen(FIRST)
  await t.lensSpecimen(first)
  await page.locator('.paper.lens').waitFor({ timeout: 30000 })
  assert.equal((await page.locator('.lens h1').textContent()).trim(), 'Unknown flower')
  // A flower with no name yet shows the lens's investigation, not a label.
  await page.locator('[data-act="run"][data-id="flower-look"]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.paper.lens').waitFor({ state: 'detached' })
  assert.ok((await t.save()).living.seen.includes(FIRST), 'examining marks the flower as seen')

  // The tally counter lies on a flat stone near the start. Before the first kin a tap simply picks it up: no question.
  const tallySpot = INSTRUMENT_SPOTS.tally
  assert.ok(!(await t.save()).living.kit.includes('tally'), 'the tally counter is not in the kit yet')
  await t.tapWorld(tallySpot.x, tallySpot.y)
  await page.locator('#notice', { hasText: instruments.tally.name }).waitFor({ timeout: 30000 })
  assert.equal(await page.locator('#overlay').isHidden(), true, 'no card opens in the first minutes')
  assert.ok((await t.save()).living.kit.includes('tally'), 'it goes into the kit')
  assert.ok(!(await t.save()).living.kit.includes('lantern'))
  console.log('ok 1: empty start, no "?", lens and first examine, the tally counter is picked up')

  // =====================================================================================================
  // 2. Naming plants: the daisy, then the dandelion and the red clover, until Spriglet shows itself
  // =====================================================================================================
  await t.lensSpecimen(first)
  await page.locator('.paper.lens').waitFor({ timeout: 30000 })
  assert.match(await nameFlower(page, t, FIRST), new RegExp(taxonOf(first.taxon).common))
  let progress = await t.save()
  assert.equal(progress.living.known.length, 1)
  assert.deepEqual(progress.team, [], 'one plant named does not bring a companion')
  await page.context().close()

  for (const id of LATER) {
    const s = specimen(id)
    // Stand the child beside the flower (the save's position only), then play the examine.
    page = await open({ fixture: standAt(progress, s.x, s.y + 12) })
    t = tools(page)
    await lensOn(page, t, s)
    assert.equal((await page.locator('.lens h1').textContent()).trim(), 'Unknown flower')
    await nameFlower(page, t, id)
    progress = await t.save()
    await page.context().close()
  }
  assert.equal(progress.living.known.length, 3, 'three plants named')
  assert.deepEqual(progress.team, [], 'still no companion until Spriglet shows itself')
  assert.equal(progress.curiosity.emerged.pip, undefined)

  // Spriglet shows itself by an old oak in daylight. The child stands near the first oak spot.
  const oak = RULES.pip.spots[0]
  page = await open({ fixture: standAt(progress, oak.x + 30, oak.y + 30) })
  t = tools(page)
  const came = page.getByRole('dialog', { name: 'Spriglet came out!' })
  await came.waitFor({ timeout: 40000 })
  const after = await t.save()
  assert.deepEqual(
    after.team.map((m) => m.id),
    ['pip'],
    'Spriglet joined the team',
  )
  assert.ok(after.curiosity.emerged.pip !== undefined, 'and counts as emerged')
  assert.match(await came.innerText(), /helps with/)
  assert.match(await came.innerText(), /It will travel with you now/)
  assert.equal(await came.locator('.reveal canvas, .reveal img').count() > 0, true, 'the card shows its picture')
  await t.close(came)
  await page.locator('#hud .lead-name', { hasText: 'Spriglet' }).waitFor()
  // The calm screen of the alpha: the plate is a name, a heart and what it learned. No levels, health or xp.
  assert.doesNotMatch(await page.locator('#hud .lead').innerText(), /Lv|HP|XP|\d/, 'no numbers on the kin plate')
  assert.equal(await page.locator('#hud .lead .mood').count(), 1, 'the plate has a mood heart')
  assert.equal(await page.locator('#hud .skill-link, #hud .roadmap').count(), 0, 'no Skills chip and no Roadmap button')
  if (mobile) assert.equal(await page.locator('#hud kbd').count(), 0, 'a touch screen shows no keyboard hints')
  // The pieces arrive one at a time: one kin and nothing explained means no Kin page yet. A second kin joining reveals it.
  assert.equal(await page.locator('#hud [data-do="team"]').count(), 0, 'Team waits for a second kin')
  // While a join celebration plays (the body is 'celebrating') no new piece shows; when it ends the piece pops.
  await page.evaluate(() => {
    const d = window.edumonDev
    document.body.classList.add('celebrating')
    d.g.team.push({ id: 'ember', level: 5, mastery: 0, hp: 33, xp: 0, battles: 0 })
    d.render()
  })
  await page.waitForTimeout(700)
  assert.equal(await page.locator('#hud [data-do="team"]').count(), 0, 'nothing new shows during a celebration')
  await page.evaluate(() => document.body.classList.remove('celebrating'))
  await page.locator('#hud [data-do="team"]').waitFor()
  assert.equal(await page.locator('#hud .dock .pop').count() <= 1, true, 'one piece pops at a time')
  // The Kin page has a row for each friend, and one shadow to go and look for, with no name on it.
  // It and a kin's page show no levels, and no Fieldwork link, in the alpha.
  await page.locator('#hud [data-do="team"]').click()
  await page.locator('#overlay .kin-row').first().waitFor()
  assert.doesNotMatch(await page.locator('#overlay').innerText(), /Lv\.|HP/, 'no levels on the Kin page')
  assert.equal(await page.locator('#overlay .kin-row').count(), 2)
  assert.equal(await page.locator('#overlay .kin-hiding').count() >= 1, true, 'someone is still hiding')
  assert.doesNotMatch(await page.locator('#overlay').innerText(), /Rillip|Shardle|Zipfinch|Horolune/, 'and it keeps its name a secret')
  await page.locator('#overlay .kin-row').first().click()
  await page.locator('#overlay .bio').waitFor()
  assert.doesNotMatch(await page.locator('#overlay').innerText(), /Lv\.|XP|Fieldwork|Battle moves/, 'no levels, xp, fieldwork or battle moves on a kin page')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const d = window.edumonDev
    d.g.team.pop()
    d.render()
  })
  console.log('ok 2: three plants named, then the reveal, the card and the team')

  // =====================================================================================================
  // 3. A new place on the field book's Map tab
  // =====================================================================================================
  const grove = PLACES['crystal-grove']
  const before = await t.save()
  assert.ok(!before.curiosity.places.includes('crystal-grove'))
  await page.context().close()
  // The Map tab is one of the older field-book tabs: #full brings it back.
  page = await open({ fixture: standAt(before, grove.x, grove.y), hash: '#full' })
  t = tools(page)
  // A wide screen says the place in a line. On a phone the pin at the top opens with it instead, so it is not said twice.
  await page.locator(mobile ? '#hud .place #region' : '#notice', { hasText: 'Crystal Grove' }).waitFor()
  // The scratch kit lies in the rocks here. With a kin on the team, a tool asks one question before it joins the kit.
  const toolSpot = INSTRUMENT_SPOTS.scratch
  assert.ok(!(await t.save()).living.kit.includes('scratch'), 'the scratch kit is not in the kit yet')
  await t.tapWorld(toolSpot.x, toolSpot.y)
  const found = page.getByRole('dialog', { name: 'You found the scratch kit!' })
  await found.waitFor({ timeout: 30000 })
  assert.ok(!(await t.save()).living.kit.includes('scratch'), 'it stays out of the kit until the question is answered')
  const { question, choices, answer, why } = instruments.scratch.calibration
  assert.ok(await found.getByText(question).isVisible())
  const wrong = (answer + 1) % choices.length
  await t.press(found.locator(`[data-choice="${wrong}"]`))
  // Each wrong idea now gets a reply to that very idea (it used to be "Not quite" for all of them).
  assert.equal((await found.locator('.task-hint').innerText()).trim(), replyTo('scratch', wrong))
  assert.ok(await found.locator(`[data-choice="${wrong}"]`).isDisabled(), 'the wrong choice is struck out')
  assert.ok(await found.locator(`[data-choice="${answer}"]`).isEnabled(), 'the right one is still there')
  assert.ok(!(await t.save()).living.kit.includes('scratch'), 'a wrong answer leaves it out of the kit')
  await t.press(found.locator(`[data-choice="${answer}"]`))
  const toolCard = page.getByRole('dialog', { name: instruments.scratch.name })
  await toolCard.waitFor()
  assert.ok((await t.save()).living.kit.includes('scratch'), 'the right answer puts it in the kit')
  assert.match(await toolCard.innerText(), new RegExp(why.slice(0, 30)))
  assert.match(await toolCard.innerText(), /It measures:/)
  await t.close(toolCard)
  await t.press(page.locator('#hud [data-do="fieldbook"]').first())
  await page.locator('.paper.fieldbook').waitFor()
  await t.press(page.locator('#fb-tab-map'))
  const mapPage = page.locator('.fb-page')
  await mapPage.getByText('Crystal Grove').first().waitFor()
  assert.ok((await t.save()).curiosity.places.includes('crystal-grove'), 'the place is saved')
  assert.match(await mapPage.innerText(), /Sunleaf Meadow/)
  await t.press(page.locator('.fieldbook [data-act="close"]'))
  console.log('ok 3: a new place on the Map tab, and a tool and its question')

  // =====================================================================================================
  // 4. The field guide's "Walk to nearest" reaches a daisy the lens can open
  // =====================================================================================================
  await t.press(page.locator('#hud [data-do="fieldbook"]').first())
  await page.locator('.paper.fieldbook').waitFor()
  await t.press(page.locator('#fb-tab-guide'))
  await t.press(page.locator('.fb-tile:not(.unknown)', { hasText: 'Oxeye daisy' }).first())
  await page.locator('.fb-walk').waitFor()
  assert.match(await page.locator('.fb-walk small').innerText(), /m to the/)
  await t.press(page.locator('[data-act="walk"]'))
  // The hero walks there, and the lens opens on arrival.
  await page.locator('.paper.lens').waitFor({ timeout: 90000 })
  assert.match((await page.locator('.lens h1').textContent()).trim(), /Oxeye daisy/)
  console.log('ok 4: "Walk to nearest" reaches a daisy and opens the lens')
  await page.context().close()

  // =====================================================================================================
  // 5. A wonder card on a pinned time, and the sky view's "Rare sky events"
  // =====================================================================================================
  const spring = { ...before, curiosity: { ...before.curiosity, wonders: { swallows: [before.living.t] } }, position: { x: 0, y: 0 } }
  page = await open({ fixture: spring, hash: '#t=81580&seed=7' })
  t = tools(page)
  const rainbow = await t.openWonder('Rainbow')
  assert.match(await rainbow.innerText(), /in your field book now/)
  await t.close(rainbow)
  assert.ok((await t.save()).curiosity.wonders.rainbow?.length >= 1, 'the sighting is saved with its time')
  assert.notEqual((await t.save()).living.t, 81580, 'the pinned time never reaches the save')
  if (mobile) await t.press(page.locator('#hud .dial'))
  else await page.keyboard.press('y')
  await page.locator('.paper.skyview').waitFor()
  const rare = page.locator('.sv-wonders')
  await rare.waitFor()
  assert.match(await rare.locator('h2').innerText(), /Rare sky events/)
  assert.match(await rare.innerText(), /Rainbow: happening now/)
  await t.press(page.locator('[data-sv="close"]'))
  await page.context().close()
  console.log('ok 5: the rainbow card on a pinned time, and "Rare sky events"')

  // =====================================================================================================
  // 5b. The smallest phone: the first screen's arrows, and the questions and sketches in the field book
  // =====================================================================================================
  {
    const small = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: mobile, hasTouch: mobile })
    const first = await small.newPage()
    await first.goto(BASE + '/')
    await first.locator('.cc-turn').first().waitFor()
    for (const width of [320, 344, 360, 390]) {
      await first.setViewportSize({ width, height: 568 })
      const arrows = await first.locator('.cc-turn').evaluateAll((all) =>
        all.map((e) => {
          const r = e.getBoundingClientRect(),
            corners = [[r.x + 7, r.y + 7], [r.right - 7, r.bottom - 7], [r.x + r.width / 2, r.y + r.height / 2]]
          return { w: r.width, h: r.height, whole: corners.every(([x, y]) => document.elementFromPoint(x, y) === e) }
        }),
      )
      assert.equal(arrows.length, 2)
      for (const a of arrows) assert.ok(a.w >= 44 && a.h >= 44 && a.whole, `an arrow at ${width} px: ${JSON.stringify(a)}`)
    }
    await small.close()

    page = await open({ fixture: spring })
    t = tools(page)
    await page.setViewportSize({ width: 320, height: 568 })
    // One look at a bush says how much fruit it had, not why it makes any. One look at a tree says how tall it is.
    const looked = { bush: specimensOf('valley').find((s) => s.kind === 'shrub'), tree: specimensOf('valley').find((s) => s.kind === 'tree') }
    await page.evaluate(({ bush, tree }) => {
      const { g, persist } = window.edumonDev
      const r = (n, investigation, s, value, unit) =>
        ({ n, investigation, specimen: s.id, taxon: s.taxon, region: s.region, t: Math.floor(g.living.t) - 200, value, unit, grade: 'exact' })
      g.living.readings.push(r(9001, 'shrub-fruit', bush, 0, 'fruit'), r(9002, 'tree-height', tree, 12.5, 'm'))
      g.curiosity.wonderings = ['tree-height', 'shrub-fruit']
      g.curiosity.asked = { 'tree-height': { who: 'pip', at: tree.id, t: 1 }, 'shrub-fruit': { who: 'pip', at: bush.id, t: 1 } }
      g.play.firsts['first-puff'] = Math.floor(g.living.t)
      persist()
    }, looked)
    await t.press(page.locator('#hud [data-do="fieldbook"]').first())
    await t.press(page.locator('#fb-tab-sketches'))
    const why = page.locator('#fb-ask-shrub-fruit'),
      tall = page.locator('#fb-ask-tree-height')
    await why.waitFor()
    assert.match(await why.innerText(), /So far:\s+No ripe fruit that day/)
    // In spring no bush has ripe fruit, so the book says when to look again and sends nobody to a bare one.
    assert.match(await why.innerText(), /No bush has anything ripe just now\. Look again when summer is ending/)
    assert.doesNotMatch(await why.innerText(), /You found out/)
    assert.match(await tall.innerText(), /You found out\.\s+12\.5 m/)
    const card = page.locator('.sk-card').first()
    await card.scrollIntoViewIfNeeded()
    const [wide, room] = await page.locator('.fieldbook .panel-body').evaluate((e) => [e.scrollWidth, e.clientWidth])
    assert.ok(wide <= room, `the sketches fit the page: ${wide} in ${room}`)
    if (process.env.SHOTS) {
      await page.screenshot({ path: `${process.env.SHOTS}/sketches-320.png` })
      await why.scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${process.env.SHOTS}/asks-320.png` })
    }
    // The air wobbles over a rock while the Sun warms it, and not in the dark or under cloud.
    await t.press(page.locator('.fieldbook [data-act="close"]'))
    const { t: now, seed } = await page.evaluate(() => {
      const { g } = window.edumonDev,
        { living } = g
      // Cindrift came along for the kin page above. Here it is still in hiding.
      g.team = g.team.filter((m) => m.id !== 'ember')
      delete g.curiosity.emerged.ember
      living.readings.push({ ...living.readings.at(-1), n: 9003, investigation: 'air-temp', value: 11, unit: '°C' })
      return { t: living.t, seed: living.seed }
    })
    const at = (ok) => {
      for (let m = Math.ceil(now); ; m += 30) if (ok(skyAt(m, seed)) && ok(skyAt(m + 20, seed))) return m
    }
    const noon = at((s) => s.sunny)
    for (const [when, sunny] of [[noon, true], [at((s) => !s.daylight), false], [noon, true], [at((s) => s.daylight && !s.sunny), false]]) {
      await page.evaluate((m) => (window.edumonDev.g.living.t = m), when)
      // The valley looks round once a second of its own time, which a busy machine stretches.
      await page
        .waitForFunction((sunny) => window.edumonWorld.signs.some((s) => s.id === 'ember') === sunny, sunny, { timeout: 25000 })
        .catch(() => assert.fail(`the shimmer at minute ${when} should be ${sunny ? 'there' : 'gone'}`))
    }
    await page.context().close()
    console.log('ok 5b: at 320 px the arrows and the sketches fit, one look does not settle a why, and only a sunny rock shimmers')
  }

  // =====================================================================================================
  // 6. The stepping stones: open on a dry week, closed on a wet day
  // =====================================================================================================
  const stones = steppingStones()
  // Start beyond the gate's 24-unit margin: a child standing on the bank when the stones close is not shut in.
  const west = { x: stones[0].x - 40, y: -562 }
  const crossed = async (hash) => {
    const p = await open({ fixture: { ...spring, position: west }, hash })
    await p.waitForTimeout(500)
    // The walk is timed on the game's own clock, and where the hero stands is read from the live world: the save is
    // written now and then, so it can lag behind the walk, and a busy machine draws fewer steps in 4.5 seconds.
    const tick = () => p.evaluate(() => window.edumonDev.physics.state().tick)
    const from = await tick()
    await p.keyboard.down('d')
    await p.waitForFunction((end) => window.edumonDev.physics.state().tick >= end, from + 270, { timeout: 30000 })
    await p.keyboard.up('d')
    const x = await p.evaluate(() => window.edumonWorld.stage.hero.x)
    await p.context().close()
    return x
  }
  const dry = await crossed('#t=283080&seed=7')
  const wet = await crossed('#t=192960&seed=7')
  console.log(`  stones: dry week reached x ${Math.round(dry)}, wet day stopped at x ${Math.round(wet)}`)
  assert.ok(dry > stones[stones.length - 1].x, `on a dry week the child crosses the stones (reached x ${dry})`)
  assert.ok(wet < stones[1].x, `on a wet day the stones are shut (stopped at x ${wet})`)
  console.log('ok 6: stepping stones open on a dry week, closed on a wet day')

  // =====================================================================================================
  // 7. An old save loads with its team
  // =====================================================================================================
  const old = JSON.parse(JSON.stringify(before))
  delete old.curiosity
  delete old.findKit
  old.team = [
    { id: 'pip', level: 5, mastery: 2, hp: 33, xp: 4, battles: 1 },
    { id: 'ember', level: 5, mastery: 1, hp: 33, xp: 0, battles: 0 },
  ]
  page = await open({ fixture: old })
  t = tools(page)
  await page.locator('#hud .lead-name', { hasText: 'Spriglet' }).waitFor()
  const loaded = await t.save()
  assert.deepEqual(
    loaded.team.map(({ id, mastery }) => [id, mastery]),
    [
      ['pip', 2],
      ['ember', 1],
    ],
    'the old save keeps its team and their lessons',
  )
  assert.equal(loaded.curiosity.emerged.pip, 0)
  assert.equal(loaded.curiosity.emerged.ember, 0, 'every team species counts as emerged')
  assert.equal(await page.locator('#hud [data-do="team"]').count(), 1)
  await page.context().close()
  console.log('ok 7: an old save loads with its team')

  assert.deepEqual(errors, [], 'no console or page errors')
  console.log(`Passed: Curious Valley new-game journey (${mobile ? 'mobile' : 'desktop'}).`)
} finally {
  await browser.close()
}
