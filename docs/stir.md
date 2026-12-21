# Stir: the world moves to the music's own notes

This is the design record for the stir: the small effects and animations that go with the sound. It follows the music
([music.md](music.md)) and holds to the same rules: the world answers, the kin come first, nothing is a separate room.

## The idea

The valley already moved, and the music was already written from the valley. But each kept its own time. A leaf
swayed on a sine wave, a note sounded, and the two had nothing to do with one another.

The stir joins them with one rule:

> **Nothing keeps time of its own. Every small movement is the answer to a note that is sounding now.**

A note plays and a scattered few leaves shift a pixel and settle. The next note moves a different few. A raindrop in
the music is a splash on the ground. The held chord changes and the light lifts by a few parts in a hundred. Nobody is
meant to notice any one of these. Together they make the valley seem to breathe with what is heard.

It is not a beat visualiser. Nothing pulses in step, and no two notes move the same things.

## How it works

**One stream of notes.** The music hands every note it plays to one shared stream, with the moment it will be heard
(`src/stir/stream.ts`). The picture is told of a note in the frame it sounds: never before, and in the browser check a
median of 7 to 14 ms after. Bar lines and chord changes are told the same way.

**Ears.** Each kind of thing listens to some parts of the music and not others. The table of them is `EARS` in
`src/stir/answer.ts`:

| Ear | Hears | What has it |
|---|---|---|
| `leaf` | the wind's figure, the tune | clusters of leaves in a crown or bush |
| `bloom` | the tune, the wind's figure | flower heads, bluebells |
| `blade` | the wind's figure | blades of grass, the airship's wind streaks |
| `glint` | the tune, rain and stars, the bass | light on the river, crystal faces in stone |
| `ripple` | the bass, rain and stars | rings on puddles |
| `dew` | rain and stars, the tune | drops on wet grass, on a spider's web, on drifting seeds |
| `fall` | rain and stars, the wind's figure | snowflakes turning |
| `flame` | the tune, the wind's figure, the bass | lamps, lit windows, glow-worms |
| `wing` | the tune | butterflies and other fliers at rest |
| `star` | rain and stars, the tune | specks of light in the air, glitter on the sky islands |
| `echo` | the tune, the bass, the wind's figure, the held chord | wet rock in the cave |
| `bough` | the bass, the held chord | (free: nothing uses it yet) |
| `lamp` | the quick pulse, the bass | (free: for lights on machines) |

**Who answers a note looks like chance and is not.** Every thing that can stir has a number of its own, and so has
every note. A note picks a thing when a hash of the two numbers falls under the ear's share. So each note moves a
different scattered few, and no pattern can be seen in which.

**Two things lean the choice.** A louder note moves more things. And a thing can say where it sits from low to high:
it then answers notes near that height far more often. Small light things sit high and heavy ones low, so the top of a
crown stirs to high notes and a boulder winks on the bass.

**Each answer starts a little late**, by its own few hundredths of a second, so a note's answers never land in one
frame.

**Three shapes.** An answer that lights goes quickly up and slowly down (`swell`). One that moves goes out, back past
where it began, and to rest (`sway`). In the cave it comes again and again, fainter (`echoed`).

**Rings.** When something happens in the story, the first note of the music's gesture for it sends a ring out across
the ground from where it happened. Blades and leaves and specks of light answer as the front passes.

**The bar.** A few slow things follow the bar and the chord and not single notes: see below.

## What answers what

### By place

| Place | What stirs |
|---|---|
| Open meadow | Blades of grass bend and catch the light on the wind's figure: more of them in a breeze, and most where the gust that the player sees is passing. Flower heads nod to the tune. Butterflies at rest flick their wings to it. |
| The woods and the orchard | A few clusters of leaves in a crown shift a pixel with the wind and back. A note picks some of the trees and then a few leaves on each, high leaves for high notes. One in a few catches the Sun or the Moon. Bluebells nod to the tune. |
| River and banks | A few of the Sun's glints on the water lengthen and flare on a note, and the Moon's at night. |
| Heath | Glow-worms brighten with the tune. |
| The ridge and the grove | Granite, marble, quartz and magnetite have crystal faces that wink in sunlight or moonlight. A big stone answers low notes, so the boulders wink at the bass that comes with the player's own walking. A small one answers the high notes. |
| Echo Cave | By lantern light, specks of wet rock glint on every note and twice more, fainter, as the echoes come back. The music has its longest echo here, and so does the light. |
| The cottage and the moorings | Lit panes and lamps flicker with the tune, and their pool of light on the ground swells with the held chord. |

### By weather and hour

| What is so | What stirs |
|---|---|
| Wind | Each note of the wind's figure sets one more streak of air going, as well as the leaves and grass above. |
| Rain | Every drop the music plays is seen to land: a small crown, then a ring. Puddles get a wider ring now and then on a drop or a footfall. |
| After rain, and dewy mornings | Drops on the grass and on the web flash on the high notes and the tune. |
| Snow | A flake here and there turns and catches the light. |
| Thunder | A stroke of lightning that is due waits, at most a second, to fall on the next beat. |
| A low gold Sun, a wet morning, a clear moonlit night, a wonder in view | The air glitters: specks light on the tune and the high notes, gold by day and blue at night. An ordinary noon has none. |
| Cloud shadows | They surge and ebb once a bar, and darken a very little while the chord is held. |
| Every chord change | The light lifts by up to five parts in a hundred, warm by day and blue at night, and settles over a few seconds. |

### By what is happening

| What happens | What stirs |
|---|---|
| A kin sings | It lifts a pixel or two on each of its own notes. The shy kin's ears twitch as it tries a note. |
| The companion sits by something it has noticed | The glitter in the air gathers round the thing, while the music holds its question open. |
| A wonder appears or a kin asks something | A short slow ring, from the thing the companion is sitting by when there is one and from the player when not. |
| It is looked at, something is learned | A wide ring from the player, as the harmony comes home. |
| A kin joins | The widest ring. |
| A first time, a rest at the cottage, a puff on a dandelion clock | Each a ring of its own size and speed, from the player. |
| A drifting seed | It flashes as it turns, on the high notes. |

### By the player's own feet

The player's footfalls and the companion's landings are notes too ([music.md](music.md)), and they are answered
where they fall, not scattered over the view.

| What lands | What stirs |
|---|---|
| A foot on grass | A fleck where it fell, and the blades within a step of it bend. |
| A foot on a path | A small puff of dust. |
| A foot on a plank of the bridge | The plank lights for a moment. |
| A foot on a stepping stone | That stone glints. |
| A foot in a puddle or the shallows | A ring spreads. |
| A foot on snow | A print, which stays a few seconds. |
| The companion landing | Two small puffs. |
| A footfall beside a bush or a flower | It is brushed: a few of its leaves move, as on a note of the tune. |
| Echoing stone | It answers footfalls as it answers the bass. |

The walk and the hop are drawn on the music's own bar, so a foot comes down when its note sounds. Sunrise, stepping
into the Sun, a new step of a project and a run of right answers each send a ring of their own.

### In the air and in battle

| Where | What stirs |
|---|---|
| The airship | Far clouds and mist drift in surges that follow the bar. The Sun's glow swells with the held chord. The rims of wisps catch the light on a note. Birds beat their wings once every two beats. The sky islands glitter and the wind streaks brighten on notes. The jetty lamp's flame leaps with the tune. |
| A battle | The ring on the ground pulses with the quick tick of the battle music. |

## What it leaves alone

The valley is also an instrument for reading the real world, and the stir must not bend a reading.

- The river's glints still run at the speed of the water. Only their length and brightness answer.
- The waterwheel turns at the rate the count gives.
- Cloud shadows surge and ebb, but over each whole bar the change comes to nothing, so the wind's speed can still be
  read off them. The clouds the airship measures against are left alone: only far scenery surges.
- Shadows, the Sun, the Moon and the stars of the sky view do not move to the music.
- Lightning falls as often as before. It is only moved by up to a second.
- The sway of plants in the wind is unchanged. The stir moves leaves on top of it.

## With the music off

The world does not stop breathing when the sound does. While any mood is set, the engine writes the score. With Music
off, Sound off, or before the player's first touch (when a browser allows no sound), it writes it silently against the
page's clock and tells the stream every note it would have played. The valley answers a score nobody hears.

## With less motion

When the player has asked for less motion, in the game's settings or the device's, nothing stirs at all. Every
question to the stir answers nothing, and the drawing is what it was before the stir existed.

## Looking at it and tuning it

- **`?stir=N` in the page address**, in any build. `?stir=0` stills it, `?stir=1` is how it ships, `?stir=3` makes
  every answer three times as strong and as common. Up to 8.
- In a dev build, `edumonDev.stir.exaggerate(3)` does the same while playing, and
  `edumonDev.stir.show('#ff00ff')` draws every mark of the stir in one colour, to see what is answering.
- How much of each kind of thing answers a note is its `share` in the `EARS` table. How long an answer lasts is its
  `life`.
- How far and how fast each story ring runs is the `RINGS` table in `src/stir/valley.ts`.

## Adding something that stirs

Whoever draws a thing asks one question about it, by a number of its own:

```ts
import { stir } from '../stir'

// A lamp on a machine: 0 to 1, how brightly it is lit by the notes that picked it.
const lit = stir.glow('lamp', machine.seed * 7 + lampIndex)

// A reed: -1 to 1, how far it is moved. The third number is where it sits from low (0) to high (1).
const bend = stir.move('bloom', reed.seed, 0.4)
```

That is all. The answer is nothing when the music rests, when motion is reduced and when the stir is stilled, so no
case needs handling. `stir.level('pad')` is how strongly a part sounds now, `stir.beat()` is where in the bar the music
is, and `stir.fresh()` is the notes that began this frame, for something a note should set off.

For a crowd of thousands, work out what a note picked once and keep it (`keeper` in `src/stir/kept.ts`): the grass
does this.

The `lamp` ear is there for machines: bulbs, indicator lights and consoles blink on the quick pulse, and on the bass
when there is none.

## Cost

Which leaves and blades a note picks does not change while the note lasts, so it is worked out once when the note
sounds and kept. Measured on a headless browser drawing in software, the stir adds about 0.4 ms to a 7 ms draw on a
breezy morning and about 0.8 ms to a 5.4 ms draw in a storm. Nearly all of that is the drawing itself: about 110
clusters of leaves and 90 blades a frame, beside the 600 to 900 pictures the valley already draws.

## How it is checked

- `tests/stir.test.ts`: the rules. Notes are felt from the frame they sound and not before. Each note picks a
  different scattered few. Loud notes pick more. Things answer notes near their own height. With no sound at all the
  engine still writes the score.
- `tests/stir.mjs` (`npm run stir`, and with `MOBILE=1`), against a dev server. It counts the stir's own marks in the
  world's canvas: the unheard score before a touch, nothing at all when stilled or with less motion, each note drawn
  within a frame or two of sounding, a ring's marks at its front, and the address knob.

## What this does not do yet

- **How much is enough has been set by counting, not by eye or ear.** The amounts ship at a guess of "barely
  noticed". Play with `?stir=0`, `?stir=1` and `?stir=3` side by side and change the shares to taste.
- The `lamp` ear has nothing to light until there are machines.
- The close-up lens, the kin moments' own scenes, the menus and the roadmap page do not stir.
- Swallows, mayflies, the fairy ring, chimney smoke, wild kin and the creatures in a battle keep their own time.
- Whether a foot is seen to land on its note has been checked by the numbers (the walk is drawn from the bar), not
  by watching it.
- The reed pond, the waterfall's spray and the coast have nothing of their own yet.
- Thunder has no sound tied to the stroke.
