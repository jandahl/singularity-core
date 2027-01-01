import { navigation } from './navigation.js'
import { createTasks } from './tasks.js'
import { createView, renderResult } from './view.js'

const DEFAULT_DELAY_MS = 180
export const englishMessages = {
  results: 'Search results', actions: 'Available actions',
  backResults: '← Results', backDetails: '← Details',
  count: n => n + ' available · ↑ ↓ to move · Enter to open',
  empty: 'No matches', searching: 'Searching…', loading: 'Loading…',
  searchError: 'Search failed. Press Enter to retry.',
  actionError: 'Action failed. Select it again to retry.'
}

const instances = new WeakMap()

export function mount(root, provider, options = {}) {
  instances.get(root)?.destroy()
  const { delay = DEFAULT_DELAY_MS, renderResult: row = renderResult, renderOutput = String } =
    typeof options === 'number' ? { delay: options } : options
  const messages = { ...englishMessages, ...options.messages }
  const view = createView(root, options, messages)
  const { dialog, input, hint, results, title, actions, output, back, stage, describeResults } = view
  const tasks = createTasks()
  const searches = createTasks()
  const lifetime = new AbortController()
  const doc = root.ownerDocument
  let origin, active

  function search(event) {
    tasks.cancel()
    const signal = searches.start()
    const query = input.value.trim()
    const retain = options.retainResults && query && root.dataset.stage === 'searching' && results.childElementCount
    results.inert = Boolean(retain)
    if (!retain) results.replaceChildren()
    actions.replaceChildren()
    origin = active = null
    stage(query ? 'searching' : 'idle')
    if (!query) {
      hint.textContent = provider.hint
      return
    }
    if (event?.isComposing) return
    searches.schedule(delay, async () => {
      hint.textContent = messages.searching
      try {
        const response = await provider.search(query, signal)
        async function display(batch, append) {
          if (signal.aborted) return
          const items = Array.isArray(batch) ? batch : batch.items
          const rows = doc.createDocumentFragment()
          for (const item of items) {
            rows.append(view.button(row(item, doc), button => select(item, button)))
          }
          results.inert = false
          if (append) results.append(rows)
          else results.replaceChildren(rows)
          describeResults(batch.notice ?? '')
        }
        if (response?.[Symbol.asyncIterator]) {
          let first = true
          for await (const batch of response) {
            if (signal.aborted) break
            await display(batch, !first)
            first = false
          }
        } else await display(response, false)
      } catch {
        if (signal.aborted) return
        results.inert = false
        if (!results.childElementCount) results.replaceChildren()
        hint.textContent = messages.searchError
      }
    })
  }

  function select(item, button) {
    tasks.cancel()
    origin = button
    dialog?.setAttribute('aria-label', item.label)
    title.textContent = item.label
    view.context.replaceChildren(options.renderDetails?.(item, doc) ?? item.context ?? '')
    stage('selected')
    if (dialog) dialog.scrollTop = 0
    actions.replaceChildren(...item.actions.map(action =>
      view.button(action.label, tool => run(item, action, tool))))
    title.focus()
  }

  async function run(item, action, tool) {
    const actionId = action.id
    const signal = tasks.start()
    active = tool
    stage('workspace', active)
    const full = action.presentation === 'fullscreen'
    view.context.hidden = actions.hidden = full
    if (full) back.focus()
    output.textContent = messages.loading
    try {
      const value = await provider.run(item, actionId, signal)
      if (signal.aborted) return
      output.replaceChildren(renderOutput(value, { item, actionId, signal, document: doc }))
    } catch {
      if (!signal.aborted) output.textContent = messages.actionError
    }
  }

  function goBack() {
    tasks.cancel()
    if (!output.hidden) {
      view.context.hidden = actions.hidden = false
      stage('selected')
      active.focus()
    } else {
      stage('searching')
      describeResults()
      origin.focus()
    }
  }

  function destroy() {
    if (lifetime.signal.aborted) return
    lifetime.abort()
    searches.cancel()
    tasks.cancel()
    view.context.hidden = actions.hidden = false
    view.clear()
    instances.delete(root)
  }

  const listeners = { signal: lifetime.signal }
  input.addEventListener('input', search, listeners)
  input.addEventListener('compositionend', () => search(), listeners)
  dialog?.addEventListener('cancel', event => {
    event.preventDefault()
    goBack()
  }, listeners)
  back.addEventListener('click', goBack, listeners)
  root.addEventListener('keydown', navigation(view, search), listeners)
  const instance = { destroy, focus: () => input.focus() }
  instances.set(root, instance)
  search()
  return instance
}
