// Run against the Vite dev server: BASE_URL=http://127.0.0.1:5173/valley/ node --import tsx tests/trail.mjs
// MOBILE=1 plays with touch. SHOTS=<dir> saves pictures of what the child sees.
//
// The curiosity trail (docs/trail.md):
//   1. a fresh save shows no goal pill and no arrow at the start;
//   2. after the first kin joins, the pill asks where the wind seeds go and the arrow at the screen's edge points
//      toward the river;
//   3. once the seeds have been seen on the water, the question moves on to a kin still hiding, with an arrow to a
//      thing that lies there, and names nobody; after a night, to a plant that grew;
//   4. a valley event that rises asks its own question and keeps its own arrow;
//   5. a game clock moved on after the join lets the first event rise by itself, from weather that is really there.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
const tag = mobile ? 'mobile' : 'desktop'

const browser = await chromium.launch()
try {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  const errors = []
  const open = async () => {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()))
    await page.addInitScript(() => {
      Math.random = () => 0.42
    })
    await page.goto(base)
    await skipCreator(page)
    await page.locator('#hud .dial').waitFor()
    return page
  }
  let page = await open()
  const shot = (name) => shots && page.screenshot({ path: `${shots}/trail-${tag}-${name}.png` })
  const pill = () => page.evaluate(() => document.querySelector('#hud .goal')?.textContent?.trim() ?? null)
  const arrow = () =>
    page.evaluate(() => {
      const a = document.querySelector('.valley-arrow')
      if (!a || a.hidden) return null
      return { text: a.querySelector('span').textContent, kind: a.dataset.kind, turn: a.querySelector('i').style.transform }
    })
  const until = async (what, read, test, ms = 8000) => {
    const end = Date.now() + ms
    let v
    while (Date.now() < end) {
      v = await read()
      if (test(v)) return v
      await page.waitForTimeout(100)
    }
    await shot('stuck')
    assert.fail(`${what} (waited ${ms / 1000} s; saw ${JSON.stringify(v)})`)
  }

  // ---- 1. a quiet start ----
  await page.waitForTimeout(2500)
  assert.equal(await pill(), null, 'a fresh save shows no goal pill at the start')
  assert.equal(await arrow(), null, 'and no arrow')
  await shot('1-quiet')
  console.log('ok 1: a fresh save is quiet')

  // ---- 2. after the join: the wind seeds, and an arrow to the river ----
  await page.evaluate(async () => {
    const { join } = await import('/src/game.ts')
    const d = window.edumonDev,
      g = d.g
    join(g, 'pip', Math.floor(g.living.t))
    g.curiosity.emerged.pip = Math.floor(g.living.t)
    // Stand well west of the river so it is off the screen.
    g.position.x = -330
    g.position.y = 0
    d.render()
  })
  await until('the pill asks about the wind seeds', pill, (p) => p === 'Where do the wind seeds go?')
  const a2 = await until('an arrow points toward the river', arrow, (a) => a && /^River \d+ m$/.test(a.text))
  const want = await page.evaluate(async () => {
    const { riverDownwind } = await import('/src/curiosity/trail.ts')
    const d = window.edumonDev,
      w = window.edumonWorld.stage
    const to = riverDownwind(d.g, d.g.position)
    const hero = d.g.position
    return { to, angle: Math.atan2((to.y - w.camera.y - w.size.h / 2) , (to.x - w.camera.x - w.size.w / 2)), hero }
  })
  const turned = Number(/rotate\((-?[\d.]+)rad\)/.exec(a2.turn)?.[1])
  const diff = Math.abs(Math.atan2(Math.sin(turned - want.angle), Math.cos(turned - want.angle)))
  assert.ok(diff < 0.35, `the arrow turns toward the river: arrow ${turned}, river ${want.angle}`)
  await shot('2-wind-seeds')
  console.log(`ok 2: after the join the pill asks about the wind seeds and the arrow points at the river (${a2.text})`)

  // ---- 3. first-water moves it on ----
  await page.evaluate(() => {
    const g = window.edumonDev.g
    g.play.firsts['first-water'] = Math.floor(g.living.t)
  })
  // It used to say "What will the sky do next?" with no arrow. There is always something to go and find out now.
  const called = await until('the question moves on to the next kin', pill, (p) => !!p && p !== 'Where do the wind seeds go?')
  const call = await page.evaluate(async () => {
    const { kinCall } = await import('/src/curiosity/calls.ts')
    return kinCall(window.edumonDev.g)
  })
  assert.equal(called, call.text)
  assert.ok(call.target, 'it leads somewhere')
  await until('an arrow leads there', arrow, (a) => a && a.text.startsWith(call.word) && a.kind === 'trail-kin')
  assert.doesNotMatch(called, /Rillip|Shardle|Cindrift|Zipfinch|Horolune/, 'and it names nobody')
  await shot('3-next')
  const press = (loc) => (mobile ? loc.tap() : loc.click())
  await press(page.locator('#hud .goal'))
  await page.locator('#overlay').getByText(call.hint).waitFor()
  await press(page.locator('#overlay [data-do="showme"]'))
  // The sign the question is about is really there to look at.
  assert.ok(await page.evaluate((id) => window.edumonWorld.signs.some((s) => s.id === id), call.id), 'the sign is in the valley')
  console.log(`ok 3: after the first water it asks "${called}" and points there`)

  // ---- 3b. a night's sleep: a seed that came down has grown ----
  await page.evaluate(() => {
    const d = window.edumonDev,
      g = d.g,
      at = window.edumonWorld.openSpot({ x: g.position.x + 60, y: g.position.y + 30 })
    g.living.t = Math.floor(g.living.t / 1440) * 1440 + 20 * 60
    g.play.sown.push({ x: at.x, y: at.y, t: g.living.t - 60 })
    d.rest()
  })
  await until('the pill asks about the plant', pill, (p) => p === 'What did the little seed turn into?')
  await shot('3b-morning')
  await page.evaluate(() => {
    const g = window.edumonDev.g,
      s = g.play.sown.at(-1)
    g.position.x = s.x - 14
    g.position.y = s.y + 6
  })
  await until('and moves on once it has been seen', pill, (p) => !!p && p !== 'What did the little seed turn into?')
  console.log('ok 3b: in the morning it asks about the plant that grew, until the child has seen it')

  // ---- 4. a brewing event ----
  for (const [kind, ask, word] of [
    ['fire', 'What is that smoke over the heath?', 'Smoke'],
    ['flood', 'Why is the river running so high?', 'High water'],
  ]) {
    await page.evaluate((k) => {
      const d = window.edumonDev
      d.g.valley = { day: -1, brewing: null }
      d.rise(k)
      d.render()
    }, kind)
    await until(`the pill asks about the ${kind}`, pill, (p) => p === ask)
    const a = await until(`the ${kind}'s own arrow shows`, arrow, (a) => a && a.kind === kind && a.text.startsWith(word))
    if (kind === 'flood') await shot('4-event')
    console.log(`ok 4: a ${kind} asks "${ask}" and keeps its arrow (${a.text})`)
  }

  // ---- 5. the first event, by itself ----
  await page.evaluate(() => localStorage.clear())
  await page.close()
  page = await open()
  await page.waitForTimeout(800)
  const found = await page.evaluate(async () => {
    const { join } = await import('/src/game.ts')
    const { brewFirst, FIRST_AFTER } = await import('/src/field/valley.ts')
    const { eventPossible } = await import('/src/field/sim.ts')
    const d = window.edumonDev,
      g = d.g
    const here = { x: g.position.x, y: g.position.y }
    const t0 = Math.floor(g.living.t / 60) * 60 + 5
    // The real first team: a lone Spriglet. It knows no move for a fire or a flood, so a wild kin of the place comes
    // to help, and only the weather decides.
    // Find a join time whose two-hour mark is an hour when the real weather allows an event somewhere.
    for (let step = 0; step < 24 * 6; step++) {
      const joinAt = t0 + step * 20
      const hour = Math.ceil((joinAt + FIRST_AFTER) / 60) * 60
      const keep = g.living.t
      g.living.t = hour
      const b = brewFirst(g, here, hour)
      g.living.t = keep
      if (!b) continue
      join(g, 'pip', joinAt)
      g.curiosity.emerged.pip = joinAt
      g.lead = 'pip'
      g.living.t = hour - 60 - 15
      g.valley = { day: -1, brewing: null }
      d.render()
      return { joinAt, hour, kind: b.kind }
    }
    return null
  })
  assert.ok(found, 'this weather allows an event at some hour within a game day')
  // Let the game notice the hour before the one the event is due in, then move the clock into the due hour.
  await page.waitForTimeout(1500)
  assert.equal(await page.evaluate(() => window.edumonDev.g.valley.brewing), null, 'nothing before the delay is over')
  await page.evaluate((h) => {
    window.edumonDev.g.living.t = h + 1
  }, found.hour)
  const risen = await until(
    'the first event rises',
    () => page.evaluate(() => window.edumonDev.g.valley),
    (v) => v.brewing !== null,
    8000,
  )
  const allowed = await page.evaluate(async () => {
    const { eventPossible } = await import('/src/field/sim.ts')
    const g = window.edumonDev.g
    return eventPossible(g, g.valley.brewing.kind, g.valley.brewing.at)
  })
  assert.equal(allowed, null, 'the real weather allows what rose')
  assert.ok(risen.day >= 0, 'it is marked, so the dice rule the days after')
  const asks = await pill()
  assert.ok(/\?$/.test(asks), 'the pill asks about it: ' + asks)
  await shot('5-first-event')
  console.log(`ok 5: the first event (${risen.brewing.kind}) rose within ${Math.round((found.hour + 1 - found.joinAt) / 60 * 10) / 10} game hours of the join, from real weather`)

  assert.deepEqual(errors, [], 'no page errors')
  console.log('ok: no page errors')
} finally {
  await browser.close()
}
