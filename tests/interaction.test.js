import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState, transition } from '../src/interaction.js'

test('search, selection, actions and back preserve identity and tab memory', () => {
  let state = initialState()
  const send = event => {
    const next = transition(state, event)
    state = next.state
    return next.effects
  }
  const [search] = send({ type: 'query', value: ' house ' })
  assert.equal(search.query, 'house')
  const actions = [{ id: 'details', label: 'Details' }, { id: 'inspect', label: 'Inspect' }]
  send({ type: 'results', id: search.id, items: [{ id: 'one', actions }, { id: 'two', actions }] })
  send({ type: 'move', delta: 1 })
  send({ type: 'select' })
  assert.equal(state.selected.id, 'two')
  const [run] = send({ type: 'action', id: 'inspect' })
  send({ type: 'result', id: run.id, value: 'done' })
  assert.equal(state.output, 'done')
  send({ type: 'back' })
  send({ type: 'back' })
  assert.equal(state.index, 1)
  send({ type: 'select', index: 0 })
  assert.equal(state.actionIndex, 1)
})

test('stale responses cannot replace a newer query', () => {
  const first = transition(initialState(), { type: 'query', value: 'a' })
  const second = transition(first.state, { type: 'query', value: 'b' })
  assert.equal(second.effects[0].type, 'cancel')
  const stale = transition(second.state, { type: 'results', id: first.effects[0].id, items: ['stale'] })
  assert.deepEqual(stale.state.items, [])
  assert.equal(stale.state.pending.id, second.state.pending.id)
})

test('screen back preserves current workspace', () => {
  const first = transition(initialState(), { type: 'screen', name: 'help' })
  assert.deepEqual(transition(first.state, { type: 'back' }).state.screens, [])
})

test('shared navigation trace', async () => {
  const { readFile } = await import('node:fs/promises')
  const trace = JSON.parse(await readFile(new URL('./fixtures/navigation.json', import.meta.url), 'utf8'))
  let state = initialState()
  for (const { event, expect } of trace) {
    state = transition(state, event).state
    const observed = { ...state, pendingId: state.pending?.id, selectedId: state.selected?.id }
    for (const [key, value] of Object.entries(expect)) assert.deepEqual(observed[key], value)
  }
})
