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

* **Origins** is available immediately. [Discovery rules](../src/origin-rules.ts) define eight starters and six discoveries. A spark can lead to fire, which can supply heat to melt iron. Heat and buried rock follow a separate path to magma. The [album](../src/origins.ts) shows the parents, the physical explanation and a link back along the chain. Completing the set raises the cottage refill from six orbs to seven.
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
* [Explorer levels](../src/skills.ts) count 18 lessons, six field projects, five hatchlings, six Origins discoveries, four sky repairs, a fair test and four contracts. Each counts once. The map draws job requirements from the same rules that check a delivery.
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
