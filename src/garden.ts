import './garden.css'
import { hatchling } from './art/hatchlings'
import { portrait } from './art/icons'
import { parentReady, recipeFor, recipes, type ChildId, type ParentId, type Recipe } from './breeding'
import { ORIGINS_ON } from './flags'
import { canEncounter, ids, shownName, species, type Game, type Id, type Mon } from './game'

const sprite = (id: ChildId | 'egg') => '<img alt="" class="pixel" src="' + hatchling(id) + '">'
const member = (g: Game, id: ParentId) => g.team.find((m) => m.id === id)
const child = (id: ParentId) => recipes.find((r) => r.id === id)
function name(g: Game, id: ParentId) {
  const m = member(g, id)
  return m ? shownName(m) : (child(id)?.name ?? species[id as Id].name)
}
function art(g: Game, id: ParentId) {
  const r = child(id)
  return r ? sprite(r.id) : portrait(member(g, id) ?? { id: id as Id })
}
export function gardenTabs(g: Game, origins: boolean) {
  return `<div class="book-tabs"><button data-do="garden" aria-pressed="${!origins}">Breeding · ${g.garden.length}/${recipes.length}</button>
    ${ORIGINS_ON ? `<button data-do="origins" aria-pressed="${origins}">Origins</button>` : ''}</div>`
}
function pick(g: Game, id: ParentId) {
  const r = child(id)
  const ready = parentReady(g, id)
  const mon = member(g, id)
  const sleeping = !r && !mon && !canEncounter(g, id as Id)
  const hint = r
    ? r.elements.join(' + ')
    : ready
      ? species[id as Id].element
      : mon
        ? 'Study'
        : sleeping
          ? g.curiosity
            ? 'Not met yet'
            : 'Need 3 species'
          : 'Find'
  const sleepAction = g.curiosity ? 'fieldbook:companions' : 'quest'
  const action = !r && !mon ? 'data-do="' + (sleeping ? sleepAction : 'find:' + id) + '"' : ''
  return `<button class="garden-pick ${ready ? '' : 'waiting'}" data-parent="${id}" ${action} ${ready ? 'aria-pressed="false"' : ''}>
    ${art(g, id)}<strong>${name(g, id)}</strong><small>${hint}</small></button>`
}
export function gardenBook(g: Game) {
  return `
    <div class="nest">
      <div class="pair-slot"></div><b>+</b><div class="pair-slot"></div>
    </div>
    <p id="pair-guide" role="status"></p>
    <div class="garden-grid">${ids.map((id) => pick(g, id)).join('')}</div>
    <div class="garden-heading"><h2>Hatchlings</h2><span>First move +${g.garden.length} damage</span></div>
    <div class="garden-grid hatchlings">${recipes
      .map((r) =>
        g.garden.includes(r.id)
          ? pick(g, r.id)
          : `<button class="garden-pick unhatched" data-clue="${r.id}">${sprite('egg')}<small>${r.elements.length > 2 ? 'Rare egg' : 'Get a hint'}</small></button>`,
      )
      .join('')}</div>
    ${g.garden.length ? '<div class="family-notes"><b>Family notes</b>' + g.garden.map((id) => '<button data-review="' + id + '">' + name(g, id) + '</button>').join('') + '</div>' : ''}
    <p class="garden-help">Parents stay with you. Hatchlings live in the garden and boost your team. Each one remembers the ideas you used to hatch it.</p>`
}
type Actions = { study: (m: Mon) => void; pair: (r: Recipe) => void; tap: () => void }
export function showGarden(frame: HTMLElement, g: Game, actions: Actions) {
  const slots = frame.querySelectorAll<HTMLElement>('.pair-slot')
  const guide = frame.querySelector<HTMLElement>('#pair-guide')!
  let selected: ParentId[] = []
  const parents = frame.querySelectorAll<HTMLButtonElement>('[data-parent]')
  function draw(message?: string) {
    parents.forEach((p) => {
      if (p.hasAttribute('aria-pressed'))
        p.setAttribute('aria-pressed', String(selected.includes(p.dataset.parent as ParentId)))
    })
    slots.forEach((slot, i) => {
      const id = selected[i]
      slot.innerHTML = id ? art(g, id) + name(g, id) : '<i>?</i>Parent ' + (i + 1)
    })
    guide.textContent =
      message ??
      (selected.length === 0
        ? 'Choose two parents. Each wild companion needs one lesson first.'
        : selected.length === 1
          ? 'Choose another parent, or tap the same one to start over.'
          : 'No egg for this pair yet. Try another parent or tap an egg for a hint.')
  }
  for (const p of parents) {
    if (p.dataset.do) continue
    p.onclick = () => {
      actions.tap()
      const id = p.dataset.parent as ParentId
      const m = member(g, id)
      if (m && !m.mastery) return actions.study(m)
      if (child(id) && !recipes.some((r) => r.parents.includes(id))) return actions.pair(child(id)!)
      selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected.slice(-1), id]
      const r = selected.length === 2 && recipeFor(selected[0], selected[1])
      if (r) return actions.pair(r)
      draw()
      guide.scrollIntoView({ block: 'nearest' })
    }
  }
  for (const note of frame.querySelectorAll<HTMLButtonElement>('[data-review]')) {
    note.onclick = () => actions.pair(child(note.dataset.review as ChildId)!)
  }
  for (const hint of frame.querySelectorAll<HTMLButtonElement>('[data-clue]')) {
    hint.onclick = () => {
      actions.tap()
      const r = child(hint.dataset.clue as ChildId)!
      const [a, b] = r.parents
      draw(
        'Pair ' +
          name(g, a) +
          ' with ' +
          name(g, b) +
          (r.elements.length > 2 ? '. Find both in the garden eggs.' : '.'),
      )
      guide.scrollIntoView({ block: 'center' })
    }
  }
  draw()
}
function family(g: Game, r: Recipe, hatched: boolean) {
  const [a, b] = r.parents
  const root = (id: ParentId) => `<span>${art(g, id)}${name(g, id)}</span>`
  return `<div class="nest family">${root(a)}<b>+</b>${root(b)}<b>→</b><span class="baby">${sprite(hatched ? r.id : 'egg')}${hatched ? r.name : 'Egg'}</span></div>
    <div class="traits">${r.elements.map((t) => '<span>' + t + '</span>').join('<i></i>')}</div>`
}
function glucose(units: number) {
  return `<div class="glucose" aria-label="A section of a cellulose chain"><div aria-hidden="true">${'<i></i>'.repeat(units)}</div>Glucose units in a cellulose chain</div>`
}
export function gardenQuestion(g: Game, r: Recipe) {
  return (
    family(g, r, false) +
    (r.id === 'grove' ? glucose(4) : '') +
    `<p>${r.question}</p>
    <div class="hatch-options">${r.choices.map((c, i) => '<button data-hatch="' + i + '">' + c + '</button>').join('')}</div>
    <p class="hatch-hint" role="status"></p>`
  )
}
export function gardenResult(g: Game, r: Recipe) {
  return (
    family(g, r, true) +
    (r.id === 'grove' ? glucose(8) : '') +
    `<p>${r.why}</p>
    <div class="garden-reward">${r.perk} · Total +${g.garden.length}</div>
    ${r.parents
      .map(child)
      .filter((r) => !!r)
      .map(
        (parent) =>
          '<p><b>' +
          parent.name +
          '</b> came from ' +
          parent.parents.map((id) => name(g, id)).join(' and ') +
          '.</p>',
      )
      .join('')}
    ${recipes.some((next) => next.parents.includes(r.id)) ? '<p>' + r.name + ' can become a parent. Look for another hatchling to pair with it.</p>' : ''}`
  )
}
