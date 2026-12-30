import { mount } from '../src/singularity.js'

export async function testModules(check) {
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
  row.click()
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
  left.remove()
  right.remove()
}
