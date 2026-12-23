/**
 * What it was told, it does: a browser test. A kin that has had the still air behind a tree explained to it goes and
 * sits there when a gust comes, and the wind on its fur is a good deal less there. One that was told nothing stays
 * and braces. The wind is the real one: a gust front is sent, and what is measured is what the body feels. And it has a
 * day of its own: it comes to meet the child, is stroked, brings back what is thrown, and falls asleep against a child
 * who keeps still. It has a face for all of that, and ears that hang in the real wind. And a child who touches nothing
 * sits down with it, and the buttons of the page fade until the next touch. Needs a
 * dev server (npm run dev) at BASE_URL (default http://127.0.0.1:5191/valley/). Run on its own:
 * node --import tsx tests/kin.mjs. With MOBILE=1 the page is a phone. SHOTS=<folder> saves pictures.
 */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'
import { earTarget } from '../src/play/look.ts'
import { specimensOf } from '../src/living/specimens.ts'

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
/** The face of the companion, how it holds itself, its ears as drawn, and where the wind has them (`x`, east of upright). */
const looks = (page) => page.evaluate(() => window.edumonDev.play.state().look)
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

// 6. The page opens on a child who has a friend: it is some way off, and comes galloping. Then a day with it.
{
  const page = await valley()
  await page.evaluate(() => {
    const d = window.edumonDev
    d.g.play.firsts['first-friend'] = 1
    d.persist()
  })
  await page.reload()
  await page.waitForFunction(() => window.edumonDev?.play?.state().day, null, { timeout: 20_000 })
  const now = () =>
    page.evaluate(() => {
      const { hero, partner } = window.edumonWorld.stage
      return { ...window.edumonDev.play.state().day, off: Math.hypot(partner.x - hero.x, partner.y - hero.y) }
    })
  const first = await now()
  assert.equal(first.act, 'greet')
  assert.ok(first.off > 80 && first.off < 145, `it starts ${first.off} units off`)
  await shot(page, 'far')
  await page.waitForFunction(() => window.edumonDev.play.state().day.step >= 6, null, { timeout: 15_000 })
  await shot(page, 'met')
  assert.ok((await now()).off < 36, 'it has come to the child')
  assert.doesNotMatch(await page.locator('#notice').innerText(), /back|miss|away|while|gone/i, 'and nothing is said about it')

  // Every tap strokes it, and its page is behind its name on the screen.
  await page.waitForFunction(() => window.edumonDev.play.state().day.act !== 'greet', null, { timeout: 8000 })
  const tap = async () => {
    const at = await page.evaluate(() => {
      const { partner } = window.edumonWorld.stage
      return window.edumonWorld.toScreen({ x: partner.x, y: partner.y - 13 })
    })
    await (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y))
  }
  // The wind is full of seeds here, and there is a warm rock near by. It has just met the child, and stays.
  await page.waitForTimeout(1200)
  assert.ok((await now()).off < 40, 'it stays with the child')
  await tap()
  await page.waitForTimeout(350)
  await shot(page, 'stroked')
  assert.equal((await looks(page)).face, 'glad', 'it is glad of a stroke')
  assert.equal(await page.locator('#overlay').isHidden(), true, 'a stroke opens nothing')
  await tap()
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(() => window.edumonDev.play.state().glad), 2, 'the second tap is a stroke as well')
  assert.equal(await page.locator('#overlay').isHidden(), true, 'and opens nothing either')
  await page.locator('#hud .lead-name').click()
  await page.locator('#overlay').waitFor({ state: 'visible' })
  assert.match(await page.locator('#overlay').innerText(), /Spriglet/)
  await page.keyboard.press('Escape')
  await page.locator('#overlay').waitFor({ state: 'hidden' })

  // A cone is thrown on open ground. It may see a seed on the way and forget: then it is thrown again.
  const spot = await page.evaluate(() => {
    const d = window.edumonDev,
      fine = (x, y) => ['grass', 'path'].includes(d.physics.field(x, y).ground.kind) && Math.hypot(d.openSpot({ x, y })?.x - x, d.openSpot({ x, y })?.y - y) < 3
    let best
    for (let y = -700; y <= 700; y += 40)
      for (let x = -900; x <= 900; x += 40) {
        // Not where things are left alone for the sake of the cottage door.
        if (Math.hypot(x + 171, y + 45) < 240) continue
        let bad = 0
        for (let a = 0; a < 16; a++)
          for (const r of [25, 60, 95]) if (!fine(x + Math.cos((a * Math.PI) / 8) * r, y + Math.sin((a * Math.PI) / 8) * r * 0.8)) bad++
        if (!best || bad < best.bad) best = { x, y, bad }
      }
    Object.assign(d.g.position, { x: best.x, y: best.y })
    window.edumonWorld.placePartner({ x: best.x - 30, y: best.y + 4 })
    return best
  })
  await page.waitForTimeout(1200)
  let back = false
  for (let i = 0; i < 4 && !back; i++) {
    const id = await page.evaluate(() => {
      const d = window.edumonDev,
        h = d.g.position
      return d.physics.drop('cone', h.x + 6, h.y + 5)
    })
    await page.waitForTimeout(200)
    await page.keyboard.press('e')
    await page.waitForFunction(() => window.edumonDev.play.state().holding !== 'none', null, { timeout: 3000 })
    await page.waitForTimeout(500)
    await page.keyboard.down('e')
    await page.waitForTimeout(330)
    await page.keyboard.up('e')
    const flown = await page.waitForFunction(() => window.edumonDev.play.state().day.fetch, null, { timeout: 3000 }).catch(() => null)
    if (!flown) continue
    if (i === 0) await shot(page, 'fetch')
    await page.waitForFunction(() => !window.edumonDev.play.state().day.fetch, null, { timeout: 20_000 })
    await page.waitForTimeout(500)
    back = await page.evaluate((id) => {
      const d = window.edumonDev,
        h = d.g.position,
        // This very one was thrown, and it is not another that lay there.
        got = d.physics.log().some((f) => f.kind === 'thrown' && f.by === 'hero' && f.id === id),
        q = d.play.looseNow().find((t) => t.id === id)
      return got && !!q && q.state === 'rest' && Math.hypot(q.x - h.x, q.y - h.y) < 40
    }, id)
  }
  assert.ok(back, `it brings the cone back (${JSON.stringify(spot)})`)
  await shot(page, 'brought')

  // The child keeps still: it comes and sits, leans, and sleeps. The child gets up, and it is awake and comes along.
  await page.waitForFunction(() => window.edumonDev.play.state().day.act === 'sit', null, { timeout: 40_000 })
  await page.waitForFunction(() => window.edumonDev.play.state().day.there, null, { timeout: 8000 })
  await page.waitForTimeout(500)
  await shot(page, 'sits')
  assert.ok((await now()).off < 20, 'touching')
  await page.waitForFunction(() => window.edumonDev.play.state().day.act === 'sleep', null, { timeout: 110_000 })
  assert.ok((await now()).still >= 60)
  await page.waitForTimeout(2500)
  await shot(page, 'sleeps')
  const { face, stance } = await looks(page)
  assert.deepEqual([face, stance], ['shut', 'asleep'])
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(900)
  await page.keyboard.up('ArrowLeft')
  assert.notEqual((await now()).act, 'sleep')
  const kept = await page.evaluate(() => JSON.stringify(window.edumonDev.g.play))
  assert.doesNotMatch(kept, /breath|tremble|askedAt|playedAt|stroke/, 'and none of it is in the save')
  await page.close()
}

// 7. Its ears hang in the air it stands in: behind a tree they are nearly still while they stream out in the open.
{
  const page = await valley()
  /**
   * A gust goes over both places, with the kin at `p`: how far its ears are over, and what the same seconds of wind do
   * in the open. (Without one, a lull in the open can be as quiet as the lee for a second or two.) It is aimed midway,
   * so that both get the same share of it.
   */
  const ears = async (p) => {
    await page.evaluate((p) => {
      const d = window.edumonDev
      Object.assign(d.g.position, d.openSpot({ x: p.x - 16, y: p.y + 10 }))
      window.edumonWorld.placePartner(p)
      d.physics.gust(p.gust.x, p.gust.y)
    }, { ...p, gust: { x: (lively.from.x + lively.seat.x) / 2, y: (lively.from.y + lively.seat.y) / 2 } })
    // (It is kept there: the wind is full of seeds, and it would be off after them.)
    const seen = await page.evaluate(async ({ open, p }) => {
      const d = window.edumonDev,
        end = d.physics.state().tick + 3000,
        out = []
      let from = d.physics.state().tick
      while (d.physics.state().tick < Math.min(end, from + 420)) {
        await new Promise((r) => requestAnimationFrame(r))
        window.edumonWorld.placePartner(p)
        // While it leaps after a seed its ears flap. And the swing of the first moment after that is left out.
        if (d.play.state().pal) {
          from = d.physics.state().tick
          out.length = 0
        }
        if (d.physics.state().tick < from + 45) continue
        out.push({
          x: d.play.state().look.x,
          here: d.physics.field(p.x, p.y, 0.4).wind,
          open: d.physics.field(open.x, open.y, 0.4).wind,
        })
      }
      return out
    }, { open: lively.from, p })
    const mean = (of) => seen.reduce((sum, s) => sum + Math.min(3, Math.abs(of(s))), 0) / seen.length
    return { are: mean((s) => s.x), here: mean((s) => earTarget(s.here)), open: mean((s) => earTarget(s.open)) }
  }
  const out = await ears(lively.from),
    lee = await ears(lively.seat),
    said = JSON.stringify({ out, lee })
  assert.ok(out.are > 0.8 && Math.abs(out.are - out.here) < 0.4, `they stream with the wind in the open: ${said}`)
  assert.ok(Math.abs(lee.are - lee.here) < 0.4, said)
  assert.ok(lee.are < 0.75 * lee.open, `behind the tree they hang, while the same wind blows outside: ${said}`)
  await page.close()
}

// 8. A child who touches nothing sits down with a friend, and later the buttons fade. They are there again at once.
for (const reduced of [false, true]) {
  const page = await valley({ reduced })
  const hud = () => page.evaluate(() => +getComputedStyle(document.querySelector('#hud')).opacity),
    rests = (is) => page.waitForFunction((is) => window.edumonDev.play.state().rest.is === is, is, { timeout: 90_000 }),
    faded = () => page.waitForFunction(() => +getComputedStyle(document.querySelector('#hud')).opacity === 0, null, { timeout: 8000 }),
    quiet = async () => {
      await page.evaluate(() => window.edumonDev.play.untouched(26.1))
      await rests('quiet')
      await faded()
    }
  if (!reduced) {
    // Once with all the waiting. (An idea of the kin's may come between: then the child is asked, and is on their feet.)
    await rests('sits')
    await page.waitForTimeout(400)
    assert.equal(await hud(), 1, 'the buttons stay for a while after the child has sat down')
    await shot(page, 'rests')
    await rests('quiet')
    await page.waitForTimeout(700)
    const half = await hud()
    assert.ok(half > 0.2 && half < 1, `they fade slowly: ${half}`)
    await faded()
    await shot(page, 'quiet')
  } else {
    await page.evaluate(() => window.edumonDev.play.untouched(26.1))
    await rests('quiet')
    await page.waitForTimeout(60)
    assert.equal(await hud(), 0, 'with less motion they go at once')
  }
  // The arrow to a place far off, and the names in the world, are no more to be seen than the buttons.
  const far = await page.evaluate(() => {
    const el = document.querySelector('.valley-arrow')
    return { there: !!el, opacity: +getComputedStyle(el).opacity, words: window.edumonDev.play.wordless() }
  })
  assert.deepEqual(far, { there: true, opacity: 0, words: 1 })
  // Only the look of them goes: each can still be found and reached.
  const style = await page.evaluate(() => {
    const b = document.querySelector('#hud button'),
      s = getComputedStyle(b)
    return { events: s.pointerEvents, shown: s.display !== 'none' && s.visibility === 'visible', tab: b.tabIndex }
  })
  assert.deepEqual(style, { events: 'auto', shown: true, tab: 0 })
  // A key that means nothing else.
  await page.keyboard.press('Shift')
  assert.equal(await hud(), 1, 'a key brings them back at once')
  assert.equal(await page.evaluate(() => +getComputedStyle(document.querySelector('.valley-arrow')).opacity), 1)
  await quiet()
  // A finger, or the mouse, on the open valley.
  const at = await page.evaluate(() => {
    const { hero } = window.edumonWorld.stage
    return window.edumonWorld.toScreen({ x: hero.x, y: hero.y + 40 })
  })
  await (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.move(at.x, at.y))
  assert.equal(await hud(), 1, 'and so does a touch')
  await page.waitForTimeout(1500)
  await quiet()
  await page.keyboard.press('Tab')
  assert.equal(await hud(), 1, 'and the Tab key')
  await quiet()
  // Focus that comes without a key: from a screen reader, or a switch.
  await page.evaluate(() => {
    document.activeElement?.blur()
    document.querySelector('#hud button:last-of-type').focus()
  })
  assert.equal(await hud(), 1, 'and the focus that lands on one')
  assert.equal(await page.evaluate(() => document.body.classList.contains('resting')), false)
  // A child never presses what they cannot see: a finger on a button that has gone only brings it back, and the next one
  // presses it. The mouse has moved before it presses, so the buttons are there by then.
  {
    const on = (sel) =>
        page.evaluate((sel) => {
          const b = document.querySelector(sel).getBoundingClientRect()
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
        }, sel),
      open = () => page.evaluate(() => !document.querySelector('#overlay').hidden),
      poke = (p) => (mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y)),
      settings = '#hud [data-do="settings"]',
      shut = async () => {
        await page.locator('#overlay').waitFor({ state: 'visible' })
        await page.keyboard.press('Escape')
        await page.locator('#overlay').waitFor({ state: 'hidden' })
      }
    await page.evaluate(() => document.activeElement?.blur())
    if (!mobile) await page.mouse.move(200, 300)
    await quiet()
    const p = await on(settings)
    await poke(p)
    assert.equal(await hud(), 1, 'a press where a button was brings it back')
    await page.waitForTimeout(400)
    if (mobile) {
      assert.equal(await open(), false, 'and presses nothing the child could not see')
      await poke(p)
    }
    await shut()
    // The Enter key goes to what has the focus, as ever.
    await quiet()
    await page.evaluate((s) => document.querySelector(s).focus(), settings)
    await page.keyboard.press('Enter')
    await shut()
    if (!reduced) {
      // One that has only begun to go is still seen, and pressed.
      // (On a slow machine it may be too far gone by the time the finger is there: then once more.)
      let seen = 0
      for (let i = 0; i < 5 && seen < 0.75; i++) {
        await page.evaluate(() => (document.activeElement?.blur(), window.edumonDev.play.untouched(26.1)))
        seen = await page.evaluate(
          () =>
            new Promise((done) => {
              const look = () => {
                const o = +getComputedStyle(document.querySelector('#hud')).opacity
                if (document.body.classList.contains('resting') && o < 0.97) done(o)
                else requestAnimationFrame(look)
              }
              look()
            }),
        )
      }
      await poke(p)
      await shut()
    }
    // The name of a thing in the valley is a button too, and goes the same way.
    const name = () => page.evaluate(() => {
      const c = window.edumonWorld.lit.chip
      return c && window.edumonWorld.toScreen({ x: c.x, y: c.y })
    })
    if (mobile) {
      const plant = await page.evaluate(async () => {
        const { specimensOf } = await import('/src/living/specimens.ts')
        const d = window.edumonDev,
          w = window.edumonWorld,
          far = (s) => Math.hypot(s.x - d.g.position.x, s.y - d.g.position.y)
        for (const s of specimensOf('valley').filter((s) => s.kind === 'rock' || s.kind === 'shrub').sort((a, b) => far(a) - far(b)).slice(0, 30)) {
          const o = d.openSpot({ x: s.x + 26, y: s.y + 12 })
          if (!o || Math.hypot(o.x - s.x, o.y - s.y) > 44) continue
          Object.assign(d.g.position, o)
          w.halt()
          await new Promise((r) => setTimeout(r, 500))
          const c = w.lit.chip
          if (!c) continue
          const q = w.toScreen(c)
          // In the open, with no button of the page over it, and not behind the kin.
          if (document.elementFromPoint(q.x, q.y)?.id === 'world' && Math.hypot(c.x - w.partnerAt().x, c.y - w.partnerAt().y + 12) > 40) return s.id
        }
      })
      assert.ok(plant, 'a thing with a name to tap')
      await quiet()
      await page.waitForFunction(() => window.edumonDev.play.wordless() === 1)
      const at = await name(),
        stood = await page.evaluate(() => ({ ...window.edumonDev.g.position }))
      assert.ok(at, 'its place is still known')
      await poke(at)
      await page.waitForTimeout(700)
      assert.equal(await open(), false, 'a finger on a name that has gone opens nothing')
      assert.equal(await page.evaluate(() => window.edumonDev.play.wordless()), 0, 'and brings it back')
      const now = await page.evaluate(() => ({ ...window.edumonDev.g.position }))
      assert.ok(Math.hypot(now.x - stood.x, now.y - stood.y) < 2, 'nobody walks off')
      await poke(await name())
      await shut()
    }
  }
  // An open page is no rest.
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press('Escape')
  await page.locator('#overlay').waitFor({ state: 'visible' })
  await page.evaluate(() => window.edumonDev.play.untouched(26.1))
  await page.waitForTimeout(300)
  assert.equal(await hud(), 1)
  await page.close()
}

// 9. A picture held still is the same picture twice, whatever face the kin has: nothing about it moves in the drawing.
{
  const page = await valley()
  for (const how of ['as it stands', 'stroked']) {
    if (how === 'stroked') {
      // A finger is slower than a kin that runs after a seed: the tap is for one that stands.
      let glad = false
      for (let i = 0; i < 5 && !glad; i++) {
        if (i) await page.waitForTimeout(3500)
        await page.waitForFunction(() => !window.edumonDev.play.state().pal, null, { timeout: 20_000 })
        const at = await page.evaluate(() => {
          const { partner } = window.edumonWorld.stage
          return window.edumonWorld.toScreen({ x: partner.x, y: partner.y - 13 })
        })
        await (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y))
        await page.waitForTimeout(200)
        glad = (await looks(page)).face === 'glad'
      }
      assert.ok(glad, 'it is glad of a stroke')
    }
    const same = await page.evaluate(() => {
      const d = window.edumonDev,
        t = d.g.living.t,
        canvas = document.querySelector('#world')
      const drawn = () => {
        d.g.living.t = t
        window.edumonWorld.draw()
        const px = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
        let h = 0x811c9dc5
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 0x01000193)
        return h >>> 0
      }
      d.stir.exaggerate(0)
      const was = JSON.stringify(d.play.state().look)
      // Shadows are finished a few at a time after arriving (tests/engine.mjs), so the picture may still change once.
      let held = 0
      for (let i = 0, last = -1; i < 600 && held < 40; i++) {
        const now = drawn()
        held = now === last ? held + 1 : 0
        last = now
      }
      d.stir.exaggerate(1)
      return { held, look: was === JSON.stringify(d.play.state().look), face: d.play.state().look.face }
    })
    assert.ok(same.held >= 40 && same.look, `${how}: ${JSON.stringify(same)}`)
    if (how === 'stroked') assert.equal(same.face, 'glad')
  }
  await page.close()
}

// 10. The name of a thing near by does not lie over the face of a kin that stands behind the child, and a tap there is a
// stroke. (It used to be: the child touched the friend, and the card of a flower opened.)
{
  const page = await valley({ minute: DUSK })
  // The rocks are warm at this hour, and it would be off to one: each place is tried until it has stood there a moment.
  const found = await page.evaluate(async (spots) => {
    const d = window.edumonDev,
      w = window.edumonWorld,
      frame = () => new Promise((r) => requestAnimationFrame(r))
    for (const s of spots) {
      const o = d.openSpot({ x: s.x - 6, y: s.y - 16 })
      if (!o) continue
      Object.assign(d.g.position, o)
      const at = { x: o.x + 4, y: o.y - 30 }
      if (!w.paths.walkable(at.x, at.y)) continue
      for (let i = 0; i < 30; i++) {
        w.placePartner(at)
        await frame()
      }
      const { chip, partner, hero } = w.stage
      if (chip && !d.play.state().pal && Math.abs(partner.x - at.x) < 4 && Math.abs(partner.y - at.y) < 4) return { chip, partner, hero }
    }
  }, specimensOf('valley').filter((s) => s.kind === 'flower' && Math.hypot(s.x, s.y) < 700).slice(0, 40).map((s) => ({ x: s.x, y: s.y })))
  assert.ok(found, 'there is a flower to stand by')
  const { chip, partner, hero } = found
  assert.ok(chip.y + chip.h / 2 <= partner.y - 30, `the name is over its ears: ${JSON.stringify(found)}`)
  assert.ok(chip.y > hero.y - 110, 'and still close by')
  await shot(page, 'name')
  const at = await page.evaluate(() => {
    const { partner } = window.edumonWorld.stage
    return window.edumonWorld.toScreen({ x: partner.x, y: partner.y - 13 })
  })
  await (mobile ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y))
  await page.waitForTimeout(250)
  assert.equal((await looks(page)).face, 'glad', 'the tap was a stroke')
  assert.equal(await page.locator('#overlay').isHidden(), true)
  await page.close()
}

assert.deepEqual(errors, [], 'no console errors')
await browser.close()
console.log(`kin: what it was told, it does (${mobile ? 'phone' : 'desktop'})`)
