// Keep the heading and its navigation control outside the scrolling content.
// The caller supplies both elements so their labels and event handlers survive.
export function createDialogHeader(heading, close) {
  close.classList.add('sg-dialog-close')
  if (heading.parentElement?.matches('.sg-dialog-header')) return heading.parentElement
  const header = heading.ownerDocument.createElement('header')
  header.className = 'sg-dialog-header'
  header.append(heading, close)
  return header
}
