import Phaser from 'phaser'

interface Point { x: number; y: number }
type Facing = 'up' | 'down' | 'left' | 'right'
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
  shade?: string
  props: Prop[]
  blockers: (Point & { width: number; height: number })[]
  spawn: Point
  bike: Point
}

const directory = '/local-review/林缘实景/'
const masters = '/local-review/角色研究/林缘人车/'
const movement = '/art/actors/traveller/'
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

  constructor() { super('ForestReview') }

  preload() {
    this.missing.clear()
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this)
    const side = new URLSearchParams(location.search).get('bike') === 'right' ? 'right' : 'left'
    this.load.spritesheet('rider', movement + 'traveller.png', { frameWidth: 33, frameHeight: 59 })
    this.load.json('traveller-clips', movement + 'traveller.json')
    this.load.image('player-shadow', directory + 'player-shadow.png')
    this.load.image('cycle', masters + 'bicycle/side-mount-' + side + '.png')

    const loadRoomImages = (room: Room) => {
      const names = new Set([room.ground, ...room.props.map(prop => prop.texture)])
      if (room.shade) names.add(room.shade)
      for (const name of names) this.load.image(name, directory + name)
    }
    if (this.cache.json.exists('room')) {
      loadRoomImages(this.cache.json.get('room'))
    } else {
      this.load.once('filecomplete-json-room', (_key: string, _type: string, room: Room) => loadRoomImages(room))
      this.load.json('room', directory + 'scene.json')
    }
  }

  private onLoadError(file: Phaser.Loader.File) {
    this.missing.add(file.key)
  }

  create() {
    this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this)
    if (this.missing.size || !this.cache.json.exists('room')) {
      this.player = undefined
      status.textContent = '本机审稿素材未载入。请核对林缘实景和人车母版目录：' + [...this.missing].join('、')
      return
    }

    const room: Room = this.cache.json.get('room')
    this.shade = room.shade
    this.add.image(0, 0, room.ground).setOrigin(0).setDepth(-10000)
    for (const prop of room.props) {
      this.add.image(prop.x, prop.y, prop.texture).setName(prop.texture)
        .setDisplayOrigin(prop.anchorX, prop.anchorY).setDepth(prop.depth ?? prop.y)
    }

    const { bike, spawn } = room
    this.add.ellipse(bike.x, bike.y, 44, 5, 0x383844, 0.30).setDepth(-1)
    const cycle = this.add.image(bike.x, bike.y, 'cycle').setName('bike').setDisplayOrigin(25, 35)
      .setDepth(bike.y)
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
    this.facing = 'right'
    this.player.setState('idle').play('idle-right')
    // The world constrains the shoe collider while keeping the full native sprite in frame.
    this.physics.world.setBounds(10, 51, this.scale.width - 21, this.scale.height - 53)
    for (const rect of [...room.blockers, { x: bike.x - 21, y: bike.y - 3, width: 42, height: 6 }]) {
      this.physics.add.collider(this.player, this.physics.add.staticBody(rect.x, rect.y, rect.width, rect.height))
    }

    const keyboard = this.input.keyboard!
    this.arrows = keyboard.createCursorKeys()
    this.wasd = keyboard.addKeys('W,A,S,D') as typeof this.wasd
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.orderPlayer, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.orderPlayer, this)
      this.player = undefined
    })
    status.textContent = ''
  }

  update() {
    if (!this.player) return
    const { left, right, up, down } = this.arrows
    const { W, A, S, D } = this.wasd
    const dx = Number(right.isDown || D.isDown) - Number(left.isDown || A.isDown)
    const dy = Number(down.isDown || S.isDown) - Number(up.isDown || W.isDown)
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

  private orderPlayer() {
    const player = this.player!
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
    const coverage = this.shade
      ? (this.textures.getPixelAlpha(Math.round(actor.x), Math.round(actor.y), this.shade) ?? 0) / 255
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
  audio: { noAudio: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade' },
  scene: ForestReview,
})
if (import.meta.hot) import.meta.hot.dispose(() => game.destroy(true))
