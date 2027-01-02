import { createDialogHeader } from './dialog-header.js'

let serial = 0

// Only static markup and generated IDs go through the HTML parser.
function createMarkup(root, options) {
  let id
  do {
    id = 'singularity-' + ++serial
  } while (root.ownerDocument.getElementById(id + '-query') ||
           root.ownerDocument.getElementById(id + '-hint'))
  root.innerHTML = `
    <label for="${id}-query"></label>
    <input id="${id}-query" data-sg="query" type="text" autocomplete="off"
      spellcheck="false" aria-describedby="${id}-hint">
    <p id="${id}-hint" data-sg="hint" role="status"></p>
    <section data-sg="results"></section>
    <article hidden>
      <button type="button" data-sg="back"></button>
      <h1 tabindex="-1"></h1>
      <p data-sg="context"></p>
      <div data-sg="actions" role="group"></div>
      <section data-sg="output" aria-live="polite" hidden></section>
    </article>`
  root.querySelector('label').textContent = options.label ?? 'Search'
  root.querySelector('input').placeholder = options.placeholder ?? 'Start typing…'
}

export function createView(root, options, messages) {
  const generated = !root.innerHTML.trim()
  if (generated) createMarkup(root, options)
  const find = name => {
    const element = root.querySelector(`[data-sg="${name}"], #${name}`)
    if (!element) throw new Error('Missing Singularity element: ' + name)
    element.dataset.sg = name
    return element
  }
  const input = find('query'), hint = find('hint'), results = find('results')
  const card = root.querySelector('article'), title = root.querySelector('h1')
  if (!card || !title) throw new Error('Expected an article and h1 in Singularity root')
  const back = find('back'), context = find('context')
  const backLabel = back.getAttribute('aria-label')
  const hadCloseClass = back.classList.contains('sg-dialog-close')
  const actions = find('actions'), output = find('output')
  if (generated || options.messages) {
    results.setAttribute('aria-label', messages.results)
    actions.setAttribute('aria-label', messages.actions)
  }
  const dialog = options.modal ? root.ownerDocument.createElement('dialog') : null
  if (dialog) {
    card.before(dialog)
    dialog.append(createDialogHeader(title, back), card)
    dialog.dataset.sg = 'dialog'
  }
  root.classList.add('singularity')

  function stage(name, active) {
    root.dataset.stage = name
    card.hidden = name === 'idle' || name === 'searching'
    if (dialog) {
      if (card.hidden) dialog.close()
      else if (!dialog.open) dialog.showModal()
    }
    results.hidden = !card.hidden
    output.hidden = name !== 'workspace'
    if (output.hidden) output.replaceChildren()
    back.textContent = output.hidden ? messages.backResults : messages.backDetails
    if (dialog) back.setAttribute('aria-label', back.textContent)
    hint.textContent = ''
    for (const button of actions.children) {
      button.setAttribute('aria-pressed', String(button === active))
    }
  }

  let notice = ''
  function describeResults(message = notice) {
    notice = message
    const count = results.childElementCount
    hint.textContent = [notice, count ? messages.count(count) : messages.empty].filter(Boolean).join(' · ')
  }

  function button(content, onClick) {
    const element = root.ownerDocument.createElement('button')
    element.type = 'button'
    element.append(content)
    element.onclick = () => onClick(element)
    return element
  }

  function clear() {
    results.inert = false
    stage('idle')
    results.replaceChildren()
    actions.replaceChildren()
    title.textContent = context.textContent = ''
    root.classList.remove('singularity')
    delete root.dataset.stage
    if (dialog) {
      if (!hadCloseClass) back.classList.remove('sg-dialog-close')
      if (backLabel === null) back.removeAttribute('aria-label')
      else back.setAttribute('aria-label', backLabel)
      card.prepend(back, title)
    }
    dialog?.replaceWith(card)
    if (generated) root.replaceChildren()
  }

  return { dialog, input, hint, results, card, title, back, context, actions, output,
    stage, describeResults, button, clear }
}

export function renderResult(item, doc) {
  const row = doc.createDocumentFragment()
  const label = doc.createElement('strong')
  const context = doc.createElement('small')
  label.textContent = item.label
  context.textContent = item.context
  row.append(label, context)
  return row
}
