import type { Game, Mon, Id } from './game'
import { drift, runoff } from './art/experiment-model'

type Path = { label: string; feedback: string; bonus: boolean }
export type ScienceRoute = { goal: string; paths: [Path, Path] }

// Each goal names the outcome of the path at the same index. Reversing
// the objective changes the reward, never the observed result.
type Fork = [goals: [string, string], first: [string, string], second: [string, string]]
const rain = runoff(1)
const day = drift(1)
const forks: Record<Id, Fork[]> = {
  pip: [
    [
      ['Make more sugar in the leaf', 'Pause photosynthesis'],
      ['Sun', 'Light powers sugar making.'],
      ['Dark', 'Photosynthesis stops without light.'],
    ],
    [
      ['Test light alone on twin plants', 'Test water alone on twin plants'],
      ['Vary light', 'Only light changes. Water stays equal.'],
      ['Vary water', 'Only water changes. Light stays equal.'],
    ],
    [
      ['Boost sugar when CO₂ runs short', 'Boost sugar when light runs short'],
      ['Add CO₂', 'Extra CO₂ helps if light is plentiful.'],
      ['More light', 'More light helps if CO₂ is plentiful.'],
    ],
  ],
  ember: [
    [
      ['Warm the spoon handle faster', 'Keep the spoon handle cool longer'],
      ['Metal', 'Heat travels quickly along metal.'],
      ['Wood', 'Heat moves slowly through wood.'],
    ],
    [
      ['Catch rising heat above a heater', 'Stay below the rising warm air'],
      ['Ceiling', 'Warm air rises toward the ceiling.'],
      ['Floor', 'Cooler air moves in near the floor.'],
    ],
    [
      ['Give a space tile more solar energy', 'Shield a space tile from sunlight'],
      ['Sunlight', 'Radiation carries energy across space.'],
      ['Shadow', 'The tile gets no direct sunlight.'],
    ],
  ],
  dew: [
    [
      ['Send more puddle water into the air', 'Keep more liquid in the puddle'],
      ['Warm it', 'More water evaporates into the air.'],
      ['Cool it', 'Evaporation slows in cooler water.'],
    ],
    [
      ['Collect drops from warm, damp air', 'Keep the water in the air as vapor'],
      ['Cold lid', 'Vapor cools and forms liquid drops.'],
      ['Warm lid', 'The vapor stays warm enough to be gas.'],
    ],
    [
      ['Send more rain downhill', 'Soak up more rain'],
      ['Stone', `All ${rain.stone} drops run off smooth stone.`],
      ['Dry soil', `Soil soaks up ${rain.soaked} drops. ${rain.soil} run off.`],
    ],
  ],
  volt: [
    [
      ['Light the lantern', 'Stop the lantern current'],
      ['Close loop', 'Current flows and the bulb lights up.'],
      ['Open loop', 'The gap stops current. The bulb goes out.'],
    ],
    [
      ['Lift cargo with a powered magnet', 'Keep cargo free of magnetic pull'],
      ['Steel clip', 'The magnet lifts the steel clip.'],
      ['Wood bead', 'The wooden bead stays on the ground.'],
    ],
    [
      ['Pull harder at the same current', 'Pull less at the same current'],
      ['12 turns', 'More turns here give a stronger field.'],
      ['6 turns', 'Fewer turns give a weaker field.'],
    ],
  ],
  stone: [
    [
      ['Form igneous rock from lava', 'Keep lava flowing'],
      ['Cool lava', 'Lava hardens into igneous rock.'],
      ['Keep hot', 'The lava stays molten and flows.'],
    ],
    [
      ['Turn sand into sandstone', 'Keep sand grains loose'],
      ['Pack + bind', 'Minerals bind packed grains into rock.'],
      ['Scatter', 'The grains stay separate.'],
    ],
    [
      ['Turn solid limestone into marble', 'Break limestone into loose grains'],
      ['Heat + press', 'Crystals change without melting.'],
      ['Grind', 'Grinding breaks rock into grains.'],
    ],
  ],
  luna: [
    [
      ['Take the clock that gains time', 'Take the clock that falls behind'],
      ['Peak', 'The higher clock ticks a bit faster.'],
      ['Valley', 'The lower clock ticks a bit slower.'],
    ],
    [
      ['Speed alone · count less time', 'Speed alone · count more time'],
      ['Fast jet', 'The hangar sees the jet clock run slow.'],
      ['Hangar', 'More time passes on the hangar clock.'],
    ],
    [
      ['Cancel a GPS clock’s daily drift', 'Double a GPS clock’s daily drift'],
      [`−${day.gain - day.loss} µs`, 'Subtracting the daily gain fixes drift.'],
      [`+${day.gain - day.loss} µs`, 'Adding the gain puts GPS further ahead.'],
    ],
  ],
}

export function scienceRoute(id: Id, mastery: number, turn: number): ScienceRoute | null {
  const count = Math.min(Math.floor(mastery), forks[id].length)
  if (!(count > 0)) return null
  // Battle turns start at one. Revisit the newest lesson first, then
  // earlier ones. Swap sides independently of the goal on later rounds.
  const step = Math.max(0, Math.floor(turn) - 1)
  const index = count - 1 - (step % count)
  const round = Math.floor(step / count)
  const [goals, first, second] = forks[id][index]
  const target = round % 2
  const paths: ScienceRoute['paths'] = [
    { label: first[0], feedback: first[1], bonus: target === 0 },
    { label: second[0], feedback: second[1], bonus: target === 1 },
  ]
  const offset = Object.keys(forks).indexOf(id)
  if ((offset + index + Math.floor(round / 2)) % 2) paths.reverse()
  return { goal: goals[target], paths }
}

// Each learned lesson has two opposite applications. Feed unseen goals
// back into short encounters, even if the previous duel ended in one turn.
export function practiceRoute(g: Game, m: Mon, turn: number) {
  const n = m.mastery
  if (!n) return null
  const offset = (turn - 1) % (2 * n)
  const cycle = Math.floor((turn - 1) / (2 * n))
  const keyAt = (pos: number) => m.id + (n - (pos % n)) + '-' + Math.floor(pos / n)
  const order = Array.from({ length: 2 * n }, (_, i) => (offset + i) % (2 * n))
  const position = order.find((pos) => !g.applied?.includes(keyAt(pos))) ?? offset
  return { key: keyAt(position), route: scienceRoute(m.id, n, cycle * 2 * n + position + 1)! }
}

export function restorePractice(g: Game): string[] {
  if (!Array.isArray(g.applied)) return []
  const found = new Set(g.applied)
  return g.team
    .flatMap((m) =>
      Array.from({ length: m.mastery }, (_, i) => [m.id + (i + 1) + '-0', m.id + (i + 1) + '-1']).flat(),
    )
    .filter((key) => found.has(key))
}
