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
  litAtlas?: string
  cameraAreas?: CameraArea[]
  cameraAttractors?: CameraAttractor[]
  props: RoomProp[]
  blockers: Rect[]
  spawn: Point
  bike: Point
}

/** Place the baked ground and foot-sorted scenery identically in both apps. */
export function drawRoom(scene: Phaser.Scene, room: Room, id: string,
  onProp?: (image: Phaser.GameObjects.Image, index: number) => void) {
  const ground = scene.add.image(0, 0, id + '/' + room.ground).setOrigin(0).setDepth(-10000)
  for (const [index, prop] of room.props.entries()) {
    const atlas = id + '/' + room.litAtlas
    const frame = prop.texture + '@' + prop.x + ',' + prop.y
    const lit = room.litAtlas && scene.textures.get(atlas).has(frame)
    const image = scene.add.image(prop.x, prop.y, lit ? atlas : id + '/' + prop.texture, lit ? frame : undefined).setName(prop.texture)
      .setDisplayOrigin(prop.anchorX, prop.anchorY).setDepth(prop.depth ?? prop.y)
    onProp?.(image, index)
  }
  return ground
}
