// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays on a phone sized touch screen.
//
// The physics clock and the fields, in a real browser:
//   1. the world moves in fixed steps of one sixtieth of a second: the step count rises by 60 (give or take 3) for
//      each second on the wall clock, and no drawn frame ever runs more than 3 steps;
//   2. the fields answer for the real valley: a point in the river has a current that runs downstream and some
//      depth, open meadow is grass with no current, and the hero's own ground has a grip;
//   3. a seed let go over the river comes down on the water, floats, and the current carries it downstream; the
//      seeds in the air and on the water are counted in the physics state, and what happened is in the log;
//   4. nothing that only lasts a moment (a velocity) is written into the game that gets saved;
//   5. on a breezy hour the plants near the hero are springs, more than 20 of them, and are drawn leaning; with less
//      motion asked for not one plant leans in 60 frames, no streak is drawn, and a seed let go still lands.
//
// Nothing is forced through a dev hook: the page's dev handle is only read, but for the hour in part 5.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { advance, stepper } from '../src/physics/step.ts'
import { river, riverWidth, water } from '../src/land.ts'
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
  page.on('console', (m) => m.type() === 'error' && !/403|favicon/.test(m.text()) && errors.push('console: ' + m.text()))
  await page.addInitScript((r) => {
    Math.random = () => r
  }, RANDOM)
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  // The meadow's first frames come a moment after the creator closes.
  await page.waitForFunction(() => window.edumonDev?.physics && window.edumonDev.physics.state().tick > 30, null, {
    timeout: 10000,
  })

  // ---- 1. fixed steps ----
  const first = await page.evaluate(() => window.edumonDev.physics.state())
  for (const key of ['tick', 'sim', 'steps', 'hero', 'cam', 'pools'])
    assert.ok(key in first, `physics.state() has ${key}`)
  for (const key of ['x', 'y', 'vx', 'vy', 'grip', 'pace'])
    assert.equal(typeof first.hero[key], 'number', `hero.${key} is a number`)
  for (const key of ['seeds', 'floaters', 'loose', 'jets', 'fronts', 'springs', 'tracers'])
    assert.equal(typeof first.pools[key], 'number', `pools.${key} is a number`)
  assert.ok(Math.abs(first.sim - first.tick / 60) < 1e-9, 'the sim clock is the step count over 60')
  assert.ok(first.hero.grip >= 0.3 && first.hero.grip <= 1, 'the hero has a grip on the ground: ' + first.hero.grip)

  // A new game starts quiet: until the opening gust sets off (a little over 4 s in) no head has let a seed go.
  const early = await page.evaluate(() => ({ sim: window.edumonDev.physics.state().sim, facts: window.edumonDev.physics.log() }))
  if (early.sim < 3.5)
    assert.equal(early.facts.filter((f) => f.kind === 'released' || f.kind === 'stripped').length, 0, 'no seed has left a head in the quiet start')

  // 300 drawn frames, read from inside the page so no time is lost between the page and this script.
  const run = await page.evaluate(
    () =>
      new Promise((done) => {
        const p = window.edumonDev.physics
        const samples = [],
          times = []
        const start = performance.now(),
          tick0 = p.state().tick
        const frame = (ms) => {
          const s = p.state()
          times.push(ms)
          samples.push(s.steps)
          if (samples.length < 300) requestAnimationFrame(frame)
          else done({ samples, times, seconds: (performance.now() - start) / 1000, ticks: s.tick - tick0, sim: s.sim, tick: s.tick })
        }
        requestAnimationFrame(frame)
      }),
  )
  const most = Math.max(...run.samples)
  assert.ok(most <= 3, `no frame runs more than 3 steps (most was ${most})`)
  assert.ok(run.samples.every((n) => Number.isInteger(n) && n >= 0), 'steps are whole numbers, never below 0')
  assert.ok(run.seconds > 1, 'the 300 frames took real time: ' + run.seconds)
  // Each picture runs the steps its own length calls for. A picture longer than 3 steps loses the rest on purpose, so on
  // a busy machine the count rises by less than 60 a second, and how much less is known: it is worked out here from
  // the very times the pictures were drawn at. The first picture's length is not known, so counting starts after it.
  const own = stepper()
  let due = 0
  for (let i = 1; i < run.times.length; i++) due += advance(own, Math.min(0.25, (run.times[i] - run.times[i - 1]) / 1000))
  const ran = run.samples.slice(1).reduce((a, b) => a + b, 0),
    long = run.times.filter((t, i) => i && t - run.times[i - 1] > 50).length,
    rate = (ran / (run.times.at(-1) - run.times[0])) * 1000
  assert.ok(Math.abs(ran - due) <= 2, `${ran} steps ran and the pictures' own times call for ${due}`)
  if (!long) assert.ok(Math.abs(rate - 60) <= 3, `the step count rises by 60 a second, give or take 3 (it rose by ${rate.toFixed(2)})`)
  assert.ok(Math.abs(run.sim - run.tick / 60) < 1e-9, 'the sim clock is still the step count over 60')
  console.log(`ok 1: ${rate.toFixed(2)} steps a second (${long} pictures over 50 ms) over ${run.seconds.toFixed(2)} s, at most ${most} in a frame`)

  // ---- 2. the fields ----
  // A point in the middle of the river, well south of the falls and away from the bridges.
  const wet = { x: river(120), y: 120 }
  assert.ok(water(wet.x, wet.y), 'the chosen point is in the river')
  const inRiver = await page.evaluate((p) => window.edumonDev.physics.field(p.x, p.y), wet)
  assert.ok(inRiver.current, 'a point in the river has a current')
  assert.ok(inRiver.current.y > 0.3, 'and it runs downstream (south): ' + JSON.stringify(inRiver.current))
  assert.ok(inRiver.depth > 0.5, 'and the water has depth: ' + inRiver.depth)
  assert.equal(inRiver.ground.kind, 'water', 'the ground there is water')

  // Open meadow, picked here from the land itself: dry, walkable, far from any trail, rock or river bank.
  const rocks = specimensOf('valley').filter((s) => s.kind === 'rock')
  const walkable = (p) => page.evaluate((p) => window.edumonWorld.paths.walkable(p.x, p.y), p)
  let grass
  for (let r = 40; r <= 600 && !grass; r += 16)
    for (let k = 0; k < 16 && !grass; k++) {
      const a = (k / 16) * Math.PI * 2,
        p = { x: Math.round((first.hero.x + Math.cos(a) * r) / 8) * 8, y: Math.round((first.hero.y + Math.sin(a) * r) / 8) * 8 }
      if (water(p.x, p.y) || trailDistance(p.x, p.y, 60) < 50) continue
      if (Math.abs(p.x - river(p.y)) < riverWidth(p.y) + 30) continue
      if (rocks.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 60)) continue
      if (await walkable(p)) grass = p
    }
  assert.ok(grass, 'there is open meadow near the hero')
  const onGrass = await page.evaluate((p) => window.edumonDev.physics.field(p.x, p.y), grass)
  assert.equal(onGrass.ground.kind, 'grass', 'open meadow is grass: ' + JSON.stringify(grass))
  assert.equal(onGrass.current, null, 'there is no current on land')
  assert.equal(onGrass.depth, 0, 'and no depth')
  assert.ok(onGrass.ground.grip >= 0.3 && onGrass.ground.grip <= 1, 'grass has a grip: ' + onGrass.ground.grip)
  assert.ok(Number.isFinite(onGrass.wind.x) && Number.isFinite(onGrass.wind.y), 'the wind there is a number')
  assert.ok(onGrass.rise >= 0, 'rising air is never negative')
  assert.ok(Number.isFinite(onGrass.ground.slope.x) && Number.isFinite(onGrass.ground.slope.y), 'the slope is a number')
  // The wind is weaker near the ground than high up at the same spot and moment.
  const [low, high] = await page.evaluate(
    (p) => [window.edumonDev.physics.field(p.x, p.y, 0.2).wind, window.edumonDev.physics.field(p.x, p.y, 4).wind],
    grass,
  )
  assert.ok(Math.hypot(low.x, low.y) <= Math.hypot(high.x, high.y), 'the wind is no stronger at the grass tips than overhead')
  assert.ok(Array.isArray(await page.evaluate(() => window.edumonDev.physics.log())), 'the measured log reads as a list')
  console.log(`ok 2: the river runs at ${inRiver.current.y.toFixed(2)} m/s and is ${inRiver.depth.toFixed(2)} m deep; the meadow is ${onGrass.ground.kind}`)

  // ---- 3. a seed on the river ----
  // Let go just upwind of the middle of the river, so the wind sets it down on the water.
  const gap = riverWidth(wet.y)
  assert.ok(gap > 12, 'the river is wide enough there to aim at: ' + gap)
  let mine, f0
  const afloat = async () => (await page.evaluate(() => window.edumonDev.play.floating())).find((f) => f.n === mine.n)
  // A gust carries about one seed in seven right across, and the shy kin catches a few, so there may be another.
  for (let go = 0; go < 5 && !f0; go++) {
    const breeze = await page.evaluate((p) => window.edumonDev.physics.field(p.x, p.y, 0.4).wind, wet)
    const before = await page.evaluate(() => window.edumonDev.play.seeds().map((q) => q.n))
    // A seed let go from the check's height (2 to 6 units) is in the air for a second or so; 7 units a second for
    // each m/s of wind.
    await page.evaluate((p) => window.edumonDev.play.dropSeed(p.x, p.y), { x: wet.x - breeze.x * 7, y: wet.y - breeze.y * 7 })
    mine = (await page.evaluate(() => window.edumonDev.play.seeds())).find((q) => q.by === 'hero' && !before.includes(q.n))
    assert.ok(mine, 'the seed is in the air')
    // Both counts in one go: a seed can come down between two questions.
    const [inAir, inView] = await page.evaluate(() => [window.edumonDev.physics.state().pools, window.edumonDev.play.state()])
    assert.ok(inAir.seeds >= 1, 'the physics state counts the seeds in the air: ' + inAir.seeds)
    assert.equal(inAir.seeds, inView.seeds, 'and it is the same count the play view gives')
    // What became of it: on the water, on the ground, or caught in the air by the shy kin.
    let end
    for (let i = 0; i < 80 && !f0 && !end; i++) {
      f0 = await afloat()
      end = await page.evaluate((n) => {
        const { physics, play } = window.edumonDev
        if (play.floating().some((f) => f.n === n) || play.seeds().some((q) => q.n === n)) return
        const down = physics.log().find((f) => f.kind === 'landed' && f.id === n)
        return down ?? { kind: 'caught', kin: play.state().shy?.state }
      }, mine.n)
      if (!f0 && !end) await page.waitForTimeout(100)
    }
    if (f0) break
    assert.ok(end, 'the seed came to an end')
    assert.notEqual(end.ground, 'water', 'a seed that came down on the water floats: ' + JSON.stringify(end))
    if (end.kind === 'caught') assert.ok(['pounce', 'joy', 'chase'].includes(end.kin), 'only the shy kin takes a seed out of the air: ' + end.kin)
    console.log(end.kind === 'caught' ? '     the shy kin caught a seed over the river' : `     a gust took a seed ${end.far.toFixed(0)} units, over the river to the ${end.ground}`)
  }
  assert.ok(f0, 'the seed came down on the river and floats')
  const onWater = await page.evaluate(() => window.edumonDev.physics.state().pools)
  assert.ok(onWater.floaters >= 1, 'the physics state counts the floaters: ' + onWater.floaters)
  // A second of the game, read off the seed's own age.
  let f1
  for (let i = 0; i < 100 && !(f1?.age - f0.age >= 1); i++) {
    await page.waitForTimeout(100)
    f1 = await afloat()
    if (!f1) break
  }
  assert.ok(f1, 'it is still afloat a second later')
  assert.ok(f1.age - f0.age > 0.5, 'a second of floating went by: ' + (f1.age - f0.age))
  // The river runs at 0.3 m/s or more here (checked above), which is 6.6 units a second on the water.
  assert.ok(f1.y - f0.y > 2, `the current carries it downstream (south): ${f0.y.toFixed(1)} to ${f1.y.toFixed(1)}`)
  const facts = await page.evaluate(() => window.edumonDev.physics.log())
  const landed = facts.find((f) => f.kind === 'landed' && f.id === mine.n)
  assert.ok(landed, 'its landing was written down')
  assert.equal(landed.ground, 'water', 'on water')
  assert.equal(landed.by, 'hero')
  assert.ok(landed.aloft > 0 && landed.far >= 0 && landed.wind >= 0 && landed.from, 'with how long it flew, how far, and the wind: ' + JSON.stringify(landed))
  let ended
  for (let i = 0; i < 80 && !ended; i++) {
    ended = (await page.evaluate(() => window.edumonDev.physics.log())).find((f) => (f.kind === 'soaked' || f.kind === 'beached') && f.id === mine.n)
    if (!ended) await page.waitForTimeout(100)
  }
  assert.ok(ended, 'and how its float ended was written down too')
  assert.equal(await afloat(), undefined, 'it is gone from the water')
  console.log(`ok 3: a seed floated ${(f1.y - f0.y).toFixed(1)} units downstream in a second and then ${ended.kind === 'soaked' ? 'soaked through' : 'reached the bank'}`)

  // ---- 4. nothing passing is kept ----

  // Walk a little so anything that moves has moved, then look at the game that gets saved.
  if (!mobile) {
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(500)
    await page.keyboard.up('ArrowLeft')
  }
  await page.waitForTimeout(300)
  const kept = await page.evaluate(() => {
    window.edumonDev.persist()
    return { g: JSON.stringify(window.edumonDev.g), save: localStorage.getItem('edumon.save.v1') ?? '' }
  })
  assert.ok(kept.g.length > 100, 'the game reads as JSON')
  for (const word of ['"vx"', '"vy"', '"vz"', '"vh"'])
    for (const [name, text] of Object.entries(kept)) assert.equal(text.includes(word), false, `no ${word} in the ${name === 'g' ? 'game' : 'save'}`)
  console.log('ok 4: no velocity is written into the game or its save')

  // ---- 5. plants that bend, and less motion ----
  await context.close()
  /**
   * Stands at home on a breezy sunny morning (the hour tests/engine.mjs uses) for 60 drawn frames. A plant that
   * leans is stamped from the table of leaning pictures (src/engine/table.ts), so what gets painted into an empty
   * table is what leaned.
   */
  const breezy = async (reducedMotion) => {
    const quiet = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion,
    })
    const pg = await quiet.newPage()
    pg.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
    await pg.addInitScript((r) => {
      Math.random = () => r
    }, RANDOM)
    await pg.goto(base)
    await skipCreator(pg)
    await pg.locator('#hud .dial').waitFor()
    await pg.evaluate(() => (window.edumonDev.g.living.t = 199280))
    await pg.waitForTimeout(1500)
    const seen = await pg.evaluate(
      () =>
        new Promise((done) => {
          const d = window.edumonDev
          // Trees are kept at the size they are drawn as well, whether or not they lean: those are not counted.
          const table = d.engine.kept(),
            get = table.get
          let leaned = 0,
            frames = 0
          table.get = function (art, key, ...rest) {
            if (!String(key).startsWith('size|')) leaned++
            return get.call(this, art, key, ...rest)
          }
          const frame = () => {
            if (++frames < 60) return requestAnimationFrame(frame)
            table.get = get
            done({ leaned, springs: d.play.state().springs, pool: d.physics.state().pools.springs, streaks: d.play.state().streaks })
          }
          requestAnimationFrame(frame)
        }),
    )
    // A seed let go over the meadow comes down all the same. It is let go well out of the shy kin's sight, on the
    // far side of the hero, or the kin would run and catch it before it lands.
    const before = await pg.evaluate(() => {
      const d = window.edumonDev,
        had = d.play.seeds().map((q) => q.n)
      const at = d.g.position,
        k = d.play.state().shy
      const dx = at.x - k.x,
        dy = at.y - k.y,
        far = Math.hypot(dx, dy) || 1
      d.play.dropSeed(k.x + (dx / far) * 320, k.y + (dy / far) * 320)
      return had
    })
    const seed = (await pg.evaluate(() => window.edumonDev.play.seeds())).find((q) => q.by === 'hero' && !before.includes(q.n))
    assert.ok(seed, 'the seed is in the air')
    let landed
    for (let i = 0; i < 100 && !landed; i++) {
      landed = (await pg.evaluate(() => window.edumonDev.physics.log())).find((f) => f.kind === 'landed' && f.id === seed.n)
      if (!landed) await pg.waitForTimeout(100)
    }
    assert.ok(landed, `the seed lands (reduced motion: ${reducedMotion})`)
    await quiet.close()
    return seen
  }
  const windy = await breezy('no-preference')
  assert.ok(windy.springs > 20, 'more than 20 plants near the hero are springs: ' + windy.springs)
  assert.equal(typeof windy.pool, 'number', 'and the physics state counts them')
  assert.ok(windy.leaned > 60, 'and they are drawn leaning: ' + windy.leaned)
  const still = await breezy('reduce')
  assert.equal(still.leaned, 0, 'with less motion no plant leans in 60 frames')
  assert.equal(still.springs, 0, 'and none is kept as a spring')
  assert.equal(still.streaks, 0, 'and no streak is drawn')
  console.log(`ok 5: ${windy.springs} plants are springs in the breeze; with less motion none leans, and a seed still lands`)

  assert.deepEqual(errors, [], 'no errors on the page')
  console.log(`Passed: the physics clock and fields (${mobile ? 'touch' : 'mouse and keys'}).`)
} finally {
  await browser.close()
}
