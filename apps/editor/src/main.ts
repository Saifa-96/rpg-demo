import { WorkspaceCamera } from '@rpg/camera'
import { drawRoom, type Room } from '@rpg/scene'
import { loadForestRoom } from '@rpg/scene/forest-assets'
import Phaser from 'phaser'

function control<T extends HTMLElement>(id: string) {
  const element = document.getElementById(id)
  if (!element) throw new Error('缺少编辑器控件 ' + id)
  return element as T
}

const rooms = control<HTMLSelectElement>('room')
const layers = control<HTMLSelectElement>('layer')
const save = control<HTMLButtonElement>('save')
const download = control<HTMLButtonElement>('export')
const status = control<HTMLOutputElement>('status')
const itemList = control<HTMLSelectElement>('item')
const posX = control<HTMLInputElement>('x')
const posY = control<HTMLInputElement>('y')
const zoom = control<HTMLOutputElement>('zoom')
if (!import.meta.env.DEV) save.hidden = true

type Layer = 'props' | 'blockers'
type Target = Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle
type Pointer = Phaser.Input.Pointer
interface Item { layer: Layer; index: number; target: Target }
interface Move { layer: Layer; index: number; x: number; y: number }

class RoomEditor extends Phaser.Scene {
  private directory = 'camp'
  private failed = false

  preload() {
    this.directory = rooms.value
    this.failed = false
    rooms.disabled = layers.disabled = save.disabled = download.disabled = true
    status.value = '正在载入房间…'
    itemList.disabled = posX.disabled = posY.disabled = true
    itemList.replaceChildren()
    posX.value = posY.value = ''
    this.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, this.fail, this)
    loadForestRoom(this, this.directory, this.directory)
  }

  private fail(file: Phaser.Loader.File) {
    this.failed = true
    status.value = '素材加载失败：' + file.key
  }

  create() {
    this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.fail, this)
    rooms.disabled = false
    const switchRoom = () => {
      rooms.disabled = layers.disabled = save.disabled = download.disabled = true
      itemList.disabled = posX.disabled = posY.disabled = true
      status.value = '正在载入房间…'
      this.scene.restart()
    }
    rooms.onchange = switchRoom
    if (this.failed) return

    const base: Room = this.cache.json.get('room-' + this.directory)
    const draft = structuredClone(base)
    const items = new Map<Phaser.GameObjects.GameObject, Item>()
    const moves = new Map<Item, Move>()
    const ground = drawRoom(this, draft, this.directory, (target, index) => {
      target.setInteractive({ pixelPerfect: true })
      items.set(target, { layer: 'props', index, target })
    })
    for (const [index, rect] of draft.blockers.entries()) {
      const target = this.add.rectangle(rect.x, rect.y, rect.width, rect.height, 0xf5b564, 0.30)
        .setOrigin(0).setDepth(10000).setStrokeStyle(1, 0xffc979).setInteractive()
      items.set(target, { layer: 'blockers', index, target })
    }
    const outline = this.add.graphics().setDepth(10001)
    const cam = this.cameras.main
    const framing = new WorkspaceCamera(cam, ground.getBounds())
    let selected: Item | undefined
    let saving = false
    let gesture: { id: number; x: number; y: number; offsetX: number; offsetY: number; item?: Item } | undefined

    const refreshSelection = () => {
      outline.clear()
      itemList.value = selected ? String(selected.index) : ''
      posX.disabled = posY.disabled = !selected || saving
      posX.value = selected ? String(selected.target.x) : ''
      posY.value = selected ? String(selected.target.y) : ''
      if (selected) outline.lineStyle(2 / cam.zoom, 0xffdc85).strokeRectShape(selected.target.getBounds())
    }
    const showZoom = () => {
      zoom.value = Math.round(cam.zoom * 100) + '%'
      refreshSelection()
    }
    const syncStatus = () => {
      save.disabled = saving || !moves.size
      status.value = moves.size ? moves.size + ' 项修改待保存' : ground.width + ' × ' + ground.height + ' px · ' + draft.props.length + ' 个摆件'
    }
    const showLayer = () => {
      selected = gesture = undefined
      itemList.replaceChildren(new Option('选择物件', ''))
      for (const { layer, target, index } of items.values()) {
        const active = layers.value === layer
        if (layer === 'blockers') target.setVisible(active)
        if (target.input) target.input.enabled = active
        if (active) {
          const name = layer === 'props' ? draft.props[index].name ?? draft.props[index].texture : '碰撞框'
          itemList.add(new Option(name + ' #' + (index + 1), String(index)))
        }
      }
      refreshSelection()
    }
    layers.disabled = itemList.disabled = false
    itemList.onchange = () => {
      selected = [...items.values()].find(item => item.layer === layers.value && String(item.index) === itemList.value)
      refreshSelection()
    }
    const moveItem = (item: Item, x: number, y: number) => {
      const { index, layer, target } = item
      Object.assign(draft[layer][index], { x, y })
      target.setPosition(x, y)
      if (layer === 'props') target.setDepth(draft.props[index].depth ?? y)
      if (x === base[layer][index].x && y === base[layer][index].y) moves.delete(item)
      else moves.set(item, { layer, index, x, y })
      refreshSelection()
      syncStatus()
    }
    posX.onchange = posY.onchange = () => {
      const x = posX.valueAsNumber
      const y = posY.valueAsNumber
      if (selected && !saving && Number.isSafeInteger(x) && Number.isSafeInteger(y)) moveItem(selected, x, y)
      else refreshSelection()
    }
    const worldAt = (p: Pointer) => cam.getWorldPoint(p.x, p.y)
    this.input.on('pointerdown', (p: Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (saving || gesture) return
      const item = p.button === 0 ? items.get(over[0]) : undefined
      if (p.button === 0) selected = item
      const point = worldAt(p)
      gesture = { id: p.id, x: p.x, y: p.y, offsetX: point.x - (item?.target.x ?? 0),
        offsetY: point.y - (item?.target.y ?? 0), item }
      refreshSelection()
    })
    this.input.on('pointermove', (p: Pointer) => {
      if (!gesture || gesture.id !== p.id) return
      if (!p.isDown) { gesture = undefined; return }
      const item = gesture.item
      if (item) {
        const point = worldAt(p)
        const x = Math.round(point.x - gesture.offsetX)
        const y = Math.round(point.y - gesture.offsetY)
        moveItem(item, x, y)
      } else framing.pan(p.x - gesture.x, p.y - gesture.y)
      gesture.x = p.x
      gesture.y = p.y
    })
    const endGesture = () => { gesture = undefined }
    this.input.on('pointerup', endGesture)
    this.input.on('pointerupoutside', endGesture)
    this.input.on('wheel', (p: Pointer, _over: unknown, _dx: number, dy: number) => {
      if (!gesture) { framing.zoomAt(Math.exp(-Phaser.Math.Clamp(dy, -400, 400) * 0.002), p.x, p.y); showZoom() }
    })
    this.input.mouse?.disableContextMenu()
    const resize = () => { framing.resize(); showZoom() }
    this.scale.on('resize', resize)
    control('fit').onclick = () => { framing.fit(); showZoom() }
    control('in').onclick = () => { framing.zoomAt(1.5); showZoom() }
    control('out').onclick = () => { framing.zoomAt(1 / 1.5); showZoom() }
    layers.onchange = showLayer
    rooms.onchange = () => {
      if (saving || (moves.size && !window.confirm('放弃当前房间尚未保存的修改？'))) rooms.value = this.directory
      else switchRoom()
    }
    const beforeUnload = (e: BeforeUnloadEvent) => { if (moves.size) e.preventDefault() }
    window.addEventListener('beforeunload', beforeUnload)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', resize)
      window.removeEventListener('beforeunload', beforeUnload)
      for (const id of ['fit', 'in', 'out', 'save', 'export']) control(id).onclick = null
      layers.onchange = null
      itemList.onchange = posX.onchange = posY.onchange = null
    })
    download.disabled = false
    download.onclick = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2) + '\n'], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = this.directory + '-scene.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
    save.onclick = async () => {
      if (saving || !moves.size) return
      saving = rooms.disabled = save.disabled = true
      endGesture()
      try {
        const res = await fetch('/__editor/rooms/' + this.directory, { method: 'PUT',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base, moves: [...moves.values()] }) })
        if (!res.ok) throw new Error(await res.text())
        for (const { layer, index, x, y } of moves.values()) Object.assign(base[layer][index], { x, y })
        moves.clear()
        status.value = '已保存到 ' + this.directory + '/scene.json'
      } catch (err) { status.value = err instanceof Error ? err.message : '保存失败' }
      finally { saving = rooms.disabled = false; save.disabled = !moves.size }
    }
    showLayer()
    showZoom()
    syncStatus()
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'field', pixelArt: true, backgroundColor: '#161e1c',
  scale: { mode: Phaser.Scale.RESIZE }, scene: RoomEditor,
})
if (import.meta.hot) import.meta.hot.dispose(() => game.destroy(true))
