import test from 'node:test'
import assert from 'node:assert/strict'
import { RoomCamera } from '../packages/camera/src/index.ts'

// Observe the world-space center handed to Phaser before it interpolates and renders.
function camera() {
  return {
    displayWidth: 200, displayHeight: 100, zoom: 1, midPoint: { x: 0, y: 0 },
    setBounds(x, y, width, height) { this.bounds = { x, y, width, height } },
    startFollow(target) { this.target = target },
    setLerp(x, y) { this.lerp = { x, y } },
    centerOn(x, y) { this.midPoint = { x, y } },
  }
}

test('centers a narrow axis and recomputes visible margins on zoom', () => {
  const cam = camera()
  const room = { x: 50, y: -20, width: 100, height: 300 }
  const framing = new RoomCamera(cam, room, { x: 50, y: 275 })
  assert.deepEqual(cam.bounds, { x: 0, y: -20, width: 200, height: 300 })
  assert.deepEqual(cam.target, { x: 100, y: 230 })
  cam.displayWidth = 50
  cam.displayHeight = 25
  cam.zoom = 4
  framing.update()
  assert.deepEqual(cam.bounds, room)
  assert.deepEqual(cam.target, { x: 75, y: 267.5 })
})

test('an independent selector debounces overlaps and maps focus inside the chosen area', () => {
  const cam = camera()
  const room = { x: 0, y: 0, width: 1200, height: 500 }
  const player = { x: 50, y: 150 }
  const framing = new RoomCamera(cam, room, player, [
    { bounds: room },
    { bounds: { x: 200, y: 50, width: 600, height: 200 }, trigger: { x: 100, y: 100, width: 200, height: 100 }, priority: 2, mode: 'mapping' },
  ])
  const originalTarget = cam.target
  framing.setFocus({ x: 250, y: 175 }, player)
  player.x = 200
  framing.update()
  framing.update()
  assert.deepEqual(cam.target, { x: 250, y: 175 })
  player.x = 50
  framing.update()
  player.x = 200
  for (let frame = 0; frame < 3; frame++) framing.update()
  assert.deepEqual(cam.target, { x: 650, y: 200 })
  assert.equal(cam.target, originalTarget)
  assert.deepEqual(cam.midPoint, { x: 100, y: 150 })
  framing.setFocus(player, player, true)
  assert.deepEqual(cam.midPoint, { x: 500, y: 150 })
})

test('nearby landmarks bias the frame and release it gradually; dialogue and axis locks compose', () => {
  const cam = camera()
  const player = { x: 400, y: 200 }
  const framing = new RoomCamera(cam, { x: 0, y: 0, width: 1000, height: 500 }, player, [],
    [{ x: 500, y: 200, innerRadius: 100, outerRadius: 150, weight: 1 }])
  assert.equal(cam.target.x, 415)
  player.x = 200
  framing.talker = { x: 400, y: 300 }
  framing.travelX = 'increasing'
  framing.update()
  assert.equal(cam.target.x, 229.45)
  assert.equal(cam.target.y, 210)
  assert.equal(cam.lerp.x, 0)
  assert.ok(Math.abs(cam.lerp.y - 0.1) < 1e-10)
  framing.inCutscene = true
  framing.cutsceneTrackingSpeed = 0.55
  framing.update()
  assert.equal(cam.lerp.x, 0)
  assert.ok(Math.abs(cam.lerp.y - 0.1 * 0.55) < 1e-10)
})

test('a 100 ms camera frame closes the same gap as six 60 Hz frames', () => {
  const cam = camera()
  const framing = new RoomCamera(cam, { x: 0, y: 0, width: 1200, height: 400 }, { x: 400, y: 200 })
  framing.update(false, 100)
  assert.ok(Math.abs((1 - cam.lerp.x) - 0.9 ** 6) < 1e-10)
})
