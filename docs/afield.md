# Afield: the valley from the ground

This is the design record for Afield, the experimental third-person version of the game. It is a different game from
the classic one, with its own engine and its own rules, set in the same Sunleaf Valley. The site has one front door: a
big "Play" card into the classic valley, and a smaller card called "Walk in close" (tagged "Early version") into
Afield. The page marks the one played last. Inside Afield a "Home" button leads back to the front page; the game
saves as the page closes, so leaving loses nothing.

## The idea

A whole shelf of well-loved stories has creatures and heroes who command an element: fire, water, wind, lightning,
spin. They are thrilling because nature is thrilling. But in those stories the element is a costume. Fire comes from
nowhere, hits something, and is gone.

Afield keeps the thrill and takes away the "from nowhere":

> **Nothing from nothing.** A kin cannot make warmth or water. It can only carry what is already in the world from one
> place to another, and the world keeps count.

> **What your kin can do is what the two of you understand.** A kin gets a new knack when the player has helped it
> make sense of something it saw. Nothing is bought, found in a chest or handed out for time served.

So Cindrift, the ember kin, starts the day cold. To do anything it must first hug something warmer than itself, and
the thing it hugs cools by exactly what Cindrift gains. Rillip, the dew kin, can pour only what it filled at the river.
Every power in the game is an honest piece of physics, small enough to hold.

Underneath every explanation is one picture, the same every time: **everything is made of tiny bits that never stop
jiggling, and warmer means jiggling faster.** The close look shows those bits. Seven different surprises all come down
to it.

## What it draws on

Nothing here is taken from the stories the brief named. What is kept is the thing each of them does well.

| What those stories do well | What Afield does with it |
| --- | --- |
| A creature that walks beside you and grows with you | The kin follow you, speak up when something surprises them, and change by understanding rather than by levels |
| Elements as powers, with a discipline behind them | Warmth and water are carried, never made. The discipline is the conservation law |
| A companion whose form answers to the bond | A knack arrives when the kin can tell the idea back in its own words |
| The teacher who shrinks the class to see inside things | "Look close" opens a round lens on whatever is in front of you and shows the bits it is made of, moving as the rules say |
| Cards whose combinations matter more than any one card | Two kin are worth more together: one warm kin wakes a cold one; hot stone and carried water make steam and a sudden chill; warmed ground and a kite make flight |
| A spinning top that stores what you put into it | Not built yet. See "Not built" below |

## How a visit goes

There is no quest list. The loop is short and the player sets its order:

0. **The first minute.** A new visit opens turned towards the fire, with the hero facing it, so the hearth sits near
   the middle of the first picture. Cindrift stands beside the hero looking at the fire, and shivers for as long as it
   is colder than the air. A soft ring pulses on the hearth until the first hug of it. Cindrift says that glow looks
   warm. A first hug on a stone that is no warmer than the air gets an honest small answer ("Barely warm. This one is
   cold too."), so a wrong try teaches. A short walking tip shows at the top and fades once the hero has walked.
1. **Wander.** Walk, look, jump. In the air, hold jump and a kite opens. The kin stand beside the hero and a little
   ahead, one on each side, never directly behind.
2. **Act.** One button. What it does depends on who leads and what is in front of you: hug, fill, pour, spray, breathe
   warmth into the ground. The rules decide the direction. Warmth only ever runs from the warmer to the cooler.
3. **The world answers.** While a hug or pour is held, the camera eases round to a side three-quarter view that holds
   the kin and what it touches together, and looks at the middle of the two. A stream of warm specks runs from the
   warmer thing to the cooler one, thicker and bigger when the rules move more warmth that moment. The prompt names
   both halves: "Hearth stones 47° to 44°" beside Cindrift's own gauge. Water steams off hot stone. The gauges move.
4. **A kin wonders.** The first time something surprising happens, the kin that saw it says so and a "?" hangs over
   it. Nothing stops. The question waits as long as the player likes.
5. **Look close.** The lens shows the bits: fast ones knocking slow ones, water bits leaving and taking the fastest
   jiggling with them.
6. **Talk.** This is the Feynman technique turned round. The kin is the one being taught. It asks why, the player
   answers in plain words, and the kin tries each answer against what the two of them saw. An answer that does not fit
   is never marked wrong: the kin takes it seriously, finds what does not fit, says so, and the other answers stay.
   When the story holds, the kin tells it back in its own words. The wrong answers are written to be as tempting as
   the right one: the same length and the same kind of words, each a real idea a child might hold (warmth is a
   liquid that pours in, cold goes into things, light is painted by water). They are shuffled, and a unit test checks
   that the answer that fits is the longest in no more than a third of the steps.
7. **A knack.** The kin can now do something it could not, and that opens the next surprise.

The notebook (Notes, or N) keeps each telling in the kin's words, with the knack that came of it. It keeps no score
and shows no count of what is left.

### The seven wonders so far

| The surprise | What is understood | The knack it gives |
| --- | --- | --- |
| I got warm and the rock went cooler | Warmth is jiggling, and it is passed on, not made | Belly hug: more bits touching, twice as fast |
| I could hardly move, then a hug woke me | Cold bits move slowly, and so does a body made of them | Sun seeker: the kin warm themselves when you rest |
| That stone took my warmth instead | Warmth runs from warmer to cooler, whatever the thing is | Feel first: tells which way warmth will run before a hug |
| Two rocks in one Sun, one hot and one not | Dark surfaces take in more of the light | Soot coat: Cindrift darkens its fur and soaks up the Sun |
| A little water and the hot rock went cold | The fastest bits leave as vapour and take their jiggling with them | Fine mist: spray that hangs and cools the air |
| The air over the hot rock carried you up | Warm air is spread thinner, so it floats | Updraft: warm the ground and make your own lift |
| Colours hanging in the mist | Each drop bends the Sun's colours by a different amount | Bow sense: Rillip looks to where a bow will stand |

## What is true to life, and what is not

True to life:

- Warmth is counted and never lost. When Cindrift gains, the rock loses the same amount. The unit tests add it up.
- It flows only from warmer to cooler, faster the bigger the gap.
- A dark rock in the Sun settles far warmer than a pale one. A shaded rock stays near the air.
- Evaporation carries off a great deal of warmth, and goes faster from a warmer surface.
- Air warmed from below rises. The kite sinks in still air and climbs over a rock that is clearly warmer than the
  air, over the fire, or over ground Cindrift has warmed. Wind meeting a hill is pushed up it, and lifts the kite too.
- The rainbow is placed, not painted. It is a ring 42 degrees from the point straight opposite the Sun, and shows only
  where there is mist in that direction. With the Sun in front of you there is none. The higher the Sun, the lower
  the ring sinks. A unit test checks the geometry, and one was photographed in play at 15:40 with the Sun 37 degrees
  up.
- The Sun, Moon, stars, air temperature, wind and rain are the classic game's almanac for the same valley and day.

Simplified:

- Sizes and speeds are chosen so that things happen in seconds. A real rock takes far longer to give up its warmth.
- Each body has one temperature all through.
- The kin are cold-blooded for the sake of the story. Their own bodies make no warmth at all.
- The lens is a picture of the idea, not a simulation of real atoms.
- Rain is drawn but does not yet wet the rocks.

## How it is built

Afield has its own small engine, written for it, in `src/afield/`. It draws with WebGL and reuses the classic game's
pictures, map, almanac and music.

- **The land** (`land.ts`, `water.ts`) is the classic map stood up: heights, a river that runs downhill, the pond, the
  falls, bridges and the sea.
- **The things on it** (`cutouts.ts`, `scenery.ts`) are the classic game's 1,678 trees, rocks, flowers and buildings,
  stood upright as flat cut-outs that turn to face the camera. Whatever stands between the camera and the hero, or
  right beside the camera, thins out into dots so the hero is never lost.
- **The sky** (`sky.ts`) puts the Sun, Moon and stars where the almanac says. Shadows lie away from the Sun and grow
  long when it is low.
- **The rules** (`rules.ts`, `game.ts`) know nothing about drawing. They are plain functions with unit tests.
- **Play** (`play.ts`) is walking, jumping, the kite, the camera, and kin that follow.
- **The words** (`content.ts`) are the wonders, the answers that do and do not fit, the tellings and the knacks.
- **Music and sound** are the classic game's own. Footsteps write notes, the kin have calls, and a talk has phases the
  music follows. Glow-flies at night and floating seeds by day light up on the music's notes.

The game saves in the browser every few seconds (`afield.save.v1`). Add `?fresh` to the address to start again.

## Controls

| | Keys | Touch |
| --- | --- | --- |
| Walk | WASD or arrows | Drag on the left of the screen |
| Look | Drag with the mouse | Drag anywhere else |
| Jump, and hold for the kite | Space | The round Jump button |
| Act (hold) | E | The big button, which names what it will do |
| Look close | L | Look close |
| Talk | T | Talk, or tap the leading kin when it has a question |
| Swap who leads | Q | Tap a kin |
| Notes | N | Notes |
| Back to the front page | | Home |

On the screen: the kin chips, Notes, Sound and Home sit in a top bar (two rows on a phone), with the time as a plain
label that cannot be tapped. All of them are at least 40 px tall with 14 px text. Sound says "Sound on" only once the
browser has let sound start; before the first touch it says "Tap to hear the valley".

## The reward, and what was left out on purpose

The pleasure is meant to come from three places: the world visibly answering what you did, the click when an
explanation fits, and a new ability that is a direct result of that click.

Left out on purpose: timers, streaks, daily rewards, loot, currencies, scores, counts of what remains, and anything
that punishes stopping. A wrong answer costs nothing and is treated as a reasonable thing to have thought. A question
waits for ever. The valley is the same when you come back.

## Checks

- `npm test` includes tests of Afield's rules and play: warmth and water add up, warmth never runs uphill, the
  kite's sink and climb, the rainbow's geometry, and that every wonder has exactly one fitting answer at each step.
- `npm run afield` (and `MOBILE=1 npm run afield`) plays a visit in a real browser against a dev server: walk, hug,
  talk with a wrong answer first, read the notebook, warm Rillip, fill, pour, fly the kite, look close, sound on and
  off, save and return.
- `npm run site` checks the built site: the front page shows the big Play card and the small Afield card together
  without scrolling (also on a phone), each one opens and draws, Home and the roadmap link work, and nothing asks
  the network for anything off the site.
- The Afield run also checks that the fire is near the middle of the first frame, that a hug shows both
  temperatures, that the walking tip goes, that the first cold-stone hug gets its honest answer, that the clock
  and every chip are fully on a 390 px screen, and that Home returns to the front page.

## Not built

Afield is an experiment with a thin slice of what it could be. As of this record:

- Two kin of the classic game's six: Cindrift and Rillip. Seven wonders.
- None of these has been made: spin and momentum (a top that keeps what you put into it), charge and lightning, light
  and shadow as something to carry, growth, sound, or a shrink-to-see-inside journey beyond the lens.
- Kin walk through things. The camera can still sit awkwardly among trees. Rain is faint.
- The explorer is still one fixed look, not the one made in the classic game's creator. There is no prediction
  before the first hug, and no glimmer pointing at the next wonder nobody has asked about yet.
- Performance on real phones is unmeasured. The checks run on a software renderer.
- Nobody has yet watched a child play it. Whether the talks help someone explain the ideas later is not known.
