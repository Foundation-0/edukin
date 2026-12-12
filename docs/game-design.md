# Learning with a companion

Edumon lets players explore with creatures that grow as they learn science and battle together. A prediction unlocks a move the player can try immediately. Three correct predictions and one battle win or catch let a companion evolve, in either order.

## From the meadow to the ridge

Start with Spriglet at level 5. A player can catch any ordinary wild species without opening a lesson. Learning how leaves use light gives Spriglet Sun Sip, a move that always leaves a wild creature at least 1 HP. A catch is certain at 40% HP or less. This gives a curious player a reliable way to collect companions.

When the team reaches three species, Horolune appears on Starfall Ridge. Players use predictions about altitude, motion and satellite clock drift to unlock Peak Pulse, Slow Time and Orbit Shift. The [science notes](science.md) distinguish the real experiments from the creatures' fictional powers.

## Decisions and rewards

| Decision | Effect |
| --- | --- |
| Study | A new correct prediction earns 6 XP. Retries and reviews cost no turn and give no extra XP. |
| Pick a move | Start with a basic hit. The three lessons unlock a precision hit, a move that blocks 8 damage while attacking, then a signature move. The next enemy hit is visible before choosing. |
| Use an orb | A failed throw costs a turn and the orb. A catch adds a healthy teammate. A familiar species can battle again for practice. |
| Switch partners | Switching is free. Only partners that act in a win or catch earn 18 XP each. A move, throw or berry counts. |
| Recover | A berry restores up to 20 HP and costs a turn in battle. Resting at the cottage heals the team and refills three berries and six orbs. |
| Leave | Fleeing keeps current HP and progress. If the whole team tires out, everyone recovers and keeps their progress. |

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

## Extending the valley

Give each new companion a question worth following into the world. Horolune asks whether two clocks always agree. Its wings are a story device. The actual tests compare clocks at different heights, isolate motion, then ask the player to combine both effects in a satellite.

Keep a species ID stable through evolution. Add its rules and signature effect in [game.ts](../src/game.ts), three questions in [lessons.ts](../src/lessons.ts), and matching demonstrations in [study.ts](../src/study.ts).

Add both forms to [the sprite set](../src/art/creatures.ts) and a reachable home to [the valley](../src/land.ts). Update collection totals, the journal, member greetings and the browser tests together.

[The journey test](../tests/journey.mjs) plays through a retry, a mid-battle reload and a river crossing on desktop and mobile. The map used to place a sign marker over Zipfinch on phones. Keeping the sign on the trail freed the map target. The test checks every marker at 320 and 390 pixels wide.

[The offline collection test](../tests/collection.mjs) completes all 18 lessons, uses each signature move, evolves all six species, reloads and restocks at the cottage.
