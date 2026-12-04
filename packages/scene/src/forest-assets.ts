import type Phaser from 'phaser'
import type { Room } from './index'

const root = import.meta.env.ART_GLOB_ROOT + 'scenes/forest/'
const urls = import.meta.glob<string>([
  '@art/scenes/forest/*/{scene.json,ground.png,shade.png,lit-objects.json,lit-objects.png}',
  '@art/scenes/forest/props/*.png',
], { eager: true, query: '?url', import: 'default' })

function asset(path: string) {
  const url = urls[root + path]
  if (!url) throw new Error('找不到林缘房间素材 ' + path)
  return url
}

export function loadForestRoom(scene: Phaser.Scene, id: string, directory: string) {
  const key = 'room-' + id
  const loadImages = (room: Room) => {
    if (room.litAtlas && !scene.textures.exists(id + '/' + room.litAtlas)) {
      const path = directory + '/' + room.litAtlas
      scene.load.atlas(id + '/' + room.litAtlas, asset(path + '.png'), asset(path + '.json'))
    }
    const names = new Set([room.ground, ...room.props.map(prop => prop.texture)])
    if (room.shade) names.add(room.shade)
    for (const name of names) {
      const texture = id + '/' + name
      if (scene.textures.exists(texture)) continue
      const folder = name === room.ground || name === room.shade ? directory : 'props'
      scene.load.image(texture, asset(folder + '/' + name))
    }
  }
  if (scene.cache.json.exists(key)) loadImages(scene.cache.json.get(key))
  else {
    scene.load.once('filecomplete-json-' + key, (_key: string, _type: string, room: Room) => loadImages(room))
    scene.load.json(key, asset(directory + '/scene.json'))
  }
}
