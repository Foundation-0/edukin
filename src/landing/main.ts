// The landing page's code: it wakes the dandelion clock. It never sends the player anywhere by itself, and it takes
// nothing from the game, so the page stays small.
import { dandelion } from './clock'

dandelion(
  document.querySelector<HTMLButtonElement>('.clock')!,
  document.querySelector<HTMLCanvasElement>('#sky')!,
  document.querySelector<HTMLElement>('.card.big')!,
)
