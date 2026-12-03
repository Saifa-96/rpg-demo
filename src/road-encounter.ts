import Phaser from 'phaser'
import type { FirstAct } from './first-act'
import type { RoomCamera } from './room-camera'
import type { RoomDirector } from './room-director'

import { artUrl } from './art'

const dogClips = [
  ['dog-walk-left', 6], ['dog-run-right', 11.63], ['dog-feed', 5],
  ['stray-feed-umber', 5], ['stray-feed-slate', 5],
] as const

export function loadEncounter(scene: Phaser.Scene) {
  for (const [key] of dogClips) scene.load.spritesheet(key, artUrl('actors/roadside/' + key + '.png'), { frameWidth: 64, frameHeight: 48 })
  scene.load.image('roadside-body', artUrl('actors/roadside/roadside-body.png'))
  for (const key of ['road-theme', 'paw-gravel', 'wheel-gravel']) scene.load.audio(key, artUrl('audio/forest/' + key + '.wav'))
}

type Actor = Phaser.GameObjects.Sprite
type Player = Phaser.Physics.Arcade.Sprite
const victim = { x: 2770, y: 187 }
const laneY = 232
const trailingY = 258

/** Shots 04–08 use the same actors and live room camera throughout. */
export class RoadEncounter {
  private readonly dog: Actor
  private following = false
  private pedalling = 0
  private lastPaw = 0
  private stage: 'waiting' | 'approach' | 'company' | 'pack' | 'exit' = 'waiting'
  private readonly sounds: Phaser.Sound.BaseSound[]

  constructor(private scene: Phaser.Scene, private act: FirstAct, private player: Player,
    private framing: RoomCamera, private director: RoomDirector, private music: Phaser.Sound.BaseSound,
    private shade: (actor: Actor | Phaser.GameObjects.Image) => void, finished: boolean,
    private leave: () => void, private reachedExit: () => boolean) {
    this.dog = act.dogActor
    for (const [key, frameRate] of dogClips) {
      if (!scene.anims.exists(key)) scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(key), frameRate, repeat: -1 })
    }
    const body = scene.add.image(victim.x, victim.y, 'roadside-body').setDisplayOrigin(40,36).setDepth(victim.y)
    shade(body)
    for (const [key, x, y, flip] of [
      ['stray-feed-umber', victim.x - 17, victim.y + 3, true],
      ['stray-feed-slate', victim.x + 20, victim.y - 2, false],
    ] as const) {
      const dog = scene.add.sprite(x,y,key).setDisplayOrigin(32,36).setFlipX(flip).setDepth(y).play(key)
      shade(dog)
    }
    this.sounds = [scene.sound.add('paw-gravel', { volume: 0.53 }), scene.sound.add('wheel-gravel', { volume: 0.48 })]
    if (finished) {
      this.stage = 'exit'
      this.dog.setVisible(true)
      this.placeDog(victim.x + 6, victim.y + 13)
      this.dog.play('dog-feed')
    }
  }

  update(dx: number, time: number) {
    if (this.stage === 'waiting' && this.act.travelMode === 'ride' && dx > 0 && this.player.x >= 590) {
      this.stage = 'approach'
      this.director.play(sequence => this.perform(sequence))
    }
    if (this.following) {
      this.placeDog(this.player.x - 49, trailingY)
      if (time - this.lastPaw >= 520) this.paw(time)
    }
    if (this.pedalling) this.act.driveForScene(this.pedalling, 0, time)
  }

  private paw(time = this.scene.time.now) {
    this.sounds[0].play()
    this.lastPaw = time
  }

  private placeDog(x: number, y: number) {
    this.dog.setPosition(Math.round(x), Math.round(y)).setDepth(y)
    this.shade(this.dog)
  }

  private moveDog(sequence: RoomDirector, x: number, y: number, ms: number, clip: string, flip = false) {
    const start = { x: this.dog.x, y: this.dog.y }
    this.dog.setFlipX(flip).play(clip, true)
    return sequence.during(ms, t => this.placeDog(
      Phaser.Math.Linear(start.x, x, t), Phaser.Math.Linear(start.y, y, t)))
  }

  private async perform(sequence: RoomDirector) {
    const player = this.player, act = this.act
    this.framing.inCutscene = true
    this.dog.play('dog-up')
    this.sounds[1].play()
    // Steer from the actual approach into the stopping mark. The authored passage
    // takes ownership even if the player approached from the edge of the clearing.
    const start = { x: player.x, y: player.y }
    const speed = Math.min(142, Math.max(75, player.body!.velocity.length()))
    const stopX = this.dog.x - 68
    const distance = Phaser.Math.Distance.Between(start.x, start.y, stopX, laneY)
    const duration = 2000 * distance / speed
    await sequence.during(duration, t => {
      const u = 1 - (1 - t) * (1 - t)
      const x = Phaser.Math.Linear(start.x, stopX, u), y = Phaser.Math.Linear(start.y, laneY, u)
      act.driveForScene(1 - t, 0, this.scene.time.now)
      player.body!.reset(x, y)
    })
    act.driveForScene(0, 0, this.scene.time.now)
    await sequence.delay(220)
    this.paw()
    await this.moveDog(sequence, stopX + 54, laneY, 800, 'dog-walk-left')
    this.paw()
    await this.moveDog(sequence, stopX + 45, laneY, 650, 'dog-walk-left')
    this.dog.play('dog-up')
    sequence.shout(player, 50, '走开！')
    await sequence.delay(470)
    this.paw()
    await this.moveDog(sequence, stopX + 48, laneY - 26, 680, 'dog-walk-left', true)
    this.dog.setFlipX(false).play('dog-up')
    this.pedalling = 0.90
    await sequence.until(() => player.x - this.dog.x >= 62)
    this.paw()
    const chase = { x: this.dog.x, y: this.dog.y }
    this.dog.play('dog-run-right')
    await sequence.during(750, t => this.placeDog(
      Phaser.Math.Linear(chase.x, player.x - 49, t), Phaser.Math.Linear(chase.y, trailingY, t)))
    this.following = true
    this.stage = 'company'
    this.music.play()
    // Stop on the image: both dogs and the visible clothing must be inside the frame.
    const camera = this.scene.cameras.main
    await sequence.until(() => camera.worldView.right >= victim.x + 66)
    this.music.pause()
    this.stage = 'pack'
    await sequence.until(() => this.dog.x >= victim.x - 49)
    this.following = false
    await this.moveDog(sequence, victim.x + 6, victim.y + 13, 1200, 'dog-run-right')
    this.dog.play('dog-feed')
    await sequence.until(() => camera.worldView.left >= victim.x + 50)
    await sequence.delay(760)
    this.music.resume()
    this.stage = 'exit'
    this.framing.cutsceneTrackingSpeed = 0.55
    await sequence.until(this.reachedExit)
    this.pedalling = 0
    act.driveForScene(0, 0, this.scene.time.now)
    this.leave()
  }

  destroy() { for (const sound of this.sounds) sound.destroy() }
}
