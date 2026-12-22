// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays on a phone sized touch screen.
//
// The hand is trusted. What a child taps is what the game lights, names, walks to and acts on:
//   1. a tap on a tree with a rock nearer the way lights and names the tree all the way, shakes it on getting there,
//      and a second tap opens the lens on that same tree;
//   2. a tap on water throws a pebble there, and its rings slide downstream;
//   3. a tap on the planks of a bridge crosses it, with no card;
//   4. the airship asleep stirs and opens nothing; a second push gets one line;
//   5. a tap on a far seed head walks to it and picks it, and the button names what it does all along;
//   6. (keys) E in the middle of a walk blows and the walk goes on; a movement key takes over from a walk to a tap;
//   7. E pressed over and over after a breath never opens a card;
//   8. a finger (or the mouse) held on the ground leads the hero, a slide leads at once, lifting stops the hero;
//   9. E with nothing in reach still answers, every time, and opens nothing;
//  10. (touch) a finger that misses a seed head by a little picks it all the same.
//
// Frames are driven by hand, with exact times, so a busy machine cannot change what is measured.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { skipCreator } from './lib/creator.mjs'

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
    const real = window.requestAnimationFrame.bind(window),
      waiting = []
    let now = 0
    window.__byHand = false
    window.requestAnimationFrame = (f) => (window.__byHand ? waiting.push(f) : real((t) => f((now = t))))
    window.__frames = (n) => {
      for (let i = 0; i < n; i++) {
        now += 1000 / 60
        for (const f of waiting.splice(0)) f(now)
      }
    }
  }, RANDOM)
  await page.goto(base)
  await skipCreator(page)
  await page.locator('#hud .dial').waitFor()
  await page.waitForFunction(() => window.edumonDev?.physics?.state().tick > 30, null, { timeout: 15000 })
  // The legs alone: hills and wind have their own checks.
  await page.evaluate(() => {
    const d = window.edumonDev
    d.physics.feelSlope = d.physics.feelWind = false
    window.__byHand = true
  })
  await page.waitForTimeout(100)

  /** Time passes: n frames of a sixtieth of a second. */
  const pass = (n) => page.evaluate((n) => window.__frames(n), n)
  const state = () =>
    page.evaluate(() => {
      const w = window.edumonWorld,
        d = window.edumonDev,
        overlay = document.querySelector('#overlay')
      return {
        x: d.g.position.x,
        y: d.g.position.y,
        held: d.play.state().held,
        rings: d.play.state().pebbles.rings,
        button: document.querySelector('#keys .prompt')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        card: !overlay.hidden,
        says: overlay.hidden ? '' : overlay.innerText.slice(0, 60),
        notice: document.querySelector('#notice')?.innerText ?? '',
        asking: document.body.classList.contains('asking'),
        attending: w.attending,
        nod: d.play.state().beckons,
        glad: d.play.state().glad,
        lit: w.lit.id,
        named: w.lit.named,
      }
    })
  const screen = (p) => page.evaluate((p) => window.edumonWorld.toScreen(p), p)
  const settle = () => page.waitForTimeout(mobile ? 200 : 30)
  async function tap(p) {
    const at = await screen(p)
    if (mobile) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.click(at.x, at.y)
    // A click has its own time to come, which is not the game's.
    await settle()
  }
  /** Puts the hero on open ground near a spot, standing still. */
  async function put(p) {
    await page.evaluate((p) => Object.assign(window.edumonDev.g.position, window.edumonDev.openSpot(p)), p)
    await pass(30)
    return state()
  }
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  const noCard = async (what) => {
    const s = await state()
    assert.equal(s.card, false, `${what} opened a card: ${s.says}`)
    return s
  }
  /** A point on the picture of a specimen that is on the screen, under no button, and picks it. */
  const on = (id, x, y) =>
    page.evaluate(
      ({ id, x, y }) => {
        const w = window.edumonWorld,
          c = w.lit.chip,
          // The name chip of whatever is beside the hero is a button of its own.
          chip = (p) => c && Math.abs(p.x - c.x) < c.w / 2 + 16 && Math.abs(p.y - c.y) < c.h / 2 + 24
        // Not on its very edge, where a browser's whole pixels would land on its neighbour.
        const inside = (p) =>
          [0, 3, -3].every((d) => w.pickAt(p.x + d, p.y) === id && w.pickAt(p.x, p.y + d) === id)
        for (let r = 0; r <= 60; r += 4)
          for (let a = 0; a < 360; a += 30) {
            const p = { x: x + r * Math.cos(a), y: y - 14 + r * Math.sin(a) },
              s = w.toScreen(p)
            if (!chip(p) && inside(p) && document.elementFromPoint(s.x, s.y)?.id === 'world') return p
          }
      },
      { id, x, y },
    )

  // 1. The tree, with a rock on the way.
  {
    const pair = await page.evaluate(async () => {
      const { specimensOf } = await import('/src/living/specimens.ts'),
        all = specimensOf('valley'),
        d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
      const rocks = all.filter((s) => s.kind === 'rock')
      return all
        .filter((s) => s.kind === 'tree' && Math.abs(s.x) < 220 && Math.abs(s.y) < 220)
        .map((tree) => ({ tree, rock: rocks.find((r) => d(r, tree) < 60 && d(r, tree) > 24) }))
        .filter((p) => p.rock)
        .sort((a, b) => d(a.tree, { x: 0, y: 0 }) - d(b.tree, { x: 0, y: 0 }))
        .slice(0, 6)
        .map(({ tree, rock }) => ({
          tree: { id: tree.id, x: tree.x, y: tree.y },
          rock: { x: rock.x, y: rock.y },
        }))
    })
    let did = 0
    for (const { tree, rock } of pair) {
      if (did === 2) break
      const k = 90 / Math.max(1, far(rock, tree))
      await put({ x: rock.x + (rock.x - tree.x) * k * 0.5, y: rock.y + (rock.y - tree.y) * k * 0.5 })
      const spot = await on(tree.id, tree.x, tree.y)
      if (!spot) continue
      await tap(spot)
      let there
      for (let i = 0; i < 60 && !there; i++) {
        await pass(8)
        const s = await noCard('walking to a tree')
        assert.equal(
          s.lit,
          tree.id,
          `what was tapped is what is lit, all the way: ${JSON.stringify([spot, tree, s])}`,
        )
        assert.ok(s.named.length <= 1, 'one name at a time: ' + s.named)
        if (s.attending === tree.id) there = s
        else assert.match(s.button, /Shake · /, 'the button says what will happen there')
      }
      assert.ok(there, 'the hero got to the tree and shook it: ' + tree.id)
      await pass(6)
      assert.match((await state()).button, /Examine · /)
      const again = await on(tree.id, tree.x, tree.y)
      await tap(again)
      await page
        .waitForFunction(() => !document.querySelector('#overlay').hidden, null, { timeout: 3000 })
        .catch(() => {})
      const s = await state()
      assert.equal(s.card, true, 'a second tap on it is the closer look: ' + JSON.stringify([again, s]))
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => document.querySelector('#overlay').hidden)
      await pass(5)
      did++
    }
    assert.ok(did >= 1, 'a tree with a rock beside it was tried')
    console.log(`${did} trees with a rock nearer: lit, named, reached, shaken, and then looked at`)
  }

  // 2 and 3. The river, and the bridge.
  {
    const spots = await page.evaluate(async () => {
      const { river, onBridge } = await import('/src/land.ts'),
        w = window.edumonWorld
      let open
      for (let y = -60; y < 300 && !open; y += 6) {
        const x = river(y)
        let clear = true
        for (let dx = -24; dx <= 24; dx += 8)
          for (let dy = -16; dy <= 32; dy += 8)
            if (w.pickAt(x + dx, y + dy) || onBridge(x + dx, y + dy)) clear = false
        if (clear) open = { x, y }
      }
      return { open, bridge: { x: river(17), y: 17 } }
    })
    await put({ x: spots.open.x - 60, y: spots.open.y })
    const from = await state()
    await tap(spots.open)
    await pass(40)
    const a = await noCard('a tap on water')
    assert.ok(a.rings.length, 'the pebble went in')
    assert.ok(far(a.rings[0], spots.open) < 14, 'where the finger pointed: ' + JSON.stringify(a.rings[0]))
    assert.ok(far(a, from) < 2, 'and the hero stayed where they were')
    await pass(24)
    const b = await state()
    assert.ok(b.rings[0].y > a.rings[0].y + 3, 'the rings ride the river south')
    // From far off, the hero comes to the bank first, and then throws.
    await put({ x: spots.open.x - 150, y: spots.open.y + 60 })
    if ((await screen(spots.open)).x < (mobile ? 380 : 1270)) {
      await tap(spots.open)
      let wet = 0
      for (let i = 0; i < 40 && !wet; i++) {
        await pass(10)
        wet = (await noCard('a tap on far water')).rings.length
      }
      assert.ok(wet, 'the hero came to the water and threw')
    }
    console.log('a pebble goes in where the finger points, and its rings go with the river')

    await put({ x: spots.bridge.x - 90, y: spots.bridge.y })
    // The planks, where no crown hangs over them.
    const deck = await page.evaluate(async (b) => {
      const { specimensOf } = await import('/src/living/specimens.ts'),
        bridges = new Set(
          specimensOf('valley')
            .filter((s) => s.taxon === 'bridge')
            .map((s) => s.id),
        )
      for (let dx = 0; dx < 50; dx += 5)
        for (const x of [b.x - dx, b.x + dx])
          if ([-3, 0, 3].every((d) => bridges.has(window.edumonWorld.pickAt(x + d, b.y + d))))
            return { x, y: b.y }
    }, spots.bridge)
    assert.ok(deck, 'a clear plank')
    await tap(deck)
    await pass(150)
    const on = await noCard('a tap on a bridge')
    assert.ok(far(on, deck) < 10, 'the hero stands on the planks: ' + JSON.stringify([on.x, on.y]))
    console.log('a tap on the bridge crosses it')
  }

  // 4. The airship, asleep.
  {
    await put({ x: 0, y: 0 })
    const ship = { x: -55, y: -70 }
    await tap(ship)
    await pass(6)
    const going = await state()
    assert.equal(going.lit, 'airship')
    assert.match(going.button, /Sleeping airship/)
    await pass(120)
    const one = await noCard('the airship asleep')
    assert.equal(one.notice, '', 'the first push is answered by the ship and no words')
    await tap(ship)
    await pass(20)
    assert.match((await noCard('a second push')).notice, /asleep/)
    console.log('the airship stirs in its sleep, and opens no card')
  }

  // 5, 6 and 7. The seed heads.
  const clocks = () =>
    page.evaluate(() =>
      window.edumonDev.play
        .clocks()
        .filter((c) => c.head === 'clock')
        .map(({ x, y }) => ({ x, y })),
    )
  /** The nearest ripe clock whose own spot on the screen is free. */
  const clear = async (p, min = 40) => {
    for (const c of (await clocks()).sort((a, b) => far(a, p) - far(b, p))) {
      if (far(c, p) < min) continue
      const at = await screen({ x: c.x, y: c.y - 6 })
      if (await page.evaluate((q) => document.elementFromPoint(q.x, q.y)?.id === 'world', at)) return c
    }
  }
  {
    const start = await put({ x: 0, y: 30 }),
      c = await clear(start)
    await tap({ x: c.x, y: c.y - 6 })
    await pass(6)
    assert.match((await state()).button, /^\S+ ?Pick · Seed head/)
    for (let i = 0; i < 40 && !(await state()).held; i++) await pass(10)
    assert.equal((await state()).held, true, 'the clock that was tapped is in the hand')
    await pass(30)
    // Its question may be on the screen the first time: then the button waits, but E does not.
    const s = await state()
    if (!s.asking) assert.match(s.button, /Blow/)
    if (mobile) await page.evaluate(() => window.edumonWorld.interact())
    else {
      const a = await state()
      await page.keyboard.down('d')
      await pass(20)
      const b = await state()
      await page.keyboard.press('e')
      await pass(1)
      const blown = await state()
      assert.equal(blown.held, false, 'E blows in mid step')
      await pass(20)
      const d = await state()
      assert.ok(d.x - b.x > (b.x - a.x) * 0.9, `and the walk goes on: ${a.x} ${b.x} ${d.x}`)
      await page.keyboard.up('d')
    }
    let picked = 0
    // Nine seconds of a child pressing E.
    for (let i = 0; i < 18; i++) {
      await pass(30)
      if ((await state()).held) picked++
      await page.evaluate(() => window.edumonWorld.interact())
      await noCard('E after a breath')
    }
    console.log(`E over and over after a breath: no card, and ${picked} more clocks blown`)
    await page
      .waitForFunction(() => !document.body.classList.contains('asking'), null, { timeout: 15000 })
      .catch(() => {})
    await pass(700)
  }
  if (!mobile) {
    const start = await put({ x: 0, y: 30 }),
      c = await clear(start, 60)
    await tap({ x: c.x, y: c.y - 6 })
    await pass(8)
    const a = await state()
    await page.keyboard.down('a')
    await pass(54)
    await page.keyboard.up('a')
    const b = await noCard('a key in the middle of a walk')
    assert.ok(a.x - b.x > 60, `the key has the hero: ${a.x} to ${b.x}`)
    await pass(120)
    assert.ok(far(await state(), b) < 12, 'and the old walk does not come back')
    assert.equal((await state()).held, false)
    console.log('a movement key takes over from a walk')
  }

  // 8. Leading.
  {
    const cdp = await context.newCDPSession(page)
    const down = (p) =>
        mobile
          ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] })
          : page.mouse.move(p.x, p.y).then(() => page.mouse.down()),
      move = (p) =>
        mobile
          ? cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] })
          : page.mouse.move(p.x, p.y),
      up = () =>
        mobile ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up()
    /** Bare open ground near the hero: nothing to pick there, and free to walk to. */
    const bare = (s, side) =>
      page.evaluate(
        ({ s, side }) => {
          for (let r = 44; r < 110; r += 6)
            for (let a = -60; a <= 60; a += 15) {
              const p = {
                  x: s.x + side * r * Math.cos((a * Math.PI) / 180),
                  y: s.y + r * Math.sin((a * Math.PI) / 180),
                },
                o = window.edumonDev.openSpot(p)
              if (Math.hypot(o.x - p.x, o.y - p.y) > 5) continue
              let free = true
              for (let dx = -10; dx <= 10; dx += 5)
                for (let dy = -10; dy <= 10; dy += 5)
                  if (window.edumonWorld.pickAt(p.x + dx, p.y + dy)) free = false
              const q = window.edumonWorld.toScreen(p)
              if (free && document.elementFromPoint(q.x, q.y)?.id === 'world') return p
            }
        },
        { s, side },
      )
    const s = await put({ x: 10, y: 14 }),
      p = await bare(s, -1)
    assert.ok(p, 'there is bare ground to hold a finger on')
    const at = await screen(p)
    await down(at)
    await settle()
    await pass(6)
    assert.ok(far(await state(), s) < 3, 'a tenth of a second is not a lead yet')
    await pass(30)
    const led = await state()
    assert.ok(far(led, s) > 15, 'held, the finger leads the hero: ' + far(led, s))
    assert.ok(led.x < s.x, 'towards it')
    // The finger slides across the hero to the other side: so does the hero.
    await move({ x: at.x + 60, y: at.y })
    await move({ x: mobile ? 340 : 1000, y: at.y })
    await settle()
    await pass(50)
    const back = await state()
    assert.ok(back.x > led.x + 20, `the hero follows: ${led.x} to ${back.x}`)
    await up()
    await settle()
    await pass(30)
    const rest = await noCard('leading')
    await pass(60)
    assert.ok(far(await state(), rest) < 0.5, 'a lifted finger stops the hero')
    // A slide that starts on a thing is a lead as well, and never a tap on it.
    const c = await clear(rest, 20)
    const q = await screen({ x: c.x, y: c.y - 6 })
    await down(q)
    await move({ x: q.x + (q.x > 200 ? -20 : 20), y: q.y })
    await settle()
    await pass(20)
    assert.ok(far(await state(), rest) > 8, 'a slide leads at once')
    await up()
    await settle()
    await pass(90)
    assert.equal((await state()).held, false, 'and picks nothing')
    console.log('a finger held or slid on the valley leads the hero')
  }

  // 9. Nothing in reach.
  {
    let found
    for (const p of [
      { x: 0, y: 30 },
      { x: -20, y: 40 },
      { x: 20, y: 10 },
      { x: -140, y: 20 },
      { x: 40, y: 110 },
    ]) {
      const s = await put(p)
      if (!s.button) {
        found = s
        break
      }
    }
    assert.ok(found, 'there is a spot with nothing in reach')
    let nods = found.nod
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.edumonWorld.interact())
      await pass(4)
      const s = await noCard('E in the open')
      assert.ok(s.lit || s.nod > nods || s.glad > 0, 'E in the open is answered')
      nods = s.nod
      await pass(120)
    }
    assert.ok(far(await state(), found) < 1)
    console.log('E in the open points something out')
  }

  // 10. A blunt finger.
  if (mobile) {
    let hit
    const s = await put({ x: 0, y: 30 })
    // Fourteen pixels off to the side, on bare grass: well inside a fingertip.
    const miss = await page.evaluate((s) => {
      const w = window.edumonWorld,
        o = w.toScreen({ x: 0, y: 0 }),
        u = w.toScreen({ x: 1, y: 0 }).x - o.x,
        r = 14 / u
      const ripe = window.edumonDev.play.clocks().filter((c) => c.head === 'clock')
      ripe.sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))
      for (const c of ripe)
        for (let a = 0; a < 360; a += 45) {
          const p = {
              x: c.x + r * Math.cos((a * Math.PI) / 180),
              y: c.y - 6 + r * Math.sin((a * Math.PI) / 180),
            },
            at = w.toScreen(p)
          if (
            Math.hypot(c.x - s.x, c.y - s.y) > 40 &&
            !w.pickAt(p.x, p.y) &&
            document.elementFromPoint(at.x, at.y)?.id === 'world'
          )
            return at
        }
    }, s)
    assert.ok(miss, 'a seed head with bare grass beside it')
    await page.touchscreen.tap(miss.x, miss.y)
    await settle()
    for (let i = 0; i < 60 && !hit; i++) {
      await pass(10)
      hit = (await state()).held
    }
    assert.ok(hit, 'a near miss picks the seed head')
    console.log('a near miss with a finger is a hit')
  }

  assert.deepEqual(errors, [])
  console.log('The hand is trusted: PASS')
} finally {
  await browser.close()
}
