# Kin moments: pacing and first steps

Playtest notes from the design lead, 2026-12-14. The world looked good, but as a player it was hard to tell what was going on. The game dropped the player straight into a moment with no warm-up. Things happened all at once: text popped up, bars changed, and every click did something. Events should be spread across the valley and come up naturally, not crowd one screen.

This doc says how we answer that. It builds on `kin-moments.md`.

## What went wrong

- Every valley event is placed within one screen of home: the orchard, the river bank by the meadow, the bean beds. The valley is about 1.2 km by 0.9 km, but the moments never use it.
- The test links start the moment on top of the player. The first thing a player sees is the middle of the moment.
- On screen at once: the goal line, every kin's health and stamina bars, pop words for each reaction, move labels, key caps for every command, the E prompt and the wild kin's calm bar.
- Nothing tells a new player what the moment wants, what their kin will do alone, or what the player can do.
- Flood water is drawn cell by cell, so its spreading edge looks blocky.

## Rules we keep to

1. **One new thing at a time.** A control or a kind of bar shows up only after the game has taught it.
2. **The player sees it coming.** An event shows from far away (smoke, a rising river, frost glitter) before it starts. The player walks there by choice.
3. **It starts small.** A moment begins quiet and grows slowly, so the player can watch the kin before anything is urgent.
4. **Quiet screen.** Show only what the player needs now. Health shows only when a kin is low or picked. Pop words only for what the player caused or what changes the goal, one at a time.
5. **A click does what it looks like.** A tap or click acts only on what it lands on: a kin card picks that kin, the prompt opens the question, a button does what it says. Taps on open ground do nothing new in a moment.

## The first moment is guided

The first kin moment in a save is always a calm, not an event: a wild kin that is too hot, with one of the player's kin beside them. A short line at the top speaks one step at a time and waits for the player.

1. "That wild kin is too hot. The heart bar shows how calm it is." The calm bar is the only bar on screen.
2. "Your kin will try to help on their own. Watch." The kin walks over and tries. It helps a little, not enough.
3. "You can help too. Something near here can cool it down. Walk to the glow and press E." Only the one feature glows. The E prompt is the only control on screen.
4. The question opens. A right answer sends the kin to use the thing. A wrong answer gets a kind hint and another try.
5. The kin calms. The end card says what the player did and the true reason it worked.

Later moments teach one more control each, then stop teaching:

| Moment | New control | Line |
| --- | --- | --- |
| 2nd | 1, 2, 3 (pick a kin) | "Two kin came this time. Press 1 or 2 to choose who goes." |
| 3rd | Q (call them back) | "Press Q to call your kin back to you." |
| 4th | R (bold or steady) | "Press R to make your kin bold or steady." |
| 5th | F (act together) | "Press F to make your kin work together." |

The guide remembers what it has taught (a save field). Key caps for a control show only after its lesson. A "Skip tips" button sits under the guide line.

## Events across the valley

Each event happens in a place that suits it, far from home:

| Event | Where | Why it happens there | What to protect |
| --- | --- | --- | --- |
| Grass fire | Heath and Bog, the dry heath | Dry heather burns fast in warm, dry, windy weather | The beehives downwind |
| Flood | Willow Banks, the low bank upstream of the Old Mill | The river spills first where its banks are lowest | The willow nests and the mill race |
| Frost night | The Reed Pond hollow | Cold air sinks and pools in low ground on clear, still nights | The young willow cuttings |

How an event comes up:

1. The real weather allows it, and the dice agree, at most once a game day (as now).
2. A sign rises at the spot that the player can see from a screen away: a tall smoke column, a pale band of high water, a glitter of frost. A small arrow at the screen's edge points to it, with the distance in metres.
3. One line says what and where, with a compass word: "Smoke on the wind, over the heath. Look west."
4. The moment starts when the player walks within reach, small at first. A fire starts as one patch and spreads slowly for the first half minute.
5. If the player never goes, the event passes on its own after a few game hours. Nothing is lost, and the line says so: "The rain put the heath fire out."

Only one event happens anywhere in the valley at a time, and none within 600 units of home.

Built spots (src/field/places.ts): the beehives stand at (-970, -122) on the heath, and the fire's centre lies 100 units upwind of them, so the fire always runs toward the hives. The flood is centred at (290, 356) on the east bank above the Old Mill, with the willow nests at (312, 356), about 30 m from the river's edge. The frost is centred at (-704, 486) on the Reed Pond's north-west shore, with four willow cuttings beside it. On a still, clear night the hollow round the pond is 2 degrees colder than open ground (cold air pools), which is the only place the weather rules differ. A brewing event is saved with the game (`Game.valley`), so a reload cannot start a second one the same day. It waits four game hours, then passes with a line that matches the weather then. A wild kin in trouble also shows a sign: a small mark above it, seen from a screen away.

## Test links

- `#playtest=first` starts a fresh save at the guided first moment.
- The event links start the player about 350 units from the spot, with the sign up and the arrow on, so the tester walks in the way a player would.
- The calm links start the player a short walk from the wild kin.

## Flood water

The flood's water is drawn as one smooth shape with soft, wavy edges that move a little, not as squares. Shallow water at the edge is lighter, so the player can see where it is spreading.
