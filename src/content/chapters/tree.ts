import type { Chapter } from '../../features/story.ts';

export const treeChapter: Chapter = { id: 'under-the-tree', endLabel: 'entry', steps: [
  { cue: 'wake', entity: 'walker' },
  { hint: 'find.pocket', wait: 'pocket', entity: 'walker' },
  { cue: 'glance', entity: 'walker' },
  { hint: 'approach.bike', nearbyHint: 'find.pannier', wait: 'pannier', entity: 'cycle' },
  { cue: 'sigh', entity: 'walker' },
  { hint: 'find.saddle', wait: 'mounted', entity: 'cycle' },
  { hint: 'first.pedal', wait: 'rode', entity: 'cycle' },
  { hint: 'find.shoulder', wait: 'parked', entity: 'cycle', zone: 'shoulder' },
  { cue: 'ears', entity: 'pup' },
] };
