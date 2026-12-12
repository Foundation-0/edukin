import { projects, type Project } from './projects'
import type { Point } from './land'

// The ground pins and journal routes share one position for each project.
const locations: Record<string, Point> = {
  nursery: { x: -148, y: 19 },
  mist: { x: 344, y: 59 },
  lift: { x: -38, y: 279 },
  ridge: { x: -176, y: -272 },
  rain: { x: -422, y: 20 },
  beacon: { x: 310, y: -299 },
}
export type Site = Point & { id: 'site'; project: Project }
export const sites: Site[] = projects.map((project) => ({ ...locations[project.id], id: 'site', project }))
