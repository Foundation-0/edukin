// Run against the Vite dev server (the default) or set BASE_URL to it. MOBILE=1 plays on a phone sized touch screen.
//
// The hand is trusted. What a child taps is what the game lights, names, walks to and acts on:
//   1. a tap on a tree with a rock nearer the way lights and names the tree all the way, shakes it on getting there,
//      and a second tap opens the lens on that same tree;
//   2. a tap on water throws a pebble there, and its rings slide downstream;
//   3. a tap on the planks of a bridge crosses it, with no card;
//   4. the airship asleep stirs and opens nothing; a second push gets one line, wherever on its picture the finger lands;
//   5. a tap on a far seed head walks to it and picks it, and the button names what it does all along;
//   6. (keys) E in the middle of a walk blows and the walk goes on; a movement key takes over from a walk to a tap;
//   7. E pressed over and over after a breath never opens a card;
//   8. a finger (or the mouse) held on the ground leads the hero, a slide leads at once, lifting stops the hero;
//   9. E with nothing in reach still answers, every time, and opens nothing;
//  10. (touch) a finger that misses a seed head by a little picks it all the same;
//  11. just after a breath, a tree that was tapped is shaken by E again, and the button says so;
//  12. a friend who joins with seeds in the air, or is stroked on its round, is drawn in one place and never jumps;
//  13. a tap on a friend in the line is a tap on the friend, with a seed head at its feet;
//  14. a wild kin that is met looks at the hero, walks off, is hidden only once it is out of sight, and comes back;
//  15. a seed head seen just over the hero's hat is picked by a tap on it;
//  16. the name of a thing nearby, which is a button, never lies over the kin, nor over a friend in the line behind, and
//      a tap on that friend is for the friend;
//  17. the hero turns to what the hand does: to a seed head it walked to and picked, and to a plant it brushes;
//  20. while the kin's question is up, the kin does not start to wonder about a show of its own;
//      what comes by itself waits with its words until the question is gone, and what the child touches still answers;
//  21. the button, the light and E are all for that question until the child takes a step, but for a thing in the hand;
//  22. with a pebble in the hand, a tap on the picture of the signpost, the cottage or a flag goes there;
//  23. with a pebble or a seed head in the hand, a tap on the kin is a stroke, on whatever side of the hero it stands;
//  24. with a seed head in the hand, a tap on water throws a pebble from the ground, and the seed head stays.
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
        blowing: d.play.state().blowing,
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
    const ship = await page.evaluate(async () => {
      const { mooring } = await import('/src/land.ts')
      return { x: mooring.x, y: mooring.y - 27 }
    })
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
      assert.equal((await state()).blowing, true, 'E blows in mid step')
      // The chest fills first, and then the seeds go.
      await pass(20)
      assert.equal((await state()).held, false, 'and the clock is blown')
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
    // A slide that starts on a thing is a lead as well, and never a tap on it. (Less than 24 px in a quarter of a
    // second is still a tap: a small finger rolls that far.)
    const c = await clear(rest, 20)
    const q = await screen({ x: c.x, y: c.y - 6 })
    await down(q)
    await move({ x: q.x + (q.x > 200 ? -28 : 28), y: q.y })
    await settle()
    await pass(20)
    assert.ok(far(await state(), rest) > 8, 'a slide leads at once')
    await up()
    await settle()
    await pass(90)
    assert.equal((await state()).held, false, 'and picks nothing')
    // A key takes over from a lead. The button let go later is no tap on the ground under it.
    if (!mobile) {
      const s = await put({ x: 10, y: 14 }),
        at = await screen(await bare(s, -1))
      await down(at)
      await settle()
      await pass(30)
      await page.keyboard.down('d')
      await pass(30)
      const a = await state()
      await up()
      await settle()
      await pass(20)
      const b = await state()
      await page.keyboard.up('d')
      assert.ok(b.x > a.x + 10, `the key still has the hero: ${a.x} to ${b.x}`)
      await pass(20)
    }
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

  // 15. A seed head seen just over the hero's hat. A tap on the hero's middle is still on the hero.
  {
    const spot = await page.evaluate(() => {
      const d = window.edumonDev,
        w = window.edumonWorld
      const ripe = d.play.clocks().filter((c) => c.head === 'clock')
      ripe.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
      for (const c of ripe) {
        const o = d.openSpot({ x: c.x, y: c.y + 24 }),
          other = ripe.some((q) => q !== c && Math.hypot(q.x - c.x, q.y - c.y) < 22)
        if (o && !other && Math.abs(o.x - c.x) < 2 && Math.abs(o.y - c.y - 24) < 2) return { c: { x: c.x, y: c.y }, o }
      }
    })
    assert.ok(spot, 'a seed head with room to stand below it')
    await page.evaluate((o) => Object.assign(window.edumonDev.g.position, o), spot.o)
    await pass(30)
    await tap({ x: spot.o.x, y: spot.o.y - 14 })
    await pass(20)
    assert.equal((await state()).held, false, 'a tap on the hero picks nothing')
    await tap({ x: spot.c.x, y: spot.c.y - 7 })
    let hit
    for (let i = 0; i < 30 && !hit; i++) {
      await pass(10)
      hit = (await state()).held
    }
    assert.ok(hit, 'the seed head over the hat is picked')
    await page.keyboard.press('e')
    await pass(400)
    console.log('a seed head just over the hat is picked')
  }

  // 11. E just after a breath, beside a tree that was tapped.
  {
    const trees = await page.evaluate(async () => {
      const { specimensOf } = await import('/src/living/specimens.ts')
      return specimensOf('valley')
        .filter((s) => s.kind === 'tree')
        .map(({ id, x, y }) => ({ id, x, y }))
    })
    const start = await put({ x: 0, y: 30 }),
      c = await clear(start)
    await tap({ x: c.x, y: c.y - 6 })
    for (let i = 0; i < 40 && !(await state()).held; i++) await pass(10)
    await page.evaluate(() => window.edumonWorld.interact())
    await pass(100)
    const s = await state()
    assert.equal(s.held, false)
    let tree
    for (const t of trees.sort((a, b) => far(a, s) - far(b, s)).slice(0, 12)) {
      const spot = await on(t.id, t.x, t.y)
      if (!spot) continue
      await tap(spot)
      await pass(4)
      if ((await state()).lit === t.id) {
        tree = t
        break
      }
    }
    assert.ok(tree, 'a tree to tap')
    let there
    for (let i = 0; i < 40 && !there; i++) {
      await pass(8)
      there = (await state()).attending === tree.id
    }
    assert.ok(there, 'the hero got there and shook it')
    await pass(6)
    for (let i = 0; i < 2; i++) {
      assert.match((await state()).button, /Shake · /, 'the button says what E does')
      await page.evaluate(() => window.edumonWorld.interact())
      await pass(20)
      await noCard('E on a tree just after a breath')
    }
    console.log('just after a breath E shakes the tree again, and the button says so')
  }

  // 12. The new friend, frame by frame.
  const kin = (n) =>
    page.evaluate((n) => {
      const out = []
      for (let i = 0; i < n; i++) {
        window.__frames(1)
        const s = window.edumonDev.play.state(),
          p = window.edumonDev.physics.state().drawn.partner
        out.push({ x: p.x, y: p.y, cheering: !!s.cheering, pal: !!s.pal })
      }
      return out
    }, n)
  const steady = (seen, what) => {
    for (let i = 1; i < seen.length; i++)
      assert.ok(far(seen[i], seen[i - 1]) < 14, `${what}: ${JSON.stringify(seen.slice(i - 1, i + 1))}`)
  }
  const join = (id) =>
    page.evaluate((id) => {
      const h = window.edumonDev.g.position
      window.edumonDev.befriend(id, { x: h.x + 30, y: h.y + 4 })
    }, id)
  {
    const s = await put({ x: -30, y: 40 })
    await page.evaluate((s) => {
      for (let i = 0; i < 8; i++) window.edumonDev.play.dropSeed(s.x - 60 - i * 8, s.y - 30 - i * 12)
    }, s)
    await join('pip')
    const seen = await kin(240)
    assert.ok(seen[5].cheering && seen.some((q) => !q.cheering), 'it cheered, and was done')
    assert.ok(!seen.some((q) => q.cheering && q.pal), 'and was not off after seeds meanwhile')
    steady(seen, 'joining with seeds in the air')
    // Another child's first friend, stroked on its round.
    await page.evaluate(() => (window.edumonDev.g.team.length = 0))
    await put({ x: -30, y: 40 })
    await join('ember')
    await kin(80)
    const at = await page.evaluate(() => window.edumonWorld.partnerAt())
    await tap({ x: at.x, y: at.y - 12 })
    const round = await kin(130)
    assert.ok((await state()).glad > 0 && round[0].cheering, 'it was stroked on its round')
    steady(round, 'stroked on its round')
    console.log('a new friend is in one place, seeds or strokes or none')
  }

  // 13. A friend in the line, with a seed head at its feet.
  {
    await join('pip')
    await pass(200)
    const at = await page.evaluate(() => {
      const d = window.edumonDev,
        w = window.edumonWorld,
        ripe = d.play.clocks().filter((c) => c.head === 'clock')
      let tries = 0
      for (const c of ripe) {
        const o = d.openSpot({ x: c.x + 60, y: c.y })
        if (!o || Math.hypot(o.x - c.x, o.y - c.y) > 70) continue
        if (++tries > 30) return
        // Carried far off and back, the line lies down afresh behind the hero.
        Object.assign(d.g.position, { x: o.x, y: o.y > 0 ? o.y - 900 : o.y + 900 })
        window.__frames(2)
        Object.assign(d.g.position, o)
        window.__frames(3)
        const f = w.friends()[0]
        if (!f || !ripe.some((k) => Math.hypot(k.x - f.x, k.y - (f.y - 6)) < 10)) continue
        const q = w.toScreen({ x: f.x, y: f.y - 12 })
        if (document.elementFromPoint(q.x, q.y)?.id === 'world') return { x: f.x, y: f.y - 12 }
      }
    })
    assert.ok(at, 'a friend stands by a seed head')
    await tap(at)
    await page
      .waitForFunction(() => !document.querySelector('#overlay').hidden, null, { timeout: 3000 })
      .catch(() => {})
    const s = await state()
    assert.equal(s.card, true, 'the friend answers, and not the seed head: ' + s.button)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.querySelector('#overlay').hidden)
    await pass(5)
    console.log('a tap on a friend by a seed head is on the friend')
  }

  // 16. The name of the thing nearby is a button. It never lies over the kin, where a stroke would press it.
  {
    // No names are up while a new friend is welcomed.
    for (let i = 0; i < 80 && (await page.locator('body.celebrating').count()); i++) {
      await pass(15)
      await page.waitForTimeout(150)
    }
    const seen = await page.evaluate(async () => {
      const { specimensOf } = await import('/src/living/specimens.ts')
      const d = window.edumonDev,
        w = window.edumonWorld,
        over = [],
        heads = []
      let names = 0
      for (const s of specimensOf('valley').filter((s) => ['rock', 'shrub', 'flower'].includes(s.kind)).slice(0, 90)) {
        // The kin stands a step to the left of a hero who has just been put down.
        const o = d.openSpot({ x: s.x + 26, y: s.y - 2 })
        if (!o || Math.hypot(o.x - s.x, o.y - s.y) > 40) continue
        Object.assign(d.g.position, { x: o.x, y: o.y > 0 ? o.y - 900 : o.y + 900 })
        window.__frames(2)
        Object.assign(d.g.position, o)
        window.__frames(40)
        const c = w.lit.chip,
          k = w.partnerAt()
        if (!c) continue
        names++
        if (Math.abs(c.x - k.x) < c.w / 2 + 6 && Math.abs(c.y - (k.y - 12)) < c.h / 2 + 6) over.push(s.id)
        // The head sits on its stalk, six units over the foot. A chip pushed up to the edge of the view has nowhere to go.
        for (const q of d.play.clocks())
          if (q.head === 'clock' && Math.abs(c.x - q.x) < c.w / 2 && Math.abs(c.y - (q.y - 6)) < c.h / 2 + 2 && c.y - w.stage.camera.y > 40) heads.push([s.id, q.x, q.y])
      }
      return { names, over, heads }
    })
    assert.ok(seen.names >= 15, 'names to look at: ' + seen.names)
    assert.deepEqual(seen.over, [], 'a name lies over the kin')
    assert.deepEqual(seen.heads, [], 'a name lies over a ripe seed head, and a tap there opens a card')
    console.log(`${seen.names} names, none of them over the kin or a ripe seed head`)
  }

  // 4b. The airship from behind, where the ground under a tap on the balloon can be walked on. It is still the airship.
  {
    await put({ x: -20, y: -60 })
    await tap({ x: -55, y: -92 })
    await pass(240)
    assert.doesNotMatch((await noCard('a tap high on the balloon')).notice, /approaching/)
    await tap({ x: -55, y: -92 })
    await pass(60)
    assert.match((await noCard('a second tap there')).notice, /asleep/)
  }

  // 16a. A tap on the kin is for the kin, so what lies behind it does not light up under the finger.
  {
    const spot = await page.evaluate(async () => {
      const { specimensOf } = await import('/src/living/specimens.ts')
      const d = window.edumonDev,
        w = window.edumonWorld
      for (const s of specimensOf('valley').filter((s) => s.kind === 'shrub' || s.kind === 'rock')) {
        const o = d.openSpot({ x: s.x + 24, y: s.y + 26 }),
          k = d.openSpot({ x: s.x, y: s.y + 10 })
        if (!o || !k || Math.hypot(o.x - s.x, o.y - s.y) > 50 || Math.hypot(k.x - s.x, k.y - s.y) > 16 || Math.hypot(k.x - o.x, k.y - o.y) < 24) continue
        Object.assign(d.g.position, o)
        window.__frames(2)
        w.placePartner(k)
        window.__frames(20)
        const at = w.partnerAt(),
          p = { x: at.x, y: at.y - 13 },
          q = w.toScreen(p)
        if (w.pickAt(p.x, p.y) === s.id && !d.play.over?.(p) && document.elementFromPoint(q.x, q.y)?.id === 'world') return { id: s.id, q }
      }
    })
    assert.ok(spot, 'a kin in front of something')
    if (!mobile) {
      const before = (await state()).glad
      await page.mouse.move(spot.q.x, spot.q.y)
      await page.mouse.down()
      await pass(3)
      assert.equal((await state()).lit, undefined, 'nothing behind the kin lights up')
      await page.mouse.up()
      await settle()
      await pass(3)
      assert.ok((await state()).glad > before, 'and the kin is stroked')
      await page.mouse.move(2, 2)
      await pass(120)
    }
  }

  // 16b. The same with a line of friends behind the hero.
  {
    const alone = await page.evaluate(() => {
      const d = window.edumonDev,
        was = JSON.stringify({ team: d.g.team, emerged: d.g.curiosity.emerged })
      for (const id of ['pip', 'ember', 'dew', 'volt', 'stone'])
        if (!d.g.team.some((m) => m.id === id)) {
          d.g.team.push({ ...d.g.team[0], id })
          d.g.curiosity.emerged[id] = 0
        }
      d.render()
      return was
    })
    await pass(30)
    const line = await page.evaluate(async () => {
      const { specimensOf } = await import('/src/living/specimens.ts')
      const d = window.edumonDev,
        w = window.edumonWorld,
        over = [],
        close = []
      let names = 0,
        farthest = 0
      for (const s of specimensOf('valley').filter((s) => ['rock', 'shrub', 'tree'].includes(s.kind)).slice(0, 60)) {
        for (const side of [26, -26]) {
          const o = d.openSpot({ x: s.x + side, y: s.y + 12 })
          if (!o || Math.hypot(o.x - s.x, o.y - s.y) > 44) continue
          Object.assign(d.g.position, { x: o.x, y: o.y > 0 ? o.y - 900 : o.y + 900 })
          window.__frames(1)
          Object.assign(d.g.position, o)
          window.__frames(12)
          const c = w.lit.chip
          if (!c || c.y - w.stage.camera.y < 44) continue
          names++
          // A tree carries its name up in its crown.
          if (s.kind !== 'tree') farthest = Math.max(farthest, Math.abs(o.y - c.y))
          for (const f of w.friends()) {
            if (Math.abs(c.x - f.x) >= c.w / 2 + 6) continue
            if (Math.abs(c.y - (f.y - 12)) < c.h / 2 + 6) over.push([s.id, f.id])
            else if (c.y < f.y && c.y > f.y - 70) close.push({ o, id: f.id })
          }
        }
      }
      return { names, over, close, farthest }
    })
    assert.ok(line.names >= 30, 'names to look at: ' + line.names)
    assert.deepEqual(line.over, [], 'a name lies over a friend in the line')
    assert.ok(line.farthest < 110, `friends carry a name ${line.farthest} units off`)
    assert.ok(line.close.length, 'a name that had to make room for a friend')
    // The tap where that name would have been opens the friend's own page.
    let asked = 0
    for (const { o, id } of line.close) {
      if (asked === 2) break
      await page.evaluate((o) => {
        const p = window.edumonDev.g.position
        Object.assign(p, { x: o.x, y: o.y > 0 ? o.y - 900 : o.y + 900 })
        window.__frames(2)
        Object.assign(p, o)
        window.__frames(30)
      }, o)
      const at = await page.evaluate((id) => {
        const w = window.edumonWorld,
          f = w.friends().find((f) => f.id === id),
          far = (q, p) => Math.hypot(q.x - p.x, q.y - p.y),
          p = { x: f.x, y: f.y - 12 },
          q = w.toScreen(p)
        // Alone under the finger, and not under a button of the page.
        const clear = w.friends().every((g) => g.id === id || far(g, f) > 26) && far(w.partnerAt(), f) > 34 && far(w.stage.hero, f) > 34
        return clear && document.elementFromPoint(q.x, q.y)?.id === 'world' ? p : undefined
      }, id)
      if (!at) continue
      asked++
      await tap(at)
      await page.waitForFunction(() => !document.querySelector('#overlay').hidden, null, { timeout: 3000 }).catch(() => {})
      const name = await page.evaluate(async (id) => (await import('/src/game.ts')).species[id].name, id),
        s = await state()
      assert.ok(s.card && s.says.includes(name), `the tap is for ${name}: ${s.says} ${s.button}`)
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => document.querySelector('#overlay').hidden)
      await pass(5)
    }
    assert.ok(asked, 'a friend that could be tapped')
    // 16c. With a pebble in the hand there are two buttons. Whichever way the friends stand, each can be read and pressed.
    for (const [way, from, to] of [
      ['down', { x: 0, y: -194 }, { x: 0, y: -50 }],
      ['up', { x: 0, y: -50 }, { x: 0, y: -194 }],
    ]) {
      const two = await page.evaluate(
        ({ from, to }) => {
          const d = window.edumonDev,
            w = window.edumonWorld,
            p = d.g.position
          Object.assign(p, from)
          window.__frames(3)
          w.placePartner({ x: from.x + 20, y: from.y + 4 })
          window.__frames(30)
          w.physics.drop('pebble', p.x + 9, p.y + 3)
          window.__frames(30)
          w.interact()
          window.__frames(60)
          w.walkTo(to)
          window.__frames(150)
          return { holding: d.play.state().holding, names: w.names() }
        },
        { from, to },
      )
      assert.equal(two.holding, 'pebble', 'a pebble in the hand, walking ' + way)
      assert.equal(two.names.length, 2, 'to throw and to drop: ' + JSON.stringify(two))
      const [a, b] = two.names
      assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, `walking ${way}, one button lies on the other: ${JSON.stringify(two.names)}`)
      await tap({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
      const flew = await page.evaluate(() => {
        const d = window.edumonDev,
          h = window.edumonWorld.stage.hero
        let far = 0
        for (let i = 0; i < 20; i++) {
          window.__frames(1)
          for (const q of d.play.looseNow()) if (q.state !== 'rest' && Math.hypot(q.x - h.x, q.y - h.y) < 90) far = Math.max(far, Math.hypot(q.x - h.x, q.y - h.y))
        }
        return { far, holding: d.play.state().holding }
      })
      assert.equal(flew.holding, 'none', 'the pebble is out of the hand')
      assert.ok(flew.far < 18, `walking ${way}, "Drop" lets it fall and does not throw it ${flew.far} units`)
    }
    await page.evaluate((was) => {
      const d = window.edumonDev,
        { team, emerged } = JSON.parse(was)
      d.g.team = team
      d.g.curiosity.emerged = emerged
      d.render()
    }, alone)
    await pass(5)
    console.log(`${line.names} names, none of them over a friend in the line, and ${asked} taps were for the friend`)
  }

  // 16d. The kin follows, and what it has already passed is not its own: a tap there is for the ground.
  {
    const behind = await page.evaluate(() => {
      const w = window.edumonWorld,
        d = window.edumonDev,
        team = JSON.stringify(d.g.team)
      // One kin alone, for a friend in the line would stand just there.
      d.g.team = d.g.team.filter((m) => m.id === d.g.lead)
      d.render()
      Object.assign(d.g.position, { x: 0, y: -20 })
      window.__frames(3)
      w.placePartner({ x: 0, y: 8 })
      w.walkTo({ x: 0, y: -194 })
      window.__frames(70)
      const k = w.partnerAt()
      // Below it, clear of what it may be thinking over its head.
      return { p: { x: k.x, y: k.y - 13 + 40 }, y: w.stage.hero.y, glad: d.play.state().glad, team }
    })
    await tap(behind.p)
    await pass(60)
    const s = await state()
    assert.equal(s.glad, behind.glad, 'the kin is not stroked from 40 units off')
    assert.ok(s.y > behind.y, `the hero turns back to where the finger was: ${s.y} from ${behind.y}`)
    await page.evaluate((team) => {
      window.edumonDev.g.team = JSON.parse(team)
      window.edumonDev.render()
    }, behind.team)
    await settle()
  }

  // 16e. A kin in front of a flag is tapped where it is drawn, and so is a friend. The flag still answers for itself.
  {
    const flag = { x: -148, y: 19 },
      s = await put({ x: flag.x + 60, y: flag.y + 30 }),
      by = { x: flag.x + 14, y: flag.y + 8 }
    await pass(30)
    await page.evaluate((p) => (window.edumonWorld.placePartner(p), window.__frames(2)), by)
    const was = (await state()).glad
    await tap({ x: by.x, y: by.y - 13 })
    await pass(10)
    const now = await state()
    assert.equal(now.glad, was + 1, `the kin by the flag is stroked: ${now.notice}`)
    assert.doesNotMatch(now.notice, /flag/i)
    await pass(200)
    await page.evaluate((p) => (window.edumonWorld.placePartner(p), window.__frames(2)), { x: s.x + 20, y: s.y + 8 })
    await tap({ x: flag.x + 0.5, y: flag.y - 22 })
    await pass(200)
    assert.match((await state()).notice, /^The flag /, 'a tap on the flag itself is for the flag')
    // Beside the slope of the cottage's roof a kin is seen, and the box of the cottage is not in its way.
    const roof = { x: -202, y: -120 }
    await put({ x: roof.x - 34, y: roof.y + 4 })
    await pass(200)
    await page.evaluate((p) => (window.edumonWorld.placePartner(p), window.__frames(2)), roof)
    const before = (await state()).glad
    await tap({ x: roof.x, y: roof.y - 13 })
    await pass(10)
    const after = await state()
    assert.ok(after.glad === before + 1 && !after.card, `the kin beside the roof is stroked: ${after.glad} from ${before}, ${after.says}`)
    const was2 = await page.evaluate(() => {
      const d = window.edumonDev,
        was = JSON.stringify({ team: d.g.team, emerged: d.g.curiosity.emerged })
      d.g.team = ['pip', 'dew', 'ember'].map((id) => ({ id, level: 5, mastery: 0, xp: 0, hp: 33, battles: 0 }))
      d.g.team.sort((a, b) => (b.id === d.g.lead) - (a.id === d.g.lead))
      for (const m of d.g.team) d.g.curiosity.emerged[m.id] ??= 0
      d.render()
      return was
    })
    await put({ x: flag.x - 60, y: flag.y + 24 })
    await pass(30)
    let friend
    for (let i = 0; i < 60 && !friend; i++) {
      friend = await page.evaluate(
        ({ flag, i }) => {
          const w = window.edumonWorld
          if (i % 12 === 0) w.walkTo({ x: flag.x + 120, y: flag.y + 24 })
          window.__frames(4)
          const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
          return w.friends().find((f) => {
            const dx = Math.abs(f.x - flag.x)
            return dx > 7 && dx < 17 && f.y > flag.y + 1 && f.y < flag.y + 26 && w.friends().every((g) => g.id === f.id || far(g, f) > 20) && far(w.partnerAt(), f) > 30 && far(w.stage.hero, f) > 34
          })
        },
        { flag, i },
      )
    }
    assert.ok(friend, 'a friend that passes the flag')
    await tap({ x: friend.x, y: friend.y - 12 })
    await page.waitForFunction(() => !document.querySelector('#overlay').hidden, null, { timeout: 3000 }).catch(() => {})
    assert.ok((await state()).card, `the tap is for the friend in front of the flag: ${(await state()).notice}`)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.querySelector('#overlay').hidden)
    await page.evaluate((was) => {
      const d = window.edumonDev,
        { team, emerged } = JSON.parse(was)
      d.g.team = team
      d.g.curiosity.emerged = emerged
      d.render()
    }, was2)
    await settle()
  }

  // 14. A wild kin with nothing wrong with it.
  {
    const wild = () => page.evaluate(() => window.edumonWorld.leaving[0])
    const w = await page.evaluate(() => {
      const w = window.edumonWorld.placeWild('pip', { x: 335, y: -123 })
      window.edumonWorld.halt()
      return w
    })
    const s = await put({ x: w.x - 30, y: w.y + 6 })
    await pass(70)
    const here = () =>
      page.evaluate((w) => window.edumonWorld.wildHere().some((q) => q.id === 'pip' && Math.hypot(q.x - w.x, q.y - w.y) < 60), w)
    assert.ok(await here(), 'a wild one stands there')
    await tap({ x: w.x, y: w.y - 14 })
    await pass(40)
    const met = await wild()
    assert.ok(met?.looking && !met.hid, 'met, it is still there: ' + JSON.stringify(met))
    assert.ok(far(met, w) < 1 && met.face === (s.x > w.x ? 1 : -1), 'and looks at the hero')
    // A mouse left lying where the kin was does not tell where it has gone.
    if (!mobile) {
      const m = await screen({ x: w.x, y: w.y - 14 })
      await page.mouse.move(m.x + 3, m.y)
    }
    let last = met,
      looks = 0
    for (let i = 0; i < 400 && !last.hid; i++) {
      await pass(3)
      const now = await wild()
      assert.ok(far(now, last) < 12, 'it walks: ' + JSON.stringify([last, now]))
      if (i > 24 && far(now, last) === 0) looks++
      last = now
    }
    assert.ok(last.hid && far(last, w) > 40, 'it went some way: ' + JSON.stringify(last))
    assert.ok(last.cover === 5 || !last.seen, 'and is gone only once it is behind something or out of the picture')
    assert.ok(looks > 5 || !last.seen, 'after a look back')
    await pass(6)
    const lit = await page.evaluate(() => window.edumonWorld.lit)
    assert.ok(lit.id !== 'pip' && !lit.named?.some((n) => /Spriglet/.test(n)), 'and no name stands over the hiding place: ' + JSON.stringify(lit))
    assert.doesNotMatch((await state()).notice, /wanders|looks at you/, 'nobody says what the child can see')
    assert.equal(await here(), false)
    let back
    for (let i = 0; i < 80 && !back; i++) {
      await pass(60)
      const now = await wild()
      if (now && !now.hid) assert.ok(now.back)
      back = !now
    }
    assert.ok(back && (await here()), 'later it has come back')
    // Met again, and seen as it comes out: whoever goes up to it then does meet it.
    const again = () => page.evaluate(() => window.edumonWorld.wildHere().find((q) => q.id === 'pip'))
    let q = await again()
    await tap({ x: q.x, y: q.y - 14 })
    for (let i = 0; i < 200 && !(await wild())?.hid; i++) await pass(12)
    let out
    for (let i = 0; i < 400 && !out; i++) {
      await pass(20)
      const now = await wild()
      if (now && !now.hid && now.back && now.cover === 0) out = now
    }
    assert.ok(out, 'it comes out in plain view')
    await tap({ x: out.x, y: out.y - 14 })
    let met2 = false
    for (let i = 0; i < 150 && !met2; i++) {
      await pass(6)
      assert.doesNotMatch((await state()).notice, /approaching from the path/, 'no path was in the way')
      met2 = !!(await wild())?.looking
    }
    assert.ok(met2, 'it waited, and was met')
    console.log('a wild kin looks, walks off behind something, and comes back')
  }

  /** E is pressed and let go again at once. */
  const press = () =>
    page.evaluate(() => {
      window.edumonWorld.interact()
      window.edumonWorld.interactUp()
    })

  // 17. Walked up to from every side, what the hand reaches for is what the hero looks at.
  {
    const facing = () => page.evaluate(() => window.edumonDev.physics.state().hero.facing)
    /** Whether the hero looks at a spot. Near a diagonal there are two ways that do. */
    const looksAt = async (p) => {
      const s = await state(),
        dx = p.x - s.x,
        dy = p.y - s.y,
        across = Math.abs(dx),
        along = Math.abs(dy),
        way = await facing()
      const ok =
        (across * 1.3 >= along && way === (dx > 0 ? 'right' : 'left')) || (along * 1.3 >= across && way === (dy > 0 ? 'down' : 'up'))
      return ok ? '' : `faces ${way} with it at ${dx.toFixed(0)}, ${dy.toFixed(0)}`
    }
    const wrong = [],
      sides = [{ x: 0, y: -60 }, { x: 0, y: 60 }, { x: -60, y: 0 }, { x: 60, y: 0 }]
    let picked = 0
    const all = (await clocks()).sort((a, b) => far(a, { x: 0, y: 0 }) - far(b, { x: 0, y: 0 }))
    // Heads with no other close by, so that the one tapped is the one picked.
    const alone = all.filter((c) => !all.some((q) => q !== c && far(q, c) < 22)).slice(0, 24)
    for (const c of alone) {
      if (picked === 4) break
      const from = sides[picked],
        o = await put({ x: c.x + from.x, y: c.y + from.y }),
        at = await screen({ x: c.x, y: c.y - 6 })
      if (far(o, c) < 36 || !(await page.evaluate((q) => document.elementFromPoint(q.x, q.y)?.id === 'world', at))) continue
      await tap({ x: c.x, y: c.y - 6 })
      for (let i = 0; i < 60 && !(await state()).held; i++) await pass(4)
      if (!(await state()).held) continue
      picked++
      for (const n of [1, 30]) {
        await pass(n)
        const miss = await looksAt(c)
        if (miss) wrong.push(`${n} frames after picking it ${miss}`)
      }
      // The hand is emptied for the next one.
      await press()
      await pass(260)
    }
    assert.ok(picked >= 3, 'seed heads were walked to and picked: ' + picked)

    // On the way somewhere else, a tap on a seed head in reach picks it, and the hero looks round at it.
    // It is tried from both sides: the wind bares heads all day, and few of them have open ground beside them.
    let round = 0
    const passed = []
    const passing = (await clocks()).filter((c, i, all) => !all.some((q) => q !== c && far(q, c) < 22))
    for (const [c, way] of passing.flatMap((c) => [[c, 1], [c, -1]])) {
      if (round) break
      const o = await put({ x: c.x + 12 * way, y: c.y + 2 }),
        at = await screen({ x: c.x, y: c.y - 6 }),
        there = { x: o.x + 100 * way, y: o.y }
      if (far(o, c) > 16 || (o.x - c.x) * way < 8) {
        passed.push('no room beside it')
        continue
      }
      if (!(await page.evaluate((q) => document.elementFromPoint(q.x, q.y)?.id === 'world', at))) {
        passed.push('a button over it')
        continue
      }
      if (await page.evaluate((p) => window.edumonWorld.pickAt(p.x, p.y), there)) {
        passed.push('something grows where the way would lead')
        continue
      }
      await tap(there)
      await pass(8)
      const s = await state()
      if (s.held || (s.x - o.x) * way < 1 || far(s, c) > 24) {
        passed.push(`not on the way past it: ${JSON.stringify([c, o, s])}`)
        continue
      }
      await tap({ x: c.x, y: c.y - 6 })
      await pass(3)
      if (!(await state()).held) {
        passed.push(`not picked: ${JSON.stringify([c, s, await state()])}`)
        continue
      }
      round++
      const miss = await looksAt(c)
      if (miss) wrong.push(`picking it on the way past ${miss}`)
      await press()
      await pass(260)
    }
    assert.ok(round, `a seed head was picked on the way past (${passing.length} looked at): ${passed.join('; ').slice(0, 3000)}`)

    const plants = await page.evaluate(async () => {
      const { specimensOf } = await import('/src/living/specimens.ts')
      return specimensOf('valley')
        .filter((s) => s.kind === 'shrub' || s.kind === 'tree')
        .map(({ id, x, y, block }) => ({ id, x, y, foot: y + (block?.dy ?? 0) }))
        .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
        .slice(0, 12)
    })
    let touched = 0
    for (const t of plants) {
      if (touched === 3) break
      await put({ x: t.x + (touched % 2 ? 20 : -20), y: t.y + (touched % 2 ? -70 : 70) })
      const spot = await on(t.id, t.x, t.y)
      if (!spot) continue
      await tap(spot)
      let there = false
      for (let i = 0; i < 60 && !there; i++) {
        await pass(4)
        there = (await state()).attending === t.id
      }
      if (!there) continue
      touched++
      await pass(20)
      const miss = await looksAt({ x: t.x, y: t.foot })
      if (miss) wrong.push(`touching ${t.id} it ${miss}`)
    }
    assert.ok(touched >= 2, 'plants were walked to and touched: ' + touched)
    assert.deepEqual(wrong, [], 'the hero looks at what the hand does')
    console.log(`${picked} seed heads picked and ${touched} plants touched on arrival, each looked at`)
  }

  // What the blocks below share: open ground by the start, a thing for the hand, and the kin beside the hero.
  if (!(await page.evaluate(() => window.edumonDev.g.team.length))) {
    await page.evaluate(() => window.edumonDev.befriend('pip', { x: window.edumonDev.g.position.x - 34, y: window.edumonDev.g.position.y + 4 }))
    for (let i = 0; i < 80 && (i < 4 || (await page.locator('body.celebrating').count())); i++) {
      await pass(15)
      await page.waitForTimeout(150)
    }
  }
  /** What is in the hand, and what the hero has thrown and dropped so far. */
  const inHand = () => page.evaluate(() => window.edumonDev.play.state().holding)
  const flown = () => page.evaluate(() => window.edumonDev.physics.log().filter((f) => f.kind === 'thrown' && f.by === 'hero').at(-1)?.t ?? 0)
  const empty = async () => {
    if ((await inHand()) === 'clock') {
      await press()
      await pass(150)
    } else if ((await inHand()) !== 'none') {
      await page.evaluate(() => window.edumonWorld.drop())
      await pass(40)
    }
    assert.equal(await inHand(), 'none')
  }
  const lay = async (dx, dy) => {
    const p = await page.evaluate(([dx, dy]) => {
      const d = window.edumonDev,
        p = { x: d.g.position.x + dx, y: d.g.position.y + dy }
      d.play.drop('pebble', p.x, p.y)
      return p
    }, [dx, dy])
    await pass(3)
    return p
  }
  const holdPebble = async () => {
    if ((await inHand()) === 'pebble') return
    await empty()
    const p = await lay(14, 4)
    await tap({ x: p.x, y: p.y - 2 })
    await pass(40)
    assert.equal(await inHand(), 'pebble')
  }
  const holdClock = async () => {
    if ((await inHand()) === 'clock') return
    await empty()
    for (let n = 0; n < 6 && (await inHand()) !== 'clock'; n++) {
      const at = await state(),
        c = (await clocks()).sort((a, b) => far(a, at) - far(b, at))[n]
      await put({ x: c.x - 16, y: c.y + 4 })
      await tap({ x: c.x, y: c.y - 6 })
      for (let i = 0; i < 12 && (await inHand()) !== 'clock'; i++) await pass(10)
    }
    assert.equal(await inHand(), 'clock')
    await pass(40)
  }
  const kinAt = (dx, dy) =>
    page.evaluate(([dx, dy]) => {
      const h = window.edumonDev.g.position
      window.edumonWorld.placePartner({ x: h.x + dx, y: h.y + dy })
    }, [dx, dy])
  /** Open ground, with nothing on it to tap for some way round. */
  const lawn = () =>
    page.evaluate(async () => {
      const { specimensOf } = await import('/src/living/specimens.ts'),
        grown = specimensOf('valley'),
        w = window.edumonWorld,
        d = window.edumonDev,
        clocks = d.play.clocks()
      for (let r = 0; r < 700; r += 20)
        for (let a = 0; a < 24; a++) {
          const o = d.openSpot({ x: Math.cos(a) * r, y: Math.sin(a) * r + 20 })
          if (!o || clocks.some((c) => Math.hypot(c.x - o.x, c.y - o.y) < 40)) continue
          if (grown.some((s) => Math.hypot(s.x - o.x, s.y - o.y) < 60)) continue
          let bare = !w.pickAt(o.x + 48, o.y)
          for (let k = 0; k < 8 && bare; k++)
            for (const q of [20, 32]) {
              const x = o.x + Math.cos((k * Math.PI) / 4) * q,
                y = o.y + Math.sin((k * Math.PI) / 4) * q
              if (!w.paths.walkable(x, y) || w.pickAt(x, y) || w.pickAt(x, y - 12)) bare = false
            }
          if (bare) return o
        }
    })
  const green = await lawn()
  assert.ok(green, 'a bare bit of grass')
  const bubble = page.locator('.ask')
  /** The kin asks its question aloud. */
  const ask = async () => {
    await page.evaluate(() => window.edumonDev.wondering('tree-height', { companion: window.edumonDev.g.lead }))
    await bubble.waitFor()
    await pass(3)
    // The press that asked is not taken for the one that answers.
    await page.waitForTimeout(400)
  }
  const pressButton = async () => {
    await pass(1)
    if (mobile) await page.locator('#keys .prompt').tap()
    else await page.keyboard.press('e')
    await settle()
  }

  // 20. One question at a time.
  {
    const show = () => page.evaluate(() => window.edumonDev.play.state().show ?? null)
    /** Somewhere a show can be had, looked for from the clock `first` on. The kin begins to wonder about it. */
    const wonder = async (first = 0) => {
      for (let n = first; n < first + 60; n++) {
        const c = (await clocks())[n]
        if (!c) break
        await put({ x: c.x - 30, y: c.y + 6 })
        await kinAt(-30, 4)
        await pass(2)
        if (!(await page.evaluate(() => window.edumonDev.physics.show('show-downwind')))) continue
        // A thought that was begun before the kin was moved is let go first.
        for (let i = 0; i < 12; i++) {
          await pass(20)
          if ((await show())?.phase === 'wonder') return true
        }
      }
      return false
    }
    /** Asks for a show until the wind and the ground suit one: then it has truly begun. */
    const begun = async () => {
      for (let i = 0; i < 40; i++) {
        if (await page.evaluate(() => window.edumonDev.physics.show('show-downwind'))) return true
        await pass(20)
      }
      return false
    }
    // A gust may empty the clock at any time, or blow so that a seed would show nothing. Then no show can be had here,
    // and what the question does to one cannot be seen: the same again by another clock.
    let could = false
    for (let i = 0; i < 6 && !could; i++) {
      if (i) {
        await page.keyboard.press('Escape')
        await bubble.waitFor({ state: 'detached' })
      }
      assert.ok(await wonder(i * 5), 'the kin wonders about a show of its own')
      await ask()
      await pass(10)
      assert.equal(await show(), null, 'it has asked aloud, and thinks of nothing else')
      could = await begun()
    }
    assert.ok(could, 'a show could be had here with the question up')
    await pass(10)
    assert.equal(await show(), null, 'and the question ends it before it is seen')
    // News waits for the end of the question. An answer to the child does not.
    const line = () => page.locator('#notice').innerText()
    const say = (text, kind) => page.evaluate(([text, kind]) => window.edumonDev.say(text, 6000, kind), [text, kind])
    await say('The heath fire is out.', 'news')
    await page.waitForTimeout(100)
    assert.doesNotMatch(await line(), /heath fire/, 'news waits while the kin asks')
    await say('Oak bark is rough.', 'answer')
    assert.match(await line(), /Oak bark/, 'what the child touches answers')
    assert.match((await state()).button, /Let's look/)
    await page.keyboard.press('Escape')
    await bubble.waitFor({ state: 'detached' })
    await page.locator('#notice', { hasText: 'The heath fire is out.' }).waitFor({ timeout: 9000 })
    // Read, and put away, with whatever came after it: under a line of words no show begins.
    for (let i = 0; i < 20 && (await line()); i++) {
      await page.evaluate(() => document.querySelector('#notice').click())
      await page.waitForTimeout(400)
    }
    assert.equal(await line(), '')
    assert.ok((await begun()) || (await wonder()), 'and one can be had with the question put away')
    await pass(10)
    assert.equal((await show())?.phase, 'wonder', 'with the question put away it is free to')
    // The child goes off, and the kin lets it be.
    await put(green)
    for (let i = 0; i < 20 && (await show()); i++) await pass(30)
    assert.equal(await show(), null)
    console.log('one question at a time')
  }

  // 21. The question over the kin's head, and everything that says what E does.
  {
    await put(green)
    await empty()
    await kinAt(-34, 4)
    await ask()
    const p = await lay(14, 4)
    await pass(10)
    let s = await state()
    assert.match(s.button, /Let's look/, 'the button says what E will do')
    assert.equal(s.lit, undefined, 'and nothing is lit that E is not for')
    assert.equal(await page.evaluate(() => window.edumonWorld.lit.chip ?? null), null, 'and no chip offers something else')
    // What is taken into the hand comes first, for all of them.
    await tap({ x: p.x, y: p.y - 2 })
    await pass(40)
    assert.equal(await inHand(), 'pebble')
    assert.match((await state()).button, /Throw/)
    const before = await flown()
    await pressButton()
    if (!mobile) await page.keyboard.up('e')
    await pass(40)
    assert.ok((await flown()) > before, 'the button said Throw, and it was thrown')
    assert.equal(await bubble.count(), 1, 'the question still stands')
    assert.match((await state()).button, /Let's look/)
    const from = await state()
    await pressButton()
    await pass(24)
    s = await state()
    assert.equal(await bubble.count(), 0)
    assert.ok(far(s, from) > 10, 'the hero is off to look')
    await page.evaluate(() => window.edumonWorld.halt())
    // After a step the button and E are for what the child has walked up to.
    await put(green)
    await ask()
    await put({ x: green.x + 24, y: green.y })
    await lay(14, 4)
    await pass(10)
    assert.equal(await bubble.count(), 1)
    assert.match((await state()).button, /Pick up · Pebble/)
    await pressButton()
    await pass(40)
    assert.equal(await inHand(), 'pebble', 'the button said Pick up, and it is in the hand')
    await page.keyboard.press('Escape')
    await bubble.waitFor({ state: 'detached' })
    await empty()
    // A child who blows presses more than once. The second press is not the answer to the question.
    await put(green)
    await holdClock()
    await put(green)
    await kinAt(-34, 4)
    await ask()
    assert.match((await state()).button, /Blow/)
    await press()
    await pass(12)
    assert.equal(await inHand(), 'none', 'the first press blows')
    assert.doesNotMatch((await state()).button, /Let's look/, 'and the button does not turn into the answer under the finger')
    await press()
    await pass(12)
    assert.equal(await bubble.count(), 1, 'a second press leaves the question where it is')
    assert.ok(!(await state()).card)
    await page.keyboard.press('Escape')
    await bubble.waitFor({ state: 'detached' })
    await page.evaluate(() => window.edumonWorld.halt())
    console.log("the button and E agree while the kin's question is up")
  }

  // 22. The pictures of the signpost, the cottage and a flag.
  {
    const marks = await page.evaluate(async () => {
      const land = await import('/src/land.ts'),
        { sites } = await import('/src/sites.ts').catch(() => ({}))
      return { sign: land.sign, home: land.home, flag: sites?.[0] ?? { x: -148, y: 8 } }
    })
    for (const [name, at, up] of [
      ['signpost', marks.sign, 24],
      ['cottage', marks.home, 40],
      ['flag', marks.flag, 24],
    ]) {
      await put({ x: at.x + 6, y: at.y + 62 })
      await holdPebble()
      const p = { x: at.x, y: at.y - up }
      const picked = await page.evaluate((p) => window.edumonWorld.pickAt(p.x, p.y), p)
      assert.ok(['sign', 'home', 'site'].includes(picked), `${name}: the tap is on its picture: ${picked}`)
      const before = await flown(),
        from = await state()
      await tap(p)
      let s
      for (let i = 0; i < 40; i++) {
        await pass(6)
        s = await state()
        if (s.card || far(s, from) > 24) break
      }
      assert.equal(await flown(), before, `${name}: nothing is thrown at it`)
      assert.equal(await inHand(), 'pebble', `${name}: the pebble stays in the hand`)
      assert.ok(s.card || far(s, from) > 24, `${name}: the hero goes there: ` + JSON.stringify(s))
      for (let i = 0; i < 30 && !(await state()).card; i++) await pass(6)
      await page.waitForTimeout(100)
      if ((await state()).card) {
        await page.keyboard.press('Escape')
        await page.waitForFunction(() => document.querySelector('#overlay').hidden)
        await pass(5)
      }
    }
    // The clock in the hero's own hand is in front of them all: a tap on it blows, whatever it is drawn over.
    for (const [name, at] of [
      ['signpost', marks.sign],
      ['cottage', marks.home],
      ['flag', marks.flag],
    ])
      for (const dx of [-14, 0]) {
        await holdClock()
        await put({ x: at.x + dx, y: at.y + 4 })
        // With the kin close behind the hero too, whose body is then right behind the clock.
        await kinAt(12, -14)
        await pass(3)
        const side = await page.evaluate(() => ({ left: -9, right: 9 })[window.edumonDev.physics.state().hero.facing] ?? 7),
          from = await state(),
          p = { x: from.x + side, y: from.y - 33 }
        await tap(p)
        await pass(40)
        assert.equal(await inHand(), 'none', `${name} ${dx}: a tap on the clock in the hand blows it`)
        assert.ok(!(await state()).card, `${name} ${dx}: and opens nothing`)
      }
    await put(green)
    await holdPebble()
    const before = await flown()
    await tap({ x: green.x + 48, y: green.y })
    await pass(10)
    assert.ok((await flown()) > before, 'a tap on the bare ground still throws')
    console.log('a tap on the picture of a sign, the cottage or a flag goes there, whatever is in the hand')
  }

  // 23. The kin, all round the hero.
  {
    // A Spriglet runs ahead of a seed head and after every seed. Another kin keeps by the hero's side.
    const led = await page.evaluate(() => {
      const { g } = window.edumonDev,
        led = g.lead
      if (!g.team.some((m) => m.id === 'stone')) g.team.push({ ...g.team[0], id: 'stone' })
      g.lead = 'stone'
      return led
    })
    for (const [what, hold] of [
      ['pebble', holdPebble],
      ['clock', holdClock],
    ]) {
      await hold()
      await put(green)
      for (let k = 0; k < 8; k++) {
        // Until its last stroke is over, or while it is after a seed, the kin has a place of its own.
        const by = { x: Math.cos((k * Math.PI) / 4) * 31, y: Math.sin((k * Math.PI) / 4) * 31 }
        let kin
        for (let i = 0; i < 60 && !kin; i++) {
          await pass(20)
          await kinAt(by.x, by.y)
          await pass(1)
          const at = await page.evaluate(() => window.edumonWorld.partnerAt())
          if (!(await state()).glad && far(at, { x: green.x + by.x, y: green.y + by.y }) < 3) kin = at
        }
        assert.ok(kin, `the kin stands at ${k * 45} degrees`)
        const before = (await state()).glad
        await tap({ x: kin.x, y: kin.y - 8 })
        await pass(2)
        assert.equal(await inHand(), what, `the kin at ${k * 45} degrees: the ${what} stays in the hand`)
        assert.ok((await state()).glad > before, `the kin at ${k * 45} degrees is stroked, with a ${what} in the hand`)
        await pass(20)
      }
      // The kin close by, and the tap on the hero all the same: that is for the hand.
      await kinAt(-31, 0)
      await pass(1)
      const h = await state()
      await tap({ x: h.x, y: h.y - 16 })
      await pass(40)
      assert.equal(await inHand(), 'none', `a tap on the hero lets go of the ${what}`)
    }
    await page.evaluate((led) => void (window.edumonDev.g.lead = led), led)
    console.log('a tap on the kin strokes it on every side of the hero, whatever is in the hand')
  }

  // 24. Water, with a seed head in the hand.
  {
    await holdClock()
    const open = await page.evaluate(async () => {
      const { river, onBridge } = await import('/src/land.ts'),
        w = window.edumonWorld
      for (let y = -60; y < 300; y += 6) {
        const x = river(y)
        let clear = true
        for (let dx = -24; dx <= 24; dx += 8)
          for (let dy = -16; dy <= 32; dy += 8) if (w.pickAt(x + dx, y + dy) || onBridge(x + dx, y + dy)) clear = false
        if (clear) return { x, y }
      }
    })
    for (const [what, from] of [
      ['from the bank', { x: open.x - 60, y: open.y }],
      ['from farther off', { x: open.x - 130, y: open.y + 40 }],
    ]) {
      await put(from)
      await pass(240)
      assert.equal((await state()).rings.length, 0, 'the water is still')
      await tap(open)
      let wet = []
      for (let i = 0; i < 50 && !wet.length; i++) {
        await pass(8)
        wet = (await state()).rings
      }
      assert.ok(wet.length, `${what}: a pebble goes in`)
      assert.ok(far(wet[0], open) < 16, `${what}: where the finger pointed: ` + JSON.stringify([wet[0], open]))
      assert.equal(await inHand(), 'clock', `${what}: the seed head stays in the hand`)
    }
    console.log('a tap on water throws a pebble with a seed head in the hand')
  }

  // 25. A kin that is ready to grow, right in front of a tool that lies there.
  {
    await empty()
    const tool = await page.evaluate(async () => {
      const { INSTRUMENT_SPOTS } = await import('/src/living/kit.ts'),
        w = window.edumonWorld
      return Object.entries(INSTRUMENT_SPOTS)
        .map(([id, p]) => ({ id, x: p.x, y: p.y }))
        .find((p) => w.pickAt(p.x, p.y - 6) === p.id)
    })
    assert.ok(tool, 'a tool that still lies in the valley')
    await put({ x: tool.x - 34, y: tool.y + 8 })
    const led = await page.evaluate(() => window.edumonDev.g.lead)
    assert.equal(await page.evaluate((id) => window.edumonDev.evolve(id), led), true)
    let grows
    for (let i = 0; i < 12 && !grows; i++) {
      const h = await state()
      await kinAt(tool.x - h.x, tool.y + 6 - h.y)
      await pass(1)
      const k = await page.evaluate(() => window.edumonWorld.partnerAt())
      await tap({ x: k.x, y: k.y - 13 })
      await pass(2)
      grows = await page.evaluate(() => window.edumonWorld.ceremony?.id)
      const s = await state()
      assert.ok(!s.card, 'no card about the tool: ' + s.says)
      assert.ok(far(s, h) < 3, 'and the hero does not walk off to it')
    }
    assert.equal(grows, led, 'a tap on the kin is for the kin, whatever lies behind it')
    console.log('a tap on a kin ready to grow starts its moment, with a tool behind it')
  }

  assert.deepEqual(errors, [])
  console.log('The hand is trusted: PASS')
} finally {
  await browser.close()
}
