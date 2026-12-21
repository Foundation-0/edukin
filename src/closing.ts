/**
 * How a panel goes away. The game is free the moment a panel is closed: nothing waits for this. The panel that was
 * open is moved, as it stands, to a layer of its own that no finger, key or reader can reach, and sinks out of
 * sight there while the valley brightens.
 */
export interface Leaving {
  quiet: boolean
  /** Where on the screen the panel shrinks to, if it should (the creator goes to the explorer it made). */
  toward?: { x: number; y: number }
}

let layer: HTMLElement | undefined
/** Takes away a panel still on its way out: a new one is about to open, or it has gone. */
export function gone() {
  layer?.remove()
  layer = undefined
}

export function leave(overlay: HTMLElement, o: Leaving) {
  gone()
  const panel = overlay.firstElementChild as HTMLElement | null
  if (!panel || overlay.hidden || o.quiet) return
  // Moving a node winds its scrolling parts back to the top, so where they stood is put back.
  const box = panel.getBoundingClientRect(),
    scrolled = [panel, ...panel.querySelectorAll<HTMLElement>('*')].filter((el) => el.scrollTop).map((el) => [el, el.scrollTop] as const)
  const mine = (layer = document.createElement('div'))
  mine.id = 'closing'
  mine.inert = true
  mine.setAttribute('aria-hidden', 'true')
  // It is a picture of a panel now, not one: nothing should find it by its role.
  panel.removeAttribute('role')
  mine.append(panel)
  overlay.after(mine)
  for (const [el, top] of scrolled) el.scrollTop = top
  const ms = o.toward ? 350 : 140
  const going: Keyframe[] = o.toward
    ? [
        { transform: 'none', opacity: 1 },
        { transform: 'scale(0.94)', opacity: 1, offset: 0.2 },
        {
          transform: `translate(${o.toward.x - box.left - box.width / 2}px, ${o.toward.y - box.top - box.height / 2}px) scale(0.08)`,
          opacity: 0.2,
        },
      ]
    : [
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(6px)', opacity: 0 },
      ]
  panel.animate(going, { duration: ms, easing: 'ease-in', fill: 'forwards' })
  mine.animate([{ backgroundColor: getComputedStyle(mine).backgroundColor }, { backgroundColor: 'transparent' }], { duration: ms, fill: 'forwards' })
  window.setTimeout(() => layer === mine && gone(), ms)
}
