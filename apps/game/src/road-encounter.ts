import Phaser from 'phaser'
import type { FirstAct } from './first-act'
import type { RoomCamera } from '@rpg/camera'
import type { RoomDirector } from './room-director'

import { addForestSound } from './forest-audio'
import { artUrl } from './art'

import { roadDog, type RoadDog } from '@rpg/characters/road-dog'
import { slateStray, umberStray } from '@rpg/characters/strays'

export function loadEncounter(scene: Phaser.Scene) {
  roadDog.preload(scene)
  slateStray.preload(scene)
  umberStray.preload(scene)
  if (!scene.textures.exists('roadside-body')) scene.load.image('roadside-body', artUrl('actors/roadside/roadside-body.png'))
}

type Actor = Phaser.GameObjects.Sprite
type Player = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody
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
  private readonly sounds: (Phaser.Sound.BaseSound | undefined)[]

  constructor(private scene: Phaser.Scene, private act: FirstAct, private player: Player, private dogActor: RoadDog,
    private framing: RoomCamera, private director: RoomDirector, private music: Phaser.Sound.BaseSound | undefined,
    private shade: (actor: Actor | Phaser.GameObjects.Image) => void, finished: boolean,
    private leave: () => void, private reachedExit: () => boolean) {
    this.dog = dogActor.sprite
    const body = scene.add.image(victim.x, victim.y, 'roadside-body').setDisplayOrigin(40,36).setDepth(victim.y)
    shade(body)
    for (const [character, x, y, flip] of [
      [umberStray, victim.x - 17, victim.y + 3, true],
      [slateStray, victim.x + 20, victim.y - 2, false],
    ] as const) {
      const dog = character.spawn(scene, x, y).sprite.setFlipX(flip)
      shade(dog)
    }
    this.sounds = [addForestSound(scene, 'paw-gravel', { volume: 0.53 }), addForestSound(scene, 'wheel-gravel', { volume: 0.48 })]
    if (finished) {
      this.stage = 'exit'
      this.dog.setVisible(true)
      this.placeDog(victim.x + 6, victim.y + 13)
    }
  }

  update(dx: number, time: number) {
    if (this.stage === 'waiting' && this.act.travelMode === 'ride' && dx > 0
      && this.restingDogInView()) {
      this.stage = 'approach'
      this.director.play(sequence => this.perform(sequence))
    }
    if (this.following) {
      this.placeDog(this.player.x - 49, trailingY)
      if (time - this.lastPaw >= 520) this.paw(time)
    }
    if (this.pedalling) this.act.driveForScene(this.pedalling, 0, time)
  }

  private restingDogInView() {
    // Union of the four dog-rest silhouettes relative to the (32, 36) foot anchor.
    const { x, y } = this.dog
    const view = this.scene.cameras.main.worldView
    return view.left <= x - 22 && view.right >= x + 17 &&
      view.top <= y - 21 && view.bottom >= y - 1
  }

  private paw(time = this.scene.time.now) {
    this.sounds[0]?.play()
    this.lastPaw = time
  }

  private placeDog(x: number, y: number) {
    this.dog.setPosition(Math.round(x), Math.round(y)).setDepth(y)
    this.shade(this.dog)
  }

  private moveDog(sequence: RoomDirector, x: number, y: number, ms: number, state: 'walk' | 'run', flip = false) {
    const start = { x: this.dog.x, y: this.dog.y }
    this.dog.setFlipX(flip)
    this.dogActor.play(state)
    return sequence.during(ms, t => this.placeDog(
      Phaser.Math.Linear(start.x, x, t), Phaser.Math.Linear(start.y, y, t)))
  }

  private async perform(sequence: RoomDirector) {
    const player = this.player, act = this.act
    this.framing.inCutscene = true
    // Bring the wheels onto the dog's line while the rider is still pedalling.
    const start = { x: player.x, y: player.y }
    const speed = Math.min(142, Math.max(75, player.body.velocity.length()))
    // Arcade has already stepped this frame. Hand the tween a stationary body
    // before the next physics step can carry the wheels past its first sample.
    player.body.reset(start.x, start.y)
    const stopX = this.dog.x - 68
    const brakeX = Phaser.Math.Linear(start.x, stopX, 0.48)
    const rollIn = Phaser.Math.Distance.Between(start.x, start.y, brakeX, laneY)
    await sequence.during(1000 * rollIn / speed, t => {
      act.driveForScene(1, 0, this.scene.time.now)
      player.body.reset(Phaser.Math.Linear(start.x, brakeX, t), Phaser.Math.Linear(start.y, laneY, t))
    })
    // Hold the current pedal pose. The wheels coast to a stop without another chain stroke.
    act.driveForScene(0, 0, this.scene.time.now)
    this.sounds[1]?.play()
    await sequence.during(2000 * Math.abs(stopX - brakeX) / speed, t => {
      player.body.reset(Phaser.Math.Linear(brakeX, stopX, t * (2 - t)), laneY)
    })
    this.dogActor.play('stand')
    await sequence.delay(220)
    this.paw()
    await this.moveDog(sequence, stopX + 54, laneY, 800, 'walk')
    this.paw()
    await this.moveDog(sequence, stopX + 45, laneY, 650, 'walk')
    this.dogActor.play('stand')
    sequence.shout(player, 50, '走开！')
    await sequence.delay(470)
    this.paw()
    await this.moveDog(sequence, stopX + 48, laneY - 26, 680, 'walk', true)
    this.dog.setFlipX(false)
    this.dogActor.play('stand')
    this.pedalling = 0.90
    await sequence.until(() => player.x - this.dog.x >= 62)
    this.paw()
    const chase = { x: this.dog.x, y: this.dog.y }
    this.dogActor.play('run')
    await sequence.during(750, t => this.placeDog(
      Phaser.Math.Linear(chase.x, player.x - 49, t), Phaser.Math.Linear(chase.y, trailingY, t)))
    this.following = true
    this.stage = 'company'
    this.music?.play()
    // Stop on the image: both dogs and the visible clothing must be inside the frame.
    const camera = this.scene.cameras.main
    await sequence.until(() => camera.worldView.right >= victim.x + 66)
    this.music?.pause()
    this.stage = 'pack'
    await sequence.until(() => this.dog.x >= victim.x - 49)
    this.following = false
    await this.moveDog(sequence, victim.x + 6, victim.y + 13, 1200, 'run')
    this.dogActor.play('feed')
    await sequence.until(() => camera.worldView.left >= victim.x + 50)
    await sequence.delay(760)
    this.music?.resume()
    this.stage = 'exit'
    this.framing.cutsceneTrackingSpeed = 0.55
    await sequence.until(this.reachedExit)
    this.pedalling = 0
    act.driveForScene(0, 0, this.scene.time.now)
    this.leave()
  }

  destroy() { for (const sound of this.sounds) sound?.destroy() }
}
