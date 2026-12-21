import { ALPHA, ORIGINS_ON } from './flags'
import './connections.css'
import { portraitSrc } from './art/icons'
import { hatchling } from './art/hatchlings'
import { originArt } from './art/origin-art'
import { worksite } from './art/worksites'
import { skyBeast } from './art/sky-beasts'
import {
  buildEdumonGraphBundle,
  hydrateFromEdumonSave,
  edumonLessonActivityId,
  edumonBreedingHyperEdgeId,
  edumonFieldworkHyperEdgeId,
  edumonOriginHyperEdgeId,
} from './backend/edumon-bridge'
import { UnifiedConceptGraph } from './backend/graph'
import { recipes } from './breeding'
import { canEncounter, howToMeet, ids, shownName, species, type Game } from './game'
import { forward } from './hud'
import { lessons } from './lessons'
import { discoveries, origins, starters } from './origin-rules'
import { projects } from './projects'
import { islands } from './sky/encounter'
import { insights, learningGraph } from './sky/learning'

// A branch describes one playable step. Progress always comes from the save.
type Branch = {
  name: string
  idea: string
  image: () => string
  step?: string
  status: string
  ready: boolean
  note: string
  action: string
  label: string
}
type Page = {
  title: string
  image: () => string
  note: string
  done: boolean
  action: string
  label: string
  branches: Branch[]
}

let valley: UnifiedConceptGraph | undefined

function book(g: Game) {
  const graph = (valley ??= UnifiedConceptGraph.fromBundle(buildEdumonGraphBundle()))
  const { summary, appliedActivityIds } = hydrateFromEdumonSave(g, { graph })
  const activities = new Set(appliedActivityIds)
  const sources = (edge: string): Branch[] =>
    graph.getHyperEdge(edge)!.sources.map((source) => {
      const ref = graph.getPortal(source)!.edumonRef!
      const id = ids.find((id) => id === ref.companionId)
      if (id) {
        // Garden parents need the first lesson. Fieldwork specifies a lesson per partner.
        const index = ref.lessonIndex ?? 0
        const m = g.team.find((m) => m.id === id)
        const name = m ? shownName(m) : species[id].name
        const ready = activities.has(edumonLessonActivityId(id, index))
        const lesson = lessons[id][index]
        const next = Math.min(m?.mastery ?? 0, index)
        const available = canEncounter(g, id)
        const unmet = !m && !!g.curiosity
        return {
          name,
          ready,
          idea: lesson.title,
          image: () => portraitSrc(m ?? { id }),
          step: m && !ready ? `Learn ${lessons[id][next].title} with ${name}.` : undefined,
          status: ready ? 'Learned' : !m ? 'Wild' : 'Study',
          note: unmet
            ? howToMeet(g, id)
            : !available
            ? 'Gather three companions to meet Horolune on Starfall Ridge.'
            : !m
              ? `Meet ${name} to study ${lesson.title} together.`
              : next < index
                ? `Study ${lessons[id][next].title} with ${name} on the way to ${lesson.title}.`
                : `${name} says, “${ready ? lesson.why : lesson.clue}”`,
          action: m ? `study:${id}:${next}:connections` : unmet ? 'fieldbook:companions' : available ? 'find:' + id : 'map',
          label: m
            ? (ready ? 'Review with ' : 'Study with ') + name
            : unmet
              ? 'Open the field book'
              : available
                ? 'Find ' + name
                : 'Open the map',
        }
      }
      if (ref.childId) {
        const r = recipes.find((r) => r.id === ref.childId)!
        const ready = summary.hatchedGardenIds.includes(r.id)
        return {
          name: r.name,
          ready,
          idea: r.elements.join(' + '),
          image: () => hatchling(ready ? r.id : 'egg'),
          status: ready ? 'Hatched' : 'Egg',
          note: ready ? r.why : `Hatch ${r.name} first. Follow its family back to the two parents.`,
          action: 'page:' + recipes.indexOf(r),
          label: 'See ' + r.name + '’s parents',
        }
      }
      const origin = [...starters, ...discoveries.map((d) => d.id)].find((o) => o === ref.originId)!
      const d = discoveries.find((d) => d.id === origin)
      const ready = !d || summary.discoveredOriginIds.includes(d.id)
      return {
        name: origins[origin].name,
        ready,
        idea: origins[origin].concept,
        image: () => originArt(origin),
        status: !d ? 'Starter' : ready ? 'Found' : 'Missing',
        note: !d
          ? 'Pick ' + origins[origin].name + ' as a partner in Origins.'
          : ready
            ? d.why
            : 'Find ' + origins[origin].name + ' first to make this pair.',
        action: d ? 'page:' + discoveries.indexOf(d) : 'origins',
        label: d ? 'Trace ' + origins[origin].name : OPEN_ORIGINS,
      }
    })

  const fieldwork = projects.map((p) => {
    const done = summary.completedProjectIds.includes(p.id)
    return {
      title: p.title,
      done,
      image: () => worksite(p.id, done ? 2 : 0),
      note: done ? p.outcome : p.story,
      action: 'project:' + p.id,
      label: done ? 'Review field notes' : 'Open project',
      branches: sources(edumonFieldworkHyperEdgeId(p.id)),
    }
  })
  const garden = recipes.map((r) => {
    const done = summary.hatchedGardenIds.includes(r.id)
    return {
      title: r.name,
      done,
      image: () => hatchling(done ? r.id : 'egg'),
      note: done ? r.why : r.question,
      action: 'garden',
      label: ALPHA ? '' : 'Open Breeding Garden',
      branches: sources(edumonBreedingHyperEdgeId(r.id)),
    }
  })
  const beginnings = discoveries.map((d) => {
    const done = summary.discoveredOriginIds.includes(d.id)
    return {
      title: origins[d.id].concept,
      done,
      image: () => originArt(d.id),
      note: done ? d.why : d.question,
      action: 'origins',
      label: OPEN_ORIGINS,
      branches: sources(edumonOriginHyperEdgeId(d.id)),
    }
  })
  const crew = g.sky?.crew ?? []
  const beast = (i: number) => {
    let image: string | undefined
    return () => (image ??= skyBeast(i, !!g.sky?.evolved.includes(i), 0).toDataURL())
  }
  const sky: Page = {
    title: islands[3].name,
    done: crew.includes(3),
    image: beast(3),
    note: g.sky?.solved.includes(3)
      ? insights[3].fact
      : 'Bring three guardians to Stormcrown. Their windmill, pools and lanterns work together to light the beacon.',
    action: 'sky',
    label: 'Set sail for Skybound',
    branches: learningGraph.getHyperEdge('sky.stormcrown')!.sources.map((source, i) => {
      const island = islands[i]
      const ready = crew.includes(i)
      const solved = g.sky?.solved.includes(i)
      return {
        name: g.sky?.evolved.includes(i) ? island.form : island.species,
        idea: learningGraph.getNode(source)!.title,
        image: beast(i),
        ready,
        status: ready ? 'Aboard' : solved ? 'Repaired' : 'Explore',
        note:
          island.name +
          ' · ' +
          (solved ? insights[i].fact : island.clue + '. ' + insights[i].hint) +
          (solved && !ready ? ' Ring the skybell in battle to invite this guardian aboard.' : ''),
        action: 'sky',
        label: 'Set sail for Skybound',
      }
    }),
  }
  return [
    { name: 'Fieldwork', pages: fieldwork },
    { name: 'Garden', pages: garden },
    { name: 'Origins', pages: beginnings },
    { name: 'Skybound', pages: [sky] },
  ]
}

// Return from study to the exact pair that sent the player there. This is UI state only.
const bookmarks = new WeakMap<Game, { chapter: number; page: number }>()

/** Origins is off, and the alpha hides the Breeding Garden too: without them there is nothing to open, so no button. */
const OPEN_ORIGINS = ORIGINS_ON ? 'Open Origins' : ALPHA ? '' : 'Open Garden'

export function renderCollection(root: HTMLElement, g: Game) {
  const chapters = book(g)
  let chapter = 0,
    page = 0,
    selected = -1

  function start(index: number) {
    chapter = index
    const pages = chapters[chapter].pages
    // Prefer a pair that's ready to play, then an unfinished pair with a known partner.
    const score = (p: Page) =>
      p.done ? -1 : p.branches.reduce((sum, b) => sum + (b.ready ? 3 : b.step ? 1 : 0), 0)
    page = pages.reduce((best, p, i) => (score(p) > score(pages[best]) ? i : best), 0)
  }

  function draw(focus?: string) {
    const { pages } = chapters[chapter]
    const p = pages[page]
    const b = p.branches[selected]
    const next = p.branches.find((x) => x.step) ?? p.branches.find((x) => !x.ready)
    const action = b ?? next ?? p
    const picture = (src: string) => `<img class="pixel" alt="" src="${src}">`
    const turn = (by: number, label: string) =>
      `<button aria-label="${label}" data-link="turn:${by}">${forward}</button>`
    root.innerHTML = `
      <div class="lc-tabs">${chapters
        .map(
          ({ name, pages }, i) =>
            `<button data-link="chapter:${i}" aria-pressed="${i === chapter}">${name}
          <small>${i === 3 ? (g.sky?.crew.length ?? 0) + '/4' : pages.filter((p) => p.done).length + '/' + pages.length}</small>
        </button>`,
        )
        .join('')}</div>
      <div class="lc-map">
        <div class="lc-top">
          ${pages.length > 1 ? turn(-1, 'Previous connection') : ''}
          <button class="lc-goal" data-link="select:-1" aria-pressed="${!b}">
            ${picture(p.image())}
            <strong>${p.title}</strong>
            <small>${pages.length > 1 ? `${page + 1} / ${pages.length} · ` : ''}${p.done ? 'Complete' : next ? 'Choose a partner' : 'Ready to try'}</small>
          </button>
          ${pages.length > 1 ? turn(1, 'Next connection') : ''}
        </div>
        <div class="lc-branches">
          ${p.branches
            .map(
              (x, i) => `<button data-link="select:${i}" aria-pressed="${i === selected}">
            <span>${picture(x.image())}</span>
            <strong>${x.name}</strong>${x.idea}<small>${x.ready ? '✓ ' : ''}${x.status}</small>
          </button>`,
            )
            .join('')}
        </div>
      </div>
      <div class="lc-note" role="status"><span>${(b ?? p).note}</span>
        ${!b && next ? `<p>${next.step ?? next.note}</p>` : ''}
      </div>
      ${action.label ? `<button class="action" data-${action.action.startsWith('page:') ? 'link' : 'do'}="${action.action}">${action.label}</button>` : ''}
      ${ALPHA ? '' : `<button class="lc-footer" data-do="skills">Explore your skill tree ${forward}</button>`}`
    if (focus) root.querySelector<HTMLElement>(`[data-link="${focus}"]`)?.focus({ preventScroll: true })
  }
  root.onclick = (event) => {
    const target = event.target as Element
    if (target.closest('[data-do^="study:"]')) bookmarks.set(g, { chapter, page })
    const cmd = target.closest<HTMLElement>('[data-link]')?.dataset.link
    if (!cmd) return
    const [key, n] = cmd.split(':')
    selected = key === 'select' && selected !== +n ? +n : -1
    const length = chapters[chapter].pages.length
    if (key === 'chapter') start(+n)
    if (key === 'turn') page = (page + +n + length) % length
    if (key === 'page') page = +n
    draw(key === 'page' ? 'select:-1' : cmd)
    if (key === 'page') root.scrollTop = 0
  }
  const bookmark = bookmarks.get(g)
  if (bookmark) {
    chapter = bookmark.chapter
    page = bookmark.page
    bookmarks.delete(g)
  } else start(0)
  draw()
}
