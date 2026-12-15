// What there is to wonder at in Afield, and how each wonder is talked through.
//
// The talk follows the Feynman technique. The kin plays the one being taught: it asks why, the player answers in
// plain words, and the kin tries each answer against what the two of them saw. A wrong answer is never marked
// wrong. The kin takes it seriously, finds that it does not fit, and says what does not fit. When the story holds
// together the kin tells it back in its own words, and can then do something it could not do before.
//
// Every explanation goes down to the same first principle: everything is made of tiny bits that never stop
// jiggling, and warmer means jiggling faster.

export type KinId = 'ember' | 'dew'
export type WonderId =
  | 'warmth-moves'
  | 'downhill'
  | 'dark-warms'
  | 'cold-slow'
  | 'wet-cools'
  | 'warm-air-rises'
  | 'mist-bow'
export type KnackId =
  | 'belly-hug'
  | 'feel-first'
  | 'soot-coat'
  | 'sun-seeker'
  | 'fine-mist'
  | 'updraft'
  | 'bow-sense'

export interface Choice {
  say: string
  /** True for the answer that fits. Otherwise `back` is what the kin finds when it tries the answer out. */
  fits?: boolean
  back: string
}
export interface Step {
  ask: string
  choices: Choice[]
}
export interface Wonder {
  id: WonderId
  /** Who asks. */
  kin: KinId
  title: string
  /** What the kin says the moment it happens. */
  noticed: string
  steps: Step[]
  /** The kin's own telling, once every step fits. */
  retold: string
  knack: KnackId
}
export interface Knack {
  id: KnackId
  kin: KinId
  name: string
  does: string
}

export const NAMES: Record<KinId, string> = { ember: 'Cindrift', dew: 'Rillip' }

export const KNACKS: Record<KnackId, Knack> = {
  'belly-hug': {
    id: 'belly-hug',
    kin: 'ember',
    name: 'Belly hug',
    does: 'Cindrift presses its whole belly close, so more bits touch and warmth passes twice as fast.',
  },
  'feel-first': {
    id: 'feel-first',
    kin: 'ember',
    name: 'Feel first',
    does: 'Before a hug, Cindrift can tell which of the two is warmer, and so which way the warmth will run.',
  },
  'soot-coat': {
    id: 'soot-coat',
    kin: 'ember',
    name: 'Soot coat',
    does: 'Cindrift fluffs up its darkest fur in the Sun and soaks up far more of the light.',
  },
  'sun-seeker': {
    id: 'sun-seeker',
    kin: 'dew',
    name: 'Sun seeker',
    does: 'Your kin stretch out in the Sun whenever you stand still, and warm up without being asked.',
  },
  'fine-mist': {
    id: 'fine-mist',
    kin: 'dew',
    name: 'Fine mist',
    does: 'With nothing to pour on, Rillip sprays its water as a hanging mist. Tiny drops dry fast and cool the air.',
  },
  updraft: {
    id: 'updraft',
    kin: 'ember',
    name: 'Updraft',
    does: 'With nothing to hug, Cindrift breathes its warmth into the ground. The air above it rises: open your kite there.',
  },
  'bow-sense': {
    id: 'bow-sense',
    kin: 'dew',
    name: 'Bow sense',
    does: 'When there is mist and Sun, Rillip looks to where the colours will hang: straight away from the Sun.',
  },
}

export const WONDERS: Record<WonderId, Wonder> = {
  'warmth-moves': {
    id: 'warmth-moves',
    kin: 'ember',
    title: 'The rock went cooler',
    noticed: 'I got warm, and the rock went cooler. Why?',
    steps: [
      {
        ask: 'I hugged the rock and now I am warm. Where did my warm come from?',
        choices: [
          {
            say: 'Out of the rock. Its bits were jiggling fast, and they knocked yours faster.',
            fits: true,
            back: 'Knock, knock, knock. Every knock sped my bits up a little. That is what getting warm is!',
          },
          {
            say: 'You made it yourself, by hugging hard.',
            back: 'Then a hard hug should warm me anywhere. I hugged a stone in the shade as hard as I could and stayed cold. So it was not the hugging.',
          },
          {
            say: 'The Sun put it into you while you hugged.',
            back: 'The Sun was on me all the way here and I was still shivering. It was the rock that did it. What did the rock have?',
          },
        ],
      },
      {
        ask: 'Then why did the rock go cooler?',
        choices: [
          {
            say: 'Each knock that sped your bits up slowed the rock’s bits down. What you gained, it lost.',
            fits: true,
            back: 'So nothing new was made. The jiggling just moved house, from the rock into me.',
          },
          {
            say: 'Your cold went into it.',
            back: 'I tried to find my cold to give it away, and there is nothing there to give. Cold is just less jiggling. Something left the rock; nothing went in.',
          },
          {
            say: 'It got tired of being warm.',
            back: 'A rock in the Sun stays warm all day and never tires. It only cooled when I touched it. So it has to do with me.',
          },
        ],
      },
    ],
    retold:
      'Warm is jiggling. I touched the rock, its fast bits knocked my slow ones, and the jiggling moved from it into me. I got exactly what it lost.',
    knack: 'belly-hug',
  },
  downhill: {
    id: 'downhill',
    kin: 'ember',
    title: 'It went the other way',
    noticed: 'That stone took my warm away! Last time the rock gave me warm. Why the other way?',
    steps: [
      {
        ask: 'One rock warmed me and another one cooled me. How does the warm know which way to go?',
        choices: [
          {
            say: 'It always runs from the warmer one to the cooler one.',
            fits: true,
            back: 'The first rock was warmer than me, so I gained. This one was cooler than me, so I lost. It fits both!',
          },
          {
            say: 'From big things into small things.',
            back: 'This stone is far bigger than me and it still took my warm. Size did not decide it.',
          },
          {
            say: 'Dark rocks give warm and pale rocks take it.',
            back: 'If I were hotter than a dark rock, it would cool me just the same as a pale one. Colour cannot be what picks the way.',
          },
        ],
      },
      {
        ask: 'But why never from the cooler one to the warmer one?',
        choices: [
          {
            say: 'A fast bit hitting a slow bit speeds it up. A slow bit cannot knock a fast one faster.',
            fits: true,
            back: 'Like a rolling pebble hitting a still one. The still one never makes the roller go quicker.',
          },
          {
            say: 'Because warm is lighter than cold.',
            back: 'I felt no weight change at all. And it runs sideways and downward too, wherever the touch is.',
          },
          {
            say: 'Because cold things are greedy.',
            back: 'When I was the cold one I did not pull. I just sat there and got knocked.',
          },
        ],
      },
      {
        ask: 'And when does it stop?',
        choices: [
          {
            say: 'When both jiggle the same. Then every knock gives as much as it takes.',
            fits: true,
            back: 'That is why a long hug ends up doing nothing. We are level.',
          },
          {
            say: 'When the warm one runs out completely.',
            back: 'After a long hug the rock was still a bit warm, and so was I. Nobody ran out. We just matched.',
          },
          {
            say: 'When you let go, and not before.',
            back: 'I held on and on, and the warm stopped coming all by itself.',
          },
        ],
      },
    ],
    retold:
      'Warm only runs downhill: from the faster jigglers to the slower ones, until both are level. I cannot take warm from something cooler than me, however hard I hug.',
    knack: 'feel-first',
  },
  'dark-warms': {
    id: 'dark-warms',
    kin: 'ember',
    title: 'Two rocks, one Sun',
    noticed: 'Both rocks sat in the same Sun. The dark one is hot and the pale one is hardly warm!',
    steps: [
      {
        ask: 'Same Sun, same morning. Why is the dark rock so much warmer?',
        choices: [
          {
            say: 'Sunlight lands on both. The dark rock soaks most of it up; the pale one bounces most of it away.',
            fits: true,
            back: 'Soaked-up light sets the bits jiggling. Bounced light just leaves.',
          },
          {
            say: 'Dark rocks make their own warmth.',
            back: 'Then the dark rock under the trees would be hot too. It was cool. It needs the Sun on it.',
          },
          {
            say: 'The pale rock is a colder kind of stone.',
            back: 'Stones in deep shade all feel alike, dark or pale. They only differ once the Sun is on them.',
          },
        ],
      },
      {
        ask: 'How can we tell the pale one bounces the light away?',
        choices: [
          {
            say: 'It looks bright. Bright is what bounced light looks like when it reaches our eyes.',
            fits: true,
            back: 'So dark means the light went in and stayed. I can see where the warm is going!',
          },
          {
            say: 'We cannot tell. Light is invisible.',
            back: 'But I can see the rock, and seeing is light arriving. The pale one sends me much more.',
          },
          {
            say: 'Because it feels smooth.',
            back: 'The rough pale stone was cool as well. Smooth did not decide it.',
          },
        ],
      },
    ],
    retold:
      'Light that lands on something either bounces off or soaks in. What soaks in becomes jiggling. Dark things soak up nearly all of it, so they get hot. I am fairly dark myself...',
    knack: 'soot-coat',
  },
  'cold-slow': {
    id: 'cold-slow',
    kin: 'dew',
    title: 'Too cold to move',
    noticed: 'I could hardly lift a fin. Then your warm friend hugged me, and now I can swim again!',
    steps: [
      {
        ask: 'Why was I so slow when I was cold?',
        choices: [
          {
            say: 'Your body takes its warmth from outside. Cold bits jiggle slowly, and everything a body does runs on bits meeting.',
            fits: true,
            back: 'Slow jiggling, slow meeting, slow me. So that is why I sit on warm stones.',
          },
          {
            say: 'You were just sleepy.',
            back: 'I had slept all night! And one warm hug woke me faster than any sleep.',
          },
          {
            say: 'The cold water was holding you down.',
            back: 'I was out on the bank, and still stuck. It was me that was slow, not the water.',
          },
        ],
      },
      {
        ask: 'You are never slow like that. Why not?',
        choices: [
          {
            say: 'I make my own warmth from the food I eat, all the time, and keep myself the same warmth inside.',
            fits: true,
            back: 'A little fire that never goes out! I have to borrow mine. That is why you eat so much.',
          },
          {
            say: 'I am bigger.',
            back: 'The big river kin get just as slow as me on a cold morning.',
          },
          {
            say: 'I wear a hat.',
            back: 'A hat keeps warmth in, but there has to be some to keep. Where does yours come from?',
          },
        ],
      },
    ],
    retold:
      'I borrow my warmth from the Sun and the stones, and when I am cold everything in me runs slowly. You burn food to make your own. So: find the Sun first, then play.',
    knack: 'sun-seeker',
  },
  'wet-cools': {
    id: 'wet-cools',
    kin: 'dew',
    title: 'The wet rock went cold',
    noticed: 'I only gave it a little water and the hot rock went cold so fast!',
    steps: [
      {
        ask: 'The water is gone from the rock already. Where did it go?',
        choices: [
          {
            say: 'Into the air, bit by bit. The fastest water bits break free and fly off.',
            fits: true,
            back: 'Too small to see one, but I saw the wet patch shrink. That is drying!',
          },
          {
            say: 'It soaked down into the stone.',
            back: 'This stone is solid right through. And washing dries on a line with nothing under it at all.',
          },
          {
            say: 'It stopped being anything.',
            back: 'Nothing turns into nothing. A wisp went up from the rock, so the water must be up there somewhere.',
          },
        ],
      },
      {
        ask: 'But why does drying make the rock so cold?',
        choices: [
          {
            say: 'The ones that fly off are the fastest. What stays behind is slower, and slower means cooler.',
            fits: true,
            back: 'Each one that leaves carries a big share of jiggle away with it. No wonder I shiver when I climb out wet.',
          },
          {
            say: 'Because the water was cold.',
            back: 'The water warmed up on the rock in a moment, and the rock went on cooling long after that.',
          },
          {
            say: 'The wind blew the warm away.',
            back: 'There was a dry rock right beside it in the same wind, and that one stayed hot.',
          },
        ],
      },
    ],
    retold:
      'Water dries by its fastest bits flying off, and they take their jiggle with them. So drying cools whatever is left: a rock, a wet kin, you after a swim. More drops, more skin, faster drying.',
    knack: 'fine-mist',
  },
  'warm-air-rises': {
    id: 'warm-air-rises',
    kin: 'ember',
    title: 'Something lifted you',
    noticed: 'You went UP! Over the hot rock the air carried you like fluff!',
    steps: [
      {
        ask: 'The rock is hot and the air on top of it gets warmed. What does warming do to air?',
        choices: [
          {
            say: 'Its bits fly faster and push each other further apart. The same puff takes up more room.',
            fits: true,
            back: 'Same number of bits, bigger puff. So each handful of it has less in it, and weighs less.',
          },
          {
            say: 'Warm is light, so it floats.',
            back: 'Warm rock does not float. I do not float when I am hot. Something about air is different.',
          },
          {
            say: 'The rock blows it upward.',
            back: 'I put my ear on the rock: no blowing. And it works over warm ground with no rock at all.',
          },
        ],
      },
      {
        ask: 'Why does a puff like that go up?',
        choices: [
          {
            say: 'The cooler, heavier air all round slides in underneath and shoves it up, like a cork in water.',
            fits: true,
            back: 'It is not pulled up, it is pushed up from below. And the cool air that slides in gets warmed next, so it keeps going!',
          },
          {
            say: 'It wants to get back to the Sun.',
            back: 'Warm air over a fire rises at night too, with no Sun anywhere.',
          },
          {
            say: 'Because it is thinner, and thin things always rise.',
            back: 'Thinner than what? It only rises if what is round it is heavier. In even warmer air it would sink.',
          },
        ],
      },
    ],
    retold:
      'Warmed air spreads out and gets lighter, and the heavier air round it pushes it up. Dark rock in the Sun makes a fountain of rising air. And I can warm the ground anywhere...',
    knack: 'updraft',
  },
  'mist-bow': {
    id: 'mist-bow',
    kin: 'dew',
    title: 'Colours in the mist',
    noticed: 'There are colours hanging in the mist! But only when the Sun is behind us?',
    steps: [
      {
        ask: 'The Sun’s light looks white. Where do the colours come from?',
        choices: [
          {
            say: 'White sunlight is every colour mixed together. The drops spread them out.',
            fits: true,
            back: 'So the colours were in the light the whole time, hiding in the mix.',
          },
          {
            say: 'The water paints the light.',
            back: 'My water is clear. I looked right through a drop and there was no paint in it.',
          },
          {
            say: 'The colours are in the air behind the mist.',
            back: 'When the mist drifted, the colours stayed put in front of us. They are not stuck to any place.',
          },
        ],
      },
      {
        ask: 'What does one drop do to the light?',
        choices: [
          {
            say: 'Light bends going in, bounces off the back, and bends again coming out. Each colour bends a little differently, so they fan apart.',
            fits: true,
            back: 'Red out one way, blue out another. A million drops each send me one colour, by where they hang.',
          },
          {
            say: 'It soaks the light up and glows.',
            back: 'Then the mist would glow from any side. From the other side there were no colours at all.',
          },
          {
            say: 'It splits the light into wet and dry.',
            back: 'I do not know what dry light would be! All I saw was white going in and colours coming out.',
          },
        ],
      },
      {
        ask: 'And why only with the Sun behind us?',
        choices: [
          {
            say: 'The drops send the light back toward the Sun’s side, a bit off to one side. We have to stand on that side to catch it.',
            fits: true,
            back: 'So the bow is always a ring round the spot straight opposite the Sun: round the shadow of my own head!',
          },
          {
            say: 'Because the Sun is shy.',
            back: 'It shone just as hard when we walked round. Only where we stood had changed.',
          },
          {
            say: 'Because mist only works in the morning.',
            back: 'We made mist at noon and found the colours low down, near the ground. The time changed where, not whether.',
          },
        ],
      },
    ],
    retold:
      'Sunlight is all the colours mixed. Each drop bends them by different amounts and sends them back toward the Sun’s side. Stand with the Sun behind you and look at the mist: the colours make a ring round your own shadow.',
    knack: 'bow-sense',
  },
}

/**
 * Things the kin say once, when something comes up for the first time. None of them is an instruction: each is
 * what a small curious animal would notice, and leaves what to do about it to the player.
 */
export const REMARKS = {
  start: {
    kin: 'ember',
    say: "Brr. I'm cold right through this morning. Is anything round here warm to lean on?",
  },
  someone: { kin: 'ember', say: 'Somebody small is down by the water. Look how still they are.' },
  spent: { kin: 'ember', say: "I've no warm to spare. I'd have to fetch some first." },
  dark: {
    kin: 'ember',
    say: 'Ooh, this dark one is lovely and warm. Are the pale ones the same, do you think?',
  },
  kite: {
    kin: 'ember',
    say: 'A kite! Hold on and it carries us. I wonder if the air is the same everywhere?',
  },
  night: { kin: 'ember', say: 'The Sun has gone, but the big rocks kept some of its warm. Feel one!' },
  full: { kin: 'dew', say: 'Full to the brim! Six cups. What shall we pour it on?' },
  rain: {
    kin: 'ember',
    say: 'No Sun today. The rocks will only be as warm as the air. Good thing the fire is lit at home.',
  },
  falls: { kin: 'dew', say: 'Feel that? The air is full of tiny drops here.' },
  told: {
    kin: 'ember',
    say: "That's every why I had. For now. Shall we just go and see what else there is?",
  },
} satisfies Record<string, { kin: KinId; say: string }>
export type RemarkId = keyof typeof REMARKS

/** The order the kin bring their questions up when several are waiting. */
export const WONDER_ORDER: WonderId[] = [
  'warmth-moves',
  'cold-slow',
  'downhill',
  'dark-warms',
  'wet-cools',
  'warm-air-rises',
  'mist-bow',
]
