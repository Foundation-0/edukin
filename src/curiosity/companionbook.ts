// What the Companions page tells the child about a companion who has not come out yet. Pure: returns HTML.
// Each one gets its own sign line, whether and where its sign was seen, and its learning progress, so five
// hidden companions never look alike.
import type { Game, Id } from '../game'
import { species } from '../game'
import { clockText, dateText } from '../living/almanac'
import { DAY, YEAR_DAYS, type Minutes } from '../living/types'
import { PLACES, placeAt } from './geography'
import { RULES, progressOf } from './emergence'
import { LORE } from './lore'
import { COMBOS } from '../clash/combos'
import { comboStill, ELEMENT_COMPANION } from '../clash/still'
import type { ComboDef } from '../clash/types'

const esc = (text: string | number) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

function when(t: Minutes, now: Minutes): string {
  const [date, year] = dateText(t).split(', ')
  const sameYear = Math.floor(t / DAY / YEAR_DAYS) === Math.floor(now / DAY / YEAR_DAYS)
  return `${date}${sameYear ? '' : `, ${year}`}, ${clockText(t)}`
}

/** The sign line (seen or not, and where) followed by the learning needs with their counts. */
export function unmetCompanionClues(g: Game, id: Id, now: Minutes): string {
  const lore = LORE[id],
    sp = species[id]
  const seenAt = g.curiosity?.signs[id]
  const where = PLACES[g.curiosity?.signPlaces?.[id] ?? placeAt(RULES[id].spots[0])].name
  const sign =
    seenAt === undefined
      ? `<p class="fb-fair"><b>Look for</b> ${esc(lore.sign)}</p>
         <p class="fb-small">You have not seen it yet. Learn something about ${esc(sp.domain.toLowerCase())} and it may show itself.</p>`
      : `<p class="fb-fair"><b>You saw</b> ${esc(lore.sign)}</p>
         <p class="fb-small">${esc(when(seenAt, now))}, near ${esc(where)}. ${esc(lore.signHint)}</p>`
  const lines = progressOf(g, id)
    .map(
      (n) =>
        `<li class="${n.done ? '' : 'empty'}"><b>${esc(n.label)}</b><span>${n.done ? 'Done' : `${n.have} of ${n.need}`}</span></li>`,
    )
    .join('')
  return `${sign}<ol class="fb-slots">${lines}</ol>`
}

// ---------- Together: what two or three companions make side by side ----------

const ELEMENT_COLOR: Record<string, string> = {
  leaf: '#6ccf5c',
  fire: '#ff8a3a',
  water: '#4fb8ff',
  spark: '#ffe14d',
  earth: '#b08a5a',
  sky: '#c9a8ff',
}
/** The colours each combo is known by, for its card and its page entry. */
const COMBO_LOOK: Record<string, string[]> = {
  rainbow: ['#ff4d4d', '#ff9a3c', '#ffe14d', '#5fd35a', '#4fb8ff', '#b45cff'],
  steam: ['#f4f6f8', '#cfd6df', '#ff8a3a'],
  mudslide: ['#6b4a2c', '#8c6a44', '#4fb8ff'],
  'storm-spark': ['#4a5368', '#aad4ff', '#ffe14d'],
  'seed-gale': ['#f1e6b8', '#6ccf5c', '#c9a8ff'],
  lodestone: ['#5b5d6a', '#c9a8ff', '#ffffff'],
  'moon-tide': ['#243a5a', '#4fa8f0', '#f4f1dc'],
  frost: ['#e6f7ff', '#bfe9ff', '#8ec9f0'],
  thunderhead: ['#8a93a6', '#f4f6fa', '#ffe14d'],
  bloom: ['#ff9ec7', '#ffe14d', '#6ccf5c'],
}
const lookOf = (combo: ComboDef) => COMBO_LOOK[combo.id] ?? [...new Set(combo.members)].map((e) => ELEMENT_COLOR[e])
const stripe = (colors: string[]) => `linear-gradient(115deg, ${colors.map((c, i) => `${c} ${Math.round((i / colors.length) * 100)}% ${Math.round(((i + 1) / colors.length) * 100)}%`).join(', ')})`

/** A small picture of a combo: a still from its own animation with the companions that make it. */
export function comboBanner(combo: ComboDef, who?: Id[]): string {
  const url = comboStill(combo.id, who && who.length ? who : combo.members.map((e) => ELEMENT_COMPANION[e]))
  return url
    ? `<img class="combo-art" src="${url}" width="340" height="170" alt="${esc(combo.name)}: ${esc(combo.why)}">`
    : `<div class="combo-art" style="background:${stripe(lookOf(combo))}" role="img" aria-label="${esc(combo.name)} colours"></div>`
}

/** The card shown the first time a combo is found. `who` are the companions that made it. */
export function comboCard(combo: ComboDef, who: { id: Id; name: string; art: string }[]): string {
  return `<div class="combo-card">${comboBanner(combo, who.map((w) => w.id))}
    <p class="combo-name">${esc(combo.name)}</p>
    <div class="combo-faces">${who.map((w) => w.art).join('<b>+</b>')}</div>
    <p class="fb-small">${esc(who.map((w) => w.name).join(' and '))}</p>
    <p class="card-why">${esc(combo.why)}</p></div>`
}

/** The small picture beside a found combo on the Together page. */
function comboPic(c: ComboDef): string {
  const url = comboStill(c.id, c.members.map((e) => ELEMENT_COMPANION[e]))
  return url
    ? `<img class="combo-pic" src="${url}" width="88" height="44" alt="">`
    : `<span class="combo-chip" style="background:${stripe(lookOf(c))}"></span>`
}

/** The Together page of the field book: found combos with their why, unfound ones as silhouettes with a hint. */
export function togetherPage(g: Game): string {
  const found = new Set(g.together ?? [])
  const card = (c: ComboDef) => {
    const names = (c.members as string[]).join(' + ')
    return found.has(c.id)
      ? `<article class="fb-card found" id="fb-together-${c.id}">
          <header>${comboPic(c)}<div><h2>${esc(c.name)}</h2><small>${esc(names)}</small></div>
            <span class="fb-badge found">Found</span></header>
          <p>${esc(c.why)}</p></article>`
      : `<article class="fb-card locked" id="fb-together-${c.id}">
          <header><span class="combo-chip silhouette" aria-hidden="true"></span><div><h2>?</h2><small>${esc(names)}</small></div>
            <span class="fb-badge ready">Not found yet</span></header>
          <p class="fb-fair"><b>Hint</b> ${esc(c.hint)}</p></article>`
  }
  return `<div class="fb-lead"><b>${COMBOS.filter((c) => found.has(c.id)).length} of ${COMBOS.length} Together moves found</b>
    <span>Fill the meter with boosted moves, then team up</span></div>${COMBOS.map(card).join('')}`
}
