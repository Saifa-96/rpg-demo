import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

const { module: { onParkingShoulder, TravelBags } } = await runnerImport('./apps/game/src/travel-bags.ts', { resolve: { tsconfigPaths: true } })

test('bags retain contents with their owner and heavy tools stay on the bike', () => {
  const bags = new TravelBags()
  assert.equal(bags.open('pannier', false), false)
  assert.ok(bags.open('pocket', false))
  assert.equal(bags.transfer('kerchief', false), false)
  assert.ok(bags.transfer('kerchief', true))
  assert.equal(bags.close(), 'pocket')
  assert.ok(bags.open('pannier', true))
  assert.deepEqual(bags.contents.pannier, ['wrench', 'kerchief'])
  assert.equal(bags.transfer('wrench', true), false)
  assert.ok(bags.transfer('kerchief', true))
  assert.deepEqual(bags.contents.pocket, ['kerchief'])
})

test('parking accepts an area along the upper shoulder and excludes the through road', () => {
  for (const x of [635, 690, 817]) {
    assert.ok(onParkingShoulder(x, 183))
    assert.ok(onParkingShoulder(x, 203))
    assert.equal(onParkingShoulder(x, 182), false)
    assert.equal(onParkingShoulder(x, 213), false)
    assert.equal(onParkingShoulder(x, 250), false)
  }
  assert.equal(onParkingShoulder(634, 193), false)
  assert.equal(onParkingShoulder(818, 193), false)
})
