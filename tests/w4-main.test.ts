import test from 'node:test'
import assert from 'node:assert/strict'
import { MAX_SIGHTINGS, SUMMIT_LINE, chipMayShow, chipText, createCardQueue, recordSighting } from '../src/main-cards'

test('a first sighting starts the list', () => {
  assert.deepEqual(recordSighting(undefined, 500), [500])
  assert.deepEqual(recordSighting([], 500), [500])
})
test('a repeat of the same minute changes nothing', () => {
  assert.deepEqual(recordSighting([100, 900], 900), [100, 900])
})
test('the first sighting survives however many follow', () => {
  let times: number[] | undefined
  for (let i = 0; i < 40; i++) times = recordSighting(times, 100 + i * 1440)
  assert.equal(times!.length, MAX_SIGHTINGS)
  assert.equal(times![0], 100)
  assert.equal(times![times!.length - 1], 100 + 39 * 1440)
  assert.ok(times!.every((t, i, a) => i === 0 || t > a[i - 1]))
})
test('an old save with a full list of recent times still gains a newer one in order', () => {
  const old = [10, 20, 30, 40, 50, 60, 70, 80]
  const next = recordSighting(old, 90)
  assert.equal(next.length, 8)
  assert.equal(next[0], 10)
  assert.equal(next[7], 90)
  assert.equal(old.length, 8, 'the input is not changed')
})
test('cards wait their turn in order and are not queued twice', () => {
  const q = createCardQueue(),
    log: string[] = []
  assert.ok(q.push('reveal:pip', () => log.push('pip')))
  assert.ok(q.push('wonder:swallows', () => log.push('swallows')))
  assert.equal(q.push('reveal:pip', () => log.push('again')), false)
  assert.equal(q.size, 2)
  q.take()!()
  q.take()!()
  assert.deepEqual(log, ['pip', 'swallows'])
  assert.equal(q.take(), undefined)
  assert.equal(q.size, 0)
})
test('a wonder chip holds back for the greeting, a busy screen and a fresh arrival', () => {
  const free = { greeting: false, quietUntil: 1000, busy: false }
  assert.equal(chipMayShow(1000, free), true)
  assert.equal(chipMayShow(999, free), false)
  assert.equal(chipMayShow(5000, { ...free, greeting: true }), false)
  assert.equal(chipMayShow(5000, { ...free, busy: true }), false)
})
test('the chip and summit words are plain and carry no em dash', () => {
  assert.equal(chipText('Swallows'), 'Swallows! Tap to read')
  assert.ok(!SUMMIT_LINE.includes('—'))
})
