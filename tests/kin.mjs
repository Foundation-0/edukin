/**
 * What it was told, it does: a browser test. A kin that has had the still air behind a tree explained to it goes and
 * sits there when a gust comes, and the wind on its fur is a good deal less there. One that was told nothing stays
 * and braces. The wind is the real one: a gust front is sent, and what is measured is what the body feels. Needs a
 * dev server (npm run dev) at BASE_URL (default http://127.0.0.1:5191/valley/). Run on its own:
 * node --import tsx tests/kin.mjs. With MOBILE=1 the page is a phone. SHOTS=<folder> saves pictures.
 */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

const base = process.env.BASE_URL || 'http://127.0.0.1:5191/valley/'
const mobile = !!process.env.MOBILE
const shots = process.env.SHOTS
if (shots) await mkdir(shots, { recursive: true })
const browser = await chromium.launch()
const errors = []

/** Day 134 of the valley at one in the afternoon: six metres of wind a second from the west, and dry. */
const WINDY = 193740
/** An evening after a sunny day: the Sun is down and the rocks are still warm. */
const DUSK = 199920

/** A fresh valley with Spriglet, and what it was told long ago. */
async function valley({ told = [], done = {}, reduced = false, minute = WINDY } = {}) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: shots ? 2 : 1,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  // The browser reports a refused audio file as a console error; that comes from the test machine, not the page.
  page.on('console', (m) => m.type() === 'error' && !/403/.test(m.text()) && errors.push(m.text()))
  await page.addInitScript(() => {
    Math.random = () => 0.42
  })
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  await page.waitForFunction(() => window.edumonDev?.physics?.state().tick > 30, null, { timeout: 20_000 })
  await page.evaluate(
    ({ told, done, minute }) => {
      const d = window.edumonDev
      d.g.living.t = minute
      d.g.team = [{ id: 'pip', level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }]
      d.g.lead = 'pip'
      d.g.curiosity.emerged.pip = 0
      delete d.g.play.trust
      delete d.g.play.den
      d.g.explained = told.map((id) => ({ kin: 'pip', id, line: 'Because the tree is in the way.', t: minute - 3000 }))
      d.g.play.habits = done
      d.render()
    },
    { told, done, minute },
  )
  await page.waitForTimeout(1500)
  return page
}
const shot = async (page, name) => shots && (await page.screenshot({ path: `${shots}/kin-${name}${mobile ? '-phone' : ''}.png` }))
const life = (page) =>
  page.evaluate(() => {
    const s = window.edumonDev.play.state()
    return { habit: s.habit, body: s.body, pal: s.pal }
  })
/** A place near home from which there is somewhere to do `id`, with the hero and the kin there. */
const place = (page, id) =>
  page.evaluate((id) => {
    const d = window.edumonDev,
      hero = d.g.position,
      home = { ...hero }
    for (let r = 0; r <= 600; r += 50)
      for (let a = 0; a < 12; a++) {
        const o = d.openSpot({ x: home.x + Math.cos((a / 6) * Math.PI) * r, y: home.y + Math.sin((a / 6) * Math.PI) * r })
        if (!o) continue
        Object.assign(hero, o)
        window.edumonWorld.placePartner({ x: o.x + 20, y: o.y })
        if (d.physics.habit(id)) return { hero: o, ...d.play.state().habit }
      }
    return null
  }, id)
/** The wind at the height of a kin, felt over a few seconds, at two places at once. */
const winds = (page, a, b, s = 3) =>
  page.evaluate(
    async ({ a, b, s }) => {
      const sum = [0, 0],
        end = window.edumonDev.physics.state().tick + s * 60
      let n = 0
      while (window.edumonDev.physics.state().tick < end) {
        await new Promise((r) => requestAnimationFrame(r))
        for (const [i, p] of [a, b].entries()) {
          const w = window.edumonDev.physics.field(p.x, p.y, 0.3).wind
          sum[i] += Math.hypot(w.x, w.y)
        }
        n++
      }
      return sum.map((v) => v / n)
    },
    { a, b, s },
  )

/** The whole of it for one kin that was told: what it did, in facts that do not depend on the frame rate. */
async function sheltered(reduced) {
  const page = await valley({ told: ['show-lee'], reduced })
  const from = await place(page, 'show-lee')
  assert.ok(from, 'somewhere near home there is a tree or a rock with still air behind it')
  assert.equal(from.first, true)
  await page.evaluate((p) => window.edumonDev.physics.gust(p.x, p.y), from.left)
  await page.waitForFunction(() => window.edumonDev.play.state().habit?.do === 'lie', null, { timeout: 12_000 })
  await page.waitForTimeout(500)
  await shot(page, reduced ? 'lee-still' : 'lee')
  const there = (await life(page)).habit
  assert.ok(there, 'it stays while the gust goes by')
  const [open, lee] = await winds(page, from.left, there, 2)
  assert.ok(lee <= 0.75 * open, `the wind on its fur is ${lee.toFixed(2)} m/s, and ${open.toFixed(2)} where it came from`)
  assert.ok(Math.hypot(there.x - from.best.x, there.y - from.best.y) < 30, 'one step from the best place, which it leaves')
  await page.waitForFunction(() => 'pip:show-lee' in (window.edumonDev.g.play.habits ?? {}), null, { timeout: 12_000 })
  // The best place is for the child, and the kin leans on whoever takes it.
  if (await page.evaluate(() => !!window.edumonDev.play.state().habit)) {
    await page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), from.best)
    await page.waitForTimeout(700)
    await shot(page, reduced ? 'lee-two-still' : 'lee-two')
    const now = (await life(page)).habit
    if (now) assert.equal(now.company, true, 'it knows that the child sits with it')
  }
  await page.waitForFunction(() => 'first-remembered' in window.edumonDev.g.play.firsts, null, { timeout: 20_000 })
  assert.equal(
    await page.evaluate(() => (window.edumonDev.g.sightings ?? []).filter((s) => /remembered/.test(s.source)).length),
    0,
    'no likeness is claimed for it',
  )
  // As long as the child sits there it stays. When they get up and go it comes along, and nothing of the moment is in
  // the save.
  await page.evaluate((p) => Object.assign(window.edumonDev.g.position, p), from.hero)
  await page.waitForFunction(() => !window.edumonDev.play.state().habit, null, { timeout: 30_000 })
  const kept = await page.evaluate(() => JSON.stringify(window.edumonDev.g.play))
  assert.doesNotMatch(kept, /felt|usual|calmed|tremble/)
  await page.close()
  // In whole units: the wind has turned by a hair between the minute of one page and that of the next.
  const near = (p) => ({ x: Math.round(p.x), y: Math.round(p.y) })
  return { from: near(from.left), best: near(from.best), seat: near(there) }
}

// 1. Told: it goes and sits in the still air. The same facts with reduced motion.
const lively = await sheltered(false),
  still = await sheltered(true)
assert.deepEqual(still, lively, 'reduced motion changes what is drawn and nothing that happens')

// 2. The same save without the explanation: it stays where it is.
{
  const page = await valley()
  await page.evaluate((from) => {
    const d = window.edumonDev
    Object.assign(d.g.position, d.openSpot({ x: from.x - 20, y: from.y }))
    window.edumonWorld.placePartner(from)
    d.physics.gust(from.x, from.y)
  }, lively.from)
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(200)
    assert.ok(!(await life(page)).habit, 'it does not think of the tree')
  }
  const at = await page.evaluate(() => ({ ...window.edumonWorld.stage.partner }))
  assert.ok(Math.hypot(at.x - lively.seat.x, at.y - lively.seat.y) > 20, 'it is not behind the tree')
  const play = await page.evaluate(() => window.edumonDev.g.play)
  assert.ok(!Object.keys(play.habits ?? {}).length && !('first-remembered' in play.firsts))
  // Out on the open road, with no seeds about to run after, it stands low against the gust until that has gone by.
  let braced = false
  for (const x of [-500, -600, -420, 420]) {
    await page.evaluate((x) => {
      const d = window.edumonDev,
        o = Object.assign(d.g.position, d.openSpot({ x, y: 0 }))
      window.edumonWorld.placePartner({ x: o.x + 38, y: o.y + 4 })
      d.physics.gust(o.x + 38, o.y)
    }, x)
    for (let i = 0; i < 60 && !braced; i++) {
      await page.waitForTimeout(100)
      braced = !!(await life(page)).body?.bracing
    }
    if (braced) break
  }
  assert.ok(braced, 'it braces')
  await page.waitForTimeout(350)
  await shot(page, 'braced')
  await page.waitForFunction(() => !window.edumonDev.play.state().body.bracing, null, { timeout: 12_000 })
  await page.close()
}

// 3. At dusk a kin that was told what holds the warmth of the day lies on a rock.
{
  const page = await valley({ told: ['rockHeat'], minute: DUSK })
  const from = await place(page, 'rockHeat')
  assert.ok(from, 'a rock near home is still warm')
  await page.waitForFunction(() => window.edumonDev.play.state().habit?.up, null, { timeout: 15_000 })
  await page.waitForTimeout(600)
  await shot(page, 'rock')
  await page.waitForFunction(() => 'pip:rockHeat' in (window.edumonDev.g.play.habits ?? {}), null, { timeout: 12_000 })
  // The child walks off. It hops down and comes along.
  await page.evaluate(() => {
    const d = window.edumonDev
    Object.assign(d.g.position, d.openSpot({ x: d.g.position.x - 240, y: d.g.position.y }))
  })
  await page.waitForFunction(
    () => {
      const s = window.edumonWorld.stage
      return !window.edumonDev.play.state().habit && Math.hypot(s.partner.x - s.hero.x, s.partner.y - s.hero.y) < 80
    },
    null,
    { timeout: 20_000 },
  )
  await page.close()
}

// 4. A kin that was told where the water is quick throws a stick over the shore and into the outer lane.
{
  const page = await valley({ told: ['show-outside'] })
  const from = await page.evaluate(async () => {
    const d = window.edumonDev
    // The wind of the moment has a say in whether a bend will do, so each place is asked more than once.
    for (let i = 0; i < 60; i++) {
      const o = d.openSpot({ x: [0, 40, 190][i % 3], y: -260 - 40 * (Math.floor(i / 3) % 6) })
      if (!o) continue
      Object.assign(d.g.position, o)
      window.edumonWorld.placePartner({ x: o.x + 20, y: o.y })
      d.physics.drop('stick', o.x - 20, o.y + 34)
      await new Promise((r) => setTimeout(r, 300))
      if (d.physics.habit('show-outside')) return { ...o, i }
    }
    return null
  })
  assert.ok(from, 'there is a bend of the river, and a stick')
  await page.waitForFunction(() => !window.edumonDev.play.state().habit, null, { timeout: 30_000 })
  const facts = await page.evaluate(() => window.edumonDev.physics.log().filter((f) => f.by === 'kin' && f.tag === 'show-outside:out').map((f) => f.kind))
  assert.ok(facts.includes('thrown') && facts.includes('splashed'), `the stick came down in the water: ${facts}`)
  assert.ok('pip:show-outside' in (await page.evaluate(() => window.edumonDev.g.play.habits ?? {})))
  await page.close()
}

// 5. Before there is a companion there is nothing to do anything.
{
  const context = await browser.newContext({ viewport: { width: 900, height: 700 } }),
    page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base)
  await skipCreator(page)
  await page.waitForFunction(() => window.edumonDev?.physics?.state().tick > 30, null, { timeout: 20_000 })
  for (const id of ['show-lee', 'show-rise', 'show-downwind', 'show-outside', 'rockHeat'])
    assert.equal(await page.evaluate((id) => window.edumonDev.physics.habit(id), id), false)
  assert.equal((await life(page)).body, undefined)
  await page.close()
}

assert.deepEqual(errors, [], 'no console errors')
await browser.close()
console.log(`kin: what it was told, it does (${mobile ? 'phone' : 'desktop'})`)
