import { initialState, transition } from './interaction.js'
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
  let origin, active, interaction = initialState()
  function dispatch(event) {
    const next = transition(interaction, event)
    interaction = next.state
    return next.effects
  }

  function search(event) {
    tasks.cancel()
    const signal = searches.start()
    const query = input.value.trim()
    dispatch({ type: 'query', value: input.value, composing: event?.isComposing })
    const requestId = interaction.pending?.id
    const retain = options.retainResults && query && root.dataset.stage === 'searching' && results.childElementCount
    results.inert = Boolean(retain)
    if (!retain) results.replaceChildren()
    actions.replaceChildren()
    origin = active = null
    stage(interaction.stage)
    if (!query) {
      hint.textContent = provider.hint
      return
    }
    if (event?.isComposing) return
    searches.schedule(delay, async () => {
      hint.textContent = messages.searching
      try {
        const response = await provider.search(query, signal)
        function display(batch, append) {
          if (signal.aborted) return
          const items = Array.isArray(batch) ? batch : batch.items
          dispatch({ type: append ? 'appendResults' : 'results', id: requestId, items, notice: batch.notice })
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
            display(batch, !first)
            first = false
          }
        } else display(response, false)
      } catch {
        if (signal.aborted) return
        dispatch({ type: 'error', id: requestId, message: messages.searchError })
        results.inert = false
        if (!results.childElementCount) results.replaceChildren()
        hint.textContent = messages.searchError
      }
    })
  }

  function select(item, button) {
    tasks.cancel()
    dispatch({ type: 'select', index: interaction.items.indexOf(item) })
    origin = button
    dialog?.setAttribute('aria-label', item.label)
    title.textContent = item.label
    view.context.replaceChildren(options.renderDetails?.(item, doc) ?? item.context ?? '')
    stage(interaction.stage)
    if (dialog) view.card.scrollTop = 0
    actions.replaceChildren(...item.actions.map(action =>
      view.button(action.label, tool => run(item, action, tool))))
    title.focus()
  }

  async function run(item, action, tool) {
    const actionId = action.id
    dispatch({ type: 'action', id: actionId })
    const requestId = interaction.pending?.id
    const signal = tasks.start()
    active = tool
    stage(interaction.stage, active)
    const full = action.presentation === 'fullscreen'
    view.context.hidden = actions.hidden = full
    if (full) back.focus()
    output.textContent = messages.loading
    try {
      const value = await provider.run(item, actionId, signal)
      if (signal.aborted) return
      dispatch({ type: 'result', id: requestId, value })
      output.replaceChildren(renderOutput(value, { item, actionId, signal, document: doc }))
    } catch {
      if (!signal.aborted) {
        dispatch({ type: 'error', id: requestId, message: messages.actionError })
        output.textContent = messages.actionError
      }
    }
  }

  function goBack() {
    tasks.cancel()
    dispatch({ type: 'back' })
    if (!output.hidden) {
      view.context.hidden = actions.hidden = false
      stage(interaction.stage)
      active.focus()
    } else {
      stage(interaction.stage)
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
