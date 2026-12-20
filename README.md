# Edumon

[Play Edumon](https://foundation-0.github.io/edumon/) · [Explore the roadmap](https://foundation-0.github.io/edumon/roadmap/)

Edumon is an educational monster battler where curiosity is the game. You start alone in Sunleaf Valley with a field book and a hand lens. Companions come out of what you learn, such as a leaf creature that appears once you have named three plants. Nothing is caught. Try their science experiments and use what you learn in battle.

The site opens on a landing page that offers two ways into Sunleaf Valley and never chooses for you. **From above** is the classic top-down game, at `valley/` under the site's address; the rest of this page is about it. **From the ground** is Afield, a new and experimental third-person version, at `afield/`. A save from when the classic game was the front page is still there: the browser keeps it for the whole site, whichever page asks.

For offline play, download [Edumon.html](https://foundation-0.github.io/edumon/Edumon.html) and open it in a browser. The file contains the classic game, art, sound and fonts. The roadmap needs a connection.

Saves stay in the current browser profile. Switching from the development server to the file, moving the file, clearing storage or changing browsers can start a separate save.

## Your first hour

A new game starts with the character creator. Pick girl or boy, a skin tone, a hair style and colour, an outfit and its colour, and something for your head, or press **Surprise me**. Open **Settings → Change your look** to change it later. A save from before the creator keeps the classic explorer.

There is no companion at the start, and nothing on the screen tells you what to do. The wind is blowing across the meadow and the white dandelion clocks are ripe. Walk through one and its seeds fly off downwind. Tap one to pick it, then tap again or press **E** to blow.

Something with leaf ears is hiding in the long grass. It bolts if you walk at it. It creeps closer if you keep still. It cannot resist a seed on the wind, so work out where to stand so that your seeds drift its way. After a few gifts of seeds Spriglet joins you, and the rest of the screen unfolds. The design is in [docs/play.md](docs/play.md).

The first tap on a tree, a bush, a flower patch, a rock or the river touches it, and the valley answers. A second tap looks closer through the hand lens. The older way to meet Spriglet still works: choose **Look at a leaf**, answer three questions, and name three different plants.

Choose **Learn Sun Sip** from Spriglet. Drag across the bean plants to change how much light reaches the right window. Watch the sugar reading and make a prediction.

In a battle, drag the blue light through the stars. When Spriglet needs sugar, take the sunny path. Dodge the purple clouds on the way. When the ring turns gold, trace it to ring the skybell. Catching is gone. You meet a wild one only for practice, once its kind has come out.

Each of the other five companions comes out in its own part of the valley, after its own kind of learning. A sign beside the place hints at what to try. Examine the sign. The field book's **Companions** page shows what each one still needs.

A companion evolves after its three lessons and a pattern you worked out yourself. No battle is needed.

| Control | Action |
| --- | --- |
| Tap or click | Walk to a spot, interact with a creature, cottage or sign, or pick a dandelion clock and blow it. On a tree, bush, flower, rock or stretch of river the first tap touches it and the second examines it |
| Arrow keys or WASD | Walk |
| E or Space | Interact nearby. Picks the dandelion clock beside you and blows the one in your hand. Touches, then examines, the tree, bush, flower, rock or stretch of river beside you. Also picks up a lost instrument, reads a sign and lets your companion wonder aloud |
| T, B, J, F, M | Open team, bag, journal, fieldwork or map |
| P, K | Open your skill tree or fly to Skybound |
| N, Y | Open your field book or the sky view |
| Tap the clock | Open the sky view |
| Tap in a close-up | Count fruit or insects. Drag along a tree core to count its rings |
| Drag or use arrow keys in battle | Guide a trail. Release early or press Backspace to start over |
| Trace the gold ring or press Enter | Ring the skybell |
| O, G | Open Origins or the Breeding Garden |
| Escape | Close a panel or open settings in the field |
| 1 to 4, L, B, T | Choose a move, learn, use a berry or switch in battle |

## Examine the valley

Every tree, bush, flower, rock and stretch of river is a real kind with its own measurements. Walk up to a tree until the prompt reads **E Examine · Unidentified tree**, then press **E** or tap the tree. Choose **Look at a leaf** and answer three questions about it. The tree now carries its real name. Every five field discoveries, such as naming a kind or finding a pattern, raise your explorer level.

If the Sun is out, go back to the list and choose **How tall is it?** Read where the stick’s shadow ends on the tape, then the tree’s shadow, and divide one by the other. A miss costs nothing. You get a hint and another try.

Press **N** for your field book. It keeps every reading, the kinds you have named, the patterns you can work out from your readings and the instruments in your kit. You find ten more instruments lying around the valley, such as a thermometer by the cottage door, a stopwatch by the middle bridge and a lantern at the old mill. Each asks one question when you pick it up. A wrong answer costs nothing.

The field book has eight pages: Guide, Readings, Patterns, Kit, Map, Wonderings, Wonders and Companions. The Map keeps fog over places you have not walked, and names each place when you first reach it. Your companion wonders aloud about what it notices, and each question goes in Wonderings.

Things you have not examined give a small tell, such as a flutter of leaves, a glint on a rock or a ripple. Press **Y** or tap the clock to see the Sun, the Moon and the weather. One second of walking is one minute in the valley, so shadows turn and the seasons pass as you play. **Wait one hour** moves the clock on, and a rest at the cottage lasts until 06:00.

## The wider valley

The valley is four times the size of the first one. It has 14 named places, from the Amber Orchard and Old Wood to Crystal Grove, Echo Cave, a waterfall and a summit. Rare real events show up when the weather and season allow: rainbows, river mist, frost, glow-worms, meteor showers and more. The first time you see one it is saved as a wonder.

Sound follows the valley too. Each companion has its own motif, and the dawn chorus, rain, river and wind come and go with the weather.

So does the music. It is written as you play and never loops: the season and the day set its key, the light sets its scale, the wind, the rain and the stars each play a part of it, and the tune is made from the calls of the companions with you. Your own sounds are moved into its key. Settings has Sound and Music as separate switches. The design is in [docs/music.md](docs/music.md).

And the world moves to it. Each note the music plays is answered by a scattered few things in view: some leaves shift, a few blades of grass bend, a glint on the river flares, a raindrop lands, a boulder's crystals wink at your footsteps. No two notes move the same things, so nothing pulses and the valley only seems to breathe. It goes on with the music off, and stops when less motion is asked for. Add `?stir=0` or `?stir=3` to the page address to still it or strengthen it. The design is in [docs/stir.md](docs/stir.md).

It goes the other way as well: the world plays notes of its own. Each footstep is a note and the ground is the instrument, so grass, a path, stone, a wooden bridge, a puddle and snow each sound different, a climb takes the steps up the chord, and the stepping stones are a scale laid across the river. The companion lands on the beat in its own voice. The music brightens as work goes well and waits when it does not, each choice turns the tune its own way, stepping from shade into the Sun is said with two quick notes, and sunrise brings a dawn chorus from the whole team.

A save from before this change keeps its team. Every companion on it counts as already out, and the others come out by the same rules.

## Above the valley

Press **K** or board the airship. Fly with the arrow keys, tap an island or use the chart. Your lead companion rides at the bow with a dandelion clock: tap the ship or press **B** and it blows the seeds, which go wherever the air is going. Watch where they climb. Try **Observe** at Windmill Reach. Reverse the wind and fly the same route again. After you repair the pump, the gauge shows how the wind changes your speed over the ground.

Fix the windmill, balance the bell pools and restore the festival lights in any order. Each guardian can lead your next duel. Bring all three to Stormcrown to light the beacon. The sky crew stays aboard and helps your valley partner recover after a win.

## Your skills and jobs

Press **P** to see how 44 milestones connect. Start with **Grower**. Learn Leaf Kitchen with Spriglet, then compare the twin bean beds by changing just one condition. Take the nursery contract and grow two different harvests under the same light. The cottage will start packing an extra berry for you.

Open **Journal → Living collection** to trace the ideas behind a project or discovery. Each earned lesson shows which battle goals you have reached. The notebook invites you to explain the idea to your companion.

Each skill suggests something to try outside the game and a career to explore. Write a plan and observations in the field notebook. Notes stay in this browser. The jobs and levels belong to the game.

## Origins and breeding

Open **Origins** in the field. Choose Fluxi and Breezip. What could make a spark jump through air? If you discover Zaplet, try pairing it with Kindlit. Every discovery goes in your family album. Find all six to fill your family album.

In **Breeding**, study one lesson with each parent. Try Spriglet and Cindrift, then follow the clues on the other eggs. The five hatchlings live in the garden and add power to your team’s basic attacks. Two hatchlings can even have a child of their own.

The roadmap includes an interactive preview of the living collection. Grow a sample collection to see how one idea connects plants, heat and magnets.

## Fieldwork

Press **F** or open **Journal → Fieldwork**. Pick **Sunbeam Nursery**. Spriglet studies light in Leaf Kitchen. Cindrift studies heat in Soup Spoons. Tap either partner to find them, learn a missing lesson or review one. Once both are ready, follow the flag and help the gardeners with their bean tray.

Each of the six optional projects earns both partners 3 XP and raises a skill for the entire team. A gold diamond on the Journal means a project is ready. Open **Map → Project flags** to walk to one.

![Field journal after finishing Sunbeam Nursery and preparing Harvest Lift](docs/fieldwork.png)

## Run and test

With Node.js 22.12 or later, install the locked dependencies and start Vite locally.

```sh
npm ci
npm run dev
```

The landing page is then at `http://127.0.0.1:5173/`, the classic game at `http://127.0.0.1:5173/valley/` and Afield at `http://127.0.0.1:5173/afield/`.

Run the rules tests and build both the browser site and the portable game.

```sh
npm test
npm run build
```

Battles in the valley are tested with `npm run overworld` (and `MOBILE=1 npm run overworld`) against a dev server.

The music is tested with `npm run music` (and `MOBILE=1 npm run music`) against a dev server. The stir is tested the same way with `npm run stir`. The drawing is tested with `npm run engine`: plants leaning in the wind are looked up from a table of pictures, and the check proves each frame is the same pixel for pixel as drawing them the long way ([docs/engine.md](docs/engine.md)). `npm run music:preview -- <folder>` writes WAV files of named moods and prints how loud each is, so the music can be heard and measured without playing.

Afield is tested with `npm run afield` (and `MOBILE=1 npm run afield`) against a dev server: it plays a visit from the first hug to the kite and the notebook. `npm run site` checks the built site through `npx vite preview`: the landing page offers both versions and each one opens.

In a dev build only, open the game with `#t=<minute>&seed=<n>` to hold the clock at a moment, and use `window.edumonDev` in the console to trigger a reveal or a wonder.

The browser tests use Chromium. Start Vite on port 5173 for journey, roadmap, skybound, flow, careers and experiments: they open the classic game at `http://127.0.0.1:5173/valley/`. The remaining tests default to the offline build. Set `BASE_URL` to test a hosted build, giving the classic game's own address with its closing slash (`.../valley/`).

```sh
npx playwright install chromium
npm run journey
MOBILE=1 npm run journey
npm run collection
npm run fieldwork
MOBILE=1 npm run fieldwork
npm run origins
MOBILE=1 npm run origins
npm run garden
MOBILE=1 npm run garden
npm run roadmap
npm run skybound
MOBILE=1 npm run skybound
npm run flow
MOBILE=1 npm run flow
npm run careers
MOBILE=1 npm run careers
npm run experiments
```

## Playtest v2 battles

Battles happen in the valley itself: a ring on the ground, up to three companions out, boosts from the real surroundings, and Together moves.

To try them without a late-game save, open one of these links. Each starts a separate playtest game with all six companions at level 8 with every move, the clock held at a set minute, and a wild one close by to tap. A "Playtest" badge stays on screen with a Leave button. Your real save is never read or changed.

Playtest site: https://foundation-0.github.io/edukin-test/

* [River](https://foundation-0.github.io/edukin-test/valley/#playtest=river): water moves on the river bank, at night under the stars
* [Rainbow](https://foundation-0.github.io/edukin-test/valley/#playtest=rainbow): Rainbow Arc, with the Sun low behind you
* [Summit](https://foundation-0.github.io/edukin-test/valley/#playtest=summit): wind and rock moves at the top of the ridge
* [Lodestone](https://foundation-0.github.io/edukin-test/valley/#playtest=lodestone): Lodestone Pull by the magnet rock
* [Coast](https://foundation-0.github.io/edukin-test/valley/#playtest=coast): Moon Tide on the coast path
* [Storm](https://foundation-0.github.io/edukin-test/valley/#playtest=storm): a thunderstorm with the river running high
* [Night](https://foundation-0.github.io/edukin-test/valley/#playtest=night): Frost Lace on a clear, cold night

Kin moments (a team of three at level 8, the moment already running beside you; no ring, a few small cards, keys 1 2 3 Q R F E and Space). Playtest site: https://foundation-0.github.io/edukin-test/

* [Fire](https://foundation-0.github.io/edukin-test/valley/#playtest=fire): a grass fire on a dry, breezy afternoon, heading for the orchard
* [Flood](https://foundation-0.github.io/edukin-test/valley/#playtest=flood): the river running high by the seed beds
* [Frost](https://foundation-0.github.io/edukin-test/valley/#playtest=frost): a frost night, save the seedlings
* [Calm hot](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-hot): a Cindrift overheated in the Sun
* [Calm fog](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-fog): a Zipfinch lost in the fog
* [Calm mud](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-mud): a Rillip stuck in the mud
* [Calm fright](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-fright): a Zipfinch frightened by the thunder

`npm run moments` checks all of them in a browser (needs `npm run dev`; `MOBILE=1` for a phone-sized screen).

On a local build use the same `#playtest=<preset>` on the classic game's address (`.../valley/#playtest=<preset>`). `npm run playtest` checks every preset against a built site (`npm run preview`).

## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) tests and builds pull requests. A push to `main` publishes the contents of `dist` to GitHub Pages. Set the repository’s Pages source to **GitHub Actions**. The landing page, both versions of the game and the roadmap use relative links, so they work under the project path.

## Design

The [game design](docs/game-design.md) covers the battle rules, how to add a companion and the valley you can measure. The [science notes](docs/science.md) link each domain and each model of the valley to its sources. The intended audience is roughly age ten and up. Player testing still needs to establish whether the demonstrations help someone explain the ideas later.

[Afield](docs/afield.md) records the third-person version: kin that carry warmth and water and never make them, the talks in which the player explains and the kin retells, and what is not built.

The pixel art and sound effects come from code in this project. The interface uses Jersey 10, Nunito and Lucide. The build includes their licenses in the portable file and in `dist/THIRD-PARTY.txt`.
