import { RoomCamera } from '@rpg/camera'
import Phaser from 'phaser'
import { drawRoom, type Room } from '@rpg/scene'
import { loadForestRoom } from '@rpg/scene/forest-assets'

function editorControls() {
  const rooms = document.querySelector('#room')
  const pan = document.querySelector('#pan')
  const status = document.querySelector('#status')
  if (!(rooms instanceof HTMLSelectElement && pan instanceof HTMLInputElement && status instanceof HTMLOutputElement)) {
    throw new Error('Missing room preview controls')
  }
  return { rooms, pan, status }
}

const { rooms, pan, status } = editorControls()
const viewport = { width: 512, height: 320 }

class RoomPreview extends Phaser.Scene {
  private directory = 'camp'
  private failed = false

  preload() {
    this.directory = rooms.value
    this.failed = false
    rooms.disabled = pan.disabled = true
    status.value = '正在载入房间…'
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.fail, this)
    loadForestRoom(this, this.directory, this.directory)
  }

  private fail(file: Phaser.Loader.File) {
    this.failed = true
    status.value = '素材加载失败：' + file.key
  }

  create() {
    this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.fail, this)
    rooms.disabled = false
    rooms.onchange = () => this.scene.restart()
    if (this.failed) return
    const room: Room = this.cache.json.get('room-' + this.directory)
    const ground = drawRoom(this, room, this.directory)
    const focus = { x: viewport.width / 2, y: ground.height / 2 }
    const framing = new RoomCamera(this.cameras.main, ground.getBounds(), focus)
    pan.max = String(Math.max(0, ground.width - viewport.width))
    pan.value = '0'
    pan.disabled = Number(pan.max) === 0
    pan.oninput = () => {
      focus.x = Number(pan.value) + viewport.width / 2
      framing.setFocus(focus, focus, true)
    }
    status.value = ground.width + ' × ' + ground.height + ' px · ' + room.props.length + ' 个摆件'
  }
}

const game = new Phaser.Game({
  ...viewport,
  type: Phaser.AUTO,
  parent: 'field',
  pixelArt: true,
  backgroundColor: '#242d29',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: RoomPreview,
})
if (import.meta.hot) import.meta.hot.dispose(() => game.destroy(true))
