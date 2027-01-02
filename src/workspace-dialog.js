import { createDialogHeader } from './dialog-header.js'

// Build a content-sized native dialog with a pinned header. Hosts decide when
// to show it and can animate dismissal in onDismiss.
export function createWorkspaceDialog({ document: doc, heading, content, closeLabel, onDismiss, signal }) {
  const dialog = doc.createElement('dialog')
  dialog.className = 'sg-workspace-dialog'
  const close = doc.createElement('button')
  close.type = 'button'
  close.className = 'sg-workspace-close'
  close.textContent = '×'
  close.setAttribute('aria-label', closeLabel)
  dialog.setAttribute('aria-label', heading.textContent)
  const header = createDialogHeader(heading, close)
  const scroll = doc.createElement('div')
  scroll.className = 'sg-workspace-scroll'
  scroll.append(content)
  dialog.append(header, scroll)
  close.addEventListener('click', onDismiss, { signal })
  dialog.addEventListener('cancel', event => { event.preventDefault(); onDismiss() }, { signal })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) onDismiss()
  }, { signal })
  return { dialog, header, scroll, close }
}
