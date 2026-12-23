// The valley's table of plants, rocks and other things (src/living/specimen-table.ts).
//
//   npx tsx tools/specimens-table.ts            checks the rows and says which number is free for each kind
//   npx tsx tools/specimens-table.ts --first    makes the table from chance. Only when there is no table yet:
//                                               once a thing has been moved by hand, chance knows nothing about it.
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { taxa } from '../src/living/taxa'
import type { Specimen } from '../src/living/types'

const FILE = fileURLToPath(new URL('../src/living/specimen-table.ts', import.meta.url))
const HEAD = `/**
 * Every tree, rock, flower and other thing in the valley, one to a row. First made by tools/specimens-table.ts, now
 * kept by hand. A save remembers a thing by its kind and number, so a row keeps both, and its species, for ever.
 * Move a thing by changing x and y. Put a new one at the very end, with a number its kind has never had (the tool
 * says which). Keep the rows in this order: the ring of stones is the first nine standing stones from the top. See
 * "Moving or adding a plant" in docs/science.md. How high a thing stands and how far a tree is from water are not
 * here: the game measures them on the land.
 *
 * Columns, after: kind number species x y seed (the seed steers small differences, such as the rings of a tree)
 *   tree                  age (years), height (m), girth (cm)
 *   shrub                 scale, block half width and half depth, count, sun or shade
 *   rock                  scale, block half width and half depth, sample volume (cm3) and mass (g), lichen (0 to 1), fossil or plain
 *   flower, fungus, moss  count, sun or shade
 *   water                 width (m), depth (m), bank, speed (m/s), number of the bank across the same bend or -
 *   structure             scale, height (m), material, block half width, half depth and offset or -, count and sun or shade or -
 * A last word names a special one: hollow, scar, geode, stalactite.
 */
`
const shade = (p: NonNullable<Specimen['patch']>) => `${p.count} ${p.shaded ? 'shade' : 'sun'}`

/** One specimen as a row. `readTable` in src/living/specimens.ts reads it back. */
export function tableRow(s: Specimen): string {
  const [, kind, n] = s.id.split(':')
  // String(-0) is '0'. Chance rounded a few places to -0, and the table keeps even that.
  const place = (v: number) => (Object.is(v, -0) ? '-0' : v)
  const row: (string | number)[] = [kind, n, s.taxon, place(s.x), place(s.y), s.seed]
  if (s.tree) row.push(s.tree.age, s.tree.height, s.tree.girth)
  else if (s.rock)
    row.push(s.scale, s.block!.rx, s.block!.ry, s.rock.sampleVolume, s.rock.sampleMass, s.rock.lichen, s.rock.hasFossil ? 'fossil' : 'plain')
  else if (s.water) row.push(s.water.width, s.water.depth, s.water.bank, s.water.baseSpeed, s.water.pair?.split(':')[2] ?? '-')
  else if (s.structure)
    row.push(
      s.scale,
      s.structure.height,
      s.structure.material.replaceAll(' ', '-'),
      s.block ? `${s.block.rx} ${s.block.ry} ${s.block.dy}` : '-',
      s.patch ? shade(s.patch) : '-',
    )
  else if (s.kind === 'shrub') row.push(s.scale, s.block!.rx, s.block!.ry, shade(s.patch!))
  else row.push(shade(s.patch!))
  if (s.feature) row.push(s.feature)
  return row.join(' ')
}
export const tableText = (all: readonly Specimen[]) => '\n' + all.map(tableRow).join('\n') + '\n'
const tableFile = (all: readonly Specimen[]) => HEAD + 'export const SPECIMEN_TABLE = `' + tableText(all) + '`\n'

/** The first number each kind has never used. */
export function nextNumbers(ids: readonly string[]): Record<string, number> {
  const next: Record<string, number> = {}
  for (const id of ids) {
    const [, kind, n] = id.split(':')
    next[kind] = Math.max(next[kind] ?? 1, Number(n) + 1)
  }
  return next
}

/** The species of every number of every kind, from 1 up. A dash is a number no thing may have. */
export function keptSpecies(): Record<string, string[]> {
  const file = new URL('../tests/kept/specimen-species.json', import.meta.url)
  const lists = Object.entries(JSON.parse(readFileSync(file, 'utf8')) as Record<string, string[]>)
  return Object.fromEntries(lists.map(([kind, rows]) => [kind, rows.join(' ').split(' ')]))
}

/** What is wrong with the rows of a table, in plain words. `all` is what `readTable` made of them. */
export function rowFaults(text: string, all: readonly Specimen[]): string[] {
  const rows = text.trim().split('\n'),
    species = keptSpecies(),
    met = new Set<string>()
  return all.flatMap((s, i) => {
    const [, kind, n] = s.id.split(':'),
      name = `${kind} ${n}`,
      was = species[kind]?.[Number(n) - 1],
      out: string[] = []
    if (tableRow(s) !== rows[i]) out.push(`${rows[i]}\n  was read as ${tableRow(s)}`)
    if (!/^[1-9]\d*$/.test(n)) out.push(`${name}: ${n} is not a number a thing can have`)
    if (met.has(s.id)) out.push(`${name} is there twice`)
    met.add(s.id)
    if (!Object.values(taxa).some((t) => t.kind === kind)) out.push(`${name}: there is no kind called ${kind}`)
    else if (!Object.hasOwn(taxa, s.taxon)) out.push(`${name}: there is no species called ${s.taxon}`)
    else if (taxa[s.taxon].kind !== kind) out.push(`${name}: ${s.taxon} is a ${taxa[s.taxon].kind}, not a ${kind}`)
    if (was === '-') out.push(`${name} was a river lily once. Its number stays empty.`)
    else if (was && was !== s.taxon) out.push(`${name} was ${was} and must stay so`)
    return out
  })
}

async function main() {
  if (process.argv.includes('--first')) {
    if (existsSync(FILE)) throw new Error('There is a table already. Change its rows by hand.')
    // The land's helpers live beside the reader, which asks for a table, so it gets an empty one first.
    writeFileSync(FILE, tableFile([]))
    try {
      const { specimensByChance } = await import('./specimens-by-chance')
      writeFileSync(FILE, tableFile(specimensByChance()))
    } catch (error) {
      rmSync(FILE)
      throw error
    }
  }
  const { readTable } = await import('../src/living/specimens')
  const text = readFileSync(FILE, 'utf8').split('`')[1]
  const all = readTable(text)
  const faults = rowFaults(text, all)
  for (const line of faults) console.log(line)
  console.log(`${all.length} things. Next free numbers:`, nextNumbers(all.map((s) => s.id)))
  if (faults.length) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
