import assert from 'node:assert/strict'
import test from 'node:test'
import { StateMachine } from '../packages/state-machine/src/index.ts'

test('a transition table is reusable and invalid moves preserve each instance', () => {
  const graph = { cold: ['ready'], ready: ['running'], running: ['ready'] }
  const first = new StateMachine(graph, 'cold')
  const second = new StateMachine(graph, 'running')
  assert.equal(first.transition('running'), false)
  assert.equal(first.state, 'cold')
  assert.equal(first.can('ready'), true)
  assert.equal(first.transition('ready'), true)
  assert.equal(first.transition('ready'), true)
  assert.equal(first.transition('running'), true)
  assert.equal(second.transition('ready'), true)
  assert.equal(first.state, 'running')
  assert.throws(() => new StateMachine(graph, 'missing'), /initial state/)
  assert.equal(new StateMachine({ idle: ['missing'] }, 'idle').transition('missing'), false)
})

test('flat state names remain distinct from XState paths and wildcard events', () => {
  const graph = { idle: ['bike.*'], 'bike.*': ['bike.ride'], 'bike.ride': ['idle'] }
  const machine = new StateMachine(graph, 'idle')
  assert.equal(machine.can('bike.ride'), false)
  assert.equal(machine.transition('bike.ride'), false)
  assert.equal(machine.transition('bike.*'), true)
  assert.equal(machine.transition('bike.ride'), true)
  const restored = new StateMachine(graph, 'bike.ride')
  assert.equal(restored.transition('idle'), true)
  assert.equal(machine.state, 'bike.ride')
})
