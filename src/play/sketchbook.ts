/**
 * The sketches page of the field book: the player's own first times, drawn as they happened. Nothing here is a
 * list to complete. There are no empty slots and no count of how many are left to find; a page holds only what
 * the player has done or seen, in the order it happened, with the question it left them.
 */
import { sketchArt } from '../art/play'
import type { Game } from '../game'
import { clockText, dateText } from '../living/almanac'
import { FIRSTS, isFirst } from './firsts'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function sketchesPage(g: Game): string {
  const firsts = Object.entries(g.play?.firsts ?? {})
    .filter(([id]) => isFirst(id))
    .sort((a, b) => a[1] - b[1])
  if (!firsts.length)
    return `<p class="sk-empty">Nothing here yet. This page fills itself in while you poke about outside.</p>`
  const sown = g.play?.sown.length ?? 0,
    caught = g.play?.tally.caught ?? 0
  return `<div class="sk-pages">${firsts
    .map(([id, t], i) => {
      const f = FIRSTS[id as keyof typeof FIRSTS]
      return `<article class="sk-card" style="--tilt:${((i * 37) % 5) - 2}deg">
        <img class="pixel" alt="" src="${sketchArt(f.icon).toDataURL()}">
        <div><h2>${esc(f.title)}</h2>
          <p>${esc(f.saw)}</p>
          <p class="sk-wonder">${esc(f.wonder)}</p>
          <small>${esc(dateText(t))}, ${esc(clockText(t))}</small></div>
      </article>`
    })
    .join('')}</div>
    ${
      sown || caught
        ? `<p class="sk-foot">${[
            sown ? `${sown} of your seeds ${sown === 1 ? 'has' : 'have'} taken root in the valley.` : '',
            caught ? `Seeds caught in the air by a Spriglet: ${caught}.` : '',
          ]
            .filter(Boolean)
            .join(' ')}</p>`
        : ''
    }`
}
