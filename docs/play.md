# Play: the valley answers back

This is the design record for the play layer. It sits on top of the three open pull requests (#5 deeper worlds, #6
the curious valley, #7 kin moments) and changes none of their rules. It changes what a child does in the first minutes
and what the valley does in reply.

## What was wrong

A new game opened on a dashboard: a goal pill, a level chip, a lead card, four dock buttons, an airship button, and a
line of text telling the player to tap a plant. Tapping a plant opened a panel. The panel held rows named
"Investigate", most of them locked. A row led to a form with steps and lettered choices, and the form ended with
"logged in your field book".

Every fact in those forms is true and carefully sourced. The trouble is the shape. The child's question was answered
by a panel, the world stood still while they read it, and the reward was a count going up. The valley was a menu with
scenery. The same shape repeats in kin moments (bars, command strips, noticing quizzes) and in the airship (a card for
each new thing in the sky).

## Six rules

1. **The world answers.** What the player does to the valley, the valley does something back, in the valley. No
   question the game raises is answered by a panel.
2. **Kin wonder first.** The kin are the curious ones. They show what they want and what they expect with their
   bodies, and the player learns by reading them and helping them.
3. **Predict with your body.** A prediction is where you stand or what you do, never a choice from a list. When the
   world does something else, that surprise is the lesson.
4. **Understanding is a new verb.** What the player works out lets them do something they could not do before. It is
   not a number, a badge or an unlocked row.
5. **Always something small, sometimes something grand.** Something delightful every few seconds (a plant nods, a
   seed flies), something that changes the situation every minute or two (the kin creeps closer), something to come
   back to after ten or twenty (your seeds have come up).
6. **One world, no rooms.** Nothing sends the player to a separate screen to learn. The field book is a memory that
   draws itself, not a menu of jobs.

## What is built

### The wind can be seen

The valley already had real wind: a direction and a speed from the almanac, for every minute of every day. Nothing
showed it but chimney smoke. Now gusts travel across the meadow in bands, flowers and tree crowns lean as each band
passes, and thin streaks in the air run downwind. Harder wind means more streaks and a deeper lean.
Streaks move at exactly the seeds' own pace (the wind times the same drift factor), so the air that is seen and the air
that carries the seeds are one. A few streaks, with a bright mote riding at the head of each, always drift near the hero,
so the wind can be read where the player stands. Reduced motion turns the lean and the streaks off.

### Dandelion clocks

Dandelion patches and the open meadow carry seed heads. They are the first toy.

- Walk through a clock and its seeds fly.
- Tap a clock, or press E beside one, to pick it. Tap again or press E to blow. The nearest thing wins: a sign, an
  instrument, a landmark or a wondering kin that is nearer than the clock gets the key or the tap, and while a clock is
  held E always blows it. The "Blow" label floats at the clock's head, and nothing else is offered for a closer look
  until it is blown (`src/play/priority.ts`).
- A clock in the hand stays on its stalk in the save until it is blown, so closing the page with one held loses
  nothing.
- Seeds ride the real wind. They go downwind, farther in a stronger wind, and farther from the hand than from the
  grass because they start higher.
- Over sunny bare ground and sun-warmed rock the air rises, and a seed crossing it sinks more slowly or lifts.
- In rain, fog or dew the heads are shut and nothing flies. They only drip.
- A seed that lands on grass may lie there, come up as two leaves a little later, flower the next day and carry a
  clock of its own the day after. A seed on the river does not sink. It floats on the water, carried downstream at about 13 units a second, and goes
  after four and a half seconds (`src/play/floats.ts`). A head blown by hand grows back in six hours. A head a gust
  has puffed is only partly emptied, and grows back in three.

None of this is explained to the player.

### The shy Spriglet

The first kin used to emerge from a card after the player had named three plants in forms. It now lives in the meadow
from the first minute, hidden in a tuft of long grass with its ears showing.

- Four seconds into a new game a gust shakes a few seeds loose from a real ripe clock upwind of the den, so they come
  past it. If no clock stands there, nothing happens. The Spriglet bursts out, leaps for them, and bounds back to its
  tuft. Nobody has said a word. A seed the wind brought is a quiet bonus: it is not written in the field book. The first
  catch that is, is one of the child's own seeds.
- Walk straight at it and it bolts, and trusts you a little less.
- Keep still and it peeks out, then creeps closer by itself. Patience alone brings it to your side, asking. It does
  not make it yours, but one gift of seeds after that always does.
- It asks without a word. Sitting by the hero, it looks from the hero to the nearest ripe clock and back, turning its
  head every few seconds, and that clock glows softly while it does. If the child has sent no seed after about twenty
  seconds of this, it hops at the clock, once (the save keeps that it has).
- Patience gets somewhere. When its trust has reached the most patience can give, and the hero has kept still half a
  minute more, it runs to the nearest ripe clock, picks it, carries it to the hero and puts it down, so the hero is
  holding it. That is a real clock, gone from its stalk, and the child can blow it. It will not do this while the hero
  walks about or already holds a clock.
- A stroke is welcome only once it has come to the hero, and warms it to bold at most, with a few seconds before the
  next one counts. Seeds win it for good.
- It follows a bold hero no more than about 300 units. Farther than that it stays where it is, and later turns up at
  the edge of sight and runs in. It never appears in view from nowhere.
- Where it is and how far it trusts the hero are kept as they change, so a gift of seeds is still a gift after a
  reload. Its home tuft is on open grass, away from the garden frames.
- It cannot resist a seed. Send seeds its way and it chases them, and each head of seeds it catches from you is a
  gift. To send seeds its way you have to stand upwind of it, so the player works out which way the wind blows
  because they want something.
- After three or four gifts (fewer if you were patient first) it runs to you, bounces, and joins. There is no card
  and no cut: it becomes the companion where it stands. The loudest moment of the first minutes follows: a burst of
  motes at the kin, a rising chime, a heart, its name in big letters, and then the sketch "It trusts me" lifts off to
  the field book (`src/play/celebrate.ts`). While it plays the page body carries the class `celebrating`, and the rest
  of the screen waits for it to be gone.
- It never crosses water and never runs from a fright for more than a moment. It goes to ground on the bank it is on,
  where the player can still see it.

The old way (name three plants, meet it by an oak) still works, for anyone who goes that way first.

Once it has joined, it still chases every seed. When the player picks a clock it bounds off downwind and waits where
the seeds will come over. It is predicting, and showing its prediction with its feet.

### What it was told, it does

Something a child explains to a kin becomes what that kin does from then on. About three hours of the valley later,
when the moment is there, it looks at the child, hops twice, and does it, in full view, with nothing written on the
screen. If it works out, a sketch flies to the book: "I told it something. Later it did it all by itself." After that
it does it whenever it is time, without ceremony. Another kin that was not told goes on in its own way.

| Explained | Before | After |
|---|---|---|
| Seeds go with the wind | It waits half way for the seeds of the clock in your hand | It waits where they really come down. Now and then it shakes a clock itself and races the seeds |
| It is still behind a tree | In a gust it stands low where it is, its eyes half shut and its ears flying | It runs to the stillest air within reach and sits one step beside the best place, which is yours |
| Warm air goes up over a rock | It chases any seed | It plucks one, lets go of it over a warm rock and looks after it with its whole head |
| Water is quicker round the outside | It throws its stick in at its feet, where the water is slow | It throws it into the outer lane and runs along with it |
| Rocks hold the warmth of the day | At dusk it lies down wherever you are | At dusk it lies on a rock, as long as that is warmer than the grass |

Sit down in the still air with it, or beside the rock, and it leans on you, for as long as you like.

It can go wrong, because the wind and the water are the real ones: a seed can fall, a stick can land on the bank. Then
nothing is written down and it tries again another time. In a thunderstorm no kin goes to a tree, whatever it was told.
It goes to the cottage door if that is near to both of them, and otherwise it presses up against the child. Nor does it
start on any of the other four while there is thunder about.

Only these five ideas have something to do. What a child explains after a kin moment (steam, sound, and so on) is kept
in the book with their words, as before, and changes nothing in what a kin does yet. The exception is the warm rock.

**One thing at a time.** Whatever the companion does that asks to be looked at goes through one budget
(`src/play/calm.ts`): 45 seconds of quiet after the last one, 90 seconds between two loud things, two minutes between
two tender ones, five in ten minutes at the most, and ten hours of the valley between two that are new. A wonder in the
sky, a friend made and "Seen this before" count as well, and a notice of the companion's waits its turn.

### A friend who plays

The companion has a day of its own. It comes from numbers the valley holds, and from nothing else: how long the child has
kept still, how much breath the kin has, whether it rains, how warm the rock is. There is no hunger, no loneliness and
no mood to keep up. A kin that is left alone is content.

- **It comes to meet you.** When the page opens it is some way off with its nose in the grass. It looks up, calls,
  gallops over and digs its paws in. On dry grass it stops beside you (a skid of 13 units), and on frost it slides right
  past (44), looks round for you in surprise and comes back. After dark it lies asleep close by, lifts its head and trots over. It does
  the same after a minute and after a year, and nothing ever says how long that was.
  For nine seconds after it has met you, been stroked or brought something back, no seed on the wind and no warm rock
  draws it off.
- **It keeps you company.** Stand still for 12 seconds and it comes and sits against you. After 25 it leans, and after a
  minute it sleeps, breathing once in 3.2 seconds. While it sleeps nothing of the companion's own begins. When you go it
  stretches and trots after you.
- **It gets tired.** A gallop spends its breath in 12 seconds. After about five long runs it flops where it is and only
  lifts its head for the next throw, and a little later it is up again. Walking beside you costs it nothing.
- **It minds the weather.** In plain rain it goes under a leafy crown and leaves room, all but Rillip, who stays out with
  its face up. Wet through, it shakes itself. On a sunny day it lies down by warm stone. In thunder it goes to the
  cottage door or presses against you and trembles, and never goes to a tree. A stroke halves the trembling.
  Thunder ends every game.
- **A tap is a stroke.** It leans into your hand and purrs. A second tap within three seconds opens its page. A kin that
  is ready to grow, one that wonders about something and one that has noticed something answer the first tap, as
  before, and its plate opens the page directly. Where it stands in front of a sign or a tool, the tap is for whichever it is
  nearer to.
- **It asks to play.** With a stick or a cone lying about, and nobody having played for a while, it brings that, puts it
  down before you, backs away and bows. This goes through the budget below, and happens at most once in five minutes.
  Left alone it nudges the thing along by itself and is just as happy.
- **It is proud with you.** After a good catch, or when something you told it worked, it runs one lap round you.

Throw a stick or a cone (or a pebble) and what comes of it depends on who is with you:

| Kin | What it does with a throw |
|---|---|
| Spriglet | Brings it back, unless a seed floats past its nose on the way there |
| Cindrift | Lies down on it. It gives it up for a stroke |
| Rillip | Noses it in, out of the river too |
| Zipfinch | Takes it out of the air and lets it fall in front of you |
| Shardle | Has a long think, and butts it back with its forehead |
| Horolune | Never moves. A minute later there it lies, on your other side |

It guesses where a throw comes down by gravity alone, so the wind can make a fool of it. What the river takes, all but
Rillip look after from the bank, and then at you. No kin takes a thing out of your hand, off a pile of pebbles, or from
within 70 units of the cottage door.

One body has one boss, highest first: a battle or a moment, something it has noticed, a show, a chase after seeds,
a game with what you threw, what it was told, its own day, and following you. Each hands the body on with the place and
the speed it has.

### Somebody looks back

A kin has a face, and each look on it answers something that is there (`src/play/look.ts`). The first of these that
holds is what it shows:

| Look | When |
|---|---|
| Shut | It sleeps, with its chin on the ground and its chest going up and down once in 3.2 seconds |
| Glad | 1.2 seconds after a catch, 1.6 after a stroke, 2 after a right guess or an idea that came true. And as it meets you |
| Head on one side | It wonders, or asks you something |
| Up | A seed flies within 150 units. One you sent it follows to the end, one of the wind's for a moment |
| Down | A loose thing moves within 40 units |
| Eyelids low | It has little breath left, lies in the warm, is about to sleep or stands against a gust |
| Open | Any other time. It blinks every three to six seconds, and one blink in five is a double one |

Sit still beside it for eight seconds and it gives you one slow blink, half a second long. Small animals do that with
somebody they feel safe with. It does it once each time you sit down, and nothing says so.

**Its ears are a wind vane.** They are a spring (three swings a second, soon settled) in the real air at the height of
its head, and they lean by the same rule as the flowers. They stream in a gust, hang behind a tree, flap as it lands and
go back as it gallops. On Cindrift the flame of the tail does this, on Rillip the frills, on Zipfinch the crest and on
Horolune the feelers. Shardle is a stone. With reduced motion they lean and do not swing. The picture is one of five, so
a child sees which way the wind goes and roughly how much of it there is.

The blinks have dice of their own, and what a kin looks like changes nothing that happens. At most one new picture is
painted in a frame, 96 are kept, and until the new one is there the last one shows.

**Sitting down.** Touch nothing for 20 seconds, with a friend beside you and nobody asking anything, and the explorer
sits down on the ground. Six seconds later the buttons of the page fade away over three seconds, and with them the arrow
to a place far off and the names of the things near by. There is nothing to do, in good company. Any key, tap, movement
of the mouse or focus brings them back at once, and they can be pressed and reached all the while (`src/play/rest.ts`,
`body.resting` in `src/game.css`). It never happens in a battle, with a page open, with something in the hand or before
the first friend. A note on the screen, or a friend who looks at something, stops the clock for a while.

### Touch first, lens second

A tap on a tree, a shrub, a flower patch, a rock or the water now touches it. Trees shed leaves or blossom that drift
downwind, rocks knock and may send a beetle running, water rings. A second tap on the same thing, or a tap on its name
label, opens the lens as before. Nothing in the lens has been removed.

### First times

The game notices some things the first time they happen: the first puff of seeds, the first of the child's
own seeds the kin catches, the first seed that floats away on the river, the first time keeping still brought the kin closer, the first seeds carried up
past the airship, and so on. When one happens,
a small sketch lifts off the spot and drifts into the field book. Nothing opens. The very first sketch of a game
first floats its question over the world, big and plain, for about three seconds, where the child can read it, and
then goes to the book. Later sketches fly with a small burst and the same sting.

The Sketches page shows each one as the child's own drawing, with a line saying what they saw and a question it left
open. The line states only what happened in front of them, and is worded for every way it can happen (the friendship sketch
does not say how the kin came to trust the hero). There are no empty slots and no count of how many remain. A damaged
save cannot name a first time the game does not have.

### A quiet screen

A new game shows the valley, the place name, the sky dial and the settings. The field book button arrives with the
first sketch. The goal, the level chip, the lead card, the dock and the airship arrive when the first kin joins, one
after another. Saves that already have a companion look the same as before.

A wonder (a rainbow, swallows) is rewarded by seeing it. After the first kin has joined, the sighting itself makes a
burst and a chime where it is, the companion turns to look, and a postcard of it flies into the field book like a
sketch. The card of facts is only for a child who taps the postcard chip. It is never shown at the same time as
the airship's invitation: while it is up the invitation waits behind it, and the invitation has its own big green style. Before the first kin, a sighting is still written
in the field book but nothing more is said.

A new game also wakes to a dry, breezy morning. The weather seed is chosen so that the first six hours have no rain,
fog or dew and a steady wind. After that the weather is the almanac's own.

### The airship: a kin at the bow

The same toy goes up with the ship. The lead kin rides at the bow holding a dandelion clock, drawn in its own colours.
Tap the ship or press **B** and it blows the clock. The head grows back in a few seconds. While the ship is under way a
loose seed slips off now and then, so there is nearly always one in the air to watch.

The seeds go where the air goes, by the same functions the ship flies by. In open air they stream off downwind and
fall behind the ship, faster in the high wind than in the low. Over sunny rock they do not fall: they turn and climb
up the warm column, which leans downwind. On the side of a cliff that the wind hits, they are pushed up the face.
Under Stormcrown's storm nothing rises. The kin hops when the ship is in rising air or in the geese's draft.

So the child can find lift by looking, and can test a guess by blowing. No sentence explains it. The first time
seeds are carried well above where they were let go, a sketch goes into the field book: "Up they went", with the
question "What was underneath them when they went up?" The sketch says only that they rose. It may have been sunny
rock or a cliff in the wind, and which it was is left for the child to look down and see.

Two things were taken away so the sky can be looked at:

- The pill that named the air the ship was in ("Thermal! Warm air lifts you") is gone. The seeds, the kin and the
  ship's own climb say it.
- A new thing in the air used to open a box with a paragraph. Now a small line reads "Noted in the sky log" with the
  name, and goes after two and a half seconds. The sentences are kept in the Chart, under **Sky log**, for whoever
  wants them.

## How it is put together

| File | What it holds |
|---|---|
| `src/play/wind.ts` | Gusts and the wind at a point. Pure. |
| `src/play/clocks.ts` | Where clocks grow, what a head looks like now, how a sown seed grows. Pure. |
| `src/play/seeds.ts` | A seed's flight and landing. Pure. |
| `src/play/shy.ts` | The shy kin's behaviour and trust. Pure. |
| `src/play/morning.ts` | The fine first morning. Pure. |
| `src/play/firsts.ts` | The first times and their words. |
| `src/play/calm.ts` | One thing at a time: when something may ask to be looked at, and sketches waiting to fly. Pure. |
| `src/play/kinlife.ts` | What a kin's body feels, how it stands, and what it does with its day. Pure. |
| `src/play/romp.ts` | What each of the six does with a thing the child throws. Pure. |
| `src/play/day.ts` | Runs both of those with the body of the companion. |
| `src/play/look.ts` | What the face of a kin shows, when it blinks, and where the wind has its ears. Pure. |
| `src/play/rest.ts` | When the child sits down, and when the buttons may fade. Pure. |
| `src/play/habits.ts` | What a kin was told, when it is time for it, the steps of it, where the air is still, and whether it worked. Pure. |
| `src/play/life.ts` | Runs those steps with the body of the companion. |
| `src/play/legs.ts` | How a kin trots, hops and turns, for the shows and for what it does by itself. |
| `src/play/save.ts` | The saved record (`game.play`) and its cleaning on load. |
| `src/play/view.ts` | Draws all of it in the valley and takes taps. |
| `src/play/floats.ts` | A seed floating on water. Pure. |
| `src/play/priority.ts` | What E does when several things are in reach: the nearest wins. Pure. |
| `src/play/celebrate.ts`, `celebrate.css` | Bursts, the first question floating up, the join celebration, a paper flying to the book. |
| `src/play/sketchbook.ts` | The Sketches page. |
| `src/art/play.ts` | The pictures. |
| `src/sky/tufts.ts` | Seeds let go from the airship: what the air is doing at a point, and a seed's flight in it. Pure. |

The world calls the view through one optional `play` entry, the same way it calls battles and moments. Rules have unit
tests in `tests/play.test.ts` and `tests/meadow.test.ts`. What the companion does by itself is tested in
`tests/calm.test.ts`, `tests/habits.test.ts`, `tests/life.test.ts`, `tests/kinlife.test.ts`, `tests/romp.test.ts`,
`tests/look-kin.test.ts` and `tests/day.test.ts`, and in a browser in `tests/kin.mjs`. Everything it leads a
child to read goes through `tests/warm-words.test.ts`. `tests/play.mjs` plays the opening in a browser, then a second game for
the kin that asks, hops, and fetches a clock, and for seeds that float. The airship's seeds are drawn by
`src/sky/airfx.ts` and stepped by `src/sky/flight.ts`. Their rules are tested in `tests/sky-tufts.test.ts`, and
`tests/voyage.mjs` blows a clock in a warm column and in open air.

## The alpha

The alpha joins seven pieces of work on top of the play layer. Each has its own tests.

- **The meadow asks without words.** The shy kin looks from the hero to the nearest ripe clock and back, and that
  clock glows. Faint wind ribbons near the hero move with the real wind. When the kin joins, motes burst, a chime
  rises, its name shows big and a sketch flies to the book. A child who only waits is not stuck: after a long while
  the kin brings a clock itself.
- **A calm screen.** After the join the buttons come one at a time, each when it is first needed. The kin plate shows
  a name and a mood heart, with no levels or health numbers. The skill tree, careers, contracts, Origins and the
  roadmap button are hidden behind `#full`. Touch screens show no key hints.
- **Always a next question.** One pill asks a question about the world, and an arrow at the screen edge points where to
  go: the shy kin, then where the wind seeds go, then the first valley event, then a pattern, then a kin that is
  ready to change. The first event is promised about two game hours after the join, chosen from what the real
  weather allows and will still allow for the next two hours, so a child has time to walk there. When nobody on the
  team knows a move for it, a wild kin of that place comes to help (a Rillip for a fire or a frost, a Shardle for a
  flood) and the moment says so. On a calm spell with no event, the pill moves on after a few more hours. Tapping the
  pill opens the question with one hint, and "Show me" makes the edge arrow pulse.
- **The airship waits.** The airship's call and the Skybound button come after the first pattern page is linked, and
  the call steps away after half a minute.
- **Explain it to your kin.** After a won moment the kin tilts its head and asks why it worked. The choices are built
  from what the team really did. A wrong idea is tried and shown not to fit, and the child picks again. A right one
  is written in the sketchbook.
- **Seen this before.** Reactions, first times, wonders and events are tagged with a shared mechanism. When the same
  mechanism turns up in a second field and in another place (or at least an hour later), a small note at the top
  says "Seen this before!". Tapping it opens both sketches and asks what is the same. The wrong answers are ideas a
  child might really hold, and a wrong pick points back at the pictures without giving the answer away. It waits
  until the first friend has joined, never covers the join's celebration, and tucks itself away if not tapped.
- **Evolving by understanding.** Two things explained to a kin and one pattern linked is enough to evolve it in one
  session.
- **Truth fixes.** Events start only when the weather allows them and someone can help, every line about a passing
  event matches the real weather, and the airship drifts honestly in a crosswind it cannot beat.

## What this does not do yet

This is one slice, built to prove the rules. Parts of the game still have the old shape.

- **The lens and its forms** are untouched behind the second tap. The next step is to move each investigation into
  the world the way seeds were: measure a shadow by standing in it, read the river by floating something on it.
- **Kin moments** still use a calm bar and a command strip, though the "why did that work?" step after a moment
  only asks about what the team really did.
- **The airship** has its kin and its seeds, but the flight around them is the old one: a small side-on sky with
  chevrons painted on the rising air, a bar of advice along the bottom ("Too fast! Face the wind to slow down") and a
  large banner the first time the ship nears an island, which can cover the seeds. The chevrons should go once the
  seeds have been watched by real children and found to be enough. The sky duels and trials are untouched.
- **Other kin** still emerge from instrument readings. Each needs its own toy, as the Spriglet has seeds: stones to
  stack or skim for Shardle, a stream to dam for Rillip, shadows for Horolune.
- **Wonders** still end in a card of facts for a child who taps the postcard chip, and specimen name labels still sit
  over the play. A wonder should be something the kin notices and runs toward.
- **Sound.** The play layer's own sounds are short synthesised notes. The music that now runs under them, and how
  the wind, the seeds and the shy kin are heard in it, is in [music.md](music.md).
