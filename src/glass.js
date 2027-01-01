// Optional decorative glass surfaces. The host owns the interactive content.
import { attach, probeCapabilities } from './liquidglass-vendor.js'

export const glassVersion = '0.12.0'

// SVG content requires an explicit source outside the surface. Keep this choice
// separate from attachment so hosts can test their capability policy.
export function glassBackend(capabilities, hasSource) {
  if (capabilities.reducedTransparency) return 'css-fallback'
  if (capabilities.backdropFilterUrl) return 'css-svg'
  if (capabilities.svgFilterOnContent && hasSource) return 'svg-content'
  return 'css-fallback'
}

export function attachGlass(surface, options = {}) {
  const { backdrop = null, backend, ...material } = options
  const source = typeof backdrop === 'string' ? surface.ownerDocument.querySelector(backdrop) : backdrop
  if (source && (source === surface || surface.contains(source))) {
    throw new TypeError('The glass source must be outside the surface')
  }
  const capabilities = probeCapabilities()
  const forced = globalThis.matchMedia?.('(forced-colors: active)').matches ||
    globalThis.matchMedia?.('(prefers-contrast: more)').matches
  // The host can keep the surface mounted while its dialog opens and closes.
  const previous = surface.getAttribute('data-liquid-glass-ignore')
  surface.setAttribute('data-liquid-glass-ignore', '')
  const handle = attach(surface, {
    preset: 'clear', shape: 'rounded', physics: false,
    ...material, backdrop: source,
    backend: forced ? 'css-fallback' : backend ?? glassBackend(capabilities, Boolean(source))
  })
  let destroyed = false
  return {
    get backend() { return handle.backend },
    set(next) { if (!destroyed) handle.set(next) },
    destroy() {
      if (destroyed) return
      destroyed = true
      handle.destroy()
      if (previous === null) surface.removeAttribute('data-liquid-glass-ignore')
      else surface.setAttribute('data-liquid-glass-ignore', previous)
    }
  }
}
