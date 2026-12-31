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
const shot0 = async (page, name) => shots && (await page.screenshot({ path: `${shots}/${name}-${tag}.png` }))

const browser = await chromium.launch()
const errors = []
const asked = []
const explained = []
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
      // On a screen this short the arrow waits until the line that says the same in words has been read (docs/play.md).
      if (mobile) await page.locator('#notice', { hasText: /Look (north|south|east|west)/ }).waitFor()
      await page.locator('.valley-arrow:not([hidden])').waitFor({ timeout: 12000 })
      if (mobile) assert.equal(await page.locator('#notice').textContent(), '', id + ': the arrow does not lie over the line')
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
      // It stays wholly on the screen when the window gets a little narrower, or wider again.
      if (!mobile) {
        for (const less of [38, 18, 0]) {
          await page.setViewportSize({ width: viewport.width - less, height: viewport.height - less })
          await wait(600)
          const b = await page.locator('.valley-arrow').boundingBox()
          assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= viewport.width - less && b.y + b.height <= viewport.height - less, `${id}: ${less} px less, and the arrow is cut off: ${JSON.stringify(b)}`)
        }
      }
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
          if (el.closest('.km-ask, .km-end') || el.tagName === 'CANVAS' || el.matches('main, #hud, #stage, #overlay, #celebrate-layer, .km-hud, .km-top, script, style, link')) continue
          const cs = getComputedStyle(el)
          if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue
          const r = el.getBoundingClientRect()
          if (r.width > 0 && r.height > limit) out.push(el.className + ' ' + el.tagName + ' ' + Math.round(r.height))
        }
        return out
      })
    assert.deepEqual(await bigOnes(), [], id + ': nothing taller than 12% of the screen')
    assert.equal(await page.locator('.km-leave').isVisible(), true, id + ': a Leave button is on screen')
    const leaveBox = await page.locator('.km-leave').boundingBox()
    assert.ok(leaveBox.width >= 44 && leaveBox.height >= 44, id + ': Leave is a big enough target')
    // The strip stays small: under about 10% of the screen.
    // (It is only on screen while a control is being taught or after the player first acts; checked again below.)
    const strip = await page.locator('.km-strip').boundingBox()
    if (strip) {
      assert.ok(strip.height <= viewport.height * 0.1, id + ': the command strip is under 10% of the screen ' + strip.height)
      assert.ok(strip.width <= viewport.width, id + ': the strip fits across the screen')
    }
    if (mobile) {
      assert.equal(await page.locator('.km-btn kbd, .km-card i').count(), 0, id + ': no key badges on a phone')
    }
    if (mobile) {
      const short = await page.evaluate(() => [...document.querySelectorAll('.km-card')].map((c) => c.getBoundingClientRect().height).filter((h) => h < 44))
      assert.deepEqual(short, [], id + ': a kin\'s card is 44 px high for a thumb')
    }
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
    // Two rounds: flames now send the hero back a step, so in a fire the first way tried can be the way out of them.
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      const a = await hero()
      await page.keyboard.down(key)
      // Held until the hero has got somewhere, not for a set time: legs take a moment to get going, and a busy
      // machine draws few pictures in half a second. A way that is blocked is given up after a while.
      await page
        .waitForFunction((a) => Math.hypot(window.edumonWorld.stage.hero.x - a.x, window.edumonWorld.stage.hero.y - a.y) > 22, a, { timeout: 2500 })
        .catch(() => {})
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
    assert.equal(s.acted, true, id + ': the player has acted')
    assert.equal(await page.locator('.km-strip').isVisible(), true, id + ': the strip is there once the player acts')
    assert.equal(s.picked.length, 1, id + ': 1 picks a kin')
    // The same key again sends it to where the player stands (before, it only let go of the kin and sent nobody
    // anywhere). Escape lets go.
    const goes = s.units.filter((u) => u.side === 'ally')[0].key
    await page.keyboard.press('1')
    // (Read from what the moment tells the screen: a kin that is already beside the player arrives in one tick.)
    await page.waitForFunction((k) => window.edumonDev.moments.state().lastSent?.who === k, goes, { timeout: 4000 })
    // In a fire or a flood the flames or the water may have closed the way, and then the kin says so instead.
    if (id !== 'fire' && id !== 'flood') assert.equal((await state()).lastSent.ok, true, id + ': it can go there')
    assert.equal((await state()).picked.length, 0, id + ': a sent kin is let go of')
    await page.keyboard.press('2')
    await wait(200)
    assert.equal((await state()).picked.length, 1)
    if (id === 'fire') await shot('picked-' + id)
    await page.keyboard.press('Escape')
    await wait(200)
    assert.equal((await state()).picked.length, 0, id + ': Escape lets go')
    // The lead kin is out in the moment, so it does not also follow the hero.
    assert.ok(await page.evaluate(() => window.edumonDev.moments.hides(window.edumonDev.g.lead)), id + ': the lead kin is in one place only')
    await page.keyboard.press('q')
    await wait(200)
    s = await state()
    assert.ok(s.units.filter((u) => u.side === 'ally').some((u) => u.plan === 'come' || u.plan === 'idle'), id + ': Q sends them')
    // (A move can end in the quarter second before the state is read again, so who was busy is read before the key too.)
    const midMove = (await state()).units.filter((u) => u.busy).map((u) => u.key)
    await page.keyboard.press('f')
    await wait(250)
    s = await state()
    // A kin in the middle of a move, or on its way to a place it was sent to, finishes that first.
    const gathered = s.units.filter((u) => u.side === 'ally')
    assert.ok(gathered.every((u) => u.plan === 'focus' || u.busy || midMove.includes(u.key) || u.who === 'sent') && gathered.some((u) => u.plan === 'focus'), id + ': F gathers everyone who is free ' + JSON.stringify({ midMove, gathered }))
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
      if (!mobile) assert.ok(await page.locator('.km-btn.hot').count(), id + ': the E button lights when something is in reach')
      await page.keyboard.press('e')
      await wait(500)
      s = await state()
      assert.equal(s.puzzle, true, id + ': E opens a puzzle')
      asked.push(id)
      assert.equal(await page.locator('.km-ask').isVisible(), true)
      const card = await page.locator('.km-ask').boundingBox()
      assert.ok(card.y > viewport.height * 0.45, id + ': the card sits in the lower part')
      if (mobile) assert.ok(card.height <= viewport.height * 0.46, id + ': the card is compact ' + card.height)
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

    // Run to the end with the kin deciding for themselves; then the kin asks "Why did that work?" (after a win and when the
    // team caused something that explains it), and then the end card and the save.
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1')).team.map((m) => m.xp))
    await page.evaluate(() => window.edumonDev.finishMoment())
    await page.locator('.km-end:not([hidden]), .km-ask.explain:not([hidden])').first().waitFor({ state: 'visible', timeout: 12000 })
    s = await state()
    assert.equal(s.ended, true, id + ': the moment is over')
    const won = s.over === 'won'
    if (s.explain?.reflect) {
      // A lost event: a gentle look ahead instead of "Why did that work?" (its own check is further down).
      assert.equal(won, false, id + ': the look ahead only comes after a lost event')
      if (mobile) await page.locator('.km-ask.explain .km-opt').first().tap()
      else await page.keyboard.press('1')
      await page.locator('.km-end').waitFor({ state: 'visible', timeout: 6000 })
    } else if (s.explain) {
      explained.push(id)
      assert.equal(won, true, id + ': the kin only asks after a win')
      const ask = (await page.locator('.km-ask.explain').innerText()).replace(/\s+/g, ' ')
      assert.match(ask, /tilts its head/, id + ': ' + ask)
      assert.match(ask, /Why did that work\?/)
      assert.ok(s.explain.options >= 2 && s.explain.options <= 3, id + ': two or three ideas')
      assert.equal(await page.locator('.km-end').isVisible(), false, id + ': the end card waits for the answer')
      assert.equal(await page.locator('.km-ask.explain .km-opt').count(), s.explain.options)
      if (mobile) {
        const rows = await page.evaluate(() => [...document.querySelectorAll('.km-ask.explain .km-opt')].map((b) => { const r = b.getBoundingClientRect(); return { h: r.height, px: parseFloat(getComputedStyle(b).fontSize), w: r.width } }))
        for (const r of rows) assert.ok(r.h >= 47.5 && r.px >= 14 && r.w >= viewport.width * 0.8, id + ': answer rows are full width and big ' + JSON.stringify(r))
      }
      if (id === 'calm-hot' || id === 'fire') await shot('explain-' + id)
      // A wrong idea: the kin tries it and points back at what was seen; the child picks again.
      const wrongAt = [0, 1, 2].filter((i) => i < s.explain.options && i !== s.explain.rightIndex)[0]
      const wrongText = (await page.locator('.km-ask.explain .km-opt').nth(wrongAt).innerText()).replace(/^\d\s*/, '').trim()
      if (mobile) await page.locator('.km-ask.explain .km-opt').nth(wrongAt).tap()
      else await page.keyboard.press(String(wrongAt + 1))
      await wait(250)
      const hint = (await page.locator('.km-ask.explain .km-hint').innerText()).replace(/\s+/g, ' ')
      // The kin really does run to where it happened, when that is on the screen, so the line says so (it used to claim
      // that it "tried that idea" while standing still).
      assert.match(hint, /(runs to look|thinks back)\. .{12,}/, id + ': a counter-line: ' + hint)
      assert.equal(await page.locator('.km-ask.explain .km-opt[disabled]').count(), 1, id + ': the wrong idea is greyed out')
      assert.equal((await state()).explain.done, false, id + ': still asking')
      assert.equal(await page.evaluate(() => (window.edumonDev.g.explained ?? []).length), 0, id + ': nothing is written down for a wrong idea')
      if (id === 'calm-hot' || id === 'fire') await shot('explain-wrong-' + id)
      // The right idea: the kin gets it, an entry is saved in the child's words, and the card shows what it learned.
      const rightText = (await page.locator('.km-ask.explain .km-opt').nth(s.explain.rightIndex).innerText()).replace(/^\d\s*/, '').trim()
      if (mobile) await page.locator('.km-ask.explain .km-opt').nth(s.explain.rightIndex).tap()
      else await page.keyboard.press(String(s.explain.rightIndex + 1))
      await wait(300)
      assert.equal((await state()).explain.done, true, id + ': the kin gets it')
      assert.match(await page.locator('.km-ask').innerText(), /gets it!/)
      const ex = await page.evaluate(() => window.edumonDev.g.explained)
      assert.equal(ex.length, 1, id + ': one thing explained')
      assert.equal(ex[0].line, rightText, id + ': the line is the child\'s pick')
      assert.equal(ex[0].kin, s.explain.kin)
      assert.equal(ex[0].id, s.explain.reaction)
      assert.equal(typeof ex[0].t, 'number')
      assert.notEqual(ex[0].line, wrongText)
      if (id === 'calm-hot' || id === 'fire') await shot('explain-gets-it-' + id)
      await page.locator('.km-end').waitFor({ state: 'visible', timeout: 6000 })
      const learned = (await page.locator('.km-end .km-learned').innerText()).replace(/\s+/g, ' ')
      assert.match(learned, /learned:/, id + ': ' + learned)
      assert.ok(learned.includes(rightText), id + ': the card shows the line the child picked')
      assert.equal(await page.locator('.km-end .km-learned img').count(), 1, id + ': the kin has a learned icon')
      const iconOk = await page.evaluate(() => { const i = document.querySelector('.km-end .km-learned img'); return i.complete && i.naturalWidth > 0 })
      assert.equal(iconOk, true, id + ': the learned icon is drawn')
    } else {
      await page.locator('.km-end').waitFor({ state: 'visible', timeout: 6000 })
    }
    const card = await page.locator('.km-end').innerText()
    assert.ok(card.length > 20 && /Done/.test(card), id + ': the end card says what was saved: ' + card.replace(/\n/g, ' / '))
    assert.doesNotMatch(card, /xp/i, id + ': no xp on the card')
    assert.doesNotMatch(card, /\b(rainOut|wetStops|floodRuns|rockHeat|freezeHeat)\b/, id + ': no raw ids on the card')
    if (mobile) assert.equal(await page.locator('.km-done kbd').count(), 0, id + ': Done has no E badge on a phone')
    if (id === 'calm-hot') await shot('end')
    else if (id === 'fire' || id === 'frost' || id === 'flood') await shot('end-' + id)
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('edumon.playtest.v1')))
    assert.equal(saved.moment, undefined, id + ': the finished moment is not kept in the save')
    if (id.startsWith('calm') && won) {
      const wild = { 'calm-hot': 'ember', 'calm-fog': 'volt', 'calm-mud': 'dew', 'calm-fright': 'volt' }[id]
      assert.ok((saved.calmed ?? []).includes(wild), id + ': the calmed kin is in the Kin book')
      assert.match(card, /calm and trusts you/)
    }
    if (won) assert.ok(saved.team.some((m, i) => m.xp !== before[i] || m.level > 8), id + ': the team gained xp')
    for (const r of saved.reactions ?? []) assert.equal(typeof r, 'string')
    for (const e of saved.explained ?? []) assert.ok(typeof e.kin === 'string' && typeof e.id === 'string' && typeof e.line === 'string' && typeof e.t === 'number')
    // E (or Enter, or a tap) closes the card and the moment is over.
    if (mobile) await page.locator('.km-done').tap()
    else await page.keyboard.press('e')
    await wait(400)
    assert.equal((await state()).active, false, id + ': the end card closes')
    assert.equal(await page.locator('.km-hud').isHidden(), true)
    assert.equal(await page.evaluate(() => document.body.classList.contains('in-moment')), false)
    // The moment fades for a breath, and then the lead kin follows on from where it stood.
    await page.waitForFunction(() => !window.edumonDev.moments.state().fading, null, { timeout: 6000 })
    assert.equal(await page.evaluate(() => window.edumonDev.moments.shown), false, id + ': nothing of the moment is left')
    // What burned or was under water stays on the ground for a while.
    if (id === 'fire' || id === 'flood') assert.equal(await page.evaluate(() => window.edumonDev.g.valley?.traces?.[0]?.kind), id, id + ': the ground remembers')
    await page.close()
  }

  // Leave ends a moment that cannot be won, honestly; the command strip waits for the player's first action.
  if (!only) {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('leave pageerror: ' + e.message))
    page.setDefaultTimeout(8000)
    const state = () => page.evaluate(() => window.edumonDev.moments.state())
    const tapOrClick = (loc) => (mobile ? loc.tap() : loc.click())
    await page.goto(`${BASE}/#playtest=calm-mud`)
    await page.locator('.km-hud:not([hidden])').waitFor()
    // The team stands in a small arc round the hero, 36 to 48 units out (a little give for the first moment of walking).
    const arc = await page.evaluate(() => {
      const m = window.edumonDev.moments.moment
      const h = window.edumonDev.g.position
      return m.units.filter((u) => u.side === 'ally').map((u) => Math.hypot(u.pos.x - h.x, u.pos.y - h.y))
    })
    assert.equal(arc.length, 3)
    for (const d of arc) assert.ok(d >= 30 && d <= 58, 'the team starts in an arc round the hero: ' + arc.map((x) => Math.round(x)))
    await wait(1000)
    // Skip tips: everything is taught, so no lesson holds the strip up. It stays away until the player does something.
    if (await page.locator('.km-skip').isVisible()) await tapOrClick(page.locator('.km-skip'))
    await wait(400)
    assert.equal(await page.locator('.km-strip').isVisible(), false, 'the strip is hidden until the player acts')
    assert.equal((await state()).acted, false)
    await page.keyboard.press('q')
    await wait(400)
    assert.equal(await page.locator('.km-strip').isVisible(), true, 'the strip shows once the player acts')
    const keys = await page.locator('.km-strip .km-btn').count()
    assert.ok(keys >= 3, 'the taught keys are shown: ' + keys)
    await shot0(page, 'leave-before')
    // Leave: the moment ends as rested, with a plain line, no question and no xp.
    await tapOrClick(page.locator('.km-leave'))
    await page.locator('.km-end').waitFor({ state: 'visible' })
    const card = (await page.locator('.km-end').innerText()).replace(/\s+/g, ' ')
    assert.match(card, /You rested/)
    assert.match(card, /You stepped away\. \w+ reached \d+% calm\./)
    assert.doesNotMatch(card, /xp|trusts you|learned/i)
    assert.equal((await state()).explain, null, 'no question after leaving')
    await shot0(page, 'leave-end')
    const gx = await page.evaluate(() => window.edumonDev.g.explained ?? [])
    assert.equal(gx.length, 0, 'nothing explained')
    if (mobile) await page.locator('.km-done').tap()
    else await page.keyboard.press('e')
    await wait(400)
    assert.equal((await state()).active, false, 'Leave works: the moment is over')
    assert.equal(await page.evaluate(() => document.body.classList.contains('in-moment')), false)
    await page.close()
  }

  // Walking out of a moment: the arrow at the screen's edge leads back to what it is about, and goes once it is in view.
  if (!only) {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('away pageerror: ' + e.message))
    page.setDefaultTimeout(8000)
    await page.goto(`${BASE}/#playtest=fire`)
    await page.locator('.valley-arrow:not([hidden])').waitFor({ timeout: 12000 })
    const at = await page.evaluate(() => window.edumonDev.moments.state().pending.at)
    const go = (p) => page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), p)
    const arrow = page.locator('.valley-arrow')
    await go({ x: at.x + 30, y: at.y + 30 })
    await page.locator('.km-hud:not([hidden])').waitFor()
    await go({ x: at.x + 700, y: at.y - 60 })
    await arrow.filter({ hasText: /^Beehives \d+ m$/ }).waitFor()
    await wait(600)
    const laps = await page.evaluate(() => {
      const a = document.querySelector('.valley-arrow').getBoundingClientRect()
      return [...document.querySelectorAll('.km-card, .km-top > :not([hidden]), .km-strip:not([hidden]) .km-btn, .km-leave')]
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top
        })
        .map((el) => el.className)
    })
    assert.deepEqual(laps, [], 'the arrow lies over none of the moment\'s own cards')
    const onLabel = await page.evaluate(() => {
      const p = window.edumonDev.moments.state().prompt
      if (!p) return false
      const w = window.edumonWorld,
        a = document.querySelector('.valley-arrow').getBoundingClientRect(),
        lo = w.toScreen({ x: p.x - p.w / 2, y: p.y - p.h / 2 }),
        hi = w.toScreen({ x: p.x + p.w / 2, y: p.y + p.h / 2 })
      return a.left < hi.x && a.right > lo.x && a.top < hi.y && a.bottom > lo.y
    })
    assert.equal(onLabel, false, 'nor over "Look closer"')
    await shot0(page, 'away')
    await go({ x: at.x + 30, y: at.y + 30 })
    await page.waitForFunction(() => document.querySelector('.valley-arrow').hidden)
    await go({ x: at.x + 700, y: at.y - 60 })
    await arrow.waitFor()
    await (mobile ? page.locator('.km-leave').tap() : page.locator('.km-leave').click())
    await page.locator('.km-end').waitFor()
    assert.equal(await arrow.isVisible(), false, 'nothing is pointed at once the moment is over')
    await page.close()
  }

  // The arrow keeps off the hero and the kin beside them (on a phone it used to lie over the new friend). On a tall
  // phone, where the arrow does not wait for the spoken line.
  if (!only) {
    const fresh = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : viewport, isMobile: mobile, hasTouch: mobile })
    const page = await fresh.newPage()
    page.on('pageerror', (e) => errors.push('friend pageerror: ' + e.message))
    await page.goto(`${BASE}/`)
    await skipCreator(page)
    await page.locator('#hud .dial').waitFor()
    await page.evaluate(async () => {
      const { join } = await import('/src/game.ts')
      const d = window.edumonDev
      join(d.g, 'pip', Math.floor(d.g.living.t))
      d.g.curiosity.emerged.pip = Math.floor(d.g.living.t)
      Object.assign(d.g.position, { x: -330, y: 0 })
      d.render()
    })
    await page.locator('.valley-arrow:not([hidden])').waitFor({ timeout: 12000 })
    // The kin on the side the arrow points to, a little way from the hero: where it was covered.
    await page.evaluate(() => {
      const d = window.edumonDev,
        w = window.edumonWorld,
        turn = Number(/rotate\((-?[\d.]+)rad\)/.exec(document.querySelector('.valley-arrow i').style.transform)[1])
      // Held there while the arrow is placed (it looks for its place a few times a second).
      const at = { x: d.g.position.x + 44 * Math.cos(turn), y: d.g.position.y + 44 * Math.sin(turn) }
      const hold = () => d.g.moment || (w.placePartner(at), requestAnimationFrame(hold))
      hold()
    })
    await wait(500)
    assert.equal(await page.locator('.valley-arrow').isVisible(), true)
    const lap = await page.evaluate(() => {
      const w = window.edumonWorld,
        a = document.querySelector('.valley-arrow').getBoundingClientRect(),
        k = w.toScreen({ x: 1, y: 0 }).x - w.toScreen({ x: 0, y: 0 }).x
      return [w.partnerAt(), window.edumonDev.g.position].filter((p) => {
        const s = w.toScreen(p)
        return a.left < s.x + 16 * k && a.right > s.x - 16 * k && a.top < s.y && a.bottom > s.y - 34 * k
      }).length
    })
    await shot0(page, 'friend')
    assert.equal(lap, 0, 'the arrow lies over neither the hero nor the new friend')

    // The high water with that one kin: "Look closer" keeps off the child and off the nests they are here for.
    await page.evaluate(() => window.edumonDev.moment('flood'))
    let seen = 0
    for (let i = 0; i < 12; i++) {
      await wait(400)
      const over = await page.evaluate(() => {
        const d = window.edumonDev,
          p = d.moments.state().prompt
        if (!p) return null
        const on = (at, half, up) => Math.abs(at.x - p.x) < p.w / 2 + half && p.y + p.h / 2 > at.y - up && p.y - p.h / 2 < at.y
        return { hero: on(d.g.position, 10, 36), nests: on(d.moments.moment.goal.areas[0].at, 8, 26), p, at: { ...d.g.position } }
      })
      if (!over) continue
      seen++
      if (i === 5) await shot0(page, 'flood-label')
      assert.ok(!over.hero && !over.nests, 'the label covers neither: ' + JSON.stringify(over))
    }
    assert.ok(seen > 3, 'the label was there to look at: ' + seen)
    await fresh.close()
  }

  // A valley event that ends lost still gets a gentle look ahead: "What could we try next time?", ideas tied to the
  // event's own reactions, no blame, no numbers, nothing written down as understood. Not for a calm.
  if (!only) {
    for (const id of ['fire', 'flood', 'frost']) {
      const page = await context.newPage()
      page.on('pageerror', (e) => errors.push('lost ' + id + ' pageerror: ' + e.message))
      page.setDefaultTimeout(8000)
      const state = () => page.evaluate(() => window.edumonDev.moments.state())
      await page.goto(`${BASE}/#playtest=${id}`)
      // The line comes first on a phone this short, then the arrow.
      await page.locator('.valley-arrow:not([hidden])').waitFor({ timeout: 12000 })
      const at = await page.evaluate(() => window.edumonDev.moments.state().pending.at)
      await page.evaluate((at) => Object.assign(window.edumonDev.g.position, { x: at.x + 30, y: at.y + 30 }), at)
      await page.locator('.km-hud:not([hidden])').waitFor()
      await page.evaluate(() => {
        window.edumonDev.moments.moment.over = 'lost'
        window.edumonDev.finishMoment()
      })
      await page.locator('.km-ask.explain:not([hidden])').waitFor({ state: 'visible', timeout: 6000 })
      const s = await state()
      assert.equal(s.explain?.reflect, true, id + ': the kin looks ahead after a lost event')
      assert.equal(s.explain.options, 3, id + ': three ideas')
      const ask = (await page.locator('.km-ask.explain').innerText()).replace(/\s+/g, ' ')
      assert.match(ask, /What could we try next time\?/, id + ': ' + ask)
      assert.doesNotMatch(ask, /\d%|\d+ ?(m|xp)\b|fail|wrong|fault|lost/i, id + ': no numbers and no blame: ' + ask)
      assert.equal(await page.locator('.km-ask.explain .km-hint').count(), 0, id + ': no hint line yet')
      if (id === 'fire') await shot0(page, 'lost-reflect')
      if (mobile) await page.locator('.km-ask.explain .km-opt').first().tap()
      else await page.keyboard.press('1')
      await page.locator('.km-end').waitFor({ state: 'visible', timeout: 6000 })
      const card = (await page.locator('.km-end').innerText()).replace(/\s+/g, ' ')
      assert.doesNotMatch(card, /learned:/, id + ': nothing is claimed as learned after a look ahead')
      assert.equal(await page.evaluate(() => (window.edumonDev.g.explained ?? []).length), 0, id + ': nothing is written down as understood')
      if (mobile) await page.locator('.km-done').tap()
      else await page.keyboard.press('e')
      await wait(300)
      assert.equal((await state()).active, false, id + ': the card closes')
      await page.close()
    }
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
  if (!only) assert.ok(explained.length >= 1, 'the kin asked "why did that work" in at least one moment: ' + explained.join(', '))
  console.log('moments ok in', BASE, tag, '(puzzle answered in ' + asked.join(', ') + '; kin asked why in ' + explained.join(', ') + ')')
} finally {
  await browser.close()
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
}
