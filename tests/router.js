import { createRouter } from '../src/router.js'

export function testRouter(check) {
  const events = new EventTarget()
  const location = new URL('https://example.test/project/')
  const history = {
    pushState(_state, _title, url) { location.href = url.href },
    replaceState(_state, _title, url) { location.href = url.href }
  }
  const host = { location, history, addEventListener: events.addEventListener.bind(events) }
  const seen = []
  const router = createRouter({ window: host, onChange: path => seen.push(path) })
  router.navigate('/search')
  router.navigate('/search')
  check(seen.join(',') === '/,/search' && location.pathname === '/project/', 'Router publishes once and preserves base path')
  location.hash = '/'
  events.dispatchEvent(new Event('popstate'))
  events.dispatchEvent(new Event('hashchange'))
  check(seen.join(',') === '/,/search,/', 'Router handles history without duplicate events')
  router.navigate('/search?q=two words', { replace: true })
  router.navigate('/search?q=two words')
  check(router.current === '/search?q=two%20words' && seen.length === 4, 'Router deduplicates encoded routes')
  let rejected = false
  try { router.navigate('invalid') } catch { rejected = true }
  check(rejected, 'Router rejects invalid paths')
  router.destroy()
  location.hash = '/other'
  events.dispatchEvent(new Event('hashchange'))
  check(seen.length === 4, 'Router releases listeners')
}
