import assert from 'node:assert/strict'
import test from 'node:test'
import { AGAIN, createQueue, readMs } from '../src/says'

/** A queue with a clock the test turns by hand. */
function stage(held?: () => boolean, asking?: () => boolean) {
  let t = 0,
    due: { at: number; fn: () => void } | undefined
  const seen: string[] = []
  const q = createQueue({
    show: (text) => void seen.push(`${t} ${text}`),
    hide: () => void seen.push(`${t} -`),
    now: () => t,
    held,
    asking,
    after(ms, fn) {
      const mine = (due = { at: t + ms, fn })
      return () => {
        if (due === mine) due = undefined
      }
    },
  })
  return {
    q,
    seen,
    to(end: number) {
      while (due && due.at <= end) {
        const now = due
        due = undefined
        t = now.at
        now.fn()
      }
      t = end
    },
  }
}

test('while the question of the kin is open only answers come up, and news waits until it is gone', () => {
  let open = false
  const s = stage(undefined, () => open)
  s.q.say('A page is new.', 6000)
  s.to(300)
  open = true
  s.q.release()
  assert.deepEqual(s.seen, ['0 A page is new.', '300 -'], 'news that was up goes back to wait')
  s.q.say('Old Mill', 2700, 'place')
  s.q.say('The stones are out.', 6000)
  assert.equal(s.q.text, '')
  s.q.say('Oak bark is rough.', 2700, 'answer')
  assert.equal(s.q.text, 'Oak bark is rough.')
  s.to(20000)
  assert.equal(s.q.text, '')
  open = false
  s.q.release()
  assert.equal(s.q.text, 'A page is new.')
  s.to(24000)
  assert.equal(s.q.text, 'The stones are out.')
  s.to(60000)
  assert.equal(s.seen.some((l) => l.includes('Old Mill')), false, 'a place name is not worth waiting for')
})

const LONG = 'The needle shakes by a dark, heavy boulder. Is something in it pulling? Walk round it and watch the needle.'

test('the time to read a line grows with its words, up to nine seconds', () => {
  assert.equal(readMs('Old Mill'), 1400 + 660)
  assert.equal(readMs(LONG), 1400 + 330 * 20)
  assert.equal(readMs(LONG + LONG), 9000)
})

test('a long question is not snatched away by news, nor by a place name', () => {
  const s = stage()
  s.q.say(LONG, 7000, 'answer')
  s.to(1000)
  s.q.say('Frost is forming by the pond.')
  s.q.say('Old Mill', 2500, 'place')
  s.to(readMs(LONG) - 1)
  assert.deepEqual(s.seen, ['0 ' + LONG])
  s.to(readMs(LONG))
  assert.equal(s.q.text, 'Frost is forming by the pond.')
  s.to(30000)
  assert.equal(s.seen.length, 3, 'the place name was dropped, not kept for later')
  assert.match(s.seen[2], / -$/)
})

test('what the child asked for shows at once, and news that was waiting still gets its turn', () => {
  const s = stage()
  s.q.say('One old line.')
  s.q.say('Two old line.')
  s.q.say(LONG, 7000, 'answer')
  assert.equal(s.q.text, LONG)
  s.q.next()
  assert.equal(s.q.text, 'Two old line.')
})

test('news cut off by an answer before it could be read comes back once the answer has been read', () => {
  const s = stage(),
    SAVE = 'Your last visit could not be opened. This is your valley from the visit before.'
  s.q.say(SAVE, 9000)
  s.to(700)
  s.q.say('Oak bark.', 2700, 'answer')
  assert.equal(s.q.text, 'Oak bark.')
  // Tapping about goes on: an answer cut off by the next one is not wanted back.
  s.to(1000)
  s.q.say('Birch bark.', 2700, 'answer')
  s.to(1000 + readMs('Birch bark.'))
  assert.equal(s.q.text, SAVE)
  s.to(60000)
  assert.deepEqual(s.seen.map((x) => x.replace(/^\d+ /, '')), [SAVE, 'Oak bark.', 'Birch bark.', SAVE, '-'])
})

test('news that has been read, or tapped away, and a place name do not come back', () => {
  const s = stage()
  s.q.say('Old Mill', 9000)
  s.to(readMs('Old Mill'))
  s.q.say('Oak bark.', 2700, 'answer')
  s.to(20000)
  s.q.say('A bell rings.')
  s.q.next()
  s.q.say('Willow Banks', 2500, 'place')
  s.q.say('Oak bark.', 2700, 'answer')
  s.to(60000)
  assert.deepEqual(s.seen.map((x) => x.replace(/^\d+ /, '')), ['Old Mill', 'Oak bark.', '-', 'A bell rings.', '-', 'Willow Banks', 'Oak bark.', '-'])
})

test('unread news that comes back takes the place of older news, never of two lines', () => {
  const s = stage()
  s.q.say('One')
  s.q.say('Two')
  s.q.say('Three')
  s.q.say('Oak bark.', 2700, 'answer')
  const next = () => (s.q.next(), s.q.text)
  assert.deepEqual([next(), next(), next()], ['Three', 'One', ''])
})

test('a line stays as long as it was given when nothing waits, and never less than it takes to read', () => {
  const s = stage()
  s.q.say('Old Mill', 6000)
  s.to(5999)
  assert.equal(s.q.text, 'Old Mill')
  s.to(6000)
  assert.equal(s.q.text, '')
  s.q.say(LONG, 100)
  s.to(6000 + readMs(LONG) - 1)
  assert.equal(s.q.text, LONG)
})

test('news that comes when the line has already been read does not wait', () => {
  const s = stage()
  s.q.say('Old Mill', 9000)
  s.to(3000)
  s.q.say('A bell rings.')
  assert.equal(s.q.text, 'A bell rings.')
})

test('repeats are not queued, two may wait at most, and clearing forgets them all', () => {
  const s = stage()
  s.q.say('a')
  for (const x of ['b', 'b', 'c', 'd', 'a']) s.q.say(x)
  s.q.next()
  assert.equal(s.q.text, 'c', 'the oldest waiting line made room')
  s.q.next()
  assert.equal(s.q.text, 'd')
  s.q.say('e')
  s.q.clear()
  assert.equal(s.q.text, '')
  s.to(60000)
  assert.equal(s.q.text, '')
})

test('a line said while the kin talks waits unseen, and has its whole time once the kin is done', () => {
  let talking = true
  const { q, seen, to } = stage(() => talking),
    line = 'The flag hangs straight down.'
  q.say(line, 5000, 'answer')
  to(20000)
  assert.equal(q.text, line, 'its time does not run out while nobody can see it')
  talking = false
  q.release()
  to(20000 + Math.max(5000, readMs(line)) - 1)
  assert.equal(q.text, line)
  to(20000 + Math.max(5000, readMs(line)))
  assert.equal(q.text, '')
  assert.equal(seen.length, 2)
  // Unseen is unread: a place walked into does not push it out, and news waits its turn.
  talking = true
  q.say(line, 5000, 'answer')
  to(25500)
  q.say('Willow Banks', 2000, 'place')
  q.say('Frost is forming.', 2000, 'news')
  assert.equal(q.text, line)
  talking = false
  q.release()
  to(25500 + readMs(line))
  assert.equal(q.text, 'Frost is forming.')
  to(35000)
  assert.equal(q.text, '')
  // One that was up when the kin began to talk is kept as well.
  q.say(line, 5000, 'answer')
  to(36000)
  talking = true
  to(50000)
  assert.equal(q.text, line)
  talking = false
  q.release()
  to(70000)
  assert.equal(q.text, '')
})

test('what the kin said comes back for a child who asks, and only while it is about something just past', () => {
  const s = stage()
  s.q.again()
  assert.deepEqual(s.seen, [], 'nothing has been said yet')
  s.q.heard(LONG)
  s.to(8800)
  s.q.again()
  assert.equal(s.q.text, LONG)
  // Asked again while it is up, it stays for its whole time once more.
  s.to(12000)
  s.q.again()
  s.to(12000 + readMs(LONG) - 10)
  assert.equal(s.q.text, LONG)
  s.to(12000 + readMs(LONG) + 10)
  assert.equal(s.q.text, '')
  // However often it is asked for, it is as old as it was.
  s.to(AGAIN + 10)
  s.q.again()
  assert.equal(s.q.text, '')
})

test('a line of the page that has gone is past: a stroke of the kin does not bring it back, nor does it push out what the kin said', () => {
  const s = stage()
  s.q.say('It is fast asleep. What would wake an airship?', 0, 'answer')
  // While it is up a stroke lets it stay.
  s.to(1000)
  s.q.again()
  assert.match(s.q.text, /airship/)
  s.to(20000)
  s.q.again()
  assert.equal(s.q.text, '', 'the kin is no airship')
  s.q.heard('Pip: It landed 9 steps away.')
  s.q.say('Good morning. It is 7:00.', 0)
  s.to(30000)
  s.q.say('Old Mill', 2500, 'place')
  s.to(40000)
  s.q.again()
  assert.equal(s.q.text, 'Pip: It landed 9 steps away.')
})

test('what the kin said can be asked for again, but nothing cuts it off, and a card ends it', () => {
  let talking = true
  const s = stage(() => talking)
  s.q.heard('Pip: It landed 9 steps away.')
  s.q.again()
  assert.equal(s.q.text, '', 'it is still saying so')
  talking = false
  s.q.release()
  s.q.again()
  assert.equal(s.q.text, 'Pip: It landed 9 steps away.')
  s.q.clear()
  s.q.again()
  assert.equal(s.q.text, '', 'another card has had the screen since')
})

test('news that is asked for again does not push out the news that waits', () => {
  const s = stage()
  s.q.say('A page is new.', 0)
  s.to(100)
  s.q.say('The stones are out.', 0)
  s.q.again()
  s.to(100 + readMs('A page is new.') + 10)
  assert.equal(s.q.text, 'The stones are out.')
  s.q.again('Pip: Look!')
  assert.equal(s.q.text, 'Pip: Look!')
  s.to(100000)
  assert.equal(s.seen.filter((l) => l.includes('The stones are out.')).length, 2, 'cut off before it was read, it came back')
})
