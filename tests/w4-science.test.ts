// Wave 4 science and book fixes: one owner per pattern, Star Dust under a bright Moon, the one-hour cold-air
// window, honest compass-swing teaching, the wheel response, and distinct cards for unmet companions.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ids, newGame } from '../src/game'
import type { Id } from '../src/game'
import { riverFactor, skyAt, rainSince } from '../src/living/almanac'
import { patterns, progress } from '../src/living/patterns'
import { plan } from '../src/living/investigations'
import { freshLiving, NEW_GAME_START } from '../src/living/state'
import { specimensOf, hollowDepth } from '../src/living/specimens'
import { DAY } from '../src/living/types'
import type { Living, Reading, PatternId } from '../src/living/types'
import { LORE } from '../src/curiosity/lore'
import { moveFactor } from '../src/curiosity/conditions'
import { unmetCompanionClues } from '../src/curiosity/companionbook'
import { INSTRUMENT_SPOTS } from '../src/living/kit'
import { renderWonderingsPage } from '../src/curiosity/mapbook'
import { WONDERS } from '../src/curiosity/wonders'
import { QUESTIONS } from '../src/curiosity/questions'
import type { Place } from '../src/curiosity/types'

const SEED = 7
const all = specimensOf('valley')
const of = (t: string) => all.filter((s) => s.taxon === t)

test('every pattern has exactly one owner, and it is the one LORE lists', () => {
  const owners = new Map<PatternId, Id[]>()
  for (const id of ids) for (const p of LORE[id].evolvePatterns) owners.set(p, [...(owners.get(p) ?? []), id])
  for (const id of Object.keys(patterns) as PatternId[]) {
    const own = owners.get(id) ?? []
    assert.equal(own.length, 1, `${id} owned by ${own.join(',') || 'nobody'}`)
    assert.equal(patterns[id].companion, own[0], id)
    // the reward line names the owner it gives experience to, when it names one
    const names = ids.filter((c) => patterns[id].reward.includes(speciesName(c)))
    for (const n of names) assert.equal(n, own[0], `${id} reward names ${n}`)
  }
  assert.ok(patterns['cold-air-pools'].companion === 'ember')
  assert.ok(patterns['damp-and-dark'].companion === 'pip')
})
import { species } from '../src/game'
const speciesName = (id: Id) => species[id].name

test('the Volt sign lines point at the lodestone, not the scarred oak', () => {
  assert.doesNotMatch(LORE.volt.sign + LORE.volt.signHint + LORE.volt.emergeLine, /oak/i)
  assert.match(LORE.volt.signHint, /dark, heavy boulder/)
})

test('Star Dust falls with a bright, high Moon and rises on a moonless night', () => {
  const at: Place = { x: 0, y: 0, altitude: 0 }
  let bright: number | null = null,
    dark: number | null = null
  for (let t = 0; t < 400 * DAY && (bright === null || dark === null); t += 37) {
    const s = skyAt(t, SEED)
    if (s.sun.elevation > -15) continue
    if (bright === null && s.moon.lit > 0.9 && s.moon.elevation > 40) bright = t
    if (dark === null && s.moon.elevation < -5) dark = t
  }
  assert.ok(bright !== null && dark !== null)
  const b = moveFactor('luna', 'Star Dust', bright!, SEED, at),
    d = moveFactor('luna', 'Star Dust', dark!, SEED, at)
  assert.ok(b.factor < d.factor, `bright ${b.factor} dark ${d.factor}`)
  assert.match(b.why, /washes out/)
  // the moon-powered moves still like a bright Moon
  assert.ok(moveFactor('luna', 'Orbit Shift', bright!, SEED, at).factor > moveFactor('luna', 'Orbit Shift', dark!, SEED, at).factor)
})

let n = 5000
const rd = (over: Partial<Reading> & Pick<Reading, 'investigation' | 'specimen' | 't'>): Reading => ({
  n: n++, taxon: 'oak', region: 'valley', value: 0, unit: '', grade: 'exact', ...over,
})
const blocked = (l: Living, id: string) => progress(l).find((p) => p.pattern.id === id)!.blocked

test('cold-air-pools: the dawn window is one hour after sunrise', () => {
  const hollow = all.find((s) => s.taxon === 'standingstone' && hollowDepth(s.x, s.y) >= 2)!,
    open = of('cottage')[0]
  const t0 = 10 * DAY + 6 * 60
  const mk = (s: typeof hollow, t: number, v: number, h: number, since: number) =>
    rd({ investigation: 'air-temp', specimen: s.id, t, value: v, unit: '°C', extra: { inSun: 0, hollow: h, sinceSunrise: since, altitude: Math.round(s.altitude) } })
  const depth = hollowDepth(hollow.x, hollow.y)
  const inside = freshLiving(SEED)
  inside.readings.push(mk(hollow, t0, 2, depth, 0.9), mk(open, t0 + 10, 5, 0, 0.9))
  assert.equal(blocked(inside, 'cold-air-pools'), null)
  const outside = freshLiving(SEED)
  outside.readings.push(mk(hollow, t0, 2, depth, 1.5), mk(open, t0 + 10, 5, 0, 1.5))
  assert.ok(blocked(outside, 'cold-air-pools'), 'readings 1.5 h after sunrise no longer count')
  assert.match(patterns['cold-air-pools'].fairness, /1 hour/)
})

test('compass-swing: the meaning says the pull falls 8 times and the angle less, and the numbers agree', () => {
  const rock = of('magnetite')[0]
  let l: Living | null = null
  for (let t = NEW_GAME_START; t < NEW_GAME_START + 400 * DAY && !l; t += 5) {
    const x = freshLiving(SEED)
    x.t = t
    x.kit = ['stick', 'lens', 'compass']
    try {
      plan('compass-swing', rock, x)
      l = x
    } catch {
      /* not yet */
    }
  }
  const p = plan('compass-swing', rock, l!)
  const near = Number(p.steps[0].scene.params.deflection),
    far = Number(p.steps[1].scene.params.deflection)
  const angleRatio = near / far,
    pullRatio = Math.tan((near * Math.PI) / 180) / Math.tan((far * Math.PI) / 180)
  assert.ok(Math.abs(pullRatio - 8) < 0.4)
  assert.ok(angleRatio < 5, 'the swing ratio is well below the pull ratio')
  const text = p.meaning
  assert.match(text, /8 times weaker/)
  assert.match(text, /angle shrinks by less/)
  assert.doesNotMatch(text, /much faster than doubling/)
  assert.ok(text.includes(`${Math.round(angleRatio * 10) / 10} times smaller`), text)
})

test('wheel-turns: a wet week gives clearly more turns than a dry one', () => {
  const wheel = of('waterwheel')[0]
  const turnsAt = (t: number) => {
    const l = freshLiving(SEED)
    l.t = t
    l.kit = ['stick', 'lens', 'stopwatch']
    return Number(plan('wheel-turns', wheel, l).result.value)
  }
  let dry: number | null = null,
    wet: number | null = null
  for (let t = NEW_GAME_START; t < NEW_GAME_START + 500 * DAY && (dry === null || wet === null); t += 60) {
    const r = rainSince(t, SEED, 48)
    try {
      if (dry === null && r < 2) dry = turnsAt(t)
      if (wet === null && r >= 10 && riverFactor(t, SEED) > 1.2) wet = turnsAt(t)
    } catch {
      /* wheel not available then */
    }
  }
  assert.ok(dry !== null && wet !== null)
  assert.ok(wet! - dry! >= 2, `dry ${dry} wet ${wet}`)
  assert.ok(wet! <= 7)
})

test('unmet companions get different cards: sign line, seen or not, and their own needs', () => {
  const g = newGame()
  g.living = freshLiving(SEED)
  const unmet = ids.filter((id) => !g.team.some((m) => m.id === id) && !g.curiosity?.emerged[id])
  const cards = unmet.map((id) => unmetCompanionClues(g, id, g.living!.t))
  assert.ok(unmet.length >= 5, 'a new game starts with the companions unmet')
  assert.equal(new Set(cards).size, cards.length, 'no two cards are alike')
  for (const [i, id] of unmet.entries()) assert.ok(cards[i].includes(LORE[id].sign.replace(/'/g, '&#39;')), id)
  // a seen sign says so, and where
  const id = unmet[0]
  g.curiosity!.signs[id] = g.living!.t
  const seen = unmetCompanionClues(g, id, g.living!.t)
  assert.match(seen, /You saw/)
  assert.match(seen, /near /)
  assert.notEqual(seen, cards[0])
})

test('Wonderings page uses the thing the companion looked at, not a question mark', () => {
  const g = newGame()
  g.living = freshLiving(SEED)
  g.curiosity = { emerged: {}, signs: {}, wonders: {}, explored: '', places: [], wonderings: ['tree-height', 'compass-swing'] }
  const html = renderWonderingsPage(g, QUESTIONS, (t) => `icon-${t}.png`)
  assert.match(html, /icon-oak\.png/)
  assert.match(html, /icon-magnetite\.png/)
  assert.doesNotMatch(html, /mb-tick" aria-hidden="true">\?/)
  assert.doesNotMatch(html, /—/)
})

test('wonder cards are honest about the model and the dates', () => {
  assert.doesNotMatch(WONDERS.rainbow.look.join(' '), /gap in the cloud/)
  assert.match(WONDERS['hoar-frost'].explain, /not frozen dew/)
  assert.match(WONDERS['meteor-shower'].when, /about 4 to 17 December/)
  for (const id of ['swallows', 'bluebells', 'mayfly-swarm', 'frogspawn'] as const)
    assert.match(WONDERS[id].when, /close, not exact/, id)
  for (const w of Object.values(WONDERS)) assert.doesNotMatch(w.explain + w.when + w.look.join(''), /—/)
})

test('the questions and signs do not give their answers away, and the lens has no spot to find', () => {
  assert.ok(!('lens' in INSTRUMENT_SPOTS))
  assert.doesNotMatch(QUESTIONS['thunder-distance']!.ask, /louder/)
  assert.doesNotMatch(LORE.luna.signHint, /Stars keep their places/)
})
