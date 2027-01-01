# Shared interaction engine and terminal frontends

Singularity Core provides a browser shell, a Node terminal renderer and a Python
Textual frontend. All use `src/interaction.js` for query, selection, action
availability, navigation, cancellation and screen history. The renderers own
layout, focus, key translation and presentation. Application providers own data,
operations, settings content and specialized screens.

## JavaScript

The existing browser `mount` API remains available. For a terminal:

```js
import { mountTerminal } from './src/terminal.js'

mountTerminal({
  async search(query, signal) {
    return [{ id: query, label: query, context: 'Typed text',
      actions: [{ id: 'show', label: 'Show' }] }]
  },
  async run(item, actionId, signal) { return item.label }
})
```

Run `node examples/terminal.js` in a terminal. The renderer accepts input and
output streams, a debounce delay, formatRow and formatOutput hooks, and
`shortcuts` mapping Ctrl keys to named screens. Supply screen render functions
through `screens`. Call `destroy()` to restore terminal settings and cancel work.

## Python

Install Node.js 18 or newer and Python 3.9 or newer. From a core checkout:

```sh
python3 -m pip install -e '.[tui]'
python3 examples/textual.py
```

`singularity_core.app.SingularityApp` accepts a provider with `search(query)`
and `run(item, action_id)`. Both may be async. Return JSON-compatible result
records with stable IDs, labels, contexts and actions. Use Textual subclasses
and `Navigation` when an application needs its own layout, as acl-inspector
does. Close the navigation instance when the application unmounts.

```python
from singularity_core import Navigation

navigation = Navigation()
try:
    navigation.query("example")
    navigation.results(2)
    navigation.send("move", delta=1)
    navigation.select(1, [{"id": "show", "label": "Show"}])
    navigation.action("show")
    navigation.send("back")
finally:
    navigation.close()
```

The Python package bundles the same JavaScript files at wheel build time.
Build a wheel with `python3 -m build` and install the wheel with its `[tui]`
extra. For development, an editable install uses the checkout's source files.
Node runs locally through a JSON-lines process. No network service is needed.

## Protocol and lifecycle

Each engine has independent state. Requests contain `version`, `requestId` and
an optional `event`. Responses repeat the version and request ID and contain
`state` and `effects`, or an `error`. The bridge reserves stdout for protocol
messages. The host executes search and run effects and returns their IDs with
results or errors. A new query or action emits cancellation for the old request.
Late responses are ignored. Hosts keep their original application objects
locally when they cannot be serialized.

See `src/interaction.js` for event definitions. Changes to the wire contract
require a protocol version decision and tests for both adapters. Native
widgets and application specific screens can be extended without changing the
engine.

## Verification

```sh
npm test
PYTHONPATH=python python3 -m unittest discover -s tests -p test_python.py
python3 -m unittest discover -s tests -p test_textual.py
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `/tests/` for the browser checks. The Textual test requires the tui extra.
The tests cover independent engines, stale requests, selection restoration,
action navigation and frontend input.

## Migrating an existing Textual application

Keep the application's data loaders, actions, custom detail widgets and modal
screens. Replace its search, result list and action tab widgets with
`singularity_core.widgets.SearchBar`, `SuggestionList` and `ActionTabs`.
Pass the same `Navigation` instance to all three. Subclass the result widget's
`format_result` hook for application specific presentation, and call
`set_allowed` when capabilities change. The shared widgets emit Textual
messages so existing application handlers can run the relevant operations.

Use `singularity_core.keys.route_keys` for the main screen. Route modal
screens through the engine's `screen` and `back` events and let Textual own
their widgets and focus. See acl-inspector's `tui/app.py` and widget adapters
for a working example. Keep the original result objects in the host, and pass
only indexes and action descriptors into Navigation when objects contain
non-JSON values.

Install the core checkout before installing a downstream project that pins
version 0.2.0. For a released version, use a matching wheel from the chosen
distribution channel. This checkout has not been published to a registry.

For custom Textual modals, subclass `SingularityModalScreen` for the default
Escape binding, and call `push_named_screen` on a host using
`ScreenNavigationMixin`. The mixin tracks the shared screen history and
preserves the host's dismissal callback.

## Adopting in a static site

Keep the existing browser module imports and include `src/interaction.js`
alongside `src/singularity.js` in the deployed assets and offline cache. Sites
using the router also need `src/router.js`. Progressive search providers may
return an async iterator of result batches. The browser and Node terminal
renderers append later batches and discard results from cancelled searches.

The shared navigation trace in `tests/fixtures/navigation.json` is checked
by Node, Python through the bridge, and the browser test page.
