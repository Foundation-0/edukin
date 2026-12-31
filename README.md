# Edukin

[Play Edukin](https://foundation-0.github.io/edumon/) · [Explore the roadmap](https://foundation-0.github.io/edumon/roadmap/)

Edukin is a game about being curious, for a child of about nine. You start alone in Sunleaf Valley. Nothing tells you what to do, but the world asks questions, and you answer them by trying things with your hands. Companions called kin come out of what you learn. Nothing is caught, and nobody fights.

This is the alpha. The site opens on one big **Play** card that takes you into the valley, at `valley/` under the site's address. A save from before keeps working: the browser keeps it for the whole site.

For offline play, download [the game in one file](https://foundation-0.github.io/edumon/Edumon.html) and open it in a browser. The file, the address and the save keep the old name, Edumon, so that nobody loses their game. The roadmap needs a connection. Saves stay in the current browser profile, so switching from the development server to the file, clearing storage or changing browsers can start a separate save.

## What a child does

1. **Notice.** The wind blows across the meadow. White dandelion clocks are ripe. Something with leaf ears hides in the long grass.
2. **Wonder.** A question appears in the world and goes in your sketchbook.
3. **Try it with your hands.** Walk through a clock and its seeds fly off downwind. Pick one and blow it. The shy kin cannot resist a seed on the wind, so work out where to stand so that your seeds drift its way. After a few gifts it trusts you and joins you. Pick up a stone and skip it over the river, or send a stick down it. Your kin tries things too: it races two leaves round a bend, tells you what it measured, and asks you why.
4. **See the real result.** Wind, water, heat and seeds do what they would really do, and the game never claims something you did not see.
5. **Explain it to your kin.** After a moment in the valley is over, your kin asks why it worked. You pick from a few explanations built from what was on screen. A kin that "gets it" learns the idea, and the explanation goes in your sketchbook in plain words.
6. **Patterns.** The same idea shows up in different places: heat flows from hot to cold, heavy fluids run downhill, wind carries light things. The patterns book fills as you find them, and the game says "Seen this before" when a new place shows a pattern you already know.

One question at a time sits at the top of the screen, with an arrow at the edge pointing where to go: the shy kin, then where the wind seeds go, then the first event in the valley, then a pattern. A kin you have explained two things to, once you have linked a pattern, changes into its grown form.

The screen stays calm at the start. Buttons appear one at a time, when you first need them. Kin show their name, a mood and what they have learned, not levels or health.

### Kin moments

Some moments come from the real weather in the valley: a grass fire on a dry, breezy day, a flood when the river runs high, a frost on a clear, cold night, and a wild kin in trouble that you can calm. When nobody on your team knows a move that could help, a wild kin from that place comes to help. Your kin decide for themselves what to do, and you help by telling them where to go. You can leave a moment at any time.

The design is in [docs/kin-moments.md](docs/kin-moments.md). Crossings, friendly contests and a Team page are not built yet.

### Above the valley

Press **K** or board the airship. Fly with the arrow keys, tap an island or use the chart. Your lead kin rides at the bow with a dandelion clock: tap the ship or press **B** and it blows the seeds, which go wherever the air is going. Watch where they climb. Fix the windmill, balance the bell pools and restore the festival lights in any order, and see each island come to life. Then take what you learned to Stormcrown and light its lighthouse.

### The wider valley

The valley has 14 named places, from the Amber Orchard and Old Wood to Crystal Grove, Echo Cave, a waterfall and a summit. Every tree, bush, flower, rock and stretch of river is a real kind with its own measurements.

Tap one to touch it, tap again to look closer through the hand lens: read a shadow, count rings, time a float. Rare real events show up when the weather and season allow: rainbows, river mist, frost, glow-worms, meteor showers and more.

The field book keeps your sketches, the patterns you found, what you have discovered and a guide to the kinds you have named. Press **Y** or tap the clock to see the Sun, the Moon and the weather. One second of walking is one minute in the valley.

The music is written as you play and never loops ([docs/music.md](docs/music.md)), and the world moves to it ([docs/stir.md](docs/stir.md)).

### The painted valley

A new look and a new first day are being built beside the game, in [painted](painted/README.md): a meadow, a river, a cave and a golden room in a painted look, played with one finger. Two fingers bring the picture nearer or farther, and where a child does not get on, the picture itself leans a little toward the place that matters, without arrows or hints. The build puts it at `painted/`, but no page links to it yet.

## Controls

| Control | Action |
| --- | --- |
| Tap or click | Walk to a spot, talk to a kin, or pick a dandelion clock and blow it. On a tree, bush, flower, rock or stretch of river the first tap touches it and the second looks closer |
| Arrow keys or WASD | Walk |
| E or Space | Do the thing nearby: pick or blow a clock, touch or look closer, read a sign |
| N, Y, K | Open your field book, the sky view, or fly to Skybound |
| Escape | Close a panel |
| In a moment | Tap where you want your kin to go. The buttons on screen say what else you can do |

## Older parts, hidden in the alpha

The first versions had a skill tree with jobs and contracts, Origins and breeding, a fieldwork journal, a Living collection and a ring battle. They are still in the code, behind the `#full` address flag (open `valley/#full`), but the alpha does not show them. The roadmap lists what comes next.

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

The old ring battle, kept for the `#full` address, is tested with `npm run overworld` (and `MOBILE=1 npm run overworld`) against a dev server.

The music is tested with `npm run music` (and `MOBILE=1 npm run music`) against a dev server. The stir is tested the same way with `npm run stir`.

The drawing is tested with `npm run engine`: plants leaning in the wind are looked up from a table of pictures, and the check proves each frame is the same pixel for pixel as drawing them the long way ([docs/engine.md](docs/engine.md)). `npm run music:preview -- <folder>` writes WAV files of named moods and prints how loud each is, so the music can be heard and measured without playing.

Afield is tested with `npm run afield` (and `MOBILE=1 npm run afield`) against a dev server: it plays a visit from the first hug to the kite and the notebook. `npm run site` checks the built site through `npx vite preview`: the landing page has one way in, and every page opens.

The painted valley has its own checks: `npm run painted` puts its page together as `painted/index.html`, `npm run painted:rules` plays its rules without a page, and `npm run painted:page` tries the page in a browser ([painted/README.md](painted/README.md)).

In a dev build only, open the game with `#t=<minute>&seed=<n>` to hold the clock at a moment, and use `window.edumonDev` in the console to trigger a reveal or a wonder.

The browser tests use Chromium. Start Vite on port 5173 for journey, roadmap, skybound, flow, careers and experiments: they open the classic game at `http://127.0.0.1:5173/valley/`. The remaining tests default to the offline build. Set `BASE_URL` to test a hosted build, giving the classic game's own address with its closing slash (`.../valley/`).

```sh
npx playwright install chromium
npm run play
MOBILE=1 npm run play
npm run frame
MOBILE=1 npm run frame
npm run voyage
MOBILE=1 npm run voyage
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
npm run moments
MOBILE=1 npm run moments
npm run first-moment
npm run patterns
MOBILE=1 npm run patterns
npm run trail
MOBILE=1 npm run trail
npm run arc
MOBILE=1 npm run arc
npm run hand
MOBILE=1 npm run hand
npm run hands
MOBILE=1 npm run hands
npm run shows
MOBILE=1 npm run shows
npm run physics
MOBILE=1 npm run physics
npm run walk
MOBILE=1 npm run walk
npm run motion
MOBILE=1 npm run motion
npm run living
npm run curiosity
npm run evolution
```

`frame`, `moments`, `first-moment`, `patterns`, `trail`, `arc`, `hand`, `hands`, `shows`, `physics`, `walk`, `motion`, `living`, `curiosity` and `evolution` need a dev server: set `BASE_URL` to the game's address (`http://127.0.0.1:5173/valley/`).

## Playtest links

To try a moment or a place without a late-game save, open one of these links. Each starts a separate playtest game with all six companions at level 8 with every move, the clock held at a set minute, and a wild one close by to tap. A "Playtest" badge stays on screen with a Leave button. Your real save is never read or changed.

Playtest site: https://foundation-0.github.io/edukin-test/

* [River](https://foundation-0.github.io/edukin-test/valley/#playtest=river): water moves on the river bank, at night under the stars
* [Rainbow](https://foundation-0.github.io/edukin-test/valley/#playtest=rainbow): Rainbow Arc, with the Sun low behind you
* [Summit](https://foundation-0.github.io/edukin-test/valley/#playtest=summit): wind and rock moves at the top of the ridge
* [Lodestone](https://foundation-0.github.io/edukin-test/valley/#playtest=lodestone): Lodestone Pull by the magnet rock
* [Coast](https://foundation-0.github.io/edukin-test/valley/#playtest=coast): Moon Tide on the coast path
* [Storm](https://foundation-0.github.io/edukin-test/valley/#playtest=storm): a thunderstorm with the river running high. Horolune and Shardle travel with you, since a frightened kin needs a calming move
* [Night](https://foundation-0.github.io/edukin-test/valley/#playtest=night): Frost Lace on a clear, cold night

Kin moments: a team of three at level 8, with the moment already running beside you. Playtest site: https://foundation-0.github.io/edukin-test/

* [Fire](https://foundation-0.github.io/edukin-test/valley/#playtest=fire): a grass fire on a dry, breezy afternoon, heading for the orchard
* [Flood](https://foundation-0.github.io/edukin-test/valley/#playtest=flood): the river running high by the seed beds
* [Frost](https://foundation-0.github.io/edukin-test/valley/#playtest=frost): a frost night, save the seedlings
* [Calm hot](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-hot): a Cindrift overheated in the Sun
* [Calm fog](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-fog): a Zipfinch lost in the fog
* [Calm mud](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-mud): a Rillip stuck in the mud
* [Calm fright](https://foundation-0.github.io/edukin-test/valley/#playtest=calm-fright): a Zipfinch frightened by the thunder

`npm run moments` checks all of them in a browser (start `npm run dev` first, and add `MOBILE=1` for a phone-sized screen).

On a local build use the same `#playtest=<preset>` on the classic game's address (`.../valley/#playtest=<preset>`). `npm run playtest` checks every preset against a built site (`npm run preview`).

## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) tests and builds pull requests. A push to `main` publishes the contents of `dist` to GitHub Pages. Set the repository’s Pages source to **GitHub Actions**. The landing page, both versions of the game and the roadmap use relative links, so they work under the project path.

## Design

The [game design](docs/game-design.md) covers the battle rules, how to add a companion and the valley you can measure. The [science notes](docs/science.md) link each domain and each model of the valley to its sources. The intended audience is roughly age ten and up. Player testing still needs to establish whether the demonstrations help someone explain the ideas later.

[Afield](docs/afield.md) records the third-person version, which is no longer offered on the front page while its best ideas move into the valley: kin that carry warmth and water and never make them, the talks in which the player explains and the kin retells, and what is not built.

The pixel art and sound effects come from code in this project. The interface uses Jersey 10, Nunito and Lucide. The build includes their licenses in the portable file and in `dist/THIRD-PARTY.txt`.
