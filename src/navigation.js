export function navigation({ input, results, card, back }, search) {
  return event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey ||
        event.metaKey || event.shiftKey) return
    if (event.key === 'Escape') {
      event.preventDefault()
      if (card.hidden) input.focus()
      else back.click()
      return
    }
    if (results.hidden || results.inert) return
    if (event.target === input && event.key === 'Enter') {
      event.preventDefault()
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
}
