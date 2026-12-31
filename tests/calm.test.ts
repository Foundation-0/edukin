import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  JOINED,
  LOUD_GAP,
  NEW_GAP,
  ON_MAX,
  REST_GAP,
  SETTLE,
  SKETCH_GAP,
  SKETCH_MAX,
  TENDER_GAP,
  WARM_FIRSTS,
  WINDOW,
  WINDOW_MAX,
  begin,
  end,
  freshCalm,
  freshSketches,
  mayBeNew,
  mayBegin,
  mayNotice,
  nextSketch,
  outside,
  queueSketch,
  type CalmNow,
  type Weight,
} from '../src/play/calm'
import { FIRST_ORDER } from '../src/play/firsts'
import { SHOW_GAP } from '../src/physics/shows'

// The attention budget: nothing asks a child to look while something else does, and there is quiet in between.

const now = (t: number, o: Partial<CalmNow> = {}): CalmNow => ({ t, joinedAt: 0, busy: false, asleep: false, ...o })
/** The first whole second from `from` on at which it may begin. */
function when(c: ReturnType<typeof freshCalm>, w: Weight, from: number, to = from + 1000) {
  for (let t = from; t < to; t++) if (mayBegin(c, w, now(t))) return t
  return null
}

test('the page settles first, and a friend just made has its minute', () => {
  const c = freshCalm(100)
  assert.equal(when(c, 'loud', 100), 100 + SETTLE)
  assert.equal(when(c, 'tender', 100), 100 + SETTLE)
  // A friend made at 400, long after the page opened.
  const joined = (t: number) => mayBegin(c, 'tender', now(t, { joinedAt: 400 }))
  assert.equal(joined(400 + JOINED - 1), false)
  assert.equal(joined(400 + JOINED), true)
})

test('nothing without a companion, and nothing while the child is busy or the kin is asleep', () => {
  const c = freshCalm(0)
  for (const w of ['tender', 'loud'] as const) {
    assert.equal(mayBegin(c, w, now(200)), true)
    assert.equal(mayBegin(c, w, now(200, { joinedAt: null })), false)
    assert.equal(mayBegin(c, w, now(200, { busy: true })), false)
    assert.equal(mayBegin(c, w, now(200, { asleep: true })), false)
  }
})

test('two loud things are 90 seconds apart from start to start, two tender ones two minutes', () => {
  assert.equal(LOUD_GAP, SHOW_GAP, 'the pace of the shows has not changed')
  for (const [w, gap] of [
    ['loud', LOUD_GAP],
    ['tender', TENDER_GAP],
  ] as const) {
    const c = freshCalm(0)
    begin(c, 'a', w, 100)
    end(c, 105)
    assert.equal(when(c, w, 101), 100 + gap)
  }
})

test('from the end of one to the start of the next there are 45 seconds, whatever they weigh', () => {
  const c = freshCalm(0)
  begin(c, 'show', 'loud', 100)
  assert.equal(mayBegin(c, 'tender', now(150)), false, 'one is still on')
  assert.equal(mayNotice(c, 150), false)
  end(c, 160)
  assert.equal(when(c, 'tender', 160), 160 + REST_GAP)
  assert.equal(mayNotice(c, 160 + REST_GAP - 1), false)
  assert.equal(mayNotice(c, 160 + REST_GAP), true)
  // A thought picture is not written down as a start.
  assert.equal(c.starts.length, 1)
})

test('a thing that never said it was over counts as over after 90 seconds', () => {
  const c = freshCalm(0)
  begin(c, 'lost', 'tender', 100)
  assert.equal(mayNotice(c, 100 + ON_MAX - 1), false)
  assert.equal(when(c, 'loud', 101), 100 + ON_MAX + REST_GAP)
  // Said at last, long after: it does not start the rest again.
  end(c, 100 + ON_MAX + REST_GAP)
  assert.equal(mayBegin(c, 'loud', now(100 + ON_MAX + REST_GAP)), true)
})

test('never more than five in ten minutes, a wonder from outside among them', () => {
  const c = freshCalm(0)
  const starts: number[] = []
  for (let t = 0; t < 3 * WINDOW; t++) {
    const w = (['loud', 'tender'] as const).find((w) => mayBegin(c, w, now(t)))
    if (!w) continue
    begin(c, 'x' + t, w, t)
    end(c, t + 5)
    starts.push(t)
  }
  assert.ok(starts.length > 2 * WINDOW_MAX)
  for (const s of starts) assert.ok(starts.filter((t) => t >= s && t < s + WINDOW).length <= WINDOW_MAX)

  const q = freshCalm(0)
  for (let i = 0; i < WINDOW_MAX; i++) outside(q, 100 + i)
  assert.equal(when(q, 'tender', 104), 100 + WINDOW)
})

test('something loud outside this layer starts the gaps too', () => {
  const c = freshCalm(0)
  outside(c, 300)
  assert.equal(when(c, 'tender', 300), 300 + REST_GAP)
  assert.equal(when(c, 'loud', 300), 300 + LOUD_GAP)
  assert.equal(mayNotice(c, 301), false)
})

test('one new thing at a time: ten hours of the valley between two that it offers by itself', () => {
  assert.ok(WARM_FIRSTS.length > 0)
  for (const id of WARM_FIRSTS) assert.ok(FIRST_ORDER.includes(id), id)
  assert.equal(mayBeNew({}, 0), true)
  assert.equal(mayBeNew({ 'first-puff': 1000 }, 1001), true, 'only the first times of this layer count')
  for (const id of WARM_FIRSTS) {
    assert.equal(mayBeNew({ [id]: 1000 }, 1000 + NEW_GAP - 1), false)
    assert.equal(mayBeNew({ [id]: 1000 }, 1000 + NEW_GAP), true)
  }
})

test('sketches fly one at a time, in turn, and at most three wait', () => {
  const q = freshSketches(),
    [a, b, c, d] = FIRST_ORDER,
    at = { x: 1, y: 2 }
  for (const id of [a, b, a, c, d]) queueSketch(q, id, at)
  assert.deepEqual(q.wait.map((s) => s.id), [a, b, c], 'none twice, and no fourth')
  assert.equal(q.wait.length, SKETCH_MAX)
  assert.equal(nextSketch(q, 10, true), undefined, 'not over a card')
  assert.deepEqual(nextSketch(q, 10, false), { id: a, at })
  assert.equal(nextSketch(q, 10 + SKETCH_GAP - 1, false), undefined)
  assert.equal(nextSketch(q, 10 + SKETCH_GAP, false)?.id, b)
  // There is room again for the one that found none.
  queueSketch(q, d, at)
  assert.equal(nextSketch(q, 10 + 2 * SKETCH_GAP, false)?.id, c)
  assert.equal(nextSketch(q, 10 + 3 * SKETCH_GAP, false)?.id, d)
  assert.equal(nextSketch(q, 1e6, false), undefined)
})
