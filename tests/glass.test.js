import test from 'node:test'
import assert from 'node:assert/strict'
import { glassBackend, glassVersion } from '../src/glass.js'

test('glass selects live rendering when supported', () => {
  assert.equal(glassVersion, '0.12.0')
  assert.equal(glassBackend({ backdropFilterUrl: true }, true), 'css-svg')
  assert.equal(glassBackend({ svgFilterOnContent: true }, true), 'svg-content')
  assert.equal(glassBackend({ svgFilterOnContent: true }, false), 'css-fallback')
  assert.equal(glassBackend({ backdropFilterUrl: true, reducedTransparency: true }, true), 'css-fallback')
})
