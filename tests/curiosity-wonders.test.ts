import test from 'node:test'
import assert from 'node:assert/strict'
import { airTemperature, dewPoint, rainSince, skyAt, snowing, weatherAt } from '../src/living/almanac'
import { DAY } from '../src/living/types'
import { PLACES, placeAt } from '../src/curiosity/geography'
import type { Place, PlaceId, WonderId } from '../src/curiosity/types'
import { WONDERS, WONDER_ORDER, meteorRate, wondersAt, frogStage } from '../src/curiosity/wonders'

const SEEDS = [4242, 7]
const STEP = 20
const YEAR = 365 * DAY
const spot = (id: PlaceId): Place => {
  const at = { x: PLACES[id].x, y: PLACES[id].y, altitude: 0 }
  assert.equal(placeAt(at), id, `${id} centre is in ${id}`)
  return at
}

// Calendar from a different source than the module: a real Date in the non-leap year 2001.
const when = (t: number) => {
  const d = new Date(Date.UTC(2001, 0, 1) + (Math.floor(t / DAY) % 365) * 86400000)
  return d.getUTCMonth() * 100 + 100 + d.getUTCDate() // 1 Aug = 801
}
const within = (t: number, from: number, to: number) => {
  const md = when(t)
  return md >= from && md <= to
}

/** Independent statement of each design-table condition, written from the table, not from wonders.ts. */
const HOME: Record<WonderId, PlaceId> = {
  rainbow: 'sunleaf-meadow',
  'river-mist': 'sunleaf-meadow',
  'dew-webs': 'sunleaf-meadow',
  'hoar-frost': 'sunleaf-meadow',
  'meteor-shower': 'sunleaf-meadow',
  'moon-halo': 'sunleaf-meadow',
  'fairy-ring': 'sunleaf-meadow',
  frogspawn: 'reed-pond',
  'dawn-chorus': 'old-wood',
  'glow-worms': 'heath',
  swallows: 'reed-pond',
  bluebells: 'old-wood',
  'mayfly-swarm': 'willow-banks',
}
const PLACE_SETS: Record<WonderId, PlaceId[] | 'outdoors'> = {
  rainbow: 'outdoors',
  'river-mist': ['sunleaf-meadow', 'willow-banks', 'amber-orchard', 'reed-pond', 'waterfall', 'stepping-stones', 'old-mill', 'coast-path', 'crystal-grove', 'old-wood', 'heath'],
  'dew-webs': 'outdoors',
  'hoar-frost': 'outdoors',
  'meteor-shower': 'outdoors',
  'moon-halo': 'outdoors',
  'fairy-ring': ['sunleaf-meadow'],
  frogspawn: ['reed-pond'],
  'dawn-chorus': 'outdoors',
  'glow-worms': ['heath', 'amber-orchard'],
  swallows: ['sunleaf-meadow', 'willow-banks', 'old-mill', 'reed-pond'],
  bluebells: ['old-wood'],
  'mayfly-swarm': ['willow-banks', 'sunleaf-meadow', 'stepping-stones', 'old-mill'],
}
const rainedWithin30 = (t: number, seed: number) => {
  for (let k = 0; k < 30; k++) if (weatherAt(t - k, seed).rain > 0 && !snowing(t - k, seed, 0)) return true
  return false
}
function holds(id: WonderId, t: number, seed: number, place: PlaceId): boolean {
  const set = PLACE_SETS[id]
  if (set === 'outdoors' ? place === 'echo-cave' : !set.includes(place)) return false
  const s = skyAt(t, seed)
  const w = s.weather
  const off = s.hour - s.sunrise
  const air = airTemperature(t, seed, { altitude: 0 })
  const gap = air - dewPoint(t, seed, 0)
  switch (id) {
    case 'rainbow':
      return s.sun.elevation > 0 && s.sun.elevation <= 42 && w.cover <= 0.92 && rainedWithin30(t, seed)
    case 'river-mist':
      return Math.abs(off) <= 1 && w.windSpeed < 2 && gap <= 1
    case 'dew-webs':
      return off >= -1 && off <= 1.5 && w.state === 'clear' && w.windSpeed < 2 && air > 0.5 && gap <= 1
    case 'hoar-frost':
      return off >= -1 && off <= 1.5 && w.state === 'clear' && w.windSpeed < 2 && air <= 0
    case 'meteor-shower': {
      const night = (t - 720) / DAY
      const nightDay = when(Math.floor(night) * DAY)
      const inShower = (nightDay >= 717 && nightDay <= 824) || (nightDay >= 1204 && nightDay <= 1217)
      return inShower && s.sun.elevation < -12 && (s.hour >= 22 || s.hour < 12) && w.state === 'clear'
    }
    case 'moon-halo':
      return w.cloud === 'cirrus' && s.moon.elevation > 3 && s.moon.lit >= 0.33 && s.sun.elevation <= -6
    case 'fairy-ring':
      return within(t, 901, 1130) && rainSince(t, seed, 72) >= 2
    case 'frogspawn':
      return within(t, 301, 630)
    case 'dawn-chorus':
      return within(t, 401, 630) && off >= -0.5 && off <= 1
    case 'glow-worms':
      return within(t, 615, 815) && s.sun.elevation < -8 && (s.hour >= 21 || s.hour < 2) && w.rain === 0 && air > 10
    case 'swallows':
      return within(t, 410, 920) && s.sun.elevation > 0
    case 'bluebells':
      return within(t, 415, 525) && s.sun.elevation > 0
    case 'mayfly-swarm': {
      const toSunset = s.sunset - s.hour
      return within(t, 501, 630) && toSunset <= 2 && toSunset >= -0.5 && w.windSpeed < 2.5 && w.rain === 0 && air >= 12
    }
  }
}

test('design check: Date calendar agrees with the module on the key days', () => {
  assert.equal(when(223 * DAY), 812) // 12 August
  assert.equal(when(346 * DAY), 1213) // 13 December
  assert.equal(when(0), 101)
})

test('year sweep: each wonder occurs at its place and never outside its conditions, on two seeds', () => {
  const places: PlaceId[] = ['sunleaf-meadow', 'reed-pond', 'old-wood', 'heath', 'willow-banks', 'ridge-summit', 'echo-cave']
  for (const seed of SEEDS) {
    const seen: Partial<Record<WonderId, number>> = {}
    for (let t = 0; t < YEAR; t += STEP) {
      for (const place of places) {
        const at = spot(place)
        for (const id of WONDER_ORDER) {
          const v = WONDERS[id].strength(t, seed, at)
          const want = holds(id, t, seed, place)
          assert.ok(v >= 0 && v <= 1, `${id} strength ${v} out of range`)
          assert.equal(v > 0, want, `${id} seed ${seed} t ${t} at ${place}: strength ${v}, conditions ${want}`)
          if (v > 0) {
            assert.ok(v >= 0.05, `${id} present but below 0.05`)
            if (place === HOME[id]) seen[id] = (seen[id] ?? 0) + 1
          }
        }
      }
    }
    for (const id of WONDER_ORDER) assert.ok((seen[id] ?? 0) > 0, `seed ${seed}: ${id} never happened in a year at ${HOME[id]}`)
  }
})

test('rainbow: never at night, never with the Sun above 42 degrees, always after recent rain', () => {
  for (const seed of SEEDS) {
    let n = 0
    for (let t = 0; t < YEAR; t += 10) {
      const v = WONDERS.rainbow.strength(t, seed, spot('sunleaf-meadow'))
      if (v <= 0) continue
      n++
      const s = skyAt(t, seed)
      assert.ok(s.sun.elevation > 0, `rainbow at night t=${t}`)
      assert.ok(s.sun.elevation <= 42, `rainbow with Sun at ${s.sun.elevation}`)
      assert.ok(rainedWithin30(t, seed), 'rainbow without recent rain')
      // The brighter bows come with the lower Sun.
    }
    assert.ok(n > 0 && n < 400, `rainbows are rare but happen: ${n}`)
  }
})

test('rainbow is brighter with a lower Sun (same rain, same cloud)', () => {
  // Find two rainbow moments and check the one with the lower Sun is not weaker once freshness is equal.
  const seed = SEEDS[0]
  const moments: { el: number; k: number; cover: number; v: number }[] = []
  for (let t = 0; t < YEAR; t += 5) {
    const v = WONDERS.rainbow.strength(t, seed, spot('sunleaf-meadow'))
    if (v > 0) {
      const s = skyAt(t, seed)
      let k = 0
      while (k < 30 && !(weatherAt(t - k, seed).rain > 0)) k++
      moments.push({ el: s.sun.elevation, k, cover: s.weather.cover, v })
    }
  }
  assert.ok(moments.length > 4)
  const low = moments.filter((m) => m.el < 15 && m.k === 0)
  const high = moments.filter((m) => m.el > 30 && m.k === 0)
  if (low.length && high.length) assert.ok(Math.max(...low.map((m) => m.v)) >= Math.max(...high.map((m) => m.v)))
})

test('meteor showers: real windows and peaks, strength rises to the peak and falls after', () => {
  const nightAt = (n: number) => (n + 1) * DAY + 60 // 01:00 after the evening of day n
  // Peak nights: 12 to 13 August (night starting 12 Aug), 13 to 14 December.
  assert.equal(when(223 * DAY), 812)
  assert.equal(when(346 * DAY), 1213)
  const first = (md: number) => [...Array(365).keys()].find((d) => when(d * DAY) === md)!
  for (const [a, peak, b] of [
    [717, 812, 824], // Perseids 17 Jul to 24 Aug
    [1204, 1213, 1217], // Geminids 4 to 17 Dec
  ]) {
    const n0 = first(a),
      np = first(peak),
      n1 = first(b)
    assert.equal(meteorRate(nightAt(n0 - 1)), 0, 'nothing the night before the window')
    assert.equal(meteorRate(nightAt(n1 + 1)), 0, 'nothing the night after the window')
    assert.ok(meteorRate(nightAt(n0)) > 0 && meteorRate(nightAt(n1)) > 0, 'window ends are inside it')
    for (let n = n0; n < np; n++) assert.ok(meteorRate(nightAt(n)) < meteorRate(nightAt(n + 1)), 'rising to the peak')
    for (let n = np; n < n1; n++) assert.ok(meteorRate(nightAt(n)) > meteorRate(nightAt(n + 1)), 'falling after it')
  }
  // The year's best night is a Geminid night (150 an hour beats 100), and the year's best Perseid night is the 12th.
  let best = 0,
    bestN = -1
  for (let n = 0; n < 365; n++) if (meteorRate(nightAt(n)) > best) (best = meteorRate(nightAt(n))), (bestN = n)
  assert.equal(when(bestN * DAY), 1213)
})

test('meteor strength with real weather peaks within days of the peak night, on a clear night after 22:00', () => {
  for (const seed of SEEDS) {
    const bestOf = new Map<string, { v: number; day: number }>()
    for (let t = 0; t < YEAR; t += 10) {
      const v = WONDERS['meteor-shower'].strength(t, seed, spot('sunleaf-meadow'))
      if (v <= 0) continue
      const s = skyAt(t, seed)
      assert.ok(s.hour >= 22 || s.hour < 12, 'after 22:00 only')
      assert.ok(s.sun.elevation < -12 && s.weather.state === 'clear')
      const key = Math.floor(t / DAY) < 300 ? 'perseids' : 'geminids'
      const cur = bestOf.get(key)
      if (!cur || v > cur.v) bestOf.set(key, { v, day: Math.floor(t / DAY) })
    }
    const per = bestOf.get('perseids')!,
      gem = bestOf.get('geminids')!
    assert.ok(Math.abs(per.day - 224) <= 3, `seed ${seed}: best Perseid day ${per.day}`)
    assert.ok(Math.abs(gem.day - 347) <= 3, `seed ${seed}: best Geminid day ${gem.day}`)
  }
})

test('frog stage follows the dates', () => {
  assert.equal(frogStage(30 * DAY), null)
  assert.equal(frogStage(70 * DAY), 'spawn')
  assert.equal(frogStage(120 * DAY), 'tadpoles')
  assert.equal(frogStage(200 * DAY), null)
})

test('wondersAt lists what is happening, strongest first, and nothing in the wrong place', () => {
  const seed = SEEDS[0]
  let checked = 0
  for (let t = 0; t < YEAR && checked < 40; t += 60) {
    const list = wondersAt(t, seed, spot('reed-pond'))
    for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].strength >= list[i].strength)
    for (const w of list) assert.equal(w.strength, WONDERS[w.id].strength(t, seed, spot('reed-pond')))
    if (list.length) checked++
  }
  assert.ok(checked > 10)
  // The bluebell carpet only grows in the Old Wood.
  const may = 130 * DAY + 12 * 60
  assert.ok(WONDERS.bluebells.strength(may, seed, spot('old-wood')) > 0)
  assert.equal(WONDERS.bluebells.strength(may, seed, spot('sunleaf-meadow')), 0)
})

test('every wonder is fully described in plain words with a source', () => {
  assert.deepEqual(Object.keys(WONDERS).sort(), [...WONDER_ORDER].sort())
  assert.equal(WONDER_ORDER.length, 13)
  for (const id of WONDER_ORDER) {
    const w = WONDERS[id]
    assert.equal(w.id, id)
    assert.ok(w.name.length > 2)
    const sentences = w.explain.split(/(?<=\.)\s+/)
    assert.ok(sentences.length >= 2 && sentences.length <= 3, `${id} explain has ${sentences.length} sentences`)
    assert.ok(w.look.length >= 2 && w.look.length <= 4, `${id} look has ${w.look.length}`)
    assert.match(w.source, /https?:\/\//, `${id} cites a source`)
    for (const text of [w.explain, w.when, ...w.look, w.name]) {
      assert.ok(!/[—–]/.test(text), `${id}: no dashes in "${text}"`)
    }
  }
})

// ---------- drawing (against a recording fake canvas) ----------

type Rect = { x: number; y: number; w: number; h: number; style: string; alpha: number }
function fakeCtx(canvas?: Record<string, unknown>) {
  const rects: Rect[] = []
  const calls: Record<string, number> = {}
  let bad = 0
  const state: Record<string, unknown> = { fillStyle: '#000', globalAlpha: 1, canvas }
  const finite = (...n: unknown[]) => n.every((v) => typeof v !== 'number' || Number.isFinite(v))
  const ctx = new Proxy(state, {
    get(t, k: string) {
      if (k in t) return t[k]
      if (k === 'fillRect')
        return (x: number, y: number, w: number, h: number) => {
          if (!finite(x, y, w, h)) bad++
          calls[k] = (calls[k] ?? 0) + 1
          rects.push({ x, y, w, h, style: String(t.fillStyle), alpha: Number(t.globalAlpha) })
        }
      if (k === 'getImageData' || k === 'createImageData')
        return (...a: number[]) => {
          const [w, h] = a.length === 4 ? [a[2], a[3]] : [a[0], a[1]]
          return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }
        }
      return (...a: unknown[]) => {
        if (!finite(...a)) bad++
        calls[k] = (calls[k] ?? 0) + 1
      }
    },
    set(t, k: string, v) {
      t[k] = v
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, rects, calls, bad: () => bad }
}
function installDom() {
  const g = globalThis as unknown as Record<string, unknown>
  g.document = {
    createElement: () => {
      const canvas: Record<string, unknown> = { width: 0, height: 0 }
      canvas.getContext = () => fakeCtx(canvas).ctx
      return canvas
    },
  }
  g.Path2D = class {}
}
const art = await import('../src/art/curiosity')

test('tells: each specimen kind has one, they are brief and rare, and rock glints follow the Sun', () => {
  installDom()
  const kinds = ['tree', 'shrub', 'flower', 'moss', 'fungus', 'rock', 'water', 'structure'] as const
  const seen = new Set(kinds.map((k) => art.tellKindFor(k)))
  assert.deepEqual([...seen].sort(), ['creak', 'glint', 'leaf', 'pollen', 'ripple', 'spore'])
  // On for about a third of the time at most for any specimen: long enough to catch, still now and then.
  for (let seed = 0; seed < 30; seed++) {
    let on = 0
    const N = 4000
    for (let i = 0; i < N; i++) if (art.tellPhase(i * 0.05, seed) !== null) on++
    assert.ok(on / N < 0.42 && on / N > 0.2, `seed ${seed} on ${on / N}`)
  }
  for (const kind of ['leaf', 'pollen', 'glint', 'ripple', 'spore', 'creak'] as const) {
    const f = fakeCtx()
    art.drawTell(f.ctx, { kind, x: 50, y: 50, phase: 0.45, seed: 2, light: 1, sunAzimuth: 120 }, 3)
    assert.ok((f.calls.fillRect ?? 0) > 0, `${kind} draws`)
    assert.equal(f.bad(), 0)
    const rest = fakeCtx()
    art.drawTell(rest.ctx, { kind, x: 50, y: 50, phase: 0, seed: 2 }, 3)
    art.drawTell(rest.ctx, { kind, x: 50, y: 50, phase: 1, seed: 2 }, 3)
    assert.equal(rest.calls.fillRect ?? 0, 0, `${kind} is silent outside its window`)
  }
  const core = (az: number, light: number) => {
    const f = fakeCtx()
    art.drawTell(f.ctx, { kind: 'glint', x: 100, y: 100, phase: 0.5, seed: 1, sunAzimuth: az, light }, 0)
    return f.rects.find((r) => r.style === '#ffffff')
  }
  const east = core(90, 1)!,
    west = core(270, 1)!
  assert.ok(east.x > 100 && west.x < 100, 'glint sits on the Sun side of the rock')
  assert.equal(core(90, 0.1), undefined, 'no sparkle at night or under thick cloud')
  const dull = fakeCtx()
  art.drawTell(dull.ctx, { kind: 'glint', x: 100, y: 100, phase: 0.5, seed: 1, light: 0.1 }, 0)
  assert.ok((dull.calls.fillRect ?? 0) > 0, 'a dull sheen is drawn instead')
})

test('notice bubble draws an icon for each of the six things and then stops', () => {
  installDom()
  for (const icon of ['leaf', 'stone', 'drop', 'sun', 'spark', 'star'] as const) {
    const f = fakeCtx()
    assert.equal(art.drawNotice(f.ctx, { x: 20, y: 20, icon, age: 0.1 }, 0), true)
    assert.equal(f.calls.drawImage, 1)
    assert.equal(art.drawNotice(f.ctx, { x: 20, y: 20, icon, age: 3.5 }, 0), false)
  }
  assert.equal(art.noticeIconFor('rock'), 'stone')
  assert.equal(art.noticeIconFor('water'), 'drop')
  assert.equal(art.noticeIconFor('tree', { night: true }), 'star')
})

test('wonder drawings: all 13 draw when present, nothing at strength 0, no bad numbers', () => {
  installDom()
  const patch = { x: 10, y: 10, w: 80, h: 50, seed: 3 }
  const draws: Record<string, (ctx: CanvasRenderingContext2D, s: number, t: number) => void> = {
    rainbow: (c, s, t) => art.drawRainbow(c, { cx: 200, cy: 260, pxPerDeg: 4, horizonY: 200, strength: s }, t),
    mist: (c, s, t) => art.drawMist(c, { ...patch, strength: s }, t),
    dew: (c, s, t) => art.drawDewWeb(c, { x: 30, y: 30, seed: 4, strength: s, sunny: true }, t),
    frost: (c, s, t) => art.drawHoarFrost(c, { ...patch, strength: s }, t),
    meteor: (c, s, t) => art.drawMeteors(c, { x: 0, y: 0, w: 200, h: 100, seed: 5, strength: s }, t),
    halo: (c, s, t) => art.drawMoonHalo(c, { x: 100, y: 80, pxPerDeg: 3, strength: s }, t),
    ring: (c, s, t) => art.drawFairyRing(c, { x: 60, y: 60, r: 22, seed: 6, strength: s }, t),
    spawn: (c, s, t) => art.drawFrogLife(c, { ...patch, strength: s, stage: 'spawn' }, t),
    tadpoles: (c, s, t) => art.drawFrogLife(c, { ...patch, strength: s, stage: 'tadpoles', growth: 0.8 }, t),
    chorus: (c, s, t) => art.drawDawnChorus(c, { x: 10, y: 40, w: 60, seed: 7, strength: s }, t),
    glow: (c, s, t) => art.drawGlowWorms(c, { ...patch, strength: s }, t),
    swallows: (c, s, t) => art.drawSwallows(c, { ...patch, strength: s }, t),
    bluebells: (c, s, t) => art.drawBluebells(c, { ...patch, strength: s }, t),
    mayflies: (c, s, t) => art.drawMayflies(c, { ...patch, strength: s }, t),
  }
  for (const [name, draw] of Object.entries(draws)) {
    let bad = 0,
      drew = 0
    for (let t = 0; t < 6; t += 0.37) {
      const f = fakeCtx()
      draw(f.ctx, 1, t)
      bad += f.bad()
      drew += (f.calls.fillRect ?? 0) + (f.calls.drawImage ?? 0)
    }
    assert.equal(bad, 0, `${name} makes only finite numbers`)
    assert.ok(drew > 0, `${name} draws at strength 1`)
    const none = fakeCtx()
    draw(none.ctx, 0, 1)
    assert.equal((none.calls.fillRect ?? 0) + (none.calls.drawImage ?? 0), 0, `${name} draws nothing at strength 0`)
  }
})

test('emergence reveals: six species, empty-handed at the start, only the creature at the end', () => {
  installDom()
  for (const id of ['pip', 'stone', 'dew', 'ember', 'volt', 'luna'] as const) {
    let bad = 0
    for (let p = 0; p <= 1.0001; p += 0.02) {
      const f = fakeCtx()
      art.drawReveal(f.ctx, id, 100, 100, Math.min(1, p))
      bad += f.bad()
    }
    assert.equal(bad, 0, `${id} makes only finite numbers`)
    const start = fakeCtx()
    art.drawReveal(start.ctx, id, 100, 100, 0)
    assert.equal(start.calls.drawImage ?? 0, 0, `${id}: no creature yet at 0`)
    assert.ok((start.calls.fillRect ?? 0) > 0, `${id}: something is drawn at 0 (the leaf, geode, drop, shimmer, spark or star)`)
    const end = fakeCtx()
    art.drawReveal(end.ctx, id, 100, 100, 1)
    assert.equal(end.calls.drawImage, 1, `${id}: exactly the creature at 1`)
    assert.equal(end.calls.fillRect ?? 0, 0, `${id}: nothing else at 1`)
  }
})

test('wild idles, stirring signs and instruments draw, and Horolune is faint by day', () => {
  installDom()
  for (const id of ['pip', 'stone', 'dew', 'ember', 'volt', 'luna'] as const) {
    for (let t = 0; t < 30; t += 0.7) {
      const f = fakeCtx()
      const top = art.drawIdle(f.ctx, id, { x: 80, y: 90, daylight: 0.5, sunny: t % 2 > 1, stormy: 0.5, seed: 3 }, t)
      assert.ok(Number.isFinite(top))
      assert.ok((f.calls.drawImage ?? 0) >= 1)
      assert.equal(f.bad(), 0)
      const s = fakeCtx()
      art.drawSign(s.ctx, id, { x: 40, y: 40, windFrom: 200 }, t)
      assert.ok((s.calls.fillRect ?? 0) + (s.calls.drawImage ?? 0) > 0, `${id} sign`)
      assert.equal(s.bad(), 0)
    }
  }
  const alphaOf = (daylight: number) => {
    const f = fakeCtx()
    const used: number[] = []
    const orig = f.ctx.drawImage.bind(f.ctx)
    ;(f.ctx as unknown as { drawImage: unknown }).drawImage = (...a: unknown[]) => {
      used.push(f.ctx.globalAlpha)
      return (orig as (...x: unknown[]) => void)(...a)
    }
    art.drawIdle(f.ctx, 'luna', { x: 50, y: 50, daylight }, 1)
    return used[used.length - 1]
  }
  assert.ok(alphaOf(1) < 0.3 && alphaOf(0) > 0.95)
  const tools = ['stick', 'lens', 'thermometer', 'stopwatch', 'compass', 'borer', 'scratch', 'dropper', 'tally', 'almanac', 'lantern', 'net'] as const
  for (const id of tools) {
    const f = fakeCtx()
    art.drawInstrument(f.ctx, id, { x: 50, y: 50 }, 0.2)
    assert.ok((f.calls.drawImage ?? 0) >= 1, `${id} drawn`)
    assert.equal(f.bad(), 0)
  }
})
