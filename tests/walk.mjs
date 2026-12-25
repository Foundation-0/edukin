// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays on a phone sized touch screen.
//
// The hero's legs, in a real browser:
//   1. a movement key held for a second on open ground covers 104 units for each second held (the legs lose a little
//      ground getting going and win it back while stopping), and after the key is let go the hero stops within
//      12 units;
//   2. a hero moved by assignment starts again from rest, and the view is on the hero on the very next frame;
//   3. nothing that only lasts a moment (a velocity) is written into the game that gets saved;
//   4. a tap on the ground 150 units away walks the hero there, and it stops within 8 units of the tap.
//
// The two feel switches (hills and wind change the pace) are turned off, so the legs alone are measured.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { halfH, halfW, river, riverWidth, water } from '../src/land.ts'
import { specimensOf, trailDistance } from '../src/living/specimens.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const RANDOM = 0.42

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
  page.on(
    'console',
    (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()),
  )
  await page.addInitScript((r) => {
    Math.random = () => r
  }, RANDOM)
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  await page.waitForFunction(
    () => window.edumonDev?.physics && window.edumonDev.physics.state().tick > 30,
    null,
    {
      timeout: 10000,
    },
  )
  await page.evaluate(() => {
    window.edumonDev.physics.feelSlope = false
    window.edumonDev.physics.feelWind = false
  })
  assert.deepEqual(
    await page.evaluate(() => [window.edumonDev.physics.feelSlope, window.edumonDev.physics.feelWind]),
    [false, false],
    'the two feel switches are off',
  )

  const phys = () => page.evaluate(() => window.edumonDev.physics.state())
  /** Waits while the world runs this many steps, 60 to a second: a hold timed on the game's own clock. */
  const ticks = async (n) => {
    const end = (await phys()).tick + n
    await page.waitForFunction((end) => window.edumonDev.physics.state().tick >= end, end, { timeout: 30000 })
  }
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const overlayHidden = () => page.evaluate(() => document.querySelector('#overlay').hidden)
  /** Waits until the hero stands still and returns the physics state then. */
  const atRest = async (ms = 15000) => {
    const end = Date.now() + ms
    let last = await phys()
    while (Date.now() < end) {
      await page.waitForTimeout(150)
      const s = await phys()
      if (s.hero.vx === 0 && s.hero.vy === 0 && far(s.hero, last.hero) === 0) return s
      last = s
    }
    assert.fail('the hero never came to rest: ' + JSON.stringify(last.hero))
  }
  /** Puts the hero somewhere by assignment, as tests and dev hooks do, and waits two drawn frames. */
  const put = (p) =>
    page.evaluate(
      (p) =>
        new Promise((done) => {
          const d = window.edumonDev
          const before = d.physics.state().hero
          Object.assign(d.g.position, p)
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const w = window.edumonWorld.stage
              done({ before, after: d.physics.state(), view: w.size, camera: w.camera })
            }),
          )
        }),
      p,
    )

  // Open meadow with a clear run of 130 units to the west: dry, walkable, off the trails and clear of the river.
  const first = await phys()
  const specs = specimensOf('valley')
  const walkable = (list) =>
    page.evaluate((list) => list.every((p) => window.edumonWorld.paths.walkable(p.x, p.y)), list)
  // A tap means the plant, tree or rock whose picture it lands on. Pictures stand up from their roots, so open
  // ground for a tap has nothing rooted beside it or a little way below it on the screen.
  const open = (p) =>
    specs.every((s) =>
      s.kind === 'tree' ? Math.abs(s.x - p.x) > 45 || s.y - p.y < -20 || s.y - p.y > 170 : far(s, p) > 30,
    )
  let start
  for (let r = 40; r <= 900 && !start; r += 24)
    for (let k = 0; k < 16 && !start; k++) {
      const a = (k / 16) * Math.PI * 2,
        p = {
          x: Math.round((first.hero.x + Math.cos(a) * r) / 8) * 8,
          y: Math.round((first.hero.y + Math.sin(a) * r) / 8) * 8,
        }
      if (Math.abs(p.x) > halfW - 320 || Math.abs(p.y) > halfH - 320) continue
      const line = []
      for (let d = -8; d <= 136; d += 4) for (const dy of [-6, 0, 6]) line.push({ x: p.x - d, y: p.y + dy })
      if (line.some((q) => water(q.x, q.y) || Math.abs(q.x - river(q.y)) < riverWidth(q.y) + 20)) continue
      if (trailDistance(p.x, p.y, 60) < 40) continue
      if (await walkable(line)) start = p
    }
  assert.ok(start, 'there is open meadow with a clear run near the hero')

  // ---- 1. a key held for a second ----
  await put(start)
  let rest = await atRest()
  assert.ok(far(rest.hero, start) < 0.01, 'the hero stands where it was put')
  const grip = rest.hero.grip
  assert.equal(rest.hero.pace, 1, 'with the feel switches off the pace is 1')
  await page.keyboard.down('ArrowLeft')
  const down = await phys()
  await ticks(60)
  await page.keyboard.up('ArrowLeft')
  const up = await phys()
  rest = await atRest()
  assert.ok(await overlayHidden(), 'nothing opened over the valley during the walk')
  const held = (up.tick - down.tick) / 60,
    walked = down.hero.x - rest.hero.x,
    coast = far(up.hero, rest.hero)
  assert.ok(held >= 0.99 && held < 2, 'the key was held for about a second of the world: ' + held)
  assert.ok(Math.abs(rest.hero.y - start.y) < 0.5, 'the hero walked straight west')
  assert.ok(
    Math.hypot(up.hero.vx, up.hero.vy) > 60,
    'the hero was at a walk when the key came up: ' + JSON.stringify(up.hero),
  )
  assert.ok(
    Math.abs(walked - 104 * held) <= 6,
    `a key held ${held.toFixed(2)} s moves the hero ${(104 * held).toFixed(1)} units, give or take 6 (it moved ${walked.toFixed(1)})`,
  )
  // On dry ground the legs stop the hero in about 8 units. Wet or frosty ground has less grip, so the stop is
  // longer by that share.
  assert.ok(
    coast <= 12 / grip,
    `after the key comes up the hero stops within ${(12 / grip).toFixed(0)} units (it took ${coast.toFixed(1)})`,
  )
  assert.ok(coast > 1, 'and it does not stop dead: it has to brake (' + coast.toFixed(1) + ')')
  console.log(
    `ok 1: ${walked.toFixed(1)} units in ${held.toFixed(2)} s held, then ${coast.toFixed(1)} units to stop (grip ${grip})`,
  )

  // ---- 2. moved by assignment ----
  let moved
  for (let i = 0; i < 5; i++) {
    await page.keyboard.down('ArrowLeft')
    await ticks(24)
    await page.keyboard.up('ArrowLeft')
    moved = await put(start)
    if (Math.hypot(moved.before.vx, moved.before.vy) > 20) break
    await atRest()
  }
  assert.ok(
    Math.hypot(moved.before.vx, moved.before.vy) > 20,
    'the hero was still moving when it was picked up: ' + JSON.stringify(moved.before),
  )
  assert.ok(far(moved.before, start) > 40, 'and it was put down more than 40 units away')
  assert.equal(moved.after.hero.vx, 0, 'a hero moved by assignment has no speed left (vx)')
  assert.equal(moved.after.hero.vy, 0, 'a hero moved by assignment has no speed left (vy)')
  assert.ok(far(moved.after.hero, start) < 0.01, 'and stays where it was put')
  // The view is centred on the hero (the start spot is far from every edge of the map, so nothing clamps it).
  assert.deepEqual(moved.after.cam, moved.camera, 'the physics state and the stage agree on the view')
  assert.equal(
    moved.camera.x,
    Math.floor(start.x - moved.view.w / 2),
    'the view is centred on the hero across, on the next frame',
  )
  assert.ok(
    Math.abs(moved.camera.y - (start.y - moved.view.h / 2 - 13)) <= 1,
    `and up and down: ${moved.camera.y} against ${start.y - moved.view.h / 2 - 13}`,
  )
  console.log('ok 2: a hero moved by assignment starts from rest with the view on it')

  // ---- 3. nothing passing is kept ----
  await atRest()
  const kept = await page.evaluate(() => {
    window.edumonDev.persist()
    return { g: JSON.stringify(window.edumonDev.g), save: localStorage.getItem('edumon.save.v1') ?? '' }
  })
  assert.ok(kept.g.length > 100, 'the game reads as JSON')
  for (const [name, text] of Object.entries(kept))
    assert.equal(text.includes('vx'), false, `no vx in the ${name === 'g' ? 'game' : 'save'}`)
  assert.deepEqual(
    Object.keys(JSON.parse(kept.g).position).sort(),
    ['x', 'y'],
    'the saved position is x and y alone',
  )
  console.log('ok 3: no velocity is written into the game or its save')

  // ---- 4. a tap 150 units away ----
  // A spot 150 units off is tried in each direction, west first, until one is open ground, on the screen and not
  // under a button. If the start spot has none, the hero is put on other open ground nearby and tries from there.
  let goal, from
  search: for (let r = 0; r <= 600; r += 40)
    for (let j = 0; j < (r ? 12 : 1); j++) {
      const c = {
        x: start.x + Math.cos((j / 12) * Math.PI * 2) * r,
        y: start.y + Math.sin((j / 12) * Math.PI * 2) * r,
      }
      if (
        Math.abs(c.x) > halfW - 320 ||
        Math.abs(c.y) > halfH - 320 ||
        water(c.x, c.y) ||
        !(await walkable([c]))
      )
        continue
      const spots = []
      for (let k = 0; k < 16; k++) {
        const a = Math.PI + (k / 16) * Math.PI * 2,
          p = { x: c.x + Math.cos(a) * 150, y: c.y + Math.sin(a) * 150 }
        if (!water(p.x, p.y) && open(p) && (await walkable([p]))) spots.push(p)
      }
      if (!spots.length) continue
      await put(c)
      await atRest()
      // A tap on a pebble or a stick walks up to it and picks it up, and stops an arm short. This is a tap on bare ground.
      const litter = await page.evaluate(() => window.edumonDev.play.looseNow())
      for (const p of spots) {
        if (litter.some((t) => far(t, p) < 24)) continue
        const at = await page.evaluate((p) => {
          const at = window.edumonWorld.toScreen(p)
          return document.elementFromPoint(at.x, at.y)?.id === 'world' ? at : null
        }, p)
        if (at) {
          goal = { p, at }
          from = (await phys()).hero
          break search
        }
      }
    }
  assert.ok(goal, 'there is open ground 150 units away that can be tapped')
  await (mobile ? page.touchscreen.tap(goal.at.x, goal.at.y) : page.mouse.click(goal.at.x, goal.at.y))
  await ticks(18)
  const going = await phys()
  assert.ok(
    Math.hypot(going.hero.vx, going.hero.vy) > 30,
    'the tap sets the hero walking: ' + JSON.stringify(going.hero),
  )
  rest = await atRest()
  assert.ok(await overlayHidden(), 'nothing opened over the valley on the way')
  assert.ok(far(rest.hero, from) > 130, 'the hero walked the 150 units: ' + far(rest.hero, from).toFixed(1))
  assert.ok(
    far(rest.hero, goal.p) <= 8,
    `and stopped within 8 units of the tap (${far(rest.hero, goal.p).toFixed(1)} away)`,
  )
  console.log(
    `ok 4: a tap 150 units away is walked to, ending ${far(rest.hero, goal.p).toFixed(1)} units from it`,
  )

  assert.deepEqual(errors, [], 'no errors on the page')
  console.log(`Passed: the hero's legs (${mobile ? 'touch' : 'mouse and keys'}).`)
} finally {
  await browser.close()
}
