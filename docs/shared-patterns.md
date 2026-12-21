# Shared patterns, first principles and the Feynman way

Direction from the design lead, 2026-12-14: the game should focus on learning across fields, on where fields meet, and on the shared patterns and mechanisms that tie them together. First principles and the Feynman technique should underlie everything in it.

This doc says what that means for play, what we already have, and the order we build it in.

## What it means

**A pattern, not a fact.** Every lesson, reaction, puzzle and wonder rests on a pattern: a rule that holds in many fields. "Water poured on a hot kin cools it" is a fact. "Heat moves from hot things to cool things" is the pattern under it. The same pattern melts frost, lifts the airship on a thermal and makes steam rise off embers.

**First principles.** Each pattern breaks down into a few things the player can see for themselves. The game never starts from a name or a definition. The player watches, tries and measures, then puts the pattern together from what they saw. A question asks why, from something the player just saw. It never asks the player to recall a word.

**The Feynman way.** Learning something means being able to explain it simply. In the game:

1. **Explain it to a kin.** After meeting a pattern, the player explains it to one of their kin in plain words, picked from a few word and picture tiles. The kin learns it, and that is how kin grow.
2. **Find the gap.** If the explanation is wrong, the kin tries it and it fails in the world in a true way. The player goes back and looks again. There is no red cross, only a result to look at.
3. **Say what is the same.** When a pattern shows up in a new field, the game asks what this has in common with something the player saw before. Spotting the shared pattern is the reward.
4. **Say it another way.** A pattern counts as understood when the player has explained it in a second field, not when they have repeated it in the first.

## What we already have

The learning backend already models patterns across fields. Most of it never reaches the player.

- **Invariants** (`InvariantNode` in `src/backend/types.ts`) are rules free of any one subject, each with projections into several fields (lenses). There are eight for the valley (`EDUMON_INVARIANT_IDS` in `src/backend/edumon-bridge.ts`), four for the sky islands (`src/sky/learning.ts`), and more in `src/backend/natsci`.
- **Axioms** (`axiomIds` on an invariant) are the first-principles parts of a pattern.
- **Cross-field bridges** (`discoverCrossLensBridges`, `inspectConceptUnification` in `src/backend/graph.ts`) find where two fields share an invariant. Nothing on screen uses them yet.
- **Mastery from one field is capped** (`SINGLE_LENS_INVARIANT_CAP` in `src/backend/metamap/mastery.ts`). The player cannot fully understand a pattern from one field alone.

Not linked to the backend yet:
- the kin moment reactions and their why lines (`src/field/surfaces.ts`)
- the calm needs and valley events
- the voyage's air (thermals, ridge lift, wind aloft)
- the lessons (`src/lessons.ts`)
- the curiosity questions and wonders

## Starting patterns

Each one is already in the game in more than one field. The builder maps each to an existing invariant, or adds one with the backend's `invariant()` builder. We do not start a second system.

| Pattern, as the player says it | Where the player meets it now |
| --- | --- |
| A difference makes things move | Water runs downhill, heat moves from hot to cool, wind blows from high to low pressure, a spark jumps |
| Heavy and cold things settle low | A flood fills the low bank first, cold air pools in the frost hollow, fog lies in the valley |
| Fire needs heat, fuel and air | A grass fire, earth banks that will not burn, wind that feeds a fire |
| Energy changes form but is not lost | Sunlight grows plants, falling water turns the mill wheel, warm ground lifts the airship |
| Some changes feed themselves | Fire spreads faster as it grows, a calm kin calms the others |
| Shares and balance | Sharing scoops between tanks, a lever, the airship's trim |
| Light and sound bounce | Mirror light on the sky islands, the echo in Echo Cave, ripples off a bank |

## Build order

Status, alpha branch:

1. **Tag everything. Built for the valley.** `src/patterns/tags.ts` gives every reaction (`REACTIONS`), first time, valley wonder, living investigation, calm need and valley event one of nine patterns and one field (fire, water, air, plants, rock, sky, animals, sparks).
   Each pattern has an invariant built with the backend's `invariant()` builder. It has a projection into every field the pattern is tagged in, and three of them name the valley invariant they match (`relatedInvariantId`).
   An earth bank and mud keep their rows but are never paired (`UNPAIRED`): a bank works by a different mechanism wherever it lands (no fuel for a fire, a wall for a flood, firm footing, shelter), and mud fits none of the nine.
   `tests/patterns.test.ts` checks that each source key has a tag, that each pattern is seen in at least two fields and that its invariant covers them.
   Not yet tagged: the sky islands' air (thermals, ridge lift), the lessons and the garden.
2. **"Seen this before." Built.** `src/patterns/seen.ts` records a sighting (pattern, field, source, place, time) for each saved source, and when a pattern is first seen in a second field, in another place (or, when one place is not known, at least an hour apart: `elsewhere` in `sightings.ts`), and the child is free, a small note at the top says "Seen this before!".

   Tapping it shows two sketches side by side and asks "What is the same?". The wrong answers are ideas a child might really hold, and a wrong pick points back at the pictures, without giving the answer away, and asks again. A right pick saves the pattern in `g.linked` and opens its page.
3. **Patterns book. Built.** One page per pattern met, one slot per field, each filled with what the child saw and where. A page with one field says "Seen in 1 field. Where else?". The living investigations sit under their pattern as the evidence the child measured. The old worksheet list is still there with `#full`.
4. **Explain it to a kin. Built by another package** (`g.explained`). Here it counts as a sighting, shows in the sketches as "I told ...", and with a linked pattern lets a kin evolve (two different things explained to that kin, one pattern linked).
5. **Question check. Not done.** The living-investigation questions still need their wrong answers changed to real misconceptions.

The guided first moment already ends with a true reason. Step 2 makes that reason point to its pattern.
