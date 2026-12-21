// The curious valley art runs without a browser: a stand-in canvas swallows every drawing call, so these
// checks cover the logic around the pictures (cache keys, timing, spots) and that no painter throws.
import test from 'node:test'
import assert from 'node:assert/strict'
import type { Scene, SceneId, Specimen, TaxonId } from '../src/living/types'

function fakeCanvas(): unknown {
  const canvas: Record<string, unknown> = { width: 1, height: 1 }
  const store: Record<string | symbol, unknown> = { canvas }
  const ctx = new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k]
      if (k === 'getImageData')
        return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
      return () => undefined
    },
    set(t, k, v) {
      t[k] = v
      return true
    },
  })
  canvas.getContext = () => ctx
  return canvas
}
;(globalThis as { document?: unknown }).document = { createElement: () => fakeCanvas() }

const { specimenSprite, spriteKey } = await import('../src/art/specimens')
const { paintScene, wheelTopTime } = await import('../src/art/closeups')

const mk = (taxon: TaxonId, kind: Specimen['kind'], extra: Partial<Specimen> = {}): Specimen => ({
  id: `t:${taxon}`,
  region: 'valley',
  kind,
  taxon,
  x: 0,
  y: 0,
  altitude: 0,
  seed: 1,
  scale: 1,
  ...extra,
})

test('the sprite cache key carries every input that changes the picture', () => {
  const wheel = mk('waterwheel', 'structure')
  const a = spriteKey(wheel, { season: 'summer', angle: 0 }),
    b = spriteKey(wheel, { season: 'summer', angle: Math.PI / 12 }),
    c = spriteKey(wheel, { season: 'summer', angle: Math.PI / 4 })
  assert.notEqual(a, b, 'a turn of 15 degrees is a different picture')
  assert.equal(a, c, 'eight spokes look the same every 45 degrees')
  const fall = mk('waterfall', 'water')
  assert.notEqual(spriteKey(fall, { season: 'summer', frame: 1 }), spriteKey(fall, { season: 'summer', frame: 2 }))
  assert.equal(spriteKey(fall, { season: 'summer', frame: 1 }), spriteKey(fall, { season: 'summer', frame: 9 }))
  const oak = mk('oak', 'tree'),
    hollow = mk('oak', 'tree', { feature: 'hollow' })
  const look = { season: 'summer' as const, leaf: 1, colour: 0 }
  assert.notEqual(spriteKey(oak, look), spriteKey(hollow, look))
  assert.notEqual(spriteKey(hollow, look), spriteKey(hollow, { ...look, owl: true }))
  const stones = mk('steppingstones', 'structure')
  assert.notEqual(spriteKey(stones, { season: 'summer' }), spriteKey(stones, { season: 'summer', submerged: true }))
  const flow = mk('flowstone', 'rock'),
    drip = mk('flowstone', 'rock', { feature: 'stalactite' })
  assert.notEqual(spriteKey(flow, look), spriteKey(drip, look))
  const young = mk('beech', 'tree', { tree: { age: 5, height: 3, girth: 10, toWater: 9 } }),
    old = mk('beech', 'tree', { tree: { age: 90, height: 28, girth: 220, toWater: 9 } })
  const bare = { season: 'winter' as const, leaf: 0, colour: 0 }
  assert.notEqual(spriteKey(young, bare), spriteKey(old, bare), 'a young beech holds its dead leaves in winter')
  const holly = (seed: number) => mk('holly', 'tree', { seed })
  // Seeds 1 and 4 give the same build; only the odd one is a berried (female) tree.
  assert.notEqual(spriteKey(holly(1), { season: 'winter' }), spriteKey(holly(4), { season: 'winter' }))
  assert.equal(spriteKey(holly(1), { season: 'summer' }), spriteKey(holly(4), { season: 'summer' }))
})

test('every new taxon paints without throwing, in every look that changes it', () => {
  const rock = { sampleMass: 1, sampleVolume: 1, lichen: 0.3, hasFossil: false }
  const patch = { count: 6, shaded: false }
  const looks = [{ season: 'summer' as const }, { season: 'winter' as const, leaf: 0, colour: 0, fruiting: true }]
  const list: [TaxonId, Specimen['kind'], Partial<Specimen>][] = [
    ['beech', 'tree', {}],
    ['holly', 'tree', {}],
    ['heather', 'shrub', {}],
    ['bluebell', 'flower', { patch }],
    ['sundew', 'flower', { patch }],
    ['reed', 'flower', { patch }],
    ['sphagnum', 'moss', { patch }],
    ['champignon', 'fungus', { patch }],
    ['magnetite', 'rock', { rock }],
    ['flowstone', 'rock', { rock }],
    ['flowstone', 'rock', { rock, feature: 'stalactite' }],
    ['quartz', 'rock', { rock, feature: 'geode' }],
    ['oak', 'tree', { feature: 'hollow' }],
    ['oak', 'tree', { feature: 'scar' }],
    ['pond', 'water', {}],
    ['waterfall', 'water', {}],
    ['millrace', 'water', {}],
    ['waterwheel', 'structure', {}],
    ['millstone', 'structure', {}],
    ['steppingstones', 'structure', {}],
    ['deadlog', 'structure', {}],
  ]
  for (const [taxon, kind, extra] of list)
    for (const look of looks) assert.doesNotThrow(() => specimenSprite(mk(taxon, kind, extra), look), `${taxon} ${look.season}`)
})

test('the red board of the waterwheel is at the top once a turn, in order', () => {
  const times = Array.from({ length: 6 }, (_, i) => wheelTopTime(i, 6, 30))
  assert.deepEqual(times, [2.5, 7.5, 12.5, 17.5, 22.5, 27.5])
  assert.ok(times.every((t) => t > 0 && t < 30))
})

test('every new scene paints, and counting scenes give one spot per thing to count', () => {
  const S = (id: SceneId, taxon: TaxonId, params: Scene['params']): Scene => ({ id, taxon, seed: 5, params })
  const state = { time: 2, running: false, counted: [], applied: [] }
  const ctx = (fakeCanvas() as { getContext: () => CanvasRenderingContext2D }).getContext()
  const run = (scene: Scene, time = 2) => paintScene(ctx, scene, 320, 180, { ...state, time })
  assert.deepEqual(run(S('storm', 'oak', { gap: 5 })), [])
  assert.deepEqual(run(S('lodestone', 'magnetite', { deflection: -30, distance: 20 })), [])
  assert.deepEqual(run(S('moss-squeeze', 'sphagnum', { ml: 90 })), [])
  assert.deepEqual(run(S('cave-drip', 'flowstone', { interval: 3 })), [])
  const wheel = run(S('waterwheel', 'waterwheel', { turns: 6, seconds: 30 }), wheelTopTime(2, 6, 30))
  assert.equal(wheel.length, 6)
  assert.deepEqual(
    wheel.map((s) => s.r > 0),
    [false, false, true, false, false, false],
    'only the turn that is at the top can be tapped',
  )
  const logs = run(S('log-under', 'deadlog', { liceDamp: 4, beetlesDamp: 2, liceDry: 1, beetlesDry: 3 }))
  assert.equal(logs.length, 10)
  assert.equal(run(S('log-under', 'deadlog', { liceDamp: 4, beetlesDamp: 2, liceDry: 1, beetlesDry: 3, view: 'dry' })).length, 4)
  const tray = S('pond-tray', 'pond', { tadpoles: 3, snails: 2, newts: 1 })
  assert.equal(run(tray).length, 6)
  const only = run(S('pond-tray', 'pond', { tadpoles: 3, snails: 2, newts: 1, count: 'snails' }))
  assert.deepEqual(
    only.map((s) => s.r > 0),
    [false, false, false, true, true, false],
  )
  for (const taxon of ['beech', 'holly'] as const) assert.deepEqual(run(S('leaf', taxon, { shape: 'oval' })), [])
  for (const taxon of ['bluebell', 'sundew', 'reed'] as const) {
    assert.deepEqual(run(S('flower', taxon, {})), [])
    assert.ok(Array.isArray(run(S('flower-patch', taxon, { visitors: 2, seconds: 30 }))))
  }
  assert.deepEqual(run(S('fungus', 'champignon', { count: 12 })), [])
  for (const taxon of ['magnetite', 'flowstone'] as const)
    for (const id of ['rock-face', 'rock-scratch', 'rock-acid'] as const) assert.deepEqual(run(S(id, taxon, {})), [])
})
