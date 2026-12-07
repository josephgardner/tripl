# Tripl editor design

The playground lets someone write triples and see their relationships immediately. The source is the widest writing surface, with the Bindings inspector and preview alongside it. The inspector can collapse to a rail on desktop. On narrow screens it starts collapsed below the source.

## Interface

- Use Georgia for the application title, system sans-serif for controls, and system monospace for code, line numbers, namespace IRIs, and predicate names. Keep pane labels smaller than the title.
- Give the source editor a slightly lighter background than the surrounding tools in both themes. Use warm paper in light mode and soft graphite with off-white text in dark mode. Keep the editor focus mark to a narrow edge. Use ochre for assumed values and tentative or stale output, red for invalid source, and umber for strings. Text explains each state alongside the color. Follow the system appearance by default and remember an explicit theme choice.
- Use thin borders and a centered workspace that fills the available width up to 104rem. On desktop, size the editor and preview to the available window height. Give property rows enough room for stacked names and values. Group the source and its diagnostic footer, and group the preview and its status. The app mark connects three dots.
- Keep line numbers with the source. Show version and base first, then list predicate names in source order. A checked magnifying glass and a “Match found” label lead to a flat list of suggestions in the inspector. Highlight results until they are viewed. Show each suggested term with its vocabulary, definition, and full identifier. Each row's name and chevron open its current binding details, with one row open at a time. Errors mark their own line in the gutter and include a message under the editor.
- The assumptions count at the bottom of the inspector opens a review with links to the assumed entries and a list of mappings available for each vocabulary. An individual choice applies to all uses of the predicate. A vocabulary batch applies that vocabulary to every matching assumed predicate in one source edit. Preview the resulting names, reuse an existing namespace prefix when available, and undo the batch as one change.
- Default to the graph tab. Draw resource cards with named arrows for resource-to-resource relationships and literal properties on their subject cards. Keep Turtle, N-Triples, and JSON-LD in the same collapsible preview. Stack the panes below `56rem` and orient graphs vertically in narrow previews. Code scrolls within each pane and wraps visually in narrow output panes. Keep keyboard focus visible and use immediate updates without animation. The bundled HTML, CSS, and JavaScript run directly from the local file.
- The source toolbar opens a chronological History list with the current state highlighted. Typing and binding changes share one undo/redo stack. Selecting a state restores the source and refreshes its preview. History keeps the most recent 100 changes in the current page session.

## Syntax highlighting reference

Load [tripl-highlight.js](tripl-highlight.js) as a classic script and call `TriplHighlight.tokenize(source)`. It returns ordered `{ kind, text }` spans for the editor's directives, version numbers, predicates, strings, IRIs, comments, and plain text. Joining the spans reproduces the input, including whitespace and incomplete tokens. [The playground](editor.html) renders the spans as a read-only layer behind a native textarea and uses its parser for diagnostics.

A plain source click on a predicate, `@term` declaration, `@tripl`, or `@base` selects the corresponding binding. Keep focus and the caret in the source. Scroll only the property list, and respect the inspector’s collapsed state.

## References

- The “B · Research notebook” prototype informs the continuous source sheet and serif title. The dark theme carries over the same surface hierarchy.
- Ancestry Hints informs the distinction between a cue for an unopened discovery and the evidence shown when reviewing it. Tripl pairs its match icon with a text label and shows the suggested terms and their definitions in a flat list. [Ancestry Hints](https://help.ancestry.com/hc/en-us/articles/53933288454291-Ancestry-Hints)
- VS Code’s Modern themes use a slightly lighter editor surface than the sidebar in both appearances. Tripl uses that relationship with notebook paper and graphite. [Light Modern](https://github.com/microsoft/vscode/blob/main/extensions/theme-defaults/themes/light_modern.json) · [Dark Modern](https://github.com/microsoft/vscode/blob/main/extensions/theme-defaults/themes/dark_modern.json)
- Refero’s Cursor reference informs the warm surfaces, monospace identifiers, and warm accent for vocabulary matches. Linear’s Changelog contributes thin separators and tonal layers. Capacities informs the use of neutral card surfaces for comparing vocabulary options. [Cursor](https://styles.refero.design/style/4e3b4717-84c8-4599-baaf-a343c3d619b6) · [Linear Changelog](https://styles.refero.design/style/a5cc9b0f-d274-458a-b990-d18482b70838) · [Capacities](https://styles.refero.design/style/586b97ac-f687-46ba-bbf7-31031cfcc110)
- Photoshop informs the selectable History timeline. Raycast contributes the single highlighted row, and Linear informs the surrounding separators. [Photoshop History](https://helpx.adobe.com/photoshop/desktop/get-started/set-up-toolbars-panels/manage-image-states.html) · [Raycast](https://styles.refero.design/style/3b6a17f0-3bdf-418c-a95e-0b89e5a8b2f8) · [Linear Changelog](https://styles.refero.design/style/a5cc9b0f-d274-458a-b990-d18482b70838)
- The in-use prototype screenshot showed two oversized plain code fields with status and suggestions spread across several lines. The revised interface gives those controls a compact toolbar and makes the panes the primary workspace.
- The [JSON-LD Playground](https://json-ld.org/playground/) ties authoring directly to conversion. Tripl keeps its source and three output formats in the same workspace.
- [RDF 1.1 Concepts](https://www.w3.org/TR/rdf-concepts/#section-Graph-syntax) describes the directed, labeled graph model used for the preview. Literal properties appear on resource cards to keep the links between resources easy to see.
- [Primer’s segmented control](https://primer.style/product/components/segmented-control/) gives closely related choices a shared boundary and a filled selection. Tripl uses that visual pattern for its three keyboard-accessible output tabs.
- Suggestion favicons are bundled locally from [Dublin Core](https://www.dublincore.org/images/favicons/favicon.png), [Schema.org](https://schema.org/docs/favicon.ico), and the [FOAF namespace host](https://xmlns.com/favicon.ico).

## Verification

- **Generated graph demo.** [tripl-demo.js](tripl-demo.js) builds a seeded, connected dataset with multiple resource types and literal values. A small LRU pool reuses authors, publishers, and subjects while books rotate, so the graph grows without turning into isolated one-property nodes. The Source toolbar's **Demo** button streams the complete triples into the editor; hold Shift to fill the full dataset at once. Every intermediate source stays parseable, and the same graph fills the Turtle, N-Triples, and JSON-LD tabs.
- **Parser fuzzing.** [fuzz-tripl.js](fuzz-tripl.js) builds valid documents, mutates them, and occasionally throws fully random text at the shared [parser](tripl-parser.js). It fails on any error that is not a `TriplError`, on inconsistent triple grouping or serialization, or on an implausible error line. It also checks every prefix of the generated demo stream. Run `node research/fuzz-tripl.js` (add `--iterations` or `--seed` to change the run).

## Playground backlog

- **Dense graph layout.** The demo can produce enough resource cards that arrows cross the board. Consider grouping by resource type or collapsing less relevant cards once playback finishes.
