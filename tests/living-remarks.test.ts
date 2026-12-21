import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/game'
import type { Game } from '../src/game'
import { remark } from '../src/living/remarks'
import { availability, investigationsFor, plan } from '../src/living/investigations'
import { airTemperature, dewPoint, inLeaf, skyAt, snowing, waterTemperature } from '../src/living/almanac'
import { fruitState, specimensOf, visitorsIn30s } from '../src/living/specimens'
import { freshLiving } from '../src/living/state'
import { DAY } from '../src/living/types'
import type { Living, Specimen } from '../src/living/types'

const FULL = [
  'stick',
  'lens',
  'thermometer',
  'stopwatch',
  'compass',
  'borer',
  'scratch',
  'dropper',
  'tally',
  'almanac',
] as const
const COMPANIONS = ['pip', 'ember', 'dew', 'volt', 'stone', 'luna'] as const
const all = [...specimensOf('valley'), ...specimensOf('shore')]

/** A few specimens of every taxon: the first, the middle one and the highest, so the ridge is covered. */
function sample(): Specimen[] {
  const byTaxon = new Map<string, Specimen[]>()
  for (const s of all) byTaxon.set(s.taxon, [...(byTaxon.get(s.taxon) ?? []), s])
  const out = new Set<Specimen>()
  for (const list of byTaxon.values()) {
    out.add(list[0])
    out.add(list[Math.floor(list.length / 2)])
    out.add(list.reduce((a, b) => (b.altitude > a.altitude ? b : a)))
  }
  return [...out]
}
const specimens = sample()

function setup(lead: string, t: number, seed: number, known = false): { g: Game; l: Living } {
  const g = newGame()
  const l = freshLiving(seed)
  l.t = t
  l.kit = [...FULL]
  if (known) l.known = [...new Set(all.map((s) => s.taxon))]
  g.living = l
  g.lead = lead as Game['lead']
  return { g, l }
}

/** Minutes across a year: every few days at hours that cover night, dawn, day and dusk. */
function moments(step = 6, hours = [0, 5, 8, 11, 14, 17, 20, 23]): number[] {
  const out: number[] = []
  for (let d = 2; d < 365; d += step) for (const h of hours) out.push(d * DAY + h * 60)
  return out
}

/** Every number an investigation on this specimen asks the child to find, with the unit it is in. */
function answers(s: Specimen, l: Living): { value: number; units: string[] }[] {
  const found: { value: number; units: string[] }[] = []
  for (const inv of investigationsFor(s)) {
    if (!availability(inv.id, s, l).ok) continue
    const p = plan(inv.id, s, l)
    const measured = p.steps.some((x) => ['gauge', 'count', 'timing', 'calc'].includes(x.type))
    if (!measured) continue
    for (const step of p.steps) {
      if (step.type === 'choice' || step.type === 'apply') continue
      const units = [p.result.unit]
      if (step.type === 'calc' || step.type === 'count') units.push(step.unit)
      if (step.type === 'gauge') units.push(step.scale.unit)
      found.push({ value: step.truth, units })
    }
    if (Number.isFinite(p.result.value)) found.push({ value: p.result.value, units: [p.result.unit] })
  }
  return found
}

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Numbers in the text that equal an answer at the text's own rounding. The number must also carry the answer's unit, so a 12.3 hour day is not mistaken for a 12.3 m tree. */
function leaks(raw: string, found: { value: number; units: string[] }[]): string[] {
  // The Sun's or Moon's height is a sky fact, not a shadow bearing that happens to round to the same degrees.
  const text = raw.replace(/\d+° (up|above|below)/g, '# $1')
  const hits: string[] = []
  for (const m of text.matchAll(/-?\d+(?:\.(\d+))?/g)) {
    const dec = m[1]?.length ?? 0
    const num = Number(m[0])
    for (const a of found) {
      if (Math.abs(Math.round(a.value * 10 ** dec) / 10 ** dec - num) > 1e-9) continue
      if (a.value === 0 && num === 0) continue
      const after = text.slice((m.index ?? 0) + m[0].length)
      if (a.units.some((u) => u && new RegExp(`^ ?${escape(u)}(?![A-Za-z])`).test(after))) hits.push(m[0])
    }
  }
  return hits
}

test('no companion remark states what an investigation on that specimen is about to measure', () => {
  let said = 0
  const bad: string[] = []
  for (const seed of [7, 31])
    for (const lead of COMPANIONS)
      for (const t of moments(12)) {
        const { g, l } = setup(lead, t, seed, t % 2 === 0)
        for (const s of specimens) {
          const r = remark(g, s, skyAt(t, seed))
          if (!r) continue
          said++
          const hit = leaks(r.text, answers(s, l))
          if (hit.length) bad.push(`${lead} ${s.id} t=${t}: ${hit.join(',')} in "${r.text}"`)
        }
      }
  assert.ok(said > 5000, `only ${said} remarks sampled`)
  assert.deepEqual(bad.slice(0, 5), [])
})

test('the checker would catch a leak', () => {
  assert.deepEqual(
    leaks('This oak, 14 m tall, throws a shadow 23.8 m long', [{ value: 14.2, units: ['m'] }]),
    ['14'],
  )
  assert.deepEqual(leaks('The river runs at about 0.82 m/s', [{ value: 0.82, units: ['m/s'] }]), ['0.82'])
  assert.deepEqual(leaks('9.4 mm of rain fell', [{ value: 9.4, units: ['°C'] }]), [])
  assert.deepEqual(leaks('The Sun is 14° up', [{ value: 14, units: ['m'] }]), [])
})

test('Horolune never says the Sun lights only part of the Moon', () => {
  let said = 0
  for (const seed of [7, 31])
    for (const t of moments(3, [21, 22, 23, 0, 2, 4]))
      for (const s of specimens.filter((x) => x.kind === 'tree' || x.kind === 'rock').slice(0, 12)) {
        const { g } = setup('luna', t, seed)
        const text = remark(g, s, skyAt(t, seed))?.text ?? ''
        if (!/Moon/.test(text) || !/lit/.test(text)) continue
        said++
        assert.match(text, /The Sun always lights half of the Moon/)
        assert.doesNotMatch(text, /of it is lit by the Sun|lit by the Sun/)
        assert.doesNotMatch(text, /The (Waxing|Waning|First|Last)/)
      }
  assert.ok(said > 50, `only ${said} Moon lines sampled`)
})

test('a fog line never puts the air below its dew point, on the ridge or the meadow', () => {
  let fogs = 0,
    high = 0
  const points = [...new Map(specimens.map((s) => [Math.round(s.altitude / 50), s])).values()]
  for (const seed of [7, 11, 13, 29])
    for (let d = 0; d < 365; d++)
      for (const h of [5, 6, 7]) {
        const t = d * DAY + h * 60
        if (!skyAt(t, seed).weather.fog) continue
        for (const s of points) {
          const air = airTemperature(t, seed, { altitude: s.altitude })
          const dew = dewPoint(t, seed, s.altitude)
          assert.ok(dew <= air + 1e-9, `dew ${dew} above air ${air} at ${s.altitude} m`)
          const { g } = setup('dew', t, seed)
          const text = remark(g, s, skyAt(t, seed))?.text ?? ''
          if (!text.startsWith('Fog!')) continue
          fogs++
          if (s.altitude > 100) high++
          const said = Number(/dew point[^0-9-]*(-?\d+(?:\.\d+)?)/.exec(text)?.[1])
          assert.ok(Number.isFinite(said), text)
          assert.ok(said <= air + 0.05, `"${text}" with air at ${air}`)
          const saidAir = /air is (-?\d+(?:\.\d+)?)/.exec(text)
          if (saidAir) assert.ok(Number(saidAir[1]) >= said, text)
        }
      }
  assert.ok(fogs > 20 && high > 5, `fog lines sampled: ${fogs}, high: ${high}`)
})

test('when snow falls no companion says it is raining', () => {
  let snowy = 0
  for (const seed of [7, 11])
    for (const t of moments(1, [3, 9, 15])) {
      for (const s of specimens.filter((x) => x.altitude > 150).slice(0, 4)) {
        if (!snowing(t, seed, s.altitude)) continue
        snowy++
        for (const lead of COMPANIONS) {
          const { g } = setup(lead, t, seed)
          const text = remark(g, s, skyAt(t, seed))?.text ?? ''
          assert.doesNotMatch(text, /raining|Rain is falling|Rain brings/, text)
        }
      }
    }
  assert.ok(snowy > 5, `only ${snowy} snowy samples`)
})

test('Cindrift only compares the air and the river the way the numbers go', () => {
  let said = 0
  for (const seed of [7, 31])
    for (const t of moments(2, [8, 10, 12, 14, 16])) {
      for (const s of specimens.filter((x) => x.kind === 'rock')) {
        const { g } = setup('ember', t, seed)
        const text = remark(g, s, skyAt(t, seed))?.text ?? ''
        if (!/this \w+\. (The air|Rock and water)/.test(text)) continue
        said++
        const air = airTemperature(t, seed, { altitude: s.altitude })
        const river = waterTemperature(t, seed)
        assert.doesNotMatch(text, /Rock warms faster than water/)
        assert.doesNotMatch(text, /river is \d/)
        if (/river is cooler/.test(text)) assert.ok(air - river >= 2, text)
        if (/river is warmer/.test(text)) assert.ok(river - air >= 2, text)
        if (/Rock and water both warm/.test(text)) assert.ok(Math.abs(air - river) < 2, text)
      }
    }
  assert.ok(said > 100, `only ${said} rock lines sampled`)
})

test('Spriglet speaks about each plant kind and season, and only says what is true', () => {
  const plants = specimens.filter((s) => s.kind === 'tree' || s.kind === 'shrub' || s.kind === 'flower')
  const shape = (t: string) => t.replace(/\d+(\.\d+)?/g, '#')
  const all = new Set<string>()
  const bySeason = new Map<string, Set<string>>()
  const byKind = new Map<string, Set<string>>()
  for (const t of moments(4)) {
    const { g, l } = setup('pip', t, 7, true)
    const sky = skyAt(t, 7)
    for (const s of plants) {
      const text = remark(g, s, sky)?.text
      if (!text) continue
      const k = shape(text.replace(s.taxon, 'X'))
      all.add(k)
      if (!bySeason.has(sky.season)) bySeason.set(sky.season, new Set())
      if (!byKind.has(s.kind)) byKind.set(s.kind, new Set())
      bySeason.get(sky.season)!.add(k)
      byKind.get(s.kind)!.add(k)
      const air = airTemperature(t, 7, { altitude: s.altitude })
      if (/insects are visiting/.test(text)) assert.ok(visitorsIn30s(s, sky, air) > 0, text)
      if (/Ripe .* hang on/.test(text))
        assert.equal(fruitState(s, sky.dayOfYear, l.picked[s.id], sky.day), 'ripe')
      if (/Fruit is growing/.test(text))
        assert.equal(fruitState(s, sky.dayOfYear, l.picked[s.id], sky.day), 'unripe')
      if (/cannot make sugar right now/.test(text)) assert.equal(sky.season, 'winter')
    }
  }
  assert.ok(all.size >= 15, `only ${all.size} different Spriglet lines`)
  for (const [season, set] of bySeason) assert.ok(set.size >= 4, `${season}: ${set.size}`)
  for (const [kind, set] of byKind) assert.ok(set.size >= 4, `${kind}: ${set.size}`)
  assert.ok(
    [...all].some((t) => /insects are visiting/.test(t)),
    'visitor line never spoken',
  )
  assert.ok(
    [...all].some((t) => /Ripe/.test(t)),
    'ripe fruit line never spoken',
  )
})

test('a remark is steady for one specimen within a day and the same call gives the same words', () => {
  const s = specimens.find((x) => x.kind === 'tree')!
  const t = 100 * DAY + 11 * 60
  const { g } = setup('pip', t, 7)
  const a = remark(g, s, skyAt(t, 7))
  const b = remark(g, s, skyAt(t, 7))
  assert.deepEqual(a, b)
})

test('Pip does not say a leafless tree is making sugar on a sunny day', () => {
  let checked = 0
  for (const s of specimens.filter((x) => x.kind === 'tree')) {
    for (let d = 2; d < 365; d += 3) {
      const t = d * DAY + 12 * 60
      const sky = skyAt(t, 7)
      if (!sky.sunny || inLeaf(s.taxon, sky.dayOfYear, s.seed)) continue
      checked++
      const { g } = setup('pip', t, 7, true)
      const text = remark(g, s, sky)?.text ?? ''
      assert.doesNotMatch(text, /make sugar from light|is doing it right now|building sugar from water and air/, `${s.id} day ${d}: ${text}`)
    }
  }
  assert.ok(checked > 0)
})

test('hazel catkins get no insect visitors and no nectar remark, all year', () => {
  const hazel = all.find((s) => s.taxon === 'hazel')!
  for (let d = 0; d < 365; d++) {
    const t = d * DAY + 720
    assert.equal(visitorsIn30s(hazel, skyAt(t, 7), 26), 0, `hazel day ${d}`)
  }
  const { g } = setup('pip', 89 * DAY + 720, 7, true)
  const text = remark(g, hazel, skyAt(89 * DAY + 720, 7))?.text ?? ''
  assert.match(text, /catkins make no nectar/)
  assert.doesNotMatch(text, /insects are visiting/)
})
