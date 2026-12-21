// The landing page's code. It remembers which version was opened last and marks that card, and it wakes the dandelion
// clock. It never sends the player anywhere by itself, and it takes nothing from the game, so the page stays small.
import { dandelion } from './clock'

const KEY = 'edukin.version'
const cards = [...document.querySelectorAll<HTMLAnchorElement>('a.card[data-version]')]

function lastPlayed() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    // Storage is off: no card is marked.
    return null
  }
}

function mark() {
  const last = lastPlayed()
  for (const card of cards) {
    const tag = card.querySelector<HTMLElement>('.last')
    if (tag) tag.hidden = card.dataset.version !== last
  }
}

for (const card of cards)
  card.addEventListener('click', () => {
    try {
      localStorage.setItem(KEY, card.dataset.version ?? '')
    } catch {
      // Storage is off or full: the link still opens.
    }
  })

mark()
// The Back button can bring this page back just as it was left, so mark the cards again whenever it is shown.
window.addEventListener('pageshow', mark)

dandelion(
  document.querySelector<HTMLButtonElement>('.clock')!,
  document.querySelector<HTMLCanvasElement>('#sky')!,
  document.querySelector<HTMLElement>('.card.big')!,
)
