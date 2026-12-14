# Play: the valley answers back

This is the design record for the play layer. It sits on top of the three open pull requests (#5 deeper worlds, #6
the curious valley, #7 kin moments) and changes none of their rules. It changes what a child does in the first minutes
and what the valley does in reply.

## What was wrong

A new game opened on a dashboard: a goal pill, a level chip, a lead card, four dock buttons, an airship button, and a
line of text telling the player to tap a plant. Tapping a plant opened a panel. The panel held rows named
"Investigate", most of them locked. A row led to a form with steps and lettered choices, and the form ended with
"logged in your field book".

Every fact in those forms is true and carefully sourced. The trouble is the shape. The child's question was answered
by a panel, the world stood still while they read it, and the reward was a count going up. The valley was a menu with
scenery. The same shape repeats in kin moments (bars, command strips, noticing quizzes) and in the airship (a card for
each new thing in the sky).

## Six rules

1. **The world answers.** What the player does to the valley, the valley does something back, in the valley. No
   question the game raises is answered by a panel.
2. **Kin wonder first.** The kin are the curious ones. They show what they want and what they expect with their
   bodies, and the player learns by reading them and helping them.
3. **Predict with your body.** A prediction is where you stand or what you do, never a choice from a list. When the
   world does something else, that surprise is the lesson.
4. **Understanding is a new verb.** What the player works out lets them do something they could not do before. It is
   not a number, a badge or an unlocked row.
5. **Always something small, sometimes something grand.** Something delightful every few seconds (a plant nods, a
   seed flies), something that changes the situation every minute or two (the kin creeps closer), something to come
   back to after ten or twenty (your seeds have come up).
6. **One world, no rooms.** Nothing sends the player to a separate screen to learn. The field book is a memory that
   draws itself, not a menu of jobs.

## What is built

### The wind can be seen

The valley already had real wind: a direction and a speed from the almanac, for every minute of every day. Nothing
showed it but chimney smoke. Now gusts travel across the meadow in bands, flowers and tree crowns lean as each band
passes, and thin streaks in the air run downwind. Harder wind means more streaks, moving faster, and a deeper lean.
Reduced motion turns the lean and the streaks off.

### Dandelion clocks

Dandelion patches and the open meadow carry seed heads. They are the first toy.

- Walk through a clock and its seeds fly.
- Tap a clock, or press E beside one, to pick it. Tap again or press E to blow.
- Seeds ride the real wind. They go downwind, farther in a stronger wind, and farther from the hand than from the
  grass because they start higher.
- Over sunny bare ground and sun-warmed rock the air rises, and a seed crossing it sinks more slowly or lifts.
- In rain, fog or dew the heads are shut and nothing flies. They only drip.
- A seed that lands on grass may lie there, come up as two leaves a little later, flower the next day and carry a
  clock of its own the day after. A seed on the river floats off downstream. A blown head grows back in six hours.

None of this is explained to the player.

### The shy Spriglet

The first kin used to emerge from a card after the player had named three plants in forms. It now lives in the meadow
from the first minute, hidden in a tuft of long grass with its ears showing.

- Four seconds into a new game a gust shakes a few seeds loose. The Spriglet bursts out, leaps for them, and bounds
  back to its tuft. Nobody has said a word.
- Walk straight at it and it bolts, and trusts you a little less.
- Keep still and it peeks out, then creeps closer by itself. Patience alone brings it to your side, asking. It does
  not make it yours, but one gift of seeds after that always does.
- It cannot resist a seed. Send seeds its way and it chases them, and each head of seeds it catches from you is a
  gift. To send seeds its way you have to stand upwind of it, so the player works out which way the wind blows
  because they want something.
- After three or four gifts (fewer if you were patient first) it runs to you, bounces, and joins. There is no card
  and no cut: it becomes the companion where it stands, its tune plays, and the rest of the screen unfolds.
- It never crosses water and never runs from a fright for more than a moment. It goes to ground on the bank it is on,
  where the player can still see it.

The old way (name three plants, meet it by an oak) still works, for anyone who goes that way first.

Once it has joined, it still chases every seed. When the player picks a clock it bounds off downwind and waits where
the seeds will come over. It is predicting, and showing its prediction with its feet.

### Touch first, lens second

A tap on a tree, a shrub, a flower patch, a rock or the water now touches it. Trees shed leaves or blossom that drift
downwind, rocks knock and may send a beetle running, water rings. A second tap on the same thing, or a tap on its name
label, opens the lens as before. Nothing in the lens has been removed.

### First times

There are eleven things the game notices the first time they happen: the first puff of seeds, the first seed the kin
catches, the first seed that floats, the first time keeping still brought the kin closer, and so on. When one happens,
a small sketch lifts off the spot and drifts into the field book. Nothing opens.

The Sketches page shows each one as the child's own drawing, with a line saying what they saw and a question it left
open. The line states only what happened in front of them. There are no empty slots and no count of how many remain.

### A quiet screen

A new game shows the valley, the place name, the sky dial and the settings. The field book button arrives with the
first sketch. The goal, the level chip, the lead card, the dock and the airship arrive when the first kin joins, one
after another. Saves that already have a companion look the same as before.

Wonder chips ("Swallows! Tap to read") also wait for the first kin. A sighting before then is still written in the
field book, but no chip appears: it would sit in the middle of the screen, just where the child is playing, and a tap
meant for a dandelion would open a card.

A new game also wakes to a dry, breezy morning. The weather seed is chosen so that the first six hours have no rain,
fog or dew and a steady wind. After that the weather is the almanac's own.

## How it is put together

| File | What it holds |
|---|---|
| `src/play/wind.ts` | Gusts and the wind at a point. Pure. |
| `src/play/clocks.ts` | Where clocks grow, what a head looks like now, how a sown seed grows. Pure. |
| `src/play/seeds.ts` | A seed's flight and landing. Pure. |
| `src/play/shy.ts` | The shy kin's behaviour and trust. Pure. |
| `src/play/morning.ts` | The fine first morning. Pure. |
| `src/play/firsts.ts` | The first times and their words. |
| `src/play/save.ts` | The saved record (`game.play`) and its cleaning on load. |
| `src/play/view.ts` | Draws all of it in the valley and takes taps. |
| `src/play/sketchbook.ts` | The Sketches page. |
| `src/art/play.ts` | The pictures. |

The world calls the view through one optional `play` entry, the same way it calls battles and moments. Rules have unit
tests in `tests/play.test.ts`. `tests/play.mjs` plays the opening in a browser.

## What this does not do yet

This is one slice, built to prove the rules. The rest of the game still has the old shape.

- **The lens and its forms** are untouched behind the second tap. The next step is to move each investigation into
  the world the way seeds were: measure a shadow by standing in it, read the river by floating something on it.
- **Kin moments** still use bars, command strips and noticing quizzes.
- **The airship** still flies on a side-on map with chevrons and a card for each new thing. The seed rules are a
  ready start: rising air is already in the valley, and the same air could carry the ship.
- **Other kin** still emerge from instrument readings. Each needs its own toy, as the Spriglet has seeds: stones to
  stack or skim for Shardle, a stream to dam for Rillip, shadows for Horolune.
- **Wonder chips** ("Tap to read") still open a card of facts once the first kin has joined, and specimen name
  labels still sit over the play. A wonder should be something the kin notices and runs toward.
- **Sound** is short synthesised notes. The wind has no voice yet.
