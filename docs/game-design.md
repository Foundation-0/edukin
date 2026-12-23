# Learning with a companion

Edumon lets players explore a valley where the creatures come out of what the player learns. A prediction unlocks a move the player can try immediately. Three correct predictions and a pattern the player works out in the valley let a companion evolve. Battles earn XP and no longer unlock evolution.

## From the meadow to the ridge

A new game starts at 08:00 on 15 May with no companion. The player has a field book, a stick and tape and a hand lens, and a tally counter lies near the start. For the first two minutes the lens glints toward the nearest plants. A leaf creature, Spriglet, comes out once the player has named three plants. Section "Companions come out of learning" below has the rules for all six.

Learning how leaves use light gives Spriglet Sun Sip, a move that always leaves a wild creature at least 1 HP. Catching is retired. Once a kind has come out, wild ones of that kind roam the valley and can be met for practice, lessons and XP. The other five come out in their own parts of the valley, and Horolune appears once the player has watched the Moon.

Players use predictions about altitude, motion and satellite clock drift to unlock Peak Pulse, Slow Time and Orbit Shift. The [science notes](science.md) distinguish the real experiments from the creatures' fictional powers.

## Decisions and rewards

| Decision | Effect |
| --- | --- |
| Study | A new correct prediction earns 6 XP. Retries and reviews cost no turn and give no extra XP. |
| Pick a move | Start with a basic hit. The three lessons unlock a precision hit, a move that initially blocks 8 damage while attacking, then a signature move. The next enemy hit is visible before choosing. A small arrow and an "i" button show when today's sky makes a move stronger or weaker, and why. |
| Meet a wild one | Only kinds that have come out can be met. They are already on the team, so a battle is practice and there is no Catch button. |
| Switch partners | Switching is free. Only partners that act in a win or catch earn 18 XP each. A move, throw or berry counts. |
| Recover | A berry starts out restoring up to 20 HP and costs a turn in battle. Resting at the cottage heals the team, refills three berries and moves the clock on to 06:00. |
| Leave | Fleeing keeps current HP and progress. If the whole team tires out, everyone recovers and keeps their progress. |

## Fieldwork with two companions

A lesson used to help only the companion that taught it. Fieldwork gives the player a reason to remember it when a different partner needs help. At Harvest Lift, Zipfinch explains what the crane can pick up. Spriglet’s lesson about comparing plants lets the player design a fair test of the crane.

Three ideas come from MetaMap. Its engine keeps different kinds of practice separate, one activity can advance several skills, and the interface shows what to do when progress stalls. Edumon uses the same ideas on a smaller scale.

1. Learn the two partner lessons in either order. The journal keeps credit for each one. It lists ready projects first and gives a direct route to the next missing lesson or companion.
2. Visit the flag. Make two decisions that apply the lessons together. A missed prediction gives a hint. The scene changes after each correct choice.
3. The first success gives both partners 3 XP each and raises one shared skill by one rank. Either project in a pair can earn the first rank. The second needs the other project. Reviews and repeated battles cannot earn these ranks.

| Skill | Projects | Starting benefit | Rank 1 | Rank 2 |
| --- | --- | --- | --- | --- |
| Observation | Sunbeam Nursery, Lost Labels | Sure catch at 40% HP or less | 45% | 50% |
| Fair tests | Harvest Lift, Summit Signals | Block 8 damage with a shield | 9 | 10 |
| Prediction | Mist Catcher, Fossil Trail | Heal up to 20 HP per berry | 24 | 28 |

Ranks belong to the team in the game. They make no claim about a player's real abilities. The projects are optional and have no deadlines or decay. Evolution needs three lessons and a pattern the player found.

Catching is retired, so the Observation rank and the Beacon keeper job below, which raise the sure-catch limit, no longer change play. The skill tree and journal still list them.

## Choosing a signature move

The third lesson gives each partner a different reason to take the lead. Battle buttons show damage with the current bonus already included. The team summary shows base damage and the condition for a bonus.

| Move | When to choose it |
| --- | --- |
| Sugar Rush | Recover up to 6 HP from stored sugar before the enemy strikes. At full health, consider a shield instead. |
| Solar Flare | Start with a burst of heat for 12 extra damage while the foe has full HP. |
| Flash Flood | Send water to teammates on the sidelines. Each recovers up to 4 HP, even if too tired to fight. Rillip takes the incoming hit. |
| Coil Surge | Let the coil build up. It adds 6 damage on turn two and 12 from turn three onward. |
| Marble Crush | Use the pressure of a big hit for 12 extra damage. If the foe survives, the hit still lands. |
| Orbit Shift | Slip past a big hit and advance to the light tap. Other attacks land as usual. |

## What to preserve

The capability ID is `companion-growth`. The [rules](../src/game.ts) own growth, encounters and local saves. The map and screens use the same species IDs, read the unlock rule and show the result of each action. The [lessons](../src/lessons.ts) supply three ordered predictions for each species. A saved encounter includes whose turn it is, who acted and the last message.

Since the Curious Valley (capability `curiosity`, below), a companion evolves when its three lessons are done and the player has found a pattern in its domain (`canEvolve` in [emergence.ts](../src/curiosity/emergence.ts)). A wild kind can be met only after it has emerged (`canEncounter`).

The world and interface lead accepted this split and asked for one shared rule to unlock Horolune. During the balance review, free switching let an entire team evolve without acting. Recording the partners who take actions closes that shortcut while keeping switches free.

The [rules tests](../tests/game.test.ts) exercise all 72 legal collection orders using the map's species list. Each new partner can lead the next catch after just one lesson, with no healing or lucky throws. The catch rules stay in `game.ts` for these tests and for old saves. A new game never reaches them.

The tests also check all six signature moves, evolutions by pattern, retries and resuming a battle. They do not measure what players remember.

For the next playtest, ask a player to explain which effect makes a satellite clock gain time and how they chose a move before a big hit. Check whether they found both clues without help.

### Fieldwork and saved progress

The design review called for pairs of companions and a separate reward for solving a new problem. The rules and interface share [project requirements](../src/projects.ts) and [rank calculations](../src/fieldwork.ts). The [journal](../src/field-guide.ts) and [world](../src/world.ts) use the same [flag locations](../src/sites.ts). A flag can change state without a separate save entry.

Existing saves keep their team and encounters. Only completed project IDs persist as new achievements. Leaving halfway through a two-step task restarts that task. A battle started from a project also remembers its starting project so the catch screen can point back there.

The [rules tests for fieldwork](../tests/fieldwork.test.ts) cover both lesson orders, one-time rewards, all three benefits and old saves. The [browser test](../tests/fieldwork.mjs) starts the nursery with a fresh save and uses a trained team for the other five routes. Desktop and touch runs use the offline build.

A review found that the cheapest project could send a player who chose Mist Catcher back to Sunbeam Nursery after a catch. The browser test now checks that the chosen project survives even a reload in battle. A visual check also caught three flags behind trees. Check the standing view as well as the route when adding flags.

In the next playtest, ask a player why the two crane trials should use the same packet and distance. Then ask which teammate helped them decide. Automated tests cover the choices and rewards. Whether players can explain the connection later remains open.

## Extending the valley

Give each new companion a question worth following into the world. Horolune asks whether two clocks always agree. Its wings are a story device. The actual tests compare clocks at different heights, isolate motion, then ask the player to combine both effects in a satellite.

Keep a species ID stable through evolution. Its names and moves are in [species.ts](../src/species.ts), and nowhere else: Afield reads them from there too. Add its rules and signature effect in [game.ts](../src/game.ts), three questions in [lessons.ts](../src/lessons.ts), and matching demonstrations in [study.ts](../src/study.ts).

Give it a way to come out too. Add its learning needs and world condition to [emergence.ts](../src/curiosity/emergence.ts), its story, sign and sound to [lore.ts](../src/curiosity/lore.ts) and a sky factor for each move to [conditions.ts](../src/curiosity/conditions.ts). Name the patterns that let it evolve in its lore entry.

Add both forms to [the sprite set](../src/art/creatures.ts) and a reachable home to [the valley](../src/land.ts), with its place in [geography.ts](../src/curiosity/geography.ts). Update collection totals, the journal, member greetings and the browser tests together.

[The journey test](../tests/journey.mjs) plays through a retry, a mid-battle reload and a river crossing on desktop and mobile. The map used to place a sign marker over Zipfinch on phones. Keeping the sign on the trail freed the map target. The test checks every marker at 320 and 390 pixels wide.

[The offline collection test](../tests/collection.mjs) completes all 18 lessons, uses each signature move, evolves all six species, reloads and restocks at the cottage.

## From a pair to a discovery

The garden adds two ways to grow a collection under `companion-growth`. The [original Little Alchemy guide](https://littlealchemy.com/hints/) describes discovery through trial and error. Its [sequel’s guide](https://hints.littlealchemy2.com/) lets players experiment freely with pairs. In Edumon, a pair raises a question. The player has to work out which conditions would make the result possible.

* **Origins** is available immediately. [Discovery rules](../src/origin-rules.ts) define eight starters and six discoveries. A spark can lead to fire, which can supply heat to melt iron. Heat and buried rock follow a separate path to magma. The [album](../src/origins.ts) shows the parents, the physical explanation and a link back along the chain.

  Completing the set raises the cottage refill from six orbs to seven. Orbs are no longer used for catching, so the milestone stays in the album and changes nothing in play.
* **Breeding** uses the companions that have come out. [Recipes](../src/breeding.ts) require one lesson with each wild parent. A correct prediction hatches a new Edumon and adds one damage to each partner’s basic attack. Dewbud and Magmite can become parents of Caldera. All five hatchlings stay in the [garden](../src/garden.ts) and both parents stay available.
* An incorrect prediction costs nothing. Each reward comes from a distinct discovery or hatchling ID. A save from before the garden starts with two empty lists. The loader removes unsupported IDs and descendants without their parents. The battle roster stays the same.

The [science notes](science.md) describe the conditions for each discovery. The [rules tests](../tests/origins.test.ts) check the electrical sequence separately from molten rock. [Garden tests](../tests/breeding.test.ts) cover inheritance and repeated attempts. The browser runs follow both chains through a reload and check their effects on battle damage and supplies.

In the next playtest, ask someone to get a second result from iron, then explain why Ferrush and Magmole have different names. See whether the family album helps them reconstruct the conditions later.

## The living collection

The [roadmap](../src/roadmap.ts) pairs a proposed order of work with a sample collection. The design uses two real projects to show how a fair test learned with plants can help with an electromagnet. The example runs without reading the game save.

The [journal](../src/connections.ts) now reads the player’s actual save through the [learning bridge](../src/backend/edumon-bridge.ts). A player can follow a discovery back to its parents, study the missing lesson and return to the same page.

The [skill tree](../src/growth.ts) collects practice across different projects and offers a place to plan an experiment. The [notebook](../src/notebook.ts) keeps text in the browser. A future entry could include sketches and repeated measurements.

The build makes two separate pages. This lets both use the same art without introducing a shared script that the single-file game would need to download. [Browser checks](../tests/roadmap.mjs) follow the game link to all five stops and back under a project URL. They also check that the example leaves the save unchanged.

## Learning in motion

The purpose of `companion-growth` extends to the explorer. A lesson should change what the player can do with a companion and what they can notice in the same place on their next visit.

* In an encounter, steer with arrows or drag from the blue light. Each star adds two damage. Collect at least one and avoid every cloud to dodge. A learned lesson splits the trail. Either side earns the middle star. Meeting the goal adds four damage. Release early to reset. The move controls remain available.
* The [route rules](../src/route-science.ts) reverse objectives. A player who helped a leaf make sugar might need to stop photosynthesis next. Each lesson tracks two goals, prioritizing unfinished ones. The [skill tree](../src/practice.ts) shows the next goal and the notebook invites the player to teach the idea to their partner. The game leaves the explanation for the player to judge.
* The [trial scenes](../src/study.ts) and [bean beds](../src/bean-model.ts) share the same limiting factor. Change one variable, grow both plants for a week and return to the field to see the leaves. Spriglet’s lessons reveal sugar production, how to compare the two beds and what limits their growth.
* The [expedition](../src/sky/expedition.ts) uses a separate crew so a new guardian never changes the requirements for Horolune. [Island rules](../src/sky/learning.ts) use the backend graph to combine three repairs and their encounters at Stormcrown. A charged trail asks the pilot to use one of those repairs again. A saved turn survives a reload. A partial stroke or unfinished puzzle starts over.
* [Explorer levels](../src/skills.ts) count 18 lessons, six field projects, five hatchlings, six Origins discoveries, four sky repairs, a fair test and four contracts. Each counts once and adds one level. Field discoveries add levels more slowly, as described under Peers below. The map draws job requirements from the same rules that check a delivery.
* The build takes skill names from the MetaMap catalog. Career suggestions and personal observations give players something to investigate outside the game. Neither certifies competence.

| Job | Unlock | Earn after delivery |
| --- | --- | --- |
| Grower | Leaf Kitchen and a fair comparison in the beds | One more berry at rest |
| Water keeper | Rillip’s first lesson and the Bellwater repair | Four more HP per berry |
| Millwright | Zipfinch’s first lesson and the windmill repair | Two more points of shield protection |
| Beacon keeper | The first three contracts and the lighthouse repair | Ten percentage points added to the guaranteed catch threshold (no effect now that catching is retired) |

An integration playtest found that a learned precision move could leave a familiar creature at one HP indefinitely. The battle rules now pick a basic strike for a rematch or an empty orb bag. The reviewer verified both cases with a pointer.

The [rules test](../tests/expedition.test.ts) covers both and the [browser test](../tests/flow.mjs) plays a first catch, a rematch and a charged sky duel. The [journal checks](../tests/connections.test.ts) compare the backend graph with the playable requirements, including incomplete saves.

Next, ask a player to make more sugar after brighter light stops helping. Watch which path they take in battle, then see whether they can design a bean comparison without a hint. A week later, ask them to explain why the result changed. Automated checks can verify a reward. Retention needs a player.

## A world you can measure

The capability ID is `living-world`. The owner set its purpose: “I want nothing in the world to feel fake. The trees right now are just artificial constructs. Everything should be interactive and relevant and pertain to the learning process and journey.”

The valley’s trees, bushes, flowers, rocks and river used to be painted scenery. Each is now a specimen with its own data. The first valley had 693. The wider valley has 1,682 of them across 48 kinds: 748 trees, 392 flowers, 235 shrubs, 126 rocks, 98 fungi, 34 structures, 41 river reaches and 8 mosses (see below). A test pins the total.

Specimens in the outer rows of the border forest stand past the walkable edge, so the field book counts only those a player can stand beside. Press E at one and the [lens](../src/living/lens.ts) lists what can be measured there.

The player reads the tape, counts the rings or stops the watch. The instrument never prints the answer. A finished reading goes into the [field book](../src/living/fieldbook.ts), which keeps the newest 240.

The valley runs on a clock. One second of walking is one valley minute, and a new game starts at 08:00 on 15 May. It started on 22 March until the Curious Valley moved it to a day when leaves are out and the insects fly.

The [almanac](../src/living/almanac.ts) moves the Sun, the Moon, the weather and the seasons with that clock. Shadows point away from the Sun, crowns change with the season and the river runs faster after rain. The [science notes](science.md) list each model and what it leaves out.

### What must keep holding

* Every number the player sees comes from the specimen’s data or the almanac. The same specimen at the same moment gives the same reading. Nothing is rolled when a panel opens.
* Where a thing grows has a reason the player can find. Willows and alders stand within 45 m of the river. In the first valley pines and spruces grow only on the ridge and apples only in the orchard. Fly agaric comes up within 12 m of a birch, pine or spruce.
* The rocks follow one map. Granite forms the ridge. Marble, slate and quartz lie beside it in Crystal Grove. Limestone lies near the river and east of it, sandstone to the west and basalt in the far south. The wider valley adds its own rocks, listed in the science notes.
* Guessing earns nothing. A missed step gives a hint and a free retry. A pattern opens only when its readings make a fair test, and it pays once. A tree, bush, flower, fungus or rock stays unnamed until the player works out what it is.
* The living world adds to a save and takes nothing away. A save from before this work gets a clock and an empty field book on first load. The creatures, cottage, sign, flags, mooring and bean beds stayed where they were. They still answer E and a tap before a specimen does, so the cottage and the signpost are examined from a button in their own panels.

### Instruments and patterns

The [kit](../src/living/kit.ts) holds twelve instruments. New games start with the stick and tape and the hand lens, and find the rest lying in the world. Finding one puts it in the kit at once and asks one question about how it works. A wrong answer costs nothing.

Old saves keep the instruments they had. A lesson still earns the matching one for them, and it waits in the field book until the player answers the same question. The lantern and the net are found only in the world. Counting ripe fruit on a bush and sighting the Sun along the standing stones need no instrument.

| Instrument | A new game finds it | An old save also earns it by | What it measures |
| --- | --- | --- | --- |
| Stick and tape | In the kit from the start | | A tree’s height from two shadows, and the girth of its trunk |
| Hand lens | In the kit from the start | | The leaf, flower, fungus, rock and moss keys that name a kind |
| Tally counter | On a flat stone near the start | Spriglet’s first lesson | Insect visits to a flower patch in 30 seconds, and animals on a log |
| Increment borer | In the roots of the hollow oak in Old Wood | Spriglet’s second lesson | The rings in a tree core, and which years are thin |
| Thermometer | By the cottage door | Cindrift’s first lesson | Air temperature at a built thing and water temperature at the river |
| Stopwatch and float | In the reeds by the middle bridge | Rillip’s first lesson | The time a cork takes to float 10 m, the gap from flash to bang, wheel turns and drips |
| Compass | In the middle of the stone ring | Zipfinch’s first lesson | The direction and length of a stick’s shadow, and the needle’s swing near the lodestone |
| Scratch kit | In a crack of rock in Crystal Grove | Shardle’s first lesson | A hardness bracket from a fingernail, a copper coin and a steel nail |
| Vinegar dropper | In the moss in Crystal Grove | Shardle’s third lesson | Whether a rock fizzes, which shows it holds carbonate |
| Pocket almanac | On the cottage windowsill, after the first dusk | Horolune’s first lesson | A three-day outlook, and rests until a chosen sky event |
| Lantern | On a nail by the Old Mill door | Found only | Light for Echo Cave and for timing its drips |
| Pond net and tray | At the edge of Reed Pond | Found only | What lives in a pond, counted in a white tray |

A [pattern](../src/living/patterns.ts) fills from the newest readings in the log that fit. It names its fairness rule and says what is still missing. When the set is fair, the player picks the conclusion from three. Each pattern names the companion who cares most about it. A wrong conclusion gets a reply to that very idea and a pointer back to the readings, not the explanation. A pattern found after a wrong try pays no XP.

| Pattern | Readings | Fair when | Conclusion | Companion |
| --- | --- | --- | --- | --- |
| The midday shadow | Three stick shadows: before 10:00, between 11:30 and 12:30, and after 14:00 | All on the same day | At midday a shadow points north and is at its shortest | Zipfinch |
| One Sun for every tree | Two tree heights | Different trees at least 1 m apart in height, measured within 30 minutes, with the taller tree's shadow the longer | The taller tree has the longer shadow, in the same ratio as the stick’s | Horolune |
| Thirsty trees | Three leaf keys: a willow or alder and two other trees, each logged with its distance to the water | The two others are different trees and each stands at least 20 m farther from the water than the first | Willows and alders stand closest to the river because they tolerate wet ground | Spriglet |
| Thin years | Two ring counts on trees at least 15 years old | Different trees that share a thin year | A dry year slows every tree, so the same rings are thin in both | Spriglet |
| The cool ridge | Two shade temperatures, one below 30 m and not in a hollow, one above 150 m near the summit | Same day, within 15 minutes, the high reading cooler | Air cools about 6.5 °C for every kilometre of height | Cindrift |
| Sun and shade | Two temperatures at one built thing, in Sun and in shade | Within 20 minutes, the Sun reading higher | The shade reading is the air. The Sun heats the thermometer itself | Cindrift |
| The fast outside | Two river speeds, on the two banks of one bend | Within 60 minutes, the outer bank faster | Water runs fastest round the outside of a bend and wears that bank away | Rillip |
| Three rock families | Three rock keys, one from each family | Any time | Igneous rock cooled from melt, sedimentary rock built up from grains, and metamorphic rock was changed by heat and pressure | Shardle |
| The fizzing stone | Three vinegar tests: limestone, marble and a rock that stays quiet | Any time | Marble is limestone changed by heat and pressure, so it still holds calcium carbonate | Shardle |
| After the rain | Two river speeds at one spot, after under 1 mm and 6 mm or more of recent rain (48 hours, newer rain counting most, the total the river follows) | The wet reading faster | Rain runs off the land into the river | Rillip |
| Warm wings | Two visitor counts at one flower patch | The sunny count at least 5 °C warmer, and higher, the cooler count taken dry, with wind of 8 m/s or less in both counts | More insects visit in warm sun | Spriglet |
| The long winter shadow | Two midday stick shadows, one of them on a winter day (1 December to 28 February) | At least 60 days apart, the winter shadow at least 0.1 m longer | The midday shadow is longest in winter, when the Sun is low | Horolune |
| The stone calendar | Two sightings from the centre stone at sunrise or sunset | The Sun stood over stones for two different days: June, December or an equinox | The stones mark where the Sun rises and sets near the longest and shortest days, and at the equinoxes | Horolune |
| Counting the storm away | Two thunder timings | Two different storms at least an hour apart, one 3 km away or closer and one 5 km or more away | A longer gap means the lightning was farther away, because sound is much slower than light | Zipfinch |
| Where the cold settles | Two shade temperatures at dawn, one in a hollow at least 2 m deep and one on open ground | The same morning, within 30 minutes and within 2 hours after sunrise, the hollow colder | Cold air is heavy. It slides downhill and pools in the lowest places | Cindrift |
| Damp and dark | Two log counts | Different days, each with more animals on the damp side | Woodlice lose water through their skin, so they gather where it is damp and dark | Spriglet |
| The wheel and the rain | Two wheel counts in 30 seconds | After under 2 mm and after 10 mm or more of rain in 48 hours | More rain runs into the river and the mill race, so more water pushes the paddles | Rillip |

### Peers

`companion-growth` supplies the lessons. In an old save a lesson raises a companion’s mastery and the kit reads that number to earn an instrument. In return, a found pattern gives every teammate 3 XP through the same [rule](../src/game.ts) a field project uses.

The lead companion [says one true thing](../src/living/remarks.ts) about the specimen in front of it, using the day’s own numbers. A remark never states a value that an investigation asks the player to measure. Ripe fruit on a bush can be picked once a season for one berry, up to two above the bag’s usual limit.

The cottage rest heals and restocks as before. It now also moves the clock to the next 06:00. Waiting in the sky view moves the clock and heals nobody. When the living world landed, the battle rules, catches and the rule that wakes Horolune did not change. The Curious Valley changed all three, as described below.

[Explorer levels](../src/skills.ts) count each kind the player names, each pattern found and each instrument claimed beyond the starting two. That adds up to 62 field discoveries (35 kinds, 17 patterns and 10 instruments) beside the earlier 44 milestones, each counted once. A fresh save has none of them. The level is 1, plus one for each skill-tree milestone, plus one for every five distinct field discoveries.

The skill tree counter shows only its own milestones, so it cannot read above 44, and it lists the field discoveries beside it.

### Where it lives

* The [contract](../src/living/types.ts) names every specimen field, instrument, investigation and pattern.
* [Taxa](../src/living/taxa.ts) hold the facts and sources for each kind. Each one stands in the [table](../src/living/specimen-table.ts), first placed by its ecology, and [specimens](../src/living/specimens.ts) reads it ([how to move or add one](science.md#moving-or-adding-a-plant)).
* [Investigations](../src/living/investigations.ts) turn a specimen and the sky into steps, then grade the answers. [Saved state](../src/living/state.ts) restores only ids the contract knows.
* The lens, the field book and the [sky view](../src/living/skyview.ts) are the panels. The [close-up scenes](../src/art/closeups.ts) draw each scale from the numbers the step holds.
* The [world](../src/world.ts) draws each sprite from the [specimen art](../src/art/specimens.ts) and casts its shadow along the Sun’s bearing.
* The [main script](../src/main.ts) owns the clock. It repaints the dial each minute, refreshes the world each day and saves each hour.

Ten builders wrote these files side by side against the contract. Integration found three copies of the rule for what to call a specimen, and they disagreed about water, built things and the stones. One function now serves the world, the lens, the field book and the prompt. A height reading also named the tree before the leaf key had.

A test now pins that a measurement never names an unidentified tree.

The birch polypore fact says it grows only on birch, yet the generator had put one on an alder. The generator now reads the host from the taxa, so the valley has three brackets, all on old birch. Placement rules that read from the taxa cannot drift away from the facts the player is shown.

### What the tests cover

Eleven living test files hold 210 tests. The five rules files (almanac, investigations, patterns, specimens, taxa) hold the most, and the [curious tests](../tests/living-curious.test.ts) cover the wider valley.

* The [almanac tests](../tests/living-almanac.test.ts) check the Sun at the equinox and solstices, the Moon’s phases, and that pressure falls before every rain.
* A [checker in Python](../tools/verify-almanac.py) shares no code with the game. It recomputes the sky at 600 random moments and 8 fixed anchor moments and agrees on all 50 checks.
* The [taxa tests](../tests/living-taxa.test.ts) check that every kind has facts, a source and plausible traits.
* The [specimen tests](../tests/living-specimens.test.ts) check each placement rule above. They also check that every creature, project site, the cottage door and the sign can still be reached.
* The [investigation tests](../tests/living-investigations.test.ts) run all 23 on real specimens, including each refusal. The new ones are covered in [the wider valley tests](../tests/living-curious.test.ts) as well.
* The [pattern tests](../tests/living-patterns.test.ts) open all 17 patterns from readings the game can produce, block unfair sets with a reason and pay each reward once.

The [browser test](../tests/living.mjs) plays a fresh save on desktop and touch. It examines a tree, logs a height after one wrong reading, names the tree with the leaf key, opens the field book and the sky view, rests at the cottage, reloads and loads a save from before this work.

Only the height and the leaf key run through the real panels in a test kept here. Builders drove 14 more investigations, the pattern conclusions and the instrument claims through the panels with scripts that are not in the repository. The same holds for reading tapes and thermometers back from the drawn pixels.

The seven investigations added for the wider valley have rules tests, and their close-up scenes had not been driven through the lens when this was written. No test covers a screen reader. Sound is covered only by rules tests of its levels and note timing. None measures what a player understands.

### For the next playtest

* Give a new player no instructions. See whether the first hint and the “?” marks bring them to press E at a tree within a minute.
* Ask how tall a tree is. Watch whether they read both shadows off the tape or look for a printed answer. Then ask why the stick helps.
* After they name a willow and two other trees, ask why the willows stand where they do before they open the pattern.
* Ask why the two readings for The cool ridge must be taken within the hour.
* A wrong conclusion gets a pointer back to the readings, and the explanation comes only after the right answer. Watch whether the retry comes from their readings or from a lucky guess among three choices. The same applies to an instrument’s prediction.
* Every fifth field discovery raises the explorer level. Ask whether that pace felt earned beside a lesson.
* Without the pocket almanac, the cottage is the only way to reach morning. See whether a player who needs sunrise finds it.
* On a phone, a tree behind the airship or a hazel bush cannot be tapped. Note where taps go astray.
* A week later, hand them a metre stick outdoors on a sunny day and ask for the height of a real tree.

## Companions that come out of learning

The capability ID is `curiosity`. It builds on `living-world` and `companion-growth`. The purpose is to make curiosity the core loop, so that companions come out of what the player learns. The player notices something, wonders about it, measures it and works out why. A creature comes out of that understanding, and there is more to notice.

### What it is responsible for

* Deciding when each companion comes out, showing the reveal and saying what is still missing ([emergence.ts](../src/curiosity/emergence.ts), [lore.ts](../src/curiosity/lore.ts)).
* Deciding when a companion may evolve, by understanding and not by battle (`canEvolve`).
* Scaling every battle move by the real sky, from 0.6 to 1.4, with one plain sentence of reason ([conditions.ts](../src/curiosity/conditions.ts)).
* Showing a wild kind only after it has come out, and only when its part of the world suits it ([wild.ts](../src/curiosity/wild.ts)).
* Hints without labels: tells, thought bubbles, signs, questions in the field book and the lens glint ([worldlayer.ts](../src/curiosity/worldlayer.ts), [questions.ts](../src/curiosity/questions.ts), [art/curiosity.ts](../src/art/curiosity.ts)).
* The wider valley: its size, named places, heights and the places that open and close ([geography.ts](../src/curiosity/geography.ts), [land.ts](../src/land.ts)).
* The wonders, drawn from the almanac ([wonders.ts](../src/curiosity/wonders.ts)), and sound ([audio.ts](../src/audio.ts)).
* What the player has done here: companions out, signs seen, wonders seen, questions heard, places visited and the explored map ([state.ts](../src/curiosity/state.ts), [explore.ts](../src/curiosity/explore.ts)). It is saved with the game and rebuilt from untrusted data on load.
* The field book's Map, Wonderings, Wonders and Companions pages ([mapbook.ts](../src/curiosity/mapbook.ts), [fieldbook.ts](../src/living/fieldbook.ts)).
* Loading old saves without losing anything.

### Where it hooks in

* [game.ts](../src/game.ts) starts a new game with no team (`newGame`), joins a companion when it comes out (`join`), limits wild encounters to emerged kinds (`canEncounter`), evolves by pattern (`evolveReady`) and scales moves (`factorOf`, `foeMove`).
* [world.ts](../src/world.ts) draws the tells, thought bubbles, signs, lost instruments, reveals, wild ones and wonders. It opens and closes the stepping stones and Echo Cave.
* [main.ts](../src/main.ts) shows the reveal, evolution and wonder cards, asks the calibration question for a found instrument, records wonderings and places, and drives the ambient sound.
* The living files supply the instrument spots ([kit.ts](../src/living/kit.ts)), the new investigations and patterns, the new kinds and specimens, and the storm and cold-air rules in the almanac.
* [battle.ts](../src/battle.ts) paints the real sky behind a battle and shows each move's factor.

### How a companion comes out

Each species has four stages. It is hidden until the player makes a first discovery in its domain, then stirring. It is ready when every learning need is met. It has emerged once it has shown itself in the world. The field book's Companions tab lists each need with a count.

A stirring species leaves a sign beside its place. Signs are drawn twice as big as an instrument, over a soft glow, so a 9 year old sees one from across the screen. Examining the sign gives a true hint about what to learn, and the goal line under the clock names the newest sign and where it is, for example "A leaf turns in Sunleaf Meadow · 2/3", or "· go and look" once it is ready.

When a species is ready and the player is near the right place in the right conditions, it comes out of the thing the player studied last for it, on open ground in view. The camera pans to it in 0.7 seconds and holds while it comes out. Input waits until the camera hands back.

The card that follows tells where it happened (the lodestone, the hearth, the stretch of river that was timed), then its first words and what it helps with. It joins the team, and the first one to join leads. If two are ready, they come out one at a time. The ready stage is stamped in the save, so trimming old readings never sends a companion back.

| Companion | Learning needs | Where and when it shows itself | Sign |
| --- | --- | --- | --- |
| Spriglet | Name 3 different plants (tree, shrub, flower or moss) | In daylight, from the plant the player named last | A leaf that turns against the wind on a plant not yet named, within 150 units of the last one. It moves on each time a plant is named |
| Cindrift | 3 temperature readings, with air in sun and air in shade taken within two hours | Beside a rock in sun with cloud under 0.6, or at the cottage hearth from sunset to 23:00 | Heat shimmer above a rock |
| Rillip | A river speed, and a temperature taken by the water while it is wet now: rain, fog, or air within 1.5 °C of its dew point | At the river in the first 90 minutes after sunrise with air within 1.5 °C of dew point, or in rain and the hour after | A ripple that runs upstream |
| Zipfinch | A thunder timing and a compass swing at the lodestone | At the lodestone, a dark, heavy boulder | The compass needle wobbles near the lodestone |
| Shardle | Name 2 rocks from 2 different families, and scratch-test a rock | At the cracked geode in Crystal Grove, at any time | A pebble that clinks by itself |
| Horolune | A shadow read at midday, and the Moon sighted along the standing stones on 2 different nights, with bearings at least 10 degrees apart | At the stone ring on a night with the Sun 6 degrees down, the Moon up and cloud under 0.5 | A star that is not on the chart, in a dark sky |

A night for Horolune runs from noon to noon, so 23:00 and 01:00 are one night. "Near" means within about 42 m of the place.

A rule that only needs the right weather cannot bring a creature out alone. The learning comes first. The rules are `RULES` in [emergence.ts](../src/curiosity/emergence.ts), checked by tests in `curiosity-emergence.test.ts`.

### How a companion evolves

A companion can evolve in two ways. The quick way fits in one session: the child has explained two things to that kin after kin moments, and has linked one shared pattern on a "Seen this before!" card (`understoodBy` in [emergence.ts](../src/curiosity/emergence.ts)).

The slow way is the older one: its three lessons are done and the player has found at least one pattern from its own list. The card says what the player worked out. Old saves keep an evolution they had earned the old way, with three lessons and a battle.

| Companion | Patterns that let it evolve |
| --- | --- |
| Spriglet | One Sun for every tree, Thirsty trees, Thin years, Damp and dark |
| Cindrift | Warm wings, Sun and shade, The cool ridge, Where the cold settles |
| Rillip | After the rain, The fast outside, The wheel and the rain |
| Zipfinch | Counting the storm away |
| Shardle | Three rock families, The fizzing stone |
| Horolune | The midday shadow, The stone calendar, The long winter shadow |

Each pattern belongs to one companion. The list lives once, in `LORE` in [lore.ts](../src/curiosity/lore.ts), and the patterns read their owner from it.

### Wild ones and battles

Wild spots sit in every zone, the new ones included, and each wild one wanders up to 26 units from its spot. A spot shows a kind only if that kind has come out, and only when its part of the world suits it. Spriglets fold up in the dark. Cindrifts hide from rain. Horolunes show only when the Sun is 6 degrees down, the Moon is up and cloud is under 0.5. The other three show at all times.

Nothing is caught. Winning a battle earns experience and a card that says which companion won. The battle backdrop is drawn for the place of the meeting (meadow, wood, pond, heath, ridge, river, cave, grove or stone ring) and shows the real time, cloud and weather.

Each move's button says whether today's sky makes it stronger or weaker, and an "i" gives the reason. The wild creature's moves follow the sky too. Shardle's moves never change. The [science notes](science.md) list each factor.

### Hints, not labels

The floating "?" markers are gone. The world hints and does not label.

* Within about 48 m (more with practice and the Beacon), a thing the player has not examined gives a tell of its own kind: a leaf flutter for trees and shrubs, pollen for flowers, a glint that follows the Sun on rocks, a ripple on water, a spore puff on fungi and moss, and a creak on built things.
* Tells are drawn twice the old size, and the thing's own outline catches the light, drawn in depth order so a creature in front still covers it.
* Things in the world carry no name labels. Only the thing the player can examine now (the E target) is labelled.
* A thing that has been examined tells again only when something new has opened, such as a season, the weather, the hour or a new instrument. This counts once for each kind, so the valley stays calm.
* Every 20 to 60 seconds the lead companion trots to the most interesting thing within about 65 m that the player has not examined and sits facing it. A big thought bubble shows a leaf, stone, drop, sun, spark or star for 12 seconds, and never words.
* Pressing E or tapping the companion while the bubble shows makes it wonder aloud, in a speech bubble over its head, with a button that walks to the thing itself. The question never holds its answer. It is kept in the field book under "Things we wondered", with the way to go and try it, and the player's own reading or pattern is written under it as the answer. (With `#full` it is a card, and the question goes on the Wonderings page.)
* An instrument lying in the grass can be examined from about 13 m. Before the first companion, the hand lens glints toward the nearest plants for two minutes.

### The wider valley, the field book and sound

The map is four times the area of the first valley and has 14 named places. A new place shows its name when the player first enters it. The corner map stays fogged where the player has not walked.

Reaching the very top of the ridge gives a short line and a slow pan across the valley, and shows the whole map in the field book. A ledge at the falls lets the player stand beside the waterfall, and the cave flowstones can all be reached.

The stepping stones open only after a dry week at low water. Echo Cave opens once the lantern is in the kit. The [science notes](science.md) give the numbers.

In the alpha the map button's own map shows only visited places and pencil marks for what lies just past the walked ground ([play.md](play.md) has the rules).

In the alpha the field book has four tabs: Sketches, Patterns, Guide (only what has been found) and Reactions.

The older full book, behind `#full`, has eight: Guide, Readings, Patterns, Kit, Map, Wonderings, Wonders and Companions. The Map page keeps fog over what the player has not walked. It adds a name for each place visited, a dot for each thing examined and a diamond for each wonder seen. It also draws a north arrow and a 100 m bar.

The first sighting of a wonder plays a chime and shows a small chip, "Rainbow! Tap to read". The card opens only when the player taps it. The chip waits until 7 seconds after the greeting and 4 seconds after a new place's name, so cards never pile up, and fades after 20 seconds. Cards that do arrive together wait their turn.

The Wonders page then keeps its explanation and how to look for it again. The sky view lists chances for the wonders already seen. It never lists ones the player has not seen.

Each companion has a short sound motif that plays when it comes out. Four quiet ambient layers follow the real valley: the dawn chorus, rain, the river and wind. The river is louder near water and after rain and roars at the waterfall. Inside Echo Cave the outside sounds drop to 30 percent. Sound waits for the first tap or key press and follows the sound setting.

### Old saves

A save from before this work has no `curiosity` field. On load the game rebuilds one.

* Every species on the team counts as emerged. Nobody on the team goes back into hiding.
* The team, lessons, readings, field book, kit, bag, garden, Origins and contracts stay. Origins is hidden for now, because its creature roster does not match the valley (`ORIGINS_ON` in [flags.ts](../src/flags.ts)).
* A save made on the stepping stones or in the cave opens that way when it loads, and a hero saved inside something solid is moved to open ground. A lesson still earns the instruments it used to.
* A companion with three lessons and a battle on record keeps its evolution. Others need a pattern.
* A kind not on the team has to come out by the rules above, Horolune included. The old rule of three species is gone.
* The save keeps its own clock. A save from before the living world gets a clock that starts on 15 May.
* Unknown ids and damaged numbers are dropped, and a damaged explored map reads as empty. The orb count stays in the save and nothing uses it.

### What must keep holding

* Every tell, wonder, condition and factor comes from specimen data or the almanac. The same place and minute give the same result. Nothing is rolled when a panel opens.
* A companion cannot be had by waiting or by weather alone. It needs the learning first.
* A move factor stays between 0.6 and 1.4, so no battle is unwinnable.
* A wondering never holds its own answer, and a wonder's page says how to look for it again.
* An old save loses nothing.

### What the tests cover

`npm test` runs 2,197 rules tests in 139 files, all passing. The curiosity rules have their own test files under `tests/curiosity-*.test.ts`, and the fixes from the code, science and play reviews have theirs under `tests/w4-*.test.ts`. They cover emergence for all six companions, the move factors across a year, the saved state, the game rules, the wider land and its walkable places, the tells and reveals, the wonders and the map pages.

`tests/old-start.ts` builds the old-save shape. Wonder tests sweep a year on two seeds. The drawings were checked against a fake canvas, and not all of them have been looked at on screen.

No test measures whether a player stays curious without the hints, or whether a wondering leads to the measurement it points at.

### For the next playtest

* Give a new player no instructions. See whether the lens glint leads them to name three plants, and ask why the leaf creature came out.
* Ask what Cindrift needed before it came out. See whether they look for a sunny rock and a shaded reading.
* On a rainy morning, ask why the bow shows on the side away from the Sun.
* Ask how they would find the next meteor shower. See whether the sky view or the field book helps.
* Ask why the stepping stones are sometimes under water.
* Watch whether a wondering feels like an invitation or like homework.
* Watch whether the player follows the turning leaf from plant to plant, and whether they notice the companion sitting by something.
* See whether a wonder chip gets tapped, or whether the player walks past it.
