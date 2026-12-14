import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  battleBackdrop,
  backdropFor,
  companion,
  encounter,
  fight,
  join,
  loadGame,
  newGame,
  saveGame,
  active,
  type Game,
} from '../src/game'
import { PLACES } from '../src/curiosity/geography'
import type { PlaceId } from '../src/curiosity/types'
import { lessons } from '../src/lessons'
import { tellRange } from '../src/fieldwork'

function store() {
  const m = new Map<string, string>()
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  }
}

function withBattle(): Game {
  const g = newGame()
  join(g, 'pip', 5)
  encounter(g, 'pip')
  g.battle = { foe: companion('pip'), turn: 1, participants: [], log: 'x' }
  return g
}

test('R1-3: a damaged or missing curiosity record never costs the save, even with a saved battle', () => {
  const s = store()
  const g = withBattle()
  assert.equal(saveGame(g, s), true)
  const key = [...s.m.keys()][0]
  for (const bad of [undefined, {}, { emerged: null }, null, 5, { emerged: [] }, { emerged: { pip: 1 } }]) {
    const h = JSON.parse(JSON.stringify(g))
    if (bad === undefined) delete h.curiosity
    else h.curiosity = bad
    s.setItem(key, JSON.stringify(h))
    const r = loadGame(s)
    assert.ok(r, 'save kept for curiosity ' + JSON.stringify(bad))
    assert.equal(r.team[0].id, 'pip')
    assert.ok(r.curiosity!.emerged.pip !== undefined, 'the team species counts as emerged')
    assert.equal(r.battle?.foe.id, 'pip', 'the saved battle with a known kind resumes')
  }
})

test('R1-3: a saved wild one that never emerged drops the battle, not the save', () => {
  const s = store()
  const g = withBattle()
  saveGame(g, s)
  const key = [...s.m.keys()][0]
  const h = JSON.parse(JSON.stringify(g))
  h.battle.foe = companion('stone')
  h.curiosity = { emerged: { pip: 0 } }
  s.setItem(key, JSON.stringify(h))
  const r = loadGame(s)
  assert.ok(r)
  assert.equal(r.battle, null)
  assert.equal(r.team.length, 1)
})

test('R3-5: Sun Sip can bring a wild one to 0 and never leaves 1 HP by design', () => {
  for (const hp of [1, 2, 7, 12]) {
    const g = withBattle()
    active(g).mastery = 1
    g.battle!.foe.hp = hp
    const before = g.wins
    fight(g, 1)
    assert.equal(g.battle, null, 'Sun Sip finished a foe at ' + hp + ' HP')
    assert.equal(g.wins, before + 1)
  }
  // A strong foe is hit for the full power, with no spare rule.
  const g = withBattle()
  active(g).mastery = 1
  const foe = g.battle!.foe
  const hp = foe.hp
  fight(g, 1)
  assert.ok(g.battle!.foe.hp < hp - 1)
  assert.notEqual(g.battle!.foe.hp, 1)
})

test('R3-5: the battle backdrop follows the place of the meeting', () => {
  const expected: Record<PlaceId, string> = {
    'echo-cave': 'cave',
    waterfall: 'falls',
    'ridge-summit': 'summit',
    'stepping-stones': 'water',
    'old-mill': 'mill',
    'reed-pond': 'water',
    'coast-path': 'water',
    'old-wood': 'wood',
    heath: 'heath',
    'starfall-ridge': 'summit',
    'crystal-grove': 'grove',
    'willow-banks': 'water',
    'amber-orchard': 'meadow',
    'sunleaf-meadow': 'meadow',
  }
  for (const id of Object.keys(PLACES) as PlaceId[]) assert.equal(backdropFor(id), expected[id], id)
  const at = (id: PlaceId) => {
    const g = newGame({ x: PLACES[id].x, y: PLACES[id].y })
    return battleBackdrop(g)
  }
  assert.equal(at('echo-cave'), 'cave')
  assert.equal(at('old-mill'), 'mill')
  assert.equal(at('heath'), 'heath')
  assert.equal(at('old-wood'), 'wood')
  assert.equal(at('ridge-summit'), 'summit')
  assert.equal(at('reed-pond'), 'water')
  assert.equal(at('sunleaf-meadow'), 'meadow')
  assert.equal(new Set(Object.values(expected)).size, 9, 'nine different looks across the valley')
})

test('R3-10: Leaf Kitchen is about leaves on one tree in today\'s sky', () => {
  const l = lessons.pip[0]
  assert.equal(l.title, 'Leaf Kitchen')
  const text = [l.clue, l.question, l.why, ...l.choices].join(' ')
  assert.doesNotMatch(text, /cupboard|windowsill|bean/i)
  assert.match(text, /shade/i)
  assert.match(text, /sun/i)
  assert.equal(l.choices[l.answer], 'The leaf in the sunshine')
})

test('Observation and the Beacon job have a real effect: tells are spotted farther away', () => {
  const g = newGame()
  assert.equal(tellRange(g), 96)
  g.contracts = ['beacon']
  assert.equal(tellRange(g), 128)
})

// Player-facing text in the files of this area must not mention catching wild creatures or orbs.
const files = [
  'game',
  'battle',
  'lessons',
  'skills',
  'growth',
  'origins',
  'field-guide',
  'contracts',
  'connections',
  'fieldwork',
  'practice',
]
const ids = new Set(['catch', 'orb']) // sound and icon ids, never shown as words
function strings(source: string) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  return [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3])
}
test('no catch or orb words remain in player-facing strings', () => {
  for (const f of files) {
    const source = readFileSync(new URL('../src/' + f + '.ts', import.meta.url), 'utf8')
    for (const text of strings(source)) {
      if (ids.has(text)) continue
      const hit = text.match(/\b(catch|catches|caught|capture|orbs?)\b/i)
      assert.equal(hit, null, f + '.ts: ' + text.slice(0, 80))
    }
  }
})
