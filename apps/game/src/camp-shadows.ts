import Phaser from 'phaser'

import daylight from '@art/scenes/forest/camp/daylight.json' with { type: 'json' }

const { sun, castFrame, maxGroundAlpha } = daylight

type Caster = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite

/** Actors change pose and location. Intersect each projected frame with the
 * room's remaining direct light so a wheel can straddle the forest shadow. */
export function attachCampShadows(scene: Phaser.Scene, atlasKey: string, shade: string) {
  const atlas = scene.textures.get(atlasKey)
  const ground = scene.textures.get(shade).getSourceImage() as HTMLImageElement
  const occlusion = document.createElement('canvas')
  occlusion.width = ground.width
  occlusion.height = ground.height
  const mask = occlusion.getContext('2d')
  if (!mask) throw Error('Unable to read the ground lighting mask')
  mask.drawImage(ground, 0, 0)
  const pixels = mask.getImageData(0, 0, ground.width, ground.height)
  for (let i = 3; i < pixels.data.length; i += 4) {
    pixels.data[i] = Math.min(255, Math.round(255 * pixels.data[i] / maxGroundAlpha))
  }
  mask.putImageData(pixels, 0, 0)
  function frame(actor: Caster) {
    return actor.texture.key + '/' + (actor.frame.name === '__BASE' ? 0 : actor.frame.name) + (actor.flipX ? '-flip' : '')
  }
  const casts = scene.children.list.flatMap((actor, index) => {
    if (!(actor instanceof Phaser.GameObjects.Image || actor instanceof Phaser.GameObjects.Sprite)) return []
    const key = frame(actor)
    if (!atlas.has(key)) return []
    const source = atlas.get(key)
    const canvas = scene.textures.createCanvas(atlasKey + '/' + index, source.width, source.height)
    if (!canvas) throw Error('Unable to allocate an actor shadow')
    const shadow = scene.add.image(actor.x, actor.y, canvas.key)
      .setDisplayOrigin(castFrame.anchorX, castFrame.anchorY).setDepth(-2).setName('cast/' + actor.name)
    return [{ actor, shadow, canvas, last: '', perch: actor.texture.key === 'sparrow' ? actor.y + 72 : undefined }]
  })
  function update() {
    for (const cast of casts) {
      const { actor, shadow, canvas, perch } = cast
      shadow.setVisible(actor.visible && actor.active)
      if (!shadow.visible) continue
      const name = frame(actor)
      const lift = perch === undefined ? 0 : Math.max(0, perch - actor.y)
      const x = Math.round(actor.x + sun.run * lift), y = Math.round(actor.y + (1 + sun.drop) * lift)
      if (cast.last === name && x === shadow.x && y === shadow.y) continue
      cast.last = name
      shadow.setPosition(x, y)
      const source = atlas.get(name)
      const ctx = canvas.context
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(source.source.image as HTMLImageElement, source.cutX, source.cutY, source.cutWidth, source.cutHeight,
        0, 0, canvas.width, canvas.height)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.drawImage(occlusion, castFrame.anchorX - x, castFrame.anchorY - y)
      ctx.globalCompositeOperation = 'source-over'
      canvas.refresh()
    }
  }
  update()
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, update)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, update)
    for (const { shadow, canvas } of casts) {
      shadow.destroy()
      scene.textures.remove(canvas.key)
    }
  })
}
