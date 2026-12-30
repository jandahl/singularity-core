// Local demonstration data. Labels need not be unique.
const entries = [
  ['mars', 'Mars', 'Planet', 'The fourth planet from the Sun.', 'Look for a steady, reddish point.'],
  ['moon', 'Moon', 'Satellite', 'Earth’s natural satellite.', 'Look along the boundary between sunlight and shadow for crater relief.'],
  ['mercury', 'Mercury', 'Planet', 'The planet closest to the Sun.', 'Mercury stays close to the Sun in our sky.'],
  ['orion', 'Orion', 'Constellation', 'A constellation marked by three stars in a row.', 'Start with the three stars of the belt.'],
  ['m42', 'Orion', 'Nebula · M42', 'A region of star formation in Orion’s sword.', 'Look below the belt for a hazy patch.']
]

export const atlas = {
  hint: 'Try “Orion”, “planet” or a name of your own.',
  async search(query, signal) {
    signal.throwIfAborted()
    const hits = entries.filter(([, name, kind]) =>
      (name + ' ' + kind).toLowerCase().includes(query.toLowerCase()))
    return [
      ...hits.map(([id, label, context]) => ({
        id, label, context, actions: [
          { id: 'about', label: 'Overview' },
          { id: 'observe', label: 'Observing notes' }
        ]
      })),
      { id: 'text:' + query, label: query, context: 'Use typed text',
        actions: [{ id: 'draft', label: 'Draft a field note' }] }
    ]
  },
  async run(item, action, signal) {
    signal.throwIfAborted()
    if (action === 'draft') return 'Target — ' + item.label + '\nDate —\nLocation —\nObservations —'
    const entry = entries.find(([id]) => id === item.id)
    return entry[action === 'about' ? 3 : 4]
  }
}
