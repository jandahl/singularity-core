# Singularity Core

A search-first web starter kit. Type something, pick a result, then choose what to do with it. Return to the same result without repeating your search.

The included **Field atlas** runs entirely in the browser. It uses local sample records and plain HTML, CSS and JavaScript. No build, package installation, backend or external assets are required.

## Run locally

```sh
git clone https://github.com/jandahl/singularity-core.git
cd singularity-core
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the demo](http://127.0.0.1:8000/). Use HTTP because the example imports ES modules. Any static server can serve these files, including from a subdirectory.

1. Type **Orion** and use ↓ twice to highlight the nebula.
2. Press Enter, then Tab and Enter to open Overview.
3. Press Escape twice to return to the nebula row.
4. Try an unknown name and choose the typed text to generate a field note template. The sample saves nothing.

Read the [interaction guide](INTERACTION.md) for the navigation rules and design rationale.

## Make it yours

- Edit the title, label, placeholder and theme controls in [index.html](index.html). Preserve the element IDs and structure used by the shell.
- Adjust palette variables and layout in [src/singularity.css](src/singularity.css).
- Replace [sample.js](sample.js) with your own adapter and update the import and mount call in index.html. Keep application data and ranking in the adapter.
- [src/singularity.js](src/singularity.js) owns focus, stages, debouncing, cancellation and rendering. Mount it once per page.

### Minimal adapter

```js
import { mount } from './src/singularity.js'

const echo = {
  hint: 'Enter any text.',
  async search(query, signal) {
    signal.throwIfAborted()
    return [{
      id: 'text:' + query,
      label: query,
      context: 'Typed text',
      actions: [{ id: 'echo', label: 'Repeat' }]
    }]
  },
  async run(item, actionId, signal) {
    signal.throwIfAborted()
    return item.label
  }
}

mount(document.querySelector('main'), echo)
```

The optional third argument sets the debounce delay in milliseconds (default 180).

| Member | Contract |
| --- | --- |
| `hint` | Short idle prompt |
| `search(query, signal)` | Receives trimmed, nonempty text. Returns an ordered array of items, possibly empty. Limit long lists here. |
| Item | Stable string `id`, visible `label`, disambiguating `context`, ordered `actions`, plus any provider data |
| Action | String `id` unique within the item and a short `label` |
| `run(item, actionId, signal)` | Receives the original item and selected action ID. Returns plain text, including optional line breaks. |

Both methods may return promises. Pass the supplied AbortSignal to asynchronous work such as fetch. Throw on failure. The shell handles retries and ignores late responses. All returned strings render as text. Rich interactive workspaces require extending the output renderer.

## Check your changes

Visit [the browser tests](http://127.0.0.1:8000/tests/) using the same server. Expect nine checks and PASS. The first checks exercise the sample data, so update them when replacing the adapter. Also try the keyboard walkthrough above, switch themes, and check a narrow viewport.
