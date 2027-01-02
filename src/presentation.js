// Hosts can use this with their own persisted preference and URL policy.
export function setSimplePresentation(root, enabled) {
  root.toggleAttribute('data-sg-simple', Boolean(enabled))
}
