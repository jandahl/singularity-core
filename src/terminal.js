import { emitKeypressEvents } from 'node:readline'
import { initialState, transition } from './interaction.js'

// The terminal owns input and drawing. Providers own data and operations.
export function mountTerminal(provider, options = {}) {
  const input = options.input ?? process.stdin
  const output = options.output ?? process.stdout
  let state = initialState(), timer, closed = false, focus = 'query', cursor = 0, scroll = 0
  const controllers = new Map()
  const delay = options.delay ?? 180
  const clean = value => String(value ?? '').replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')
  const line = value => clean(value).slice(0, Math.max(1, (output.columns ?? 80) - 1))
  const screens = options.screens ?? {}
  function draw() {
    if (closed) return
    const rows = [options.title ?? 'Singularity', '']
    const screen = state.screens.at(-1)
    if (screen) {
      const view = screens[screen]
      rows.push(...(typeof view === 'function' ? view(state) : view?.render?.(state) ?? [screen]))
    } else {
      const chars = Array.from(state.query)
      const query = focus === 'query'
        ? chars.slice(0, cursor).join('') + '▏' + chars.slice(cursor).join('')
        : state.query
      rows.push('Search: ' + query, '')
      if (state.stage === 'idle' || state.stage === 'searching') {
        const height = Math.max(1, (output.rows ?? 24) - 8)
        const start = Math.max(0, state.index - height + 1)
        state.items.slice(start, start + height).forEach((item, offset) =>
          rows.push((start + offset === state.index ? '▶ ' : '  ') +
            (options.formatRow?.(item) ?? [item.label, item.context].filter(Boolean).join(' · '))))
      } else {
        rows.push(state.selected?.label ?? '', state.selected?.context ?? '')
        rows.push((state.selected?.actions ?? []).map((a, i) => i === state.actionIndex ? '[' + a.label + ']' : a.label).join('  ·  '))
        if (state.stage === 'workspace') {
          const content = options.formatOutput?.(state.output, state) ?? state.output
          rows.push('', ...(Array.isArray(content) ? content : [content == null ? 'Loading…' : String(content)]))
        }
      }
    }
    const height = Math.max(4, output.rows ?? 24)
    const bodyHeight = height - 2
    scroll = Math.max(0, Math.min(scroll, Math.max(0, rows.length - bodyHeight)))
    const visible = rows.slice(scroll, scroll + bodyHeight)
    while (visible.length < bodyHeight) visible.push('')
    visible.push(state.error || state.notice || (state.pending ? 'Working…' : ''),
      '↑ ↓ select · Enter open · Tab actions · PgUp/PgDn scroll · Esc back · Ctrl+C quit')
    output.write('\x1b[H\x1b[2J' + visible.map(line).join('\n'))
  }
  function dispatch(event) {
    if (closed) return
    if (event.type === 'query' || event.type === 'reset') {
      clearTimeout(timer)
      for (const controller of controllers.values()) controller.abort()
      controllers.clear()
    }
    const result = transition(state, event)
    state = result.state
    if (['query', 'select', 'action', 'back', 'screen'].includes(event.type)) scroll = 0
    for (const effect of result.effects) {
      if (effect.type === 'cancel') {
        clearTimeout(timer)
        controllers.get(effect.id)?.abort()
        controllers.delete(effect.id)
      } else {
        const current = new AbortController()
        controllers.set(effect.id, current)
        const work = async () => {
          try {
            const value = effect.type === 'search'
              ? await provider.search(effect.query, current.signal)
              : await provider.run(effect.item, effect.actionId, current.signal)
            if (current.signal.aborted) return
            if (effect.type === 'search') {
              const display = (batch, append) => {
                if (!current.signal.aborted) dispatch({ type: append ? 'appendResults' : 'results',
                  id: effect.id, items: Array.isArray(batch) ? batch : batch.items, notice: batch?.notice })
              }
              if (value?.[Symbol.asyncIterator]) {
                let first = true
                for await (const batch of value) {
                  if (current.signal.aborted) break
                  display(batch, !first)
                  first = false
                }
              } else display(value, false)
            } else dispatch({ type: 'result', id: effect.id, value })
          } catch (error) {
            if (!current.signal.aborted) dispatch({ type: 'error', id: effect.id, message: error.message })
          } finally {
            controllers.delete(effect.id)
          }
        }
        if (effect.type === 'search') timer = setTimeout(work, delay)
        else void work()
      }
    }
    draw()
  }
  function keypress(str, key = {}) {
    if (key.ctrl && key.name === 'c') return destroy()
    const screen = state.screens.at(-1)
    if (key.name === 'pageup' || key.name === 'pagedown') {
      scroll += (key.name === 'pageup' ? -1 : 1) * Math.max(1, (output.rows ?? 24) - 4)
      draw()
      return
    }
    if (screen && key.name !== 'escape') {
      screens[screen]?.handleKey?.(str, key, { state, dispatch })
      draw()
      return
    }
    if (!screen && key.ctrl && options.shortcuts?.[key.name]) {
      dispatch({ type: 'screen', name: options.shortcuts[key.name] })
      return
    }
    if (key.name === 'escape') {
      dispatch({ type: 'back' })
      if (state.stage === 'searching') focus = 'query'
      return
    }
    if (state.screens.length) return
    if (state.stage === 'idle' || state.stage === 'searching') {
      if (key.name === 'up' || key.name === 'down') {
        focus = 'results'
        dispatch({ type: 'move', delta: key.name === 'up' ? -1 : 1 })
      } else if (key.name === 'return') {
        dispatch({ type: 'select' })
      } else if (['left', 'right', 'home', 'end'].includes(key.name)) {
        const length = Array.from(state.query).length
        if (focus !== 'query') cursor = length
        focus = 'query'
        cursor = key.name === 'home' ? 0 : key.name === 'end' ? length :
          Math.max(0, Math.min(length, cursor + (key.name === 'left' ? -1 : 1)))
        draw()
      } else if (key.name === 'backspace' || key.name === 'delete') {
        const chars = Array.from(state.query)
        if (focus !== 'query') cursor = chars.length
        focus = 'query'
        if (key.name === 'backspace' && cursor > 0) chars.splice(--cursor, 1)
        if (key.name === 'delete') chars.splice(cursor, 1)
        dispatch({ type: 'query', value: chars.join('') })
      } else if (str && !key.ctrl && !key.meta && !/^f\d+$/.test(key.name ?? '') && !/[\x00-\x1f\x7f]/.test(str)) {
        const chars = Array.from(state.query)
        if (focus !== 'query') cursor = chars.length
        focus = 'query'
        chars.splice(cursor, 0, ...Array.from(str))
        cursor += Array.from(str).length
        dispatch({ type: 'query', value: chars.join('') })
      }
    } else {
      const actions = state.selected?.actions ?? []
      if ((key.name === 'tab' || key.name === 'right' || key.name === 'left') && actions.length) {
        dispatch({ type: 'moveAction', delta: key.name === 'left' || key.shift ? -1 : 1 })
      } else if (key.name === 'return' && actions[state.actionIndex]) {
        dispatch({ type: 'action', id: actions[state.actionIndex].id })
      } else if (str && !key.ctrl && !key.meta && !/^f\d+$/.test(key.name ?? '') && !/[\x00-\x1f\x7f]/.test(str)) {
        if (state.stage === 'workspace') dispatch({ type: 'back' })
        dispatch({ type: 'back' })
        focus = 'query'
        cursor = Array.from(state.query).length + Array.from(str).length
        dispatch({ type: 'query', value: state.query + str })
      }
    }
  }
  function destroy() {
    if (closed) return
    closed = true
    clearTimeout(timer)
    for (const controller of controllers.values()) controller.abort()
    controllers.clear()
    input.off('keypress', keypress)
    output.off('resize', draw)
    if (input.isTTY) input.setRawMode(false)
    input.pause()
    output.write('\x1b[?25h\x1b[0m\n')
    options.onClose?.()
  }
  emitKeypressEvents(input)
  if (input.isTTY) input.setRawMode(true)
  input.resume()
  input.on('keypress', keypress)
  output.on('resize', draw)
  output.write('\x1b[?25l')
  draw()
  return { dispatch, destroy, getState: () => state }
}
