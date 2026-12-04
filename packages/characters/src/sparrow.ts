import { defineNpc } from './npc'
import url from '@art/actors/roadside/sparrow.png?url'

export const sparrow = defineNpc({
  name: 'sparrow', size: [48, 48], anchor: [24, 24], initial: 'perch',
  clips: { perch: { texture: 'sparrow', url, fps: 0 }, fly: { texture: 'sparrow', url, fps: 16 } },
  transitions: { perch: ['fly'], fly: ['perch'] },
})
