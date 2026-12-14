import type { Game, Id } from './game'
import { lessons } from './lessons'
import { projects } from './projects'
import { recipes } from './breeding'
import { discoveries } from './origin-rules'
import { ports } from './sky/state'
import { livingMarks } from './living/patterns'

export const jobIds = ['grower', 'water', 'mill', 'beacon'] as const
export type JobId = (typeof jobIds)[number]

export const jobNeeds: Record<JobId, string[]> = {
  grower: ['pip1', 'beans'],
  water: ['dew1', 'sky1'],
  mill: ['volt1', 'sky0'],
  beacon: ['work-grower', 'work-water', 'work-mill', 'sky3'],
}

// A level records a distinct accomplishment. Job eligibility is a consequence
// of these same accomplishments, so only doing the work earns another level.
export function evidence(g: Game) {
  const marks = new Set<string>()
  for (const m of g.team) {
    lessons[m.id].forEach((_, i) => {
      if (m.mastery > i) marks.add(m.id + (i + 1))
    })
  }
  for (const p of projects) if (g.completedProjects.includes(p.id)) marks.add('field-' + p.id)
  for (const r of recipes) if (g.garden.includes(r.id)) marks.add(r.id)
  for (const d of discoveries) if (g.origins.includes(d.id)) marks.add(d.id)
  for (const i of ports) if (g.sky?.solved.includes(i)) marks.add('sky' + i)
  if (g.beds?.fairTest) marks.add('beans')
  for (const job of jobIds) if (g.contracts?.includes(job)) marks.add('work-' + job)
  return marks
}

export function qualified(g: Game, job: JobId): boolean {
  const marks = evidence(g)
  return jobNeeds[job].every((id) => marks.has(id))
}

// Field discoveries (instruments, patterns found, living things named) have no node in the
// skill tree, so they are counted apart and raise the level more slowly than lessons do.
export const LIVING_PER_LEVEL = 5
export const livingCount = (g: Game) => new Set(livingMarks(g)).size
export const level = (g: Game) => 1 + evidence(g).size + Math.floor(livingCount(g) / LIVING_PER_LEVEL)

// These examples connect game actions to MetaMap skills. They describe
// practice opportunities, never a skill score or a professional credential.
export type Practice = [skill: string, career: string, idea: string]
export const paths: Record<Id, Practice[]> = {
  pip: [
    [
      'biology',
      'Botanist',
      'Draw a leaf. Add arrows for the light, water and carbon dioxide it uses to make sugar.',
    ],
    [
      'scientific_method',
      'Plant scientist',
      'Plan a test with two matching seedlings. List everything you would keep the same except the light.',
    ],
    [
      'systems_thinking',
      'Greenhouse manager',
      'Graph the sugar made in each light setting. Where does more light stop helping? Try extra carbon dioxide in the bean beds.',
    ],
  ],
  dew: [
    [
      'earth_atmospheric',
      'Weather observer',
      'Mark a puddle’s edge in chalk. Predict where the edge will be in an hour, then check.',
    ],
    [
      'physics',
      'Meteorologist',
      'Set a cold cup beside one at room temperature. Where do drops form first? Explain where that water came from.',
    ],
    [
      'ecology',
      'Watershed scientist',
      'Sketch your street after rain. Mark places where water runs off and where it soaks in.',
    ],
  ],
  volt: [
    [
      'electronics_circuits',
      'Electronics technician',
      'Draw a battery, a switch and a bulb. Trace the path back to the battery. Where can you break the loop?',
    ],
    [
      'physics',
      'Electrical engineer',
      'Use a circuit simulator to switch a coil on and off. Predict when the iron core will attract a clip.',
    ],
    [
      'measurement_precision',
      'Test engineer',
      'Design a table for comparing coils at the same current. Record turns and lifting force in separate columns.',
    ],
  ],
  ember: [
    [
      'materials_science',
      'Materials technician',
      'Compare a wooden spoon and a metal one in the same lukewarm water. Which handle warms first?',
    ],
    [
      'physics',
      'Building engineer',
      'Sketch where warm air might collect in a tall room. Pick two spots to compare with a thermometer.',
    ],
    [
      'energy_systems',
      'Solar designer',
      'Put matching sheets of paper in sun and shade. Compare their temperatures after five minutes.',
    ],
  ],
  stone: [
    [
      'earth_atmospheric',
      'Geologist',
      'Look up photos of granite and basalt. Compare the size of their crystals and investigate how fast each cooled.',
    ],
    [
      'observation',
      'Museum technician',
      'Draw a close view of a sandstone photo. Mark boundaries between grains and places where cement holds them together.',
    ],
    [
      'materials_science',
      'Petrologist',
      'Compare photos of marble and limestone. Look for interlocking crystals and traces of shells.',
    ],
  ],
  luna: [
    [
      'physics',
      'Timekeeping scientist',
      'Draw a mountain with a clock at each end of a trail. Predict which clock gains time and explain why.',
    ],
    [
      'research_retrieval',
      'Physics researcher',
      'Find an account of atomic clocks flown on planes. Which effects did the researchers have to separate?',
    ],
    [
      'systems_thinking',
      'Satellite engineer',
      'Draw two arrows for the effects of speed and gravity on a GPS clock. Explain why a receiver needs a correction.',
    ],
  ],
}

export const trades: Record<JobId, Practice> = {
  grower: [
    'gardening_agriculture',
    'Greenhouse technician',
    'Keep a weekly log of light and leaf counts for two matching plants. Show a gardener which conditions you held steady.',
  ],
  water: [
    'process_engineering',
    'Water systems operator',
    'Model three tanks with cups. Mark their levels before and after each pour. Can you balance them in fewer pours?',
  ],
  mill: [
    'mechanical_engineering',
    'Mechanical technician',
    'Build a paper wheel. Mark one blade and count turns in ten seconds. Try a different blade angle at the same fan speed.',
  ],
  beacon: [
    'control_systems',
    'Control systems engineer',
    'Build a spreadsheet that turns pump cycles into tank levels and lights. Test what happens if one tank starts half full.',
  ],
}

export const fieldIdeas: Record<string, Practice> = {
  nursery: [
    'gardening_agriculture',
    'Nursery grower',
    'Design a seed tray stand. Label where light enters and how you would slow heat from below.',
  ],
  mist: [
    'industrial_design',
    'Product designer',
    'Sketch a fog collector. Show how droplets reach a cup. Try two slopes with drops of water on a tray.',
  ],
  lift: [
    'scientific_method',
    'Test engineer',
    'Plan a lifting trial using equal paper packets. Explain why changing both distance and weight would hide the cause.',
  ],
  ridge: [
    'research_retrieval',
    'Museum curator',
    'Write a museum label for a volcanic rock. Include its source and one clue that supports the identification.',
  ],
  rain: [
    'earth_atmospheric',
    'Paleontologist',
    'Press a leaf into soft clay. Draw which features survive as an impression. Which details are missing?',
  ],
  beacon: [
    'electronics_circuits',
    'Signal technician',
    'Draw a timing chart for two blinking lights. Mark what changes when one switch opens.',
  ],
}

export const skyIdeas: Practice[] = [
  [
    'arithmetic',
    'Pump technician',
    'Make a table of all the whole numbers of scoops and turns that lift twelve drops.',
  ],
  [
    'measurement_precision',
    'Water technician',
    'Split twelve counters into three cups. Find two different ways to reach the same share.',
  ],
  [
    'geometry',
    'Lighting designer',
    'Draw five lamps. How many different patterns stay the same in a mirror? Check by folding the paper.',
  ],
  [
    'systems_thinking',
    'Systems engineer',
    'Draw a flowchart from the pump to the lamps. Mark the first place a missing scoop changes the result.',
  ],
]
