import { defineNpc } from './npc'
import slate from '@art/actors/roadside/stray-feed-slate.png?url'
import umber from '@art/actors/roadside/stray-feed-umber.png?url'

function feedingDog(texture: string, url: string) {
  return defineNpc({
    name: texture, size: [64, 48], anchor: [32, 36], initial: 'feed',
    clips: { feed: { texture, url, fps: 5 } }, transitions: { feed: [] },
  })
}

export const slateStray = feedingDog('stray-feed-slate', slate)
export const umberStray = feedingDog('stray-feed-umber', umber)
