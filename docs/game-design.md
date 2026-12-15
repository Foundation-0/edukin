# Learning with a companion

Edumon lets players explore with creatures that grow as they learn science and battle together. A prediction unlocks a move the player can try immediately. Three correct predictions and one battle win or catch let a companion evolve, in either order.

## From the meadow to the ridge

Start with Spriglet at level 5. A player can catch any ordinary wild species without opening a lesson. Learning how leaves use light gives Spriglet Sun Sip, a move that always leaves a wild creature at least 1 HP. At first, a catch is certain at 40% HP or less. This gives a curious player a reliable way to collect companions.

When the team reaches three species, Horolune appears on Starfall Ridge. Players use predictions about altitude, motion and satellite clock drift to unlock Peak Pulse, Slow Time and Orbit Shift. The [science notes](science.md) distinguish the real experiments from the creatures' fictional powers.

## Decisions and rewards

| Decision | Effect |
| --- | --- |
| Study | A new correct prediction earns 6 XP. Retries and reviews cost no turn and give no extra XP. |
| Pick a move | Start with a basic hit. The three lessons unlock a precision hit, a move that initially blocks 8 damage while attacking, then a signature move. The next enemy hit is visible before choosing. |
| Use an orb | A failed throw costs a turn and the orb. A catch adds a healthy teammate. A familiar species can battle again for practice. |
| Switch partners | Switching is free. Only partners that act in a win or catch earn 18 XP each. A move, throw or berry counts. |
| Recover | A berry starts out restoring up to 20 HP and costs a turn in battle. Resting at the cottage heals the team and refills three berries and six orbs. |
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

Ranks belong to the team in the game. They make no claim about a player's real abilities. The projects are optional and have no deadlines or decay. Evolution still needs a battle win or catch alongside three lessons.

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

The world and interface lead accepted this split and asked for one shared rule to unlock Horolune. During the balance review, free switching let an entire team evolve without acting. Recording the partners who take actions closes that shortcut while keeping switches free.

The [rules tests](../tests/game.test.ts) exercise all 72 legal collection orders using the map's species list. Each new partner can lead the next catch after just one lesson, with no healing or lucky throws. The tests also check all six signature moves, evolutions, retries and resuming a battle. They do not measure what players remember.

For the next playtest, ask a player to explain which effect makes a satellite clock gain time and how they chose a move before a big hit. Check whether they found both clues without help.

### Fieldwork and saved progress

The design review called for pairs of companions and a separate reward for solving a new problem. The rules and interface share [project requirements](../src/projects.ts) and [rank calculations](../src/fieldwork.ts). The [journal](../src/field-guide.ts) and [world](../src/world.ts) use the same [flag locations](../src/sites.ts). A flag can change state without a separate save entry.

Existing saves keep their team and encounters. Only completed project IDs persist as new achievements. Leaving halfway through a two-step task restarts that task. A battle started from a project also remembers its starting project so the catch screen can point back there.

The [rules tests for fieldwork](../tests/fieldwork.test.ts) cover both lesson orders, one-time rewards, all three benefits and old saves. The [browser test](../tests/fieldwork.mjs) starts the nursery with a fresh save and uses a trained team for the other five routes. Desktop and touch runs use the offline build.

A review found that the cheapest project could send a player who chose Mist Catcher back to Sunbeam Nursery after a catch. The browser test now checks that the chosen project survives even a reload in battle. A visual check also caught three flags behind trees. Check the standing view as well as the route when adding flags.

In the next playtest, ask a player why the two crane trials should use the same packet and distance. Then ask which teammate helped them decide. Automated tests cover the choices and rewards. Whether players can explain the connection later remains open.

## Extending the valley

Give each new companion a question worth following into the world. Horolune asks whether two clocks always agree. Its wings are a story device. The actual tests compare clocks at different heights, isolate motion, then ask the player to combine both effects in a satellite.

Keep a species ID stable through evolution. Add its rules and signature effect in [game.ts](../src/game.ts), three questions in [lessons.ts](../src/lessons.ts), and matching demonstrations in [study.ts](../src/study.ts).

Add both forms to [the sprite set](../src/art/creatures.ts) and a reachable home to [the valley](../src/land.ts). Update collection totals, the journal, member greetings and the browser tests together.

[The journey test](../tests/journey.mjs) plays through a retry, a mid-battle reload and a river crossing on desktop and mobile. The map used to place a sign marker over Zipfinch on phones. Keeping the sign on the trail freed the map target. The test checks every marker at 320 and 390 pixels wide.

[The offline collection test](../tests/collection.mjs) completes all 18 lessons, uses each signature move, evolves all six species, reloads and restocks at the cottage.

## From a pair to a discovery

The garden adds two ways to grow a collection under `companion-growth`. The [original Little Alchemy guide](https://littlealchemy.com/hints/) describes discovery through trial and error. Its [sequel’s guide](https://hints.littlealchemy2.com/) lets players experiment freely with pairs. In Edumon, a pair raises a question. The player has to work out which conditions would make the result possible.

* **Origins** is available immediately. [Discovery rules](../src/origin-rules.ts) define eight starters and six discoveries. A spark can lead to fire, which can supply heat to melt iron. Heat and buried rock follow a separate path to magma. The [album](../src/origins.ts) shows the parents, the physical explanation and a link back along the chain.

  Completing the set raises the cottage refill from six orbs to seven.
* **Breeding** uses the companions the player catches. [Recipes](../src/breeding.ts) require one lesson with each wild parent. A correct prediction hatches a new Edumon and adds one damage to each partner’s basic attack. Dewbud and Magmite can become parents of Caldera. All five hatchlings stay in the [garden](../src/garden.ts) and both parents stay available.
* An incorrect prediction costs nothing. Each reward comes from a distinct discovery or hatchling ID. A save from before the garden starts with two empty lists. The loader removes unsupported IDs and descendants without their parents. The battle roster and the conditions for waking Horolune stay the same.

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
| Beacon keeper | The first three contracts and the lighthouse repair | Ten percentage points added to the guaranteed catch threshold |

An integration playtest found that a learned precision move could leave a familiar creature at one HP indefinitely. The battle rules now pick a basic strike for a rematch or an empty orb bag. The reviewer verified both cases with a pointer.

The [rules test](../tests/expedition.test.ts) covers both and the [browser test](../tests/flow.mjs) plays a first catch, a rematch and a charged sky duel. The [journal checks](../tests/connections.test.ts) compare the backend graph with the playable requirements, including incomplete saves.

Next, ask a player to make more sugar after brighter light stops helping. Watch which path they take in battle, then see whether they can design a bean comparison without a hint. A week later, ask them to explain why the result changed. Automated checks can verify a reward. Retention needs a player.

## A world you can measure

The capability ID is `living-world`. The owner set its purpose: “I want nothing in the world to feel fake. The trees right now are just artificial constructs. Everything should be interactive and relevant and pertain to the learning process and journey.”

The valley’s trees, bushes, flowers, rocks and river used to be painted scenery. Each is now a specimen with its own data, 693 of them across 31 kinds: 412 trees, 88 flowers, 63 rocks, 58 shrubs, 34 fungi, 21 river reaches and 17 structures. A test pins the total. Specimens in the outer rows of the border forest stand past the walkable edge, so the field book counts only those a player can stand beside. Press E at one and the [lens](../src/living/lens.ts) lists what can be measured there.

The player reads the tape, counts the rings or stops the watch. The instrument never prints the answer. A finished reading goes into the [field book](../src/living/fieldbook.ts), which keeps the newest 240.

The valley runs on a clock. One second of walking is one valley minute, and a new game starts at 08:00 on 22 March. The [almanac](../src/living/almanac.ts) moves the Sun, the Moon, the weather and the seasons with that clock. Shadows point away from the Sun, crowns change with the season and the river runs faster after rain. The [science notes](science.md) list each model and what it leaves out.

### What must keep holding

* Every number the player sees comes from the specimen’s data or the almanac. The same specimen at the same moment gives the same reading. Nothing is rolled when a panel opens.
* Where a thing grows has a reason the player can find. Willows and alders stand within 45 m of the river. Pines and spruces grow only on the ridge and apples only in the orchard. Fly agaric comes up within 12 m of a birch, pine or spruce.
* The rocks follow one map. Granite forms the ridge. Marble, slate and quartz lie beside it in Crystal Grove. Limestone lies near the river and east of it, sandstone to the west and basalt in the far south.
* Guessing earns nothing. A missed step gives a hint and a free retry. A pattern opens only when its readings make a fair test, and it pays once. A tree, bush, flower, fungus or rock stays unnamed until the player works out what it is.
* The living world adds to a save and takes nothing away. A save from before this work gets a clock and an empty field book on first load. The creatures, cottage, sign, flags, mooring and bean beds stayed where they were. They still answer E and a tap before a specimen does, so the cottage and the signpost are examined from a button in their own panels.

### Instruments and patterns

The [kit](../src/living/kit.ts) holds ten instruments. An earned instrument waits in the field book until the player answers one prediction about using it. The thermometer asks where to hold it. The stopwatch asks for the best estimate from three timings. Counting ripe fruit on a bush and sighting the Sun along the standing stones need no instrument.

| Instrument | Earned by | What it measures |
| --- | --- | --- |
| Stick and tape | From the start | A tree’s height from two shadows, and the girth of its trunk |
| Hand lens | From the start | The leaf, flower, fungus and rock keys that name a kind |
| Tally counter | Spriglet’s first lesson | Insect visits to a flower patch in 30 seconds |
| Increment borer | Spriglet’s second lesson | The rings in a tree core, and which years are thin |
| Thermometer | Cindrift’s first lesson | Air temperature at a built thing and water temperature at the river |
| Stopwatch and float | Rillip’s first lesson | The time a cork takes to float 10 m, then the river’s speed |
| Compass | Zipfinch’s first lesson | The direction and length of a stick’s shadow |
| Scratch kit | Shardle’s first lesson | A hardness bracket from a fingernail, a copper coin and a steel nail |
| Vinegar dropper | Shardle’s third lesson | Whether a rock fizzes, which shows it holds carbonate |
| Pocket almanac | Horolune’s first lesson | A three-day outlook, and rests until a chosen sky event |

A [pattern](../src/living/patterns.ts) fills from the newest readings in the log that fit. It names its fairness rule and says what is still missing. When the set is fair, the player picks the conclusion from three. Each pattern names the companion who cares most about it. A wrong conclusion gets a pointer back to the readings and not the explanation. A pattern found after a wrong try pays no XP.

| Pattern | Readings | Fair when | Conclusion | Companion |
| --- | --- | --- | --- | --- |
| The midday shadow | Three stick shadows: before 10:00, between 11:30 and 12:30, and after 14:00 | All on the same day | At midday a shadow points north and is at its shortest | Zipfinch |
| One Sun for every tree | Two tree heights | Different trees at least 1 m apart in height, measured within 30 minutes, with the taller tree's shadow the longer | The taller tree has the longer shadow, in the same ratio as the stick’s | Horolune |
| Thirsty trees | Three leaf keys: a willow or alder and two other trees, each logged with its distance to the water | The two others are different trees and each stands at least 20 m farther from the water than the first | Willows and alders stand closest to the river because they tolerate wet ground | Spriglet |
| Thin years | Two ring counts on trees at least 15 years old | Different trees that share a thin year | A dry year slows every tree, so the same rings are thin in both | Spriglet |
| The cool ridge | Two shade temperatures, one below 50 m and one above 200 m | Same day, within 15 minutes, the high reading cooler | Air cools about 6.5 °C for every kilometre of height | Cindrift |
| Sun and shade | Two temperatures at one built thing, in Sun and in shade | Within 20 minutes, the Sun reading higher | The shade reading is the air. The Sun heats the thermometer itself | Cindrift |
| The fast outside | Two river speeds, on the two banks of one bend | Within 60 minutes, the outer bank faster | Water runs fastest round the outside of a bend and wears that bank away | Rillip |
| Three rock families | Three rock keys, one from each family | Any time | Igneous rock cooled from melt, sedimentary rock built up from grains, and metamorphic rock was changed by heat and pressure | Shardle |
| The fizzing stone | Three vinegar tests: limestone, marble and a rock that stays quiet | Any time | Marble is limestone changed by heat and pressure, so it still holds calcium carbonate | Shardle |
| After the rain | Two river speeds at one spot, after under 1 mm and 6 mm or more of recent rain (48 hours, newer rain counting most, the total the river follows) | The wet reading faster | Rain runs off the land into the river | Rillip |
| Warm wings | Two visitor counts at one flower patch | The sunny count at least 5 °C warmer, and higher, the cooler count taken dry, with wind of 8 m/s or less in both counts | More insects visit in warm sun | Spriglet |
| The long winter shadow | Two midday stick shadows, one of them on a winter day (1 December to 28 February) | At least 60 days apart, the winter shadow at least 0.1 m longer | The midday shadow is longest in winter, when the Sun is low | Horolune |
| The stone calendar | Two sightings from the centre stone at sunrise or sunset | The Sun stood over stones for two different days: June, December or an equinox | The stones mark where the Sun rises and sets near the longest and shortest days, and at the equinoxes | Horolune |

### Peers

`companion-growth` supplies the instruments. A lesson raises a companion’s mastery and the kit reads that number. In return, a found pattern gives every teammate 3 XP through the same [rule](../src/game.ts) a field project uses.

The lead companion [says one true thing](../src/living/remarks.ts) about the specimen in front of it, using the day’s own numbers. A remark never states a value that an investigation asks the player to measure. Ripe fruit on a bush can be picked once a season for one berry, up to two above the bag’s usual limit.

The battle rules, catches and the rule that wakes Horolune did not change. The cottage rest heals and restocks as before. It now also moves the clock to the next 06:00. Waiting in the sky view moves the clock and heals nobody.

[Explorer levels](../src/skills.ts) count each kind the player names, each pattern found and each instrument claimed beyond the starting two. That adds up to 46 field discoveries beside the earlier 44 milestones, each counted once. A fresh save has none of them. The level is 1, plus one for each skill-tree milestone, plus one for every five distinct field discoveries.

The skill tree counter shows only its own milestones, so it cannot read above 44, and it lists the field discoveries beside it.

### Where it lives

* The [contract](../src/living/types.ts) names every specimen field, instrument, investigation and pattern.
* [Taxa](../src/living/taxa.ts) hold the facts and sources for each kind. [Specimens](../src/living/specimens.ts) place each one by its ecology.
* [Investigations](../src/living/investigations.ts) turn a specimen and the sky into steps, then grade the answers. [Saved state](../src/living/state.ts) restores only ids the contract knows.
* The lens, the field book and the [sky view](../src/living/skyview.ts) are the panels. The [close-up scenes](../src/art/closeups.ts) draw each scale from the numbers the step holds.
* The [world](../src/world.ts) draws each sprite from the [specimen art](../src/art/specimens.ts) and casts its shadow along the Sun’s bearing.
* The [main script](../src/main.ts) owns the clock. It repaints the dial each minute, refreshes the world each day and saves each hour.

Ten builders wrote these files side by side against the contract. Integration found three copies of the rule for what to call a specimen, and they disagreed about water, built things and the stones. One function now serves the world, the lens, the field book and the prompt. A height reading also named the tree before the leaf key had.

A test now pins that a measurement never names an unidentified tree.

The birch polypore fact says it grows only on birch, yet the generator had put one on an alder. The generator now reads the host from the taxa, so the valley has three brackets, all on old birch. Placement rules that read from the taxa cannot drift away from the facts the player is shown.

### What the tests cover

Nine living test files hold 167 tests. The five rules files (almanac, investigations, patterns, specimens, taxa) hold 147 of them. Lens, remarks, state and reach hold the other 20.

* The [almanac tests](../tests/living-almanac.test.ts) check the Sun at the equinox and solstices, the Moon’s phases, and that pressure falls before every rain.
* A [checker in Python](../tools/verify-almanac.py) shares no code with the game. It recomputes the sky at 600 random moments and 8 fixed anchor moments and agrees on all 50 checks.
* The [taxa tests](../tests/living-taxa.test.ts) check that every kind has facts, a source and plausible traits.
* The [specimen tests](../tests/living-specimens.test.ts) check each placement rule above. They also check that every creature, project site, the cottage door and the sign can still be reached.
* The [investigation tests](../tests/living-investigations.test.ts) run all 16 on real specimens, including each refusal.
* The [pattern tests](../tests/living-patterns.test.ts) open all 13 patterns from readings the game can produce, block unfair sets with a reason and pay each reward once.

The [browser test](../tests/living.mjs) plays a fresh save on desktop and touch. It examines a tree, logs a height after one wrong reading, names the tree with the leaf key, opens the field book and the sky view, rests at the cottage, reloads and loads a save from before this work.

Only the height and the leaf key run through the real panels in a test kept here. Builders drove the other 14 investigations, the pattern conclusions and the instrument claims through the panels with scripts that are not in the repository. The same holds for reading tapes and thermometers back from the drawn pixels. No test covers a screen reader or sound. None measures what a player understands.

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
