// Hash routes work on static hosts without server rewrite rules.
export function createRouter({ window: host = window, onChange }) {
  if (typeof onChange !== 'function') throw new TypeError('onChange is required')
  const lifetime = new AbortController()
  const read = () => host.location.hash.slice(1) || '/'
  let current = read()
  function publish() {
    const next = read()
    if (next === current) return
    current = next
    onChange(current)
  }
  host.addEventListener('hashchange', publish, { signal: lifetime.signal })
  host.addEventListener('popstate', publish, { signal: lifetime.signal })
  function navigate(path, { replace = false } = {}) {
    if (lifetime.signal.aborted) return
    if (typeof path !== 'string' || !path.startsWith('/') || path.includes('#')) {
      throw new TypeError('Route must start with / and contain no hash')
    }
    const url = new URL(host.location.href)
    url.hash = path
    if (url.hash.slice(1) === current || (current === '/' && url.hash === '#/')) return
    host.history[replace ? 'replaceState' : 'pushState'](null, '', url)
    publish()
  }
  onChange(current)
  return { navigate, get current() { return current }, destroy: () => lifetime.abort() }
}
