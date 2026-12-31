# The painted valley

This is Edukin as a painted picture you can walk around in: one meadow, a river with a waterfall, a cave behind the water and a golden room below it. It holds one whole first day, from the first step on the grass to the evening under a small oak. It tells about eleven minutes of story, and lasts longer for whoever looks around.

A child of about nine plays it with one finger. A finger on the ground moves the feet, and a finger on a thing is a hand. Somebody in the valley always wants one thing, and you can see what it is.

**Look closer, or from afar.** Two fingers, the mouse wheel, a trackpad or the keys + and - bring the picture up to 4 times nearer, or out until much more of the place is in it. From near everything is painted again, finer. The picture stays as near as you leave it and goes with the child. It gives that up only for a great moment that wants to be seen whole, or in another place. The key 0 puts it back. When it is close, one finger that pulls moves the picture, and a tap is still a walk or a hand. So does a pull on the wall of a cave, from any distance, for no foot can go there.

**The picture guides, and no sign does.** There are no arrows and no hints, and nothing blinks because it is wanted. If a child does not get on, the picture first waits, then goes a little nearer to the place that matters, rests there and comes back, as a friend's glance would. The first time is after 5.5 seconds of waiting, and in the cave, where finding out is the fun, after 9. It does so three times for one wish at the most, between them somebody calls with their body, and then it is quiet. Whoever is busy trying things is not waiting. A finger ends the glance at once, and in a riddle it shows the place and never the answer.

It is not linked from the front page yet. The build puts it at `painted/` under the site's address.

## Run it

From the root of the repository, with Node.js 22.12 or later:

```sh
npm ci
npm run painted
```

Then open `painted/index.html` in a browser. It is one file with everything inside, so it needs no server and no network. After a change, run `npm run painted` again and reload.

`npm run build` checks the types and puts the same page at `dist/painted/index.html`, beside the other pages of the site.

Two things you can add to the address: `?seed=7` starts the same morning every time, and `?free` opens the meadow without the story.

## Check it

```sh
npm run painted:types    # the types
npm run painted:rules    # the rules of the world, the story and the words, without a page: a few minutes
npx playwright install chromium
npm run painted:page     # a few checks by real touches and keys, in a real browser: about two minutes
```

`painted:page` looks at `painted/index.html`, so run `npm run painted` first. `PAGE=../dist/painted/index.html npm run painted:page` looks at the built page instead.

Every check is a file of its own and runs by itself too, for example `node painted/test-wish.mjs plays 0 100`. The last chapter of [STORY.md](STORY.md) lists them all. `node painted/check.mjs long` plays everything that needs no page in full: two hundred plays of each part of the story, and every fault that is put in on purpose to see whether a rule notices it. That takes many minutes.

Good to know:

* Checks named `speed` and `slow` measure time. They only mean something on a quiet machine. On a slow phone some of them still miss their aim: the page draws fewer pictures there than it should, though the world keeps its pace.
* `test-zoom.mjs` tries the two fingers, the wheel and the finer brush on the page. `test-glance.mjs` tries when the picture guides and when it does not, most of it without a page.
* `test-pool.mjs` without a part plays only sixteen children. One of its rules measures a share of the time, and with so few it can miss by chance. The parts are what counts, for example `plays 0 50`.
* `test-zoom.mjs` needs ImageMagick (`convert`) for the parts that look at pictures, and a strip from `scene.mjs` needs `ffmpeg`. What the repository checks by itself (`check.mjs rules` and `page`) needs neither.

## How the parts fit together

| Place | What it is |
| --- | --- |
| `feel.html`, `src/feel.ts` | The game. It paints what the world says and passes on what the finger does. It decides nothing |
| `src/sim/` | The world, in fixed steps of 1/60 second with a seed. `world.ts` moves the bodies, `things.ts` holds what can be taken and thrown, and `wish.ts` keeps the one wish that is open. `friend.ts`, `pool.ts` and `cave.ts` are the later parts of the day. `glass.ts` and `near.ts` are the two eyes: what is on the screen, and how close you see it. `look.ts` is the player's own hand on that distance, and `glance.ts` decides when the picture guides, and to what |
| `src/finger.ts`, `src/two.ts` | Tells a touch, a push, a pull and a throw apart; two fingers, the wheel and the keys that bring the picture nearer |
| `src/child.ts`, `src/man.ts`, `src/kin/`, `src/wheelie/`, `src/cobblet.ts` | The painters of the child, Professor A, Fernip, Wheelie and Cobblet. `src/helper.ts` lets some of them work beside the page, so that the page keeps its pace |
| `src/tile.ts`, `src/water.ts`, `src/flora.ts` and others | The painters of the land, the water and the plants |
| `src/closer.ts`, `src/wheelie/near/` | The finer brush: what is looked at from near is painted again with more in it, and never just enlarged |
| `src/ui/` | What lies over the picture: title, menu, the choice of the child, speech bubbles. All colours, letters and marks are in `tokens.css`, `signs.json` and `pics/` |
| `words.json`, `told.json` | All that is said, and the words of the stories to hold it against. `lines.mjs` compares them |
| `make.mjs`, `build.mjs` | Put the page together in one file |
| `check.mjs`, `test*.mjs`, `ui-*.mjs`, `src/t-*.ts` | The checks. A `src/t-*.ts` plays the world without a page, and the `test-*.mjs` of the same name runs it |

Because the world does not know the page, a whole day can be played without a picture in a few seconds. So most of the rules are checked with many simulated children: quick ones, slow ones, some who do everything wrong, and some who do nothing at all.

[STORY.md](STORY.md) explains how the story works, rule by rule, and how to add the next piece.

### The older page

`page.html` and `src/main.ts` are the page before this one, with a match, an old school workbook (`src/hand/`, `src/desk.ts`) and a walk through the same cave. `node painted/make.mjs valley` puts it together as `painted/valley.html`. It is not part of the site. Its scenes stay here because they will come back into the game one by one. `node painted/test.mjs` checks their rules.

## Letters, pictures and sound

Everything here was made for Edukin: the land, the people, the kin and the sounds come from code in `src/`, and the few picture files (`src/ui/pics/`, `src/wheelie/*.webp`) are our own drawings, saved as pictures. The font Edukin Hand was drawn for the game. The one thing from elsewhere is the font Nunito, under the SIL Open Font License. Its licence is in [src/ui/pics/NUNITO-LICENSE.txt](src/ui/pics/NUNITO-LICENSE.txt), and `make.mjs` puts it at the end of every page it makes.
