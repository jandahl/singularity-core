import { createSearchField, createSearchFilters, createLinkActions } from '../src/controls.js'
import { createWorkspaceDialog } from '../src/workspace-dialog.js'
import { attachGlass } from '../src/glass.js'

// Browser regressions for the reusable controls exercised by consuming apps.
export async function testControls(check) {
  const host = document.createElement('section')
  document.body.append(host)
  const lifetime = new AbortController()
  const { signal } = lifetime
  try {
    const input = document.createElement('input')
    const label = document.createElement('label')
    input.id = 'control-test-search'
    label.htmlFor = input.id
    label.textContent = 'Search'
    host.append(label, input)
    const field = createSearchField(input, { label: 'Clear search', signal })
    const clear = field.querySelector('button')
    check(clear.hidden && label.control === input, 'Empty search hides clear control')
    let changes = 0
    input.addEventListener('input', () => changes++, { signal })
    input.value = 'house'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    check(!clear.hidden && clear.getAttribute('aria-label') === 'Clear search', 'Clear control has an accessible name')
    clear.click()
    check(input.value === '' && clear.hidden && changes === 2 && document.activeElement === input,
      'Clearing dispatches input and restores focus')

    const values = { source: 'all' }
    let selected
    const filters = createSearchFilters(document, {
      label: 'Filters', values, signal,
      fields: [{ key: 'source', label: 'Source', options: [['all', 'All'], ['one', 'One']] }],
      onChange: (key, value) => { selected = [key, value] }
    })
    host.append(filters)
    const select = filters.querySelector('select')
    select.value = 'one'
    select.dispatchEvent(new Event('change'))
    check(values.source === 'one' && selected.join() === 'source,one' &&
      select.parentElement.textContent.includes('Source'), 'Filters update values and notify the host')

    const copied = []
    const links = createLinkActions(document, {
      text: () => 'literal <word>', url: () => 'https://example.test/?word=dog',
      labels: { copy: 'Copy word', share: 'Share link', textCopied: 'Word copied',
        copied: 'Link copied', copyFailed: 'Copy failed' },
      navigator: { clipboard: { async writeText(value) { copied.push(value) } } }, signal
    })
    host.append(links)
    const [copy, share] = links.querySelectorAll('button')
    copy.click()
    await Promise.resolve()
    check(copied[0] === 'literal <word>' && links.querySelector('[role=status]').textContent === 'Word copied',
      'Copy action announces success')
    share.click()
    await Promise.resolve()
    check(copied[1] === 'https://example.test/?word=dog' &&
      links.querySelector('[role=status]').textContent === 'Link copied', 'Share falls back to copying the URL')

    const heading = document.createElement('h2')
    heading.textContent = 'Workspace'
    const content = document.createElement('p')
    content.textContent = 'Content'
    let dismissals = 0
    const workspace = createWorkspaceDialog({
      document, heading, content, closeLabel: 'Close workspace', signal,
      onDismiss() { dismissals++; workspace.dialog.close() }
    })
    host.append(workspace.dialog)
    workspace.dialog.showModal()
    check(workspace.dialog.open && workspace.header.contains(heading) &&
      !workspace.scroll.contains(heading) && workspace.scroll.contains(content), 'Workspace pins its heading outside the scroll area')
    workspace.close.click()
    check(!workspace.dialog.open && dismissals === 1, 'Workspace close invokes dismissal')
    workspace.dialog.showModal()
    workspace.dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    check(!workspace.dialog.open && dismissals === 2, 'Workspace cancel invokes dismissal')
    lifetime.abort()
    workspace.close.click()
    check(dismissals === 2, 'Aborting removes workspace listeners')
    const glass = attachGlass({ closest: () => true })
    check(glass.backend === 'off', 'Simple presentation avoids glass attachment')
    glass.destroy()
  } finally {
    lifetime.abort()
    host.remove()
  }
}
