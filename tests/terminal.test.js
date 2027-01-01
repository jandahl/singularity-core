import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mountTerminal } from '../src/terminal.js'

test('terminal uses shared search, action and back state', async () => {
  const input = new EventEmitter()
  input.resume = input.pause = () => {}
  const output = new EventEmitter()
  output.columns = 80
  output.rows = 24
  let rendered = ''
  output.write = text => { rendered = text }
  const terminal = mountTerminal({
    search: query => [{ id: query, label: query, actions: [{ id: 'show', label: 'Show' }] }],
    run: item => 'Result ' + item.label
  }, { input, output, delay: 0 })
  try {
    input.emit('keypress', 'a', { name: 'a' })
    await new Promise(resolve => setTimeout(resolve, 20))
    input.emit('keypress', '', { name: 'return' })
    input.emit('keypress', '', { name: 'return' })
    await Promise.resolve()
    assert.equal(terminal.getState().stage, 'workspace')
    assert.match(rendered, /Result a/)
    input.emit('keypress', '', { name: 'escape' })
    input.emit('keypress', '', { name: 'escape' })
    assert.equal(terminal.getState().stage, 'searching')
    assert.equal(terminal.getState().query, 'a')
  } finally { terminal.destroy() }
})

test('terminal streams results and cancels older searches', async () => {
  const input = new EventEmitter()
  input.resume = input.pause = () => {}
  const output = new EventEmitter()
  output.write = () => {}
  let release, firstSignal
  const pause = new Promise(resolve => { release = resolve })
  const terminal = mountTerminal({
    async *search(query, signal) {
      if (query === 'f') {
        firstSignal = signal
        yield [{ id: 'first', label: 'First', actions: [] }]
        await pause
        yield [{ id: 'stale', label: 'Stale', actions: [] }]
      } else yield [{ id: 'fresh', label: query, actions: [] }]
    },
    run() {}
  }, { input, output, delay: 0 })
  try {
    input.emit('keypress', 'f', { name: 'f' })
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(terminal.getState().items[0].id, 'first')
    input.emit('keypress', 'x', { name: 'x' })
    assert.equal(firstSignal.aborted, true)
    release()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.deepEqual(terminal.getState().items.map(item => item.id), ['fresh'])
  } finally { terminal.destroy() }
})
