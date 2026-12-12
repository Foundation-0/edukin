import type { Game } from './game'

export const starters = ['gravity', 'cloud', 'em', 'iron', 'air', 'fuel', 'heat', 'rock'] as const
export type DiscoveryId = 'star' | 'magnet' | 'spark' | 'fire' | 'melt' | 'magma'
export type OriginId = (typeof starters)[number] | DiscoveryId

export const origins: Record<OriginId, { name: string; concept: string }> = {
  gravity: { name: 'Gravlet', concept: 'Gravity' },
  cloud: { name: 'Nebuff', concept: 'Gas cloud' },
  em: { name: 'Fluxi', concept: 'Electromagnetism' },
  iron: { name: 'Ferrit', concept: 'Iron' },
  air: { name: 'Breezip', concept: 'Air' },
  fuel: { name: 'Kindlit', concept: 'Dry fuel' },
  heat: { name: 'Thermo', concept: 'Heat' },
  rock: { name: 'Craggle', concept: 'Buried rock' },
  star: { name: 'Starbud', concept: 'Protostar' },
  magnet: { name: 'Polara', concept: 'Magnetized iron' },
  spark: { name: 'Zaplet', concept: 'Spark' },
  fire: { name: 'Flickeroot', concept: 'Fire' },
  melt: { name: 'Ferrush', concept: 'Molten iron' },
  magma: { name: 'Magmole', concept: 'Magma' },
}

export type Discovery = {
  id: DiscoveryId
  pair: [OriginId, OriginId]
  question: string
  choices: [string, string, string]
  answer: number
  hint: string
  why: string
}

// List a discovery before any later pair that needs it.
export const discoveries: Discovery[] = [
  {
    id: 'star',
    pair: ['gravity', 'cloud'],
    question: 'Which cloud in space can gravity pull together to start a star?',
    choices: [
      'A thin cloud drifting apart',
      'A cold, dense cloud with enough mass',
      'A cloud blown apart by hot gas',
    ],
    answer: 1,
    hint: 'Gravity pulls inward. Warm gas pushes outward. Look for a cloud where gravity wins.',
    why: 'When gravity overcomes the pressure of the gas, the cloud shrinks. Its center heats up and forms a young star called a protostar.',
  },
  {
    id: 'magnet',
    pair: ['em', 'iron'],
    question: 'What can make tiny magnetic regions in a cool iron bar line up?',
    choices: ['Shining a flashlight on it', 'Putting it in a dark box', 'Applying a strong magnetic field'],
    answer: 2,
    hint: 'Fluxi can make electric fields and magnetic fields. Which one can point tiny magnets the same way?',
    why: 'In a magnetic field, more of the iron’s tiny magnetic regions point the same way. Some iron loses most of that magnetism when the field goes away.',
  },
  {
    id: 'spark',
    pair: ['em', 'air'],
    question: 'Air usually blocks electric current. What could let a spark jump across a gap?',
    choices: ['A strong enough electric field', 'A gentle breeze', 'A steady, weak magnetic field'],
    answer: 0,
    hint: 'A spark needs electric charges to move through the air.',
    why: 'A strong electric field can speed up electrons enough to knock more electrons off air molecules. A burst of current follows that path.',
  },
  {
    id: 'fire',
    pair: ['spark', 'fuel'],
    question: 'Kindlit has dry fuel. Which conditions could let Zaplet start a flame?',
    choices: [
      'Plenty of heat but no oxygen',
      'Oxygen but too little heat',
      'Oxygen and enough heat to ignite the fuel',
    ],
    answer: 2,
    hint: 'Picture a triangle. Fuel, oxygen and heat each make one side.',
    why: 'A spark can supply the heat to start a reaction between fuel and oxygen. Burning releases heat that can keep the reaction going.',
  },
  {
    id: 'melt',
    pair: ['fire', 'iron'],
    question:
      'A furnace heats pure iron at normal pressure. An inert gas keeps oxygen away. When would all the iron be liquid?',
    choices: [
      'When it glows red at 800 °C',
      'When the iron gets above 1,538 °C',
      'As soon as the furnace lights',
    ],
    answer: 1,
    hint: 'Hot metal can glow while it is still solid. Pure iron melts at about 1,538 °C.',
    why: 'The flame supplies heat. Above its melting point the iron is liquid, but it’s still iron. Magma comes from melting rock.',
  },
  {
    id: 'magma',
    pair: ['heat', 'rock'],
    question: 'Imagine heating buried rock at constant pressure. When can magma start to form?',
    choices: [
      'When part of the rock starts to melt',
      'When solid rock cracks without melting',
      'When the rock cools and hardens',
    ],
    answer: 0,
    hint: 'Cracked rock is still solid. Think about what heat can do to the minerals inside it.',
    why: 'Minerals in buried rock can start melting at different temperatures. Even partly melted rock can form magma. When magma erupts at the surface, we call it lava.',
  },
]

export function pairFor(a: OriginId, b: OriginId) {
  return discoveries.find(({ pair: [x, y] }) => (a === x && b === y) || (a === y && b === x))
}

export function earnedOrigins(g: Game): DiscoveryId[] {
  if (!Array.isArray(g.origins)) return []
  const available = new Set<OriginId>(starters)
  for (const d of discoveries) {
    if (g.origins.includes(d.id) && d.pair.every((id) => available.has(id))) available.add(d.id)
  }
  return [...new Set(g.origins.filter((id) => available.has(id) && discoveries.some((d) => d.id === id)))]
}

export const allOrigins = (g: Game) => earnedOrigins(g).length === discoveries.length
export const orbCapacity = (g: Game) => (allOrigins(g) ? 7 : 6)

export function discover(
  g: Game,
  a: OriginId,
  b: OriginId,
  choice: number,
): {
  status: 'invalid' | 'locked' | 'wrong' | 'done' | 'earned'
  message: string
} {
  const d = pairFor(a, b)
  if (!d || !Number.isInteger(choice) || choice < 0 || choice >= d.choices.length)
    return { status: 'invalid', message: 'Choose a pair and a condition.' }
  if (g.battle) return { status: 'locked', message: 'Finish this encounter first.' }
  const available: OriginId[] = [...starters, ...earnedOrigins(g)]
  if (!available.includes(a) || !available.includes(b))
    return { status: 'locked', message: 'Discover both partners first.' }
  if (choice !== d.answer) return { status: 'wrong', message: d.hint }
  if (g.origins.includes(d.id)) return { status: 'done', message: d.why }
  g.origins.push(d.id)
  return { status: 'earned', message: d.why }
}
