// The living world, start to finish, with a fresh save. Run offline against the portable build, or set BASE_URL
// to a dev server. MOBILE=1 uses touch throughout. Needs tsx (`npm run living` passes it) so the test can work out
// the expected answers from the game's own rule modules instead of hard-coding numbers.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { plan } from '../src/living/investigations.ts'
import { taxon as taxonOf } from '../src/living/taxa.ts'
import { specimen } from '../src/living/specimens.ts'
import { halfW, halfH } from '../src/land.ts'
import { skyAt, clockText, inLeaf } from '../src/living/almanac.ts'
import { NEW_GAME_START } from '../src/living/state.ts'
import { fineStart } from '../src/play/morning.ts'

const game = process.env.BASE_URL || pathToFileURL(resolve('dist/Edumon.html')).href
const saveKey = 'edumon.save.v1'
const mobile = process.env.MOBILE === '1'
const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }
// The seed comes from Math.random on a new save. Pinning it pins the weather and the clock.
const RANDOM = 0.42
// An oak in front of its neighbours on the wider map (the old tree sat at the map edge, under the HUD): a tap on
// its trunk reaches it, not a taller tree drawn in front.
const TREE = 'valley:tree:202'

const browser = await chromium.launch()
const errors = []
try {
  // The older field-book tabs (Readings, Kit, Map...) show with #full on the page address. The alpha book has four.
  async function open(fixture, hash = '#full') {
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile })
    if (game.startsWith('file:')) await context.setOffline(true)
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
    await page.addInitScript(
      ({ r, key, fixture }) => {
        Math.random = () => r
        // Never on a reload: a reload must show what the game itself kept. (See `reload` for why this does not
        // rely on a mark in sessionStorage.)
        const again = performance.getEntriesByType('navigation')[0]?.type === 'reload'
        if (fixture && !again) localStorage.setItem(key, JSON.stringify(fixture))
      },
      { r: RANDOM, key: saveKey, fixture },
    )
    page.setDefaultTimeout(8000)
    await page.goto(game + hash)
    await page.locator('#hud .dial').waitFor()
    // A new game opens the character creator first.
    if (!fixture) {
      const start = page.getByRole('button', { name: 'Start exploring' })
      await (mobile ? start.tap() : start.click())
    }
    return page
  }
  const tools = (page) => {
    const press = (control) => (mobile ? control.tap() : control.click())
    const save = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey)
    /**
     * The save with the clock as it is now. The game saves now and then, so a plain read can be a minute behind the
     * screen. It also saves when the page is hidden, so this tells it that, as a browser would.
     */
    const saveNow = async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
      return save()
    }
    /**
     * Reloads the page. Chromium showing a phone sometimes empties all storage when a file: page reloads (about one
     * time in five, on a blank page with no game in it, and never over http). When it has, the game is handed back
     * the very text it had saved, so what is checked is still what the game wrote and what it makes of it.
     */
    const reload = async () => {
      const raw = await page.evaluate((key) => localStorage.getItem(key), saveKey)
      await page.addInitScript(({ key, raw }) => localStorage.getItem(key) ?? localStorage.setItem(key, raw), { key: saveKey, raw })
      await page.reload()
    }
    /** Screen position of a world point, from the same camera the world uses. */
    const screen = async (wx, wy) => {
      const g = await save()
      return page.evaluate(
        ({ wx, wy, hero, halfW, halfH }) => {
          const c = document.querySelector('#world')
          // The camera clamps to the map, and on a phone may travel past its top edge (the world's `inset`).
          const w = c.offsetWidth,
            h = c.offsetHeight
          const scale = Math.max(w / 810, h / 590, Math.min(Math.max(w / 575, h / 394, 1.55), w / 270, h / 253))
          const inset = w <= 610 ? Math.ceil(150 / scale) : 0
          const cx = Math.floor(Math.min(halfW - c.width, Math.max(-halfW, hero.x - c.width / 2)))
          const cy = Math.floor(Math.min(halfH - c.height, Math.max(-halfH - inset, hero.y - c.height / 2 - 13)))
          return { x: ((wx - cx) * c.clientWidth) / c.width, y: ((wy - cy) * c.clientHeight) / c.height }
        },
        { wx, wy, hero: g.position, halfW, halfH },
      )
    }
    const tapAt = (p) => (mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y))
    return { press, save, saveNow, reload, screen, tapAt }
  }

  // ---- a fresh save ----
  let page = await open()
  let { press, save, saveNow, reload, screen, tapAt } = tools(page)
  // A new game's first wonder shows only as a small chip the child may tap; it opens no card by itself.
  const start = await save()
  assert.ok(start.living, 'a new save has a living world')
  // The seed is the pinned one moved on to the first with a dry, breezy first morning (src/play/morning.ts).
  assert.equal(start.living.seed, fineStart(Math.floor(RANDOM * 2 ** 31), NEW_GAME_START))
  assert.deepEqual([start.living.readings.length, start.living.known.length], [0, 0])
  // A new game has no companion yet, and no greeting tells the child what to tap (docs/play.md).
  assert.deepEqual(start.team, [], 'a new game starts with no companion')
  assert.doesNotMatch(await page.locator('#notice').innerText(), /Tap|lens/, 'no greeting sets a task')
  const dialLabel = await page.locator('#hud .dial canvas').getAttribute('aria-label')
  assert.match(dialLabel ?? '', /\d\d:\d\d/, 'the HUD dial names the time')

  // ---- first examine of a tree ----
  const tree = specimen(TREE)
  assert.ok(tree, 'the tree exists in the valley data')
  const commonName = new RegExp(taxonOf(tree.taxon).common)
  // The leaf key needs a tree in leaf, and a new game starts in March, before this tree's leaves open. Move the
  // saved clock to the first morning of that year when the tree is in leaf and the Sun is out (tree height needs
  // direct light too), then reload, as a player would.
  const START_T = start.living.t
  let leafDay = Math.floor(START_T / 1440)
  const sunnyMorning = (d) =>
    inLeaf(tree.taxon, d % 365, tree.seed) && skyAt(d * 1440 + (START_T % 1440), start.living.seed).sunny
  while (!sunnyMorning(leafDay)) leafDay++
  const first = await save()
  await page.context().close()
  // A phone shows a window only 270 world pixels wide, so the tree is off screen from the start. The saved
  // hero also begins beside it, as if the child had already walked over.
  page = await open({
    ...first,
    position: { x: tree.x, y: tree.y + 12 },
    living: { ...first.living, t: leafDay * 1440 + (START_T % 1440) },
  })
  ;({ press, save, saveNow, reload, screen, tapAt } = tools(page))
  // The first tap shakes the tree; a second tap on it is the closer look (docs/play.md).
  await tapAt(await screen(tree.x, tree.y - 6))
  // Read from the screen, not a dev handle: this check also runs on the built game, which has none.
  await page.locator('#keys .prompt', { hasText: /Examine\s*·\s*Unknown tree/ }).waitFor({ timeout: 30000 })
  await tapAt(await screen(tree.x, tree.y - 6))
  await page.locator('.paper.lens').waitFor({ timeout: 30000 })
  assert.equal((await page.locator('.lens h1').textContent()).trim(), 'Unknown tree')
  // Step back out: the prompt beside the tree, then back in the way a player would.
  await page.keyboard.press('Escape')
  await page.locator('#keys .prompt').waitFor()
  // The mark is kept when the lens closes (the clock is paused while it is open, so the save waits for it).
  assert.ok((await save()).living.seen.includes(TREE), 'examining marks the tree as seen')
  assert.match(await page.locator('#keys .prompt').textContent(), /Examine\s*·\s*Unknown tree/)
  if (mobile) await page.locator('#keys .prompt').tap()
  else await page.keyboard.press('e')
  await page.locator('.paper.lens').waitFor()

  // ---- tree height: wrong reading first, then the right one ----
  // The game is paused while the lens is open, so the saved clock is the clock the plan was made from.
  const living = (await saveNow()).living
  const height = plan('tree-height', tree, living)
  assert.equal(height.steps.length, 3)
  const readings = () => save().then((g) => g.living.readings.length)
  await press(page.locator('[data-act="run"][data-id="tree-height"]'))
  await page.locator('.lens-slide').waitFor()

  async function gauge(step, { wrong = false } = {}) {
    const { scale, truth } = step
    const half = scale.division / 2
    const top = Math.round((scale.max - scale.min) / half)
    let at = Math.round((truth - scale.min) / half)
    if (wrong) at = at + 8 <= top ? at + 8 : at - 8
    await page.locator('.lens-slide').fill(String(at))
    await press(page.locator(`.lens-units [data-unit="${scale.unit}"]`))
    await press(page.locator('.lens-widget [data-log]'))
  }

  const before = await readings()
  await gauge(height.steps[0], { wrong: true })
  const hint = (await page.locator('.lens-hint').textContent()).trim()
  assert.ok(hint.length > 10, 'a wrong reading gives a hint')
  assert.ok(await page.getByText(height.steps[0].prompt).isVisible(), 'a wrong reading stays on the same step')
  assert.equal(await readings(), before, 'a wrong reading logs nothing')
  // A free retry: the same step, now right.
  await gauge(height.steps[0])
  await page.getByText(height.steps[1].prompt).waitFor()
  await gauge(height.steps[1])
  await page.getByText(height.steps[2].prompt).waitFor()
  // The sum: stick-and-shadow ratio times the tree's shadow, worked from the readings kept in the notes.
  const given = page.locator('.lens-given button')
  await press(given.nth(1))
  await press(page.locator('[data-op="÷"]'))
  await press(given.nth(0))
  await press(page.locator('.lens-widget [data-log]'))
  await page.locator('.lens-stamp').waitFor()
  const heightText = (await page.locator('.lens-stamp strong').textContent()).trim()
  // The card heading is built from the child's own worked number; the fine value is shown as a comparison.
  const worked = (await save()).living.readings.at(-1)
  assert.match(heightText, /^\d+(\.\d)? m tall by your readings$/i, 'the heading is the child\'s own worked number')
  assert.notEqual(heightText, height.result.text, 'the heading is not the fine tape value')
  // The slider stops at half divisions of the tape, so each reading can be a quarter of a division out. That is all
  // the child's number may be off by (and the last digit shown), at whatever minute the tree was measured.
  const slack = height.steps.slice(0, 2).reduce((sum, st) => sum + st.scale.division / 4 / st.truth, 0)
  const off = Math.abs(parseFloat(heightText) - height.result.value)
  assert.ok(off <= height.result.value * slack * 1.05 + 0.1, `the child's number is as close as the tape allows, off by ${off}`)
  const trueHeight = tree.tree.height.toFixed(1)
  assert.match(
    await page.locator('.lens-meaning').textContent(),
    new RegExp(`(matches a fine tape|A fine tape says ${trueHeight.replace('.', '\\.')} m)`),
    'the comparison line shows the true height',
  )
  assert.equal(worked.value, height.result.value, 'the logged reading is the plan\'s true answer')
  const afterHeight = (await save()).living
  assert.equal(afterHeight.readings.length, before + 1)
  const logged = afterHeight.readings.at(-1)
  assert.equal(logged.investigation, 'tree-height')
  assert.equal(logged.specimen, TREE)
  assert.ok(!afterHeight.known.includes(tree.taxon), 'measuring does not identify the tree')

  // ---- identify the tree with the leaf key ----
  await press(page.getByRole('button', { name: 'More to try here' }))
  const leaf = plan('tree-leaf', tree, afterHeight)
  await press(page.locator('[data-act="run"][data-id="tree-leaf"]'))
  for (const st of leaf.steps) {
    await page.getByText(st.prompt).waitFor()
    await press(page.locator(`.lens-options [data-k="${st.answer}"]`))
  }
  await page.locator('.lens-stamp').waitFor()
  const leafText = (await page.locator('.lens-stamp strong').textContent()).trim()
  assert.equal(leafText, leaf.result.text)
  const named = (await save()).living
  assert.ok(named.known.includes(tree.taxon), 'the leaf key identifies the species')
  assert.match(leafText, commonName)

  // ---- the field book: the reading and the species ----
  await press(page.locator('.lens-ends [data-act="book"]'))
  await page.locator('.paper.fieldbook').waitFor()
  await press(page.locator('#fb-tab-readings'))
  const log = page.locator('.fb-log')
  await log.waitFor()
  assert.match(await log.innerText(), new RegExp(tree.tree.height.toFixed(1).replace('.', '\\.')))
  await press(page.locator('#fb-tab-guide'))
  await page.locator('.fb-tile:not(.unknown)').first().waitFor()
  assert.match(await page.locator('.fb-page').innerText(), commonName)
  assert.match(await page.locator('.fb-page').innerText(), /1 of \d+ kinds named/)
  // The button has the new name the moment the book closes, not a frame later.
  const told = await page.evaluate(() => {
    document.querySelector('.fieldbook [data-act="close"]').click()
    return document.querySelector('#keys .prompt')?.textContent
  })
  assert.match(told ?? 'no button', new RegExp('Examine\\s*·\\s*' + commonName.source))

  // ---- the sky view: time and weather ----
  if (mobile) await page.locator('#hud .dial').tap()
  else await page.keyboard.press('y')
  await page.locator('.paper.skyview').waitFor()
  const now = (await saveNow()).living
  const sky = skyAt(Math.floor(now.t), now.seed)
  const skyText = await page.locator('.paper.skyview').innerText()
  assert.match(skyText, /\d\d:\d\d/)
  // The game is paused while the sky view is open, so the saved clock is the clock on the panel.
  assert.ok(skyText.includes(clockText(now.t)), `the sky view shows ${clockText(now.t)}, got: ${skyText.slice(0, 120)}`)
  assert.match(skyText, new RegExp(sky.season.replace(/^./, (c) => c.toUpperCase())), 'the season is named')
  assert.match(
    await page.locator('.skyview .sv-dome canvas').getAttribute('aria-label'),
    /clear|fair|overcast|rain|storm|cloud|sunny/i,
    'the sky picture describes the weather',
  )
  assert.match(skyText, /Wait one hour/i)
  assert.doesNotMatch(await page.locator('.sv-plain').innerText(), /°|m\/s|knot/, 'the first words about the sky are plain ones')
  // Pull the Sun along its path: the stick's shadow answers, and the game's own clock does not move.
  const sun = page.locator('.sv-sun')
  const grip = await sun.boundingBox()
  assert.ok(grip.width >= 44 && grip.height >= 44, 'the Sun is big enough for a finger')
  const shadow = await sun.getAttribute('aria-valuetext')
  const dome = await page.locator('.skyview .sv-dome canvas').evaluate((c) => c.toDataURL())
  await sun.focus()
  for (let i = 0; i < 8; i++) await page.keyboard.press(shadow < '13' ? 'ArrowRight' : 'ArrowLeft')
  await page.locator('.sv-pull', { hasText: /^Looking (ahead|back) to \d\d:\d\d/ }).waitFor()
  assert.notEqual(await sun.getAttribute('aria-valuetext'), shadow, 'the shadow is told in words too')
  assert.notEqual(await page.locator('.skyview .sv-dome canvas').evaluate((c) => c.toDataURL()), dome, 'and drawn')
  assert.equal((await saveNow()).living.t, now.t, 'looking ahead never moves the clock')
  // It goes home by itself when the child moves on.
  await sun.blur()
  await page.locator('.sv-pull', { hasText: /shadow/ }).waitFor()
  assert.equal(await sun.getAttribute('aria-valuetext'), shadow)
  await press(page.locator('[data-sv="close"]'))

  // ---- rest at the cottage: the clock goes to 06:00 ----
  await press(page.locator('[data-do="map"]').first())
  await press(page.getByRole('button', { name: 'Walk to Meadow Cottage' }))
  await page.getByText('Meadow Cottage').waitFor({ timeout: 30000 })
  const day = Math.floor((await save()).living.t / 1440)
  await press(page.getByRole('button', { name: 'Rest and restock' }))
  await page.locator('#notice', { hasText: /slept until 06:00/ }).waitFor()
  const rested = (await save()).living
  // The valley is awake again as soon as the card closes, and a change waiting to be saved (a clock blown on the
  // way to the cottage, say) may be written a moment later. The notice above is the proof of 06:00 exactly. The
  // save is allowed the minute that may have passed since.
  const woke = rested.t % 1440
  assert.ok(woke >= 360 && woke <= 361, `resting moves the clock to 06:00, got minute ${woke}`)
  assert.equal(Math.floor(rested.t / 1440), day + 1, 'on the next morning')
  assert.match(clockText(rested.t), /^06:0[01]$/)
  await page.waitForFunction(() => /06:0\d/.test(document.querySelector('#hud .dial canvas')?.getAttribute('aria-label') ?? ''))

  // ---- reload keeps readings ----
  const kept = (await save()).living
  await reload()
  await page.locator('#hud .dial').waitFor()
  const reloaded = (await save()).living
  assert.deepEqual(reloaded.readings, kept.readings)
  assert.deepEqual(reloaded.known, kept.known)
  assert.equal(reloaded.seed, kept.seed)
  // The world clock runs one minute a second, so a tick can land between reading the save and the reload.
  assert.ok(reloaded.t >= kept.t && reloaded.t - kept.t <= 3, 'the clock is where it was left')
  await press(page.locator('#hud .book-link'))
  await page.locator('.paper.fieldbook').waitFor()
  await press(page.locator('#fb-tab-readings'))
  assert.match(await page.locator('.fb-log').innerText(), new RegExp(tree.tree.height.toFixed(1).replace('.', '\\.')))
  const finalSave = await save()
  await page.context().close()

  // ---- the alpha field book: four tabs, the Guide holds only what was found, Reactions opens ----
  const alpha = await open(finalSave, '#fieldbook')
  await alpha.locator('.paper.fieldbook').waitFor()
  const tabNames = await alpha.locator('.fb-tabs [role="tab"]').evaluateAll((els) => els.map((e) => e.firstChild.textContent.trim()))
  assert.deepEqual(tabNames, ['Sketches', 'Patterns', 'Guide', 'Reactions'], 'the alpha book shows four tabs')
  await tools(alpha).press(alpha.locator('#fb-tab-guide'))
  await alpha.locator('.fb-tile:not(.unknown)').first().waitFor()
  const guideText = await alpha.locator('.fb-page').innerText()
  assert.match(guideText, commonName)
  assert.match(guideText, /\d+ kinds? named/)
  assert.doesNotMatch(guideText, /\d+ of \d+/, 'no N of M counter')
  assert.match(guideText, /\d+ kinds out here\./, 'the kinds not found are one line')
  assert.doesNotMatch(guideText, /Undefined/)
  // A reading is not lost: the page of the kind it was taken on keeps the child's own number.
  await tools(alpha).press(alpha.locator('.fb-tile:not(.unknown)', { hasText: commonName }).first())
  const mine = alpha.locator('.fb-mine')
  await mine.waitFor()
  assert.match(await mine.innerText(), /What you found out/)
  assert.match(await mine.innerText(), /\d m\b/, 'the height is on its page')
  await tools(alpha).press(alpha.locator('#fb-tab-reactions'))
  // Reactions opens; with none found yet it holds one line, not a wall of grey slots.
  await alpha.locator('.fb-page .fb-lead').first().waitFor()
  assert.equal(await alpha.locator('.rx-card.faint').count(), 0, 'no shadows of reactions not found')
  await alpha.context().close()

  // ---- a save from before this feature loads cleanly ----
  // As it was before the Curious Valley and before the living world: Spriglet on the team, no curiosity data.
  const old = JSON.parse(JSON.stringify(start))
  delete old.living
  delete old.curiosity
  delete old.findKit
  old.team = [{ id: 'pip', level: 5, mastery: 0, hp: 33, xp: 0, battles: 0 }]
  assert.equal(old.living, undefined)
  const legacy = await open(old)
  const legacySave = await tools(legacy).save()
  assert.ok(legacySave.living, 'a save without a living world is given one')
  assert.deepEqual(legacySave.living.readings, [])
  assert.deepEqual(legacySave.position, old.position, 'the rest of the old save is untouched')
  assert.deepEqual(legacySave.team, old.team, 'the old save keeps its team')
  assert.equal(legacySave.curiosity.emerged.pip, 0, 'and its team species count as emerged')
  await legacy.locator('#notice', { hasText: 'Tap a tree or rock to look closer' }).waitFor()
  await legacy.context().close()

  assert.deepEqual(errors, [], 'no page errors')
  console.log(`Passed: living world, first examine, height with a retry, leaf key, field book, sky, rest, reload and old save (${mobile ? 'mobile' : 'desktop'}).`)
} finally {
  await browser.close()
}
