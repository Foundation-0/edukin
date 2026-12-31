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
5. **A click does what it looks like.** A tap or click acts only on what it lands on: a kin card picks that kin, the prompt opens the question, a button does what it says. With a kin picked, a tap on the ground sends it there; otherwise a tap on the ground walks there.

## The first moment is guided

The first kin moment in a save is always a calm, not an event: a wild kin that is too hot, with one of the player's kin beside them. A short line at the top speaks one step at a time and waits for the player. The child thinks first, then acts.

1. "That wild kin is too hot. The heart bar shows how calm it is." The calm bar is the only bar on screen.
2. "Your kin will try to help on their own. Watch." The kin walks over and tries. It helps a little, not enough. A kin with no cooling move walks up to the wild kin, looks, and shakes its head, and the next line says that it does not know how to help yet. Nothing is said to have helped unless the calm bar really rose.
3. The prediction. Nothing glows yet. The card asks "It is too hot. What do you think will cool it?" with three pictures: the puddle, the Sun, a warm rock. It cannot be put off.
   - A wrong idea is tried on screen for three seconds: a warm rock or a patch of full Sun appears beside the wild kin, the helper goes to it, the wild kin leans to it and away again, and the calm bar stays where it was. The helper's own cooling waits while the child thinks, so nothing else moves the bar. Then the question comes back with one line of what was seen ("Spriglet tried it. The calm bar did not move.") and the true reason the idea fails.
   - The right idea lights the puddle.
4. "Yes! Water carries heat away. Walk to the glow and press E." (On a touch screen: "tap it".) Only the one puddle glows. The E prompt is the only control on screen. A tap or click on the glow itself works from any distance: the player walks there, and arriving is enough.
5. The helper goes to the puddle and uses water on the wild kin, and the kin calms.

The helper always has a real way to cool. A kin with a cooling move (Rillip) dashes to the puddle and uses it. A kin with none (Spriglet, the default starter, whose moves are Tail Sweep, Sun Sip, Twin Leaves and Sugar Rush) walks to the puddle and kicks water from it. That splash is a real wind-up that lands on the puddle and meets the same calming rule as any move. The end card says "You found the puddle, and Spriglet splashed water on Cindrift" only because a splash landed, and gives the reason that is true: water takes heat off a hot kin and carries it away as it dries. It never says shade, because shade was not used. If no splash landed the card only says the kin settled down. The wild kin's accident cooldown is set above the longest the guided moment can last, so it cannot scorch the puddle by accident.

When the wild kin is new to the player it joins with a welcome before the card: it runs to the hero, bounces, its tune plays and motes burst. The card waits for it.

Later moments teach one more control each, then stop teaching:

| Moment | New control | Line |
| --- | --- | --- |
| 2nd | 1, 2, 3 (pick a kin) | "Two kin came this time. Press 1 or 2 to choose one. Press it again where you want it to help." (touch: "Tap a kin, then tap where it should help.") With one kin out: "Press 1 to choose your kin. Press it again where you want it to help." (touch: "Tap your kin, then tap where it should help.") |
| 3rd | Q (call them back) | "Press Q to call your kin back to you." (touch: "Tap Come ...") |
| 4th | R (bold or steady) | "Press R to make your kin bold or steady." (touch: "Tap Bold ...") |
| 5th | F (act together) | "Press F to make your kin work together." (touch: "Tap Together ...") |

The guide remembers what it has taught (a save field). Key caps for a control show only after its lesson. A "Skip tips" button sits under the guide line.

On a touch screen there are no key badges anywhere in a moment. The command buttons carry a word instead (Come, Bold, Together), the kin cards (or a tap on the kin itself) pick a kin, and the glowing prompt reads "Tap · Look closer".

## The rest of a moment

- The command strip stays away until the player first does something (or a control is being taught), and shows only the controls taught so far.
- The team starts in a small arc round the hero, 36 to 48 units out, on the side of the event, so each kin is seen. With flames there the arc turns until everyone stands in the clear, and a kin with the fire in its way goes round it, so an event can be met from any side.
- **Sending a kin.** Pick one (its number, its card, or a tap on it), then tap the ground, or press its number again to send it to where you stand. It goes by a safe way round and does the move that helps there, at no cost and a little wider than usual. With no safe spot or no safe way there it hops, shakes its head and says so. A dotted line shows where it would go. Escape, or its card again, lets go of it.
- **Together** gathers for 1.2 seconds, and a kin in the middle of a move finishes it first.
- **Flames and high water push back.** A hero in the flames steps back to open ground ("Too hot! Step back.", said once), and high water slows the hero to a wade.
- **A frost night** lasts one minute. The kin see to all the plants but the one farthest from the child. Once the other three are seen to, the lead kin looks from the child to it and wonders. Walking to it (or sending a kin) saves it; left bare it freezes beside the covered ones, and the end card says so.
- A "Leave" button is always there (not in the guided moment). Some moments cannot be won, so Leave ends it as "You rested" with an honest line: what was reached so far, and that the kin are resting. No question follows.
- A "New: <reaction>" banner shows for 3 seconds, only when the player's team caused the reaction, with a "why?" button that opens the line. Reactions the world caused are still written in the Reactions book, quietly.

## After a win: explain it to your kin

When a moment is won and the team did something that explains it, the lead kin tilts its head (a "?" over it) and asks "Why did that work?" before the end card. See `kin-moments.md`, section "Explain it to your kin".

## The end card

It says what was saved and the true cause (only what was seen to happen), and then the change in the kin: the new learned icon and "Spriglet learned: <the line the child picked>". It no longer says "+3 xp". Together moves are printed by name. Reactions found are listed once.

## Events across the valley

Each event happens in a place that suits it, far from home:

| Event | Where | Why it happens there | What to protect |
| --- | --- | --- | --- |
| Grass fire | Heath and Bog, the dry heath | Dry heather burns fast in warm, dry, windy weather | The beehives downwind |
| Flood | Willow Banks, the low bank upstream of the Old Mill | The river spills first where its banks are lowest | The willow nests and the mill race |
| Frost night | The Reed Pond hollow | Cold air sinks and pools in low ground on clear, still nights | The young willow cuttings |

How an event comes up:

1. The real weather allows it, and the dice agree, at most once a game day. Once a kin understands one idea, the next event comes sooner (see [trail.md](trail.md)).
2. A sign rises at the spot that the player can see from a screen away: a tall smoke column, a pale band of high water, a glitter of frost. A small arrow at the screen's edge points to it, with the distance in metres. While the moment is on, the same arrow points back to what is being protected (or to the wild kin) if the child has walked out of sight of it.
3. One line says what and where, with a compass word: "Smoke on the wind, over the heath. Look west."
4. The moment starts when the player walks within reach, small at first. A fire starts as one patch and spreads slowly for the first half minute.
5. If the player never goes, the event passes on its own after a few game hours. Nothing is lost, and the line says so: "The rain put the heath fire out."

Only one event happens anywhere in the valley at a time, and none within 600 units of home.

Built spots (src/field/places.ts): the beehives stand at (-970, -122) on the heath, and the fire's centre lies 100 units upwind of them, so the fire always runs toward the hives. The flood is centred at (290, 356) on the east bank above the Old Mill, with the willow nests at (312, 356), about 30 m from the river's edge. The frost is centred at (-704, 486) on the Reed Pond's north-west shore, with four willow cuttings beside it, 34 by 30 units apart. On a still, clear night the hollow round the pond is 2 degrees colder than open ground (cold air pools), which is the only place the weather rules differ. A brewing event is saved with the game (`Game.valley`), so a reload cannot start a second one the same day. It waits four game hours, then passes with a line that matches the weather then. A wild kin in trouble also shows a sign: a small mark above it, seen from a screen away.

## Test links

- `#playtest=first` starts a fresh save at the guided first moment.
- The event links start the player about 350 units from the spot, with the sign up and the arrow on, so the tester walks in the way a player would.
- The calm links start the player a short walk from the wild kin.
- `tests/first-moment.mjs` plays the guided moment twice: with Rillip beside Spriglet, and with Spriglet alone (that one taps the glow from afar).

## Flood water

The flood's water is drawn as one smooth shape with soft, wavy edges that move a little, not as squares. Shallow water at the edge is lighter, so the player can see where it is spreading.
