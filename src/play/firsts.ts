/**
 * First times. Nothing here is a task and none is announced. When the player first makes or sees one of these
 * happen, a small sketch drifts up into the field book, and the page says what they saw in their own plain words.
 * The words state what happened in front of them, never a fact they have not yet watched.
 */
export type FirstId =
  | 'first-puff'
  | 'first-catch'
  | 'first-sprout'
  | 'first-friend'
  | 'first-far'
  | 'first-damp'
  | 'first-lift'
  | 'first-shake'
  | 'first-still'
  | 'first-landing'
  | 'first-water'
  | 'first-sky'

export interface First {
  id: FirstId
  /** A few words, as a child might label their own drawing. */
  title: string
  /** What was seen. */
  saw: string
  /** A question it leaves open, to wonder about. Never answered here. */
  wonder: string
  /** What the sketch shows (drawn in the field book). */
  icon: 'seeds' | 'leap' | 'sprout' | 'kin' | 'far' | 'damp' | 'lift' | 'leaf' | 'still' | 'mark' | 'float'
}

export const FIRSTS: Record<FirstId, First> = {
  'first-puff': {
    id: 'first-puff',
    title: 'Seeds on the wind',
    saw: 'I brushed a white dandelion head and its seeds flew off. They all went the same way.',
    wonder: 'What decides which way they go?',
    icon: 'seeds',
  },
  'first-catch': {
    id: 'first-catch',
    title: 'It jumps for them',
    saw: 'Something small with leaf ears leapt out of the grass and caught a seed in the air.',
    wonder: 'How could I get seeds to fly to where it is hiding?',
    icon: 'leap',
  },
  'first-sprout': {
    id: 'first-sprout',
    title: 'A seed took root',
    saw: 'Where one of my seeds came down, two tiny leaves came up.',
    wonder: 'What will it look like tomorrow?',
    icon: 'sprout',
  },
  'first-friend': {
    id: 'first-friend',
    title: 'Spriglet',
    saw: 'I sent it seeds and kept still, and it came to me. I never had to catch it.',
    wonder: 'What else does it like?',
    icon: 'kin',
  },
  'first-far': {
    id: 'first-far',
    title: 'A long flight',
    saw: 'I held a clock up high and blew. The seeds sailed a long way before they came down.',
    wonder: 'Would they go as far from down in the grass?',
    icon: 'far',
  },
  'first-damp': {
    id: 'first-damp',
    title: 'Shut tight',
    saw: 'In the wet, the dandelion clocks had closed up into little brushes. Not one seed would fly.',
    wonder: 'What good does it do a seed to wait for dry weather?',
    icon: 'damp',
  },
  'first-lift': {
    id: 'first-lift',
    title: 'It went up!',
    saw: 'Over the sunny bare ground a seed stopped sinking and rose.',
    wonder: 'What was holding it up?',
    icon: 'lift',
  },
  'first-shake': {
    id: 'first-shake',
    title: 'Shaken loose',
    saw: 'I shook a tree and what fell from it drifted the same way the seeds do.',
    wonder: 'Does everything light go where the wind goes?',
    icon: 'leaf',
  },
  'first-still': {
    id: 'first-still',
    title: 'Keeping still',
    saw: 'When I stopped and waited, it peeped out and crept closer by itself.',
    wonder: 'Why does walking up to it frighten it?',
    icon: 'still',
  },
  'first-landing': {
    id: 'first-landing',
    title: 'Right where I stood',
    saw: 'I guessed where the seeds would come down, stood there, and one landed at my feet.',
    wonder: 'Could I do it again when the wind has changed?',
    icon: 'mark',
  },
  'first-water': {
    id: 'first-water',
    title: 'Seed boats',
    saw: 'Seeds that came down on the river did not sink. The water carried them off.',
    wonder: 'Where does the river take them?',
    icon: 'float',
  },
  'first-sky': {
    id: 'first-sky',
    title: 'Up they went',
    saw: 'From the airship we blew a clock over sunny rock. The seeds did not fall. They climbed, and the ship climbed with them.',
    wonder: 'Is it the same thing that lifted my seed over the warm path?',
    icon: 'lift',
  },
}

export const FIRST_ORDER = Object.keys(FIRSTS) as FirstId[]
export const isFirst = (id: string): id is FirstId => id in FIRSTS
