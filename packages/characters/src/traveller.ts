import type Phaser from 'phaser'
import { StateMachine, type Transitions } from '@rpg/state-machine'
import movementUrl from '@art/actors/traveller/traveller.png?url'
import clipsUrl from '@art/actors/traveller/traveller.json?url'
import packUrl from '@art/actors/traveller/pocket/pack.png?url'
import poses from '@art/actors/traveller/story/poses.json'

const directions = ['right', 'down', 'left', 'up'] as const
export type Facing = typeof directions[number]
export type Pose = keyof typeof poses.clips
type State = 'idle' | 'walk' | 'pack' | Pose
const transitions: Transitions<State> = {
  idle: ['walk', 'pack', 'nap', 'pannier', 'mount', 'ride'],
  walk: ['idle', 'pack', 'pannier', 'mount'],
  pack: ['idle'], nap: ['wake'], wake: ['wipe'], wipe: ['idle'],
  pannier: ['idle'], mount: ['ride'], ride: ['stop'], stop: ['idle'],
}

const poseFolder = import.meta.env.ART_GLOB_ROOT + 'actors/traveller/story/'
const poseUrls = import.meta.glob<string>('@art/actors/traveller/story/*.png', {
  eager: true, query: '?url', import: 'default',
})
const storyClips = Object.entries(poses.clips)
function variants(name: string, bike: boolean) { return bike ? [name, name + '-right'] : [name] }

type MovementClip = { frames: number[]; fps: number; durationsMs: number[] }

export const traveller = {
  states: Object.freeze(Object.keys(transitions) as State[]),
  preload(scene: Phaser.Scene, options: { story?: boolean } = {}) {
    const cell = { frameWidth: 33, frameHeight: 59 }
    if (!scene.textures.exists('rider')) scene.load.spritesheet('rider', movementUrl, cell)
    if (!scene.cache.json.exists('traveller-clips')) scene.load.json('traveller-clips', clipsUrl)
    if (!options.story) return
    if (!scene.textures.exists('traveller-pack')) scene.load.spritesheet('traveller-pack', packUrl, cell)
    for (const [name, clip] of storyClips) {
      for (const key of variants(name, clip.bike)) {
        if (!scene.textures.exists(key)) {
          scene.load.spritesheet(key, poseUrls[poseFolder + key + '.png'], { frameWidth: 96, frameHeight: 80 })
        }
      }
    }
  },

  spawn(scene: Phaser.Scene, x: number, y: number, facing: Facing = 'right') {
    const machine = new StateMachine(transitions, 'idle')
    const sprite = scene.physics.add.sprite(x, y, 'rider').setName('player').setDepth(y)
      .setDisplayOrigin(16, 54).setBodySize(12, 6, false).setOffset(10, 51).setCollideWorldBounds(true)
    const { clips }: { clips: Record<string, MovementClip> } = scene.cache.json.get('traveller-clips')
    for (const [key, clip] of Object.entries(clips)) {
      sprite.anims.create({
        key, frames: clip.frames.map((frame, i) => ({ key: 'rider', frame, duration: clip.durationsMs[i] })),
        frameRate: clip.fps, repeat: -1,
      })
    }
    function move(state: 'walk' | 'idle', direction: Facing) {
      if (!machine.transition(state)) return false
      sprite.setState(state).play(state + '-' + direction, true)
      return true
    }
    move('idle', facing)

    function attachPerformance() {
      const pose = scene.add.sprite(x, y, 'nap').setName('story-pose').setVisible(false)
      for (const [row, direction] of directions.entries()) {
        sprite.anims.create({
          key: 'pack-' + direction,
          frames: poses.pocketHoldMs.map((duration, column) => ({
            key: 'traveller-pack', frame: row * poses.pocketHoldMs.length + column, duration,
          })),
          frameRate: 10,
        })
      }
      for (const [name, clip] of storyClips) {
        for (const key of variants(name, clip.bike)) {
          pose.anims.create({
            key, frames: clip.frames.map(({ ms }, frame) => ({ key, frame, duration: ms })),
            frameRate: 10, repeat: clip.loop ? -1 : 0,
          })
        }
      }
      return {
        sprite: pose,
        pack(direction: Facing, onComplete: () => void) {
          if (!machine.transition('pack')) return false
          const key = 'pack-' + direction
          sprite.once('animationcomplete-' + key, onComplete)
          sprite.setState('pack').play(key)
          return true
        },
        play(action: Pose, right: boolean) {
          if (!machine.transition(action)) return false
          const bike = poses.clips[action].bike
          const key = bike && right ? action + '-right' : action
          pose.setState(action).play(key, true).setDisplayOrigin(bike ? (right ? 51 : 45) : 46, 69)
          return true
        },
      }
    }
    let performance: ReturnType<typeof attachPerformance> | undefined
    return {
      sprite, get state() { return machine.state }, move,
      createPerformance() {
        performance ??= attachPerformance()
        return performance
      },
    }
  },
  usesBicycle(action: Pose) { return poses.clips[action].bike },
}
export type Traveller = ReturnType<typeof traveller.spawn>
