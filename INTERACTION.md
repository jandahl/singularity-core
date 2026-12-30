# The Singularity interaction

Start with the subject. Reveal useful operations once the user has enough context to choose one. Keep exploration reversible.

## Four stages

| Stage | What the user sees | What moves them forward |
| --- | --- | --- |
| Idle | One prominent input and a short hint | Type a nonblank query |
| Searching | The input moves up to make room for contextual rows | Pick a row |
| Selected | The original query, item identity and available actions | Choose an action |
| Workspace | Action output alongside the available actions | Switch actions or step back |

Editing the query from any stage starts a fresh search. Clearing it restores idle. Loading, no matches and failure are feedback within a stage. They never require a separate screen.

## Interaction rules

**Keep the query and selection separate.** A partial query can lead to many items. Selecting one keeps the original query intact. The results remain mounted but hidden, so returning restores the exact button without a second request.

**Make each row identifiable.** Put the main label first and a concise distinction beside it. In the atlas, Orion can mean a constellation or a nebula. Give each record a stable ID and pass the selected record through to its actions.

**Offer a path for unknown input when useful.** The atlas appends a row for the literal query, even when there are matches. This is an adapter choice. An application that requires an existing record can return an empty array instead.

**Show only relevant actions.** Order the most useful one first. The sample lets a known target show observing notes, while arbitrary text can create a draft. Selecting a row alone never runs a tool.

**Let the newest intent win.** Invalidate pending work immediately on edit, back or action change. Debounce only the next lookup. A late response must never replace a newer result or reopen a dismissed workspace.

## Keyboard and pointer

| Input | Effect |
| --- | --- |
| ↓ from search | Focus the first result |
| ↑ or ↓ on a row | Move one row. Up from the first returns to search. |
| Enter in search with visible results | Open the first result |
| Tab or Shift+Tab | Follow native focus order |
| Click, Enter or Space on a button | Activate the row, action or Back control |
| Escape in workspace | Return to details and focus the last action |
| Escape in details | Restore the result list and focus the chosen row |
| Escape in results | Focus search and keep its text |

Rows are native buttons. Selection moves focus to the detail heading so Tab reaches the first action. Back buttons offer the same two steps as Escape. This history lives in the page and resets on reload. Browser history is unchanged.

## When extending the shell

Keep feedback visible while work is pending. Announce results and output through live regions. Preserve visible focus, narrow-screen wrapping and reduced-motion support. Keep application shortcuts away from text editing and input composition. If adding a multi-step tool, define what Back restores before introducing additional screens.
