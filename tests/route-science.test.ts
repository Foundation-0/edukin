import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ids } from '../src/game'
import { lessons } from '../src/lessons'
import { scienceRoute } from '../src/route-science'

test('battle routes cycle through learned lessons starting with the newest', () => {
  for (const id of ids) {
    assert.equal(scienceRoute(id, 0, 1), null)
    const learned = new Set<string>()
    for (let mastery = 1; mastery <= lessons[id].length; mastery++) {
      const newest = scienceRoute(id, mastery, 1)!
      learned.add(newest.goal)
      assert.equal(learned.size, mastery, id)
      for (let turn = 1; turn <= mastery; turn++)
        assert.deepEqual(scienceRoute(id, mastery, turn), scienceRoute(id, mastery - turn + 1, 1))
    }
  }
})

test('each objective has one bonus on either side and consistent mobile feedback', () => {
  for (const id of ids) {
    const count = lessons[id].length
    for (let turn = 1; turn <= count; turn++) {
      const route = scienceRoute(id, count, turn)!
      const inverse = scienceRoute(id, count, turn + count)!
      assert.notEqual(route.goal, inverse.goal)
      assert.notEqual(route.paths[0].label, route.paths[1].label)
      assert.deepEqual(
        inverse.paths,
        route.paths.map((path) => ({ ...path, bonus: !path.bonus })),
      )
      for (const [round, current] of [route, inverse].entries()) {
        assert.ok(current.goal.length && current.goal.length < 42, current.goal)
        assert.equal(current.paths.filter((path) => path.bonus).length, 1)
        for (const { label, feedback } of current.paths) {
          assert.ok(label.length && label.length <= 12, label)
          assert.ok(feedback.length && feedback.length < 44, feedback)
        }
        const swapped = scienceRoute(id, count, turn + (round + 2) * count)!
        assert.deepEqual(swapped, { goal: current.goal, paths: [...current.paths].reverse() })
      }
    }
  }
})

test('first encounter rewards the outcome taught in each lesson', () => {
  const expected = {
    pip: ['Sun', 'Vary light', 'Add CO₂'],
    ember: ['Metal', 'Ceiling', 'Sunlight'],
    dew: ['Warm it', 'Cold lid', 'Stone'],
    volt: ['Close loop', 'Steel clip', '12 turns'],
    stone: ['Cool lava', 'Pack + bind', 'Heat + press'],
    luna: ['Peak', 'Fast jet', '−38 µs'],
  }
  for (const id of ids)
    for (const [index, label] of expected[id].entries()) {
      const route = scienceRoute(id, index + 1, 1)!
      assert.equal(route.paths.find((path) => path.bonus)?.label, label, lessons[id][index].title)
    }
})
