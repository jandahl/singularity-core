// A query-string router for static hosts. The host owns the route codec and
// decides which parameters to preserve when navigating.
export function createQueryRouter({ window: host = window, read, write, onChange,
  equals = (a, b) => a === b }) {
  if (![read, write, onChange].every(fn => typeof fn === 'function'))
    throw new TypeError('read, write and onChange are required')
  const lifetime = new AbortController()
  let current = read(new URL(host.location.href))
  function publish() {
    const next = read(new URL(host.location.href))
    if (equals(next, current)) return
    current = next
    onChange(current)
  }
  host.addEventListener('popstate', publish, { signal: lifetime.signal })
  function navigate(route, { replace = false } = {}) {
    if (lifetime.signal.aborted || equals(route, current)) return
    const url = new URL(host.location.href)
    const origin = url.origin
    const result = write(url, route) ?? url
    if (result.origin !== origin) throw new TypeError('Route must remain on the same origin')
    host.history[replace ? 'replaceState' : 'pushState'](null, '', result)
    publish()
  }
  onChange(current)
  return { navigate, get current() { return current }, destroy: () => lifetime.abort() }
}
