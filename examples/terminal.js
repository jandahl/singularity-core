import { mountTerminal } from '../src/terminal.js'

const records = [
  { id: 'one', label: 'Orion', context: 'Constellation' },
  { id: 'two', label: 'Orion', context: 'Nebula' },
  { id: 'three', label: 'Lyra', context: 'Constellation' }
]
const provider = {
  search(query) {
    return records.filter(item => item.label.toLowerCase().includes(query.toLowerCase()))
      .map(item => ({ ...item, actions: [{ id: 'overview', label: 'Overview' }] }))
  },
  run(item) { return item.label + ' · ' + item.context }
}
mountTerminal(provider, { title: 'Field atlas' })
