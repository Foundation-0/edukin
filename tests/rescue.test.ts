import assert from 'node:assert/strict'
import test from 'node:test'
import { companion, join, loadGame, maxHp, newGame, saveGame, saveNews, type Game } from '../src/game'
import { closeOff } from '../src/rescue'
import { freshPlay } from '../src/play/save'

const KEY = 'edumon.save.v1'
function shelf() {
  const kept = new Map<string, string>()
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  }
}
/** A real game: two kin, somewhere in the valley, with a first time in the book. */
function played(): Game {
  const g = newGame({ x: 120, y: -40 })
  join(g, 'pip', 600)
  join(g, 'ember', 900)
  g.wins = 3
  g.play = freshPlay()
  return g
}
/** Saves a good game, spoils it with `change`, and loads it again. */
function spoil(change: (g: any) => void) {
  const s = shelf(),
    g = JSON.parse(JSON.stringify(played()))
  change(g)
  const raw = JSON.stringify(g)
  s.kept.set(KEY, raw)
  return { s, raw, back: loadGame(s)! }
}

test('health above the most a kin can have is brought down, and nothing else changes', () => {
  const { s, back } = spoil((g) => (g.team[0].hp = 999))
  assert.equal(back.team.length, 2)
  assert.equal(back.team[0].hp, maxHp(back.team[0]))
  assert.equal(back.wins, 3)
  assert.equal(saveNews(), undefined, 'nothing the child would miss: nothing is said')
  assert.equal(saveGame(back, s), true)
})

test('a place that is not a number puts the hero back at the start with the team', () => {
  const { back } = spoil((g) => (g.position.x = null))
  assert.deepEqual(back.position, newGame().position)
  assert.deepEqual(back.team.map((m) => m.id), ['pip', 'ember'])
})

test('a kin this version does not know is left out, the rest is kept, and so is a copy of the save', () => {
  const { s, raw, back } = spoil((g) => {
    g.team.unshift({ ...g.team[0], id: 'zephyr' })
    g.lead = 'zephyr'
  })
  assert.deepEqual(back.team.map((m) => m.id), ['pip', 'ember'])
  assert.equal(back.lead, 'pip')
  assert.equal(saveNews(), 'mended')
  assert.equal(s.kept.get(KEY + '.rescue'), raw)
  assert.equal(saveGame(back, s), true)
})

test('a save cut short keeps everything before the cut', () => {
  const s = shelf(),
    g = played()
  saveGame(g, s)
  const cut = s.kept.get(KEY)!.slice(0, -40)
  s.kept.set(KEY, cut)
  const back = loadGame(s)!
  assert.deepEqual(back.team, g.team)
  assert.deepEqual(back.position, g.position)
  assert.equal(saveNews(), 'mended')
  assert.equal(s.kept.get(KEY + '.rescue'), cut)
  assert.equal(saveGame(back, s), true)
  assert.ok(loadGame(s))
  assert.equal(saveNews(), undefined, 'the next visit is an ordinary one')
})

test('wherever a save is cut, a load never throws and never brings back something that cannot be saved', () => {
  const full = JSON.stringify(played())
  for (let n = 1; n < full.length; n += 7) {
    const s = shelf()
    s.kept.set(KEY, full.slice(0, n))
    const back = loadGame(s)
    assert.equal(s.kept.get(KEY + '.rescue'), full.slice(0, n), 'a copy is kept')
    if (back) assert.equal(saveGame(back, s), true, 'cut at ' + n)
    else assert.equal(saveNews(), 'lost')
  }
})

test('a save that cannot be opened at all falls back to the copy from the visit before', () => {
  const s = shelf(),
    g = played()
  saveGame(g, s)
  loadGame(s) // a good visit
  s.kept.set(KEY, '%%%')
  const back = loadGame(s)!
  assert.deepEqual(back.team, g.team)
  assert.equal(saveNews(), 'older')
  assert.equal(s.kept.get(KEY + '.rescue'), '%%%')
})

test('a cut that loses a kin gives way to the older copy that still has it', () => {
  const s = shelf(),
    g = played()
  saveGame(g, s)
  loadGame(s)
  const raw = s.kept.get(KEY)!
  s.kept.set(KEY, raw.slice(0, raw.indexOf('"ember"', raw.indexOf('"team"')) - 6))
  assert.deepEqual(loadGame(s)!.team, g.team)
  assert.equal(saveNews(), 'older')
})

test('with no older copy the game starts anew, the save is kept, and a shorter one never replaces it', () => {
  const s = shelf()
  s.kept.set(KEY, 'not a game at all')
  assert.equal(loadGame(s), null)
  assert.equal(saveNews(), 'lost')
  s.kept.set(KEY, 'oops')
  assert.equal(loadGame(s), null)
  assert.equal(s.kept.get(KEY + '.rescue'), 'not a game at all')
})

test('every number of a kin is made safe, and a lead with no health can stand up', () => {
  const { s, back } = spoil((g) => {
    g.team = [{ id: 'pip', level: -3, mastery: 9, xp: 1e9, hp: 0, battles: 'x', evolved: 'yes' }]
    g.lead = 'pip'
    g.bag = null
    g.audio = 'loud'
    g.wins = -1
  })
  const pip = back.team[0]
  assert.equal(pip.level, companion('pip').level)
  assert.equal(pip.mastery, 3)
  assert.equal(pip.hp, 1)
  assert.equal(pip.battles, 0)
  assert.deepEqual(back.bag, newGame().bag)
  assert.equal(saveGame(back, s), true)
})

test('storage that is full gives up the older copy before it gives up the game', () => {
  const s = shelf(),
    g = played()
  saveGame(g, s)
  loadGame(s)
  const room = s.kept.get(KEY)!.length + 60
  const tight = {
    getItem: s.getItem,
    setItem(k: string, v: string) {
      let used = v.length
      for (const [name, text] of s.kept) if (name !== k) used += text.length
      if (used > room) throw Error('full')
      s.kept.set(k, v)
    },
  }
  g.wins = 12
  assert.equal(saveGame(g, tight), true)
  assert.equal(loadGame(s)!.wins, 12)
})

test('a closing never invents a value', () => {
  assert.equal(closeOff('{"a":1,"b":[2,3'), '{"a":1,"b":[2]}')
  assert.equal(closeOff('{"a":"x,y","b":"z'), '{"a":"x,y"}')
  assert.equal(closeOff('{"a":'), undefined)
  assert.equal(closeOff('{"a":1,}'), undefined, 'not cut short, just wrong')
})
