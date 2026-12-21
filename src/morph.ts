/**
 * Redraws a part of the page by changing only what differs. The HUD is drawn from one string of HTML, often: when
 * the prompt changes, when a new piece arrives, when the place has a new name. Replacing every node each time threw
 * away the keyboard's place, and a click whose button was swapped between press and release. Here a button that is
 * still wanted stays the same button.
 *
 * Two elements are the same when their tag and their key are: `data-do`, or the id, or the first class. Pictures the
 * game paints (a canvas) and anything marked `data-own` belong to someone else, and their insides are left alone.
 */
const keyOf = (n: Node) =>
  n instanceof Element ? n.getAttribute('data-do') ?? (n.id || (n.getAttribute('class') ?? '').split(' ')[0]) : ''
const same = (a: Node, b: Node) => a.nodeName === b.nodeName && keyOf(a) === keyOf(b)

export function morph(root: Element, html: string) {
  const want = document.createElement('template')
  want.innerHTML = html
  match(root, want.content)
}

function match(from: Node, to: Node) {
  let at = from.firstChild
  for (const next of [...to.childNodes]) {
    let have = at
    // Words between buttons are matched only where they stand: looking further on for some would skip a button.
    while (have && !same(have, next)) have = next instanceof Element ? have.nextSibling : null
    if (!have) {
      from.insertBefore(next, at)
      continue
    }
    while (at !== have) {
      const gone: ChildNode = at!
      at = gone.nextSibling
      gone.remove()
    }
    at = have.nextSibling
    settle(have, next)
  }
  while (at) {
    const gone: ChildNode = at
    at = gone.nextSibling
    gone.remove()
  }
}

function settle(have: Node, next: Node) {
  if (!(have instanceof Element && next instanceof Element)) {
    if (have.nodeValue !== next.nodeValue) have.nodeValue = next.nodeValue
    return
  }
  if (have.nodeName === 'CANVAS') return
  for (const { name } of [...have.attributes]) if (!next.hasAttribute(name)) have.removeAttribute(name)
  for (const { name, value } of next.attributes) if (have.getAttribute(name) !== value) have.setAttribute(name, value)
  if (!have.hasAttribute('data-own')) match(have, next)
}
