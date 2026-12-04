import road from '@art/scenes/forest/road.json' with { type: 'json' }
import type { TravelBags } from './travel-bags'

export type RoomId = 'camp' | 'road'
export type TravelMode = 'walk' | 'ride'

interface Portal {
  room: RoomId
  id: string
  counterpart: string
  x: number
  outward: 1 | -1
}

const portals: readonly Portal[] = [
  { id: 'camp.east', room: 'camp', counterpart: 'road.west', x: 4050, outward: 1 },
  { id: 'road.west', room: 'road', counterpart: 'camp.east', x: 22, outward: -1 },
]

const halfWidth = 12
const arrivalDistance = 32
const roadBottom = road.top + 55

interface Passage {
  sourceId?: string
  destinationId: string
  destinationRoom: RoomId
  mode: TravelMode
  y: number
}

export class WorldSession {
  room: RoomId = 'camp'
  dogEncounterFinished = false
  readonly bike: { room: RoomId; x: number; y: number; right: boolean } = {
    room: 'camp', x: 196, y: 213, right: false,
  }
  readonly bags: TravelBags
  pending?: Readonly<Passage>

  constructor(bags: TravelBags) {
    this.bags = bags
  }

  findExit(x: number, y: number, dx: number): string | undefined {
    if (this.pending || y < road.top || y > roadBottom) return undefined
    return portals.find(gate => gate.room === this.room && Math.sign(dx) === gate.outward
      && Math.abs(x - gate.x) <= halfWidth)?.id
  }

  depart(sourceId: string, mode: TravelMode, y: number): boolean {
    const source = portals.find(gate => gate.room === this.room && gate.id === sourceId)
    if (!source || y < road.top || y > roadBottom) return false
    return this.requestTransfer(source.counterpart, mode, y, source.id)
  }

  /** A sequence can select any registered entrance without touching a source sensor. */
  open(destinationId: string, mode: TravelMode, y = Math.round((road.top + roadBottom) / 2)): boolean {
    return this.requestTransfer(destinationId, mode, y)
  }

  private requestTransfer(destinationId: string, mode: TravelMode, y: number, sourceId?: string): boolean {
    const destination = portals.find(gate => gate.id === destinationId)
    if (this.pending || !destination || !Number.isFinite(y)) return false
    if (mode === 'ride' && this.bike.room !== this.room) return false
    this.pending = {
      sourceId, destinationId, destinationRoom: destination.room, mode,
      y: Math.max(road.top, Math.min(y, roadBottom)),
    }
    return true
  }

  arrive() {
    if (!this.pending) return undefined
    const { mode, y, destinationId, destinationRoom } = this.pending
    const gate = portals.find(portal => portal.id === destinationId)
    if (!gate) throw new Error(`Unknown room entrance: ${destinationId}`)
    this.room = destinationRoom
    // Clear the destination sensor before accepting input, even on an immediate reversal.
    const x = gate.x - gate.outward * arrivalDistance
    const right = gate.outward < 0
    if (mode === 'ride') Object.assign(this.bike, { room: this.room, x, y, right })
    this.pending = undefined
    return { x, y, right, mode }
  }
}
