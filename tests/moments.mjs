// Kin moments in the valley, through the real interface: each playtest preset (fire, flood, frost, calm-hot, calm-fog,
// calm-mud, calm-fright) starts a moment beside the player. Checks that there is no ring and nothing big on the main
// screen (no element taller than 12% of the viewport, except the noticing card and the end card), that the player can
// walk and send commands (Q, F, 1), open a noticing puzzle with E, answer it and read the reason, run the moment to its
// end with the dev hook, and that the end card and the save are right. Also that a brewing valley event starts when the
// player walks to it. Needs the Vite dev server (window.edumonDev, window.edumonWorld).
// BASE_URL defaults to http://127.0.0.1:5173/valley/. MOBILE=1 uses touch and a 375x667 screen. SHOTS=<dir> saves screenshots.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/\/+$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const only = process.env.ONLY
const viewport = mobile ? { width: 375, height: 667 } : { width: 1280, height: 800 }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const presets = ['fire', 'flood', 'frost', 'calm-hot', 'calm-fog', 'calm-mud', 'calm-fright'].filter((p) => !only || only.split(',').includes(p))
const tag = mobile ? 'mobile' : 'desktop'

const browser = await chromium.launch()
const errors = []
const asked = []
try {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile })
  for (const id of presets) {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(id + ' pageerror: ' + e.message))
    page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push(id + ' console: ' + m.text()))
    page.setDefaultTimeout(8000)
    const shot = async (name) => shots && (await page.screenshot({ path: `${shots}/${name}-${tag}.png` }))
    const state = () => page.evaluate(() => window.edumonDev.moments.state())
    await page.goto(`${BASE}/#playtest=${id}`)
    if (['fire', 'flood', 'frost'].includes(id)) {
      // An event link starts the player a short walk away: the event is brewing, the sign is up and the arrow is on.
      await page.locator('.valley-arrow:not([hidden])').waitFor()
      assert.ok(await page.evaluate(() => typeof window.edumonDev === 'object'), 'this needs a dev build (npm run dev)')
      const link = await page.evaluate(() => {
        const d = window.edumonDev
        const p = d.moments.state().pending
        return { pending: p, hero: { ...d.g.position }, active: d.moments.state().active, arrow: document.querySelector('.valley-arrow').textContent }
      })
      assert.equal(link.active, false, id + ': the moment is not on yet')
      assert.equal(link.pending?.kind, id, id + ': the event is brewing')
      const away = Math.hypot(link.hero.x - link.pending.at.x, link.hero.y - link.pending.at.y)
      assert.ok(away > 250 && away < 480, id + ': the player starts about 350 units away: ' + away)
      assert.ok(Math.hypot(link.pending.at.x + 155, link.pending.at.y + 61) > 600, id + ': the event is far from home')
      assert.match(link.arrow, /\d+ m$/, id + ': the arrow gives metres: ' + link.arrow)
      assert.match(link.pending.line, /Look (north|south|east|west)/, id + ': the line has a compass word')
      // The arrow stays on the screen and off the HUD while the player walks toward it.
      const box = await page.locator('.valley-arrow').boundingBox()
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height, id + ': the arrow is wholly on screen')
      // A child can read it: 16 px on a desktop, 14 px on a phone, with a picture beside the words.
      const chip = await page.evaluate(() => ({ px: parseFloat(getComputedStyle(document.querySelector('.valley-arrow span')).fontSize), icon: !!document.querySelector('.valley-arrow b svg') }))
      assert.ok(chip.px >= (mobile ? 14 : 16), id + ': the arrow text is ' + chip.px + ' px')
      assert.ok(chip.icon, id + ': the arrow has a picture')
      // Walk in (a jump to the place): the moment starts there.
      await page.evaluate((at) => Object.assign(window.edumonDev.g.position, { x: at.x + 30, y: at.y + 30 }), link.pending.at)
    }
    await page.locator('.km-hud:not([hidden])').waitFor()
    assert.ok(await page.evaluate(() => typeof window.edumonDev === 'object'), 'this needs a dev build (npm run dev)')
    await wait(1200)
    let s = await state()
    assert.equal(s.active, true, id + ': a moment is on')
    assert.equal(s.kind, id.startsWith('calm') ? 'calm' : id, id + ': the right kind')
    assert.equal(s.units.filter((u) => u.side === 'ally').length, 3, id + ': three kin out')

    // No ring, and nothing big on the main screen.
    const ring = await page.evaluate(() => ({ active: window.edumonDev.battle.scene.active, hud: !document.querySelector('.cb-hud') || document.querySelector('.cb-hud').hidden }))
    assert.equal(ring.active, false, id + ': no ring')
    assert.equal(ring.hud, true, id + ': no battle panel')
    const bigOnes = () =>
      page.evaluate(() => {
        const limit = innerHeight * 0.12
        const out = []
        for (const el of document.querySelectorAll('body *')) {
          if (el.closest('.km-ask, .km-end') || el.tagName === 'CANVAS' || el.matches('main, #hud, #stage, #overlay, .km-hud, .km-top, script, style, link')) continue
          const cs = getComputedStyle(el)
          if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue
          const r = el.getBoundingClientRect()
          if (r.width > 0 && r.height > limit) out.push(el.className + ' ' + el.tagName + ' ' + Math.round(r.height))
        }
        return out
      })
    assert.deepEqual(await bigOnes(), [], id + ': nothing taller than 12% of the screen')
    // The strip stays small: under about 10% of the screen.
    const strip = await page.locator('.km-strip').boundingBox()
    assert.ok(strip.height <= viewport.height * 0.1, id + ': the command strip is under 10% of the screen ' + strip.height)
    assert.ok(strip.width <= viewport.width, id + ': the strip fits across the screen')
    // Names are shown whole, and the words a child reads are not small (16 px on a desktop, 14 px on a phone).
    const names = await page.evaluate(() =>
      [...document.querySelectorAll('.km-card')].map((c) => {
        const b = c.querySelector('.km-info b')
        const r = document.createRange()
        r.selectNodeContents(b)
        return { text: b.textContent, cut: r.getBoundingClientRect().right > c.getBoundingClientRect().right - 2, ell: b.scrollWidth > b.clientWidth + 1 }
      }),
    )
    for (const n of names) assert.ok(!n.cut && !n.ell, id + ': the name ' + n.text + ' is shown whole')
    const smallest = mobile ? 14 : 16
    const small = await page.evaluate((min) => {
      const out = []
      for (const el of document.querySelectorAll('.km-goal, .km-goal *, .km-toast, .km-info b')) {
        if (el.closest('[hidden]') || !el.textContent.trim()) continue
        const px = parseFloat(getComputedStyle(el).fontSize)
        if (px < min) out.push(el.className + ' ' + px)
      }
      return out
    }, smallest)
    assert.deepEqual(small, [], id + ': HUD text is at least ' + smallest + ' px')
    const goal = await page.locator('.km-goal').innerText()
    assert.match(goal, /Calm \d+%|Orchard safe|Beehives safe|Beds dry|Nests dry|Seedlings \d of \d|Cuttings \d of \d/, id + ': a goal line: ' + goal)
    if (id === 'frost') {
      // The night is dark, but a lantern lights the hero: the middle of the screen is clearly brighter than the edge.
      const lum = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        const x = c.getContext('2d')
        const avg = (cx, cy) => {
          const d = x.getImageData(cx - 30, cy - 30, 60, 60).data
          let t = 0
          for (let i = 0; i < d.length; i += 4) t += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]
          return t / (d.length / 4)
        }
        return { mid: avg(c.width / 2, c.height / 2), edge: avg(60, 60) }
      })
      assert.ok(lum.mid > lum.edge * 1.15, id + ': the lantern lights the hero ' + JSON.stringify(lum))
    }
    if (id === 'calm-hot' || id === 'fire') await shot(id)
    else if (id === 'flood' || id === 'frost') await shot(id)

    // Walk with the usual keys.
    const hero = () => page.evaluate(() => ({ ...window.edumonWorld.stage.hero }))
    const h0 = await hero()
    let walked = 0
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      const a = await hero()
      await page.keyboard.down(key)
      await wait(450)
      await page.keyboard.up(key)
      const b = await hero()
      walked = Math.max(walked, Math.hypot(b.x - a.x, b.y - a.y))
      if (walked > 20) break
    }
    assert.ok(walked > 20, id + ': the player walks during a moment (moved ' + walked + ' from ' + JSON.stringify(h0) + ')')

    // Commands: 1 picks a kin, Q brings them, F gathers them.
    await page.keyboard.press('1')
    await wait(350)
    s = await state()
    assert.equal(s.picked.length, 1, id + ': 1 picks a kin')
    await page.keyboard.press('1')
    await wait(350)
    await page.keyboard.press('q')
    await wait(200)
    s = await state()
    assert.ok(s.units.filter((u) => u.side === 'ally').some((u) => u.plan === 'come' || u.plan === 'idle'), id + ': Q sends them')
    await page.keyboard.press('f')
    await wait(250)
    s = await state()
    assert.ok(s.units.filter((u) => u.side === 'ally').every((u) => u.plan === 'focus'), id + ': F gathers everyone')
    // The strip's buttons work by tap or click too, and Space pauses.
    await page.keyboard.press(' ')
    await wait(200)
    assert.equal((await state()).paused, true, id + ': Space pauses')
    const frozen = (await state()).time
    await wait(500)
    assert.equal((await state()).time, frozen, id + ': nothing moves while paused')
    await page.keyboard.press(' ')

    // Noticing: E opens a puzzle when there is something in reach (a puddle, the river, plants, frost...).
    await page.evaluate(() => window.edumonDev.moments.run(0))
    s = await state()
    if (s.near > 0) {
      assert.ok(await page.locator('.km-btn.hot').count(), id + ': the E button lights when something is in reach')
      await page.keyboard.press('e')
      await wait(500)
      s = await state()
      assert.equal(s.puzzle, true, id + ': E opens a puzzle')
      asked.push(id)
      assert.equal(await page.locator('.km-ask').isVisible(), true)
      const card = await page.locator('.km-ask').boundingBox()
      assert.ok(card.y > viewport.height * 0.45, id + ': the card sits in the lower part')
      if (mobile) assert.ok(card.height <= viewport.height * 0.34, id + ': the card is compact ' + card.height)
      // It does not cover the kin it is about or the feature.
      await wait(400)
      const over = await page.evaluate(() => {
        const m = window.edumonDev.moments.moment
        const w = window.edumonWorld
        const card = document.querySelector('.km-ask').getBoundingClientRect()
        const pts = [m.puzzle.feature.at]
        if (m.puzzle.dash) pts.push(m.units.find((u) => u.key === m.puzzle.dash.who).pos)
        for (const u of m.units) pts.push(u.pos)
        return pts
          .map((p) => w.toScreen(p))
          .filter((q) => q.x > card.left && q.x < card.right && q.y > card.top && q.y < card.bottom)
          .length
      })
      assert.equal(over, 0, id + ': the card covers neither the kin nor the feature')
      if (id === 'calm-hot') await shot('noticing')
      // While it is open the moment runs slowly.
      const t0 = (await state()).time
      await wait(1000)
      const dt = (await state()).time - t0
      assert.ok(dt < 0.4, id + ': slowed to a quarter speed while the card is open: ' + dt)
      // Answer it right, step by step.
      for (let step = 0; step < 3; step++) {
        const right = await page.evaluate(() => {
          const p = window.edumonDev.moments.moment?.puzzle
          return p ? { ids: p.right[p.step].split(','), opts: p.steps[p.step].options.map((o) => o.id) } : null
        })
        if (!right) break
        const index = right.opts.findIndex((o) => right.ids.includes(o))
        await page.keyboard.press(String(index + 1))
        await wait(250)
      }
      s = await state()
      assert.equal(s.puzzle, false, id + ': the puzzle is done')
      assert.match(s.reason ?? '', /^Yes!/, id + ': the reason is shown: ' + s.reason)
      assert.equal(await page.locator('.km-ask.reason').isVisible(), true, id + ': the reason card is up')
      await wait(3800)
      assert.equal(await page.locator('.km-ask').isVisible(), false, id + ': the reason goes after about three seconds')
    }

    // Run to the end with the kin deciding for themselves; the end card and the save.
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1')).team.map((m) => m.xp))
    await page.evaluate(() => window.edumonDev.finishMoment())
    await page.locator('.km-end').waitFor({ state: 'visible' })
    s = await state()
    assert.equal(s.ended, true, id + ': the end card is up')
    const card = await page.locator('.km-end').innerText()
    assert.ok(card.length > 20 && /Done/.test(card), id + ': the end card says what was saved: ' + card.replace(/\n/g, ' / '))
    if (id === 'calm-hot') await shot('end')
    else if (!shots) void 0
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1')))
    assert.equal(saved.moment, undefined, id + ': the finished moment is not kept in the save')
    const won = s.over === 'won'
    if (id.startsWith('calm') && won) {
      const wild = { 'calm-hot': 'ember', 'calm-fog': 'volt', 'calm-mud': 'dew', 'calm-fright': 'volt' }[id]
      assert.ok((saved.calmed ?? []).includes(wild), id + ': the calmed kin is in the Kin book')
      assert.match(card, /calm and trusts you/)
    }
    if (won) assert.ok(saved.team.some((m, i) => m.xp !== before[i] || m.level > 8), id + ': the team gained xp')
    for (const r of saved.reactions ?? []) assert.equal(typeof r, 'string')
    // E (or Enter, or a tap) closes the card and the moment is over.
    if (mobile) await page.locator('.km-done').tap()
    else await page.keyboard.press('e')
    await wait(400)
    assert.equal((await state()).active, false, id + ': the end card closes')
    assert.equal(await page.locator('.km-hud').isHidden(), true)
    assert.equal(await page.evaluate(() => document.body.classList.contains('in-moment')), false)
    await page.close()
  }

  // A valley event that is brewing starts when the player walks to it.
  if (!only) {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('brew pageerror: ' + e.message))
    await page.goto(`${BASE}/#t=123260&seed=7`)
    await skipCreator(page)
    await page.locator('#hud .dial').waitFor()
    const r = await page.evaluate(async () => {
      const game = await import('/src/game.ts')
      const d = window.edumonDev
      d.g.team = ['dew', 'stone', 'pip'].map((id) => {
        const m = game.companion(id)
        m.mastery = 3
        return m
      })
      d.g.lead = 'dew'
      d.g.position.x = 0
      d.g.position.y = 0
      const valley = await import('/src/field/valley.ts')
      const at = valley.eventSpot(d.g, 'fire')
      d.moments.setBrewing({ kind: 'fire', at, line: 'Smoke on the wind, over the heath. Look west.', from: d.g.living.t, until: d.g.living.t + 240 })
      return { at }
    })
    await wait(800)
    assert.equal((await page.evaluate(() => window.edumonDev.moments.state())).active, false, 'a brewing event waits for the player')
    await page.evaluate((at) => Object.assign(window.edumonDev.g.position, { x: at.x, y: at.y }), r.at)
    await wait(1200)
    const s = await page.evaluate(() => window.edumonDev.moments.state())
    assert.equal(s.active, true, 'walking to the smoke starts the fire moment')
    assert.equal(s.kind, 'fire')
    await page.close()
  }
  // The dev hook still starts a moment at once, at the event's own place.
  if (!only) {
    const fresh = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile })
    const page = await fresh.newPage()
    page.on('pageerror', (e) => errors.push('hook pageerror: ' + e.message))
    await page.goto(`${BASE}/#t=123260&seed=7`)
    await skipCreator(page)
    await page.locator('#hud .dial').waitFor()
    const said = await page.evaluate(async () => {
      const game = await import('/src/game.ts')
      const d = window.edumonDev
      d.g.team = ['dew', 'stone', 'pip'].map((id) => {
        const m = game.companion(id)
        m.mastery = 3
        return m
      })
      d.g.lead = 'dew'
      return d.moment('fire')
    })
    assert.equal(said, '', 'edumonDev.moment(fire) starts the fire')
    const s = await page.evaluate(() => window.edumonDev.moments.state())
    assert.equal(s.active, true)
    assert.equal(s.kind, 'fire')
    await fresh.close()
  }
  assert.ok(asked.length >= Math.min(4, presets.length), 'puzzles opened in: ' + asked.join(', '))
  console.log('moments ok in', BASE, tag, '(puzzle answered in ' + asked.join(', ') + ')')
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
