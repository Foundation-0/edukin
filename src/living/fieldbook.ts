// The field book: everything the player has noticed, measured and worked out, in four tabs.
// It only reads the save and calls `conclude` and `claim`; every number in it comes from a reading,
// a specimen or the taxa table.
//
// Simplification, for docs/science.md: the river and the built things have no identification step, so the
// guide counts them as known as soon as the player has examined one.
import './fieldbook.css'
import '../curiosity/mapbook.css'
import { ArrowLeft, Check, Lock } from 'lucide'
import { icon, portrait } from '../art/icons'
import { painter, sheet } from '../art/pixel'
import { taxonIcon } from '../art/specimens'
import { shownEvolved, shownName, species, type Game, type Id } from '../game'
import { RULES, isEmerged, progressOf, stageOf } from '../curiosity/emergence'
import { togetherPage, unmetCompanionClues } from '../curiosity/companionbook'
import { LORE } from '../curiosity/lore'
import { renderMapPage, renderWonderingsPage, renderWondersPage } from '../curiosity/mapbook'
import { QUESTIONS } from '../curiosity/questions'
import { WONDERS } from '../curiosity/wonders'
import { region } from '../land'
import { placeForPattern } from '../curiosity/asks'
import { dateText } from './almanac'
import { investigations, namedBy } from './investigations'
import { claim, instruments, pending } from './kit'
import { capital, ownText, placeText, readingText, whenText } from './readingwords'
import { conclude, progress } from './patterns'
import { closeIcon, compassName, esc, svg } from './skyview'
import { inspectable, nearestInspectable } from './reach'
import { specimen, specimenName, specimensOf } from './specimens'
import { taxaOf, taxon } from './taxa'
import { pagesFilled, postcardBack, sketchesPage } from '../play/sketchbook'
import { ALPHA } from '../flags'
import { REACTIONS } from '../field/surfaces'
import { FIELD_NAMES, PATTERNS, PATTERN_KEYS, REACTION_TAGS, LIVING_TAGS, UNPAIRED, type PatternKey } from '../patterns/tags'
import { byField, choicesFor, pairOf, readyPair, sightingLine, sightingTitle, sightingsOf, tryPair, type Sighting } from '../patterns/sightings'
import { burst } from '../patterns/seen'
import { sightingPicture } from '../patterns/pictures'
import {
  METRES_PER_UNIT,
  type InstrumentId,
  type InvestigationId,
  type Living,
  type Minutes,
  type PatternProgress,
  type Reading,
  type Source,
  type Specimen,
  type SpecimenKind,
  type Taxon,
  type TaxonId,
} from './types'

export interface BookHooks {
  close(): void
  persist(): void
  chime(sound: 'tap' | 'right' | 'wrong' | 'win'): void
  reduced(): boolean
  /** Close the book and walk the hero to this specimen. */
  walkTo(s: Specimen): void
  /** Close the book and walk the hero to this spot (a tool waiting to be found). */
  goTo?(p: { x: number; y: number }): void
  /** Ask an instrument's one question now, so it can go into the kit. */
  calibrate?(id: InstrumentId): void
  /** Move the game clock on to this moment. */
  rest(until: Minutes): void
  /** Play a companion's evolution again (the book closes first). No rewards change. */
  watchEvolution?(id: Id): void
}
type Tab =
  | 'sketches'
  | 'guide'
  | 'readings'
  | 'patterns'
  | 'kit'
  | 'map'
  | 'wonderings'
  | 'wonders'
  | 'companions'
  | 'together'
  | 'reactions'
/**
 * The alpha book has four tabs. The older ones (readings, kit, map, wonderings, wonders, companions, together) stay
 * in the code and show when #full is added to the page address.
 */
const TABS: [Tab, string][] = ALPHA
  ? [
      ['sketches', 'Sketches'],
      ['patterns', 'Patterns'],
      ['guide', 'Guide'],
      ['reactions', 'Reactions'],
    ]
  : [
      ['sketches', 'Sketches'],
      ['guide', 'Guide'],
      ['readings', 'Readings'],
      ['patterns', 'Patterns'],
      ['kit', 'Kit'],
      ['map', 'Map'],
      ['wonderings', 'Wonderings'],
      ['wonders', 'Wonders'],
      ['companions', 'Companions'],
      ['together', 'Together'],
      ['reactions', 'Reactions'],
    ]
const KINDS: [SpecimenKind, string][] = [
  ['tree', 'Trees'],
  ['shrub', 'Shrubs'],
  ['flower', 'Flowers'],
  ['moss', 'Moss'],
  ['fungus', 'Fungi'],
  ['rock', 'Rocks and minerals'],
  ['water', 'Water'],
  ['structure', 'Built things'],
]
/** Readings listed at a time, and added by each press of "Show more". */
const PAGE = 30
/** Findings listed for one kind of thing before "Show more". */
const FOUND = 5
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const links = (sources: Source[]) =>
  sources.length
    ? `<div class="fb-sources"><b>Sources</b><ul>${sources
        .map(
          (s) =>
            `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a></li>`,
        )
        .join('')}</ul></div>`
    : ''

const listOf = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

// ---------- what the player knows ----------

function seenCounts(living: Living): Map<TaxonId, number> {
  const counts = new Map<TaxonId, number>()
  for (const id of living.seen) {
    const s = specimen(id)
    if (s) counts.set(s.taxon, (counts.get(s.taxon) ?? 0) + 1)
  }
  return counts
}
function isKnown(living: Living, tx: Taxon, seen: Map<TaxonId, number>): boolean {
  if (living.known.includes(tx.id)) return true
  return (tx.kind === 'water' || tx.kind === 'structure') && (seen.get(tx.id) ?? 0) > 0
}
function nearest(id: TaxonId, g: Game): { s: Specimen; text: string } | null {
  const found = nearestInspectable(id, g.position)
  if (!found) return null
  return { s: found.s, text: wayTo(found.s, g) }
}
/** How far a thing is from the hero, which way, and in which part of the valley. */
function wayTo(best: Specimen, g: Game): string {
  const metres = Math.round(Math.hypot(best.x - g.position.x, best.y - g.position.y) * METRES_PER_UNIT)
  // North is up the map, so it is the negative y direction.
  const bearing = (Math.atan2(best.x - g.position.x, g.position.y - best.y) * 180) / Math.PI
  return metres < 3 ? 'Right beside you' : `${metres} m to the ${compassName(bearing)}, in ${region(best)}`
}

// ---------- instrument pictures ----------

const kitIcons = new Map<InstrumentId, string>()
/** A 16 pixel picture of each instrument, drawn here because the kit has no art of its own. */
function kitIcon(id: InstrumentId): string {
  const cached = kitIcons.get(id)
  if (cached) return cached
  const ctx = sheet(16, 16),
    { box, oval, line, shape } = painter(ctx)
  const ink = '#27223a',
    pale = '#fff7dc',
    red = '#e2483d',
    steel = '#9aa3b5'
  if (id === 'stick') {
    line(2, 12, 12, 2, '#5a3520', 3)
    line(3, 12, 12, 3, '#d79a55')
    box(9, 9, 6, 6, ink)
    box(10, 10, 4, 4, '#ffd24a')
    box(11, 11, 2, 2, '#e09a2a')
  } else if (id === 'lens') {
    oval(6, 6, 5, 5, ink)
    oval(6, 6, 3, 3, '#bfe8f6')
    box(4, 4, 2, 1, '#ffffff')
    line(10, 10, 13, 13, ink, 3)
  } else if (id === 'thermometer') {
    box(6, 0, 4, 11, ink)
    box(7, 1, 2, 10, pale)
    box(7, 5, 2, 6, red)
    oval(8, 12, 3, 3, ink)
    oval(8, 12, 2, 2, red)
  } else if (id === 'stopwatch') {
    box(7, 0, 3, 3, ink)
    oval(8, 9, 6, 6, ink)
    oval(8, 9, 4, 4, pale)
    line(8, 9, 8, 6, ink)
    line(8, 9, 11, 10, red)
  } else if (id === 'compass') {
    oval(8, 8, 7, 7, ink)
    oval(8, 8, 5, 5, pale)
    shape(red, 8, 3, 10, 8, 6, 8)
    shape(ink, 8, 13, 10, 8, 6, 8)
  } else if (id === 'borer') {
    box(1, 1, 14, 4, ink)
    box(2, 2, 12, 2, '#c0472f')
    box(6, 5, 4, 10, ink)
    box(7, 5, 2, 9, steel)
    box(7, 8, 2, 1, ink)
    box(7, 11, 2, 1, ink)
  } else if (id === 'scratch') {
    oval(5, 10, 5, 5, ink)
    oval(5, 10, 3, 3, '#c9783c')
    box(4, 9, 2, 1, '#f2b57a')
    line(8, 2, 14, 8, ink, 3)
    line(9, 3, 14, 8, steel)
    box(7, 1, 3, 3, ink)
  } else if (id === 'dropper') {
    oval(8, 3, 3, 3, ink)
    oval(8, 3, 1, 1, '#c0472f')
    box(6, 5, 5, 6, ink)
    box(7, 5, 3, 5, '#d6f0c2')
    box(7, 11, 3, 2, ink)
    box(8, 14, 1, 2, '#8fd0f4')
  } else if (id === 'tally') {
    box(2, 4, 12, 10, ink)
    box(3, 5, 10, 8, steel)
    box(4, 7, 8, 4, pale)
    box(5, 8, 1, 2, ink)
    box(7, 8, 1, 2, ink)
    box(9, 8, 2, 2, ink)
    box(6, 1, 4, 3, ink)
    box(7, 2, 2, 2, red)
  } else if (id === 'lantern') {
    // A hanging lantern: a ring, a cap, glass with a flame, and a base.
    oval(8, 2, 2, 2, ink)
    oval(8, 2, 1, 1, pale)
    box(4, 4, 8, 2, ink)
    box(4, 6, 8, 7, ink)
    box(5, 6, 6, 6, '#ffe9a6')
    oval(8, 9, 2, 3, '#ffb33a')
    box(8, 9, 1, 2, red)
    box(3, 13, 10, 2, ink)
    box(4, 13, 8, 1, '#c9783c')
  } else if (id === 'net') {
    // A pond net: a long handle and a round mesh, with a white tray below.
    line(1, 1, 7, 7, '#5a3520', 2)
    oval(10, 9, 5, 4, ink)
    oval(10, 9, 4, 3, '#8fd0f4')
    line(7, 7, 13, 11, pale)
    line(7, 11, 13, 7, pale)
    box(2, 13, 9, 3, ink)
    box(3, 13, 7, 2, pale)
  } else {
    box(2, 1, 12, 14, ink)
    box(3, 2, 10, 12, '#2f5f8a')
    box(3, 2, 2, 12, '#1f4468')
    oval(9, 7, 3, 3, '#ffe9a6')
    oval(10, 6, 2, 2, '#2f5f8a')
  }
  const url = ctx.canvas.toDataURL()
  kitIcons.set(id, url)
  return url
}

// ---------- the book ----------

/** The id of the first card on the Patterns page with a question the child can answer now, or null. */
export function firstReady(g: Game): string | null {
  const pair = readyPair(g)
  if (pair) return `fb-pg-${pair.pattern}`
  const p = g.living && progress(g.living).find((x) => !x.found && x.blocked === null)
  return p ? `fb-pattern-${p.pattern.id}` : null
}

/**
 * Opens the field book in a dialog panel, on the tab asked for. `at` is the id of the page or card to open it at: a
 * pattern (`fb-pattern-one-sun`), a kind in the guide (`fb-taxon-oak`), or a wonder's postcard (`fb-postcard-rainbow`).
 */
export function openFieldbook(panel: HTMLElement, g: Game, hooks: BookHooks, tab: Tab = 'sketches', at?: string): void {
  panel.setAttribute('aria-label', 'Field book')
  const living = g.living
  const head = `<header class="panel-title">${icon('guide')}<h1>Field book</h1>
    <span class="fb-pages" id="fb-pages" role="status"></span>
    <button data-act="close" aria-label="Close">${closeIcon}</button></header>`
  if (!living) {
    panel.innerHTML = `${head}<div class="panel-body"><p>Your field book opens once you step into the valley.</p></div>`
    panel.onclick = (e) => {
      if ((e.target as HTMLElement).closest('[data-act="close"]')) hooks.close()
    }
    return
  }
  const book: Living = living
  const view = {
    tab: TABS.some(([id]) => id === tab) ? tab : ('sketches' as Tab),
    detail: null as TaxonId | null,
    filter: 'all' as InvestigationId | 'all',
    /** How many readings the Readings tab lists. */
    shown: PAGE,
    /** Choices already tried and found wrong, by question. */
    wrong: new Map<string, number[]>(),
    /** What the book last said about a question. */
    said: new Map<string, { ok: boolean; text: string }>(),
    /** What it said back to each wrong idea, by question and choice, so every reply stays under its own idea. */
    replies: new Map<string, string>(),
    /** The postcards lying face down, and whether the older questions are shown. */
    turned: new Set<string>(),
    older: false,
  }
  panel.innerHTML = `${head}<div class="panel-body">
    <div class="fb-tabs" role="tablist" aria-label="Field book sections">${TABS.map(
      ([id, name]) =>
        `<button role="tab" id="fb-tab-${id}" data-act="tab" data-id="${id}" aria-controls="fb-page">${name}<i></i></button>`,
    ).join('')}</div>
    <div class="fb-page" id="fb-page" role="tabpanel"></div></div>`
  const page = panel.querySelector<HTMLElement>('.fb-page')!
  const body = panel.querySelector<HTMLElement>('.panel-body')!

  // ----- guide -----
  function tile(tx: Taxon, seen: Map<TaxonId, number>, nth: number, of: number): string {
    const known = isKnown(book, tx, seen),
      n = seen.get(tx.id) ?? 0
    // Unnamed tiles would all read the same, so number them within their group.
    const label = known
      ? ''
      : ` aria-label="${esc(`${tx.unknown} ${nth} of ${of}, ${n ? `examined ${n}` : 'not examined yet'}`)}"`
    return `<button class="fb-tile${known ? '' : ' unknown'}" data-act="taxon" data-id="${tx.id}"${label}>
      <img class="pixel" alt="" src="${taxonIcon(tx.id, known)}">
      <strong>${esc(known ? tx.common : tx.unknown)}</strong>
      <small>${n ? `Examined ${n}` : 'Not examined yet'}</small></button>`
  }
  /** The alpha guide: only what the player has found, and one line for the rest. */
  function guideFound(): string {
    const seen = seenCounts(book)
    const all = KINDS.flatMap(([kind]) => taxaOf(kind))
    const named = all.filter((tx) => isKnown(book, tx, seen)).length
    const found = (tx: Taxon) => isKnown(book, tx, seen) || (seen.get(tx.id) ?? 0) > 0
    const hidden = all.filter((tx) => !found(tx)).length
    const groups = KINDS.map(([kind, title]) => ({ title, list: taxaOf(kind).filter(found) })).filter((x) => x.list.length)
    if (!groups.length)
      return `<p class="fb-empty">Nothing here yet. Tap a tree, a flower or a rock to take a close look. It is drawn here once you do.</p>
        ${hidden ? `<p class="fb-out">${hidden} kinds out here.</p>` : ''}`
    return `<div class="fb-lead"><b>${plural(named, 'kind')} named</b>
        <span>${plural(book.seen.length, 'thing')} examined</span></div>
      ${groups
        .map(
          ({ title, list }) =>
            `<h2>${title}</h2><div class="fb-tiles">${list.map((tx, i) => tile(tx, seen, i + 1, list.length)).join('')}</div>`,
        )
        .join('')}
      ${hidden ? `<p class="fb-out">${hidden} kinds out here.</p>` : ''}`
  }
  function guide(): string {
    if (ALPHA) return guideFound()
    const seen = seenCounts(book)
    const all = KINDS.flatMap(([kind]) => taxaOf(kind))
    const named = all.filter((tx) => isKnown(book, tx, seen)).length
    return `<div class="fb-lead"><b>${named} of ${all.length} kinds named</b>
        <span>${plural(book.seen.length, 'thing')} examined</span></div>
      <div class="fb-meter" role="img" aria-label="${named} of ${all.length} kinds named"><i style="width:${(100 * named) / all.length}%"></i></div>
      ${KINDS.map(
        ([kind, title]) =>
          `<h2>${title}</h2><div class="fb-tiles">${taxaOf(kind)
            .map((tx, i, list) => tile(tx, seen, i + 1, list.length))
            .join('')}</div>`,
      ).join('')}`
  }
  function detail(id: TaxonId): string {
    const tx = taxon(id),
      seen = seenCounts(book),
      known = isKnown(book, tx, seen)
    const n = seen.get(id) ?? 0,
      // Only those someone can stand beside: the outer rows of the border forest are scenery.
      total = specimensOf('valley').filter((s) => s.taxon === id && inspectable(s)).length
    const count = ALPHA
      ? n
        ? `<p class="fb-count">You have looked closely at ${n === 1 ? 'one of these' : `${n} of these`}.</p>`
        : ''
      : `<p class="fb-count">You have examined ${n} of the ${total} in the valley.</p>`
    const backButton = `<button class="fb-back" data-act="back">${svg(ArrowLeft, 18)} All kinds</button>`
    if (!known) {
      const by = namedBy[tx.kind],
        inv = by && investigations[by]
      const tool = inv?.instrument ? ` with your ${instruments[inv.instrument].name.toLowerCase()}` : ''
      const how = inv
        ? `To name it, walk up to one and choose "${inv.title}"${tool}.`
        : 'Walk up to one to examine it.'
      return `${backButton}
        <div class="fb-head unknown"><img class="pixel" alt="" src="${taxonIcon(id, false)}">
          <div><h2>${esc(tx.unknown)}</h2><p>You have not named this one yet.</p></div></div>
        <p class="fb-how">${how}</p>${foundOut(id)}${count}`
    }
    const near = nearest(id, g)
    return `${backButton}
      <div class="fb-head"><img class="pixel" alt="" src="${taxonIcon(id, true)}">
        <div><h2>${esc(tx.common)}</h2>${tx.scientific ? `<em>${esc(tx.scientific)}</em>` : ''}
        <p>${esc(tx.summary)}</p></div></div>
      ${foundOut(id)}
      <ul class="fb-facts">${tx.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      ${count}
      ${
        near
          ? `<div class="fb-walk"><button class="action" data-act="walk" data-id="${id}">Walk to nearest</button>
        <small>${near.text}</small></div>`
          : ''
      }
      ${links(tx.sources)}`
  }

  /** What the child has measured on this kind of thing, in their own numbers, newest first. */
  function foundOut(id: TaxonId): string {
    const mine = book.readings.filter((r) => r.taxon === id).reverse()
    if (!mine.length) return ''
    // Two different answers to one question, side by side, ask the best question there is.
    const text = (r: Reading) => ownText(r, book)
    let two: [Reading, Reading] | undefined
    for (const b of mine) {
      // The newest, beside the earlier one that is most unlike it. Two that nearly agree leave nothing to ask about.
      const gap = (r: Reading) => Math.abs(r.value - b.value) / Math.max(Math.abs(r.value), Math.abs(b.value), 1e-9)
      const a = mine
        .filter((r) => r.n < b.n && r.investigation === b.investigation && gap(r) > 0.05)
        .sort((x, y) => gap(y) - gap(x))[0]
      if (a) {
        two = [a, b]
        break
      }
    }
    const face = (r: Reading) => `<img class="pixel" alt="" src="${kitIcon(investigations[r.investigation].instrument ?? 'lens')}">`
    const cell = (r: Reading) => `<div>${face(r)}<b>${esc(text(r).value)}</b>${text(r).note ? `<span>${esc(text(r).note)}</span>` : ''}
      <small>${esc(placeText(r, book))}<br>${whenText(r.t, book.t)}</small></div>`
    const rest = mine.filter((r) => !two?.includes(r)),
      listed = rest.slice(0, view.shown === PAGE ? FOUND : rest.length)
    return `<section class="fb-mine"><h2>What you found out</h2>
      ${
        two
          ? `<div class="fb-two"><p>${esc(investigations[two[0].investigation].title)}</p>${two.map(cell).join('')}
          <strong>${two[0].specimen === two[1].specimen ? 'What changed?' : 'Why are they not the same?'}</strong></div>`
          : ''
      }
      ${
        listed.length
          ? `<ul>${listed
              .map(
                (r) => `<li>${face(r)}<div><small>${esc(investigations[r.investigation].title)}</small><b>${esc(text(r).value)}</b>
          ${text(r).note ? `<span>${esc(text(r).note)}</span>` : ''}<small>${esc(placeText(r, book))}, ${whenText(r.t, book.t)}</small></div></li>`,
              )
              .join('')}</ul>`
          : ''
      }
      ${listed.length < rest.length ? '<button class="fb-back" data-act="more">Show more</button>' : ''}</section>`
  }

  // ----- readings -----
  function readings(): string {
    if (!book.readings.length)
      return `<p class="fb-empty">No readings yet. Walk up to a tree, a rock or the river and measure something. Every reading you take is kept here.</p>`
    const used = (Object.keys(investigations) as InvestigationId[]).filter((id) =>
      book.readings.some((r) => r.investigation === id),
    )
    if (view.filter !== 'all' && !used.includes(view.filter)) view.filter = 'all'
    const rows = book.readings
      .filter((r) => view.filter === 'all' || r.investigation === view.filter)
      .reverse()
    const listed = rows.slice(0, view.shown)
    const chip = (id: InvestigationId | 'all', name: string, n: number) =>
      `<button data-act="filter" data-id="${id}" aria-pressed="${view.filter === id}">${name} <i>${n}</i></button>`
    return `<div class="fb-chips" role="group" aria-label="Show readings for">
        ${chip('all', 'All', book.readings.length)}${used
          .map((id) =>
            chip(id, investigations[id].title, book.readings.filter((r) => r.investigation === id).length),
          )
          .join('')}</div>
      <p class="fb-small">${plural(rows.length, 'reading')}, newest first${listed.length < rows.length ? `. Showing the newest ${listed.length}` : ''}.</p>
      <table class="fb-log"><thead><tr><th scope="col">What</th><th scope="col">Where</th><th scope="col">When</th>
        <th scope="col">Reading</th><th scope="col">Grade</th></tr></thead><tbody>${listed
          .map((r) => {
            const text = readingText(r, book)
            return `<tr><th scope="row">${esc(investigations[r.investigation].title)}</th>
          <td data-label="Where">${esc(placeText(r, book))}</td>
          <td data-label="When">${whenText(r.t, book.t)}</td>
          <td data-label="Reading"><b>${esc(text.value)}</b>${text.note ? `<small>${esc(text.note)}</small>` : ''}</td>
          <td data-label="Grade"><span class="fb-grade ${r.grade}">${capital(r.grade)}</span></td></tr>`
          })
          .join('')}</tbody></table>
      <div class="fb-more">${
        listed.length < rows.length
          ? `<button class="action" data-act="more">Show ${Math.min(PAGE, rows.length - listed.length)} more <i>${rows.length - listed.length} left</i></button>`
          : ''
      }${rows.length > PAGE ? '<button class="action ghost" data-act="top">Back to top</button>' : ''}</div>`
  }

  // ----- questions shared by patterns and the kit -----
  function question(key: string, ask: string, choices: readonly string[]): string {
    const wrong = view.wrong.get(key) ?? []
    return `<p class="fb-question">${esc(ask)}</p>
      <div class="fb-choices">${choices
        .map(
          (c, i) =>
            `<button data-act="answer" data-id="${key}" data-choice="${i}" ${wrong.includes(i) ? 'disabled' : ''}><span aria-hidden="true">${'ABC'[i]}</span>${esc(c)}</button>${
              wrong.includes(i) ? `<p class="fb-hint" role="status">${esc(view.replies.get(`${key}/${i}`) ?? '')}</p>` : ''
            }`,
        )
        .join('')}</div>`
  }

  // ----- patterns -----
  const rank = (p: PatternProgress) => (p.found ? 3 : p.blocked === null ? 0 : p.filled.some(Boolean) ? 1 : 2)
  function patternCard(p: PatternProgress): string {
    const { pattern } = p,
      ready = !p.found && p.blocked === null
    const filled = p.filled.filter(Boolean).length
    const key = `pattern:${pattern.id}`,
      said = view.said.get(key)
    const badge = p.found
      ? `<span class="fb-badge found">${svg(Check, 14)} Found</span>`
      : ready
        ? '<span class="fb-badge ready">Ready</span>'
        : ALPHA
          ? ''
          : `<span class="fb-badge">${filled} of ${pattern.slots.length}</span>`
    const slots = pattern.slots
      .map((slot, i) => {
        const r = p.filled[i]
        // The alpha page shows what the player measured, never an empty worksheet row.
        if (!r && ALPHA) return ''
        if (!r)
          return `<li class="empty"><b>${esc(slot.label)}</b><span>Empty. Needs: ${esc(slot.wants)}.</span>
            <small>Take it with: ${esc(investigations[slot.investigation].title)}</small></li>`
        const text = readingText(r, book)
        return `<li><b>${esc(slot.label)}</b><span>${esc(text.value)}${text.note ? `. ${esc(text.note)}` : ''}</span>
          <small>${esc(placeText(r, book))} · ${whenText(r.t, book.t)}</small></li>`
      })
      .join('')
    const c = pattern.conclusion
    const end = p.found
      ? `${said?.ok ? `<p class="fb-won" role="status">${ALPHA ? 'You worked it out!' : esc(said.text)}</p>` : ''}
        <div class="fb-explain"><b>${esc(c.choices[c.answer])}</b><p>${esc(c.why)}</p><p>${esc(pattern.reward)}</p></div>
        ${links(pattern.sources)}`
      : ready
        ? question(key, c.question, c.choices)
        : ALPHA
          ? invitation(p)
          : `<p class="fb-blocked">${esc(p.blocked ?? '')}</p>`
    return `<article class="fb-card${p.found ? ' found' : ready ? ' ready' : ''}" id="fb-${key.replace(':', '-')}" tabindex="-1">
      <header>${isEmerged(g, pattern.companion) ? portrait({ id: pattern.companion }) : `<span class="mb-silhouette">${portrait({ id: pattern.companion })}</span>`}<div><h2>${esc(pattern.title)}</h2>
        <small>${isEmerged(g, pattern.companion) ? `${species[pattern.companion].name} wants to know` : 'Someone in the valley wants to know'}</small></div>${badge}</header>
      <p class="fb-wonder">${esc(pattern.wonder)}</p>
      ${slots.trim() ? `<ol class="fb-slots">${slots}</ol>` : ''}
      ${ALPHA ? '' : `<p class="fb-fair"><b>Fair test</b> ${esc(pattern.fairness)}</p>`}
      ${end}</article>`
  }
  /** What to try next for a pattern, and the way there when a reading taken now would really fill the gap. */
  function invitation(p: PatternProgress): string {
    const place = p.next ? placeForPattern(book, p, g.position) : null
    return `<div class="fb-invite"><p>${esc(p.next?.invite ?? p.blocked ?? '')}</p>${
      place ? `<button class="action" data-act="go" data-id="${place.id}">Walk there</button><small>${esc(wayTo(place, g))}</small>` : ''
    }</div>`
  }
  // ----- pattern pages: one for each pattern the player has met, with a slot for each field it was seen in -----
  // What the child has measured for each. A few have a cause that is none of the patterns, so they stand by themselves.
  const started = () => progress(book).filter((p) => p.found || p.blocked === null || p.filled.some(Boolean))
  const pageOf = (p: PatternProgress) =>
    UNPAIRED.has(`living:${p.pattern.id}`) ? null : LIVING_TAGS[p.pattern.id].pattern
  /** `open`: the pair is still a question, so a reaction's line, which says why it happens, waits for the answer. */
  const slotFigure = (s: Sighting, open = false) => `<figure class="pg-slot"><img class="pixel" alt="" src="${sightingPicture(s.source, s.field)}">
          <b>${esc(sightingTitle(s))}</b><small>${esc(FIELD_NAMES[s.field])}${s.place ? `, ${esc(s.place)}` : ''}</small>
          ${open && !/^(first|wonder):/.test(s.source) ? '' : `<p>${esc(sightingLine(s))}</p>`}</figure>`
  function patternPage(key: PatternKey, evidence: PatternProgress[]): string {
    const def = PATTERNS[key],
      linked = (g.linked ?? []).includes(key),
      pair = linked ? null : pairOf(g, key),
      // While the question is open only the two pictures it is about are on the page.
      slots = pair ? [pair.a, pair.b] : byField(g, key)
    const title = linked
      ? def.name
      : pair
        ? `${sightingTitle(pair.a)} and ${sightingTitle(pair.b)}`
        : // Named after the first picture on the page: a later one may be about something else as well.
          `${sightingTitle(slots[0])}: where else?`
    return `<article class="fb-card pg${linked ? ' found' : pair ? ' ready' : ''}" id="fb-pg-${key}" tabindex="-1">
      <header><div><h2>${esc(title)}</h2></div>${
        linked ? `<span class="fb-badge found">${svg(Check, 14)} Same in two places</span>` : ''
      }</header>
      <div class="pg-slots">${slots.map((s) => slotFigure(s, !!pair)).join('')}</div>
      ${pair ? question(`pair:${key}`, 'What is the same?', choicesFor(key).map((c) => c.text)) : ''}
      ${linked ? `<div class="fb-explain"><b>What is the same</b><p>${esc(def.line)}</p></div>` : ''}
      ${evidence.length ? `<h3 class="pg-evidence">What you measured</h3>${evidence.map(patternCard).join('')}` : ''}</article>`
  }
  /**
   * The Patterns page: what can be answered now comes first, then what the child did most lately, then what they have
   * worked out. A measured pattern sits on its shared pattern's page once that has been seen, else by itself.
   */
  function patternPages(): string {
    const mine = ALPHA ? started() : []
    const isReady = (p: PatternProgress) => !p.found && p.blocked === null
    const last = (list: PatternProgress[]) => Math.max(0, ...list.flatMap((p) => p.filled.map((r) => r?.t ?? 0)))
    const entries: { rank: number; t: number; html: string }[] = []
    for (const key of PATTERN_KEYS) {
      const seen = sightingsOf(g, key)
      if (!seen.length) continue
      const evidence = mine.filter((p) => pageOf(p) === key).sort((a, b) => rank(a) - rank(b) || last([b]) - last([a]))
      const linked = (g.linked ?? []).includes(key)
      entries.push({
        rank: (!linked && pairOf(g, key)) || evidence.some(isReady) ? 0 : linked ? 2 : 1,
        t: Math.max(last(evidence), ...seen.map((s) => s.t)),
        html: patternPage(key, evidence),
      })
    }
    for (const p of mine) {
      const key = pageOf(p)
      if (key && sightingsOf(g, key).length) continue
      entries.push({ rank: isReady(p) ? 0 : p.found ? 2 : 1, t: last([p]), html: patternCard(p) })
    }
    if (!entries.length)
      return `<p class="fb-empty">Nothing here yet. When you see the same thing happen in two different places, a page opens here.</p>`
    return entries
      .sort((a, b) => a.rank - b.rank || b.t - a.t)
      .map((e) => e.html)
      .join('')
  }
  function patternsPage(): string {
    if (ALPHA) return patternPages()
    return patternPages() + legacyPatterns()
  }
  function legacyPatterns(): string {
    const all = progress(book),
      found = all.filter((p) => p.found).length,
      ready = all.filter((p) => !p.found && p.blocked === null).length
    const sorted = all.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
    return `<div class="fb-lead"><b>${found} of ${all.length} patterns found</b>
        <span>${ready ? `${ready} ready to answer` : 'Fill the slots with your own readings'}</span></div>
      <div class="fb-meter" role="img" aria-label="${found} of ${all.length} patterns found"><i style="width:${(100 * found) / all.length}%"></i></div>
      ${sorted.map(({ p }) => patternCard(p)).join('')}`
  }

  /** A kin that has grown: the way to watch it again lives with the sketches, where the alpha book keeps what happened. */
  function grownCards(): string {
    const grown = hooks.watchEvolution ? g.team.filter((m) => shownEvolved(m, g)) : []
    if (!grown.length) return ''
    return `<div class="sk-grown">${grown
      .map(
        (m) =>
          `<button type="button" class="fb-watch" data-act="watch" data-id="${m.id}">Watch ${esc(species[m.id].name)} grow again</button>`,
      )
      .join('')}</div>`
  }

  // ----- reactions: what the player has seen happen, drawn, and shadows of the rest -----
  function reactionsPage(): string {
    const have = new Set(g.reactions ?? [])
    const ids = Object.keys(REACTIONS)
    const found = ids.filter((id) => have.has(id)),
      rest = ids.filter((id) => !have.has(id))
    const picture = (id: string) =>
      sightingPicture(`reaction:${id}`, Object.hasOwn(REACTION_TAGS, id) ? REACTION_TAGS[id].field : 'air')
    const lead = found.length
      ? `<div class="fb-lead"><b>${plural(found.length, 'reaction')} found</b><span>Things you made happen, or watched happen</span></div>`
      : `<div class="fb-lead"><b>No reactions yet</b><span>Try things out in a moment. What happens is drawn here.</span></div>`
    return `${lead}<div class="rx-list">${found
      .map(
        (id) => `<article class="rx-card" id="fb-rx-${id}"><img class="pixel" alt="" src="${picture(id)}">
        <div><h2>${esc(REACTIONS[id].name)}</h2><p>${esc(REACTIONS[id].why)}</p></div></article>`,
      )
      .join('')}${(ALPHA ? [] : rest)
      .map(
        (id) => `<article class="rx-card faint" aria-label="Not found yet"><img class="pixel" alt="" src="${picture(id)}">
        <div><h2>?</h2><p>${esc(REACTIONS[id].hint)}</p></div></article>`,
      )
      .join('')}</div>`
  }

  // ----- kit -----
  function kitCard(id: InstrumentId, state: 'owned' | 'waiting' | 'locked'): string {
    const ins = instruments[id],
      key = `kit:${id}`,
      said = view.said.get(key)
    const uses = Object.values(investigations)
      .filter((inv) => inv.instrument === id)
      .map((inv) => inv.title)
    const usedFor =
      id === 'almanac'
        ? 'Used in the sky view: a three-day outlook, and resting until a sky event.'
        : uses.length
          ? `Used for: ${listOf(uses.map((u) => `"${u.replace(/\.$/, '')}"`))}`
          : ''
    const badge =
      state === 'owned'
        ? `<span class="fb-badge found">${svg(Check, 14)} In your kit</span>`
        : state === 'waiting'
          ? '<span class="fb-badge ready">Ready to claim</span>'
          : `<span class="fb-badge">${svg(Lock, 13)} Locked</span>`
    const end =
      state === 'waiting'
        ? `<p class="fb-small">Answer one prediction to add it to your kit. A miss costs nothing.</p>
          ${question(key, ins.calibration.question, ins.calibration.choices)}`
        : state === 'locked'
          ? `<p class="fb-blocked">${esc(ins.earnedBy)}</p>`
          : `${said?.ok ? `<p class="fb-won" role="status">${esc(said.text)}</p>` : ''}
            <div class="fb-explain"><b>Remember</b><p>${esc(ins.calibration.why)}</p></div>
            ${ins.source ? links([ins.source]) : ''}`
    return `<article class="fb-card${state === 'owned' ? ' found' : state === 'waiting' ? ' ready' : ' locked'}" id="fb-kit-${id}" tabindex="-1">
      <header><img class="pixel" alt="" src="${kitIcon(id)}"><div><h2>${esc(ins.name)}</h2>
        <small>${esc(ins.measures)}</small></div>${badge}</header>
      ${usedFor ? `<p class="fb-fair">${esc(usedFor)}</p>` : ''}
      ${end}</article>`
  }
  function kitPage(): string {
    const all = Object.keys(instruments) as InstrumentId[]
    // The stick and the lens are in every kit from the start, even if an old save left them out.
    const owned = all.filter((id) => id === 'stick' || id === 'lens' || book.kit.includes(id))
    const waiting = pending(g).filter((id) => !owned.includes(id))
    const locked = all.filter((id) => !owned.includes(id) && !waiting.includes(id))
    const group = (title: string, ids: InstrumentId[], state: 'owned' | 'waiting' | 'locked') =>
      ids.length ? `<h2>${title}</h2>${ids.map((id) => kitCard(id, state)).join('')}` : ''
    return `<div class="fb-lead"><b>${owned.length} of ${all.length} instruments</b>
        <span>${waiting.length ? `${waiting.length} ready to claim` : g.findKit ? 'The rest lie somewhere in the valley' : "Your companions' lessons earn the rest"}</span></div>
      ${group('Ready to claim', waiting, 'waiting')}${group('In your kit', owned, 'owned')}${group('Still to earn', locked, 'locked')}`
  }

  // ----- companions -----
  function companionsPage(): string {
    const ids = Object.keys(species) as Id[]
    const card = (id: Id) => {
      const stage = stageOf(g, id),
        sp = species[id],
        lore = LORE[id]
      if (stage === 'emerged') {
        const mon = g.team.find((m) => m.id === id),
          grown = !!mon && shownEvolved(mon, g)
        return `<article class="fb-card found" id="fb-companion-${id}" tabindex="-1">
          <header>${portrait(mon ?? { id })}<div><h2>${esc(mon ? shownName(mon, g) : sp.name)}</h2><small>${esc(sp.domain)}</small></div>
            <span class="fb-badge found">${svg(Check, 14)} With you</span></header>
          ${grown && hooks.watchEvolution ? `<button type="button" class="fb-watch" data-act="watch" data-id="${id}">Watch ${esc(sp.name)} grow again</button>` : ''}
          <p>${esc(lore.emergeLine)}</p>
          <p class="fb-fair"><b>First words</b> ${esc(lore.firstWords)}</p>
          <div class="fb-explain"><b>It helps you learn</b><p>${esc(lore.helps)}</p></div></article>`
      }
      return `<article class="fb-card ${stage === 'hidden' ? 'locked' : 'ready'}" id="fb-companion-${id}" tabindex="-1">
        <header><span class="mb-silhouette">${portrait({ id })}</span><div><h2>${stage === 'hidden' ? 'Someone is out here' : 'Something is stirring'}</h2>
          <small>${esc(sp.domain)}</small></div>
          <span class="fb-badge ready">${stage === 'ready' ? 'Almost here' : stage === 'hidden' ? 'Hiding' : 'Stirring'}</span></header>
        ${unmetCompanionClues(g, id, book.t)}
        ${stage === 'ready' ? `<p class="fb-fair">${esc(RULES[id].waitHint)}</p>` : ''}</article>`
    }
    const out = ids.filter((id) => stageOf(g, id) === 'emerged').length
    return `<div class="fb-lead"><b>${out} of ${ids.length} companions met</b>
        <span>They come out as you learn</span></div>${ids.map(card).join('')}`
  }

  // ----- drawing and input -----
  function counts() {
    const pairs = PATTERN_KEYS.filter((k) => !(g.linked ?? []).includes(k) && pairOf(g, k)).length
    const ready = pairs + progress(book).filter((p) => !p.found && p.blocked === null).length
    const waiting = pending(g).filter((id) => !book.kit.includes(id)).length
    const set = (id: Tab, n: number) => {
      const button = panel.querySelector<HTMLElement>(`#fb-tab-${id}`)
      if (!button) return
      button.querySelector('i')!.textContent = n ? String(n) : ''
      if (n) button.setAttribute('aria-label', `${button.firstChild!.textContent}, ${n} ready`)
      else button.removeAttribute('aria-label')
    }
    set('patterns', ready)
    set('kit', waiting)
    const pages = pagesFilled(g)
    panel.querySelector<HTMLElement>('#fb-pages')!.textContent = pages ? `${plural(pages, 'page')} filled` : ''
  }
  function draw(focus?: string, keepScroll = false) {
    const scroll = body.scrollTop
    for (const [id] of TABS)
      panel.querySelector(`#fb-tab-${id}`)!.setAttribute('aria-selected', String(id === view.tab))
    page.setAttribute('aria-labelledby', `fb-tab-${view.tab}`)
    page.className = `fb-page fb-${view.tab}`
    page.innerHTML =
      view.tab === 'sketches'
        ? sketchesPage(g, view) + grownCards()
        : view.tab === 'guide'
        ? view.detail
          ? detail(view.detail)
          : guide()
        : view.tab === 'readings'
          ? readings()
          : view.tab === 'patterns'
            ? patternsPage()
            : view.tab === 'reactions'
              ? reactionsPage()
              : view.tab === 'map'
              ? renderMapPage(g, WONDERS)
              : view.tab === 'wonderings'
                ? renderWonderingsPage(g, QUESTIONS, (id) => taxonIcon(id, true))
                : view.tab === 'wonders'
                  ? renderWondersPage(g, WONDERS)
                  : view.tab === 'companions'
                    ? companionsPage()
                    : view.tab === 'together'
                      ? togetherPage(g)
                      : kitPage()
    counts()
    body.scrollTop = keepScroll ? scroll : 0
    if (!focus) return
    const target = panel.querySelector<HTMLElement>(focus)
    target?.focus({ preventScroll: keepScroll })
    if (!keepScroll)
      target?.scrollIntoView({ block: 'nearest', behavior: hooks.reduced() ? 'auto' : 'smooth' })
  }
  /** Brings one card to the top of the page and lights it for a moment, so the eye lands where the news is. */
  function show(target: string) {
    const el = panel.querySelector<HTMLElement>(`#${CSS.escape(target)}`)
    if (!el) return
    el.scrollIntoView({ block: 'start' })
    el.focus({ preventScroll: true })
    if (!hooks.reduced()) el.classList.add('is-lit')
  }
  function answer(key: string, choice: number) {
    const [what, id] = key.split(':')
    if (what === 'pair') {
      const said = tryPair(g, id as PatternKey, choice)
      if (said.right) {
        hooks.chime('win')
        hooks.persist()
        burst(hooks.reduced())
        draw()
        return show(`fb-pg-${id}`)
      }
      return miss(key, choice, said.reply)
    }
    const result =
      what === 'pattern'
        ? conclude(g, id as PatternProgress['pattern']['id'], choice)
        : claim(g, id as InstrumentId, choice)
    view.said.set(key, { ok: result.ok, text: result.message })
    if (result.ok) {
      hooks.chime('win')
      hooks.persist()
      draw(`#fb-${what}-${id}`)
    } else miss(key, choice, result.message)
  }
  /** A wrong idea gets its own reply, right under it, and the other ideas stay open. */
  function miss(key: string, choice: number, reply: string) {
    view.wrong.set(key, [...(view.wrong.get(key) ?? []), choice])
    view.replies.set(`${key}/${choice}`, reply)
    hooks.chime('wrong')
    // Stay on the question: move to the first choice still open.
    draw(`[data-act="answer"][data-id="${key}"]:enabled`, true)
  }
  /** Turns a wonder's postcard over in place. */
  function turn(id: string) {
    const card = panel.querySelector<HTMLElement>(`#fb-postcard-${id}`)
    if (!card) return
    hooks.chime('tap')
    if (!view.turned.delete(id)) view.turned.add(id)
    const swap = () => {
      const down = view.turned.has(id)
      card.classList.toggle('is-turned', down)
      card.querySelector<HTMLElement>('.sk-face')!.hidden = down
      const back = card.querySelector<HTMLElement>('.sk-reverse')!
      back.hidden = !down
      if (down) back.innerHTML = postcardBack(g, id as keyof typeof WONDERS)
      const button = card.querySelector<HTMLButtonElement>('.sk-turn')!
      button.setAttribute('aria-expanded', String(down))
      button.textContent = down ? 'Turn it back' : 'Turn it over'
    }
    if (hooks.reduced()) return swap()
    // Edge on, the two sides trade places.
    const half = { duration: 110, easing: 'ease-in' }
    card.animate([{ transform: 'rotate(var(--tilt, 0deg))' }, { transform: 'scaleX(0)' }], half).finished.then(
      () => {
        swap()
        card.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { ...half, easing: 'ease-out' })
      },
      swap,
    )
  }
  panel.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
    if (!el || (el instanceof HTMLButtonElement && el.disabled)) return
    const id = el.dataset.id ?? ''
    switch (el.dataset.act) {
      case 'close':
        return hooks.close()
      case 'watch':
        return hooks.watchEvolution?.(id as Id)
      case 'tab':
        if (view.tab === id) return
        hooks.chime('tap')
        view.tab = id as Tab
        view.detail = null
        view.shown = PAGE
        return draw()
      case 'taxon':
        hooks.chime('tap')
        view.detail = id as TaxonId
        return draw('[data-act="back"]')
      case 'back': {
        const from = view.detail
        view.detail = null
        return draw(`[data-act="taxon"][data-id="${from}"]`)
      }
      case 'walk': {
        const near = nearest(id as TaxonId, g)
        if (near) hooks.walkTo(near.s)
        return
      }
      case 'go': {
        const s = specimen(id)
        if (s) hooks.walkTo(s)
        return
      }
      case 'find':
        return hooks.goTo?.({ x: Number(el.dataset.x), y: Number(el.dataset.y) })
      case 'turn':
        return turn(id)
      case 'older':
        view.older = true
        return draw('.sk-ask:nth-of-type(3)', true)
      case 'page':
        hooks.chime('tap')
        view.tab = 'patterns'
        draw()
        return show(id)
      case 'filter':
        view.filter = id as InvestigationId | 'all'
        view.shown = PAGE
        return draw(`[data-act="filter"][data-id="${id}"]`, true)
      case 'more':
        view.shown += PAGE
        return draw('[data-act="more"]', true)
      case 'top':
        return draw('.fb-chips button', false)
      case 'answer':
        return answer(id, Number(el.dataset.choice))
      case 'wondering': {
        // Take the player to the investigation filter or the pattern that answers this question.
        hooks.chime('tap')
        view.tab = TABS.some(([t]) => t === el.dataset.tab) ? (el.dataset.tab as Tab) : TABS[0][0]
        view.detail = null
        view.filter = view.tab === 'readings' && id in investigations ? (id as InvestigationId) : 'all'
        return draw(view.tab === 'patterns' ? `#fb-pattern-${id}` : undefined)
      }
    }
  }
  // Left and right arrows step between the tabs, as in any tab list.
  panel.onkeydown = (e) => {
    const on = (e.target as HTMLElement).closest<HTMLElement>('[role="tab"]')
    if (!on || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
    e.preventDefault()
    const i = TABS.findIndex(([id]) => id === view.tab)
    view.tab = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]
    view.detail = null
    hooks.chime('tap')
    draw(`#fb-tab-${view.tab}`)
  }
  // Opened at one page: the kind it names, a postcard already turned over, or the card itself.
  const [, what, id] = /^fb-(taxon|postcard)-(.+)$/.exec(at ?? '') ?? []
  if (what === 'taxon' && view.tab === 'guide') view.detail = id as TaxonId
  if (what === 'postcard') view.turned.add(id)
  draw()
  const target = at ?? (view.tab === 'patterns' ? firstReady(g) : null)
  if (target) show(target)
}
