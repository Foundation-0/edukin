// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays on a phone sized touch screen.
// SHOTS=<dir> saves pictures of the thought, the words and the answers.
//
// The companion shows the child what it has seen the wind do, from a thought to a right answer that is kept:
//   1. a kin that has just joined does nothing of the kind, and says nothing;
//   2. it wonders, in pictures, and a tap on the thought says yes;
//   3. it shakes a clock, and says how many steps the seeds came down away: the number the log measured;
//   4. it asks why. The answers are easy to hit, off the overlay, clear of the kin, and out of the way of a card;
//   5. a wrong pick writes nothing down. The right one is written down once, in what the child explained and in the
//      shows that are done;
//   6. all through it the world runs on: the overlay never opens by itself;
//   7. a reload keeps both;
//   8. the field book has the answer under the first time that asked the question;
//   9. a tap on a kin that is ready to grow starts its moment, also in the middle of a show.
//
// Forced through the dev handle: the companion, where the hero stands, the start of the wonder, and the first time that
// part 8 looks up. Everything the child does is done with the pointer and the keys.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { EXPLAINS, steps } from '../src/physics/say.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const ID = 'show-downwind'
const RIGHT = EXPLAINS[ID].choices[EXPLAINS[ID].right]

const browser = await chromium.launch()
try {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  const errors = []
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()))
  await page.addInitScript(() => {
    Math.random = () => 0.42
  })
  const ready = async () => {
    await page.locator('#hud .dial').waitFor()
    await page.waitForFunction(() => window.edumonDev?.physics && window.edumonDev.physics.state().tick > 30, null, {
      timeout: 10000,
    })
  }
  await page.goto(base)
  await skipCreator(page)
  await ready()

  const wait = (ms) => page.waitForTimeout(ms)
  const look = () =>
    page.evaluate(() => {
      const box = (el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      }
      const d = window.edumonDev
      return {
        show: d.play.state().show ?? null,
        said: document.querySelector('#kin-says').textContent,
        row: [...document.querySelectorAll('#kin-choices [data-answer]')].map((b) => ({ text: b.textContent, ...box(b) })),
        overlay: !document.querySelector('#overlay').hidden || Boolean(document.querySelector('#overlay #kin-choices')),
        tick: d.physics.state().tick,
        explained: d.g.explained ?? [],
        shown: d.g.play.shown ?? [],
      }
    })
  const shot = async (name) => shots && (await page.screenshot({ path: `${shots}/shows-${name}-${mobile ? 'phone' : 'desktop'}.png` }))
  let tick = -1
  /** Waits until `test(look())` holds. All the while no screen may open, and the world has to go on. */
  const until = async (test, ms, what) => {
    const end = Date.now() + ms
    for (;;) {
      const v = await look()
      assert.equal(v.overlay, false, `${what}: a screen opened over the world`)
      // Two looks may fall in one drawn frame, so the world is given until the end of the wait to move on.
      if (test(v) && v.tick > tick) {
        tick = v.tick
        return v
      }
      if (Date.now() > end) assert.fail(what + ': ' + JSON.stringify(v).slice(0, 700))
      await wait(50)
    }
  }
  const press = (x, y) => (mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))

  // 1. A companion, met long ago as far as the rest of the game goes. It keeps its thoughts to itself at first.
  await page.evaluate(() => {
    const d = window.edumonDev
    d.g.team = [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }]
    d.g.lead = 'pip'
    d.g.curiosity.emerged.pip = 0
    delete d.g.play.trust
    delete d.g.play.den
    d.render()
  })
  await wait(2500)
  const quiet = await look()
  assert.equal(quiet.show, null)
  assert.equal(quiet.said, '')
  assert.deepEqual(quiet.row, [])

  // The note that greets a new companion goes first: a kin does not begin to wonder under one.
  await page.waitForFunction(() => !document.querySelector('#notice').textContent, null, { timeout: 15000 })

  /**
   * Puts the hero somewhere with a ripe clock in reach, which the kin can stand beside in plain sight, and brings the
   * kin along. The nearest such place: where the hero stands already, if it will do.
   */
  const toClock = async () => {
    const spot = await page.evaluate((id) => {
      const d = window.edumonDev,
        h = d.g.position,
        home = { x: h.x, y: h.y }
      if (d.physics.show(id)) return home
      for (let r = 0; r < 900; r += 80)
        for (let a = 0; a < 12; a++) {
          const o = d.openSpot({ x: home.x + Math.cos((a / 6) * Math.PI) * r, y: home.y + Math.sin((a / 6) * Math.PI) * r })
          if (!o || Math.abs(o.x) > 1150 || Math.abs(o.y) > 850) continue
          Object.assign(h, o)
          if (d.physics.show(id)) return o
        }
      Object.assign(h, home)
      return null
    }, ID)
    if (!spot) return null
    // The hero was put there from afar. A kin that far off lets its thought go at once, so it is brought along,
    // once it is done with any seeds that a gust has just blown loose.
    await page.waitForFunction(
      () => {
        const w = window.edumonWorld,
          k = w.partnerAt(),
          h = window.edumonDev.g.position
        // It may sit down by the thing it wonders about, up to 105 from the hero (LEASH in src/play/show.ts).
        if (k && Math.hypot(k.x - h.x, k.y - h.y) <= 105) return true
        w.placePartner({ x: h.x - 26, y: h.y + 6 })
        return false
      },
      null,
      { timeout: 40000, polling: 100 },
    )
    return spot
  }

  /** Asks for the show, with the kin at hand: within 105 of the hero (LEASH in src/play/show.ts). */
  const askNear = () =>
    page.evaluate((id) => {
      const w = window.edumonWorld,
        k = w.partnerAt(),
        h = window.edumonDev.g.position
      if (!k || Math.hypot(k.x - h.x, k.y - h.y) > 105) w.placePartner({ x: h.x - 26, y: h.y + 6 })
      return window.edumonDev.physics.show(id)
    }, ID)
  const whereabouts = () =>
    page.evaluate(() => {
      const w = window.edumonWorld,
        d = window.edumonDev,
        k = w.partnerAt(),
        h = d.g.position,
        s = d.play.state()
      return { off: k && Math.round(Math.hypot(k.x - h.x, k.y - h.y)), act: s.day?.act, busy: s.day?.on, rest: s.rest?.is, holding: s.holding }
    })
  /**
   * Asks for the show until it has come to `phase`, `tap` being what the child does while there is one. It does not
   * begin while the wind that is coming would show nothing, nor without a ripe clock, and a gust may take the last one
   * in reach at any time. So when it has not begun for a while the hero goes on to the next place that will do.
   * From too far away the kin lets its thought go at once, so it is brought along: it has a day of its own, and may be
   * off somewhere.
   */
  const toPhase = async (phase, what, tap = async () => {}) => {
    let no = 0
    for (const end = Date.now() + 60000; ; await wait(100)) {
      const { show, overlay } = await look()
      if (show?.phase === phase) return
      if (Date.now() >= end) assert.fail(`${what}: ${JSON.stringify({ show, overlay, no, ...(await whereabouts()) })}`)
      if (show) {
        no = 0
        await tap()
      } else if (await askNear()) no = 0
      else if (++no >= 20) {
        no = 0
        await toClock()
      }
    }
  }

  // 2. A place for a show.
  assert.ok(await toClock(), 'there is a clock the kin can show something with')
  await toPhase('wonder', 'the kin begins to wonder')
  await until((v) => v.show?.phase === 'wonder' && v.show.id === ID, 3000, 'the kin wonders')
  await wait(1500)
  const wonder = await until((v) => v.show?.phase === 'wonder', 1000, 'the kin is still wondering')
  assert.equal(wonder.said, '', 'a thought is a picture, not words')
  await shot('wonder')
  const head = await page.evaluate((p) => window.edumonWorld.toScreen({ x: p.x, y: p.y - 13 }), (await look()).show)
  await press(head.x, head.y)
  await until((v) => v.show?.phase === 'run', 3000, 'a tap says yes')

  // 3. What it says is what it measured.
  // The kin lets nothing go where the child cannot see it. On a narrow screen the child has to walk along with it.
  let leg = ''
  const go = async (key) => {
    if (key === leg) return
    if (leg) await page.keyboard.up(leg)
    if (key) await page.keyboard.down(key)
    leg = key
  }
  for (const end = Date.now() + 15000; Date.now() < end; await wait(60)) {
    const v = await look(),
      hero = await page.evaluate(() => ({ ...window.edumonDev.g.position }))
    if (v.show?.phase !== 'run' || v.show.step > 1) break
    const dx = v.show.x - hero.x,
      dy = v.show.y - hero.y
    await go(Math.hypot(dx, dy) < 60 ? '' : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp')
  }
  await go('')
  const said = await until((v) => v.show?.phase === 'said' && v.said, 45000, 'the kin says what it saw')
  // The page's own list of things to do lies where the bubble may come up, so it makes room for the words.
  const list = () => page.evaluate(() => getComputedStyle(document.querySelector('#hud .chips')).visibility)
  assert.equal(await list(), 'hidden', 'nothing of the page lies over what the kin says')
  await wait(300)
  await shot('said')
  const far = await page.evaluate((id) => {
    const log = window.edumonDev.physics.log(),
      last = log.map((f) => f.kind === 'released' && f.tag === id).lastIndexOf(true)
    return log.slice(last).filter((f) => f.kind === 'landed' && f.tag === id).map((f) => f.far)
  }, ID)
  assert.ok(far.length > 0, 'the seeds came down')
  const mean = far.reduce((a, b) => a + b, 0) / far.length
  assert.deepEqual(said.said.match(/\d+/g), [String(steps(mean))], `"${said.said}" after ${far.map(Math.round)}`)

  // 4. Then it asks: first for a guess, which the child here only watches, and then why.
  const kinBox = async (show) => {
    const a = await page.evaluate((p) => window.edumonWorld.toScreen({ x: p.x - 10, y: p.y - 24 }), show),
      b = await page.evaluate((p) => window.edumonWorld.toScreen({ x: p.x + 10, y: p.y + 2 }), show)
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }
  }
  const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
  const asked = await until((v) => v.row.length === 3, 60000, 'three answers')
  await wait(400)
  await shot('ask')
  const view = page.viewportSize()
  for (const b of asked.row) {
    assert.ok(b.h >= 44, `an answer is ${b.h} px tall`)
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= view.width && b.y + b.h <= view.height, 'an answer is off the screen')
    assert.ok(apart(b, await kinBox(asked.show)), 'an answer covers the kin')
  }
  assert.ok(asked.row.some((b) => b.text.includes(RIGHT)))
  /** The page speaks while the question is open. The line is seen at once, on top of the question. */
  const speaks = async (what) => {
    await page.evaluate(() => window.edumonDev.say('Oak bark is rough.', 6000, 'answer'))
    await wait(500)
    const line = await page.locator('#notice').boundingBox(),
      ask = await page.locator('#kin-asks').boundingBox()
    assert.equal(await page.locator('#notice').isVisible(), true, `${what}: an open question holds back the line of the page`)
    assert.ok(line.y + line.height <= ask.y, `${what}: the line lies over the question`)
    assert.ok(line.y >= 0, `${what}: the line is off the screen`)
    await shot(`line-${what}`)
    await page.evaluate(() => document.querySelector('#notice').click())
  }
  await speaks('first')
  // What the kin measured has gone from over its head by now. A tap on the kin brings it back, and leaves the question.
  const retell = async (what) => {
    const at = await page.evaluate((p) => window.edumonWorld.toScreen({ x: p.x, y: p.y - 13 }), (await look()).show)
    await press(at.x, at.y)
    await page.waitForFunction((t) => document.querySelector('#notice').textContent.endsWith(t), said.said, { timeout: 3000 }).catch(async () => {
      assert.fail(`${what}: a tap on the kin did not say it again, but "${await page.locator('#notice').textContent()}"`)
    })
    await wait(400)
    assert.match(await page.locator('#notice').textContent(), /^Spriglet: /, `${what}: and who said it`)
    const line = await page.locator('#notice').boundingBox(),
      ask = await page.locator('#kin-asks').boundingBox()
    assert.ok(line.y >= 0 && line.y + line.height <= ask.y, `${what}: the line lies over the question`)
    assert.equal((await look()).row.length, 3, `${what}: the question is still open`)
    await shot(`again-${what}`)
    await page.evaluate(() => document.querySelector('#notice').click())
  }
  await retell('first')
  // On a short phone, and on one held sideways, the answers keep to the foot of the screen, clear of the child.
  if (mobile) {
    for (const [width, height] of [
      [320, 568],
      [667, 375],
    ]) {
      await page.setViewportSize({ width, height })
      await wait(1200)
      const { row } = await look(),
        hero = await page.evaluate(() => {
          const p = window.edumonDev.g.position,
            a = window.edumonWorld.toScreen({ x: p.x - 9, y: p.y - 30 }),
            b = window.edumonWorld.toScreen({ x: p.x + 9, y: p.y })
          return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y }
        })
      assert.equal(row.length, 3, `${width}x${height}`)
      for (const b of row) {
        assert.ok(b.h >= 44, `${width}x${height}: an answer is ${b.h} px tall`)
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= width && b.y + b.h <= height, `${width}x${height}: an answer is off the screen`)
        assert.ok(apart(b, hero), `${width}x${height}: an answer covers the hero`)
      }
      const later = await page.locator('.kin-later').boundingBox(),
        top = await page.locator('#kin-asks').boundingBox()
      assert.ok(later.width >= 44 && later.height >= 44, `${width}x${height}: "Later" is too small for a finger`)
      assert.ok(later.x >= 0 && later.x + later.width <= width && later.x >= top.x + top.width && later.y + later.height <= row[0].y, `${width}x${height}: "Later" has a place of its own`)
      await shot(`ask-${width}x${height}`)
      await speaks(`${width}x${height}`)
      await retell(`${width}x${height}`)
    }
    await page.setViewportSize(view)
    await wait(1200)
    asked.row = (await look()).row
  }

  // Beside the question one sees the valley, and a tap there is for it. Between two answers it is not.
  const beside = await page.evaluate(() => {
    const box = document.querySelector('#kin-choices').getBoundingClientRect(),
      ask = document.querySelector('#kin-asks').getBoundingClientRect(),
      [a, b] = [...document.querySelectorAll('#kin-choices [data-answer]')].map((el) => el.getBoundingClientRect()),
      on = (x, y) => document.elementFromPoint(x, y)?.closest('#kin-choices, #world')?.id
    return {
      left: ask.left - box.left > 12 ? on((box.left + ask.left) / 2, ask.top + ask.height / 2) : 'world',
      between: b.top > a.top + 4 ? on(a.left + a.width / 2, (a.bottom + b.top) / 2) : on((a.right + b.left) / 2, a.top + a.height / 2),
    }
  })
  assert.deepEqual(beside, { left: 'world', between: 'kin-choices' })

  // A card the child opens itself comes first. The question waits behind it, out of sight and deaf to the keys.
  const box = page.locator('#kin-choices')
  assert.equal(await box.isVisible(), true)
  assert.equal(await list(), 'visible', 'the page has its list back')
  if (mobile) await page.evaluate(() => document.querySelector('[data-do="fieldbook"]').click())
  else await page.keyboard.press('n')
  await page.locator('#overlay').waitFor({ state: 'visible' })
  assert.equal(await box.isVisible(), false, 'the answers lie over a card')
  await page.keyboard.press('1')
  await wait(200)
  await page.keyboard.press('Escape')
  await page.locator('#overlay').waitFor({ state: 'hidden' })
  assert.equal(await box.isVisible(), true, 'the question is still there after the card')
  assert.equal((await look()).row.length, 3)

  // An arrow held a little too long moves along the answers once, and does not set the hero walking.
  if (!mobile) {
    const spot = () => page.evaluate(() => ({ ...window.edumonDev.g.position }))
    const from = await spot()
    for (let i = 0; i < 4; i++) await page.keyboard.down('ArrowRight')
    await wait(300)
    await page.keyboard.up('ArrowRight')
    assert.deepEqual(await spot(), from, 'the arrow keys walked the hero off from the answers')
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.answer), '0')
  }

  // 5. Wrong first. On a computer by its number, on a phone by a finger.
  const pick = async (row, i) => {
    if (mobile) return press(row[i].x + row[i].w / 2, row[i].y + row[i].h / 2)
    return page.keyboard.press(String(i + 1))
  }
  await pick(asked.row, asked.row.findIndex((b) => !b.text.includes(RIGHT)))
  await until((v) => v.row.length === 0, 3000, 'the answers go')
  const again = await until((v) => v.row.length === 2, 60000, 'the two that are left')
  assert.deepEqual(again.explained, [], 'a wrong pick writes nothing down')
  assert.deepEqual(again.shown, [])
  await shot('again')

  await pick(again.row, again.row.findIndex((b) => b.text.includes(RIGHT)))
  const done = await until((v) => v.explained.length > 0 && v.said, 3000, 'the right one is written down')
  assert.deepEqual(done.explained.map((e) => [e.kin, e.id, e.line]), [['pip', ID, RIGHT]])
  assert.deepEqual(done.shown, [ID])
  // A line of the page said now waits unseen until the kin is done, and is not lost.
  const NOTE = 'Oak bark.'
  await page.evaluate((t) => window.edumonDev.say(t, 1000, 'answer'), NOTE)
  assert.equal(await page.locator('#notice').isVisible(), false, 'one voice at a time')
  /** The longest that the line could be seen without a break, from now until it is put away. */
  const read = page.evaluate(
    (t) =>
      new Promise((done) => {
        const e = document.querySelector('#notice'),
          start = performance.now()
        let from = 0,
          up = 0
        const id = setInterval(() => {
          const now = performance.now(),
            seen = e.textContent === t && getComputedStyle(e).visibility === 'visible'
          if (seen) up = Math.max(up, now - (from ||= now))
          else from = 0
          if (e.textContent === t && now - start < 150000) return
          clearInterval(id)
          done(up)
        }, 50)
      }),
    NOTE,
  )
  await wait(300)
  await shot('yes')
  const after = await until((v) => v.show === null, 12000, 'and it is over')
  assert.equal(after.said, '', 'nothing is left hanging in the air')
  assert.equal(after.row.length, 0)
  const seen = await read
  assert.ok(seen > 1700, `the line of the page has its whole time once the kin is done: ${Math.round(seen)} ms`)

  // 7. Both are in the save.
  await page.reload()
  await ready()
  tick = -1
  const back = await look()
  assert.deepEqual(back.explained.map((e) => [e.kin, e.id, e.line]), [['pip', ID, RIGHT]])
  assert.deepEqual(back.shown, [ID])

  // 8. In the field book the answer stands under the question a seed from far away once left open.
  await page.evaluate(() => {
    window.edumonDev.g.play.firsts['first-far'] = window.edumonDev.g.living.t
  })
  await page.keyboard.press('n')
  const tab = page.locator('#fb-tab-sketches')
  await tab.waitFor({ timeout: 5000 })
  await tab.click()
  const known = page.locator('.fb-page .sk-know')
  await known.waitFor({ timeout: 5000 })
  assert.equal(await known.count(), 1)
  assert.equal(await known.innerText(), `I worked it out: ${RIGHT}`)
  await shot('book')
  await page.keyboard.press('Escape')
  await page.locator('#overlay').waitFor({ state: 'hidden' })

  // 9. The kin is off to shake a clock when it is ready to grow.
  const tapKin = async () => {
    const at = await page.evaluate(() => {
      const p = window.edumonDev.play.state().show
      return p && window.edumonWorld.toScreen({ x: p.x, y: p.y - 13 })
    })
    if (at) await press(at.x, at.y)
  }
  // It lets its thought go for something it notices, and is asked again until it has none but this one.
  await toPhase('run', 'the kin sets to once more', tapKin)
  assert.equal(await page.evaluate(() => window.edumonDev.evolve('pip')), true)
  // It is running, so a finger may come down behind it.
  for (let i = 0; i < 20 && !(await page.evaluate(() => window.edumonWorld.ceremony)); i++) {
    await tapKin()
    await wait(300)
  }
  assert.equal(await page.evaluate(() => window.edumonWorld.ceremony?.id), 'pip', 'a tap on a kin ready to grow is for that')
  assert.equal((await look()).show, null)
  assert.deepEqual(errors, [])
  console.log(`shows (${mobile ? 'phone' : 'desktop'}): "${said.said}" ok`)
} finally {
  await browser.close()
}
