/**
 * First times. Nothing here is a task and none is announced. When the player first makes or sees one of these
 * happen, a small sketch drifts up into the field book, and the page says what they saw in their own plain words.
 * The words state what happened in front of them, never a fact they have not yet watched.
 */
export type FirstId =
  | 'first-puff'
  | 'first-catch'
  | 'first-sprout'
  | 'first-bloom'
  | 'first-friend'
  | 'first-far'
  | 'first-damp'
  | 'first-lift'
  | 'first-shake'
  | 'first-still'
  | 'first-landing'
  | 'first-water'
  | 'first-sky'
  | 'first-remembered'
  | 'first-knock'
  | 'first-spores'
  | 'first-log'

export interface First {
  id: FirstId
  /** A few words, as a child might label their own drawing. */
  title: string
  /** What was seen. */
  saw: string
  /** A question it leaves open, to wonder about. Never answered here. */
  wonder: string
  /** What the sketch shows (drawn in the field book). */
  icon: 'seeds' | 'leap' | 'sprout' | 'bloom' | 'kin' | 'far' | 'damp' | 'lift' | 'leaf' | 'still' | 'mark' | 'float' | 'remember' | 'knock' | 'spores' | 'log'
}

export const FIRSTS: Record<FirstId, First> = {
  'first-puff': {
    id: 'first-puff',
    title: 'Seeds on the wind',
    saw: 'A white dandelion head let go of its seeds. They all flew off the same way.',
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
    saw: 'Where a seed came down, two tiny leaves came up.',
    wonder: 'What will it look like tomorrow?',
    icon: 'sprout',
  },
  'first-bloom': {
    id: 'first-bloom',
    title: 'It opened',
    saw: 'Where a seed came down, a yellow flower stands open in the Sun.',
    wonder: 'What comes after the flower?',
    icon: 'bloom',
  },
  'first-friend': {
    id: 'first-friend',
    title: 'It trusts me',
    saw: 'The little one came right up to me and stayed by my side. I never had to catch it.',
    wonder: 'What else does it like?',
    icon: 'kin',
  },
  'first-far': {
    id: 'first-far',
    title: 'A long flight',
    saw: 'I blew a clock, and the seeds sailed a long way before they came down.',
    wonder: 'What makes them go even further?',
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
    // Said for every way it can happen: under cloud too, for warm rock stays warm a while after the Sun has gone in.
    saw: 'A seed stopped sinking, and went up instead.',
    wonder: 'What was underneath it when it went up?',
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
    wonder: 'Why did it come closer when I kept still?',
    icon: 'still',
  },
  'first-landing': {
    id: 'first-landing',
    title: 'Right where I stood',
    saw: 'I stood still, and a seed I blew came down right beside me.',
    wonder: 'Could I do it again when the wind has changed?',
    icon: 'mark',
  },
  'first-water': {
    id: 'first-water',
    title: 'Seed boats',
    saw: 'The seeds I blew came down on the river. They did not sink. They floated away on the water.',
    wonder: 'Where does the river take them?',
    icon: 'float',
  },
  'first-sky': {
    id: 'first-sky',
    title: 'Up they went',
    saw: 'Up in the airship, the seeds from a clock did not fall. They went up and up.',
    wonder: 'What was underneath them when they went up?',
    icon: 'lift',
  },
  'first-remembered': {
    id: 'first-remembered',
    title: 'It remembered',
    saw: 'I told it something. Later it did it all by itself.',
    wonder: 'What else will it remember?',
    icon: 'remember',
  },
  'first-knock': {
    id: 'first-knock',
    title: 'Two stones, two sounds',
    saw: 'I knocked on two stones. One rang and one went thud.',
    wonder: 'What is different inside them?',
    icon: 'knock',
  },
  'first-spores': {
    id: 'first-spores',
    title: 'Finer than flour',
    saw: 'I blew on a fungus, and a white dust came out from under it and drifted off.',
    wonder: 'What is the dust for?',
    icon: 'spores',
  },
  'first-log': {
    id: 'first-log',
    title: 'Somebody was home',
    saw: 'I rolled a fallen log, and small grey creatures ran out from under it.',
    wonder: 'Why do they like it under there?',
    icon: 'log',
  },
}

export const FIRST_ORDER = Object.keys(FIRSTS) as FirstId[]
export const isFirst = (id: string): id is FirstId => Object.hasOwn(FIRSTS, id)
