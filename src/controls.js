// Native, accessible controls. Labels and content belong to the host.
export function iconButton(doc, label, name) {
  const button = doc.createElement('button')
  button.type = 'button'
  button.className = 'sg-icon-button'
  button.title = label
  button.setAttribute('aria-label', label)
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = doc.createElementNS(svg.namespaceURI, 'path')
  const paths = {
    copy: 'M8 8h12v13H8z M16 8V3H3v13h5',
    share: 'M12 16V3m-5 5 5-5 5 5 M5 12v9h14v-9',
    clear: 'M8 8l8 8m0-8-8 8'
  }
  if (!paths[name]) throw new TypeError('Unknown icon')
  path.setAttribute('d', paths[name])
  svg.append(path)
  button.append(svg)
  return button
}

export function createSearchField(input, { label = 'Clear search', signal } = {}) {
  const doc = input.ownerDocument
  const field = doc.createElement('div')
  field.className = 'sg-search-field'
  input.before(field)
  field.append(input)
  const clear = iconButton(doc, label, 'clear')
  clear.classList.add('sg-clear-search')
  const update = () => { clear.hidden = !input.value }
  clear.addEventListener('click', () => {
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.focus()
  }, { signal })
  input.addEventListener('input', update, { signal })
  field.append(clear)
  update()
  return field
}

export function createLinkActions(doc, {
  text, url, title = '', labels, navigator: nav = doc.defaultView.navigator, signal
}) {
  const group = doc.createElement('div')
  group.className = 'sg-link-actions'
  const status = doc.createElement('span')
  status.className = 'sg-link-status'
  status.setAttribute('role', 'status')
  const copy = iconButton(doc, labels.copy, 'copy')
  const share = iconButton(doc, labels.share, 'share')
  copy.addEventListener('click', async () => {
    try { await nav.clipboard.writeText(text()); status.textContent = labels.textCopied ?? labels.copied }
    catch { status.textContent = labels.copyFailed }
  }, { signal })
  share.addEventListener('click', async () => {
    try {
      if (nav.share) await nav.share({ title, url: url() })
      else { await nav.clipboard.writeText(url()); status.textContent = labels.copied }
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = labels.copyFailed
    }
  }, { signal })
  group.append(copy, share, status)
  return group
}

export function createSearchFilters(doc, { label, fields, values, onChange, signal }) {
  const panel = doc.createElement('details')
  panel.className = 'sg-search-filters'
  const summary = doc.createElement('summary')
  summary.textContent = label
  panel.append(summary)
  panel.addEventListener('keydown', event => event.stopPropagation(), { signal })
  for (const { key, label: name, options } of fields) {
    const wrap = doc.createElement('label')
    wrap.append(doc.createTextNode(name))
    const select = doc.createElement('select')
    for (const [value, text] of options) {
      const option = doc.createElement('option')
      option.value = value
      option.textContent = text
      select.append(option)
    }
    select.value = values[key]
    select.addEventListener('change', () => { values[key] = select.value; onChange(key, select.value) }, { signal })
    wrap.append(select)
    panel.append(wrap)
  }
  return panel
}
