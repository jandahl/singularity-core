export function mount(root, provider, delay = 180) {
  const find = selector => root.querySelector(selector)
  const input = find('#query'), hint = find('#hint'), results = find('#results')
  const card = find('article'), back = find('#back'), title = find('h1')
  const actions = find('#actions'), output = find('#output')
  let timer, controller, origin, active

  // Invalidate immediately, including the interval before the next search starts.
  function supersede() {
    clearTimeout(timer)
    controller?.abort()
    controller = new AbortController()
    return controller.signal
  }

  function stage(name) {
    root.dataset.stage = name
    card.hidden = name === 'idle' || name === 'searching'
    results.hidden = !card.hidden
    output.hidden = name !== 'workspace'
    back.textContent = output.hidden ? '← Results' : '← Details'
    hint.textContent = name === 'idle' ? provider.hint : ''
    for (const button of actions.children) {
      button.setAttribute('aria-pressed', String(!output.hidden && button === active))
    }
  }

  function describeResults() {
    const count = results.childElementCount
    hint.textContent = count ? count + ' available · ↑ ↓ to move · Enter to open' : 'No matches'
  }

  function search(event) {
    const signal = supersede()
    const query = input.value.trim()
    results.replaceChildren()
    stage(query ? 'searching' : 'idle')
    if (!query || event?.isComposing) return
    hint.textContent = 'Searching…'
    timer = setTimeout(async () => {
      try {
        const items = await provider.search(query, signal)
        if (signal.aborted) return
        for (const item of items) {
          const button = document.createElement('button')
          const label = document.createElement('strong')
          const context = document.createElement('small')
          label.textContent = item.label
          context.textContent = item.context
          button.append(label, context)
          button.onclick = () => select(item, button)
          results.append(button)
        }
        describeResults()
      } catch {
        if (!signal.aborted) hint.textContent = 'Search failed. Press Enter to retry.'
      }
    }, delay)
  }

  function select(item, button) {
    supersede()
    origin = button
    stage('selected')
    title.textContent = item.label
    find('#context').textContent = item.context
    actions.replaceChildren()
    for (const action of item.actions) {
      const tool = document.createElement('button')
      tool.textContent = action.label
      tool.onclick = async () => {
        const signal = supersede()
        active = tool
        stage('workspace')
        output.textContent = 'Loading…'
        try {
          const value = await provider.run(item, action.id, signal)
          if (!signal.aborted) output.textContent = value
        } catch {
          if (!signal.aborted) output.textContent = 'Action failed. Select it again to retry.'
        }
      }
      actions.append(tool)
    }
    title.focus()
  }

  back.onclick = () => {
    supersede()
    if (!output.hidden) {
      stage('selected')
      active.focus()
    } else {
      stage('searching')
      describeResults()
      origin.focus()
    }
  }
  input.oninput = search
  input.oncompositionend = () => search()
  root.onkeydown = event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === 'Escape') {
      event.preventDefault()
      if (card.hidden) input.focus()
      else back.click()
      return
    }
    if (results.hidden) return
    if (event.target === input && event.key === 'Enter') {
      if (results.firstChild) results.firstChild.click()
      else search()
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const index = [...results.children].indexOf(event.target)
      const next = index + (event.key === 'ArrowDown' ? 1 : -1)
      if (next < 0) input.focus()
      else results.children[next]?.focus()
    }
  }
  stage('idle')
}
