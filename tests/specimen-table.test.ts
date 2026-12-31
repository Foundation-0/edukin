import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { loadGame, saveNews, type Game } from '../src/game'
import { SPECIMEN_TABLE } from '../src/living/specimen-table'
import { altitudeAt, readTable, ringsOf, specimen, specimensOf, toWaterMetres } from '../src/living/specimens'
import { wildClocks } from '../src/play/clocks'
import { keptSpecies, nextNumbers, rowFaults, tableText } from '../tools/specimens-table'

const kept = (file: string) => readFileSync(new URL('./kept/' + file, import.meta.url), 'utf8')
const all = specimensOf('valley')

const species = keptSpecies()
/** How many numbers each kind had when the table was made. */
const FIRST = { tree: 748, shrub: 235, rock: 126, structure: 34, fungus: 98, flower: 397, water: 41, moss: 8 }

test('every row is read as it is written, and no number is used twice', () => {
  assert.equal(tableText(readTable(SPECIMEN_TABLE)), SPECIMEN_TABLE)
  assert.equal(new Set(all.map((s) => s.id)).size, all.length)
})

test('the numbers of each kind rise from top to bottom, so the first of a kind is always the same one', () => {
  const last: Record<string, number> = {}
  for (const s of all) {
    const n = Number(s.id.split(':')[2])
    assert.ok(n > (last[s.kind] ?? 0), `${s.id} stands below ${s.kind} ${last[s.kind]}. Keep the rows in their order.`)
    last[s.kind] = n
  }
})

test('the tool names every row that cannot be right', () => {
  const faults = (extra: string) => {
    const text = SPECIMEN_TABLE + extra + '\n'
    return rowFaults(text, readTable(text))
  }
  assert.deepEqual(rowFaults(SPECIMEN_TABLE, all), [])
  const tree = species.tree.length + 1
  assert.deepEqual(faults(`tree ${tree} oak -600 300 12345 30 5 60`), [])
  assert.deepEqual(faults(`tree ${tree} oakk -600 300 12345 30 5 60`), [`tree ${tree}: there is no species called oakk`])
  assert.deepEqual(faults(`tree ${tree} daisy -600 300 12345 30 5 60`), [`tree ${tree}: daisy is a flower, not a tree`])
  assert.deepEqual(faults('oops 1 oak 300 300 5 6 sun'), ['oops 1: there is no kind called oops'])
  assert.deepEqual(faults('flower 0 daisy 300 300 5 6 sun'), ['flower 0: 0 is not a number a thing can have'])
  const empty = species.flower.indexOf('-') + 1
  assert.deepEqual(faults(`flower ${empty} daisy 300 300 5 6 sun`), [`flower ${empty} was a river lily once. Its number stays empty.`])
  assert.deepEqual(faults('tree 1 oak -600 300 12345 30 5 60'), ['tree 1 is there twice', 'tree 1 was pine and must stay so'])
  assert.deepEqual(faults(`tree ${tree} oak -600 300 12345 30 5`), [
    `tree ${tree} oak -600 300 12345 30 5\n  was read as tree ${tree} oak -600 300 12345 30 5 NaN`,
  ])
})

test('a number keeps its kind and its species for ever', () => {
  // The first list itself is never rewritten: a save made with it must find the same things.
  const first = Object.entries(FIRST).map(([kind, n]) => kind + ' ' + species[kind].slice(0, n).join(' '))
  assert.equal(
    createHash('sha256').update(first.join('\n')).digest('hex'),
    'b2f506ee5c92e157678be8021a826f98afeacbc38b4ce6008fbc63f411ac490e',
    'tests/kept/specimen-species.json: only the end of a list may grow',
  )
  for (const [kind, list] of Object.entries(species))
    for (const [i, name] of list.entries()) {
      const id = `valley:${kind}:${i + 1}`,
        s = specimen(id)
      if (name === '-') {
        assert.equal(s, undefined, `${id} was a river lily once. Its number stays empty.`)
        continue
      }
      assert.ok(s, `${id} is gone. A save may hold it.`)
      assert.equal(s.kind, kind, id)
      assert.equal(s.taxon, name, `${id} became another plant`)
    }
})

test('a new thing gets a number after the last one and stands at the end of the table', () => {
  const first = (id: string) => {
    const [, kind, n] = id.split(':')
    return Number(n) <= (FIRST[kind as keyof typeof FIRST] ?? 0)
  }
  const old = all.filter((s) => first(s.id)).length
  assert.equal(old, Object.values(FIRST).reduce((a, b) => a + b) - species.flower.slice(0, FIRST.flower).filter((name) => name === '-').length)
  assert.ok(all.slice(0, old).every((s) => first(s.id)), 'the first things come first')
  // And the list above knows it, so its number is kept from then on too.
  const next = nextNumbers(all.map((s) => s.id))
  for (const [kind, n] of Object.entries(next))
    assert.equal(n, species[kind].length + 1, `add the new ${kind} at the end of its list in tests/kept/specimen-species.json`)
})

test('a thing may move and new ones may come: each keeps what it is', () => {
  const rows = SPECIMEN_TABLE.trim().split('\n')
  const i = rows.findIndex((row) => row.startsWith('tree 202 '))
  const [kind, n, name, , , ...rest] = rows[i].split(' ')
  const moved = [...rows]
  moved[i] = [kind, n, name, 640, -400, ...rest].join(' ')
  const number = nextNumbers(all.map((s) => s.id)).tree
  moved.push(`tree ${number} apple -600 300 12345 30 5 54`)
  const now = readTable(moved.join('\n'))
  assert.equal(now.length, all.length + 1)
  for (const [k, s] of all.entries()) {
    if (k !== i) assert.deepEqual(now[k], s)
  }
  const was = all[i],
    is = now[i]
  assert.equal(is.id, 'valley:tree:202')
  assert.deepEqual([is.x, is.y], [640, -400])
  assert.deepEqual(
    { ...is, x: 0, y: 0, altitude: 0, tree: { ...is.tree, toWater: 0 } },
    { ...was, x: 0, y: 0, altitude: 0, tree: { ...was.tree, toWater: 0 } },
  )
  // A copy under another name, so the rings are worked out again and not looked up.
  assert.deepEqual(ringsOf({ ...is, id: 'moved' }), ringsOf(was), 'the same tree inside')
  // What the land decides is measured where it stands now.
  assert.notEqual(is.altitude, was.altitude)
  assert.equal(is.altitude, altitudeAt('valley', 640, -400))
  assert.ok(Math.abs(is.tree!.toWater - toWaterMetres(640, -400)) <= 0.05)
  assert.equal(now.at(-1)!.id, `valley:tree:${number}`)
})

test('a long game saved before there was a table comes back whole', () => {
  // Written by the game itself, with the code from before the table.
  const raw = JSON.stringify(JSON.parse(kept('save-before-the-table.json')))
  const store = new Map([['edumon.save.v1', raw]])
  const g = loadGame({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) })
  assert.ok(g)
  assert.equal(saveNews(), undefined, 'nothing had to be mended')
  assert.equal(store.has('edumon.save.v1.rescue'), false)
  const was = JSON.parse(raw) as Game
  assert.deepEqual(g, was)
  assert.equal(JSON.stringify(g), raw)
  // The save is a long one.
  const l = g.living!,
    play = g.play!
  assert.equal(l.readings.length, 240)
  assert.equal(new Set(l.readings.map((r) => r.investigation)).size, 23)
  assert.ok(l.seen.length > 500 && Object.keys(l.picked).length > 40 && play.sown.length === 30)
  assert.deepEqual([g.position, play.den], [{ x: -131.5, y: 62.25 }, { x: -96.75, y: 41.5 }])
  // What was measured on a tree then is still true of that tree.
  for (const r of l.readings) {
    const { tree } = specimen(r.specimen)!
    if (r.investigation === 'tree-height') assert.equal(tree!.height, r.value, r.specimen)
    if (r.investigation === 'tree-girth') assert.equal(tree!.girth, r.value, r.specimen)
    if (r.investigation === 'tree-rings') assert.equal(tree!.age, r.value, r.specimen)
  }
  // Dandelion clocks in a patch are kept under the name of the patch, and so is the one in the hero's hand.
  const clocks = new Set(wildClocks(all, () => true).map((c) => c.key))
  const patches = [...Object.keys(play.blown), play.held!].filter((key) => key.startsWith('p:'))
  assert.ok(patches.length > 30)
  for (const key of patches) assert.ok(clocks.has(key), key)
  assert.ok(specimen(g.curiosity!.asked!['tree-height']!.at))
})
