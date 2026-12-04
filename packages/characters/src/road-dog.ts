import { defineNpc } from './npc'
import rest from '@art/actors/roadside/dog-rest.png?url'
import stand from '@art/actors/roadside/dog-up.png?url'
import walk from '@art/actors/roadside/dog-walk-left.png?url'
import run from '@art/actors/roadside/dog-run-right.png?url'
import feed from '@art/actors/roadside/dog-feed.png?url'

export const roadDog = defineNpc({
  name: 'road-dog', size: [64, 48], anchor: [32, 36], initial: 'rest',
  clips: {
    rest: { texture: 'dog-rest', url: rest, fps: 5 },
    stand: { texture: 'dog-up', url: stand, fps: 5 },
    walk: { texture: 'dog-walk-left', url: walk, fps: 6 },
    run: { texture: 'dog-run-right', url: run, fps: 11.63 },
    feed: { texture: 'dog-feed', url: feed, fps: 5 },
  },
  transitions: {
    rest: ['stand'], stand: ['rest', 'walk', 'run', 'feed'],
    walk: ['stand', 'run'], run: ['walk', 'stand', 'feed'], feed: ['stand'],
  },
})

export type RoadDog = ReturnType<typeof roadDog.spawn>
