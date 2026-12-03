import road from '../art/scenes/forest/road.json' with { type: 'json' }

export type Bag = 'pocket' | 'pannier'
export type Item = 'kerchief' | 'wrench'

export class TravelBags {
  readonly contents: Record<Bag, Item[]> = { pocket: ['kerchief'], pannier: ['wrench'] }
  opened?: Bag

  open(bag: Bag, besideBike: boolean) {
    if (this.opened || (bag === 'pannier' && !besideBike)) return false
    this.opened = bag
    return true
  }

  close() {
    const closed = this.opened
    this.opened = undefined
    return closed
  }

  transfer(item: Item, besideBike: boolean) {
    const from = this.opened
    if (!from || !besideBike) return false
    const to = from === 'pocket' ? 'pannier' : 'pocket'
    if (to === 'pocket' && item === 'wrench') return false
    const index = this.contents[from].indexOf(item)
    if (index < 0) return false
    this.contents[from].splice(index, 1)
    this.contents[to].push(item)
    return true
  }
}

export function onParkingShoulder(x: number, y: number) {
  const { top, parking } = road
  return x >= parking.left && x <= parking.right && y >= top - parking.depth && y < top
}
