import type { Id } from './game'

export type Skill = 'observation' | 'testing' | 'prediction'

type Need = { id: Id; lesson: number }

export type Project = {
  id: string
  title: string
  skill: Skill
  needs: [Need, Need]
  story: string
  outcome: string
  steps: {
    question: string
    choices: string[]
    answer: number
    hint: string
    why: string
  }[]
}

export const projects: Project[] = [
  {
    id: 'nursery',
    title: 'Sunbeam Nursery',
    skill: 'observation',
    needs: [
      { id: 'pip', lesson: 1 },
      { id: 'ember', lesson: 1 },
    ],
    story:
      'The valley gardeners have a tray of young beans. Give the leaves light and slow the heat coming up from the warm stone shelf.',
    outcome: 'The beans catch the sun on a wooden stand that slows the heat from below.',
    steps: [
      {
        question: 'The beans have water and air. Where on the shelf can their leaves make sugar?',
        choices: ['Inside a dark box', 'Beneath a sunny skylight', 'Inside a closed cupboard'],
        answer: 1,
        hint: 'Look for a spot where light reaches the leaves.',
        why: 'Light through the skylight gives the leaves energy to make sugars from water and carbon dioxide.',
      },
      {
        question:
          'The metal stand warmed faster than the wooden one. How can you slow heat reaching the tray?',
        choices: ['Use the wooden stand', 'Use the metal stand', 'Rest the tray right on the stone'],
        answer: 0,
        hint: 'Think about which spoon handle stayed cool longer in warm soup.',
        why: 'Heat travels through wood more slowly than through metal. The wood also keeps the tray off the warm stone.',
      },
    ],
  },
  {
    id: 'mist',
    title: 'Mist Catcher',
    skill: 'prediction',
    needs: [
      { id: 'ember', lesson: 2 },
      { id: 'dew', lesson: 2 },
    ],
    story:
      'A warm spring fills the air with water vapor. Use a sloping glass roof to collect drops for the moss garden.',
    outcome: 'Drops run down the glass and fall into the moss garden cup.',
    steps: [
      {
        question: 'On a still morning, where will the warm, damp air carry water vapor first?',
        choices: ['Down into a nearby hollow', 'Across the path at ground level', 'Up above the spring'],
        answer: 2,
        hint: 'Picture warm air moving through the cooler air around it.',
        why: 'The warm air rises and carries water vapor with it. The roof belongs over the spring.',
      },
      {
        question: 'The vapor reaches the glass. How can you turn some of it into drops?',
        choices: [
          'Warm the glass above air temperature',
          'Chill the glass',
          'Keep the glass as warm as the air',
        ],
        answer: 1,
        hint: 'Remember what happened under the cold lid of the jar.',
        why: 'The chilled glass cools the damp air next to it. When it cools enough, water vapor turns into liquid drops.',
      },
    ],
  },
  {
    id: 'lift',
    title: 'Harvest Lift',
    skill: 'testing',
    needs: [
      { id: 'pip', lesson: 2 },
      { id: 'volt', lesson: 2 },
    ],
    story:
      'The seed store has a tiny crane with an iron bar wrapped in wire. Test whether turning on the current helps it lift seed packets.',
    outcome: 'With the current on, the crane picks up a clipped packet. With it off, the packet stays put.',
    steps: [
      {
        question: 'The crane needs something to pull on. What should you fasten to every paper packet?',
        choices: ['A steel clip', 'A wooden bead', 'A glass button'],
        answer: 0,
        hint: 'Which material did the iron bar attract when current flowed?',
        why: 'Current in the coil makes the bar act like a magnet. It can pull on the steel clip attached to the packet.',
      },
      {
        question: 'Try the crane once with current off and once with it on. Which pair of trials is fair?',
        choices: [
          'Use a lighter packet the second time',
          'Move the crane closer the second time',
          'Use the same packet at the same distance',
        ],
        answer: 2,
        hint: 'If the second lift is easier, could anything besides the current explain it?',
        why: 'Keeping the packet and distance the same lets you trace a change in the lift to the current.',
      },
    ],
  },
  {
    id: 'ridge',
    title: 'Lost Labels',
    skill: 'observation',
    needs: [
      { id: 'stone', lesson: 1 },
      { id: 'luna', lesson: 1 },
    ],
    story:
      'Two museum boxes lost their labels. Each holds a rock and a clock record from its station. Find the sample from the old lava flow on the peak.',
    outcome: 'The museum can display the blue box with its new label, “Igneous rock from the peak.”',
    steps: [
      {
        question:
          'Twin atomic clocks at the peak and its foot started together. Blue gained a tiny lead over gold. Which box came from the peak?',
        choices: ['The gold box', 'The blue box', 'Either box is equally likely'],
        answer: 1,
        hint: 'Which clock would count a little more time while staying at its station?',
        why: 'The clock higher up ticks a tiny bit faster. The lead in the blue record places that box on the peak.',
      },
      {
        question:
          'The peak station took its sample where lava cooled and hardened. Which label fits that rock?',
        choices: ['Sedimentary', 'Metamorphic', 'Igneous'],
        answer: 2,
        hint: 'The rock began as a hot liquid. Look for the rock type that forms from a melt.',
        why: 'Lava is melted rock. When it cools and turns solid, it forms igneous rock.',
      },
    ],
  },
  {
    id: 'rain',
    title: 'Fossil Trail',
    skill: 'prediction',
    needs: [
      { id: 'stone', lesson: 2 },
      { id: 'dew', lesson: 3 },
    ],
    story:
      'The fossil camp needs rainwater. Its map marks a sandstone trail beside a trail of deep, dry soil. Find the sandstone and place one rain barrel.',
    outcome: 'Water streams off the paved sandstone trail into the camp barrel.',
    steps: [
      {
        question: 'Which trail sample shows how the sandstone formed?',
        choices: [
          'Loose soil with roots',
          'Rock made from cooled lava',
          'Sand grains packed and glued together',
        ],
        answer: 2,
        hint: 'Look for grains that were buried and pressed into solid rock.',
        why: 'Buried sand grains can get squeezed and cemented together. The result is sandstone, a sedimentary rock.',
      },
      {
        question:
          'The sandstone is sealed against water. With equal rain on both slopes, where can you catch more runoff?',
        choices: ['Below the sandstone', 'Below the dry soil', 'Either spot will catch the same amount'],
        answer: 0,
        hint: 'Some rain can soak into one trail before it reaches the bottom.',
        why: 'The dry soil takes in some water. More rain travels over the sealed stone to the barrel.',
      },
    ],
  },
  {
    id: 'beacon',
    title: 'Summit Signals',
    skill: 'testing',
    needs: [
      { id: 'volt', lesson: 1 },
      { id: 'luna', lesson: 2 },
    ],
    story:
      'At the summit track, two atomic clocks each flash a lantern as they tick. Build a fair test of how speed affects the time they count.',
    outcome: 'Back at the station, the fast cart’s clock has counted a tiny bit less time than its twin.',
    steps: [
      {
        question:
          'One lantern stays dark. Its clock closes a switch each tick, but a wire is loose. What will let it flash?',
        choices: [
          'Reconnect the wire to complete the loop',
          'Leave the wire loose and add a bulb',
          'Leave the switch open',
        ],
        answer: 0,
        hint: 'Trace a path from the battery through the bulb and back when the switch closes.',
        why: 'With the wire in place, each tick closes the loop. Current flows through the bulb and it flashes.',
      },
      {
        question:
          'Start both clocks together. One stays at the station. Which round trip tests speed alone for the other clock?',
        choices: [
          'Race down to the valley and back',
          'Race along the level track and back',
          'Climb to a higher ridge and back',
        ],
        answer: 1,
        hint: 'Height can change how fast a clock ticks too. Keep it the same for both clocks.',
        why: 'The level track keeps height fixed. From the station, the moving clock ticks a tiny bit slower while the cart races along.',
      },
    ],
  },
]
