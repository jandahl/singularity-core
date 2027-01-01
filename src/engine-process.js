// Local JSON-lines transport for non-JavaScript frontends. Stdout is protocol only.
import { createInterface } from 'node:readline'
import { initialState, transition, protocolVersion } from './interaction.js'

let state = initialState()
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity })
for await (const line of lines) {
  let request
  try {
    request = JSON.parse(line)
    if (request.version !== protocolVersion) throw new Error('Unsupported protocol version')
    const result = request.event ? transition(state, request.event) : { state, effects: [] }
    state = result.state
    process.stdout.write(JSON.stringify({ version: protocolVersion, requestId: request.requestId, ...result }) + '\n')
  } catch (error) {
    process.stdout.write(JSON.stringify({ version: protocolVersion, requestId: request?.requestId,
      error: String(error.message) }) + '\n')
  }
}
