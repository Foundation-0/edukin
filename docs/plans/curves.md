# True curves, and a kin who paints with them

**A, now:** every moving line is drawn by its cause, and the same few shapes return everywhere, so the eye knows them before they have a name. **B, later:** a kin of making.

# A. Rules for moving lines

1. **No stroke without a cause.** It is traced through a field of the simulation. Still field, no stroke. No added wobble, no stamped curl, no movement from the music.
2. **One brush.** 10 to 16 traced points, one tapered fill, no outline, blur or glow. Wider is stronger. Length is speed x 1.5 s, so longer is faster (compare wind with wind, water with water). It melts by losing the same share of itself in each moment, as a swing dies.
3. **Two budgets.** Running water: at most 6 threads in the fall, 4 in the river, 8 together. Passing strokes: at most 4, usually 0 to 2. None across a face, no flashing. Reduced motion: a still, complete stroke.
4. **Big enough.** Note true size, drawn size and phone pixels for each curve. Under 6 pixels tall it does not count as shown.
5. **Where scales differ, test the shape, not the size. Show chance with many, never with one.**
6. **Never pointed at or tested in play.** A child who asks gets the real answer at once, with "about" where it is about.

| Family (bold: met often) | Law | How it is drawn |
|---|---|---|
| **Bow:** "every step the same bit steeper" | y = g t² / 2, gaps 1, 3, 5, 7 | Lobbed pebble, frog's hop, the fall. Skipping stones fly too flat to see: they teach rings |
| **There and back;** handed on, a wave | A e^(-zwt) cos(wt); cos(ks - wt) | Plants, Moon thread, gust. Tide lines: for a week the sea writes them, for a week it rubs them out |
| **Ring:** "the same far all round" | r = c t | 2 or 3 broken ellipses, 0.45 as tall as wide, 7 units a second, drifting with the current |
| **Whirl:** "turn a bit, grow a bit" | one per side every [D / (0.2 U)](https://en.wikipedia.org/wiki/Strouhal_number) | Eddies. Seed heads turn [about 137.5 degrees](https://en.wikipedia.org/wiki/Fermat%27s_spiral) a seed, only close up with 150 dots or more |
| Wander: "four times the hops, twice as far" | about hop x √N | Warmth passed on by **touch:** at most 3 strokes of 16 hops, more from the warmer side, no fork. Above a warm back, rising air |
| Fork: "one becomes two, each thinner" | trees: [thick² = thin² + thin²](https://arxiv.org/abs/1105.2591) | Painted, not a stroke. Lightning: one bright way down, faint branches, one slow fade |
| Side by side: "squeezed, they hurry" | the line follows v(x) | River threads; even lines round Tuggle's wire. The river's speed ignores its width today, so only length may show speed |

**A correction:** a stick's shadow tip draws no circle here. It draws a straight line in late March and opposite bows in June and December ([such curves](https://en.wikipedia.org/wiki/Sundial)).

## Build first: one place, three things, shown together

1. **The fall.** 16 m, drawn 54 units high, so it gets its own named scale in `src/physics/units.ts`. Foam patches leave the lip at equal times and sit at H (t / T)², with T = √(2H/g) = 1.81 s. Threads thin, then break into tufts below half way. Things dropped over the lip change to this scale.
2. **The gust.** New work, since grass is painted ground: 40 to 80 tufts bent straight from `gustAt` (`src/play/wind.ts`), a soft pale band moving with the crest in every wind direction, 1 or 2 thin strokes. Soften the hard 3 px limit in `src/physics/sway.ts`, or strong gusts vanish.
3. **The curl.** One stone in the river, 30 units wide, away from the stick races, with at most 4 fading whirls, left and right by turns. Use **drawn** width and speed: at 0.6 m/s, one per side about every 11 s. Add them to `current` in `src/physics/fields.ts`, not to `currentAt`: stroke, leaf and lens then agree, and bank readings stay. This gives you the curling water, honestly.

**Then** tide lines, true rings, the hop. **Take out** the sines in `src/play/view.ts` (wind streaks) and `seeds.ts`, the flutter in `src/kin/strand.ts` whose rhythm ignores the wind, and blades and puddles that move on notes.

**Kin** carry the law in tail, thread, hop and track, never in the face. Plipkin hops a bow and lands in a ring; Tickory swings; Tuggle's rounds lie side by side; Baskling wanders. Rolling Cobblet prints **equal** gaps while its taps quicken; dabs left at each swing of Tickory's weight lie 1, 3, 5, 7 apart.

**Tests.** Strokes within 5 degrees of their field; no field, none. Fall gaps within 3 percent. Crest, longest stroke and wind peak within 10 units. Whirls on one side 4 to 5 stone widths apart. Budgets hold for a simulated hour. Time it all on a cheap phone; if slow, halve the tufts first.

# B. The kin of making

**A line is a walk plus a wag.** Walk straight and wag: a wave. Walk round: a flower. Walk inward: a shell. Along your own outline: a woolly horse.

**Who.** *Snoodlet*, grown *Meandrel*: small, round, furry, with a very long nose ending in a brush. The feet are strict, the nose is a clown, so its body **is** the rule. Its model is the sengi, a real long-nosed animal; several kinds [keep cleared paths](https://en.wikipedia.org/wiki/Elephant_shrew). It never says "beautiful" or "wrong". It walks what you made, looks up and asks: "And then?"

**First evening, no words.** Your finger wiggles, the nose follows. You let go, and it walks on repeating your wiggle, pause and all, very seriously. Then it settles into one wag, comes to a ring of stones, goes round, and your silly wiggle comes home as a flower.

**The best minute: half a pebble.** Pebbles say how many wags to a lap. Seven: seven petals. Seven and a half: the line misses its start. The animal looks curious and walks on, and the second lap laces it into fifteen. The mistake is finer than the plan.

**From hand to sign,** each on another day:
1. **See.** Tap a gust, and its real wave lifts off the grass onto your sheet. Here A and B join.
2. **Bend** one thing, the rest keeps still: pull a petal for how big, lay pebbles for how many. A guess may lie beside the rule, without a tick.
3. **Say:** "Pebbles for each lap."
4. **Write.** On the back stands only the 7: touch it and the petals tremble. If the child asks, all of it: *reach = 5 + 2 x wag(7 x turn)*, which the world writes r = 5 + 2 sin(7θ).
5. **Paint your own** with four tiles: number, how big, how many, wind. Every sentence gives a picture. Put *wind* where a number was, and your flower opens with each gust, just as Whifflet's ears lift. You have painted an instrument.

**Where paintings live.** *The mill wheel:* the keeper cuts your flower in wood, the river turns it, a rod rides the rim, and a paper bird beats its wings once a petal. The child has designed a motion. The deep flower above would jam, so the keeper cuts a gentler rim (under about 30 degrees steep) and a lever makes the lift big again. A child may try the deep one and see it stick. Al-Jazari described [such shafts in 1206](https://en.wikipedia.org/wiki/Ismail_al-Jazari). *The river:* lay a ring of petals, and the quick middle bends it into a bow, a picture of the river's speed. *Also* sheet, lantern, airship and cottage wall.

A painting obeys the child; water, wind and falling things never do. It earns nothing, opens nothing and goes to no stranger.

**For every child.** Feet are a drum and the nose a rising note, so you can hear the flower close, or miss. One tap is one wag. Shaky hands are not corrected. The back can stay unturned for ever.

## Smallest first version

One sandy yard, no words, no formula: true replay, one wag, straight way and ring, pebbles with the half, pull for size, three paints, sound, and the sheet that already moves in the wind. A single wag, a slow drag, a tap and a scribble each need a planned good answer; the sketch fails on the first two. **Second,** wheel and bird, a reason to want a certain shape. **Third,** the back with one number.

**Watch five children,** one who says "I hate maths". Do they smile when it copies them, start again unasked, make six petals on purpose, wait at the half pebble? If nobody smiles, change the animal, not the mathematics.

**Honest limit.** [A review of drawing by program](https://el.media.mit.edu/logo-foundation/resources/papers/pdf/research_logo.pdf) found mixed results and that exposure alone is not enough. Build this for joy, and claim no better marks. The main risk is sameness after the tenth flower.

## Decided

1. **The animal** is the long nose: Snoodlet, grown Meandrel. If children read the nose as rude or as an elephant at phone size, we look again.
2. **Two kin.** The kin of light stays a separate friend: light lets you see, this one makes. They meet when a lamp throws your flower on the wall.

**Not checked:** a real phone, the 30 degrees (a judge's figure), names beyond one quick search. Kolam, sona and Islamic star patterns are older masters of this idea; each waits for a reader from its own people.
