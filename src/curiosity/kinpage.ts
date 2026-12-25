// The kin page of the alpha: who walks with the child, what each one likes to hear next, and the one who is still
// hiding. No counts, no locked rows, no names given away. Pure: returns HTML, and the pictures are passed in so it can
// be tested without a canvas.
import { evolved, shownEvolved, shownName, species, type Game, type Id, type Mon } from '../game'
import { dateText, skyAt } from '../living/almanac'
import type { Minutes } from '../living/types'
import { mood } from '../screen'
import { kinCall } from './calls'
import { RULES, TOLD_TO_GROW, growthOf, isEmerged, signAnchor, spotsFor, stageOf } from './emergence'
import { LORE } from './lore'
import type { Point } from './types'

const esc = (text: string | number) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const lower = (text: string) => text[0].toLowerCase() + text.slice(1)

/** Where each kin hides, and something to wonder about there that a child can find out by looking. */
export const HIDING: Record<Id, { where: string; ask: string }> = {
  pip: { where: 'in the long grass', ask: 'It hides when you walk straight at it. What if you keep still?' },
  dew: { where: 'by the river', ask: 'How fast does the river run? Is it the same all the way across?' },
  stone: { where: 'among the shining rocks', ask: 'Are these rocks all the same kind? Look closer and see.' },
  ember: { where: 'by a rock the Sun can warm', ask: 'When the Sun warms a rock, where does the warmth go next?' },
  volt: { where: 'by a dark, heavy rock', ask: 'What could make a compass needle shake?' },
  luna: { where: 'at the standing stones', ask: 'What are the big stones pointing at?' },
}

/** The spot in the valley to go and look for a kin in hiding: its sign, or where it is about to come out. */
export function hidingSpot(g: Game, id: Id): Point {
  const at = stageOf(g, id) === 'ready' ? spotsFor(g, id)[0] : signAnchor(g, id)
  return { x: at.x, y: at.y }
}

/** The newest thing the child told a kin, in the child's own words. */
export const lastTold = (g: Game, id: Id): string | undefined =>
  [...(g.explained ?? [])].reverse().find((e) => e.kin === id)?.line

/** What helps a kin grow next, in one plain line. It reads the growing rule itself (`growthOf`). */
export function growLine(g: Game, m: Mon): string {
  if (shownEvolved(m, g)) return 'It has grown. It still loves to hear why things happen.'
  // Grown by the rules but not watched yet: it is glowing in the valley.
  if (evolved(m)) return 'It is glowing. Something is about to happen!'
  const { told, linked } = growthOf(g, m.id)
  if (!told) return 'Help with something together. Then it will ask you why it worked.'
  if (told < TOLD_TO_GROW) return 'It wants to hear one more thing that you worked out.'
  return linked ? 'It is thinking hard about what you told it.' : 'Look for the same idea in two different places. That would amaze it.'
}

/** The day a kin joined, as "15 May". Nothing for a kin from an old save, whose day was not kept. */
export function metOn(g: Game, id: Id): string {
  const t = g.curiosity?.emerged[id]
  return t ? dateText(t).split(',')[0] : ''
}

/**
 * Kin still hiding that the page speaks of: the one the goal pill is leading to, any whose sign the child has seen, and
 * any that has only to wait for the right weather to come out.
 */
export function hidingKin(g: Game): Id[] {
  const called = kinCall(g)?.id
  if (!called) return []
  const met = Object.keys(g.curiosity?.signs ?? {}),
    others = (Object.keys(RULES) as Id[]).filter((id) => id !== called && !isEmerged(g, id) && (met.includes(id) || stageOf(g, id) === 'ready'))
  return [called, ...others]
}

/** One kin in hiding: a shadow, something true about it, and a way to go and look. Its name stays a secret. */
function hidingCard(g: Game, id: Id, now: Minutes, picture: (id: Id) => string): string {
  const lore = LORE[id],
    { where, ask } = HIDING[id],
    stage = stageOf(g, id),
    seenAt = g.curiosity?.signs[id]
  const call = kinCall(g),
    help = call?.id === id && call.target ? call.hint : undefined
  const dark = skyAt(Math.floor(now), g.living?.seed ?? 7).sun.elevation < -6
  const title = stage === 'ready' ? `Someone is about to come out ${where}` : `Someone is hiding ${where}`
  const lines =
    stage === 'ready'
      ? [RULES[id].waitHint.replaceAll(species[id].name, 'It')]
      : seenAt !== undefined
        ? [`You saw ${lower(lore.sign)}`, lore.signHint]
        : stage === 'stirring'
          ? [`Look for ${lower(lore.sign)}`, ask]
          : [ask]
  // The kin the pill leads to: the same first step, in the same words.
  if (help && stage !== 'ready') lines.push(help)
  if (id === 'luna' && !dark && stage !== 'ready') lines.push('It only comes when it is dark.')
  return `<article class="kin-hiding"><span class="kin-shadow" aria-hidden="true">${picture(id)}</span>
    <div><h2>${esc(title)}</h2>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}
    <button class="action secondary" data-do="seek:${id}">Go and see</button></div></article>`
}

/** The whole page. `picture` draws a kin as the child knows it, `forward` is the little arrow on each row. */
export function kinPage(g: Game, now: Minutes, look: { picture: (m: Pick<Mon, 'id'>) => string; forward: string }): string {
  const rows = g.team.map((m) => {
    const said = lastTold(g, m.id)
    return `<button class="kin-row" data-do="partner:${m.id}">${look.picture(m)}
      <span class="kin-words"><strong>${esc(shownName(m, g))}${m.id === g.lead && g.team.length > 1 ? ' <em>beside you</em>' : ''}</strong>
        <small>${esc(LORE[m.id].loves)}</small>
        ${said ? `<q>${esc(said)}</q>` : ''}</span>
      ${look.forward}</button>`
  })
  const hiding = hidingKin(g)
  return `${
    rows.length
      ? `<div class="kin-rows">${rows.join('')}</div>`
      : '<p>Nobody walks with you yet. The kin are shy, and they come when they trust you.</p>'
  }${hiding.map((id) => hidingCard(g, id, now, (x) => look.picture({ id: x }))).join('')}`
}

/** What one kin's own page says in the alpha, under its picture. */
export function kinAbout(g: Game, m: Mon): string {
  const lore = LORE[m.id],
    name = shownName(m, g),
    met = metOn(g, m.id),
    told: string[] = []
  for (const e of g.explained ?? []) if (e.kin === m.id && !told.includes(e.line)) told.push(e.line)
  return `<p class="kin-loves"><b>${esc(lore.loves)}</b> It wonders about ${esc(lower(lore.helps))}</p>
    <div class="kin-part"><h2>What you told it</h2>${
      told.length
        ? `<ul class="kin-knows">${told.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
        : `<p>Nothing yet. ${esc(name)} is all ears.</p>`
    }</div>
    <div class="kin-part"><h2>What helps it grow</h2><p>${esc(growLine(g, m))}</p></div>
    ${met ? `<p class="kin-met">You met on ${esc(met)}.</p>` : ''}`
}
/** How the kin feels, as words for its page. */
export const feeling = (m: Mon) => `Feeling ${mood(m).label.toLowerCase()}`
