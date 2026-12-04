export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }

export interface CameraArea {
  bounds: Rect
  trigger?: Rect
  priority?: number
  mode?: 'limit' | 'mapping'
  speed?: number
}

export interface CameraAttractor extends Point {
  anchor?: Point
  innerRadius: number
  outerRadius: number
  weight: number
}

/** World-space camera operations used by the controller. Phaser Scene2D satisfies this interface. */
export interface CameraView {
  readonly displayWidth: number
  readonly displayHeight: number
  readonly zoom: number
  readonly midPoint: Point
  readonly lerp: Point
  setBounds(x: number, y: number, width: number, height: number): void
  startFollow(target: Point, roundPixels: boolean, lerpX: number, lerpY: number): void
  setLerp(x: number, y: number): void
  centerOn(x: number, y: number): void
}

type Travel = 'both' | 'locked' | 'increasing' | 'decreasing'

function contains(rect: Rect, point: Point) {
  return point.x >= rect.x && point.x <= rect.x + rect.width &&
    point.y >= rect.y && point.y <= rect.y + rect.height
}

function mapAxis(value: number, start: number, size: number, dest: number, span: number) {
  return dest + span * (size === 0 ? 0.5 : (value - start) / size)
}

function limitCenter(value: number, start: number, size: number, view: number) {
  if (size <= view) return start + size / 2
  return Math.max(start + view / 2, Math.min(start + size - view / 2, value))
}

/** The room owns the frame; Phaser owns interpolation and rendering. */
export class RoomCamera {
  private readonly camera: CameraView
  private readonly room: Rect
  private readonly areas: CameraArea[]
  private readonly aim = { x: 0, y: 0 }
  private focus: Point
  private selector: Point
  private active?: CameraArea
  private candidate?: CameraArea
  private stableFrames = 0
  private viewWidth = 0
  private viewHeight = 0
  private readonly attraction = { x: 0, y: 0 }
  private readonly attractors: readonly CameraAttractor[]
  readonly offset = { x: 0, y: 0 }
  talker?: Point
  trackingSpeed = 1
  cutsceneTrackingSpeed = 0.85
  inCutscene = false
  travelX: Travel = 'both'
  travelY: Travel = 'both'

  constructor(
    camera: CameraView,
    room: Rect,
    target: Point,
    areas: readonly CameraArea[] = [],
    attractors: readonly CameraAttractor[] = [],
  ) {
    this.camera = camera
    this.room = room
    this.areas = [...areas].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    this.attractors = attractors
    this.focus = target
    this.selector = target
    this.update(true)
    camera.startFollow(this.aim, true, camera.lerp.x, camera.lerp.y)
  }

  setFocus(target: Point, selector: Point = target, snap = false) {
    this.focus = target
    this.selector = selector
    if (snap) this.update(true)
  }

  update(snap = false, deltaMs = 1000 / 60) {
    const cam = this.camera
    const next = this.areas.find(area => contains(area.trigger ?? area.bounds, this.selector))
    if (next !== this.candidate) {
      this.candidate = next
      this.stableFrames = 0
    }
    if (this.stableFrames < 3) this.stableFrames++
    if (snap || this.stableFrames === 3) this.active = next

    const width = cam.displayWidth
    const height = cam.displayHeight
    if (this.viewWidth !== width || this.viewHeight !== height) {
      // Phaser pins undersized bounds to the leading edge. Pad symmetrically to center them.
      const padX = Math.max(0, (width - this.room.width) / 2)
      const padY = Math.max(0, (height - this.room.height) / 2)
      cam.setBounds(this.room.x - padX, this.room.y - padY, this.room.width + 2 * padX, this.room.height + 2 * padY)
      this.viewWidth = width
      this.viewHeight = height
    }

    const area = this.active
    const bounds = area?.bounds ?? this.room
    let { x, y } = this.focus
    if (area?.mode === 'mapping') {
      const inner = area.trigger ?? bounds
      x = mapAxis(x, inner.x, inner.width, bounds.x, bounds.width)
      y = mapAxis(y, inner.y, inner.height, bounds.y, bounds.height)
    }
    this.updateAttraction(x, y)
    x = limitCenter(x + this.attraction.x + this.offset.x, bounds.x, bounds.width, width)
    y = limitCenter(y + this.attraction.y + this.offset.y, bounds.y, bounds.height, height)
    if (this.talker) {
      x += (this.talker.x - x) * 0.1
      y += (this.talker.y - y) * 0.1
    }
    this.aim.x = x
    this.aim.y = y
    // F_Camera's normal tracking factor, adjusted by current zoom and the active area.
    const speed = this.inCutscene ? this.cutsceneTrackingSpeed : this.trackingSpeed
    const perFrame = Math.min(1, Math.max(0, 0.1 / cam.zoom * speed * (area?.speed ?? 1)))
    // Phaser applies lerp once per rendered frame. Keep the authored 60 Hz response.
    const lerp = 1 - (1 - perFrame) ** (deltaMs / (1000 / 60))
    cam.setLerp(axisLerp(this.travelX, x - cam.midPoint.x, lerp), axisLerp(this.travelY, y - cam.midPoint.y, lerp))
    if (snap) cam.centerOn(x, y)
  }

  private updateAttraction(x: number, y: number) {
    let sumX = 0
    let sumY = 0
    let weight = 1 // The followed subject contributes a unit weight at zero offset.
    for (const landmark of this.attractors) {
      const anchor = landmark.anchor ?? landmark
      const distance = Math.hypot(anchor.x - x, anchor.y - y)
      if (landmark.weight <= 0 || distance > landmark.outerRadius) continue
      const influence = distance <= landmark.innerRadius ? 1
        : (landmark.outerRadius - distance) / (landmark.outerRadius - landmark.innerRadius)
      sumX += (landmark.x - x) * influence * landmark.weight
      sumY += (landmark.y - y) * influence * landmark.weight
      weight += landmark.weight
    }
    this.attraction.x += (sumX / weight - this.attraction.x) * 0.3
    this.attraction.y += (sumY / weight - this.attraction.y) * 0.3
  }
}

function axisLerp(travel: Travel, distance: number, lerp: number) {
  if (travel === 'both' || (travel === 'increasing' && distance > 0) || (travel === 'decreasing' && distance < 0)) return lerp
  return 0
}

interface WorkspaceView {
  width: number; height: number; zoom: number; scrollX: number; scrollY: number
  setZoom(value: number): unknown
  centerOn(x: number, y: number): unknown
  setScroll(x: number, y: number): unknown
}

/** Free navigation for an authoring viewport, independent of the player's camera bounds. */
export class WorkspaceCamera {
  private fitted = true
  private readonly camera: WorkspaceView
  private readonly room: Rect

  constructor(camera: WorkspaceView, room: Rect) {
    this.camera = camera
    this.room = room
    this.fit()
  }

  fit() {
    const { camera, room } = this
    camera.setZoom(Math.max(0.001, Math.min(camera.width / room.width, camera.height / room.height) * 0.94))
    camera.centerOn(room.x + room.width / 2, room.y + room.height / 2)
    this.fitted = true
  }

  resize() { if (this.fitted) this.fit() }

  pan(dx: number, dy: number) {
    const cam = this.camera
    cam.setScroll(cam.scrollX - dx / cam.zoom, cam.scrollY - dy / cam.zoom)
    this.fitted = false
  }

  zoomAt(factor: number, x = this.camera.width / 2, y = this.camera.height / 2) {
    const cam = this.camera
    const old = cam.zoom
    const zoom = Math.min(16, Math.max(0.001, old * factor))
    const delta = 1 / old - 1 / zoom
    cam.setScroll(cam.scrollX + (x - cam.width / 2) * delta, cam.scrollY + (y - cam.height / 2) * delta)
    cam.setZoom(zoom)
    this.fitted = false
  }
}
