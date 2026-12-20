# The curiosity trail

There is always one next question. It shows on the goal pill, an arrow at the screen's edge points to where to go, and tapping the pill opens a small card with the question, one plain hint and a "Show me" button. The rules live in `src/curiosity/trail.ts` (`nextQuestion`), and the arrow and the pill are kept current every frame by `src/field/beacon.ts`.

## The steps

1. **The shy kin.** "What does the shy one in the grass want?" The arrow points at the den where the kin hides.
2. **The wind seeds.** After the first kin joins, until the seed-boats sketch (`first-water`): "Where do the wind seeds go?" The arrow points at the river, in the direction the real wind blows from where the hero stands (or the nearest bank if it blows away from the river).
3. **The first valley event.** Until one has risen: "What will the sky do next?" with no arrow, because nothing real is there to point at yet. While an event is brewing (at any time) the pill asks about it ("What is that smoke over the heath?") and the arrow keeps its old look and distance.
4. **The first pattern page.** After the first event, when there is something to link: "Where have you seen this before?" The card opens the field book on Patterns. It ends when `g.linked` (written by the patterns package) has an entry.
5. **A kin ready to change.** "Your kin is glowing. What happens if you tap it?" This one comes before steps 2 to 4 whenever a kin is waiting (`awaitingEvolution`), and the card opens the kin.

After the last step the pill asks "What else is out there?" and points nowhere.

## When the pill shows

Before the first kin the pill stays away for the first 60 seconds after the page loads, and for 20 seconds after the child sends a seed (a clock blown or a seed landed), so the first screen stays quiet. After the join it always shows.

## Valley events

- The dice are the stated chance: `CHANCE` (0.2) per game hour, per kind the real weather allows. (`hash()` in `paint.ts` used to return -0.5 to 0.5, so about 70% of eligible hours brewed. It now returns 0 to 1 and a test checks the spread.)
- The kinds are looked at in an order that turns each hour, so fire does not always win.
- **The first event is guaranteed.** When no event has ever risen (`valley.day === -1`) and the first kin joined at least two game hours ago (`FIRST_AFTER`), the dice are skipped. The first kind the real weather allows at that hour rises. If the weather allows none, the game looks again the next hour. It never makes one up, and there is no new save field.
- In the test fixtures (120 seeds, five start hours) the first event rose within 3 game hours of the join in 74% of runs; in the rest the weather allowed none in that window and the next hour tries again.
- When an event passes by itself, its one line names what the weather really did: rain only with rain, fog is not called rain, and nothing "warmed" unless it did.
