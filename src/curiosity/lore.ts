// The six companions' stories, signs and sounds. Player-facing text: short, plain, whimsical but true.
// Sound motifs follow the creature bible: each is a short phrase for WebAudio (audio.ts plays it).
import type { Id } from '../game'
import type { Lore } from './types'

export const LORE: Record<Id, Lore> = {
  pip: {
    id: 'pip',
    emergeLine: 'A leaf curls, unfurls, and a small green face looks out. It grew from the first plant you named.',
    firstWords: 'You knew my name before I did. Shall we see who else is green?',
    helps: 'Plants: how leaves catch light, how trees drink, and why one tree is not like another.',
    evolveLine:
      'You saw how trees share one Sun and how they drink. Spriglet understands its own leaves now, and grows a crown.',
    sign: 'A single leaf that turns against the wind.',
    signHint: 'The leaf shivers when you name a tree. Maybe it wants to hear more names.',
    idle: 'Sniffs flowers and sits in sunny spots.',
    sound: { notes: [392, 440, 523.25, 587.33, 659.25], wave: 'triangle', gap: 0.11, decay: 0.5, noise: 'rustle' },
    evolvePatterns: ['one-sun', 'thirsty-trees', 'sun-and-shade', 'thin-years'],
  },
  ember: {
    id: 'ember',
    emergeLine: 'The shimmer above the warm stone gathers into a curl of warm air with two bright eyes.',
    firstWords: 'Oh! The stone gave me its warmth. Where does warmth go next?',
    helps: 'Heat: how warmth moves through stone, water and air, and why sunny places feel different.',
    evolveLine:
      'You tracked where warmth hides and where it runs away. Cindrift burns steadier now, like a good hearth.',
    sign: 'Heat shimmer above a rock, or embers that glow in a pattern.',
    signHint: 'The air above the rock wobbles. Something warm is leaving it. Is the shady side the same?',
    idle: 'Basks on sunny rocks and steps around puddles.',
    sound: { notes: [110, 130.81, 164.81], wave: 'sawtooth', gap: 0.18, decay: 0.7, noise: 'crackle' },
    evolvePatterns: ['warm-wings', 'sun-and-shade', 'cooler-ridge'],
  },
  dew: {
    id: 'dew',
    emergeLine: 'A drop climbs out of the river, rolls round, and opens two shy eyes.',
    firstWords: 'I was rain once. And a cloud. And a river. I like being a drop best.',
    helps: 'Water: where rain goes, how fast rivers run, and how dew and mist appear.',
    evolveLine:
      'You followed water from the sky to the river and back. Rillip knows its own journey now, and flows wider.',
    sign: 'A ripple that runs upstream.',
    signHint: 'The ripple goes the wrong way. Something small is swimming against the river. How fast does the river go?',
    idle: 'Splashes in the river and sits under dew.',
    sound: { notes: [880, 660, 494, 392], wave: 'sine', gap: 0.13, decay: 0.25, noise: 'bubble' },
    evolvePatterns: ['after-rain', 'fast-outside', 'wheel-and-rain', 'cold-air-pools'],
  },
  volt: {
    id: 'volt',
    emergeLine: 'A spark runs along the old scar in the oak, jumps free, and shakes itself into a small bird.',
    firstWords: 'Zzt! That was the sky talking. I was listening.',
    helps: 'Electricity and magnets: lightning, thunder, and why a compass needle points where it does.',
    evolveLine:
      'You timed the thunder and worked out how far away the storm was. Zipfinch is bolder now and flies ahead of the clouds.',
    sign: 'The compass needle wobbles near the scarred oak.',
    signHint: 'The needle shakes by the old oak. Something here pulls on it. Where does it pull hardest?',
    idle: 'Perches high and ruffles its feathers before storms.',
    sound: { notes: [1200, 900, 1400, 1000], wave: 'square', gap: 0.07, decay: 0.12 },
    evolvePatterns: ['thunder-distance'],
  },
  stone: {
    id: 'stone',
    emergeLine: 'The cracked geode splits with a tiny clink. Crystals catch the light, and a stone blinks back.',
    firstWords: 'Slowly. Everything good happens slowly. Hello.',
    helps: 'Rocks: how they form, how to tell them apart, and how very slowly they change.',
    evolveLine:
      'You sorted the rocks into their families and learned what they are made of. Shardle has grown into something very old and very sure.',
    sign: 'A pebble that clinks by itself.',
    signHint: 'The pebble clinks when nobody touches it. Maybe it is calling to its cousins. Do they look alike?',
    idle: 'Rolls a little, then sits still for a long time.',
    sound: { notes: [523.25, 392, 659.25], wave: 'triangle', gap: 0.2, decay: 0.18 },
    evolvePatterns: ['rock-families', 'fizzing-stone'],
  },
  luna: {
    id: 'luna',
    emergeLine: 'A star that is not on the chart falls slowly, rings like a bell, and unfolds into wings.',
    firstWords: 'You kept watching the sky. Most people only look up when it is loud.',
    helps: 'Time and gravity: shadows, the Moon, and why the sky keeps a clock.',
    evolveLine:
      'You learned how a shadow keeps time and how the standing stones mark the year. Horolune spreads wings the size of an evening.',
    sign: 'A star that is not on the star chart, and then it moves.',
    signHint: 'One star is out of place. Stars keep their places. What keeps time like that?',
    idle: 'Only fully visible at night, and faint by day.',
    sound: { notes: [261.63, 392, 523.25], wave: 'sine', gap: 0.35, decay: 2.4 },
    evolvePatterns: ['noon-shadow', 'stone-calendar', 'long-winter-shadow'],
  },
}
