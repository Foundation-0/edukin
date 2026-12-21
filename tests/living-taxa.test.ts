import test from 'node:test'
import assert from 'node:assert/strict'
import { taxa, taxon, taxaOf } from '../src/living/taxa'
import type { TaxonId, SpecimenKind } from '../src/living/types'

const ids: TaxonId[] = [
  'oak',
  'willow',
  'birch',
  'alder',
  'apple',
  'pine',
  'spruce',
  'bramble',
  'hazel',
  'bilberry',
  'dogrose',
  'clover',
  'dandelion',
  'daisy',
  'foxglove',
  'waterlily',
  'flyagaric',
  'bracket',
  'granite',
  'basalt',
  'sandstone',
  'limestone',
  'marble',
  'slate',
  'quartz',
  'river',
  'cottage',
  'signpost',
  'fence',
  'bridge',
  'standingstone',
  'beech',
  'holly',
  'heather',
  'bluebell',
  'sundew',
  'reed',
  'sphagnum',
  'champignon',
  'magnetite',
  'flowstone',
  'pond',
  'waterfall',
  'millrace',
  'waterwheel',
  'millstone',
  'steppingstones',
  'deadlog',
]

test('every taxon id is present and matches its key', () => {
  assert.deepEqual(Object.keys(taxa).sort(), [...ids].sort())
  for (const id of ids) assert.equal(taxon(id).id, id)
})

test('3 to 5 facts, a summary, and at least one https source each', () => {
  for (const id of ids) {
    const t = taxa[id]
    assert.ok(t.facts.length >= 3 && t.facts.length <= 5, `${id} facts`)
    assert.ok(t.summary.length > 0 && t.unknown.length > 0 && t.common.length > 0, id)
    assert.ok(t.sources.length >= 1, `${id} sources`)
    for (const s of t.sources) assert.match(s.url, /^https:\/\//, `${id} ${s.url}`)
    for (const f of t.facts) assert.doesNotMatch(f, /—/, `${id} em dash`)
  }
})

test('trait blocks match the kind', () => {
  for (const id of ids) {
    const t = taxa[id]
    assert.equal(!!t.tree, t.kind === 'tree', id)
    assert.equal(!!t.shrub, t.kind === 'shrub', id)
    assert.equal(!!t.flower, t.kind === 'flower', id)
    assert.equal(!!t.fungus, t.kind === 'fungus', id)
    assert.equal(!!t.rock, t.kind === 'rock', id)
  }
})

test('rock hardness, fizz, parents and density', () => {
  const rocks = taxaOf('rock')
  assert.equal(rocks.length, 9)
  for (const t of rocks) {
    const r = t.rock!
    assert.ok(r.hardness >= 1 && r.hardness <= 10, t.id)
    assert.ok(r.density > 2 && r.density < (t.id === 'magnetite' ? 5.3 : 3.5), t.id)
  }
  const fizzing = rocks
    .filter((t) => t.rock!.fizzes)
    .map((t) => t.id)
    .sort()
  assert.deepEqual(fizzing, ['flowstone', 'limestone', 'marble'])
  assert.equal(taxa.slate.rock!.parent, 'mudstone')
  assert.equal(taxa.marble.rock!.parent, 'limestone')
  assert.equal(taxa.granite.rock!.family, 'igneous')
  assert.equal(taxa.sandstone.rock!.family, 'sedimentary')
  // Magnetite is the heavy black one that pulls a compass; flowstone is calcite, so it fizzes like limestone.
  assert.equal(taxa.magnetite.rock!.fizzes, false)
  assert.ok(taxa.magnetite.rock!.density > 5 && taxa.magnetite.rock!.hardness >= 5 && taxa.magnetite.rock!.hardness <= 6.5)
  assert.equal(taxa.flowstone.rock!.hardness, 3, 'calcite scratches with a coin')
  assert.equal(taxa.flowstone.rock!.family, 'mineral')
})

test('flowering and fruiting ranges sit inside 0 to 364 and run forward', () => {
  const ok = (r: [number, number], id: string) => {
    assert.ok(r[0] >= 0 && r[1] <= 364 && r[0] < r[1], `${id} ${r}`)
  }
  for (const t of taxaOf('shrub')) {
    ok(t.shrub!.flowers, t.id)
    if (t.shrub!.fruit) ok(t.shrub!.fruit, t.id)
  }
  for (const t of taxaOf('flower')) ok(t.flower!.flowers, t.id)
})

test('tree traits are plausible', () => {
  for (const t of taxaOf('tree')) {
    const tr = t.tree!
    assert.ok(tr.maxHeight > 3 && tr.maxHeight <= 45, t.id)
    assert.ok(tr.k > 0 && tr.k < 0.2, t.id)
    assert.ok(tr.girthRate >= 1 && tr.girthRate <= 5, t.id)
    assert.ok(tr.wetTolerance >= 0 && tr.wetTolerance <= 1, t.id)
    assert.ok(tr.coldTolerance >= 0 && tr.coldTolerance <= 1, t.id)
    // Holly is the one broadleaf evergreen.
    assert.equal(tr.evergreen, tr.group === 'conifer' || t.id === 'holly', t.id)
  }
  assert.ok(taxa.willow.tree!.wetTolerance > 0.9 && taxa.alder.tree!.wetTolerance > 0.9)
  assert.ok(taxa.pine.tree!.coldTolerance > taxa.oak.tree!.coldTolerance)
})

test('fungi partners are real tree taxa', () => {
  for (const t of taxaOf('fungus')) {
    // The fairy ring champignon feeds on grass roots, not a tree, so it has no partner tree.
    assert.ok(t.fungus!.partners.length > 0 || t.id === 'champignon')
    for (const p of t.fungus!.partners) assert.equal(taxa[p].kind, 'tree')
  }
  assert.equal(taxa.flyagaric.fungus!.poisonous, true)
})

test('taxaOf groups by kind', () => {
  const kinds: SpecimenKind[] = ['tree', 'shrub', 'flower', 'moss', 'fungus', 'rock', 'water', 'structure']
  assert.equal(
    kinds.reduce((n, k) => n + taxaOf(k).length, 0),
    ids.length,
  )
  assert.equal(taxaOf('tree').length, 9)
  assert.deepEqual(
    taxaOf('moss').map((x) => x.id),
    ['sphagnum'],
  )
})

test('slate is layered, quartz is not called the commonest mineral, Stonehenge is in the past tense', () => {
  assert.equal(taxa.slate.rock!.layered, true)
  assert.ok(taxa.quartz.facts.every((f) => !/is the most common mineral/.test(f)))
  assert.ok(taxa.standingstone.facts.some((f) => /once set/.test(f)))
  assert.doesNotMatch(taxa.waterlily.summary, /pond/)
})

test('the new taxa: beech and holly grow; bluebell, sundew and reed flower in their own months; sphagnum is a moss', () => {
  assert.equal(taxa.beech.tree!.leaf, 'oval')
  assert.equal(taxa.beech.tree!.margin, 'smooth')
  assert.equal(taxa.holly.tree!.margin, 'toothed')
  assert.ok(taxa.bluebell.flower!.flowers[0] < taxa.sundew.flower!.flowers[0])
  assert.ok(taxa.reed.flower!.pollinators.includes('wind'))
  assert.equal(taxa.sphagnum.kind, 'moss')
  assert.equal(taxa.champignon.fungus!.role, 'decomposer')
  for (const id of ['pond', 'waterfall', 'millrace'] as const) assert.equal(taxa[id].kind, 'water')
  for (const id of ['waterwheel', 'millstone', 'steppingstones', 'deadlog'] as const) assert.equal(taxa[id].kind, 'structure')
})
