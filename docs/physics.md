# Physics in the valley

The valley moves by a few real laws, and everything in it asks the same air, water and ground. This page says what they
are and what reads them. The code is in `src/physics/`. None of it draws and none of it uses the page, so all of it can be
run and checked by itself.

One rule stands above the rest: **what the child sees and what things feel are the same**. If the grass is slippery it is
white. If a seed slows down behind a tree, so do the streaks in the air.

## Units

Laws are worked out in metres, seconds and kilograms. The map is drawn small and the child is drawn big, so there are
four drawn scales, each used at one boundary (`units.ts`).

| Name | Value | Used for |
| --- | --- | --- |
| `MAP` | 2 units to a metre | places on the ground, slopes, the river |
| `AIR` | 7 units a second for wind of 1 m/s | seeds, leaves, motes, streaks |
| `WATER` | 22 units a second for a current of 1 m/s | things afloat |
| `BODY` | 60 units to a metre | legs, hops and thrown things |

## The fixed step

Physics always moves in steps of 1/60 second, whatever the screen does (`step.ts`). A picture runs as many steps as its
time calls for, never more than 3. A machine too slow for that runs the world a little slowly and never in big leaps.
Because every step is the same, the same start always gives the same result.

Most pictures fall between two steps. So the world remembers where things were one step ago and draws them part of the way
from there to where they are now (`pose` in `src/world.ts`, `late` in `src/play/view.ts`). That is why a walk is even at
30, 75 or 144 pictures a second. The hero and the companion are placed on the screen as a whole number of pixels from the
corner of the view, so they never shiver against it. `tests/motion.mjs` checks both.

Two rules when adding something that moves:

- Change it in the step, never in the drawing. Draw it `late` seconds back along its way.
- Time a check on the game's clock (`edumonDev.physics.state().tick`), not on the wall clock. A busy machine runs slow.

## The fields

`fields.ts` answers questions about one spot at one moment. All of it follows from the weather, the Sun and the land, and
nothing is saved.

| Question | Answer |
| --- | --- |
| `wind(x, y, z)` | The almanac's wind with its travelling gusts, weaker near the ground, weaker behind trees and houses, stronger inside a gust front (`air.ts`) |
| `open(x, y, z)` | The same wind at the same moment with nothing in its way. Compare it with `wind` to know how much shelter there is |
| `rise(x, y, z)` | How fast warm air climbs there (`heat.ts`) |
| `current(x, y)`, `depth(x, y)` | The river: slow on the inside of a bend, quick on the outside, quicker after rain (`water.ts`) |
| `ground(x, y)` | What the ground is, its slope, how wet it is and how well a foot grips it |

**Wind.** The almanac gives a new wind each game minute. The live wind eases to it in a few seconds, and its gusts are
carried along step by step, so a small change in the weather never throws the pattern somewhere else (`stepBreeze` in
`src/play/wind.ts`).

**Warm rock.** Sunshine warms rock more than grass, and rock stays warm for a while. Air over it climbs, at a speed that
follows the cube root of the heat, and leans with the wind as it goes. The law is real. Its size is a game choice
(`PLUME_GAIN`): a child who lets seeds go a few steps upwind of a sunny rock sees one of them climb about two times in
three. `tests/physics-rise.test.ts` counts it on the valley's own rocks.

**Frost and snow** (`frost.ts`). On a clear, still night the grass grows colder than the air, because it gives its heat to
the sky. If it falls below freezing and below the point where the air lets go of its water, hoar frost grows on it. It
melts bit by bit in the morning Sun, or as the air warms from 0 to 1.5 degrees. Snow that fell in the last hours lies
until it is above freezing. While a hard frost settles by Reed Pond, the pale patch there has frost of its own
(`hollowHoar` in `src/field/places.ts`), and the world adds it in. One answer, `white` in `src/world.ts`, is both drawn
and felt: thick frost has a grip of 0.45 and thick snow 0.5, where dry grass has 1. Hoar frost does not lie on
the paths, so on a frosty morning the path is the sure way to walk. These grips are game ratios, not measurements.

## What reads them

- **The hero and the companion** (`walker.ts`). They speed up and brake with the grip of the ground. Hills change the
  pace by Tobler's rule for walkers, with a quarter of the drawn slope, because the valley's hills are drawn far steeper
  than they would be to walk. The pace never falls below 0.75, wind and hill together. The companion keeps 32 units behind.
- **The view** (`camera.ts`): a spring that follows the hero.
- **Seeds** (`src/play/seeds.ts`): fall, drift, shelter, rising air.
- **Dandelion heads** (`heads.ts`): each seed has its own hold and lets go when the wind beats it.
- **Seeds on the river** (`src/play/floats.ts`): they take up the speed of the current, with a small push from the wind.
- **Loose things** (`src/play/loose.ts`): pebbles, cones, sticks and leaves, strewn by `litter.ts`, thrown by `hands.ts`
  and flown, bounced, rolled, skipped, sunk and floated by `bodies.ts`. A tap on open water lobs a pebble there (`lobTo`).
  The game gives the fields a `deck`, so what comes down on a bridge lies on its planks while the river runs on under it.
- **Breath** (`hands.ts`): two litres of air leaving through the lips, for as long as it lasts. The breath is a jet in the
  fields (`jets`), so seeds, standing heads and fallen leaves all feel it.
- **Plants** (`sway.ts`): springs that bend with the wind, swing past and ring, and part round whoever walks through.
- **Kin shows** (`shows.ts`, `say.ts`, run by `src/play/show.ts`): small experiments the companion does with its own body in
  these same fields, and sentences made from what the log measured. See [play.md](play.md).
- **Kin sight** (V, or a long press on the companion): arrows that ride the wind or the water for four seconds.
- **Streaks, shaken leaves, leaning plants, smoke and insects** read the same wind. Rain leans with the open wind, because
  it has fallen through all of it on the way down.
- **The log** (`log.ts`) writes down what happened with the numbers measured then: let go, landed, rose, floated. It is
  short and never saved. Anything the game says about motion must come from it.

`edumonDev.physics` in the dev build shows the state, any field at a spot, and the log.

## Good to know

- Some of `bodies.ts` (`pawful`, `flyLight`, `layLeaf`, `stepLeaf`) is used only by the checks.
- `fields.ts` gives a whole 8-unit cell the kind of its centre, except at the water's edge, which is exact. So a thing
  rolling close to a wall meets it a little early.
- A race between two leaves is read from the `floated` fact, which a racing leaf writes as it crosses the line.

## Checks

- `npx tsx --test tests/physics-*.test.ts`: the laws, the fields, and how often the wonders can be seen.
- `npm run physics`, `npm run walk`, `npm run motion`, `npm run hands`, `npm run shows` against the dev server, each also
  with `MOBILE=1`: the clock and fields in the page, the legs, how evenly it all is drawn, the hands, and one whole show.
