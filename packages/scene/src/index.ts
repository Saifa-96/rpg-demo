import type Phaser from 'phaser'

import type { CameraArea, CameraAttractor, Point, Rect } from '@rpg/camera'
export type { CameraArea, CameraAttractor, Point, Rect } from '@rpg/camera'

export interface RoomProp extends Point {
  name?: string
  texture: string
  anchorX: number
  anchorY: number
  depth?: number
}

export interface Room {
  ground: string
  shade?: string
  cameraAreas?: CameraArea[]
  cameraAttractors?: CameraAttractor[]
  props: RoomProp[]
  blockers: Rect[]
  spawn: Point
  bike: Point
}

/** Place the baked ground and foot-sorted scenery identically in both apps. */
export function drawRoom(scene: Phaser.Scene, room: Room, id: string) {
  const ground = scene.add.image(0, 0, id + '/' + room.ground).setOrigin(0).setDepth(-10000)
  for (const prop of room.props) {
    scene.add.image(prop.x, prop.y, id + '/' + prop.texture).setName(prop.texture)
      .setDisplayOrigin(prop.anchorX, prop.anchorY).setDepth(prop.depth ?? prop.y)
  }
  return ground
}
