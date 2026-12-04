import type Phaser from 'phaser'
import { StateMachine, type Transitions } from '@rpg/state-machine'

type Clip = { texture: string; url: string; fps: number }
export type NpcDefinition<S extends string> = {
  name: string
  size: readonly [number, number]
  anchor: readonly [number, number]
  clips: Record<S, Clip>
  initial: NoInfer<S>
  transitions: Transitions<NoInfer<S>>
}

export function defineNpc<S extends string>(definition: NpcDefinition<S>) {
  const { clips, initial, transitions, size, anchor } = definition
  const sheets = new Map(Object.values<Clip>(clips).map(clip => [clip.texture, clip]))
  return {
    states: Object.freeze(Object.keys(clips) as S[]),
    preload(scene: Phaser.Scene) {
      for (const clip of sheets.values()) {
        if (!scene.textures.exists(clip.texture)) {
          scene.load.spritesheet(clip.texture, clip.url, { frameWidth: size[0], frameHeight: size[1] })
        }
      }
    },
    spawn(scene: Phaser.Scene, x: number, y: number, state: S = initial) {
      const machine = new StateMachine<S>(transitions, state)
      const sprite = scene.add.sprite(x, y, clips[state].texture).setName(definition.name)
        .setDisplayOrigin(...anchor).setDepth(y)
      function play(next: S) {
        if (!machine.transition(next)) return false
        const clip = clips[next]
        sprite.setState(next)
        if (clip.fps === 0) {
          sprite.anims.stop()
          sprite.setTexture(clip.texture, 0)
        } else {
          const existing = scene.anims.get(clip.texture)
          const key = existing && existing.frameRate !== clip.fps ? clip.texture + '@' + clip.fps : clip.texture
          if (!scene.anims.exists(key)) {
            scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(clip.texture),
              frameRate: clip.fps, repeat: -1 })
          }
          sprite.play(key, true)
        }
        return true
      }
      play(state)
      return { sprite, get state() { return machine.state }, play }
    },
  }
}
