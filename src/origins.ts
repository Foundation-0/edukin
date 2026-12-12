import './origins.css'
import { originArt } from './art/origin-art'
import type { Game } from './game'
import {
  allOrigins,
  discoveries,
  discover,
  origins,
  pairFor,
  starters,
  type Discovery,
  type OriginId,
} from './origin-rules'

const sprite = (id: OriginId) => `<img class="pixel" src="${originArt(id)}" alt="">`
const title = (id: OriginId) => origins[id].concept

export function renderOrigins(
  root: HTMLElement,
  g: Game,
  persist: () => void,
  effects: (type: 'tap' | 'catch' | 'miss' | 'learn') => void,
) {
  let picks: OriginId[] = []
  let result: Discovery | undefined
  let justFound = false
  let wrong = -1

  function slot(i: number) {
    const id = picks[i]
    return id
      ? `<button data-remove="${i}" aria-label="Remove ${origins[id].name}">${sprite(id)}${origins[id].name}<small>${title(id)}</small></button>`
      : `<span><i>?</i>Partner ${i + 1}</span>`
  }

  function outcome(d: Discovery) {
    const [a, b] = d.pair
    const ancestor = discoveries.find((parent) => d.pair.includes(parent.id))
    const next = discoveries.find((child) => child.pair.includes(d.id) && !g.origins.includes(child.id))
    return `<div class="or-result" data-discovered="${d.id}">
      <div class="or-sky"><span>${sprite(a)}${origins[a].name}</span><b>+</b><span>${sprite(b)}${origins[b].name}</span><b>→</b>
      <span class="or-new">${sprite(d.id)}${origins[d.id].name}<small>${title(d.id)}</small></span></div>
      <h2 tabindex="-1">${justFound ? 'Discovered' : 'Meet'} ${origins[d.id].name}!</h2>
      <p class="or-equation">${title(a)} + ${title(b)}</p>
      <p>${d.why}</p>
      <div class="or-actions">${next ? `<button data-origin-use="${d.id}">Use ${origins[d.id].name}</button>` : ''}
      ${ancestor ? '<button data-family="' + ancestor.id + '">Trace ' + origins[ancestor.id].name + '</button>' : ''}
      <button data-origin-next>New pair</button></div>
    </div>`
  }

  function board(available: OriginId[], suggestion?: Discovery) {
    const d = pairFor(picks[0], picks[1])
    const guide =
      picks.length === 0
        ? 'Pick two Edumon. Then choose the conditions.'
        : picks.length === 1
          ? 'Pick another partner. Tap a partner to remove it.'
          : 'No discovery for this pair yet. Swap a partner.'
    return `<div class="or-sky">${slot(0)}<b>+</b>${slot(1)}</div>
      ${
        d
          ? `<div class="or-question">
      <p tabindex="-1">${d.question}</p>
      ${d.choices.map((c, i) => `<button data-condition="${i}" class="${wrong === i ? 'or-miss' : ''}">${c}</button>`).join('')}
      <p role="status">${wrong >= 0 ? d.hint : ''}</p>
      <button data-origin-next>Change pair</button></div>`
          : `<div class="or-guide"><p role="status">${guide}</p>
      ${suggestion ? '<button data-origin-hint>Suggest a pair</button>' : ''}</div>
      <div class="or-pool">${available
        .map(
          (id) => `<button data-origin="${id}" aria-pressed="${picks.includes(id)}">
      ${sprite(id)}<span>${origins[id].name}</span><small>${title(id)}</small></button>`,
        )
        .join('')}</div>`
      }`
  }

  function draw(focus?: string) {
    const available: OriginId[] = [...starters, ...g.origins]
    const todo = discoveries.filter(
      (d) => !g.origins.includes(d.id) && d.pair.every((id) => available.includes(id)),
    )
    const suggestion = todo.find((d) => picks.some((id) => d.pair.includes(id))) ?? todo[0]
    const complete = allOrigins(g)
    root.innerHTML = `<div class="or-lab">
      <div class="or-progress"><span>${g.origins.length} / ${discoveries.length} found</span>
      <p>${complete ? 'Your cottage now refills 7 orbs!' : 'Find all six for an extra orb at each rest.'}</p></div>
      ${result ? outcome(result) : board(available, suggestion)}
      <div class="or-book"><h2>Family album</h2>
      <div>${discoveries
        .map((d) =>
          g.origins.includes(d.id)
            ? `<button data-family="${d.id}" aria-label="Review ${origins[d.id].name}">${sprite(d.id)}${origins[d.id].name}</button>`
            : '<span aria-label="Undiscovered">?</span>',
        )
        .join('')}</div></div>
      <p class="or-note">Edumon are imaginary. Each pair shows how real forces, materials and energy work together. Keep every discovery. Zaplet and Flickeroot can each lead to a new one.</p>
      </div>`
    if (focus) {
      const el = root.querySelector<HTMLElement>(focus)
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'nearest' })
    }
    root.onclick = (e) => {
      const button = (e.target as HTMLElement).closest('button')
      if (!button || !root.contains(button)) return
      const data = button.dataset
      const d = pairFor(picks[0], picks[1])
      justFound = false
      wrong = -1
      if (data.condition !== undefined && d) {
        const choice = Number(data.condition)
        const action = discover(g, picks[0], picks[1], choice)
        if (action.status === 'wrong') {
          wrong = choice
          effects('miss')
          draw(`[data-condition="${choice}"]`)
          root.querySelector('.or-question [role=status]')?.scrollIntoView({ block: 'nearest' })
          return
        }
        if (action.status === 'locked' || action.status === 'invalid') {
          root.querySelector('.or-question [role=status]')!.textContent = action.message
          return
        }
        justFound = action.status === 'earned'
        result = d
        effects(justFound ? 'catch' : 'learn')
        if (justFound) persist()
      } else {
        effects('tap')
        result = undefined
        if (data.family) result = discoveries.find((child) => child.id === data.family)
        else if (data.originHint !== undefined && suggestion) picks = [...suggestion.pair]
        else if (data.originUse) picks = [data.originUse as OriginId]
        else if (data.originNext !== undefined) picks = []
        else if (data.remove !== undefined) picks.splice(Number(data.remove), 1)
        else if (data.origin) {
          const id = data.origin as OriginId
          picks = picks.includes(id) ? picks.filter((p) => p !== id) : [...picks.slice(-1), id]
        }
      }
      const selecting = data.origin && !pairFor(picks[0], picks[1])
      draw(
        result
          ? '.or-result h2'
          : selecting
            ? `[data-origin="${data.origin}"]`
            : pairFor(picks[0], picks[1])
              ? '.or-question p'
              : '[data-origin]',
      )
      if (!selecting)
        root.querySelector(result ? '.or-progress' : '.or-sky')?.scrollIntoView({ block: 'start' })
    }
  }
  draw()
}
