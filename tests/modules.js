import { mount } from '../src/singularity.js'
import { initialState, transition } from '../src/interaction.js'

export async function testModules(check) {
  const trace = await fetch(new URL('./fixtures/navigation.json', import.meta.url)).then(response => response.json())
  let state = initialState()
  let matches = true
  for (const { event, expect } of trace) {
    state = transition(state, event).state
    const observed = { ...state, pendingId: state.pending?.id, selectedId: state.selected?.id }
    for (const [key, value] of Object.entries(expect))
      if (JSON.stringify(observed[key]) !== JSON.stringify(value)) matches = false
  }
  check(matches, 'Shared navigation trace in browser')
  const left = document.createElement('section')
  const right = document.createElement('section')
  document.body.append(left, right)
  let release, pending
  const provider = {
    hint: 'Ready',
    search: label => [{ id: 'one', label, context: 'Result', actions: [
      { id: 'slow', label: 'Slow' }, { id: 'fast', label: 'Fast' }
    ] }],
    run(item, action, signal) {
      if (action === 'fast') return { text: item.label }
      pending = signal
      return new Promise(resolve => { release = resolve })
    }
  }
  const first = mount(left, provider, {
    delay: 0,
    label: 'Left',
    retainResults: true,
    messages: { backResults: 'Tilbage', count: n => String(n) },
    renderResult: item => 'Choose ' + item.label,
    renderOutput(value, { document, actionId }) {
      const element = document.createElement('em')
      element.textContent = actionId + ' ' + value.text
      return element
    }
  })
  const second = mount(right, provider, 0)
  const input = left.querySelector('input')
  first.focus()
  check(document.activeElement === input && left.querySelector('label').control === input &&
    input.id !== right.querySelector('input').id, 'Independent input and label associations')
  input.value = 'test'
  input.dispatchEvent(new Event('input'))
  await new Promise(resolve => setTimeout(resolve, 20))
  const row = left.querySelector('[data-sg=results] button')
  check(row.textContent === 'Choose test' && right.dataset.stage === 'idle', 'Custom row and isolated state')
  check(left.querySelector('[data-sg=hint]').textContent === '1', 'Custom count')
  input.dispatchEvent(new Event('input'))
  check(row.isConnected && row.parentElement.inert, 'Previous rows are inert during debounce')
  await new Promise(resolve => setTimeout(resolve, 20))
  left.querySelector('[data-sg=results] button').click()
  check(left.querySelector('[data-sg=back]').textContent === 'Tilbage', 'Custom back label')
  const [slow, fast] = left.querySelectorAll('[data-sg=actions] button')
  slow.click()
  fast.click()
  release({ text: 'late' })
  await Promise.resolve()
  check(pending.aborted && left.querySelector('em').textContent === 'fast test', 'Rich output ignores a late action')
  slow.click()
  const next = mount(left, provider)
  release({ text: 'late' })
  await Promise.resolve()
  first.destroy()
  check(pending.aborted && left.dataset.stage === 'idle' && !left.querySelector('em'), 'Remount aborts pending work')
  next.destroy()
  next.destroy()
  check(!left.childElementCount && right.querySelector('input'), 'Destroy is repeatable and local')
  second.destroy()
  const modal = mount(left, {
    ...provider, search: () => ({ notice: 'Partial', items: [{
      label: 'Star', actions: [{ label: 'Explore', id: 'fast', presentation: 'fullscreen' }]
    }] })
  }, { modal: true, delay: 0, messages: { backResults: 'Return' }, renderDetails: () => '<literal>' })
  const field = left.querySelector('input')
  field.value = 'star'
  field.dispatchEvent(new Event('input'))
  await new Promise(resolve => setTimeout(resolve, 20))
  const modalRow = left.querySelector('button')
  check(left.textContent.includes('Partial'), 'Provider notice')
  modalRow.click()
  const dialog = left.querySelector('dialog')
  const back = dialog.querySelector('button')
  check(back.parentElement.matches('.sg-dialog-header') &&
    dialog.querySelector(':scope > .sg-dialog-header h1'), 'Pinned modal header')
  check(dialog.open && back.textContent === 'Return' && dialog.textContent.includes('<literal>'), 'Localized modal')
  const tool = dialog.querySelector('[data-sg=actions] button')
  tool.click()
  check(tool.parentNode.hidden && document.activeElement === back, 'Fullscreen tool')
  back.click()
  check(document.activeElement === tool, 'Restore tool')
  back.click()
  check(!dialog.open && document.activeElement === modalRow, 'Restore result')
  modal.destroy()
  let releaseBatch
  const nextBatch = new Promise(resolve => { releaseBatch = resolve })
  const stream = mount(left, {
    async *search() {
      yield [{ id: 'a', label: 'First', actions: [] }]
      await nextBatch
      yield [{ id: 'b', label: 'Second', actions: [{ id: 'show', label: 'Show' }] }]
    },
    run: item => item.id
  }, 0)
  const streamInput = left.querySelector('input')
  streamInput.value = 'query'
  streamInput.dispatchEvent(new Event('input'))
  await new Promise(resolve => setTimeout(resolve, 20))
  releaseBatch()
  await new Promise(resolve => setTimeout(resolve, 20))
  const streamRows = left.querySelectorAll('[data-sg=results] button')
  check(streamRows.length === 2, 'Progressive batches append results')
  streamRows[1].click()
  left.querySelector('[data-sg=actions] button').click()
  await Promise.resolve()
  check(left.querySelector('[data-sg=output]').textContent === 'b', 'Progressive result selects its own action')
  stream.destroy()
  left.innerHTML = `<input id="query"><p id="hint"></p><section id="results"></section>
    <article><button id="back"></button><h1 tabindex="-1"></h1><p id="context"></p>
    <div id="actions"></div><section id="output"></section></article>`
  const original = left.querySelector('input')
  const legacy = mount(left, provider, 0)
  original.value = 'classic'
  original.dispatchEvent(new Event('input'))
  await new Promise(resolve => setTimeout(resolve, 20))
  check(left.querySelector('#results strong').textContent === 'classic', 'Original markup and numeric delay')
  legacy.destroy()
  check(original === left.querySelector('input'), 'Preserve host markup on teardown')
  const legacyBack = left.querySelector('#back')
  legacyBack.setAttribute('aria-label', 'Original label')
  const legacyModal = mount(left, provider, { modal: true, delay: 0 })
  legacyModal.destroy()
  check(legacyBack.getAttribute('aria-label') === 'Original label' &&
    !legacyBack.classList.contains('sg-dialog-close') &&
    left.querySelector('article').contains(legacyBack), 'Restore legacy modal controls')
  left.remove()
  right.remove()
}
