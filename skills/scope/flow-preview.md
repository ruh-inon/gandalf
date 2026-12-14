# Flow preview

Read this after the user says yes to a preview. A flow preview lets people walk a flow before any code exists: the PO and UX click through the screens, QA sees every path, engineers check the calls and states. It illustrates the spec, and the spec stays the source of truth.

The trigger in the scope skill (two screens, three steps across two components, a state machine) is a starting point. Tune its numbers from what the team finds useful.

## Pick the format by the flow

| Flow | Format |
|---|---|
| Screens | One clickable HTML file |
| Calls between components, events, jobs | Mermaid `sequenceDiagram` or `flowchart` in the spec, under `## Flow` |
| The states of one thing, like an order | Mermaid `stateDiagram-v2` in the spec, under `## Flow` |

Use HTML for a backend flow only when one diagram can't show its paths readably. GitHub draws Mermaid in the spec; an HTML file has to be opened locally.

## What it shows

- Every AC's path, labelled with its ID (`AC-3`), and the failure, empty and edge paths. A path with no AC is a gap in the spec: add the AC.
- For calls and events: who owns each step, and what happens on a timeout, a retry or a duplicate, including what the user sees.
- Sample data only, with obvious placeholders (`<token>`, `ana@example.com`, a card as `•••• 4242`). Never real customer data, keys or tokens.

## The HTML file

- One file next to the spec, named after it: `specs/2026-12-14-signup.md` gets `specs/2026-12-14-signup.preview.html`, linked from the spec. The bank's archive moves it with the spec when the work ships, so it needs no upkeep after that.
- Self-contained: inline CSS and JS, no framework, no build step. Nothing loads, links or sends over the network; the bank's `check` fails a preview that does.
- Plain beats polished: grey boxes, real labels, and the AC IDs each screen covers.

## Status

The spec's `preview:` line holds it:

- `draft` while you iterate;
- `approved by <name> YYYY-MM-DD`, only after that person says yes to it. Never approve a preview yourself;
- `superseded` once it no longer matches the spec and won't be updated;
- `declined` when the user said no. Don't offer again for that spec.

When the preview and the spec disagree, the spec wins. A behaviour change found while iterating goes into the spec, as an AC, in the same step. An approved preview that changes goes back to `draft` until someone approves it again.

QA's test plan walks the build through the approved preview.
