# The engine, measured

How the valley's drawing was studied from first principles, what was changed, and what was left alone and why. The
change is one small thing, the picture table (`src/engine/table.ts`). Most of this record is the measuring that
decided it, because the measuring is the part to reuse.

## The method

The method is borrowed from our kernel and quantization work in Moissanite-Labs (silistack, siliquant, silikernels,
sili-vertical). Those repositories are about matrix kernels, lattice quantization and a planner, and none of that
code belongs in a canvas game. What carries over is how they decide what to build:

1. **Attribute first.** Count what a frame really does, by the place in the code that does it, before forming a
   view about what is slow.
2. **State the ceiling.** For each kind of work, measure what the frame would cost with that work gone entirely.
   Nothing that could be built can save more, so an idea whose ceiling is inside the noise is dropped unbuilt.
3. **A/A before A/B.** Time the same thing against itself first. A difference smaller than that is not a result.
4. **Exact against a reference.** Keep the plain way of doing the thing, and prove the fast way gives the same
   pixels, not similar ones.
5. **Gates that count, not gates that time.** A test that asserts on milliseconds fails on a busy machine. A test
   that asserts on the number of image calls in a pinned frame fails only when the code changed.
6. **Prove the check can fail.** Put a fault in and see it caught.
7. **Name the regime.** Say what machine and what drawing path the numbers are from, and what is not known.

## Where a frame goes

A breezy sunny morning from where a new game begins, 575 by 359 canvas, mean of twelve draws
(counted by wrapping the canvas calls and reading the caller from the stack):

| What | Image calls a frame | Canvas areas of pixels a frame |
|---|---|---|
| Plants leaning in the wind, a band at a time | 708 | 0.86 |
| Everything standing that does not lean | 104 | 0.57 |
| Leaves stirring on notes | 50 | under 0.01 |
| Shadows being finished off-screen | 49 | 1.33 |
| The shade layer laid on the ground (four times under broken cloud) | 4 | 3.99 |
| The ground, the fixed shade, the cloud shadows | 6 | 2.54 |
| All the rest | 44 | 0.16 |
| **All image calls** | **965** | **9.45** |

There are also about 550 small filled rectangles (2 canvas areas, nearly all of it two full-screen washes) and 196
saves and restores.

So the calls and the pixels are in different places. Three quarters of the calls are leaning plants, which cover
less than one canvas between them. Nearly half the pixels are the shade layer, in four calls.

## Ceilings

The same frame timed with one kind of call left out, each draw forced out to pixels (a canvas only records calls
until something reads it, so timing the calls alone measures the recording). Forty rounds of ten frames, the modes
taken in a different order each round. Milliseconds a frame, median:

| Frame | ms | Most it could save |
|---|---|---|
| As it was | 7.72 | |
| As it was, again (the noise) | 7.77 | 0.05 between medians here, and up to 0.8 in later pairs; quartiles about a millisecond wide |
| No leaning bands | 5.07 | 2.65 |
| No shade laid on the ground | 5.92 | 1.80 |
| No plain sprites at all | 7.51 | 0.21 |

Two of the five ideas on the list ended here. Caching every sprite already flipped and scaled, so that a stamp is
one plain copy with no save, move, mirror and restore, cannot save more than a fifth of a millisecond, which is
inside the noise. Skipping frames in which nothing changed was not taken further: two draws a moment apart, in the
one frame tried, differed in over three thousand pixels, because the music moves something in nearly every frame.

## What was built: the picture table

A plant leaning in the wind was drawn as up to twelve level bands, each shifted sideways a whole number of pixels,
so that every pixel stays whole. But the lean is itself a whole number (from three pixels left to three right), so
the same plant leaning the same amount is the same picture every time, and there are six such pictures at most. That
is a function of a few small integers, which is a table.

`src/engine/table.ts` keeps pictures by what they are of and how they were made. `stampSway` in `src/scenery.ts`
asks it for the plant's picture at this lean, and stamps it whole: one image call. The first time, the picture is
painted by `lean`, the same band-by-band function that used to draw to the screen. There is one account of how a
plant leans, and it is the reference.

The table is bounded at 1.5 million pixels (6 MB) and lets go of what has gone longest unused; a picture over
60,000 pixels is never kept and is drawn the long way.

### What the proof found

The first run of the pixel check failed by one pixel in one frame out of nine. The cause was not in the table.

Trees and bushes stand at their own sizes (from about 0.6 to 1.15 of the painting), so each drawn pixel must choose a painted
one. The old drawing made that choice afresh wherever the tree stood on the screen, and the browser's arithmetic
for it depends, in the last digit, on where that is. Taking the plants of one frame and drawing them at sixty
whole-pixel places, 13 groups of 19 came out as more than one picture, some as dozens. A tree's pixels were
shifting very slightly as the view scrolled.

So the choice is now made once. `sized` in `src/scenery.ts` works out the tree at its drawn size at one fixed
place and keeps that; the bands are then cut from it a whole number of rows each, with nothing left to choose. The
long way became a function of the plant, its size and its lean alone, and the table matches it exactly.

Against the old drawing the new one differs in 10 frames of 32 tried, by a row of pixels in a tree here and there.
Magnified side by side they cannot be told apart. This is the one place the change is not pixel-identical with
what shipped before, and the reason is that what shipped before was not one picture.

The check then failed a second time, once, only when it ran beside two other suites: about four hundred pixels,
each one colour level out. With the machine busy the wind was at a different moment, and a tree the player stood
behind happened to be leaning. Such a tree is drawn see-through, and the browser blends a whole picture and a strip
cut from one by slightly different arithmetic. So a see-through plant is not taken from the table: it is drawn the
long way, as before. There are never more than a few, and the check now stands the player behind a leaning tree on
purpose.

## What it bought

Milliseconds a frame, median, the long way against the table, measured in interleaved blocks with each run twice:

| Hour | Desktop size, long | Desktop size, table | Phone size, long | Phone size, table |
|---|---|---|---|---|
| Breezy morning | 7.7 and 8.5 | 6.2 and 6.4 | 6.8 and 6.6 | 5.1 and 5.1 |
| Thunderstorm | 6.4 and 6.4 | 4.9 and 5.3 | | |
| Moonlit night | 6.1 and 5.6 | 3.8 and 3.8 | 4.6 and 4.1 | 3.0 and 2.9 |
| Calm sunny morning | 4.4 and 4.4 | 4.3 and 4.3 | | |

About 1.5 to 2 ms a frame whenever there is wind, a fifth to a third of the frame, and nothing on a calm day when
few plants lean. The breezy frame goes from 879 image calls to 227.

In a thunderstorm, standing still, the table settles at 195 pictures in 0.72 million pixels (2.9 MB) and paints
0.2% of what it is asked for. Walking, it paints under 1%, reaches its limit and lets the oldest go.

## How it is checked

- `tests/table.test.ts`: the book-keeping. A picture is painted once, another lean or plant is another picture,
  the room is never exceeded, the longest unused goes first, painting one picture may look up another. Three
  faults put into the table each failed these tests.
- `tests/engine.mjs` (`npm run engine`, and with `MOBILE=1`), against a dev server. In a breeze, a storm and at
  night, standing in three places each, and once more behind a leaning tree, the frame is drawn the long way,
  from the table twice, and the long way again, with the game's clock held and the stir stilled. All four must be
  the same picture, byte for byte. Then the most visible looked-up picture is stamped one pixel to the side and
  the frame must differ, which shows the check can fail. So does taking the see-through tree from the table: that
  fault was put in and caught. A frame from the table must stay under a stated number of image calls and under
  half the long way's.
- `window.edumonDev.engine.useTable(false)` in a dev build draws everything the long way, and
  `engine.kept().tally()` says what the table holds.

## What was not built

In order of what they could save:

1. **The shade passes: at most 1.8 ms under broken cloud** (a clear sky has one pass, not four; that was not timed)**.** Under broken cloud the
   shade layer is multiplied onto the ground four times, a pixel apart, to soften the edge of a shadow. Each pass
   rounds to whole colour levels, so no single pass gives the same pixels. A softened layer worked out once when
   the shadows are baked, and multiplied once, would be within a level or two and would need the moving shadows
   (the player, the kin) handled apart from the fixed ones. That is a change to how shadows are made with a stated
   tolerance, not a proof of sameness, and it was left for a decision.
2. **Baking what never moves into the ground.** Rocks, fences and calm-day plants are stamped every frame. They
   could be painted into a layer once. The 104 plain stamps cost at most 0.2 ms here, so this waits until a
   measurement on a real phone says otherwise.
3. **Plain sprite copies and skipping still frames.** Dropped at their ceilings, above.

## What does not carry over

Lattice quantization, the register-level kernels, error-correcting codes, the formally checked controller and the
planner have no counterpart in a 2D canvas: the browser does the per-pixel work and gives no access to it. The
table idea is the nearest relation of the kernel work (work out once what depends only on a few small integers),
and the gates are the nearest relation of its tests.

Foundation-0's own computing research (`silic0n`) was read as well. It holds exact certificate suites (machine
arithmetic, Boolean circuits, cryptography, quantum circuits) and a study of memory-cell timing, and nothing that
draws. Its form is the useful part: a claim, a separate checker, and a checksum of the result. The pixel check is
that form with one change. A checksum of a frame kept in the repository would not hold, because nothing promises
that the same canvas calls give the same pixels in another browser, or in another version of this one (both faults
found above came from the browser's own arithmetic). So the check compares two drawings made in the same browser in
the same run, and keeps no checksum.

## What is not known

- **Every number here is from one regime**: headless Chromium drawing in software on a server. That is how the
  browser reported itself (canvas "software only"), and no way was found here to run the graphics-card path. On a
  graphics card the cost of a frame is far more in the number of calls than in the pixels, so cutting 650 calls
  should help at least as much there, but each kept picture is also one more image for the card to hold. This
  needs timing on real phones.
- The first frame somewhere new paints its pictures (about ninety in a breeze). What that one frame costs was not
  timed.
- The check covers ten frames. Its second failure showed that which plants lean, and so what is compared, depends
  on the moment the wind is at. More frames, at more moments, would say more.
