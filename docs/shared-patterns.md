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
   An earth bank and mud keep their rows but are never paired (`UNPAIRED`): a bank works by a different mechanism wherever it lands (no fuel for a fire, a wall for a flood, firm footing, shelter), and mud fits none of the nine. Three living patterns are kept but not paired for the same reason (the cooler ridge, the fizzing stone, the thunder's delay): their real cause is not the one the shared pattern names.
   `tests/patterns.test.ts` checks that each source key has a tag, that each pattern is seen in at least two fields and that its invariant covers them.
   Not yet tagged: the sky islands' air (thermals, ridge lift), the lessons and the garden.
2. **"Seen this before." Built.** `src/patterns/seen.ts` records a sighting (pattern, field, source, place, time) for each saved source, and when a pattern is first seen in a second field, in another place (or, when one place is not known, at least an hour apart: `elsewhere` in `sightings.ts`), and it is a different thing (`thingOf` in `tags.ts`: dandelion seeds in the meadow and dandelion seeds by the river are one thing seen twice), and the child is free, a small note at the top says "Seen this before!".

   Tapping it shows two sketches side by side and asks "What is the same?". The wrong answers are ideas a child might really hold. Each has its own reply (`wrong` in `tags.ts`), which takes the idea as the child put it and offers one thing to notice or try that tests it. The reply appears right under the idea, never gives the answer away, and the other ideas stay open. A right pick saves the pattern in `g.linked` and opens its page.
3. **Patterns book. Built.** One page per pattern met, one slot per field, each filled with what the child saw and where. A page with one field names what was seen and asks for more, for example "Seeds on the wind: where else?". A page with two things to compare comes first and asks "What is the same?" right there, with the same rules as the note's card (`tryPair`), so nothing the book asks has to be answered somewhere else. The living investigations sit under their pattern as the evidence the child measured. The old worksheet list is still there with `#full`.
4. **Explain it to a kin. Built by another package** (`g.explained`). Here it counts as a sighting, shows in the sketches as "I told ...", and with a linked pattern lets a kin evolve (two different things explained to that kin, one pattern linked). A kin also runs small shows of its own in the meadow and asks why at the end ([play.md](play.md)). A wrong idea that a body can test is tried out in front of the child, and the right one is kept in the same place.
5. **Question check. Built.** Every wrong idea about a living pattern has its own reply (`replies` in `src/living/patternwords.ts`), and so does every wrong idea about an instrument (`ideaReplies` in `src/living/kit.ts`). Each reading a pattern still needs is an invitation that asks something the reading will settle, with a button that walks to a place where it can be taken now.

## A question is kept until it is answered

When a kin wonders aloud, the question stands over its head in the valley (`src/play/askaloud.ts`) with "Let's look", which walks to the thing itself. The kin prefers a question the child can try right there and then. "Later", walking away or a long wait lets it drift into the book.

The book keeps it under "Things we wondered" on the Sketches page: who asked, what they asked, and one button that leads to a place where it can be tried now. When it cannot be tried now, plain words say what it is waiting for. In the lens, whatever could answer an open question comes first and says so.

**When a question is answered.** Not every question is settled by one look, and the book never says "You found out." when the child has not.

- One look answers a question like "how tall?", "what happens if?" or "who lives underneath?". The answer stands under it in the question's own words ("Harder than a coin, and even than a steel nail"), not as a bare number. It has to be about the thing the kin asked about, or one of its kind.
- A question about change or a difference needs two readings that can be compared: the water and the air within two hours, a shadow twice on one day, two drips with different waits. Both are shown.
- A bigger question ("how was this stone made?", "what happens between the flash and the bang?") is answered by the pattern behind it, once it is worked out.
- Until then the book says "So far:" with what the child has, asks for one more thing to look at, and leads to a different thing, or says that it needs some time. A few questions ("why would a bush make something sweet?") have no one answer: after looks at three kinds of thing the kin lets them rest, and the book asks "What do you think?". A bush with nothing ripe on it does not count, and until one is ripe the book says when to look again.

A kin never asks again about the very thing that was looked at a moment ago. The rules are in `src/curiosity/asks.ts` (`OPEN` lists the questions one look cannot settle); who asked and about what is saved as `curiosity.asked`, which older saves do not have.

The guided first moment already ends with a true reason. Step 2 makes that reason point to its pattern.
