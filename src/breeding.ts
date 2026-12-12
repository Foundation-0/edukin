import type { Game, Id } from './game'

export type ChildId = 'sunpetal' | 'bloom' | 'lava' | 'pulse' | 'grove'
export type ParentId = Id | ChildId
export type Recipe = {
  id: ChildId
  name: string
  parents: [ParentId, ParentId]
  elements: string[]
  question: string
  choices: [string, string, string]
  answer: number
  hint: string
  why: string
  perk: string
}

const perk = '+1 damage to every companion’s first move'

// Keep parents before their children so a save can be checked one generation at a time.
export const recipes: Recipe[] = [
  {
    id: 'sunpetal',
    name: 'Sunflare',
    parents: ['pip', 'ember'],
    elements: ['Leaf', 'Fire'],
    question:
      'Two seedlings have water and air. One gets sunlight. The other stays just as warm in the dark. Which can make sugar by photosynthesis?',
    choices: ['Both seedlings', 'Only the warm one in the dark', 'Only the one in sunlight'],
    answer: 2,
    hint: 'What do leaves get from sunlight that a warm room alone cannot give them?',
    why: 'Sunlight brings both light and warmth. Leaves need light energy to make sugar from water and carbon dioxide.',
    perk,
  },
  {
    id: 'bloom',
    name: 'Dewbud',
    parents: ['pip', 'dew'],
    elements: ['Leaf', 'Water'],
    question: 'A seedling has light and air. Which path lets rain reach its roots in the soil?',
    choices: ['Run off down a stone path', 'Soak into the soil', 'Evaporate from a puddle'],
    answer: 1,
    hint: 'Look for the path that takes water underground.',
    why: 'Rain can seep into soil. Roots take up water that leaves use to make sugar in sunlight.',
    perk,
  },
  {
    id: 'lava',
    name: 'Magmite',
    parents: ['ember', 'stone'],
    elements: ['Fire', 'Rock'],
    question: 'A ribbon of lava flows into cool air. What happens as it loses enough heat?',
    choices: ['It hardens into igneous rock', 'It melts even more', 'It turns into sandstone'],
    answer: 0,
    hint: 'Lava is already melted. Think about what cooling does to a liquid.',
    why: 'Lava loses heat and hardens into igneous rock. Sandstone forms from grains of sand.',
    perk,
  },
  {
    id: 'pulse',
    name: 'Tickwing',
    parents: ['volt', 'luna'],
    elements: ['Spark', 'Cosmic'],
    question:
      'Two clocks flash a bulb every tick. The higher clock ticks faster. What if its bulb circuit opens?',
    choices: ['It flashes faster', 'It flashes more slowly', 'It stops flashing'],
    answer: 2,
    hint: 'Can current reach the bulb and get back to the battery across a gap?',
    why: 'A higher clock on Earth ticks a little faster, but its bulb needs a complete circuit to flash.',
    perk,
  },
  {
    id: 'grove',
    name: 'Caldera',
    parents: ['bloom', 'lava'],
    elements: ['Leaf', 'Water', 'Fire', 'Rock'],
    question:
      'Cellulose helps plant cell walls stay strong. It’s a chain of glucose units. How can a sprout in Caldera’s garden make a longer chain?',
    choices: ['Pile loose glucose nearby', 'Link more glucose units to the chain', 'Cut the chain in half'],
    answer: 1,
    hint: 'Think of each glucose unit as a bead. What makes a string of beads longer?',
    why: 'The plant joins glucose units with chemical bonds to build cellulose. Making a polymer this way is called polymerization.',
    perk,
  },
]

export function parentReady(g: Game, id: ParentId) {
  return g.team.some((m) => m.id === id && m.mastery >= 1) || g.garden.some((child) => child === id)
}

export function recipeFor(a: ParentId, b: ParentId) {
  return recipes.find(({ parents: [x, y] }) => (a === x && b === y) || (a === y && b === x))
}

export function hatch(
  g: Game,
  a: ParentId,
  b: ParentId,
  choice: number,
): { status: 'invalid' | 'locked' | 'wrong' | 'done' | 'earned'; message: string } {
  const recipe = recipeFor(a, b)
  if (!recipe) return { status: 'invalid', message: 'These two have no recipe yet.' }
  if (g.battle) return { status: 'locked', message: 'Finish the encounter first.' }
  if (g.garden.includes(recipe.id)) return { status: 'done', message: recipe.name + ' already lives here.' }
  if (!parentReady(g, a) || !parentReady(g, b))
    return { status: 'locked', message: 'Both parents need to be ready first.' }
  if (!Number.isInteger(choice) || choice < 0 || choice >= recipe.choices.length)
    return { status: 'invalid', message: 'Choose a prediction.' }
  if (choice !== recipe.answer) return { status: 'wrong', message: recipe.hint }
  g.garden.push(recipe.id)
  return { status: 'earned', message: recipe.name + ' hatched! ' + recipe.why }
}

export function earnedGarden(g: Game): ChildId[] {
  if (!Array.isArray(g.garden)) return []
  const garden: ChildId[] = []
  const checked = { ...g, garden }
  for (const recipe of recipes) {
    if (g.garden.includes(recipe.id) && recipe.parents.every((id) => parentReady(checked, id)))
      garden.push(recipe.id)
  }
  // Preserve the player's hatch order, even when a save lists children before parents.
  return [...new Set(g.garden.filter((id) => garden.includes(id)))]
}
