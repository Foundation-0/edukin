// Only IDs and the current turn travel with the existing save. The flight camera,
// diagrams, graph and audio all have shorter lifetimes than the expedition.
export interface Duel {
  island: number
  hp: number
  wild: number
  round: number
  charge: number
  message: string
}

export type Works = { sails: number; turns: number; tanks: number[]; lights: boolean[] }
export const idleWorks = (): Works => ({
  sails: 0,
  turns: 0,
  tanks: [7, 4, 1],
  lights: [true, false, false, true, false],
})

export interface Sky {
  works: Works
  aboard: boolean
  port: number | null
  solved: number[]
  crew: number[]
  evolved: number[]
  lead: number | null
  duel: Duel | null
}

export const freshSky = (): Sky => ({
  works: idleWorks(),
  aboard: false,
  port: null,
  solved: [],
  crew: [],
  evolved: [],
  lead: null,
  duel: null,
})

export const ports = [0, 1, 2, 3]
export const enemyHp = [42, 45, 48, 72]
export const flightHp = (sky: Sky) => (sky.lead !== null && sky.evolved.includes(sky.lead) ? 38 : 32)

export function restoreSky(raw: Sky, inValleyBattle: boolean): Sky {
  const clean = (ids: number[] | undefined, allowed: number[]) =>
    Array.isArray(ids) ? [...new Set(ids.filter((id) => allowed.includes(id)))] : []
  const sky = freshSky()
  sky.aboard = raw?.aboard === true && !inValleyBattle
  sky.port = raw?.port != null && ports.includes(raw.port) ? raw.port : null
  sky.solved = clean(raw?.solved, ports)
  sky.crew = clean(raw?.crew, sky.solved)
  if (![0, 1, 2].every((i) => sky.crew.includes(i))) {
    sky.solved = sky.solved.filter((i) => i !== 3)
    sky.crew = sky.crew.filter((i) => i !== 3)
  }
  const works = raw?.works
  if (sky.solved.includes(0)) {
    const sails = [2, 3, 4, 6].includes(works?.sails) ? works.sails : 3
    sky.works.sails = sails
    sky.works.turns = 12 / sails
  }
  if (sky.solved.includes(1)) sky.works.tanks = [4, 4, 4]
  if (sky.solved.includes(2)) sky.works.lights = [true, true, false, true, true]
  sky.evolved = clean(raw?.evolved, sky.crew)
  sky.lead = raw?.lead !== null && sky.crew.includes(raw?.lead) ? raw.lead : null
  const b = raw?.duel
  const range = (x: number, min: number, max: number) => Number.isSafeInteger(x) && x >= min && x <= max
  if (
    sky.aboard &&
    b &&
    sky.solved.includes(b.island) &&
    b.island === sky.port &&
    range(b.hp, 1, flightHp(sky)) &&
    range(b.wild, 1, enemyHp[b.island]) &&
    range(b.round, 1, 1000) &&
    range(b.charge, 0, 2) &&
    typeof b.message === 'string' &&
    b.message.length < 180
  ) {
    sky.duel = b
  }
  return sky
}
