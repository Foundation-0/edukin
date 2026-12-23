/**
 * The one line the game may say at a time, low in the middle of the screen (#notice). A small queue decides which
 * line is up and for how long, so a child always has time to read it: `createQueue` holds the rules and knows
 * nothing of the page (tests/says.test.ts), `createSays` shows them. The line shares its place on screen with the
 * tappable chips (#says in valley/index.html), which stack above it, so none of them can cover another.
 */

/**
 * Why a line is being said:
 *  - `answer`: the child touched or read something, and this is what came of it. It shows at once.
 *  - `news`: it comes by itself. It waits until the line before it has been read, and comes back if an answer cuts it
 *    off before it could be read itself.
 *  - `place`: the name of a place just walked into, or a hint. It is never worth interrupting or waiting for.
 */
export type SayKind = 'answer' | 'news' | 'place'

/** How long a nine-year-old needs to find a line and read it. */
export const readMs = (text: string) => Math.min(9000, 1400 + 330 * text.trim().split(/\s+/).length)
/** A line that has gone can be asked for again this long, milliseconds. After that it is about something past. */
export const AGAIN = 45000
/** Lines that may wait. More than this is old news: the oldest goes. */
const WAITING = 2

interface Line {
  text: string
  ms: number
  kind: SayKind
}
export interface QueueHooks {
  show(text: string): void
  hide(): void
  now(): number
  /** Runs `fn` after `ms`, and returns what calls it off. */
  after(ms: number, fn: () => void): () => void
  /** True while the line cannot be seen, because the kin is talking. Its time does not run out until `release`. */
  held?(): boolean
  /** True while the kin's question is open. Only answers to the child come up then; news waits for `release`. */
  asking?(): boolean
}

export function createQueue(h: QueueHooks) {
  let up: (Line & { at: number }) | undefined,
    waiting: Line[] = [],
    /** The last line that left the screen, and when it first did. The name of a place is not worth asking for. */
    last: { text: string; gone: number } | undefined,
    off: (() => void) | undefined
  const plan = () => {
    off?.()
    off = undefined
    if (!up || h.held?.()) return
    const read = readMs(up.text),
      // With something waiting a line goes once it has been read, otherwise it may stay as long as it was given.
      stay = waiting.length ? read : Math.max(read, up.ms)
    off = h.after(Math.max(0, up.at + stay - h.now()), () => !h.held?.() && next())
  }
  const left = () => {
    if (up && up.kind !== 'place' && up.text !== last?.text) last = { text: up.text, gone: h.now() }
  }
  const show = (line: Line) => {
    left()
    // Said anew, it is news again and not the echo of an old line.
    if (line.text === last?.text) last = undefined
    up = { ...line, at: h.now() }
    h.show(line.text)
    plan()
  }
  /** The line is done, or was tapped away: the next one, or nothing. */
  function next() {
    const line = h.asking?.() ? undefined : waiting.shift()
    if (line) return show(line)
    left()
    off?.()
    off = up = undefined
    h.hide()
  }
  return {
    say(text: string, ms = 2700, kind: SayKind = 'news') {
      waiting = waiting.filter((l) => l.text !== text)
      if (h.asking?.() && kind !== 'answer') {
        // The question has the child's eyes, and on a small screen there is no room for more over the kin.
        if (kind === 'news' && up?.text !== text) waiting.push({ text, ms, kind })
        if (waiting.length > WAITING) waiting.shift()
        return
      }
      if (up?.text === text) {
        // Said again while it is up: it stays, and its time starts over.
        up = { text, ms, kind, at: h.now() }
        return plan()
      }
      // What cannot be seen has not been read.
      const read = !up || (!h.held?.() && h.now() - up.at >= readMs(up.text))
      if (!read && kind === 'place') return
      // What waits its turn: this line, or the news on screen that an answer takes the place of too soon.
      const wait = read ? undefined : kind === 'news' ? { text, ms, kind } : up?.kind === 'news' ? up : undefined
      if (wait) waiting.push(wait)
      if (waiting.length > WAITING) waiting.shift()
      if (read || kind === 'answer') return show({ text, ms, kind })
      plan()
    },
    next,
    /** Something was said elsewhere, over the head of the kin, that may be asked for again just as a line can. */
    heard(text: string) {
      last = { text, gone: h.now() }
    },
    /**
     * The child would like to hear that again. A line that is up stays for its whole time once more, one that has just
     * gone comes back, and `text` is said whatever there was before. Nothing cuts off a kin that is talking.
     */
    again(text?: string) {
      if (h.held?.()) return
      if (up && (!text || up.text === text)) {
        up.at = h.now()
        return plan()
      }
      const line = text ?? (last && h.now() - last.gone < AGAIN ? last.text : undefined)
      if (!line) return
      const gone = last?.text === line ? last.gone : h.now()
      this.say(line, 0, 'answer')
      // However often it is asked for, it is as old as it was.
      last = { text: line, gone }
    },
    /**
     * The kin has done talking: the line that is up can be seen again, and has its whole time from now. With its
     * question open, news goes back to wait, and comes up when the question is gone.
     */
    release() {
      if (!up) return next()
      if (h.asking?.() && up.kind !== 'answer') {
        if (up.kind === 'news') waiting.unshift(up)
        return next()
      }
      up.at = h.now()
      plan()
    },
    /** Everything said or waiting to be said is forgotten: a card or a battle has the screen now. */
    clear() {
      waiting = []
      if (up) next()
      last = undefined
    },
    get text() {
      return up?.text ?? ''
    },
  }
}

const IN = [
  // From above: under it is the button, and a finger on its way there must not land on this.
  { opacity: 0, translate: '0 -8px' },
  { opacity: 1, translate: '0 0' },
]

/** The queue on the page: a line settles into place from above, and lifts away when it is done. */
export function createSays(el: HTMLElement, o: { quiet(): boolean; asked(): void; held?(): boolean; asking?(): boolean }) {
  let leaving: Animation | undefined,
    cut = false
  const empty = () => {
    leaving?.cancel()
    leaving = undefined
    el.textContent = ''
  }
  const queue = createQueue({
    now: () => performance.now(),
    held: o.held,
    asking: o.asking,
    after: (ms, fn) => {
      const id = window.setTimeout(fn, ms)
      return () => clearTimeout(id)
    },
    show(text) {
      empty()
      el.textContent = text
      if (!o.quiet()) el.animate(IN, { duration: 180, easing: 'ease-out' })
      // A question has a voice, very soft. A name or a plain line does not.
      if (text.includes('?')) o.asked()
    },
    hide() {
      if (cut || o.quiet() || !el.textContent) return empty()
      const gone = (leaving = el.animate(IN, { duration: 220, easing: 'ease-in', direction: 'reverse', fill: 'forwards' }))
      gone.onfinish = () => leaving === gone && empty()
    },
  })
  // A tap on a line puts it away, and brings up the next.
  el.addEventListener('click', () => queue.next())
  return {
    say: queue.say,
    heard: queue.heard,
    again: (text?: string) => queue.again(text),
    release: queue.release,
    /** Gone in the same moment, with nothing left waiting. */
    clear() {
      cut = true
      queue.clear()
      cut = false
      empty()
    },
    get text() {
      return queue.text
    },
  }
}
