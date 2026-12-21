# The curiosity trail

There is always one next question. It shows on the goal pill, an arrow at the screen's edge points to where to go, and tapping the pill opens a small card with the question, one plain hint and a "Show me" button. The rules live in `src/curiosity/trail.ts` (`nextQuestion`), and the arrow and the pill are kept current every frame by `src/field/beacon.ts`.

## The steps

1. **The shy kin.** "What does the shy one in the grass want?" The arrow points at the den where the kin hides.
2. **The wind seeds.** After the first kin joins, until the seed-boats sketch (`first-water`): "Where do the wind seeds go?" The arrow points at the river, in the direction the real wind blows from where the hero stands (or the nearest bank if it blows away from the river).
3. **The first valley event.** Until one has risen: "What will the sky do next?" with no arrow, because nothing real is there to point at yet. While an event is brewing (at any time) the pill asks about it ("What is that smoke over the heath?") and the arrow keeps its old look and distance.
4. **The first pattern page.** After the first event, when there are two pictures to compare (`readyPair`): "Where have you seen this before?" Tapping the pill opens that very question. One sketch alone is not enough, since there is nothing to compare it with. If the child has only seen things of their own go with the wind, the pill asks "Does everything light go where the wind goes?" instead, and the arrow points at the nearest tree. Touching it drops leaves, which is the second picture. While the trees are bare it does not ask.
5. **A kin ready to change.** "Your kin is glowing. What happens if you tap it?" This one comes before steps 2 to 4 whenever a kin is waiting (`awaitingEvolution`), and the card opens the kin.

After the last step the pill asks "What else is out there?" and points nowhere.

## When the pill shows

Before the first kin the pill stays away for the first 60 seconds after the page loads, and for 20 seconds after the child sends a seed (a clock blown or a seed landed), so the first screen stays quiet. After the join it always shows.

## Valley events

- The dice are the stated chance: `CHANCE` (0.2) per game hour, per kind the real weather allows. (`hash()` in `paint.ts` used to return -0.5 to 0.5, so about 70% of eligible hours brewed. It now returns 0 to 1 and a test checks the spread.)
- The kinds are looked at in an order that turns each hour, so fire does not always win.
- **The first event is guaranteed.** When no event has ever risen (`valley.day === -1`) and the first kin joined at least two game hours ago (`FIRST_AFTER`), the dice are skipped. The first kind the real weather allows at that hour, and will still allow for the next two hours (`lasts`, `HOLDS`), rises. If the weather allows none, the game looks again the next hour. It never makes one up, and there is no new save field.
- **Someone can always help.** An event the team has no move for brings a wild kin of its place (`GUEST` in `sim.ts`): a Rillip for a fire or a frost, a Shardle for a flood. It knows all its moves, comes out beside the team, is named in a line when the moment starts ("A wild Rillip came to help."), and goes home after. It never joins the team. So a lone Spriglet meets the same events as any team.
- A probe of 60 new games with a lone Spriglet, read through `tickValley` every 10 game minutes, saw the first event rise in all 60 within three game days (median 2.7 game hours after the join). With the wild helper and nobody steering, from any side, the fire was saved in 79 of 80 tries and the flood in 78 of 80.
- **The second idea comes sooner.** Two different ideas explained to a kin help it grow. While a kin of the team understands just one, the next event does not wait for another day: from five game hours after the last (`NEXT_AFTER`) the first kind the weather allows rises, a different kind first. In a probe of 40 new games the gap between the first two events was 5 game hours in the middle case (19 without this). It still asks the real weather, so it can be longer. `Game.valley.last` keeps the last event's kind and minute (optional, checked on load).
- If no event has risen a few hours after the guarantee could have fired (`EVENT_PATIENCE`), the trail moves on to a pattern page, or to "What else is out there?", rather than wait for ever.
- When an event passes by itself, its one line names what the weather really did: rain only with rain, fog is not called rain, and nothing "warmed" unless it did.
