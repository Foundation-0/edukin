# Edumon

[Play Edumon](https://foundation-0.github.io/edumon/) · [Try Origins](https://foundation-0.github.io/edumon/#origins) · [Breed companions](https://foundation-0.github.io/edumon/#breeding) · [Explore the roadmap](https://foundation-0.github.io/edumon/roadmap/)

Edumon is an educational monster battler. Explore Sunleaf Valley with Spriglet, a fox with leaves for ears. Catch wild companions, try their science experiments and use what you learn in battle.

For offline play, download [Edumon.html](https://foundation-0.github.io/edumon/Edumon.html) and open it in a browser. The file contains the game, art, sound and fonts. The roadmap needs a connection.

Saves stay in the current browser profile. Switching from the development server to the file, moving the file, clearing storage or changing browsers can start a separate save.

## First encounter

Click the orange creature with the exclamation mark. In battle, choose **Learn Sun Sip**. Try the plant experiment, make a prediction, then use the new move twice. The catch button will show 100%. Finish Spriglet’s other two lessons to see it evolve.

| Control | Action |
| --- | --- |
| Tap or click | Walk to a spot or interact with a creature, cottage or sign |
| Arrow keys or WASD | Walk |
| E or Space | Interact nearby |
| T, B, J, F, M | Open team, bag, journal, fieldwork or map |
| O, G | Open Origins or the Breeding Garden |
| Escape | Close a panel or open settings in the field |
| 1 to 4, L, C, B, T | Choose a move, learn, catch, use a berry or switch in battle |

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

The browser tests use Chromium. The journey and roadmap tests use the local server. The others use the offline build. Set `BASE_URL` to test a hosted build.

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
```

## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) tests and builds pull requests. A push to `main` publishes the contents of `dist` to GitHub Pages. Set the repository’s Pages source to **GitHub Actions**. Both the game and the roadmap use relative links, so they work under the project path.

## Design

The [game design](docs/game-design.md) covers the battle rules and how to add a companion. The [science notes](docs/science.md) link each domain to its sources. The intended audience is roughly age ten and up. Player testing still needs to establish whether the demonstrations help someone explain the ideas later.

The pixel art and sound effects come from code in this project. The interface uses Jersey 10, Nunito and Lucide. The build includes their licenses in the portable file and in `dist/THIRD-PARTY.txt`.
