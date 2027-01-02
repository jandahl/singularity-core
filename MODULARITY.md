# Embedding and extending Singularity

Python applications can serve the same browser modules from the installed
distribution using `singularity_core.web.read_web_asset(name)`. Only names in
`WEB_ASSETS` are accepted. Serve the assets together under one URL prefix with
JavaScript and CSS content types so relative imports resolve. The assets are
copied from `src/` when building the Python distribution.

Use the [embedded example](examples/embedded.html) to try two shells with one provider. Serve the repository as described in the [README](README.md) and open [/examples/embedded.html](http://localhost:8000/examples/embedded.html). Each query, selection, timer and workspace belongs to its own root.

## What to bring into an application

Keep the files in [src/](src/) together. Import `mount` from `singularity.js` and link `singularity.css` once. The sample adapter, header, page layout and theme switch are optional. An application can vendor the directory or pin the repository as a Git submodule. With a submodule, clone using `git clone --recurse-submodules` and enable submodule checkout in CI.

| Change | Where it belongs |
| --- | --- |
| Search, ranking, identity and available actions | Application provider, as in [sample.js](sample.js) |
| Row content and action output | Renderer options on mount |
| Page positioning, background, theme and branding | Host HTML and CSS, as in [sample.css](sample.css) |
| Stage transitions, focus restoration and lifecycle | [singularity.js](src/singularity.js) |
| Accessible markup, status messages and visibility | [view.js](src/view.js) |
| Key handling | [navigation.js](src/navigation.js) |
| Cancellation and debounce timers | [tasks.js](src/tasks.js) |

Use the mount API for integrations. The other JavaScript modules are internal. See [INTERACTION.md](INTERACTION.md) for the behaviors to preserve when changing them.

## Mount and remove

```js
import { mount } from './src/singularity.js'
import { atlas } from './sample.js'

const panel = mount(document.querySelector('#panel'), atlas, {
  label: 'Find an object',
  placeholder: 'Start typing…',
  delay: 120
})
panel.focus()
// Call panel.destroy() when the host removes this screen.
```

Supply a dedicated empty element such as `<section id="panel"></section>`. Generated inputs get distinct label and hint associations. Mounting leaves focus alone. Call `focus()` on the primary instance if appropriate. Mount sibling containers separately and avoid nesting them.

`destroy()` cancels work, detaches listeners and removes generated markup. It is safe to call twice. Mounting again on the same element destroys the previous instance automatically. Keep long-lived application state outside the shell.

## Customize presentation

A provider supplies the [data and action contract](README.md#minimal-adapter). Both renderers below are optional, synchronous functions. Return plain text or a fresh DOM node, including a DocumentFragment. Strings display literally. Put asynchronous work in the provider.

```js
mount(root, provider, {
  renderResult(item, doc) {
    return item.label + ' — ' + item.context
  },
  renderOutput(value, { item, actionId, document, signal }) {
    const summary = document.createElement('p')
    summary.textContent = item.label + ' — ' + value.summary
    return summary
  }
})
```

This example expects `run` to return an object with a `summary` property. The default output renderer converts its argument to a string. Result content goes inside a native button, so keep it free of links and other controls. The workspace accepts interactive controls. Use textContent for untrusted values. Pass the supplied signal to event listeners or use its abort event to dispose of external resources. A workspace can consume Escape with preventDefault before it reaches the shell.

The shell aborts the current signal on query changes, selection, tool changes, Back and teardown. It also checks the signal after awaiting the provider. A slow response cannot replace newer content even if the provider ignores cancellation. A shared provider should avoid global per-query state.

## Style the host

The stylesheet targets descendants of `.singularity`. Override `--sg-bg`, `--sg-panel`, `--sg-line`, `--sg-text`, `--sg-muted`, `--sg-accent` and `--sg-hover` on a container or ancestor. Use `data-stage` on the root for layout changes. The sample sets a transparent component background over a page gradient. Include only the component stylesheet for embedded use.

## Upgrade the original starter

The original numeric delay argument still works. Existing markup with query, hint, results, back, context, actions and output IDs plus article and h1 is recognized. It remains in place on teardown. For multiple panels, replace that markup with empty roots and move labels and placeholders to mount options. Update custom CSS from global IDs to scoped selectors such as `.singularity [data-sg=results]`. Load sample.css separately if keeping the full-page atlas design.

Run the browser suite after upgrades. [Module checks](tests/modules.js) cover independent instances, rendering, late responses, teardown and compatibility. Each consuming project should also exercise its own provider and page using its pinned core revision.

## v0.1.0

Pass a partial `messages` object to mount to override the exported
`englishMessages` defaults per instance. Use strings except for `count(n)`,
which returns the result announcement. Supply the input label, placeholder
and provider hint separately. Set `retainResults: true` to keep previous
rows visible but inert until the next search settles. Clearing is immediate.
Releases use annotated `vMAJOR.MINOR.PATCH` tags on tested main commits.

## Optional entry dialog

Pass `modal: true` to open the article in a native full-screen dialog.
The dialog keeps its heading and back control outside the scrolling article.
Applications can import `createDialogHeader(heading, close)` from
`src/dialog-header.js` to use the same header for their own dialogs. Place the
returned header before the scrolling content and link `singularity.css`.
Set `--sg-glass` to tint its background. Return text or inline DOM from
`renderDetails(item, document)` for the context paragraph. An action with
`presentation: 'fullscreen'` replaces details and actions until Back.
Other actions show their output below the actions.

A provider can return `{ items, notice }` instead of an array to announce partial results.

## Optional URL router

Import `createRouter` from `src/router.js` for static-host compatible hash
routes. The host owns route meanings and rendering.

```js
import { createRouter } from './src/router.js'
const router = createRouter({
  onChange(path) { renderPage(path) }
})
router.navigate('/search')
router.navigate('/', { replace: true })
// On teardown
router.destroy()
```

The callback runs immediately with the initial route, then on changes,
including browser Back and Forward. Encode user data with
`encodeURIComponent` when constructing paths. The router is independent
of mounted search shells and preserves the host's pathname and query.

## Optional glass surfaces

Import `attachGlass` from `src/glass.js` and link
`src/singularity-glass.css`. Insert a decorative, aria-hidden
`.sg-glass-surface` inside a positioned host, below its interactive content.
Pass an explicit backdrop outside the surface. The returned handle exposes
`backend`, `set(options)` and `destroy()`. Destroy the handle before removing
the surface. Host applications own source geometry and theme.

The adapter uses LiquidGlassJS 0.12.0 under MIT. The published browser module
and its lazy chunk are included in `src/` with their license and notices.
Live source cloning has browser limits, so hosts should test real content and
native dialogs on their supported engines.

## Query routes and optional controls

Use `createQueryRouter` from `src/query-router.js` for static-host query
routes. Supply `read(url)`, `write(url, route)` and `onChange(route)`.
The writer returns the updated URL or mutates its argument. Use `equals`
for non-primitive route values. Navigation preserves the host's other URL
parameters when the writer leaves them intact. Back and Forward publish
changes once. Call `destroy()` to remove the listener.

`src/controls.js` exports native search clearing, filter and link action
builders. Supply localized labels, filter fields, and callbacks. Pass an
AbortSignal to dispose listeners when replacing controls. Link actions take
functions for the copied text and shared URL. Share falls back to copying the
URL when the Web Share API is unavailable.

`createWorkspaceDialog` from `src/workspace-dialog.js` creates a
content-sized dialog with a pinned header. Supply a heading node, content,
close label, dismissal callback and optional signal. The host shows the
dialog and owns any opening or closing animation. Link `singularity.css`
for the default layout and override `--sg-workspace-width` as needed.

`setSimplePresentation(root, enabled)` from `src/presentation.js` marks
a root for reduced effects. Apply it to the document element for a full-page
app. New glass attachments inside that root are disabled. Hosts should destroy
existing attachments when changing the preference and persist or encode the
preference according to their own URL policy.
