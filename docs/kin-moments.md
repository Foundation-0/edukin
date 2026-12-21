# Kin moments: what the kin do with the player

Decisions from the design lead (2026-12-13):

- The creatures are **kin**. The working name of the game is **Edukin**.
- The game is not about battling. Four kinds of moment, woven into the valley, replace battles. All four use the same
  core from docs/field-battles.md: kin who act on their own (traits, tempers, dodging, choosing), ground that reacts
  (fire, steam, charged water, mud, ice, mist, rolling rocks, vines), the player walking and giving short commands, and
  noticing puzzles. Only the goal changes.

## 1. Valley events (the big moments)

The living valley makes them from its real weather; nothing is scripted on a timer.

| Event | When it can happen | Goal | What helps (all true) |
|---|---|---|---|
| Grass fire | a dry spell, dry grass or leaves, wind | keep it from reaching the orchard, the seed beds or a nest | wet ground stops it; it spreads downwind; a dug or bare strip starves it |
| Flood | heavy rain upstream, the river rising | keep the water off the beds and move nests to higher ground | stones and earth divert water; water runs downhill |
| Frost night | a clear, still night with air falling below 0 °C | save the seedlings | covering keeps warmth in; rocks warmed by the day give heat back; freezing water gives off heat, which is why growers spray their plants |
| Rockslide | soaked ground on a steep slope | clear the path and keep rolling rocks off the bridge | rocks roll along the real downhill; roots hold soil |

Each event has a calm bar or a progress bar, not health. It ends when the danger passes (the fire is out, the rain
stops, the Sun rises) and the result is what was saved.

## 2. Calming a wild kin

Wild kin turn up in trouble: overheated in the sun, cold and wet, lost in fog, stuck in mud, frightened by thunder.
Their bar is **calm**. A frightened kin does things by accident that change the ground (a scared spark kin charges the
puddles around it, a hot one scorches the grass), so it is a puzzle of the same systems. Gentle tempers calm faster;
a bold kin rushing in can scare it more, which is a reason to choose who comes. Meeting its real need (shade, a warm
rock, shelter from rain, a way out of the mud) fills calm. A calm kin trusts the player: it goes in the Kin book, may
visit, and is how a new kin can join once the player's learning in its field is ready.

Often 1 and 2 meet: the fire is moving toward a frightened Rillip.

## 3. Crossings

Places the player cannot reach yet: a ford too deep, a cliff, the dark cave, a thorn thicket, a misty bog. Kin
combine their abilities to get across, using the real conditions: Shardle stacks stones into steps, Rillip's water
freezes into stepping stones only on a frosty night, the river is shallower after a dry week, Cindrift's warmth
lifts a glider on rising air. A crossing opens new land to explore.

## 4. Friendly contests

On festival days (the valley calendar) and with other kin keepers: glider races on rising warm air and ridge lift,
river boat races (the current is fastest on the outside of a bend), finding races. The player prepares the team and
gains an edge by noticing (pointing out a thermal, the fast side of the bend). Nobody gets hurt; winning earns
standing and small rewards.

## Explain it to your kin

The Feynman step in the valley (src/field/teach.ts, wired in src/field/view.ts). After a won moment the lead kin tilts its head and asks "Why did that work?". The child picks from two or three ideas built from what was on screen.

- It is only asked after a win, and only when the team used a move and something it caused explains the result. For an event the reaction is chosen from a goal table (`GOAL_REACTIONS`): fire by wet ground, an earth bank or rain; a flood by a bank, water turned aside or water running downhill; frost by covering, a warm rock or freezing spray. For a calm it is the fix that really met the need (water or shade or mist for a hot kin, a warm spot, wind for fog, stones or packed earth for mud, a friend or a bank for fright). It is built from the reactions told in the moment, so it never asks about something that did not happen. If nothing fits, the step is skipped. The guided first moment has its own prediction, so it has no extra question.
- Each reaction has one true line and two ideas a child might hold ("Fire spreads to look for water to drink."), each with a true counter-line that points back at the evidence ("Then it would creep to the wet ground. It stops there."). Wrong ideas are the same topic, the same length and the same plain words as the right one; the right one is rarely the longest, and the order is shuffled. A test checks this, and that no line uses jargon.
- A wrong pick: the kin tries that idea and says why it does not fit, the idea is greyed out and the child picks again. Nothing is written down.
- A right pick: the kin gets it. A learned icon pops over it, a sting plays, and the line the child picked is saved in `Game.explained` (kin, reaction id, the plain sentence, game minute, and the place). The end card then shows the kin's change: the icon and "Spriglet learned: ...". "Not now" skips the question.
- The same table feeds the noticing puzzles (E beside a feature). The first question about a thing is a prediction ("what do you think will happen?"); "who can use this" comes only after the player has answered one or met the reaction. The kin is chosen by the goal table, so a flood is not explained by steam. The "which of these explains it?" step uses the same wrong ideas, never loose facts. Every reaction a move can set off has words, and any true outcome is kept out of the wrong choices, so "Nothing much" is never marked right when something happens.

## Shared parts

- **Team page**: up to three kin out, a temper each (bold, steady, curious), one held thing each, growth.
- **Growth**: every moment gives experience; levels raise stamina, power and skill; evolution changes size and traits. The moment screen shows growth as the kin changing (what it learned), not as numbers.
- **Books**: the Reactions book (every reaction found), the Kin book (wild kin calmed), the Together book (moves two kin
  made together).

## Build order

1. Core rules (in progress) with two goals: a wild kin to calm, and valley events (grass fire, flood, frost night).
2. The view in the valley: small kin cards, command strip, noticing card, pop words.
3. Crossings and contests.
4. Team page and held things found in the world.
5. The name: "Edukin" on screen, "kin" for the creatures. Save keys stay as they are so old saves load.
6. Retire the ring path.
