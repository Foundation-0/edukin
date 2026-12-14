# Field battles: companions with minds of their own

Replaces the ring battle in v2. Direction from the design lead (2026-12-13): no ring and no big buttons on the main screen; the player
walks with the keys as always and gives short commands; companions are their own beings and fight mostly on their own,
like an autobattler; the player prepares the team (who comes, how they fight, what they carry, how they grow) and,
during the fight, helps by noticing things in the land that feed a companion's ability, through a small learning
puzzle. Interactions should feel serendipitous, as in Divinity: Original Sin 2 and Baldur's Gate 3, where fire, water,
oil, electricity and height combine in ways the player discovers.

Everything stays true to the real valley: surfaces and reactions follow real physics and the real weather of the
minute (wind direction spreads fire and steam, rain puts fire out, cold nights freeze puddles, rocks roll downhill).

## 1. What the player sees

- No ring, no panel. The fight happens where the wild one met you. The world keeps running. A faint darkening at the
  screen edge is the only sign that a fight is on.
- Top left: one small card per companion out (portrait, name, health bar, a tiny icon for its current plan:
  attacking, dodging, heading to a spot, resting). The wild one has a bar over its head.
- Bottom left: a small command strip (keys 1, 2, 3 and Q, R, F; on phones small round icons). Never more than about
  10% of the screen.
- Near something worth noticing, the usual examine prompt appears ("E · Look closer"). Features shimmer softly only
  when the player walks within reach, so finding them is exploring, not reading a list.
- Pop words stay: "Dodged!", "River!", "Steam!", damage numbers, the source word from the polish round.
- Space pauses (a 9-year-old can stop and think). The fight runs at 0.7 speed by default.

## 2. Companions act on their own

Each companion has traits from its species, scaled by level and evolution (src/field/traits.ts):

| Trait | Meaning |
|---|---|
| speed | metres per second it can run, and how fast it reacts to a wind-up |
| size | body radius; big bodies are easier to hit and harder to knock back |
| toughness | damage taken is divided by this |
| stamina | dodges and big moves cost stamina; it refills while walking or resting |
| reach | how far its moves travel |
| temper | how it chooses: bold (closes in), steady (holds and guards), curious (looks for land to use) |

Rough species feel: Zipfinch tiny and very fast, dodges most things, fragile. Shardle large and slow, rarely dodges,
very tough, can guard a friend. Rillip quick in water and slow on dry rock. Cindrift medium, bold. Spriglet small,
steady, heals. Horolune slow but its moves reach far.

**Dodging.** Every attack has a wind-up (0.5 to 1.2 s) that the player can see: a crouch, a glow, a shadow on the
ground. Each target in the path tries to step out. Chance = f(speed, size, stamina, ground). Mud, ice and sand lower
it, fog and steam raise it (hard to aim), a slope downhill helps. A dodge is a visible hop with "Dodged!". Seeded
randomness so tests can replay a fight.

**Choosing.** About once a second each companion picks a plan from its temper, its health, its stamina and what is
around it: basic attack, signature move (cooldown), move to a better spot (higher ground, next to water for Rillip, a
sunny patch for Spriglet), guard a hurt friend, back off to rest. Curious companions walk toward land that boosts
them (they read `boostFor` from the polish round).

**The wild one** is also autonomous and its moves change the land too. A wild fire creature can set your meadow
alight, and then the right answer is to point Rillip at the river.

## 3. Commands (small and few)

| Key | Command | Effect |
|---|---|---|
| 1 2 3 | Pick a companion | the next command goes to that one only; no pick means all |
| Q | Come to me | they run to the player's spot (move the team onto high ground, out of mud, next to the river) |
| R | Go for it / Hold back | toggles bold and careful for the picked companion |
| F | Focus | everyone saves stamina for one strong move together at the wild one |
| E | Look closer | the noticing puzzle, below |

The player is never attacked. Walking matters because it moves where "Come to me" leads and what the player can notice.

## 4. Noticing: the learning heart

Near a feature that matters (a puddle, the river edge, a dry leaf pile, a sun-warmed rock, the mill's iron, a fog bank,
a slope, frost, tall grass), E opens a small card. The fight slows to a quarter speed while it is open, so the world
stays alive behind it.

Puzzle kinds, chosen from the real feature, the real weather and the team out:

1. **Who can use this?** Tap the companion whose ability this feature feeds. Then one "why" with two or three choices.
   ("The river water carries dissolved salts, so electricity travels through it.")
2. **What will happen?** "If Cindrift heats this wet ground, what comes off it?" steam / ice / nothing.
3. **Which way?** "Rillip makes a mist here. Which way will it drift?" Pick an arrow; the answer is the real wind.
4. **Find it.** "The wild one is tired by cold. What around here is coldest?" Walk to it and press E (shade, the pond,
   frost), checked against the real temperatures.

A right answer: the companion dashes to the feature and does a land move with the big source word, the feature changes
(a reaction, below), and the reaction goes in the Reactions book. A wrong answer costs nothing but a few seconds: the
companion tilts its head, and the card shows the true reason in one sentence. The same question is not asked twice in
a row; questions get harder as the player answers them right (spaced repetition, per concept).

## 5. Surfaces and reactions

A grid of cells (16 world units) around the fight holds a surface on each cell. Moves, weather and puzzles change them.
Every reaction is true and comes with one sentence a 9-year-old reads.

| Surface | Made by | Does |
|---|---|---|
| puddle | rain, a water move | conducts when charged; freezes when air is below 0 °C |
| wet ground | rain, splash | stops fire spreading; becomes mud on dirt |
| mud | water on dirt | slows, lowers dodge |
| dry leaves, dry grass | autumn, a dry week | burns |
| fire | fire move on dry stuff | spreads to dry cells downwind, burns out to ash, put out by rain or water |
| steam | fire on water or wet ground | blocks aim (more misses inside), drifts with the wind, fades |
| charged water | spark on puddle or wet ground | stings anyone standing in it for a few seconds |
| frost, ice | water when air is below 0 °C | slippery: things slide downhill |
| mist | water move when the dew gap is small | hides, drifts, fades in sun |
| loose rocks | rock move on a slope | roll downhill along the real slope |
| vines | leaf move on soil in sun | tangle: slow |

Reactions combine on their own, which is where serendipity comes from: steam drifts over a charged puddle, a burning
patch reaches a wet cell and stops, rocks roll into the river and splash. When two companions' moves meet in one
reaction (splash then zap on the same puddle), that is a Together move from the existing book and still gets the
discovery card.

## 6. Before the fight: preparing the team

A Team page (menu, any time outside a fight):

- **Who comes out**: up to three. The rest follow and cheer.
- **How they fight**: bold, steady or curious for each.
- **What they carry**: one held thing each, all real objects found in the valley: flint (fire catches faster on dry
  stuff), copper wire (sparks travel farther through water), a feather (lighter, dodges more), a waxed leaf (stays dry),
  a lens (Sun Sip stronger in sunlight), a wool scarf (cold hurts less).
- **Growth**: levels raise stamina, power and dodging skill; evolution changes size and traits (shown on the card).

## 7. Build plan

1. **Rules** (src/field/*, pure, node tests): traits, surfaces and reactions, the fight step `step(state, dt, input)`,
   companion and wild-one minds, puzzles from the real feature and weather, held items, the Reactions book, save.
2. **View** (browser): drawing in the valley, the small cards and command strip, inputs, the noticing card, pop words,
   reusing fx from the polish round; playtest presets; a browser check on desktop and phone.
3. **Team page** and items in the world.
4. Retire the ring path once the field path passes every check.

## 8. Name

The design lead wants a better word than "-mon", which suggests monsters. The game already calls them companions on screen. Open for
A: keep "companions", or a short word of our own that fits curiosity.
