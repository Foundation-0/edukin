# The curiosity trail

There is always one next question. It shows on the goal pill, an arrow at the screen's edge points to where to go, and tapping the pill opens a small card with the question, one plain hint and a "Show me" button. The rules live in `src/curiosity/trail.ts` (`nextQuestion`), and the arrow and the pill are kept current every frame by `src/field/beacon.ts`.

## The steps

1. **The shy kin.** "What does the shy one in the grass want?" The arrow points at the den where the kin hides. Once it trusts the child enough to leave the grass and come over, the pill asks "What is the shy one asking for?" and points at the kin itself.
2. **The wind seeds.** After the first kin joins, until the seed-boats sketch (`first-water`): "Where do the wind seeds go?" The arrow points at the river, in the direction the real wind blows from where the hero stands (or the nearest bank if it blows away from the river).
3. **A plant that grew in the night.** After a sleep, or a real day away, the nearest plant from a sown seed that looks different now: "What did the little seed turn into?" It is asked until the child has been to see it. See "Friends and mornings".
4. **A valley event.** While an event is brewing (at any time) the pill asks about it ("What is that smoke over the heath?") and the arrow keeps its old look and distance.
5. **The first pattern page.** After the first event, when there are two pictures to compare (`readyPair`): "Where have you seen this before?" Tapping the pill opens that very question. One sketch alone is not enough, since there is nothing to compare it with. If the child has only seen things of their own go with the wind, the pill asks "Does everything light go where the wind goes?" instead, and the arrow points at the nearest tree. Touching it drops leaves, which is the second picture. While the trees are bare it does not ask.
6. **The next kin still hiding.** One after the other, until all six are out (`kinCall` in `src/curiosity/calls.ts`). See below.
7. **A kin ready to change.** "Your kin is glowing. What happens if you tap it?" This one comes before steps 2 to 6 whenever a kin is waiting (`awaitingEvolution`). A tap on the pill, or on the kin, plays the moment at once, with no card between. While it waits, Spriglet stays by the hero and lets the seeds go by. A big chip says it in words only after 20 seconds without a tap.

When all six are out and nothing else is waiting the pill asks "What will the sky do next?" until the first event, and then "What else is out there?". Both point nowhere.

## The next kin

Each kin still hiding makes a call: one question, one plain hint and a real place. No call names a kin.

- **Only what can be done now.** The lens's own rule says whether something can be measured (`availability`), and the kin's own rule whether it can come out (`RULES`). A kin that needs rain is not asked about under a dry sky, and one that needs the Moon is not asked about by day. The child is led to another one and back again when the weather turns.
- **Which one.** First a kin that can come out now ("Someone is about to come out. Who is it?"), then a chance that will pass (a wet hour, thunder, the Moon, noon), then the kin whose sign the child looked at last, then the order Rillip, Shardle, Cindrift, Zipfinch, Horolune.
- **Where.** To the tool it needs, if that still lies where it was left. Otherwise to the sign, or to the place where the reading can really be taken.
- **Waiting.** When every one of them waits for the sky the pill says what for ("Who comes to the river when it rains?"), or asks about the night, and points nowhere.

The kin page, the pencil marks on the map and the sign in the valley all speak of the kin the pill is leading to. Its sign is out from the moment it is called (`refreshThings` in `src/world.ts`), and stays while it waits for the weather to come out. A tap on one that is waiting says what it waits for. Two signs follow the sky even then: the star is out only in the dark, and the air wobbles over a rock only while the Sun shines on it.

## Friends and mornings

- **A new friend stays.** All the kin on the team travel with the child: the lead beside them, the others in a line behind, in the hero's own footsteps (`src/play/tail.ts`). A tap on one opens its page. One that is ready to change glows where it stands.
- **It is welcomed where it came out.** While it comes out a line says what is happening. Then the view stays on it for its name and a heart, its first words float up, and it trots over to the others. There is no card (the older one is behind `#full`), except for a first friend found by naming plants and not in play: after its welcome one card says what a friend is.
- **The first friend** bounces on three notes of the chime and runs once round the hero, who hops with it (`src/play/cheer.ts`). With less movement on the hero only turns to it.
- **The controls wait their turn.** Nothing asks anything during a join. Then the kin's plate comes, the pill 1.3 seconds after it and the arrow 1.3 seconds after that (`AFTER_JOIN_MS`).
- **A new morning.** After a sleep the kin hops twice, runs toward the plant that changed and looks back. A child who was last here five real hours ago or more comes back to the next 06:00, so what was growing has had its night (`src/play/grown.ts`). The real time of the last visit is saved as `play.left` (optional, checked on load). A save without it, a clock set back, and a save in the middle of a battle or a flight wake nobody. If the page was left open with the field book or a card over the valley, the morning comes when that is closed.
- **Wonders wait for company.** Before the first friend a wonder is noted in the book and nothing is said, and it is not used up: the next sighting still counts as the first (`sharedBefore`). When the quiet after the join is over, whatever is in sight counts as new (`forgetWonders`).
- **Before the first friend** the cottage and the small flags answer with one line and no card. After dark the cottage offers its bed. A flag flies the way the real wind goes and hangs in a calm (`src/art/wind-flag.ts`). The projects behind the flags are part of the older game, and open only with `#full`.

## When the pill shows

Before the first kin the pill stays away for the first 60 seconds after the page loads, and for 20 seconds after the child sends a seed (a clock blown or a seed landed), so the first screen stays quiet. After the join it always shows, but for the moment a new friend is welcomed.

## Valley events

- The dice are the stated chance: `CHANCE` (0.2) per game hour, per kind the real weather allows. (`hash()` in `paint.ts` used to return -0.5 to 0.5, so about 70% of eligible hours brewed. It now returns 0 to 1 and a test checks the spread.)
- The kinds are looked at in an order that turns each hour, so fire does not always win.
- **The first event is guaranteed.** When no event has ever risen (`valley.day === -1`) and the first kin joined at least two game hours ago (`FIRST_AFTER`), the dice are skipped. The first kind the real weather allows at that hour, and will still allow for the next two hours (`lasts`, `HOLDS`), rises. If the weather allows none, the game looks again the next hour. It never makes one up, and there is no new save field.
- **Someone can always help.** An event the team has no move for brings a wild kin of its place (`GUEST` in `sim.ts`): a Rillip for a fire or a frost, a Shardle for a flood. It knows all its moves, comes out beside the team, is named in a line when the moment starts ("A wild Rillip came to help."), and goes home after. It never joins the team. So a lone Spriglet meets the same events as any team.
- A probe of 60 new games with a lone Spriglet, read through `tickValley` every 10 game minutes, saw the first event rise in all 60 within three game days (median 2.7 game hours after the join). With the wild helper and nobody steering, from any side, the fire was saved in 79 of 80 tries and the flood in 78 of 80.
- **The second idea comes sooner.** Two different ideas explained to a kin help it grow. While a kin of the team understands just one, the next event does not wait for another day: from five game hours after the last (`NEXT_AFTER`) the first kind the weather allows rises, a different kind first. In a probe of 40 new games the gap between the first two events was 5 game hours in the middle case (19 without this). It still asks the real weather, so it can be longer. `Game.valley.last` keeps the last event's kind and minute (optional, checked on load).
- If no event has risen a few hours after the guarantee could have fired (`EVENT_PATIENCE`), the trail moves on to a pattern page rather than wait for ever. The next kin is asked about all the while.
- When an event passes by itself, its one line names what the weather really did: rain only with rain, fog is not called rain, and nothing "warmed" unless it did.
