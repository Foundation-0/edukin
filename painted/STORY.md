# How a story comes into this page

The game is `feel.html` + `src/feel.ts` (`node make.mjs` puts `index.html` together). After Play the meadow is under the finger. Professor A stands there with his back turned. The story is in it from 0:00 to 11:00, the whole first day: until the oak is planted and Fernip is a friend, after the hat until the child stands on the dry ledge, behind the water, under it, and home in the evening. After that the day is over and all of it is free.

One rule for all of it: **what happens is decided in `src/sim`, inside the fixed step of 1/60 s; `feel.ts` only shows it.** So every story can be played without a picture, a hundred times, in the time that one takes to watch. No Math.random, Date.now or performance.now in `src/sim`: chance comes from `die(w)`, time from `w.t`.

## The keeper of the wish: `src/sim/wish.ts`

It is a `Part` of the world, like the things and Professor A, and it is asked last:

    const eye = makeEye(), story = addWish(w, play, prof, eye)     // in feel.ts, after addThings and addMan; t-play.ts makes the same calls without a page

- It holds ONE open wish, `story.row`: `free` (he stands there with his hat on), `hat`, `bring`, `acorn`, `away` (Fernip has the acorn and has got away once), and from there on, in `friend.ts`: `earth`, `find`, `leaves`, `tree`, `friend`. Two of the rows have a deed inside them: `acorn` goes `pass` (the hat from hand to hand), `don`, `come`, `look`, `mine`, `sit`, and Fernip runs only when the child does something; `find` begins with `dare`. `story.at` is where in the row it is, `story.wanted()` what is wanted now, `story.calls` how often it has called.
- A turn is only ever started by a deed or by the end of the one before. `w.t` may only bring back a wish that is open already: first a glance of the eye (`src/sim/glance.ts`), then a call with somebody's body, three of each (`TALE.calls`: 13, 34 and 76 s of waiting, in the cave `TALE.deep`: 20, 41 and 82), and then silence.
- Nobody else says anything: every bubble of the story goes through `speak()` in there. Never two within 10 s (4 s if one of them has fewer than three words: `rest(a, b)`); so the acorn waits in the band until he has said his name.
- **Tries count, seconds do not** (`UNDER`): each touch on the hat with feet trips it, the third or fourth always catches. A finger that has not been lifted counts once.
- **He dares** (`MEET.far`): with the acorn he sits down so near that a child could have him, never farther than 108 px of the ground. If the child has moved on meanwhile, he comes after it, twice at most (`MEET.after`).
- **He comes to the acorn and has it** (`MEET.paw`): as soon as he is near, it lies still. He never pushes it before him out of the picture.
- **A hand on him gives.** While the child has his acorn (rows `acorn` and `away`, `play`) a touch on Fernip gives it to him, also when he scolds or runs free (`p.begs`): he never only scolds.
- **Where shall it live?** A touch on the hole or on open ground is `want` in `friend.ts`: they go there and plant. Letting go plants too.
- **Under the lifted hat** Fernip sits for three seconds (`UNDER.seen`, `perches()`), and also until then if the child has run on (`UNDER.after`), as long as he is on the wide glass: beside the child, his face to us, where neither the child, the hat in its hand, Professor A nor a tree hides him. Only then he bolts. The hat can be given back half a second before that if the child stands still, else when he is gone.
- **The seed of the title** has been caught (`story.catches()`): `TALE.turns` s later Professor A turns round and waves, without a word, and goes on looking at the child until that goes somewhere (`TALE.stays`): as long as he shows his back one does not know whom to ask.
- **The hat on feet** comes along by itself, but not over water: if it stands beyond the edge for `UNDER.lost` s while the child stands, a gust brings it back.
- **Who speaks can be seen**: `faces()` and `beside()` bring him beside or before the child, never behind it, a trunk or Professor A.
- What is wanted is on the glass within 2 s of the child standing still. The eye (`src/sim/glass.ts`) is part of the world for that. He walks to where he is seen (`near`), the hat and the acorn are brought by a gust (`blown`), Fernip runs there himself. `fair()` in `hat.ts` finds the place: open, dry, not behind a crown, a bush or him.
- **Opened again** the child stands where it stood, 40 px off at the most (`ashore`): only a place in the water, in a wall or behind a tree is changed for the nearest good one, and a broken memory puts it on the meadow. What is wanted always lies in the open.
- What was reached is kept by feel.ts under `tale` in `memory.ts` (`story.save()`), at every row, every bubble and when the page is left. `story.reset(saved)` puts everybody where the row wants them, round a child that stands on dry ground. Nobody speaks before it has moved.
- `?free` is the meadow without the story, with Fernip and his acorn on the lawn: for the checks of hands and feet.

## Fernip's part: `src/sim/friend.ts` (1:15 to 4:05)

The keeper asks it in every step from `away` on; it has no keeper of its own. What the picture needs stands in `story.friend`: `plot` and `hole` (earth, spoon, cork), `curls` and `own` (seven, and which one is his), `leaf`, `tree` (`by`: `fernip`, `both`, `root` or nobody), `bag`, `cheek`, `stamp`, `play` (what he does as a friend).

- **What can be taken** that is no thing is in `play.extra`: `earth`, `hole`, `curl0` to `curl6`, `leaves`, `tree`, each with its place and how much farther than usual a finger may be off. `GRASP(id)` says how high it is. A finger, the space key and the t-play children all go through the same `ask(id)`.
- **What he does with his body** is `F.show` (`act`, `mood`, `gaze`, `lean`, `bury`, `tree`): the page paints it and knows no more. While he hides, `F.here` is false.
- **The child on one side, the two leaves in the middle, he on the other** (`flankOf`, `p.side`), always: he goes round behind them to his side, never before them, and they come up where both have room (`sided`).
- **What a pull has won is kept** (`HOME.each`, `HOME.quick`): nothing sinks back. The third calm touch has them out; each quick touch adds a heave, also those that come while the child is still on its way. He heaves in one beat (`HOME.beat`), so one sees how it goes. Three calm pulls that all look alike would be a place to give up.
- **What is over is not said any more**: once a hand is on the leaves he does not tell of his tail. And he dives only when 'Find me!' has been read (`HOME.reads`), so that the words do not hang over his fern.
- **He asks only while one sees him whole** (`HOME.whole`, `whole()` in wish.ts): never with half of him over the rim of the near glass.
- **He asks soon where it shall live** (`HOME.marvels`): one who only looks on hears it less than 10 s after the oak has come up, and then the picture shows more of the meadow, or the open hole that is there already.
- **A place in the water is an answer too** (`HOME.banks`): then the oak lives on the bank, just there. And whoever only wades in with it sees Fernip lift his feet and look to the grass.
- **Nobody hides behind the child's head** (`HOME.peeks`): no fern grows there, and he takes another one if the child has gone on.
- **No reeds before the oak** (`reedy`, `clear1`): whoever points at the bank gets it beside them, with room on both sides.
- **The lengths** are in `HOME` at the top. Nothing in there starts a row: the hand works at any moment, also while he still pats, and a deed cuts short what he is about to show. `f.busy` is true while no hand would change anything; `test-wish.mjs` measures it (never over 5 s).
- **One sees what one gets.** The acorn that has been dug up is held over the head for more than a second (`HOME.shows`) before he boasts and hides. The two leaves come up beside him while he looks at them (`HOME.grows`), and he holds them from before and from the side (`HOME.holds`, `HOME.before`): nothing green is drawn over his face.
- **One curl has thorns**, and that is always his. It trembles when steps come near it, when a hand has been at the wrong one, and when somebody calls; never by a clock. The split acorn comes up on open ground (`sprout`), and nobody stands before it. Of the hat for the second acorn: Fernip is off the brim first (`brim`), the acorn goes in, then the wind has the hat.
- **The long shadow** needs `story.sun`: feel.ts gives it in every picture, so it is the same shadow that one sees.
- **As a friend** he asks his own mood (`feels`): runs ahead and looks back, runs along, hides and jumps out, runs round, sits, sniffs, takes the acorn out of his cheek and lays it down, and goes after whatever is thrown. He wants nothing any more. For the first 10 s (`HATS.plays`) `story.wanted()` is null; after that it is the hat of Professor A (`pool.ts`), and only a deed of the child begins that. As soon as the hat lies there with the stone on it he sits down on its far side, bends down to it and looks up at the child (`sniffs()`, `HOME.leans`): so one looks where he looks. In the rows of `pool.ts` he stays with his tree (`guards()`).
- **Somebody comes back** in any row: `reset()` puts him, the curls, the leaves or the tree where they can be seen at once. The oak stands where it was planted, one visit older (`tale.tree` in `memory.ts`).
- **The pictures** are in `src/friendpaint.ts`: `items()` for the list from back to front, `paws()` for what he holds, `over()` for what flies. The sounds are in `deed()` in feel.ts. The acorn's cap that peeps out of the bag is `pose.nut` in `child.ts`, the full cheek `full` in the squirrel's plan.

## The hat again: `src/sim/pool.ts` (4:25 to 5:30)

The keeper asks it in the row `friend` and in the rows `LAST`: `stone`, `after`, `pool`, `won`, `dry`, `behind`. What the picture needs stands in `story.pool`.

- **The bridge.** After `HATS.plays` seconds of play Professor A is wanted: he sits bareheaded, the hat on the grass under the round stone (`camp`). Whoever comes near, looks or touches begins the row `stone`; whoever has run so far that nothing of it is on the glass, and stands there, has Professor A come and go ahead at once (`guides`, `HATS.fetches`); whoever stays near and does nothing sees Fernip look and point there, and then he comes too. At the mouth of the cave the child is there also with wet ankles (`HATS.ankles`).
- **Once the hat is loose he leads nobody** (`frees`): from then on the hat is wanted, also if he was just going ahead.
- **He comes when the oak has been told.** Fernip's last word about the oak has been read (`told` in `camp()`): then Professor A walks past with his hat and lays it down, whole on the glass, whether the child moves or not.
- **He takes his hat off where one sees it** (`HATS.seen`): if the child has run on meanwhile he waits with the hat on his head until it stands. Whoever comes to him or touches him then hears what the stone is for: "Now it stays."
- **One long run, not many short ones** (`HATS.often`, `long`, `sweep`): from the ring to the water the hat sails on before the child and Wheelie, and comes down once. The wind takes it about six times in all: with more it looks as if the story had begun anew.
- **Where it comes down it is seen**: `HATS.rim` px from the rim of the glass, where the grass is low (`shows1`); the high grass before it lies down (`lain` in feel.ts) and it lies still. It lifts its brim when steps come near (`peeks()` in feel.ts).
- **Giving him the hat is one touch, or only standing there** (`MEET.gives`): he takes it wherever the child has come to stand beside him, and nobody ends up behind his back.
- **A hand on him in the row `stone` shows what it is about** (`HATS.tugs`): he looks down and pulls at his hat, the brim comes up, the stone rocks on it, and the hat does not come. Then the eye goes there once more, a little nearer (`glance.again()`), at most every 3.5 s. The stone stays: only a hand, a foot or a stone of the child takes it off.
- **The little oak never stands before that hat** (`HATS.open`, `before()` in `seat()`).
- **Whoever has run off from the hat under the stone** is led back, and a hand on him while he leads goes along with him, as far as the hat (`HATS.along`). Whoever stays away for all that has him come (`HATS.fetched` s of leading): out of sight he puts the hat on, takes the stone, walks up and lays both down where the child is (`brings1()`). It is the same wish, only nearer; nothing is given away by it.
- **His seat may be pushed into the brook**, but he never sits down in the water: he finds a dry place round the hat (`HATS.behind`).
- **Wheelie is large, and never stops before somebody who matters** (`HATS.clear`, `shows` and `stands` in wheelie.ts): on its way it passes, but where it stays one sees Professor A, and the hat that lies there. When the child stands still before the first run it looks at the hat and points there.
- **On the water the hat is as blue as on his head** (`soft` in hatpaint.ts), or it would be one more stone there.
- **Grey on grey nobody finds it**: the wind does not lay the hat down beside a grey stone (`HATS.green`), and while it hangs on the branch nobody stands behind it with a bright light (`HATS.alone`). Behind the branch the rock has a small dark hollow (`NOOK` in poolpaint.ts), there from the first minute on, and the sun falls on the hat before it: it is more than four times as light as what is around it; it was 1.3 times.
- **The wet hat on the branch asks**: he shows it, and it drips as long as it is wet (`HATS.asks`), for less than half a minute, and Wheelie leaves the branch alone. A touch on the mouth of the cave lets the wind take the hat first, and the child goes in after it. Cause and not clock: it hangs there as long as nobody does anything.
- **Behind the water** it shines well inside the picture (`VEIL` in wish.ts).
- **Whoever comes past him with the hat** on the way to something else keeps it (`HATS.past`).
- **Each flight is a little less far** (`HATS.closer`), and the last but one time the hat is in the hand for a second: one feels that one gets nearer. `HATS.over` is the last flight, onto the water.
- **On the water a hand paddles**: each touch on the hat lets the child paddle for it for `HATS.pads` s, and the water brings it nearer (`HATS.scoops`, `HATS.scoop`). Tries help: with every touch after the sixth the water answers from farther away and runs faster (`HATS.nearer`, `HATS.stronger`, up to `HATS.widest`), so that nobody runs round after a hat that goes round. Whoever touches it again and again has it; whoever leaves it alone loses it to the fall. The child goes in from the near shore (`AT.shore`) and never round by the ledge. Whoever brings the wet hat hears "Wet!". The hand that has just got hold of the hat stays shut for a second (`SHUT` in `things.ts`): the next touch of the same row of touches does not throw it back.
- **The hat lies still until Wheelie is named**, and then the two run side by side in the open for a while. After that Wheelie may roll ahead and hold the hat with its rim.
- **Two ways.** `stone`, `after` (the wind has it), `pool` (it swims). A quick hand has it: `won`, he empties it over his boots and hangs it on the branch, `dry`, and the wind of the child takes it behind the water. Or it drifts to the fall by itself. Both end in `behind`; `pool.ended` is true when the child stands DRY at `AT.mouth`. The places are in `AT` (picture coordinates through `G()`), the numbers in `HATS`.
- **No hand holds it for good.** `play.blown` is the hour until which the wind has the hat: whoever taps again and again gets on all the same.
- **The water**: how deep one may wade, how it pushes back, and how rings and waves rock the hat are in here too. `shore()` says how far from the bank something swims.
- **Wheelie** is a body of its own, `src/sim/wheelie.ts`: `along()` (beside the child), `goes(x, y)` (waits at a place), `stays()`. In the wheel it is balanced by `src/wheelie/wheelie.ts`: too slow it wobbles and puts its feet down. A finger touches it along its whole height (`tallOf`), also when it sits; and the child stands beside it then, never behind it. It never stands before whom one wants to see: `covers()` measures it, `shows()` says who that is besides the child, `round()` whom it drives round. On the narrow ledge it goes first or waits below.
- **The pictures** are in `src/poolpaint.ts`, the sounds in `deed()` in feel.ts. `tale.met` in `memory.ts` keeps whether Wheelie has been met; its two lines are said once.
- **One hat in every picture**: who paints it says so in `hatOn` in feel.ts, and `manHat` says whether he wears it.
- **An open tree** (somebody stands behind it) keeps its trunk and its crown, and only the leaves before that somebody open; a tree never vanishes, whatever stands behind it. It is painted without the places where they stand (`bared`), cut only there and, on a slow phone, half as fine and with the wind out of it: whole trees cut anew cost the slowest phones a third of their pictures, at half the points, and on a slow phone for every third picture.
- On the lower steps of the ladder Wheelie is painted anew in every other picture, and wind and fall take turns. How quick the pool is then stands under **Speed** (Checks).

## Behind the water, and home: `src/sim/cave.ts` (5:30 to 11:00)

The keeper asks it first in every step: it carries the child through the doors, and while the child is inside (`cave.inside`: 0 outside, 1 the cave, 2 the golden room) nothing goes on outside. The rows are `DEEP`: `snore`, `wakes`, `quiet`, `gives`, `home`, `tied`, `evening`. What the picture needs stands in `story.cave`.

- **Three places in one world** (`src/regions.ts`): the valley, the cave 2000 to the right of it, the golden room at 4000. The same bodies, hands, fingers, eyes and ways are at home in all of them; `whereIs(x)` says where one is, and ground, way net and both eyes ask it. No way leads out of a place but through its doors (`doors`, `pass`).
- **The way in.** `mouth` is a thing that a finger can touch, and whoever walks along the ledge comes in too. With both hands full (the little tree, the acorn that two hold) one lets go first. It can be found early in any row: crystals and heap are there, what has been lit stays lit (`tale.lit`), the heap has no hat, and nothing of the story goes on in there. But it answers (`PEEP`): when the third crystal shines the heap shakes, a slit opens, one looks out, feels for something on its bare top that is not there (`feels`), looks to where the water falls, and sleeps on. Wheelie goes ahead to the way out and points there, a hand on it goes along out, and the picture shows the way. Who is out again sees once more what is wanted (`glance.again`). Each later touch on the heap gets the same.
- **A pull on the wall moves the picture** (`isWall`, `WALL` in ground.ts, `wall` in finger.ts): no foot can go there, so whoever pulls at the wall of a cave, or at what is painted or hangs on it, looks round. On the floor a pull moves the feet, as everywhere.
- **What sounds alike has one colour** (`HANG`, `dim` in gems.ts): those that hang are clear while they are dark and take on the colour of the one that has lit them.
- **Sound shakes things.** Three crystals stand on the floor and three hang. A knock hums (`src/sing.ts`), what is as long as the one that sounds answers, and each answer lets the hat slip a little. The tall one needs a hand in the right place: after two knocks a mark is there, steady, and after four a hand finds it by itself. It has to stay there for a while; whoever takes it away again each time is not punished for it: from the fifth try on half a second is enough (`HURRY`). Whoever has just come out of a door does not fall back through it by a second press or a push that is not over yet (`HURRY.twice`): it goes away from the door first, or turns round and pushes. If Wheelie stands in the doorway while the cave calls, or before the mouth with its light when the hat has just gone in, a hand on it there is a hand on the door: it rings, and the child goes in (`HURRY.door`). A glint on a crystal is an echo of a touch, 2.6 s long (`HURRY.glints`), and never comes by itself.
- **The dark crystal and the painted hand** answer at once and from afar: the one that hangs swings and sends a glint down to the one that it belongs to; the hand on the wall shines on the tall one (`artAt`, `drawn`), and child and eye stay where they are.
- **A door is all of it** (`doorAt`): what is open and bright in it, the crystals that shine out of it, every step that leads up to it, and the whole of the falling water. One touch anywhere there leads through, in every row. From inside that is all that is bright, up to the arch of the rock, and the pool before it (`WIDE.gate`).
- **Beside a crystal, never behind it** (`NEXT.beside` in things.ts); and two crystals that are touched quickly one after the other both ring (`NEXT.gems`).
- **The first hand that stays on a crystal stays** (`COB.stays`), and its bright line lies under the finger, however near one looks (`SLIDES` in finger.ts).
- **The hat on the heap is too high**: whoever touches it stretches out an arm, and one sees that it does not reach.
- **Who stands behind a crystal** when Cobblet gets up steps out beside it (`peeks()`), so that both are seen while it speaks. Then it shuffles home, four steps down the stair with the hat on (`SHUFFLE`).
- **The bright ball** that Cobblet leaves lying (`gift`, `f.gem`) answers every touch, also while the hat still lies there (`COB.puts`): it goes into the hand, and left alone it rolls to Cobblet, who sets it on the red heap.
- **It stands beside the child when it gives, never behind it** (`beside1`, `aside1`): one sees its face when it feels the small drum.
- **Standing quite still is heard as well** (`COB.hears`): after the ground has shouted the tip of a nose comes out, and no more; for the rest it takes soft steps.
- **Cobblet** goes by the feet of the child: over `COB.loud` on stone a step makes rings, and it draws in; `COB.quiet` px gone quietly, or a soft hand, and it comes nearer. A hand at the hat that it wears is a hand at Cobblet (`COB.hat`). What it gives it lays on the open ground in front of both (`lays()`), where nobody hides it. It gives the hat only if the child has done something since it came in (`did`): whoever only stands there gets nothing by waiting. A finger that touches it goes there on tiptoe by itself.
  A line belongs to its cause: that the ground shouts is only said within `COB.told` s of the loud foot.
  Its three beats: it is at its work (`sorts`), it asks for quiet (`trust` 0 to 3, one for each short soft walk), and its yes (`gift`, the pebble; then the hat slides down, the nose pushes it over, and the child reaches for it: `gives`).
- **The stair leads.** Whoever pushes half along it goes down it or up it (`COB.leads`), and does not scrape along the rail. Going through a door is a walk into the dark (`dims`), and the dark grows out of the door.
- **Heaps of pebbles** (`bed0` to `bed5`) answer a touch: one rolls out, and Cobblet puts it back.
- **What looks as if one could touch it answers** (`SMALL`), by what it is, small and without a word; nothing of it calls: the first large crystals on the left (`stand0` to `stand2`) chime and send a ring through the pool; the painted wall answers piece by piece, the hand, the animals and the painted Sun (`draws1`); the heap, before its time, heaves once and one stone slides back (`heaves`); the wall of snails in the golden room lights up from the shell under the finger outwards (`shells`).
- **The bright ball can be carried** (`SMALL.carries`, `gem: 'hand'`): a touch takes it up, the child sets it on whichever heap it goes to or touches, and Cobblet nods and is glad of it (`likes`). Whoever only stands there with it for `SMALL.holds` s, or never takes it, sees Cobblet do it, as before.
- **Who is quiet after the ground has shouted is rewarded** (`SMALL.heeds`): standing still or going softly, one eye opens after `SMALL.eye` s, and then Cobblet leans out (`leans`). A loud foot draws it in again. While nobody is near it lies with one ear on the ground and listens. There is no purple stone in the golden room any more: it was taken for something that one has to do.
- **After the end** whoever stays may walk about, and three quiet things answer, with no wish behind them (`SMALL.nights`): the sleeper with the fern on its tail lifts its head, sighs and sleeps on (`sighs`), the flower on the oak grows brighter for a moment (`glints`), and the pool, which has the stars in it, makes rings (`laps`). The day begins anew in the menu, "Start over".
- **Out in the evening** the child comes down as far as `SPOT.steps1`, he stands beside it (`AT.meets`) and Wheelie on the other side: three side by side, and one sees who has the hat.
- **Home.** The giving is the cause of the evening: `tied`, `evening` with `sits`, `bud`, `opens`, `free`, one after the other also for a child that only looks on. In `bud` it waits for a touch on the little oak, as long as it takes. `seats()` finds four places round the oak, wherever it was planted, so that nobody sits before the child. `string`, `leaf` and `bud` (0 to 1) are painted by feel.ts. `cave.over`: the day has ended. When the bud is open nobody wants anything and nobody calls. **The evening then goes on by itself** (`MEET.dusk`): night comes whether one touches anything or not, also with the picture far out. The name comes by itself too, and the first time it stays for 6 s whatever one does; later it stands there whenever the child sits, or stands for more than 2 s. An end that waited for a touch looked like a page that had stopped.
- **The light of the evening is bound to the valley and not to the glass** (`DUSK` in feel.ts, `src/evening.ts`): every piece of the ground is painted with the same light, whatever the picture did in between. And on the slowest phone, with the fall in the picture, the ground is still painted anew in turn; it once stood still there for good, and night came in squares.
- **Pictures**: `src/cavepaint.ts`, `src/roompaint.ts` and `src/arch.ts` with the older painters under them (`inside`, `gems`, `belowpaint`, `ripple`, `cobblet`, `wallart`). They are painted ahead while the child is still outside. On a slow phone (`rung` over 2) the canvas stays where it is as long as the glass lies on it, and in each picture only a third of the glass is painted anew, and whoever moves (`deeper` in feel.ts). The light in the drawing on the wall is laid on from four kept pictures (`swift` in wallart.ts), Cobblet turns in larger steps with one new bed at a time (`thrift`), the rings of loud steps are gone sooner, and the water makes one step in a picture at the most. And (`nice` false, `slow` true) what only breathes is painted every third turn (`kept`), and big pictures are kept in the size that is needed (`fitting` in lib.ts).

- **The name in the sky** (`word`): a touch on it, however short, keeps everybody seated and is no way for the feet (`goes1`). A light goes up from the flower and becomes the dot over the i (`f.dot`); after that the letters twinkle.

## The next row

1. A name in `ROWS`, a branch in the step of `wish.ts` or a file of its own: what has to have happened, who wants what, when it is done. `turn(row, at)` changes the row, `go(at)` only the place in it. `evening` with `cave.over` is where the next day would begin.
2. Its words in `WORDS`, and in `words.json` under whose they are (`lines.mjs` looks that each stands in both places, and holds those of `told.json` against it). His name is already said (`story.named`): not again.
3. Its pictures and sounds in `tale()` in feel.ts, from the events that the keeper pushes.
4. `reset()` has to know how the world stands in that row when somebody comes back.
5. The players in `src/t-play.ts` learn what a finger does there, and `src/t-wish.ts`, `src/t-pool.ts` or `src/t-cave.ts` its rules. `spoil` breaks things: a rule that notices nothing is none.

## The eye that comes near: `src/sim/near.ts`

There are two eyes. The wide one (`src/sim/glass.ts`) is the one that the story asks: what is on it, what is wanted, who is seen. `eye.want` is what it does not lose: the hat on the water, and Professor A as soon as his hat is in the hand. The near one lies inside it and is what one really sees: 1.16 times as near on an ordinary day, 1.4 when somebody is met, 1.6 when somebody speaks, gives or pulls, and 1 when the child runs (`NEAR`). `regard()` says who belongs together just now, and everybody who does fits in. It has weight, it comes no nearer while a finger steers, and with less movement it is slower. All that asks where a finger is goes through the near one: `feel.at(x, y)` and `feel.cam()`. `near.pin` holds it at one distance, for checks only.

The page paints the land once on a canvas that goes all the way and once on a near one, and the child is painted by a helper of its own (`src/helper.ts`), so that the page has time left. Where there is no helper the page does it itself.

**One movement, one reason.** Whoever belonged to the picture still belongs to it for `NEAR.keeps` s, so nobody who steps to and fro over a line pulls the eye with him. After the eye has gone out it comes nearer only when the reason for it has stood for `NEAR.sure` s, if the last time is less than `NEAR.since` s ago; and after a run it takes `NEAR.calm` s of rest. While his hat flies the first look goes with it and does not wait until it lies there (`FIRST.flies`): one movement instead of out, in and across. Turns of the eye between near and far in one minute, before and after, forty children: `hat` 9.2 and 8.2, `bring` 11.2 and 5.4, `acorn` 19.6 and 7.7, `away` 12.3 and 3.2, `earth` 12.2 and 9.6, `find` 17.0 and 13.5, `leaves` 18.0 and 4.0, `tree` 12.6 and 6.7; in the six busiest seconds 4.3 and 2.9.

While a hand is at something, or was a second ago, the picture lies still under it (`holds`): the near eye comes no nearer and puts nobody into the middle.

## The player's own hand on the distance: `src/sim/look.ts`, `src/two.ts`

Two fingers, the wheel, the pad and the keys + - 0 take the picture in hand. What lies under a finger stays under it; letting go carries a little weight and never swings. It goes in to 4 times and out to half as near as the wide glass, but never so far that a place would be small on the glass (`farthest`: in the golden room .86 on a phone, and in the cave, which is wide, .67, so that the glass is not half dark). There is no button and no hint, and the menu names no controls, so it does not name this one either.

**One rule: the distance the fingers have laid stays, and goes with the child** (`near.own`). It used to come back as soon as the child walked on, and that felt like something taken out of one's hand each time. Now it only opens a little for somebody who speaks and while the child runs (`OWN.runs`), and comes back to that distance by itself. It is over when something great begins that wants to be seen whole (`GREAT`: the hat flies off or is given back, he hides, the oak stands, the pool, Cobblet gets up, the evening, the opening flower), in another place, and with 0. Who leaves it between .75 and 1.4 of the ordinary distance, with the child on it, has said what is ordinary for them: that is their taste, `taste` in the kept day, optional and strictly read. 0 takes it back.

**Close by, one finger that pulls moves the picture** (nearer than `OWN.close`): whoever has come near wants to look round. A tap is still a walk or a hand, and a finger that only lies there still calls the child, a quarter of a second later (`CLOSE` in finger.ts), and however slowly it begins to pull no step is taken first. From the ordinary distance one finger moves the feet, as ever.

**What has just begun, or runs away, comes onto it** (`OWN.opens`, `See.main`, `flees`): from close by one would see only the child, and so it opens until both have room, and no farther. When Cobblet has gone down one looks at the open stair for a moment (`OWN.stair`), and whoever has looked closely at something when the flower opens sees everybody again.

**Whoever stands still has a still picture** (`STILL` in near.ts): it comes nearer once, when there is a reason, and does not go along with what drifts or hops, as long as all that belongs to it is on it. A small thing lies where it lies, and a finger finds it. And what is small and wanted has a wider reach (`SMALLS` in friend.ts), as wide in `t-play.ts` as on the page.

**The picture may slide, and the touch is still for what was there** (`OWN.past`, `near.past`): a finger is as late as the hand is. What lay under it up to .4 s ago counts, if nothing lies there now and it lay well under the finger (`WELL`); longer ago than .2 s only what is wanted. In the wake of a picture that runs there is always something, and whoever touches the grass means the grass.

**A second finger is never a deed.** When it lands, what the first has begun is let go of (`makeTwo`, `finger.ts`): no way, no push, nothing thrown. `#view` is a clear sheet over all canvases that takes the touches, so changing the canvas never loses a finger. The browser's own zoom sleeps, Safari's gesture events too.

**While somebody looks, the story waits.** `near.look` is `keeper.look`: when what is wanted is not on the glass, nothing new begins, no call is counted (`elsewhere`, `waits`), and a line waits until its speaker can be seen. Their own deeds go on as always. The wide glass knows nothing of any of this.

**The guiding eye** is a part of `near.step` (`See.glance`): so it keeps the laws of the near eye, and is silent while `look.on`.

## The eye that guides: `src/sim/glance.ts`

There are no hints on the glass. When a player does not go on, the eye goes a little nearer to what the open wish is about, rests there, and comes back, as a friend's glance would. `glance.ts` says when, how often and at what; `near.ts` (`LEAN`) moves the picture.

- **When.** After 5.5 s of waiting in the first minutes and in the middle of the day, 9 s in the cave, where finding out is the fun. A second time after 21 s (19 in the middle, 27 in the cave), a third after 46 (44, 56), and then no more for this wish. It was 8 and 13 s at first: whoever did not know what was wanted had begun to try things at random by then, or had stopped, and the look came as an answer to something else. Only who has gone into another place meanwhile is shown the way back once more.
- **What counts as waiting.** Not seconds alone. Whoever stands or wanders to and fro waits; the third touch on the same wrong thing, the third wrong thing, and every walk after the third count for 2 s each. Whoever runs somewhere, comes nearer, holds something, tries something new or looks closely with the zoom is not lost: the wait stands still, or begins again when they have got on. It stands still too while anything is shown or said, and the eye never sets off within a second of a touch: what that does is seen first.
- **How.** 1.17 times nearer, then 1.21, then 1.25; .92 of that in the middle of the day, .85 in the cave. 1.5 s there, 1.8 to 2.4 s of rest, 1.5 s back. What is wanted comes towards the middle, and the child stays on the glass whole. If it is off the glass the eye leans to it as far as the child allows. With less movement: .6 of it, and 1.4 times slower.
- **Not every wait is one.** Whoever has found the cave long before it is wanted, or has a hand on something in there, is not lost: the way out has time (`GLANCE.finds`), and the picture does not lean to a door while one looks at what one has just touched (`OWN.finds`, `cave.finds`).
- **Small and quiet things**: to the hat on its branch it goes more than twice as much nearer as elsewhere (`GLANCE.hangs`), and in just that moment the draught lifts the brim. When the ground has shouted it looks at the soft sand between the two and not at the one who has drawn in (`GLANCE.sand`).
- **When he points, one looks where he points** (`k.points` in wish.ts): softly there, a second of rest, and back, at most 170 px from the child, once for each place. If the eye sets off while he stands there and points it does the same, and does not look at him. A finger ends it.
- **A finger ends it at once**, and it touches what lies under it then. While a finger is on the glass the picture under it slides 11 px at the most.
- **The next step only.** Where somebody leads there, it is he who leads. Of a riddle it shows the place and never the answer: all the ferns, all three crystals, the open hole for the little tree.
- **The first look** (`FIRST`): when a wish begins the eye goes along with it for 1.3 s, no nearer (and, if the thing is far off, a little farther out than a glance would: `LEAN.first`), if its thing is not near the middle already. It is no help and is not counted. Not in the cave: there one finds it. When Professor A goes ahead on the last way, to the mouth behind the water, it goes with him at once, also while a line is still being read (`FIRST.leads`): otherwise he is out of the picture before anybody looks.
- **Once more, by a deed** (`again(k)`): when somebody has just shown with his body what it is about, the eye goes there once, `k` times nearer. So far only in the row `stone`.
- **One thing guides at a time.** Eye, body, eye, body, eye, body: at least 5 s of waiting between two of them. The child in the picture turns its head to the place only with a glance; before that it looks at who is there.
- **Nobody stands before what the eye looks at**: Fernip sits beside his hole, and Wheelie goes aside for whoever is wanted (`wheel.shows`).
- `k.glance.aim()` is what it looks at. A new thing that can be wanted needs its size in `SIZE`, and a riddle a branch in `aim()`.

**What one sees in the first two seconds of each wish** (`test-glance.mjs first`; px of a phone 384 wide):

| Row | What | How it comes there |
|---|---|---|
| free | Professor A, whole, 115 px high | he stands in the middle; the seed goes past him |
| hat | the hat, 28 px | the eye follows it until it has landed; the bright edge shows it in the grass |
| bring | Professor A, both hands out | the first look; it was at the rim before |
| acorn, away | the acorn, 35 px, and Fernip | he comes to it himself |
| earth | the brown earth, 28 px | he pats it, then sits beside it and not before it (mended) |
| find | all the ferns | they come up round the child |
| leaves | the two leaves, 67 px | they come up between the two |
| tree | the little tree, then the open hole | Fernip holds it out |
| friend, stone | the hat under the round stone | Professor A walks past and lays it down (first look) |
| after | the hat, 63 px | it flies up beside the child and the eye goes with it |
| pool | the hat on the water, or Professor A who points at it | Wheelie stood before him (mended) |
| won | Professor A | he comes with it |
| dry | the hat on the branch, 32 px | he shows it |
| behind | the mouth of the cave, or him who leads there | he goes ahead |
| snore | the three crystals | one sees them when one comes in; no first look |
| wakes | Cobblet, 106 px | it gets up |
| quiet | the arch, then Cobblet | the light of the stair |
| gives | the hat between the two, 43 px | it slides down |
| home | the steps, then Wheelie in the door | .8 s after the beginning (first look) |
| tied | him who goes ahead to the oak, then the oak | the oak was not on any glass (mended) |
| evening | the bud on the oak | all of them look up to it |

**What was on the glass only to tell the player what to do, and what became of it:**

| What | Decision |
|---|---|
| rays and shine round the hat | an arrow: gone. The hat has a bright edge from the sun, always the same, wanted or not |
| the brim that lifted every two seconds | a clock: gone. It lifts when steps come near |
| warm light growing and going on the hat, the stone and the oak (`glim`) | an arrow: gone, the eye's work |
| the dark place behind the hat on the branch | the world: a hollow in the rock, always there |
| the hat that swung on the branch by the clock | gone; the wind swings it. The drops stay as long as it is wet |
| the light on the hat on the heap | steady, no pulse |
| the patch of light on the floor of the cave that showed the way (`gleam`) | an arrow: gone, the eye's work; the way out lies on the glass |
| the acorn in a cloud over Fernip's head | an arrow: gone; he looks and searches with his paws |
| lines of light at the second call | an arrow: gone; somebody does something with the body |
| the line of light along the ledge | an arrow: gone |
| Wheelie's lamp; the hat that shows through the water | the world: stay |
| the star on a crystal | only as an echo of a touch, 2.6 s |
| the painted hand that lights up | the mark is steady; the light runs only after a touch on the wall |
| rays and heartbeat of the bud | an arrow: gone; it glows steadily, as a bud in the evening does |
| the dot over the i | twinkles as quietly as the letters |
| the glimmer of all crystals alike | the world: stays |
| the head of the child, that always knew what was wanted | only with a glance, and for 3 s after it |
| grass that lies down before the hat, trees that open | so that one sees: stay |
| Professor A points at his hat, Wheelie beeps and points, Fernip runs there | bodies: stay, as calls after the eye |
| Professor A looks at the right fern | only after the first call |
| the right fern trembles by a clock | gone; when steps come near, after a wrong touch and as a call |
| calls after 10, 30 and 70 s | after 13, 34 and 76 s of waiting (cave 20, 41, 82), each after a glance, all with the body |

**Is it clearer?** `src/t-lost.ts` has children who do not know where to touch: `big` touches what is large and in the middle, `wrong` everything else first, `waits` stands there. How they see is made up, so the numbers compare pages and are no times of real children. Thirty-two of each, seconds until they got on (240 at the most), all rows added:

| | big | wrong | waits |
|---|---|---|---|
| the page before, with its marks | 1154 | 1330 | 1544 |
| marks gone, no glances | 1334 | 1503 | 1813 |
| marks gone, with glances | 1155 | 1310 | 1260 |

Whoever stands and waits gets on in four fifths of the time. Whoever touches this and that needs as long as with the marks, and seven eighths of the time without the glances. In `stone` the marks were clearly better (his hat beside him is small, and people sit all round it), in `leaves` and `after` a little. That is mended for `stone`: two hundred of each kind, mean seconds before and since (240 at the most): `big` 76 and 37, `wrong` 98 and 50, `waits` 42 and 31; those who never got on were 22, 32 and 10 of a hundred and are now 2 at the most. `find` and `snore` are riddles and stay long for all.

## The finer brush: `src/closer.ts`

From near nothing is an enlarged picture. Land, plants, stones, water, cave, golden room, Cobblet and Wheelie are painted again, finer, in squares of 256 points, by the helper, nearest to the middle first, and come softly over the coarse ones (.28 s). The coarse ones stay exactly as they were, and the forms are the same: a finer square has veins, hairs of the brush and grains more, and never another outline. Every `Pic` may have a `fn` that draws it at any fineness; `brushes.lay` in lib.ts asks for it. Wheelie comes from its own model (`src/wheelie/near`); a loop gets fine only when all its pictures are there, so that it never flickers.

**People:** the child, Professor A and Fernip stand on their own canvases, in points of their own size. While the eye rests near and they are quiet they get 9, 11 or 13 points to a step instead of 5 or 7 (`finest` in feel.ts), always in a helper beside the page. The helper says how long each picture took (`ms`), and nobody is painted finer than that allows; a slow phone stays at 9 or below. Whoever walks is painted as quickly as ever. The painter of figures (`src/kin/paper.ts`) adds up its rows beforehand and works only in the box round the figure; so the same picture takes about 0.7 of the time. Hats that lie still get 13 points too, one picture at a time, five kept.

**Wheelie** breathes in a loop of pictures. The one that is on the glass is painted first (`best`: twice as fine as before, when all of the loop fits under the bound), then what else lies there, then the rest of the loop. Until all are there he holds the picture that is finished (`brushes.round`): he stands a moment without a breath, and never changes between sharp and soft.

**No blade is cut.** Three things had cut the high grass in straight lines: its pictures were narrower than the blades that a gust lays over; the boxes that say what has to be painted anew were narrower still; and whoever stood on the edge of a painted band was bent by one wind above it and by another below. Now every picture is as wide as its blades (`reaches` in flora.ts), the boxes are wider than the pictures, and everything keeps the wind it was painted with until a band holds it whole (`breathe`). From the ordinary distance the bands lie a third higher or lower each time, so that this comes for everybody. Where somebody goes through a row it opens into its bunches (`parted`), and closes when nobody sees it.

**For whoever looks closely** there is more to find, without any event: ribs in the leaves of the young oak, ribs and a rim of light on the snails in the wall, the grain of bark and boards, stitches, single hairs of fur, small stones at the foot of the heap. It is drawn only when a picture is asked for that fine (`closely()` in lib.ts), so it costs nothing far away.

**Memory:** at most 6.3 million points, 24 MB, are kept, with what is just being painted never over 28; who was not looked at the longest goes first, and 4 s after one is back all is given up. The canvases of all distances take some 20 MB more on a phone; the finest (5 points to a step, from 3.4 times on) is only used where the phone keeps up (`rung` below 3).

**The canvases:** one for every distance (`LADDER` in feel.ts); the next one is painted in strips while the last is still seen. From far off a place ends as a painting does: the valley hair by hair on paper, cave and room in the dark (`edges`), and only as far as there is something round it (`rims`).

**Not yet:** a place where one has never looked is wholly sharp at 4 times after 2 to 6 s (the middle first), later on a slow phone; the water of the golden room is coarse while it moves; Wheelie is soft while it walks and for some seconds after it has come to rest; whoever walks or plays is softer than whoever stands; trees sway in steps so small that two bands of the picture may differ by a point where they meet; the great oak stays a soft, enlarged picture while the child stands behind it; the streaks of the waterfall have small steps sideways along straight lines.

## A row of touches means one thing

A child taps twice, or six times, and meanwhile the picture slides under its finger. For `AGAIN.s` s after a touch that hit a thing, a touch near the same spot of the glass (`AGAIN.near` css px) is on that same thing, wherever it is by then (`there` in feel.ts); `AGAIN.row` s after the last finger that was really on it that is over. What such a touch has just taken it does not let go again. If the thing is not there any more, the last touches of the row send nobody away. Flowers, reeds, the painted wall and the water are left out: there each touch is one by itself.

## One touch, one way

A touch on something over the water is ONE crossing: bank, stones and goal are fixed when the finger lifts (`onward` in `way.ts`, `LEAPS` in `world.ts`), the way is not chosen anew in midstream, and the hand is on the thing when the child is there.

## Things that answer

`p.extra` is the list of places that answer a touch besides what is wanted: open holes, the brown earth, the sown acorn, the hollow of the great oak (`src/sim/hollow.ts`). `p.ask(id)` gives the answer. In the cave and the golden room `WIDE` in cave.ts says how large each of them is. A place that looks as if one could touch it has to be in there. Professor A answers every touch with his body (`greets()` in wish.ts), without a word of his own.

The second acorn has an end: `friend.sown`. It goes in from the hand of the child or from his (`plants`, `seen`), and it is kept as `nut` in the save, beside `tree`. `grown()` throws away what does not stand on dry open ground in the valley. While he searches at the wrong hole he sits beside it, and never before the right one: his body says it, no picture over his head.

## The hat

`src/sim/hat.ts`: a body with little weight and much air (`flutter`). `t.air` is a gust that carries it; without one it is the wind of the meadow. It is a thing of `things.ts` (the last one) that somebody has: `by` is `prof`, `feet` (Fernip under it: he is `led` and goes where `steer` says), `child` or nobody. In the child's hand the hand lies on the brim, and so one sees that it is held. `src/hatpaint.ts` paints it from all sides, and the four feet.

## A bubble

From the sim: push an event `{ k: 'words', who: 'prof', text: 'Look at that, now.', X, Y, v: 0 }`. `tell()` in feel.ts gives it to `speak(who, text)`, and `talk.ts` does the rest: one voice at a time, long enough to read, never over the child, also when two fingers go far out and everybody is small (`CLEAR`, `spot()`; a bubble that comes to lie over the child moves at once), away behind the menu, unseen when words are off. `who` is `child`, `fernip` or `prof`; somebody new needs a line in `faces` and `faceOf`. At most 8 words a line, no long dashes. For looking: `feel.speak('prof', '...')`.

A line stands 0.6 s until one has seen that somebody speaks, then 1.2 s, and 0.35 s for every word (`FINDS` and `secs` in `talk.ts`). `hand.mjs` watches every bubble in every check with a real page, and `end()` calls it an error if one goes too soon.

## A thing

A row in `PLACES` in `src/sim/things.ts` (id, kind, place, kg, radius): then it can be taken, thrown, pushed, it swims or sinks. Add at the end: the acorn is `things[3]`. A new kind needs its picture in `thingpaint.ts` and a branch in `solid` in feel.ts. A thing with laws of its own (a hat that the wind takes) is a `Part` of its own file with a `field`, and its body goes into `w.bodies`.

## Somebody

- **Professor A** is `src/sim/man.ts`: a body with 64 kg and boots. `prof.walk(X, Y, v)` sends him somewhere on dry ground, round everybody, `prof.rest()` lets him stand. With `yields` he steps aside when the child runs at him. `prof.act` is a pose of `acts.ts` (`bare` feels for his hat, `point` and `pointl` point with the right and the left arm, `offer` holds out both hands, `don` puts the hat on, `show`, `kneel`, `wave`), `prof.look` a place he looks at, `prof.yaw` where he turns when he stands. A finger on him is somebody only while he has something or wants something: `pick()` in feel.ts and `ask()` in wish.ts. `hat` in `manTurn` says whether it is on his head.
- **Fernip** is `src/sim/fernip.ts`: his moods are `st`, `go(mood)` changes them. The keeper should ask him for something (a goal, a mood), not write into his place.
- **Somebody new:** a `Part` with a body, a `Thing` in feel.ts (`box`: how far its picture and its long shadow reach, `draw`), and a painter that runs in the `den` worker (`helper.ts`), as `askMan` and `gotMan` do.

## What lies over the picture

`src/ui` draws title, menu (its button is a wheel, so that it does not look like Fernip's tail), chooser, question and bubble. Colours, letters, marks and sizes are in `src/ui/tokens.css`, the signs in `signs.json`, the pictures in `pics/`. Another look is a folder with any of these three: `LOOK=<folder> node make.mjs`. While the menu or the chooser is open the world makes no step.

## The older page

`node make.mjs valley` puts `page.html` + `src/main.ts` together as `valley.html`, with Wheelie, the cave, Cobblet, the match and the workbook. `node test.mjs` plays its rules without a page. Take a scene from there when its turn comes; nothing in this page starts it.

## Speed

**The ladder** (`setRung` in feel.ts) goes from 0, everything, to 4, the slowest phones. What a child sees least goes first; the world keeps its sixty steps on every rung, and nothing on the ladder changes what happens.

**Rungs 0 to 3** paint every piece straight on the sheet, back to front. Laying one canvas on another there gave no more pictures and cost page work: a canvas that has just been painted is copied whole when it is read.

**Rung 4: a plate** lies under the sheet (`Plate`, `place2`, `compose` in feel.ts). On it is the ground, the water, the plants and everybody who has rested for more than half a second (`settle`). Whoever moves is painted on a small canvas (`small`), what stands before him is cut out of it, and that is laid on the plate. So nothing of the ground is painted again because somebody goes over it. Besides:

- The grass that opens and the leaves that part take turns with the wind and the fall, and are paid out in portions (`later`, `AT_ONCE`).
- A shadow lies over the grass and is not cut by it; a blade that only just touches somebody is not cut out of him (`just`), and one that touches nobody is not laid at all (`AIMS` in lib.ts).
- The soft light of Wheelie goes over the grass before it, never over anybody.

**For every rung:** what lies outside the piece that is painted is not drawn (`PIECE`, `inPiece`), shadows are laid in rows, and the net of the ways is reckoned row by row while the page is made ready (`netted` in way.ts) and no longer in the middle of a run.

**How to measure:** `speed` and `slow` of `test-page`, `test-zoom`, `test-friend`, `test-water` and `test-home`. `slow` wants 30 pictures a second and 25 in the slowest second, with a machine made four times slower. The same page may give 19 on one try and 30 on the next: the machine must be quiet, and two pages are only compared one directly after the other.

**How it stands**, three or four tries each, four times slower (pictures a second): the meadow and the fall 29 to 37, looking close or from afar 25 to 60, the friend 24 to 53, the pool 17 to 42, the cave 29 to 35, the golden room 25 to 35, the evening 23 to 41. That is about one and a half times as many as before the plate. **Not yet:** the limit is not kept on every try. `after`, `pool` and `won` are the weakest (17 to 30): there four who move, the wind and the fall are on the glass at once, and no single cost stands out any more. Half of what is left there is the painting of the small canvases and of the plate, a seventh the steps of the world, a third the browser itself. At ordinary speed all is quick but the pool, 44 to 58 instead of 57 and more, as it was before.

## Checks

`node check.mjs rules` plays what needs no page, the most important parts of it, and `node check.mjs long` all of it. `node check.mjs page` plays four with a real browser. One by one, each with `node`: `lines.mjs` (the words) · `test-feel`, `test-things`, `test-man`, `test-wish.mjs plays|waits|back|same|sizes|hands|friend|spoil` (no page; `plays 0 100`, `plays 100 200`, `spoil 0 5`, `5 10`, `10 15`, `15 20`, `20 30`) · `test-snags.mjs [<rule>]|spoil 0 9|9 18|18 27` (no page: where one who knows nothing yet could get stuck in the whole day, each place as a rule; about a minute for all of them) · `test-plain.mjs [<rule>]|spoil 0 6|6 12|12 18|18 24|24 29|29 34|34 99` (no page: what has to be plain without a word on the glass, whose distance it is, who stands where, what one sees first, and that a day begun anew is a new one, twenty-nine rules, among them `rests` (the picture of whoever stands still), `tiny`, `wall`, `before` (Wheelie before somebody), `leads` (out of the cave), `opens`, `turns` (how often the eye turns), `who` (Fernip under the hat), `where`, `bubble` and `shows` (the row `stone`); a minute and a half) · `test-seen.mjs light|night [spoil]` (on the page, in real time: the evening light on the slowest rung is one light and the picture never stands still; night and the name come by themselves) · `test-gaps.mjs acorn|holes|hollow|prof|back|kept|call|dry|spoil` (no page: what calls has to answer, what is kept stays as it was) · `test-glance.mjs when|busy|lost|ends|place|soft|riddle|bare|straight|first [from] [to]|clear [from] [to]|spoil [from] [to]` (no page: when the eye looks, that it lets go, what it shows, what one sees at the beginning of a wish; `straight` over six days of each kind, `clear` a minute or two) and `page shows|finger|looks [spoil]` (the same on the page) · `test-near.mjs bubble|afar|touch|calm|play [width] [height]` (the near eye on the page) · `test-zoom.mjs under|deed|touch|back|one|waits|taste|wheel|sharp|edges|people|bound|far|speed|slow [spoil]`, `places [2|4]` (two fingers, wheel and keys, the finer brush, from afar; `spoil` puts a fault in that the part has to notice; `edges`: no straight cut in the high grass, with the faults `whole` and `seam`; `people`: how thin the outline of somebody is from near; `sharp` and `people` 70 s, `edges` 40 s; `places`: pictures of seventeen places) · `test-story.mjs touch|tap|back|calm|small` (the story by touch to 1:15) · `test-friend.mjs run 0..3|shadow|keys|mouse|wild|back|calm|scarf|small|mouth|speed|slow` (the whole way from the title to 4:05, and the rows of `friend.ts` by themselves) · `test-pool.mjs plays|waits|back|same|sizes|hands|wheel|judged|spoil` (no page; `plays 0 50` and so on, `waits 0 3`, `3 7`, `judged`, `spoil 0 4`, `4 9`, `9 14`, `14 20`, `20 25`, `25 30`, `30 34`, `34 39`, `39 43`) · `test-water.mjs run|lost|calm|scarf|small|lying|evening|keys|mouse|wild|back 0..2|speed|slow 0..2` (4:25 to 5:30 on the page, by real touches; `lost` and `scarf`, where nobody touches the hat on the water, go in two parts by themselves) · `test-cave.mjs plays|waits|back|same|sizes|hands|small|early|judged|spoil` (no page; `plays 0 50` and so on to 200, `waits 0 12`, `early 0 5`, `5 10`, `10 15`, `spoil 0 4` and so on, the last `29 40`; `small`: what answers by itself, the ball in the hand, the quiet one, the night) · `test-home.mjs whole 0..2|run|loud|calm|scarf|small|lying|keys|mouse|wild|light|back 0..3|speed 0..2|slow 0..2` (5:30 to 11:00 on the page, by real touches; `whole` is one play from the friend to the end in three parts; `run` to `mouse` go in two halves, `loud 0` and then `loud 1`: the second begins with what the first has left in the browser. Whole, without a number, the day takes 70 to 74 s of the 74 that a browser may play here, and `loud`, `keys` and `mouse` more: so whole they fail now and then by a second or two, and the halves count) · `test-answers.mjs river|wall|ball|name|scarf|seed|twice|grass|strip` (by real touches: one touch is one crossing, the dark crystal and the painted hand, the bright ball, the name in the sky, the wave after the seed, quick touches on one spot while the picture slides; and on the picture: how much of the hat is seen in high grass, no strip of day in the evening when the eye goes in and out; `PIC=1` keeps pictures, `PAGE=<page>` lets every check with a real page look at another page) · `test-judged.mjs hats|later|cave|tree|stays|doors 0..2|wakes|palm|pebble|hung [twohats|solid|white|jumps|floats|bare]` (what only the painted picture tells: one hat, the colours behind a tree, no picture of one colour, no jump, the acorn in the palm, a pebble with its mirror, how light the hat on its branch is against the rock; the last word puts a fault in) · `scene.mjs '<json>'` (any moment of any row as a picture or a strip; the first line says how) · `test-hands.mjs touch|feet|keys|menu|kept|prof|wild|calm` · `test-page.mjs seen|delay|speed|slow` (EVE=1: evening) · `test-sound` · `ui-keys`, `ui-look`, `ui-seed` (`ui-page.mjs` helps them, it is no check).

Behind the fall there is a way in: a dark passage with light over wet stone (`cave()` in tile.ts, `door()` in water.ts).
