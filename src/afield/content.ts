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
  'warmth-moves' | 'downhill' | 'dark-warms' | 'cold-slow' | 'wet-cools' | 'warm-air-rises' | 'mist-bow'
export type KnackId =
  'belly-hug' | 'feel-first' | 'soot-coat' | 'sun-seeker' | 'fine-mist' | 'updraft' | 'bow-sense'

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
            say: 'Out of the rock. Its fast bits knocked yours and sped them up.',
            fits: true,
            back: 'Knock, knock, knock. Every knock sped my bits up a little. That is what getting warm is!',
          },
          {
            say: 'Warmth is like a liquid in the air, and it poured into you when you stood still.',
            back: 'I stood in that air all morning and stayed cold. The warm only came when I touched the rock.',
          },
          {
            say: 'Your own bits jiggled faster all by themselves, from the squeeze of the hug.',
            back: 'Then a hard hug should warm me anywhere. I hugged a stone in the shade as hard as I could and stayed cold. So it was not the hugging.',
          },
        ],
      },
      {
        ask: 'Then why did the rock go cooler?',
        choices: [
          {
            say: 'Its bits knocked yours faster and slowed down themselves. What you gained, it lost.',
            fits: true,
            back: 'So nothing new was made. The jiggling just moved house, from the rock into me.',
          },
          {
            say: 'Your cold went into the rock, and the cold is what made the rock cooler than before.',
            back: 'I tried to find my cold to give it away, and there is nothing there to give. Cold is just less jiggling. Something left the rock; nothing went in.',
          },
          {
            say: 'It was going to cool down anyway, and the hug just happened at the same time as that.',
            back: 'A rock in the Sun stays warm all day. It only cooled while I was touching it, so it has to do with me.',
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
            say: 'It runs from the bigger thing into the smaller thing, every time it passes.',
            back: 'This stone is far bigger than me and it still took my warm. Size did not decide it.',
          },
          {
            say: 'It runs out of the darker thing and into the paler thing, whichever it is.',
            back: 'If I were hotter than a dark rock, it would cool me just the same as a pale one. Colour cannot be what picks the way.',
          },
        ],
      },
      {
        ask: 'But why never from the cooler one to the warmer one?',
        choices: [
          {
            say: 'Knock after knock, fast bits give some of their jiggle to slow bits. Over a whole crowd it never goes the other way round.',
            fits: true,
            back: 'A crowd of fast pebbles hitting a crowd of still ones: the still ones speed up and the fast ones slow.',
          },
          {
            say: 'Warm is lighter than cold, so it can only drift upward and never sink down into a cooler thing, whatever it touches.',
            back: 'I felt no weight change at all. And it runs sideways and downward too, wherever the touch is.',
          },
          {
            say: 'Cold is a stuff that pulls at the warm, and the bigger pull wins, so the colder thing is always the one that takes it.',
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
            say: 'When the warmer one has run out of warmth completely and has none left at all.',
            back: 'After a long hug the rock was still a bit warm, and so was I. Nobody ran out. We just matched.',
          },
          {
            say: 'When you let go, because the warm only flows while something is pressing it.',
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
            say: 'The dark rock soaks up most of the sunlight. The pale rock bounces most of it away.',
            fits: true,
            back: 'Soaked-up light sets the bits jiggling. Bounced light just leaves.',
          },
          {
            say: 'Dark rocks are made of heavier stone, and heavy stone makes extra warmth all by itself.',
            back: 'Then the dark rock under the trees would be hot too. It was cool. It needs the Sun on it.',
          },
          {
            say: 'The pale rock is a colder kind of stone, so the same Sun just cannot warm it much.',
            back: 'Stones in deep shade all feel alike, dark or pale. They only differ once the Sun is on them.',
          },
        ],
      },
      {
        ask: 'How can we tell the pale one bounces the light away?',
        choices: [
          {
            say: 'It looks bright, because bounced light is the light that reaches our eyes.',
            fits: true,
            back: 'So dark means the light went in and stayed. I can see where the warm is going!',
          },
          {
            say: 'It feels smoother, and smooth things always bounce the sunlight right back.',
            back: 'The rough pale stone was cool as well. Smooth did not decide it.',
          },
          {
            say: 'We cannot tell, because light is invisible until it lands on something dark.',
            back: 'But I can see the rock, and seeing is light arriving. The pale one sends me much more.',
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
            say: 'You run on the warmth around you. Cold bits jiggle slowly, so all of you does too.',
            fits: true,
            back: 'Slow jiggling, slow meeting, slow me. So that is why I sit on warm stones.',
          },
          {
            say: 'You had run low on food, and a body with too little food always goes slow and stiff.',
            back: 'I had breakfast! And one warm hug woke me faster than any food.',
          },
          {
            say: 'The cold pressed down on you and held you still, like a heavy blanket on a bed.',
            back: 'I was out on the bank where nothing was pressing, and still stuck. It was me that was slow.',
          },
        ],
      },
      {
        ask: 'You are never slow like that. Why not?',
        choices: [
          {
            say: 'I make my own warmth from my food, all the time, and keep my inside the same.',
            fits: true,
            back: 'A little fire that never goes out! I have to borrow mine. That is why you eat so much.',
          },
          {
            say: 'I am bigger, and big bodies simply never get cold the way small ones do.',
            back: 'The big river kin get just as slow as me on a cold morning.',
          },
          {
            say: 'I wear clothes, and clothes put warmth into a body that has too little.',
            back: 'Clothes keep warmth in, but there has to be some to keep. Where does yours come from?',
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
            say: 'Up into the air, bit by bit. The fastest water bits break free and fly off.',
            fits: true,
            back: 'Too small to see one, but I saw the wet patch shrink. That is drying!',
          },
          {
            say: 'It soaked down into the stone, because stone drinks water like a sponge.',
            back: 'This stone is solid right through. And washing dries on a line with nothing under it at all.',
          },
          {
            say: 'When water meets something very hot it is used up, and that is the end of it.',
            back: 'Nothing turns into nothing. A wisp went up from the rock, so the water must be up there somewhere.',
          },
        ],
      },
      {
        ask: 'But why does drying make the rock so cold?',
        choices: [
          {
            say: 'The ones that fly off are the fastest, so what stays is slower. Slower means cooler.',
            fits: true,
            back: 'Each one that leaves carries a big share of jiggle away with it. No wonder I shiver when I climb out wet.',
          },
          {
            say: 'The water was cold, so its cold went into the rock and made the rock cold too, and that was that.',
            back: 'The water warmed up on the rock in a moment, and the rock went on cooling long after that.',
          },
          {
            say: 'The wind blew the warm off the rock, the way it blows steam off a cup of hot soup.',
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
            say: 'Its bits fly faster and push apart. The same puff takes up more room.',
            fits: true,
            back: 'Same number of bits, bigger puff. So each handful of it has less in it, and weighs less.',
          },
          {
            say: 'Warmth is a light stuff that fills the air up, and the stuff has no weight at all.',
            back: 'A warm rock is full of warmth too and it does not float. Something about air is different.',
          },
          {
            say: 'It gets heavier, because warmth piles up in it like sand piling up in a bucket.',
            back: 'Then it would sink. But the fluff over the hot rock went up, not down.',
          },
        ],
      },
      {
        ask: 'Why does a puff like that go up?',
        choices: [
          {
            say: 'Cooler, heavier air slides in underneath and shoves it up, like a cork in water.',
            fits: true,
            back: 'It is not pulled up, it is pushed up from below. And the cool air that slides in gets warmed next, so it keeps going!',
          },
          {
            say: 'Warm air is lighter than everything, so it just floats up no matter what is round it.',
            back: 'Thinner than what? It only rises if what is round it is heavier. In even warmer air it would sink.',
          },
          {
            say: 'The Sun pulls warm things up toward it, so the warm air climbs up to the Sun.',
            back: 'Warm air over a fire rises at night too, with no Sun anywhere.',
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
            say: 'The water paints the light as it goes through, a different colour in each drop.',
            back: 'My water is clear. I looked right through a drop and there was no paint in it.',
          },
          {
            say: 'The colours were stuck to the air behind the mist, waiting for the Sun to wake them.',
            back: 'When the mist drifted, the colours stayed put in front of us. They are not stuck to any place.',
          },
        ],
      },
      {
        ask: 'What does one drop do to the light?',
        choices: [
          {
            say: 'It bends the light in, bounces it off the back, and bends it out. Each colour bends a little differently.',
            fits: true,
            back: 'Red out one way, blue out another. A million drops each send me one colour, by where they hang.',
          },
          {
            say: 'The drop soaks up the light and then glows with it, and each drop glows its own colour for a while.',
            back: 'Then the mist would glow from any side. From the other side there were no colours at all.',
          },
          {
            say: 'It splits the light into a warm half and a cold half, and the cold half is the part that looks blue.',
            back: 'I do not know what a cold half of light would be! All I saw was white going in and colours coming out.',
          },
        ],
      },
      {
        ask: 'And why only with the Sun behind us?',
        choices: [
          {
            say: 'The drops send the light back toward the Sun. We must stand with the Sun behind us to catch it.',
            fits: true,
            back: 'So the bow is always a ring round the spot straight opposite the Sun: round the shadow of my own head!',
          },
          {
            say: 'The Sun only lights the mist when it shines from behind us, and from the front the drops stay dark.',
            back: 'It shone just as hard when we walked round. Only where we stood had changed.',
          },
          {
            say: 'Mist only makes colours in the morning, when the air is still cool and the drops are small.',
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
    say: "Brr. I'm cold right through this morning. That glow over there looks warm.",
  },
  someone: { kin: 'ember', say: 'Somebody small is down by the water. Look how still they are.' },
  coldrock: { kin: 'ember', say: 'Barely warm. This one is cold too.' },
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
