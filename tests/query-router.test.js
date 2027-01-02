import test from 'node:test'
import assert from 'node:assert/strict'
import { createQueryRouter } from '../src/query-router.js'
import { setSimplePresentation } from '../src/presentation.js'

test('query router preserves host parameters and follows history once', () => {
  const events = new EventTarget()
  const host = {
    location: new URL('https://example.test/base/?view=table&word=dog&simple=1'),
    addEventListener: events.addEventListener.bind(events),
    history: {
      pushState(_, __, url) { host.location = new URL(url) },
      replaceState(_, __, url) { host.location = new URL(url) }
    }
  }
  const seen = []
  const router = createQueryRouter({
    window: host, read: url => url.searchParams.get('word') ?? '',
    write: (url, word) => { url.searchParams.set('word', word); return url },
    onChange: word => seen.push(word)
  })
  router.navigate('house & sea')
  router.navigate('house & sea')
  assert.equal(host.location.searchParams.get('simple'), '1')
  assert.equal(host.location.searchParams.get('view'), 'table')
  host.location = new URL('https://example.test/base/?word=dog')
  events.dispatchEvent(new Event('popstate'))
  router.destroy()
  host.location.search = '?word=cat'
  events.dispatchEvent(new Event('popstate'))
  assert.deepEqual(seen, ['dog', 'house & sea', 'dog'])
})

test('simple presentation delegates the host attribute', () => {
  const calls = []
  const root = { toggleAttribute: (...args) => calls.push(args) }
  setSimplePresentation(root, true)
  setSimplePresentation(root, false)
  assert.deepEqual(calls, [['data-sg-simple', true], ['data-sg-simple', false]])
})

test('rejects a writer that mutates the URL to another origin', () => {
  const events = new EventTarget()
  const host = {
    location: new URL('https://example.test/'),
    addEventListener: events.addEventListener.bind(events),
    history: { pushState() { assert.fail('must not navigate') } }
  }
  const router = createQueryRouter({
    window: host, read: url => url.search,
    write(url) { url.hostname = 'other.test'; return url },
    onChange() {}
  })
  assert.throws(() => router.navigate('?word=dog'), /same origin/)
  router.destroy()
})
