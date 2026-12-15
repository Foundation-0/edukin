# Edumon

[Play Edumon](https://foundation-0.github.io/edumon/) · [Try Origins](https://foundation-0.github.io/edumon/#origins) · [Breed companions](https://foundation-0.github.io/edumon/#breeding) · [Explore the roadmap](https://foundation-0.github.io/edumon/roadmap/)

Edumon is an educational monster battler. Explore Sunleaf Valley with Spriglet, a fox with leaves for ears. Catch wild companions, try their science experiments and use what you learn in battle.

For offline play, download [Edumon.html](https://foundation-0.github.io/edumon/Edumon.html) and open it in a browser. The file contains the game, art, sound and fonts. The roadmap needs a connection.

Saves stay in the current browser profile. Switching from the development server to the file, moving the file, clearing storage or changing browsers can start a separate save.

## First encounter

Walk up to Cindrift, the orange creature with the exclamation mark. Choose **Learn Sun Sip**. Drag across the bean plants to change how much light reaches the right window. Watch the sugar reading and make a prediction.

Back in battle, drag the blue light through the stars to Cindrift. When Spriglet needs sugar, take the sunny path. If the goal changes to pausing photosynthesis, try the dark path. Dodge the purple clouds on the way. When the ring turns gold, trace it to bring Cindrift home. Finish Spriglet’s other two lessons to see it evolve.

| Control | Action |
| --- | --- |
| Tap or click | Walk to a spot, interact with a creature, cottage or sign, or examine a tree, bush, flower, rock or stretch of river |
| Arrow keys or WASD | Walk |
| E or Space | Interact nearby, or examine the tree, bush, flower, rock or stretch of river beside you |
| T, B, J, F, M | Open team, bag, journal, fieldwork or map |
| P, K | Open your skill tree or fly to Skybound |
| N, Y | Open your field book or the sky view |
| Tap the clock | Open the sky view |
| Tap in a close-up | Count fruit or insects. Drag along a tree core to count its rings |
| Drag or use arrow keys in battle | Guide a trail. Release early or press Backspace to start over |
| Trace the gold ring or press Enter | Catch a companion or ring the skybell |
| O, G | Open Origins or the Breeding Garden |
| Escape | Close a panel or open settings in the field |
| 1 to 4, L, C, B, T | Choose a move, learn, catch, use a berry or switch in battle |

## Examine the valley

Every tree, bush, flower, rock and stretch of river is a real kind with its own measurements. Walk up to a tree until the prompt reads **E Examine · Unidentified tree**, then press **E** or tap the tree. Choose **Look at a leaf** and answer three questions about it. The tree now carries its real name. Every five field discoveries, such as naming a kind or finding a pattern, raise your explorer level.

If the Sun is out, go back to the list and choose **How tall is it?** Read where the stick’s shadow ends on the tape, then the tree’s shadow, and divide one by the other. A miss costs nothing. You get a hint and another try.

Press **N** for your field book. It keeps every reading, the kinds you have named, the patterns you can work out from your readings and the instruments in your kit. Lessons with your companions earn more instruments, such as a thermometer from Cindrift and a stopwatch from Rillip.

Press **Y** or tap the clock to see the Sun, the Moon and the weather. One second of walking is one minute in the valley, so shadows turn and the seasons pass as you play. **Wait one hour** moves the clock on, and a rest at the cottage lasts until 06:00.

## Above the valley

Press **K** or board the airship. Fly with the arrow keys, tap an island or use the chart. Try **Observe** at Windmill Reach. Reverse the wind and fly the same route again. After you repair the pump, the gauge shows how the wind changes your speed over the ground.

Fix the windmill, balance the bell pools and restore the festival lights in any order. Each guardian can lead your next duel and evolve after a win. Bring all three to Stormcrown to light the beacon. The sky crew stays aboard and helps your valley partner recover after a win.

## Your skills and jobs

Press **P** to see how 44 milestones connect. Start with **Grower**. Learn Leaf Kitchen with Spriglet, then compare the twin bean beds by changing just one condition. Take the nursery contract and grow two different harvests under the same light. The cottage will start packing an extra berry for you.

Open **Journal → Living collection** to trace the ideas behind a project or discovery. Each earned lesson shows which battle goals you have reached. The notebook invites you to explain the idea to your companion.

Each skill suggests something to try outside the game and a career to explore. Write a plan and observations in the field notebook. Notes stay in this browser. The jobs and levels belong to the game.

## Origins and breeding

Open **Origins** in the field. Choose Fluxi and Breezip. What could make a spark jump through air? If you discover Zaplet, try pairing it with Kindlit. Every discovery goes in your family album. Find all six to get an extra catch orb whenever you rest.

In **Breeding**, study one lesson with each parent. Try Spriglet and Cindrift, then follow the clues on the other eggs. The five hatchlings live in the garden and add power to your team’s basic attacks. Two hatchlings can even have a child of their own.

The [roadmap](https://foundation-0.github.io/edumon/roadmap/) includes an interactive preview of the living collection. Grow a sample collection to see how one idea connects plants, heat and magnets.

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

Run the rules tests and build both the browser site and the portable game.

```sh
npm test
npm run build
```

The browser tests use Chromium. Start Vite on port 5173 for journey, roadmap, skybound, flow, careers and experiments. The remaining tests default to the offline build. Set `BASE_URL` to test a hosted build.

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

## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) tests and builds pull requests. A push to `main` publishes the contents of `dist` to GitHub Pages. Set the repository’s Pages source to **GitHub Actions**. Both the game and the roadmap use relative links, so they work under the project path.

## Design

The [game design](docs/game-design.md) covers the battle rules, how to add a companion and the valley you can measure. The [science notes](docs/science.md) link each domain and each model of the valley to its sources. The intended audience is roughly age ten and up. Player testing still needs to establish whether the demonstrations help someone explain the ideas later.

The pixel art and sound effects come from code in this project. The interface uses Jersey 10, Nunito and Lucide. The build includes their licenses in the portable file and in `dist/THIRD-PARTY.txt`.
