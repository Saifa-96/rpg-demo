import { createMachine, transition, type SnapshotFrom } from 'xstate'

export type Transitions<S extends string> = { readonly [K in S]: readonly S[] }

// XState uses dots for state paths and event patterns. Treat each table key as one flat name.
function stateId(name: string) {
  return 'state:' + encodeURIComponent(name).replaceAll('.', '%2E')
}

function compileMachine(transitions: Transitions<string>, initial: string) {
  const states = Object.fromEntries(Object.entries(transitions).map(([name, targets]) => {
    const on = Object.fromEntries(targets.filter(target => Object.hasOwn(transitions, target))
      .map(target => [stateId(target), '#' + stateId(target)]))
    return [name, { id: stateId(name), on }]
  }))
  return createMachine({ initial, states })
}

type Machine = ReturnType<typeof compileMachine>
const definitions = new WeakMap<object, Machine>()

/** A synchronous, flat character-state view of an XState machine. */
export class StateMachine<S extends string> {
  private readonly machine: Machine
  private snapshot: SnapshotFrom<Machine>

  constructor(transitions: Transitions<S>, initial: NoInfer<S>) {
    if (!Object.hasOwn(transitions, initial)) throw new Error('Unknown initial state: ' + initial)
    const cached = definitions.get(transitions)
    this.machine = cached ?? compileMachine(transitions, initial)
    if (!cached) definitions.set(transitions, this.machine)
    this.snapshot = this.machine.resolveState({ value: initial })
  }

  get state(): S { return this.snapshot.value as S }

  can(next: S): boolean {
    return this.state === next || this.snapshot.can({ type: stateId(next) })
  }

  transition(next: S): boolean {
    if (this.state === next) return true
    const [snapshot] = transition(this.machine, this.snapshot, { type: stateId(next) })
    this.snapshot = snapshot
    return this.state === next
  }
}
