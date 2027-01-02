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
  if (surface.closest('[data-sg-simple]')) {
    return { backend: 'off', set() {}, destroy() {} }
  }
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
  let frame = 0
  let observer
  // The upstream content backend can skip mutations whose target box does
  // not intersect the lens. A host may use a broad source such as body,
  // where changes in descendants still need to reach a visible lens.
  if (source && handle.backend === 'svg-content' && typeof MutationObserver !== 'undefined') {
    const ignored = node => {
      const element = node.nodeType === 1 ? node : node.parentElement
      return Boolean(element?.closest('[data-liquid-glass], [data-liquid-glass-layer], [data-liquid-glass-ignore]'))
    }
    observer = new MutationObserver(records => {
      if (frame || !records.some(record => {
        // A clone may have been removed before its queued records arrive.
        // Its former ancestor can no longer identify it as a glass layer.
        if (!record.target.isConnected || ignored(record.target)) return false
        if (record.type === 'childList') {
          return [...record.addedNodes, ...record.removedNodes].some(node => !ignored(node))
        }
        return true
      })) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (destroyed || handle.backend !== 'svg-content') return
        handle.set({ backdrop: null })
        handle.set({ backdrop: source })
      })
    })
    observer.observe(source, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'value'] })
  }
  return {
    get backend() { return handle.backend },
    set(next) { if (!destroyed) handle.set(next) },
    destroy() {
      if (destroyed) return
      destroyed = true
      observer?.disconnect()
      if (frame) cancelAnimationFrame(frame)
      handle.destroy()
      if (previous === null) surface.removeAttribute('data-liquid-glass-ignore')
      else surface.setAttribute('data-liquid-glass-ignore', previous)
    }
  }
}
