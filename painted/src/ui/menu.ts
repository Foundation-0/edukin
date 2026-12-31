/**
 * What is not the valley: one round of paper with a small wheel on it (a curl of fern would look like Fernip's tail), and behind it the few things that can be set. While a finger plays it is not there at all.
 *
 *   const m = makeMenu({ who, over })      who(): the child wants to choose who it is; over(): everything from the first morning
 *   m.show()                               when the game has begun
 *
 * The lines for sound and words are put in by sound.ts and band.ts; #disc, the time of day, belongs to the page (main.ts).
 */
import { dress, label, sign } from './paper'
export function makeMenu(o: { who: () => void; over: () => void }) {
  const $ = (s: string) => document.querySelector(s) as HTMLElement, key = $('#menu'), card = $('#card'), disc = $('#disc'), root = document.documentElement; let open = false, back = 0
  const set = (v: boolean) => { if (v === open) return; open = v; key.setAttribute('aria-expanded', String(v)); key.setAttribute('aria-label', v ? 'Close the menu' : 'Menu'); card.classList.toggle('on', v); card.toggleAttribute('inert', !v); $('#card-back').hidden = !v; const i = key.querySelector('i')!; i.dataset.sign = v ? 'close' : 'settings'; i.innerHTML = sign(v ? 'close' : 'settings'); if (!v && card.contains(document.activeElement)) key.focus({ preventScroll: true }) }
  key.addEventListener('click', () => set(!open)); $('#card-back').addEventListener('pointerdown', (e) => { e.preventDefault(); set(false) }); card.toggleAttribute('inert', true)
  label($('#who'), 'child', 'My explorer'); label($('#anew'), 'start-over', 'Start over'); $('#who').addEventListener('click', () => { set(false); o.who() })
  // Sound, words, evening: each line names one thing, and its switch says whether it is so now. In the evening the paper takes the light of the evening.
  const light = () => { const low = disc.classList.contains('low'); root.classList.toggle('evening', low); label(disc, 'evening', 'Evening', low) }; new MutationObserver(light).observe(disc, { attributes: true, attributeFilter: ['class'] }); light()
  // ---------- "Start over?" is asked once more, and staying is the easy answer.
  const ask = $('#ask') as HTMLDialogElement; $('#anew').addEventListener('click', () => { set(false); ask.showModal() }); $('#ask-stay').addEventListener('click', () => ask.close()); $('#ask-over').addEventListener('click', o.over); ask.addEventListener('click', (e) => { if (e.target === ask) ask.close() })
  for (const e of [card, key, ask]) for (const n of ['keydown', 'keyup']) e.addEventListener(n, (v) => { if ((v as KeyboardEvent).key === 'Escape' && open) { set(false); key.focus() } if (e !== key || /^(Enter| |Escape)$/.test((v as KeyboardEvent).key)) v.stopPropagation() })
  // While somebody plays, only the valley is there. A moment after the last touch the button is back.
  const plays = () => { root.classList.add('plays'); clearTimeout(back) }, rests = () => { clearTimeout(back); back = window.setTimeout(() => root.classList.remove('plays'), 1500) }
  const view = $('#view'); view.addEventListener('pointerdown', plays); addEventListener('pointerup', rests); addEventListener('pointercancel', rests); addEventListener('keydown', (e) => { if (/^Arrow|^[wasd]$/.test(e.key) && !open) plays() }); addEventListener('keyup', rests); addEventListener('blur', rests)
  dress(); addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { set(false); key.focus({ preventScroll: true }) } })
  /** Open: the lines, or the question. As long as that is so the story waits (main.ts). */
  return { show: () => key.classList.add('on'), isOpen: () => open || ask.open, close: () => set(false) }
}
