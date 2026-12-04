import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

const { module: { TravelBags } } = await runnerImport('./apps/game/src/travel-bags.ts', { resolve: { tsconfigPaths: true } })
const { module: { WorldSession } } = await runnerImport('./apps/game/src/world-session.ts', { resolve: { tsconfigPaths: true } })

test('manual gates span the lane, require outward motion and reject crossings outside the sensor', () => {
  const world = new WorldSession(new TravelBags())
  assert.equal(world.room, 'camp')
  assert.deepEqual(world.bike, { room: 'camp', x: 196, y: 213, right: false })
  assert.equal(world.findExit(4038, 204, 1), 'camp.east')
  assert.equal(world.findExit(4062, 259, 142), 'camp.east')
  for (const [x, y, dx] of [[4037, 220, 1], [4063, 220, 1], [4050, 203, 1],
    [4050, 260, 1], [4050, 220, -1], [4050, 220, 0], [22, 220, -1]]) {
    assert.equal(world.findExit(x, y, dx), undefined)
  }
  assert.equal(world.depart('road.west', 'walk', 230), false)
  assert.equal(world.depart('camp.east', 'walk', 260), false)
  assert.equal(world.open('unknown', 'walk'), false)
  assert.equal(world.arrive(), undefined)
})

test('a mounted transfer commits once and arrives beyond the opposite trigger in both directions', () => {
  const world = new WorldSession(new TravelBags())
  assert.equal(world.depart('camp.east', 'ride', 217), true)
  assert.equal(world.pending.destinationRoom, 'road')
  assert.equal(world.pending.sourceId, 'camp.east')
  assert.equal(world.findExit(4050, 217, 1), undefined)
  assert.equal(world.open('road.west', 'walk', 250), false)
  assert.equal(world.depart('camp.east', 'ride', 217), false)
  assert.equal(world.room, 'camp')
  assert.equal(world.bike.room, 'camp')
  const arrival = world.arrive()
  assert.deepEqual(arrival, { x: 54, y: 217, right: true, mode: 'ride' })
  assert.deepEqual(world.bike, { room: 'road', x: 54, y: 217, right: true })
  assert.equal(world.arrive(), undefined)
  assert.equal(world.findExit(arrival.x, arrival.y, -1), undefined)
  assert.equal(world.findExit(34, arrival.y, 1), undefined)
  assert.equal(world.findExit(34, arrival.y, -1), 'road.west')
  assert.equal(world.depart('road.west', 'ride', 235), true)
  assert.deepEqual(world.arrive(), { x: 4018, y: 235, right: false, mode: 'ride' })
  assert.equal(world.findExit(4018, 235, 1), undefined)
  assert.deepEqual(world.bike, { room: 'camp', x: 4018, y: 235, right: false })
})

test('walking between rooms preserves the parked bicycle and its luggage', () => {
  const bags = new TravelBags()
  bags.open('pocket', true)
  bags.transfer('kerchief', true)
  bags.close()
  const world = new WorldSession(bags)
  const parked = { ...world.bike }
  assert.equal(world.open('road.west', 'walk'), true)
  assert.equal(world.pending.sourceId, undefined)
  assert.deepEqual(world.arrive(), { x: 54, y: 232, right: true, mode: 'walk' })
  assert.equal(world.open('camp.east', 'ride'), false)
  assert.equal(world.open('camp.east', 'walk'), true)
  world.arrive()
  assert.deepEqual(world.bike, parked)
  assert.equal(world.bags, bags)
  assert.deepEqual(world.bags.contents.pannier, ['wrench', 'kerchief'])
})
