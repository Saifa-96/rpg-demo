import Phaser from 'phaser'
import { addForestSound, forestSounds, loadForestAudio, retryForestAudio } from './forest-audio'
import { artUrl } from './art'
import { FirstAct, loadAct, type Facing } from './first-act'
import { WorldSession } from './world-session'
import { RoadEncounter, loadEncounter } from './road-encounter'
import { RoomDirector } from './room-director'
import { TravelBags } from './travel-bags'
import { RoomCamera, type CameraArea, type CameraAttractor } from './room-camera'

interface Point { x: number; y: number }
interface MovementClip {
  frames: number[]
  fps: number
  durationsMs: number[]
}
interface Prop extends Point {
  texture: string
  anchorX: number
  anchorY: number
  depth?: number
}
interface Room {
  ground: string
  cameraAreas?: CameraArea[]
  cameraAttractors?: CameraAttractor[]
  shade?: string
  props: Prop[]
  blockers: (Point & { width: number; height: number })[]
  spawn: Point
  bike: Point
}

const status = document.querySelector<HTMLElement>('#status')!

class ForestReview extends Phaser.Scene {
  private player?: Phaser.Physics.Arcade.Sprite
  private facing: Facing = 'right'
  private footprint!: Phaser.GameObjects.Image
  private arrows!: Phaser.Types.Input.Keyboard.CursorKeys
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>
  private direction = new Phaser.Math.Vector2()
  private missing = new Set<string>()
  private shade?: string
  private shadeSample = new WeakMap<Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, Point>()

  private readonly options = new URLSearchParams(location.search)
  private readonly storyMode = this.options.get('camera') !== 'study' && this.options.get('view') !== 'forest'
  private act?: FirstAct
  private director?: RoomDirector
  private encounter?: RoadEncounter
  private music?: Phaser.Sound.BaseSound
  private readonly world = new WorldSession(new TravelBags())
  private cycle?: Phaser.Physics.Arcade.Image

  constructor() { super('ForestReview') }

  preload() {
    this.missing.clear()
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this)
    if (!this.textures.exists('rider')) {
      this.load.spritesheet('rider', artUrl('actors/traveller/traveller.png'), { frameWidth: 33, frameHeight: 59 })
      this.load.json('traveller-clips', artUrl('actors/traveller/traveller.json'))
      this.load.image('player-shadow', artUrl('actors/traveller/player-shadow.png'))
      const side = this.options.get('bike') === 'right' ? 'right' : 'left'
      this.world.bike.right = side === 'right'
      this.load.image('cycle', artUrl('vehicles/bicycle/side-mount-' + side + '.png'))
    }
    if (this.storyMode && !this.textures.exists('traveller-pack')) {
      loadAct(this)
      loadEncounter(this)
      loadForestAudio(this)
    }

    // Neighbouring rooms are small. Warm both before play so a match cut needs no loading frame.
    const directories = this.storyMode ? { camp: 'camp', road: 'west-entry' } : { road: 'clearing' }
    for (const [id, directory] of Object.entries(directories)) {
      const key = 'room-' + id
      const loadImages = (room: Room) => {
        const names = new Set([room.ground, ...room.props.map(prop => prop.texture)])
        if (room.shade) names.add(room.shade)
        for (const name of names) {
          const texture = id + '/' + name
          if (this.textures.exists(texture)) continue
          const folder = name === room.ground || name === room.shade ? directory : 'props'
          this.load.image(texture, artUrl(`scenes/forest/${folder}/${name}`))
        }
      }
      if (this.cache.json.exists(key)) loadImages(this.cache.json.get(key))
      else {
        this.load.once('filecomplete-json-' + key, (_key: string, _type: string, data: Room) => loadImages(data))
        this.load.json(key, artUrl('scenes/forest/' + directory + '/scene.json'))
      }
    }
  }

  private onLoadError(file: Phaser.Loader.File) {
    if (file.type === 'audio') retryForestAudio(this, file)
    else this.missing.add(file.key)
  }

  create() {
    this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this)
    if (this.missing.size || !this.cache.json.exists('room-road') || (this.storyMode && !this.cache.json.exists('room-camp'))) {
      this.player = undefined
      status.textContent = '场景素材载入失败：' + [...this.missing].join('、')
      return
    }

    const audioStatus = document.querySelector<HTMLElement>('#audio-status')!
    if (this.storyMode) {
      const available = forestSounds.filter(key => this.cache.audio.exists(key)).length
      audioStatus.textContent = available === forestSounds.length ? '' : available ? '部分声音未载入' : '无声试玩'
    } else audioStatus.textContent = ''

    const entry = this.storyMode ? this.world.arrive() : undefined
    const roomId = this.storyMode ? this.world.room : 'road'
    const room: Room = this.cache.json.get('room-' + roomId)
    const texture = (name: string) => roomId + '/' + name
    this.shade = room.shade && texture(room.shade)
    const ground = this.add.image(0, 0, texture(room.ground)).setOrigin(0).setDepth(-10000)
    for (const prop of room.props) {
      this.add.image(prop.x, prop.y, texture(prop.texture)).setName(prop.texture)
        .setDisplayOrigin(prop.anchorX, prop.anchorY).setDepth(prop.depth ?? prop.y)
    }
    const bike = this.storyMode ? this.world.bike : room.bike
    const spawn = entry ?? (this.storyMode ? { x: 164, y: 198 } : room.spawn)
    const wheelShadow = this.add.ellipse(bike.x, bike.y, 44, 5, 0x383844, 0.30).setDepth(-1)
    const cycle = this.physics.add.staticImage(bike.x, bike.y, 'cycle').setName('bike').setDisplayOrigin(25, 35)
      .setDepth(bike.y)
    cycle.refreshBody().setBodySize(42, 6, false).setOffset(4, 32)
    this.cycle = cycle
    if (this.storyMode) cycle.setTexture(this.world.bike.right ? 'cycle-right' : 'cycle-left').setDisplayOrigin(25, 35)
    this.shadeActor(cycle)
    this.footprint = this.add.image(spawn.x, spawn.y, 'player-shadow')
      .setName('player-shadow').setDisplayOrigin(24, 20).setDepth(-1)
    this.player = this.physics.add.sprite(spawn.x, spawn.y, 'rider').setName('player')
      .setDisplayOrigin(16, 54).setDepth(spawn.y)
      .setBodySize(12, 6, false).setOffset(10, 51).setCollideWorldBounds(true)
    this.shadeActor(this.player)
    const { clips }: { clips: Record<string, MovementClip> } = this.cache.json.get('traveller-clips')
    for (const [key, clip] of Object.entries(clips)) {
      this.player.anims.create({
        key,
        frames: clip.frames.map((frame, i) => ({ key: 'rider', frame, duration: clip.durationsMs[i] })),
        frameRate: clip.fps,
        repeat: -1,
      })
    }
    this.facing = entry?.right === false ? 'left' : 'right'
    this.player.setState('idle').play('idle-' + this.facing)
    // Keep the full sprite inside the ground artwork as its shoe collider moves.
    this.physics.world.setBounds(10, 51, ground.width - 21, ground.height - 53)
    this.physics.add.collider(this.player, cycle)
    for (const rect of room.blockers) {
      this.physics.add.collider(this.player, this.physics.add.staticBody(rect.x, rect.y, rect.width, rect.height))
    }

    const keyboard = this.input.keyboard!
    const cameraStudy = new URLSearchParams(location.search).get('camera') === 'study'
    const camera = this.cameras.main.setZoom(cameraStudy ? 2 : 1)
    const player = this.player
    const framing = new RoomCamera(camera, ground.getBounds(), player, room.cameraAreas, room.cameraAttractors)
    if (this.storyMode) {
      this.director = new RoomDirector(this)
      this.act = new FirstAct(this, player, cycle, wheelShadow, this.footprint, framing,
        sprite => this.shadeActor(sprite), entry?.mode === 'ride' ? entry.right : this.world.bike.right,
        () => this.facing, { bags: this.world.bags, restored: entry?.mode, openingRoom: roomId === 'camp',
          encounterFinished: () => this.world.dogEncounterFinished,
          bikeHere: this.world.bike.room === roomId, inputLocked: () => !!this.world.pending || !!this.director?.active })
      if (roomId === 'camp') {
        this.music ??= addForestSound(this, 'road-theme', { loop: true, volume: 0.42 })
        this.encounter = new RoadEncounter(this, this.act, player, framing, this.director, this.music,
          actor => this.shadeActor(actor), this.world.dogEncounterFinished, () => {
            if (this.openFromStory('road.west')) this.world.dogEncounterFinished = true
          }, () => this.world.findExit(player.x, player.y, 1) === 'camp.east')
      }
      if (entry) {
        framing.setFocus(player, player, true)
        // Let the wheels clear the target entrance before handing movement back.
        this.director.play(async sequence => {
          if (entry.mode === 'ride') this.act!.driveForScene(entry.right ? 0.7 : -0.7, 0, this.time.now)
          else {
            player.setVelocityX(entry.right ? 72 : -72)
            player.play('walk-' + this.facing)
          }
          await sequence.delay(180)
          player.setVelocity(0)
          if (entry.mode === 'ride') this.act!.driveForScene(0, 0, this.time.now)
        })
      }
    }
    const updateFrame = (_time: number, delta: number) => framing.update(false, delta)
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, updateFrame)
    let lookingAtBike = false
    const handledPresses = new WeakSet<KeyboardEvent>()
    const switchFocus = (event: KeyboardEvent) => {
      // Phaser can replay a queue containing several DOM events before the next frame.
      if (event.repeat || handledPresses.has(event)) return
      handledPresses.add(event)
      lookingAtBike = !lookingAtBike
      framing.setFocus(lookingAtBike ? cycle : player, player)
    }
    const hint = document.querySelector('#camera-hint')!
    if (cameraStudy) {
      hint.textContent = ' · F 切换主角／自行车'
      keyboard.on('keydown-F', switchFocus)
    }
    this.arrows = keyboard.createCursorKeys()
    this.wasd = keyboard.addKeys('W,A,S,D') as typeof this.wasd
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.orderPlayer, this)
    const cleanup = () => {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup)
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, updateFrame)
      keyboard.off('keydown-F', switchFocus)
      this.encounter?.destroy()
      this.encounter = undefined
      this.director?.destroy()
      this.director = undefined
      this.cycle = undefined
      this.act?.destroy()
      this.act = undefined
      hint.textContent = ''
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.orderPlayer, this)
      this.player = undefined
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    status.textContent = ''
  }

  update(time: number) {
    if (!this.player) return
    const { left, right, up, down } = this.arrows
    const { W, A, S, D } = this.wasd
    const dx = Number(right.isDown || D.isDown) - Number(left.isDown || A.isDown)
    const dy = Number(down.isDown || S.isDown) - Number(up.isDown || W.isDown)
    if (this.world.pending) return
    this.encounter?.update(dx, time)
    if (this.director?.active) return
    const travel = this.act?.travelMode
    if (travel) {
      const exit = this.world.findExit(this.player.x, this.player.y, dx)
      if (exit && this.world.depart(exit, travel, this.player.y)) {
        this.startTransfer()
        return
      }
    }
    if (this.act?.control(dx, dy, time)) return
    this.direction.set(dx, dy).setLength(88)
    this.player.setVelocity(this.direction.x, this.direction.y)
    // Keep the current facing axis on diagonals, including when sliding past scenery.
    if (dx && (!dy || this.facing === 'left' || this.facing === 'right')) {
      this.facing = dx < 0 ? 'left' : 'right'
    } else if (dy) {
      this.facing = dy < 0 ? 'up' : 'down'
    }
    const state = dx || dy ? 'walk' : 'idle'
    this.player.setState(state).play(`${state}-${this.facing}`, true)
  }

  /** Story commands can open a destination even while ordinary exit sensors are locked. */
  openFromStory(destination: string) {
    const mode = this.act?.travelMode
    if (!mode || !this.player || !this.world.open(destination, mode, this.player.y)) return false
    this.startTransfer()
    return true
  }

  private startTransfer() {
    if (this.cycle && this.act && this.world.bike.room === this.world.room) {
      Object.assign(this.world.bike, { x: this.cycle.x, y: this.cycle.y, right: this.act.bikeRight })
    }
    this.player!.setVelocity(0)
    this.scene.restart()
  }

  private orderPlayer() {
    const player = this.player!
    this.act?.postUpdate()
    if (player.depth !== player.y) player.setDepth(player.y)
    const x = Math.round(player.x)
    const y = Math.round(player.y)
    if (x !== this.footprint.x || y !== this.footprint.y) {
      this.footprint.setPosition(x, y)
      this.shadeActor(player)
    }
  }

  // The ground mask supplies the direct shadow. The upper body receives more sky fill.
  private shadeActor(actor: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite) {
    if (!actor.visible) return
    const x = Math.round(actor.x), y = Math.round(actor.y)
    const last = this.shadeSample.get(actor)
    if (last?.x === x && last.y === y) return
    if (last) { last.x = x; last.y = y }
    else this.shadeSample.set(actor, { x, y })
    const coverage = this.shade
      ? (this.textures.getPixelAlpha(x, y, this.shade) ?? 0) / 255
      : 0
    const tint = (red: number, green: number, blue: number) => Phaser.Display.Color.GetColor(
      Math.round(255 + (red - 255) * coverage),
      Math.round(255 + (green - 255) * coverage),
      Math.round(255 + (blue - 255) * coverage),
    )
    const sky = tint(217, 221, 242)
    const ground = tint(70, 65, 111)
    actor.setTint(sky, sky, ground, ground)
  }
}

export const game = new Phaser.Game({
  parent: 'field',
  type: Phaser.AUTO,
  width: 512,
  height: 320,
  pixelArt: true,
  backgroundColor: '#242d29',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade' },
  scene: ForestReview,
})
if (import.meta.hot) import.meta.hot.dispose(() => game.destroy(true))
