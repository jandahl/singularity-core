// The serializable interaction model shared by all frontends.
export const protocolVersion = 1

export function initialState() {
  return { query: '', stage: 'idle', items: [], index: 0, selected: null,
    action: null, actionIndex: 0, lastAction: null, output: null, notice: '', error: '',
    pending: null, searchId: null, sequence: 0, screens: [] }
}

function cancel(state, effects) {
  if (state.pending) effects.push({ type: 'cancel', id: state.pending.id })
  state.pending = null
}

function request(state, effects, type, data) {
  cancel(state, effects)
  const id = ++state.sequence
  state.pending = { id, type }
  effects.push({ type, id, ...data })
}

function available(item) {
  return Array.isArray(item?.actions) ? item.actions : []
}

export function transition(previous, event) {
  const state = { ...previous, screens: [...previous.screens] }
  const effects = []
  switch (event.type) {
    case 'query':
      cancel(state, effects)
      Object.assign(state, { query: String(event.value ?? ''), items: [], index: 0,
        selected: null, action: null, output: null, error: '', notice: '', screens: [] })
      state.stage = state.query.trim() ? 'searching' : 'idle'
      state.searchId = null
      if (state.stage === 'searching' && !event.composing) {
        request(state, effects, 'search', { query: state.query.trim() })
        state.searchId = state.pending.id
      }
      break
    case 'results':
      if (state.pending?.type !== 'search' || state.pending.id !== event.id) break
      state.pending = null
      state.items = Array.isArray(event.items) ? event.items : []
      state.notice = event.notice ?? ''
      state.index = 0
      state.error = ''
      break
    case 'appendResults':
      if (state.searchId !== event.id) break
      state.items = [...state.items, ...(Array.isArray(event.items) ? event.items : [])]
      state.notice = event.notice ?? state.notice
      break
    case 'move':
      if (state.stage === 'searching' && state.items.length)
        state.index = Math.max(0, Math.min(state.items.length - 1, state.index + event.delta))
      break
    case 'focusResult':
      if (state.stage === 'searching' && state.items.length)
        state.index = Math.max(0, Math.min(state.items.length - 1, event.index))
      break
    case 'configureActions':
      if (state.selected) state.selected = { ...state.selected, actions: event.actions }
      break
    case 'select': {
      if (state.stage !== 'searching') break
      const index = event.index ?? state.index
      const item = state.items[index]
      if (!item) break
      cancel(state, effects)
      state.index = index
      state.selected = item
      state.stage = 'selected'
      state.error = ''
      state.action = null
      state.actionIndex = Math.max(0, available(item).findIndex(a => a.id === state.lastAction))
      state.output = null
      break
    }
    case 'moveAction': {
      const count = available(state.selected).length
      if (count) state.actionIndex = (state.actionIndex + event.delta + count) % count
      break
    }
    case 'action':
      if (!state.selected || !available(state.selected).some(a => a.id === event.id)) break
      state.actionIndex = available(state.selected).findIndex(a => a.id === event.id)
      state.action = state.lastAction = event.id
      state.stage = 'workspace'
      state.output = null
      state.error = ''
      request(state, effects, 'run', { item: state.selected, actionId: event.id })
      break
    case 'result':
      if (state.pending?.type !== 'run' || state.pending.id !== event.id) break
      state.pending = null
      state.output = event.value
      break
    case 'error':
      if (state.pending?.id !== event.id) break
      state.pending = null
      state.error = String(event.message ?? 'Operation failed')
      break
    case 'screen':
      state.screens.push(event.name)
      break
    case 'back':
      if (state.screens.length) { state.screens.pop(); break }
      cancel(state, effects)
      state.error = ''
      if (state.stage === 'workspace') {
        state.stage = 'selected'
        state.action = null
        state.output = null
      } else if (state.stage === 'selected') {
        state.stage = state.query.trim() ? 'searching' : 'idle'
        state.selected = null
      }
      break
    case 'reset':
      cancel(state, effects)
      return { state: { ...initialState(), sequence: state.sequence }, effects }
    default:
      throw new Error('Unknown interaction event: ' + event.type)
  }
  return { state, effects }
}
