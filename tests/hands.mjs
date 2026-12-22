// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays on a phone sized touch screen.
// SHOTS=<dir> saves pictures of holding, winding up, throwing, blowing and kin sight.
//
// The hands of the child in the world, all by real presses and pulls on the screen:
//   1. a plain tap still walks;
//   2. with a clock in the hand, a pull from the hero sheds the seeds and lets the stalk fall;
//   3. E still does the same: 8 seeds or more in the air, and the hand is empty;
//   4. empty handed, a pull from the hero toward a standing clock close by sheds that one;
//   5. a pebble is picked up, kept in the hand when a card opens over a drawn back arm, thrown, and lies still in the end;
//   6. a flat throw over the river skips, and a stick thrown in splashes and floats;
//   7. a thing on the ground is pulled along by the finger, and stays in the hand when it is brought to the hero;
//   8. a press on open ground, pulled, leads the hero after the finger;
//   9. a long press on the companion turns kin sight on, for a few seconds only;
//  10. while a moment is on, no press or pull does any of this;
//  11. a tap on a flag means the flag when a pebble lies beside its foot, and the pebble when the tap is right on it;
//  12. a tap on the hero with a clock in the hand blows it at once, also while a puff at a toadstool is still going.
//
// Forced through the dev handle: where the hero stands, a pebble or a stick put down beside it, the companion of part
// 9 and the start of the moment. Everything the child does is done with the pointer and the keys.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { specimensOf } from '../src/living/specimens.ts'

const base = (process.env.BASE_URL || 'http://127.0.0.1:5173/valley/').replace(/#.*$/, '')
const mobile = process.env.MOBILE === '1'
const shots = process.env.SHOTS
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
  await page.waitForFunction(() => window.edumonDev?.physics && window.edumonDev.physics.state().tick > 30, null, {
    timeout: 10000,
  })

  // The shy kin is not about. It chases the seeds blown here, and on a slow machine there is time for it to join. The
  // hands rest while a new friend is welcomed, whatever part of this check is on.
  await page.evaluate(() => (window.edumonDev.g.curiosity.emerged.pip = 0))
  await page.waitForFunction(() => !window.edumonDev.play.state().shy, null, { timeout: 10000 })

  // ---- reading the world, and a finger (or a mouse) in it ----
  const wait = (ms) => page.waitForTimeout(ms)
  // `mine` counts the seeds in the air that the child let go: seeds that the wind takes come and go all the time.
  const state = () =>
    page.evaluate(() => {
      const { play, g } = window.edumonDev
      return { ...play.state(), mine: play.seeds().filter((s) => s.by === 'hero').length, hero: { ...g.position } }
    })
  const log = () => page.evaluate(() => window.edumonDev.physics.log())
  const shot = async (name) => shots && (await page.screenshot({ path: `${shots}/hands-${name}-${mobile ? 'phone' : 'desktop'}.png` }))
  const onScreen = (p) => page.evaluate((p) => window.edumonWorld.toScreen(p), p)
  /** Waits until `test(value)` holds, looking about 20 times a second. */
  const until = async (read, test, ms, what) => {
    const end = Date.now() + ms
    let v
    for (;;) {
      v = await read()
      if (test(v)) return v
      if (Date.now() > end) assert.fail(what + ': ' + JSON.stringify(v)?.slice(0, 600))
      await wait(50)
    }
  }
  const touch = mobile ? await context.newCDPSession(page) : null
  const finger = {
    async down(p) {
      const at = await onScreen(p)
      if (touch) return touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
      await page.mouse.move(at.x, at.y)
      await page.mouse.down()
    },
    async move(p) {
      const at = await onScreen(p)
      if (touch) return touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] })
      await page.mouse.move(at.x, at.y)
    },
    async up() {
      if (touch) return touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.mouse.up()
    },
    async tap(p) {
      const at = await onScreen(p)
      if (mobile) await page.touchscreen.tap(at.x, at.y)
      else await page.mouse.click(at.x, at.y)
    },
    /** Presses at `from` and pulls `far` units along `dir` in a few quick moves. The finger stays down. */
    async pull(from, dir, far, steps = 6, ms = 16) {
      await this.down(from)
      for (let i = 1; i <= steps; i++) {
        await this.move({ x: from.x + (dir.x * far * i) / steps, y: from.y + (dir.y * far * i) / steps })
        await wait(ms)
      }
    },
  }
  const chest = (h) => ({ x: h.x, y: h.y - 12 })
  /** Stands the hero on open ground west of a ripe standing clock, `off` units from it, and gives that clock. */
  const besideClock = async (off) => {
    const c = await page.evaluate((off) => {
      const d = window.edumonDev,
        h = d.g.position
      const far = (c) => Math.hypot(c.x - h.x, c.y - h.y)
      const thinned = d.play.thinned()
      const c = d.play
        .clocks()
        // A full one: the wind has often had a few seeds of a head already, and those are gone from it in the hand too.
        .filter((c) => c.head === 'clock' && !thinned[c.key])
        .sort((a, b) => far(a) - far(b))
        .find((c) => {
          const o = d.openSpot({ x: c.x - off, y: c.y })
          return o && Math.hypot(o.x - c.x + off, o.y - c.y) < 1.5
        })
      if (c) Object.assign(h, { x: c.x - off, y: c.y })
      return c
    }, off)
    assert.ok(c, 'there is a ripe clock with open ground beside it')
    await wait(500)
    return c
  }
  /** Until the lungs are full and no key or finger of the last part still counts. */
  const rest = () => until(state, (s) => s.lungs === 1, 4000, 'the lungs fill again')
  const holdsClock = async (c) => {
    await finger.tap({ x: c.x, y: c.y - 6 })
    await until(state, (s) => s.held, 3000, 'a tap on the clock picks it')
  }

  // ---- 1. a tap walks ----
  // Beside the start the path runs east: a spot with nothing on it but path.
  const start = (await state()).hero
  await finger.tap({ x: start.x + 34, y: start.y + 16 })
  await until(state, (s) => Math.hypot(s.hero.x - start.x - 34, s.hero.y - start.y - 16) < 12, 5000, 'the hero walks to the tap')
  assert.equal((await state()).holding, 'none')
  console.log('ok 1: a tap still walks')
  // The opening gust of a new game strips the clocks near the hero a few seconds in. The rest begins when it is over.
  await until(() => page.evaluate(() => window.edumonDev.physics.state().sim), (t) => t > 9, 60000, 'the opening gust is over')
  await until(state, (s) => s.seeds <= 4, 20000, 'the air is quiet')

  // ---- 2. a pull with a clock in the hand ----
  const one = await besideClock(16)
  await holdsClock(one)
  await rest()
  let before = await state()
  await finger.pull(chest(before.hero), { x: -0.7, y: -0.7 }, 50)
  await shot('blow')
  const shed = await until(state, (s) => !s.held && s.mine >= before.mine + 8, 2500, 'the seeds of the held clock fly')
  assert.ok(shed.lungs < 1, 'a breath empties the lungs')
  await finger.up()
  await wait(150)
  // The pull was a breath and not a tap: the hero has not walked after the finger.
  assert.ok(Math.hypot(shed.hero.x - before.hero.x, shed.hero.y - before.hero.y) < 2, 'the hero stands still')
  console.log('ok 2: a pull from the hero blows the clock in the hand')

  // ---- 3. E ----
  const two = await besideClock(16)
  await holdsClock(two)
  await rest()
  // Long enough for the seeds of part 2 to come down, so the count is this breath's own.
  before = await until(state, (s) => s.seeds <= 4, 15000, 'the air is quiet again')
  await page.keyboard.press('e')
  await until(state, (s) => s.mine >= before.mine + 8 && !s.held, 2500, 'E blows the clock in the hand')
  console.log('ok 3: E does the same')

  // ---- 12. a puff at a toadstool gives way to the clock ----
  await rest()
  const four = await besideClock(16)
  await holdsClock(four)
  await rest()
  const caps = specimensOf('valley').filter((s) => s.kind === 'fungus' && s.taxon !== 'bracket')
  let puffed = false
  for (const cap of caps) {
    const by = await page.evaluate((p) => window.edumonDev.openSpot(p), { x: cap.x + 46, y: cap.y + 4 })
    // Far enough off that the tap is on the toadstool and not on the hand. The hero walks up to it.
    if (!by || Math.hypot(by.x - cap.x, by.y - cap.y) < 40 || Math.hypot(by.x - cap.x, by.y - cap.y) > 70) continue
    await page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), by)
    await wait(600)
    if ((await state()).holding !== 'clock') break
    await finger.tap({ x: cap.x, y: cap.y - 4 })
    puffed = await until(state, (s) => s.lungs < 0.9, 3500, 'a puff').then(
      (s) => s.holding === 'clock',
      () => false,
    )
    if (puffed) break
    // A page opened, or something else was meant there: the next one.
    if (!(await page.locator('#overlay').isHidden())) await page.keyboard.press('Escape')
  }
  assert.ok(puffed, 'the hero blows on a toadstool with the clock still in the hand')
  before = await state()
  await finger.tap(chest(before.hero))
  await until(state, (s) => s.mine >= before.mine + 8 && !s.held, 1500, 'the very next tap on the hero blows the clock')
  console.log('ok 12: a puff at a toadstool gives way to the clock in the hand')

  // ---- 4. a standing clock ----
  await rest()
  // In a fresher wind the seeds hold on harder, and a soft breath from farther off takes only some of them. So this one
  // is a full breath from close by, which beats every hold there is on such a day.
  const three = await besideClock(14)
  before = await state()
  assert.equal(before.holding, 'none')
  await finger.pull(chest(before.hero), { x: 0.98, y: 0.17 }, 72)
  await until(
    () => page.evaluate((key) => window.edumonDev.play.clocks().find((c) => c.key === key)?.head, three.key),
    (head) => head === 'bare',
    2500,
    'the standing clock is blown bare',
  )
  await shot('blow-standing')
  await finger.up()
  console.log('ok 4: a breath reaches a standing clock')

  // ---- 5. pick up and throw ----
  const put = (kind, dx, dy) =>
    page.evaluate(([kind, dx, dy]) => {
      const d = window.edumonDev,
        h = d.g.position
      return d.play.drop(kind, h.x + dx, h.y + dy)
    }, [kind, dx, dy])
  await page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), start)
  await wait(500)
  const stone = await put('pebble', 16, 5)
  await wait(150)
  await finger.tap({ x: start.x + 16, y: start.y + 3 })
  await until(state, (s) => s.holding === 'pebble', 3000, 'a tap picks the pebble up')
  await wait(300)
  await shot('hold')
  // A card opens while E is down. The key coming up under it throws nothing, and neither does closing it.
  await page.keyboard.down('e')
  await wait(300)
  await page.keyboard.press('y')
  await page.locator('.paper.skyview').waitFor()
  await page.keyboard.up('e')
  await page.keyboard.press('Escape')
  await page.locator('.paper.skyview').waitFor({ state: 'detached' })
  await wait(300)
  assert.equal((await state()).holding, 'pebble', 'the hand keeps the pebble under a card')
  before = await state()
  await finger.pull(chest(before.hero), { x: -1, y: 0.1 }, 48, 6, 40)
  await wait(400)
  await shot('windup')
  assert.equal((await state()).holding, 'pebble', 'nothing flies while the arm is back')
  await finger.up()
  await until(state, (s) => s.holding === 'none', 1000, 'the pebble leaves the hand')
  await wait(120)
  await shot('throw')
  const facts = await until(log, (l) => l.some((f) => f.id === stone && (f.kind === 'rested' || f.kind === 'splashed')), 8000, 'the pebble comes to rest')
  const thrown = facts.filter((f) => f.id === stone && f.kind === 'thrown')
  assert.equal(thrown.length, 1)
  assert.equal(thrown[0].by, 'hero')
  assert.ok(thrown[0].speed > 3 && thrown[0].speed <= 8, 'as hard as a child throws: ' + thrown[0].speed)
  const lay = await page.evaluate((id) => window.edumonDev.play.looseNow().find((t) => t.id === id), stone)
  assert.ok(lay.x < before.hero.x - 40, 'it lies the way it was thrown')
  console.log('ok 5: picked up, thrown, at rest ' + Math.round(before.hero.x - lay.x) + ' units off')

  // ---- 6. the river ----
  const bank = await page.evaluate(() => {
    const d = window.edumonDev,
      kind = (x, y) => d.physics.field(x, y).ground.kind
    for (let y = 120; y < 420; y += 10)
      for (let x = 100; x < 420; x += 2) {
        // Water ahead and to the south east, where the river runs on for a good way.
        if (![0, 14, 28, 42, 56].every((r) => kind(x + r * 0.75, y + r * 0.66) === 'water')) continue
        const o = d.openSpot({ x: x - 16, y })
        if (!o || Math.hypot(o.x - x + 16, o.y - y) > 5) continue
        Object.assign(d.g.position, o)
        return o
      }
  })
  assert.ok(bank, 'there is a place to stand by the river')
  await wait(600)
  // Quick, and let go while the hand still moves. On a busy machine this finger is too slow at times for a flick. The
  // pebble then leaves the hand softly and rightly does not skip, so the flick is made again.
  let flat
  for (let i = 0; i < 6; i++) {
    flat = await put('pebble', -10, 3)
    await wait(150)
    await page.keyboard.press('e')
    await until(state, (s) => s.holding === 'pebble', 2000, 'E picks the pebble up')
    before = await state()
    await finger.pull(chest(before.hero), { x: 0.75, y: 0.66 }, 66, 6, 8)
    await finger.up()
    const flicked = (l) => l.find((f) => f.id === flat && f.kind === 'thrown')
    const { speed } = flicked(await until(log, flicked, 2000, 'the pebble is thrown'))
    if (speed >= 6) break
    console.log(`     a slow finger: ${speed.toFixed(1)} m/s`)
    await wait(1500)
  }
  const skips = await until(log, (l) => l.some((f) => f.id === flat && f.kind === 'skipped'), 4000, 'the pebble skips')
  await shot('skip')
  const stick = await put('stick', -10, 3)
  await wait(150)
  await page.keyboard.press('e')
  await until(state, (s) => s.holding === 'stick', 2000, 'E picks the stick up')
  await finger.tap({ x: before.hero.x + 48, y: before.hero.y + 12 })
  await until(log, (l) => l.some((f) => f.id === stick && f.kind === 'splashed'), 4000, 'the stick splashes')
  await until(
    () => page.evaluate((id) => window.edumonDev.play.looseNow().find((t) => t.id === id)?.state, stick),
    (s) => s === 'float',
    3000,
    'the stick floats',
  )
  await shot('float')
  console.log('ok 6: a flat pebble skips at ' + skips.find((f) => f.id === flat && f.kind === 'skipped').speed.toFixed(1) + ' m/s, and a stick floats')

  // ---- 7. carry ----
  await page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), start)
  await wait(500)
  const cone = await put('cone', 25, 4)
  await wait(150)
  await finger.down({ x: start.x + 25, y: start.y + 2 })
  await finger.move({ x: start.x + 18, y: start.y - 10 })
  await wait(80)
  await finger.move({ x: start.x + 20, y: start.y - 22 })
  await until(state, (s) => s.holding === 'cone', 1500, 'the cone is off the ground')
  await shot('carry')
  await finger.move({ x: start.x + 1, y: start.y - 12 })
  await wait(500)
  await finger.up()
  await wait(200)
  assert.equal((await state()).holding, 'cone', 'brought to the hero, it stays in the hand')
  await finger.tap(chest((await state()).hero))
  await until(state, (s) => s.holding === 'none', 1500, 'a tap on the hero lets it fall')
  assert.equal((await log()).filter((f) => f.id === cone && f.kind === 'thrown').length, 0)
  console.log('ok 7: a cone is pulled along and brought to the hand')

  // ---- 8. lead ----
  before = await state()
  await finger.pull({ x: before.hero.x + 44, y: before.hero.y + 22 }, { x: 1, y: 0 }, 30)
  await until(state, (s) => s.hero.x > before.hero.x + 24, 3000, 'the hero follows the finger')
  await finger.up()
  await wait(350)
  const after = await state()
  await wait(400)
  const still = (await state()).hero
  assert.ok(Math.hypot(still.x - after.hero.x, still.y - after.hero.y) < 3, 'and stops when it is let go')
  console.log('ok 8: a pull on open ground leads the hero')

  // ---- 9. kin sight ----
  assert.equal((await state()).tracers, 0)
  await page.evaluate(() => {
    const d = window.edumonDev
    d.g.team = [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }]
    d.g.lead = 'pip'
    d.render()
    window.edumonWorld.placePartner({ x: d.g.position.x - 34, y: d.g.position.y + 4 })
  })
  await wait(600)
  // The companion goes to look at things of its own accord, off a phone's screen at times. The finger waits for it.
  let was = { x: 0, y: 0 }
  const kin = await until(
    async () => {
      const { partner, hero } = await page.evaluate(() => window.edumonWorld.stage)
      const still = Math.hypot(partner.x - was.x, partner.y - was.y) < 0.5
      was = partner
      return still && Math.hypot(partner.x - hero.x, partner.y - hero.y) < 70 ? partner : null
    },
    (k) => k,
    30000,
    'the companion sits by the hero',
  )
  await finger.down({ x: kin.x, y: kin.y - 6 })
  await until(state, (s) => s.tracers === 48, 1500, 'a long press on the companion turns sight on')
  await finger.up()
  await wait(1200)
  await shot('sight')
  assert.ok(await page.evaluate(() => document.querySelector('#overlay')?.hidden ?? true), 'the long press opened no card')
  await until(state, (s) => s.tracers === 0, 5000, 'and it goes by itself')
  if (!mobile) {
    // Sight rests for two seconds of the game's own clock, which runs behind the wall's on a busy machine.
    const sim = () => page.evaluate(() => window.edumonDev.physics.state().sim)
    const rested = (await sim()) + 2.1
    await until(sim, (t) => t > rested, 10000, 'two seconds go by')
    await page.keyboard.press('v')
    await until(state, (s) => s.tracers === 48, 1000, 'V does the same')
    await until(state, (s) => s.tracers === 0, 5000, 'and it goes by itself')
  }
  console.log('ok 9: kin sight')

  // ---- 11. a pebble by a flag (before the moment, which has the valley to itself) ----
  await page.evaluate(() => Object.assign(window.edumonDev.g.position, { x: -148, y: 45 }))
  await wait(900)
  const flag = { x: -148, y: 8 }
  // The litter a new game strews keeps clear of the flag's foot.
  const near = await page.evaluate((p) => window.edumonDev.play.looseNow().filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 12), flag)
  assert.deepEqual(near, [], 'nothing is strewn at the foot of a flag')
  await page.evaluate((p) => window.edumonDev.play.drop('pebble', p.x + 8, p.y + 10), flag)
  await wait(300)
  await finger.tap(flag)
  await page.locator('#notice', { hasText: /^The flag (flies|lifts|hangs)/ }).waitFor({ timeout: 5000 })
  assert.equal((await state()).holding, 'none', 'the tap meant the flag')
  // Back where the hero's own picture is clear of the tapped spot.
  await page.evaluate(() => Object.assign(window.edumonDev.g.position, { x: -148, y: 45 }))
  await wait(900)
  await page.evaluate((p) => window.edumonDev.play.drop('pebble', p.x, p.y + 4), flag)
  await wait(300)
  await finger.tap({ x: flag.x, y: flag.y + 1 })
  await until(state, (s) => s.holding === 'pebble', 5000, 'a tap right on the pebble takes it')
  console.log('ok 11: a tap on a flag means the flag')
  // The hand is empty again for the moment.
  await finger.tap(await page.evaluate(() => ({ x: window.edumonDev.g.position.x, y: window.edumonDev.g.position.y - 12 })))
  await until(state, (s) => s.holding === 'none', 3000, 'a tap on the hero lets it fall')
  await page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), start)

  // ---- 10. a moment ----
  await wait(2100)
  const pebble = await put('pebble', 16, 4)
  await wait(150)
  await page.evaluate(() => window.edumonDev.moment('fire'))
  await page.waitForFunction(() => window.edumonDev.moments.state().active, null, { timeout: 8000 })
  await wait(800)
  before = await state()
  const hero = await page.evaluate(() => window.edumonWorld.stage.hero)
  await finger.pull(chest(hero), { x: 1, y: 0 }, 50)
  await wait(400)
  let now = await state()
  await finger.up()
  assert.equal(now.lungs, 1, 'no breath in a moment')
  assert.equal(now.tracers, 0)
  assert.equal(now.holding, 'none')
  await page.keyboard.press('v')
  await wait(200)
  now = await state()
  assert.equal(now.tracers, 0, 'no kin sight in a moment')
  assert.equal((await log()).filter((f) => f.id === pebble && f.kind === 'thrown').length, 0)
  console.log('ok 10: a moment has the screen to itself')

  assert.deepEqual(errors, [])
  console.log(`Passed: hands in the world (${mobile ? 'touch' : 'mouse and keys'}).`)
} finally {
  await browser.close()
}
