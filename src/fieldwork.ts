import type { Game } from './game'
import { projects, type Project } from './projects'

export type Skill = Project['skill']
export const skillNames: Record<Skill, string> = {
  observation: 'Observation',
  testing: 'Fair tests',
  prediction: 'Prediction',
}

export function missingNeeds(g: Game, project: Project) {
  return project.needs.filter(({ id, lesson }) => {
    const partner = g.team.find((m) => m.id === id)
    return !partner || partner.mastery < lesson
  })
}

export function projectState(g: Game, project: Project) {
  if (g.completedProjects.includes(project.id)) return 'done'
  return missingNeeds(g, project).length ? 'locked' : 'ready'
}

export const readyProjects = (g: Game) => projects.filter((p) => projectState(g, p) === 'ready')

// Count the projects themselves so two completions of one task cannot grant two ranks.
export function rank(g: Game, skill: Skill) {
  return projects.filter((p) => p.skill === skill && g.completedProjects.includes(p.id)).length
}

/** How near (world units) an unexamined thing gives its tell with no training: six tiles of 16 units. */
export const BASE_TELL_RANGE = 96
/** Observation ranks and the Beacon keeper job each let the child spot a tell one more tile away (two for the Beacon). */
export const tellRange = (g: Game) =>
  BASE_TELL_RANGE + 16 * rank(g, 'observation') + (g.contracts?.includes('beacon') ? 32 : 0)
export const guard = (g?: Game) => 8 + (g ? rank(g, 'testing') : 0) + (g?.contracts?.includes('mill') ? 2 : 0)
export const berryHealing = (g: Game) =>
  20 + 4 * rank(g, 'prediction') + (g.contracts?.includes('water') ? 4 : 0)

// Old saves have no project list. Recover valid entries independently of damaged ones.
export function earnedProjects(g: Game): string[] {
  if (!Array.isArray(g.completedProjects)) return []
  const eligible = projects.filter((p) => !missingNeeds(g, p).length).map((p) => p.id)
  return [...new Set(g.completedProjects.filter((id) => eligible.includes(id)))]
}
