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
Streaks ride the very wind the seeds ride, at the height seeds fly at, so the air that is seen and the air that carries
the seeds are one: they go slowly behind a tree, quickly inside a gust that is crossing the grass, and lift a little over
sun-warmed rock. A gust front brings a handful of streaks of its own, so it is seen coming before it reaches the heads.
Another few, with a bright mote riding at the head of each, always drift near the hero, so the wind can be read where the
player stands. Shaken leaves and the lean of the plants follow the same wind. Reduced motion turns the lean and the
streaks off. The wind eases from one minute's weather to the next and never jumps.

### Dandelion clocks

Dandelion patches and the open meadow carry seed heads. They are the first toy.

- Walk through a clock and its seeds fly.
- Tap a clock, or press E beside one, to pick it. Tap again, press E, or pull from the hero to blow (see "Hands"). The
  nearest thing wins: a sign, an
  instrument, a landmark or a wondering kin that is nearer than the clock gets the key or the tap. What was tapped wins
  over what is nearest, for as long as the hero stands by it. While a clock is held E always blows it, walking or not.
  For ten seconds after a breath E means "again": another ripe clock if one is near, and never a card. The "Blow" label floats at the clock's head, and nothing else is offered for a closer look
  until it is blown (`src/play/priority.ts`).
- Tapped, a clock is picked from beside it or from in front of its patch, where nothing is drawn over the hero, and the
  hero looks at it (`src/play/stand.ts`).
- Blowing is a breath of a second and a half (`src/play/breath.ts`). The hero draws in air, leans in and blows, and turns
  downwind to do it unless the child has turned them another way. The seeds leave one after another, thick at first and
  the last few one by one, and a bare stalk is left. The breath itself only carries a step or two. Reduced motion leaves
  out the lean and the lines of breath.
- The softest pull leaves some seeds on the head, and the wind's own share is gone from a picked head as it was from the
  standing one. Blowing with nothing in the hand works too: a breath toward a standing clock empties it, and one toward
  a fallen leaf sends it scudding.
- No two seeds fly alike. Real pappus drags differ from seed to seed by about 15 percent (Cummins and others, 2018, measured
  ten of them), so each has its own fall speed. They string out over 50 to 100 units in three seconds and come down one
  by one, so the eye can follow a single seed.
- A clock in the hand stays on its stalk in the save until it is blown, so closing the page with one held loses
  nothing.
- Seeds ride the real wind. They go downwind, farther in a stronger wind, and farther from the hand than from the
  grass because they start higher.
- Over sun-warmed rock the air rises. A clock blown a few steps upwind of a rock on a sunny day sends a seed up into
  the air more often than not. Over a sunny path a seed about holds its height. The rock has to have been warmed: it
  works best with the Sun high, still a little under cloud, and never at night (`docs/physics.md`).
- In rain, fog or dew the heads are shut and nothing flies. They only drip.
- A seed that lands on grass may lie there, come up as two leaves a little later, flower the next day and carry a
  clock of its own the day after. A seed on the river does not sink. It floats on the water, carried downstream at about 13 units a second on a straight reach, slower on the inside of a bend and quicker on the
  outside, and goes after four and a half seconds (`src/play/floats.ts`). A head blown by hand grows back in six hours.
- The wind takes seeds off a standing head too, the loosest first, and the head is drawn with the gaps. What the wind
  took is not there to blow. A thinned head fills out again in six hours. A strong gust can empty one, and then it
  grows back in three: a game choice, so that a windy day does not leave the meadow with nothing to pick.
- A new game starts quiet, so that the opening gust is the first thing to move. That lasts 20 seconds at the most.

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
- It cannot resist a seed. A seed over the river, or hanging above it, it watches for two and a half seconds and then
  lets go, and it never runs after the wind's seeds for more than eight without catching one. After four of the wind's
  seeds it has had enough of the game, and rests in its tuft for half a minute. Yours always start it off again. Send seeds
  its way and it chases them, and each head of seeds it catches from you is a gift. To send seeds its way you have to
  stand upwind of it, so the player works out which way the wind blows because they want something.
- It runs on real legs. They push against the ground, so it takes a moment to get going and to stop, more on frost, and
  it leaps at where a drifting seed will be.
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
(`src/play/calm.ts`): 45 seconds of quiet after the last one (90 between two shows), 90 seconds between two loud things, two minutes between
two tender ones, five in ten minutes at the most, and ten hours of the valley between two that are new. A wonder in the
sky, a friend made and "Seen this before" count as well, and a notice of the companion's waits its turn.

### A friend who plays

The companion has a day of its own. It comes from numbers the valley holds, and from nothing else: how long the child has
kept still, how much breath the kin has, whether it rains, how warm the rock is. There is no hunger, no loneliness and
no mood to keep up. A kin that is left alone is content.

- **It comes to meet you.** When the page opens it is some way off with its nose in the grass. It looks up, calls,
  gallops over and digs its paws in. On dry grass it stops beside you (a skid of 13 units), and on frost or snow it slides
  right past (44), looks round for you in surprise and comes back. (Dug-in paws tear through the white and hold less
  than feet that walk on it: `dugIn` in `src/play/kinlife.ts`.) After dark it lies asleep close by, lifts its head and
  trots over. It does the same after a minute and after a year, and nothing ever says how long that was.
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
- **A tap is a stroke.** Tap it, or press E when nothing else is in reach: it leans into your hand, looks at you, hops,
  purrs and shows a heart. Every tap is a stroke, however fast they come, and every third in a row is a twirl. From
  farther off it comes running first. Where it rests (it sits, leans, lies by warm stone or shelters under a tree) it stays
  down for the first two and leans into the hand. It gets up for the twirl, or to come over from farther off, and settles
  down again. Asleep, or low against a gust, it only leans. No page opens. Its page is behind its name on the screen
  (`src/play/stroke.ts`). A kin that is ready to grow, one that wonders about something and one that has noticed something answer the first tap
  with that. Where it stands in front of a sign or a tool, the tap is for whichever it is nearer to. No name lies over
  its face, nor over a friend in the line behind you, so none takes a tap that was meant for a kin. Where a row of friends
  would carry a name far up from its own thing, it goes under them instead (`src/play/names.ts`).
- **A tap finds the kin where the child sees it:** on top of its rock, up in a leap, and for a third of a second where it
  has just run across the picture (`trail` in `src/play/doing.ts`), because a finger comes down where the eye was. One that
  trots along behind the hero, or stands while the hero walks past, has not run from the finger, so what is beside it is
  not taken for it. What lies behind a kin does
  not light up when the tap is for the kin.
- **Ready to grow, it waits beside you.** No warm rock and no tree draws it off, only the door in thunder. It is still
  standing where the valley showed it grow when the light has gone.
- **With less movement asked for** it goes to all the same places, without a bounce.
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

One body has one boss, highest first: a battle or a moment, a run for joy, something it has noticed, a show, a chase
after seeds, what it was told, a game with what you threw and the rest of its own day, the hops of a stroke, and
following you. Each hands the body on with the place and the speed it has. A kin that is ready to grow, or has just
asked you something out loud, starts nothing of its own.

A wild kin with nothing wrong with it looks at the hero, answers in its own voice, and walks off behind something, with
one look back. It is hidden only once it is out of sight, and nothing is said about it (`src/play/leave.ts`).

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
of the mouse or focus brings them back at once (`src/play/rest.ts`, `body.resting` in `src/game.css`). A child never
presses what they cannot see: a finger on a button, or on the name of a thing, that is more than half gone only brings
it back, and the next one presses it. The keys and the mouse work as ever, for the mouse has moved before it presses. It
never happens in a battle, with a page open, with something in the hand or before the first friend. A note on the
screen, or a friend who looks at something, stops the clock for a while.

### Touch first, lens second

A tap on a tree, a shrub, a flower patch, a rock or the water now touches it. Trees shed leaves or blossom that drift
downwind, water rings. What everything answers is in `src/play/answers.ts`:

- A rock is knocked on. Hard rock whose grains are grown together (granite, basalt, slate) rings and sheds a bright grain or
  two. Sandstone and limestone, grains stuck together, give a dull thud and a puff of dust in their own colour. A beetle
  may run out where it can be seen. When the child has heard both, it is a first time.
- A mushroom or bracket is blown on, never touched: spores drift off on the wind.
- A dead log is rolled a little, and somebody runs out from under it.
- Fences and bridges knock like wood, a standing stone and the millstone like the rock they are.
- Doors and signs have their own jobs and are left alone.

A second tap on the same thing, or a tap on its name
label, opens the lens as before. Nothing in the lens has been removed.

A tap on open water throws a pebble there, picked up from between the hero's feet, also with a seed head in the hand,
which stays in it. If the water is too far to reach, the hero walks to the bank first. The
splash and the flight are the physics core's own, and the rings are part of the water's surface: on the river they
slide downstream at the pace a floating seed does, and on the pond they stay where they are. A seed boat close to the
splash is pushed off by it. Nobody says any of this. A tap on the planks of a bridge crosses it.

The airship asleep is a sleeper, not a locked door. Pushed, it rocks and creaks, one lamp blinks, and it dreams on. Only
a second push gets words, and they are a question.

### Hands

The child has hands, and one rule for them: *tap to go and to touch, pull from yourself to use what is in your hand, pull a
thing to carry it, and pull anywhere else and I follow your finger.*

| The child does | What happens | Keys |
| --- | --- | --- |
| Taps a pebble, a fir cone, a stick or a leaf | The hero goes to it and picks it up, one at a time | E beside it |
| Pulls from the hero with empty hands or a clock | A breath, that way, as strong as the pull and as long as the lungs last | Hold E |
| Pulls from the hero with a thing in the hand | The arm goes back. Letting go throws it. Letting the arm back in keeps it | Hold E and let go: longer throws farther |
| Taps a spot with a thing in the hand | A lob that comes down there | |
| Pulls a loose thing near the hero | It follows the hand on a spring. Let go slowly it falls, quickly it flies, on the hero it stays in the hand | |
| Taps the hero with a thing in the hand | It drops at the hero's feet | Shift and E |
| Holds a finger on the companion for half a second | For four seconds the wind and the water the kin feels are drawn as arrows | V |

- A flat pebble flicked hard at the water skips, and each skip is a note higher. A gentle throw or a stick does not. How
  things fly, bounce, roll, skip, sink and float is the physics core's ([physics.md](physics.md)).
- A tap on the picture of a plant, a flag or a sign means that. A plant, a rock or bare ground is a spot to throw at with a
  thing in the hand. A sign, a tool, a landmark, a flag or a kin is not: the hero goes to it, or strokes the kin, and keeps
  what is in the hand. A tap right on the thing in the hand is for the hand, whatever it is drawn in front of.
- For a second and a half after a breath E is not yet the answer to the kin's question: a child who blows presses again.
- A tap close to the hero is on the companion, and not on the hand, when it is on the companion's body and nearer to that
  than to the hero.
- A small thing in front of a picture is meant only when the tap is right on it, and nothing is
  strewn at the foot of a flag, a sign or an instrument.
- What comes down on a bridge lies on the planks. What floats goes through under them, out of sight and out of reach.
- While something is in the hand, E, the big button and the light are about that and nothing else: "Blow", or
  "Throw · Pebble".
- In a kin moment a pull always leads the hero, since a moment has its own work for the hands. A card, a moment or a lost
  window stops the hands with nothing blown and nothing thrown.
- Where loose things lie comes from the world's seed. What the child has moved stays moved until the game is closed, and
  is not saved.

### The kin tries things out

The companion is curious too. Now and then, once the child's own play has met the thing (two landed seeds, a seed that
rose, something afloat, a seed let go behind a tree), it goes up to a clock, a tree, a warm rock or a bend in the river and
thinks a picture over its head. Nothing is said. A tap on it or on the picture, E ("Ask Spriglet"), or standing beside it for
six seconds starts it off. Nobody who walks on is called back.

There are four of these shows (`src/physics/shows.ts`):

| Show | What the kin does with its own body |
| --- | --- |
| Where the seeds come down | Shakes a clock, runs to where the seeds land and paces out how far that is |
| Behind the tree | Lets one seed go in the open and one behind a tree |
| Up over the rock | Lets one seed go over sunny rock and one over the grass beside it |
| The leaf race | Races two leaves round a bend of the river, one on each side |

- The seeds and leaves are real ones in the real air and water. The kin thinks the try through first in the wind that is
  coming, and does not begin one that would show nothing.
- It says one sentence made only from what was measured ("Out there my seed flew 9 steps. Back here it flew 3."). When
  the try did not show it, it says what did happen and asks nothing.
- Before the clock and the leaves it says "Where will the next ones land? Stand there." or "Which leaf will win? Stand by
  it.", and does it once more. The child guesses with their feet, or just waits.
- Then it asks why. The three answers are buttons beside the canvas (keys 1 to 3), and the valley goes on behind them. A
  wrong idea a body can test is tried out in front of the child, then the other two answers stay. The right one is
  said back, saved in the sketchbook ("I worked it out"), and linked to its pattern's page.
- One question at a time: while the kin's other question is up over its head (`src/play/askaloud.ts`) no show begins, and one
  that is only a thought is let go.
- The question never holds the child. It goes away at once when the child picks, blows, throws or shakes something, or
  walks off. For a child who stays near (`ASK_NEAR`) it waits for as long as they like to think. Once they have gone a
  little farther it closes after 40 seconds. Nothing is written down, and the kin may wonder about it another time.
- A child who has set off to show where they think a thing will happen is not called back by the next question.
- **"Later" puts the question away** (or Escape), as it does in the kin's bubble. On a phone the question has the foot of
  the screen, and this gives it back.
- **A tap on the kin says it again.** What the kin said in the last 45 seconds comes back, with its name before it. While
  its question is open, the kin gives back what it measured. A line of the page that is still up stays for its whole time
  once more. One that has gone does not come back: it answered something else, or told a time that has passed. It is a
  stroke as well, as every tap on a kin is.
- One voice at a time: the page's own chips wait while the kin thinks or talks. Its line still answers what the child
  touches while the kin only thinks. While the kin says a sentence, the line and new sketches wait, and have their whole
  time afterwards (`src/says.ts`). While its question is open the line still answers the child, above the three answers.
  News waits until the question is gone, and the big chip of a kin that is ready to grow stays away. A card the child
  opens comes before the kin's question. It is the same while the other question is up in its bubble: only answers come
  up in the line, and a first time or a sketch waits with its words until the bubble is gone.
- A kin that is ready to grow begins no show, and a tap on it starts its moment even in the middle of one.
- At most one show in a minute and a half, none in the first minute after a kin joins, and none while the child's hands
  are at something.

### The hand is trusted

What the child taps is what the game lights, names, walks to and acts on, all the way through.

- **One answer.** `decide()` in the world works out what E would do now. The big button's words, the name over the
  thing, its lit outline and the key itself all come from that one answer, so they cannot disagree. The button names
  the act and the thing: "Shake · Silver birch", "Dip a hand in · River", "Examine · Rock", "Blow". While the hero is on
  the way it already says what will happen there. When the companion is wondering about something it says "Ask" and the
  kin's name. While its question is up over its head, E and the button are for that question ("Let's look"), until the
  child takes a step, taps something else or has a thing in the hand.
- **One light.** The thing the hand means has a steady gold outline (a sign or a tool stands in a pool of light), and the
  glints that say "look here" elsewhere are quiet meanwhile. There is one name on the valley at a time, and a name that
  had to move aside keeps hold of its owner by a thread.
- **What was tapped is what was meant.** After a tap on a tree the hero acts on that tree, even when a rock stands
  nearer, until they move on.
- **A name never lies over what a hand comes for.** The chip with the name of the nearest thing moves up when it would
  lie over the hero, the companion, the shy kin or a ripe seed head.
- **A finger is blunt.** A tap that misses a flower, a seed head or a chip by less than a fingertip is a hit. A mouse is
  taken exactly.
- **Holding leads.** Hold the ground for a fifth of a second, or slide along it, and the hero follows the finger until it
  lifts. A slide that begins on the hero or on a loose thing is for the hands instead. A quick tap that slips by less than
  24 pixels, and a slow one, are still taps. (`src/play/finger.ts` for the holds, `src/physics/hands.ts` for the pulls)
- **Straight ways.** The way to a tap is as straight as the land allows and ends on the tap itself. Walking straight at a
  trunk or a rock with the keys slips round the nearer side of it. There is no slip where water is ahead.
- **A key never eats a walk.** E in mid step does what it says and the walk goes on. A movement key takes over from a
  walk to a tap.
- **E always answers.** With nothing in reach the companion hops and the nearest thing worth a visit lights up for a
  moment. The hero also breathes out for as long as E is held, so there is always a puff to see.

### First times

There are seventeen things the game notices the first time they happen: the first puff of seeds, the first of the child's
own seeds the kin catches, the first seed that floats away on the river, the first time keeping still brought the kin closer, the first seeds carried up
past the airship, the first two rocks that sound different, the first spores, the first log rolled, and so on. When one happens,
a small sketch lifts off the spot and drifts into the field book. Nothing opens. The very first sketch of a game
first floats its question over the world, big and plain, for about three seconds, where the child can read it, and
then goes to the book. For the first puff all this waits two seconds, so that the seeds are seen before anything is said
about them, and whatever happens meanwhile waits behind it. Later sketches fly with a small burst and the same sting.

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
sketch. In the book the postcard asks a question on its front, and turns over to show why it happened and how to see it
again. The card of facts is only for a child who taps the postcard chip. It is never shown at the same time as
the airship's invitation: while it is up the invitation waits behind it, and the invitation has its own big green style. Before the first kin, a sighting is still written
in the field book but nothing more is said. It is not used up: once a friend is there to share it, whatever is in
sight counts as new.

A tool picked up before the first friend goes along at once, with one line and no card. Its question comes the first
time the child goes to use it with a kin beside them (`src/main-found.ts`), and then the measuring goes on. Closed, it
is not asked again that visit, and the tool works all the same.

Everything said over the valley has one place, low in the middle, above the buttons (`#says`): one line, with any chip
to tap stacked on top of it, so none can cover another. One line shows at a time (`src/says.ts`):

- A line stays at least as long as it takes a child to read it: 1.4 seconds and a third of a second for each word, up
  to nine.
- What the child asked for (a sign read, a thing touched) shows at once. News that comes by itself waits its turn, and
  no more than two lines wait. News that an answer cuts off before it could be read comes back after it. The name of a place just walked into is never worth interrupting for, so it is dropped if
  something is being read. On a phone it is not said at all: the pin at the top opens with it.
- One chip asks to be tapped at a time. On a short screen a chip and the arrow wait until the line has been read.
- While the first question floats over the meadow nothing else on the screen has words, and for four seconds after a
  breath the plant does not say its name: the seeds are what there is to look at.

Panels belong to the same calm. A panel closes in 140 ms, and the game is free from the first of them. A switch in
Settings and a berry in the Bag change only themselves: the panel does not blink, scroll or lose the keyboard's place.
A berry flies to the kin, which takes two bites, and its hearts fill one by one. How it feels is never a number.

A new game also wakes to a dry, breezy morning. The weather seed is chosen so that the first six hours have no rain,
fog or dew and a steady wind. After that the weather is the almanac's own.

### The way in

The first page has one toy: a dandelion clock by the Roadmap link. A tap lets its seeds go, up past the title and away
on a breeze, and one or two come to rest on top of the Play card. The creator shows hair, outfits and hats as
pictures, every choice makes the explorer hop, and now and then two leaf ears look up out of the grass beside them.
None of this is explained. The ears are the first kin's, and the child will meet them in the meadow.

### A game is never lost

A save with a bad value in it is put right when it is loaded (`src/rescue.ts`): only the part that is wrong is mended or
left out, and a save cut short keeps everything before the cut. What came after the cut, or a field book, sketches or
wonders that make no sense, are taken from the copy of the visit before, when there is one. Whatever could not be read is kept beside the save, in
`edumon.save.v1.rescue`, and one plain line tells the child so. Every visit also starts by keeping a copy of the last
good save (`edumon.save.v1.last`), which is opened if the save itself cannot be.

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

The first second of flight says one thing: "Drag to fly, or tap an island". The goal, the dials and the buttons unfold
once the child has steered for a moment. Nothing on the screen gives advice about flying. The docking ring does it: it
warms as the ship comes in too fast, the rope hand waves the ship off, and a bump rocks the ship and blows the clock.
A guardian leans out of its island as the ship comes near, and shows what it wants in a bubble.

An island that is put right comes to life before anything else happens. The pumped water runs down to the orchard and
the trees fill, the three bells ring as one and the swallows come home, and the signal crosses to the night ferry, which
answers. Only then is there a button to meet the guardian. Three guardians send three threads of light that part the
storm. The lighthouse stays dark until the child lights it.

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
| `src/play/breath.ts` | A breath: when each seed lets go, the air it moves, how the hero leans. Pure. |
| `src/play/stand.ts` | Where to stand to pick a clock and be seen. Pure. |
| `src/play/stroke.ts` | The player's own kin being glad of a stroke. Pure. |
| `src/play/answers.ts` | What each thing answers to a hand, and the word for it. Pure. |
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
| `src/play/priority.ts` | What E does when several things are in reach: what was tapped, or else the nearest. Pure. |
| `src/play/finger.ts` | What a still press means (tap, hold), how blunt a finger is, the way round a trunk. Pure. |
| `src/physics/hands.ts` | What a pull means (breath, throw, carry, lead), the lungs, and how a throw leaves the hand. Pure. |
| `src/play/doing.ts` | What the hand would do now, the words for it, and whom a tap on a kin is for. Pure. |
| `src/play/names.ts` | Where a name on the ground may stand: never over a face, the shy kin or a ripe seed head. Pure. |
| `src/play/loose.ts` | Pebbles, cones, sticks and leaves: picked up, carried, thrown, skipped, lobbed, afloat. Pure. |
| `src/play/rings.ts` | The rings on water, that ride it. |
| `src/play/show.ts` | The companion trying something out: wondering, going through the steps, saying, asking. |
| `src/play/telling.ts` | What the kin says for a screen reader, and the row of answers to its question. |
| `src/physics/shows.ts`, `say.ts` | Which show is due and its steps, and every word of it, made from what was measured. Pure. |
| `src/art/loose.ts`, `src/art/shows.ts` | The pictures for both. |
| `src/art/sleeper.ts` | The airship stirring in its sleep. |
| `src/play/celebrate.ts`, `celebrate.css` | Bursts, the first question floating up, the join celebration, a paper flying to the book. |
| `src/play/cheer.ts`, `src/play/tail.ts` | How the lead kin runs about when it is glad, and the line of friends behind it. |
| `src/play/leave.ts` | A wild kin that is met: it looks, goes its own way, looks back once, and comes back later. Pure. |
| `src/play/grown.ts` | Which plant grew in the night, and when a child has been away long enough to wake to a new morning. |
| `src/play/sketchbook.ts` | The Sketches page: what the kin wondered, then sketches and postcards, the newest first. |
| `src/play/askaloud.ts`, `askaloud.css` | A kin's question, over its head in the valley. |
| `src/says.ts` | The one line the game may say at a time, and how long it stays. The rules are pure. |
| `src/closing.ts`, `src/morph.ts` | A panel going away, and a redraw that changes only what differs. |
| `src/rescue.ts` | Mends a damaged save. Pure. |
| `src/landing/breeze.ts`, `clock.ts` | The first page's dandelion: how its seeds fly (pure), and its pictures. |
| `src/art/play.ts` | The pictures. |
| `src/sky/tufts.ts` | Seeds let go from the airship: what the air is doing at a point, and a seed's flight in it. Pure. |
| `src/sky/cine.ts` | When each thing happens in the airship's scenes. Pure. |
| `src/sky/bloom.ts` | Draws a repaired sky island coming to life. |
| `src/sky/greet.ts` | Draws a guardian looking out for the ship, and what it wants. |

The world calls the view through one optional `play` entry, the same way it calls battles and moments. Rules have unit
tests in `tests/play.test.ts`, `tests/meadow.test.ts`, `tests/toy.test.ts`, `tests/hand.test.ts` and
`tests/show-runner.test.ts` (and `tests/show-valley.test.ts` on the real map). What the companion does by itself is
tested in `tests/calm.test.ts`, `tests/habits.test.ts`, `tests/life.test.ts`, `tests/kinlife.test.ts`,
`tests/romp.test.ts`, `tests/look-kin.test.ts` and `tests/day.test.ts`, how all of this goes together in
`tests/together.test.ts`, and in a browser in `tests/kin.mjs`. Everything it leads a child to read goes through
`tests/warm-words.test.ts`. `tests/hand.mjs` checks taps, holds, the button and the keys in a browser, with a mouse and
(MOBILE=1) with a finger. `tests/hands.mjs` blows, picks up, throws, skips and carries, and `tests/shows.mjs` plays one
show from the wondering to the sketchbook. `tests/frame.mjs` checks the lines, chips, buttons and panels.
`tests/play.mjs` plays the opening in a browser, then a second game for the kin that asks, hops, and fetches a clock,
and for seeds that float. The airship's seeds are drawn by `src/sky/airfx.ts` and stepped by `src/sky/flight.ts`. Their
rules are tested in `tests/sky-tufts.test.ts`, and `tests/voyage.mjs` blows a clock in a warm column and in open air.

## The alpha

The alpha joins several pieces of work on top of the play layer. Each has its own tests.

- **The meadow asks without words.** The shy kin looks from the hero to the nearest ripe clock and back, and that
  clock glows. Faint wind ribbons near the hero move with the real wind. When the kin joins, motes burst, a chime
  rises, its name shows big and a sketch flies to the book. A child who only waits is not stuck: after a long while
  the kin brings a clock itself.
- **Friends stay.** Every kin on the team travels with the child, in a line behind the lead, and a new one is welcomed
  where it came out with no card. The next question always leads to someone still hiding ([trail.md](trail.md)).
- **A calm screen.** After the join the buttons come one at a time, each when it is first needed. The kin plate shows
  a name and a mood heart, with no levels or health numbers. The skill tree, careers, contracts, Origins and the
  roadmap button are hidden behind `#full`. Touch screens show no key hints. A key opens a page only when its button is
  on the screen, and Settings lists just those keys.
- **One page about friends.** The Kin page (key T) took the place of Team and the Journal. It comes with a second kin,
  or with the first thing explained to one. Each friend has a line about what it loves and the last thing the child
  told it. Below them is a shadow with no name: where the next kin hides, a question to take there, and "Go and see",
  which walks the hero over. There are no counts, bars or locked rows. A kin's own page says what the child told it and
  what helps it grow, read from the growing rule itself. The words are made in `src/curiosity/kinpage.ts`.
- **A map that asks.** The map starts close in and grows as the child walks. Past the walked ground is torn paper, with
  up to three pencil marks where something real stands: a kin in hiding, water, or high ground. Tapping one asks a
  question, and "Go and see" walks to the edge of what is known. The rest is the child's to find. The rules are in
  `src/curiosity/mapsigns.ts`.
- **A sky to play with.** The sky view starts with three plain sentences. The Sun in the picture can be pulled along
  today's path (or moved with the arrow keys), and the stick's shadow answers. Let go and it goes home. It is only a
  look: the clock never moves. The exact numbers are folded away below.
- **A wrong idea gets its own question.** At the lens, each wrong choice for a rock, a leaf or a flower points back at
  the picture or at the child's own note, and asks something. The choice stays, marked as tried. The hints are in
  `src/living/hints.ts`.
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
  from what the team really did. For a wrong idea the kin runs to where it happened,
  looks, and shakes its head, and the child picks again. A right one
  is written in the sketchbook.
- **Seen this before.** Reactions, first times, wonders and events are tagged with a shared mechanism. When the same
  mechanism turns up in a second field and in another place (or at least an hour later), a small note at the top
  says "Seen this before!". Tapping it opens both sketches and asks what is the same. The wrong answers are ideas a
  child might really hold, and a wrong pick points back at the pictures without giving the answer away. It waits
  until the first friend has joined, never covers the join's celebration, and tucks itself away if not tapped.
- **Evolving by understanding.** Two things explained to a kin and one pattern linked is enough to evolve it in one
  session. The card at the end says back the two things the child told it, in the child's own words, and how the kin is
  different now. It speaks of a pattern only when that pattern is in the field book.
- **Truth fixes.** Events start only when the weather allows them and someone can help, every line about a passing
  event matches the real weather, and the airship drifts honestly in a crosswind it cannot beat.

## What this does not do yet

This is one slice, built to prove the rules. Parts of the game still have the old shape.

- **The lens and its forms** are untouched behind the second tap. The next step is to move each investigation into
  the world the way seeds were: measure a shadow by standing in it, read the river by floating something on it.
- **Kin moments** still use a calm bar and a command strip, though the "why did that work?" step after a moment
  only asks about what the team really did.
- **The airship** still flies a small side-on sky with chevrons painted on the rising air. The chevrons should go once
  the seeds have been watched by real children and found to be enough. The three island puzzles are still panels over
  the sky, though what they change happens out on the island. The sky duels are untouched.
- **Other kin** still emerge from instrument readings. Each needs its own toy, as the Spriglet has seeds: stones to
  stack or skim for Shardle, a stream to dam for Rillip, shadows for Horolune.
- **Wonders** still end in a card of facts for a child who taps the postcard chip, and specimen name labels still sit
  over the play. A wonder should be something the kin notices and runs toward.
- **Sound.** The play layer's own sounds are short synthesised notes. The music that now runs under them, and how
  the wind, the seeds and the shy kin are heard in it, is in [music.md](music.md).
