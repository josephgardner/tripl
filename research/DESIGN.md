# Tripl editor design

The playground lets someone write triples and see their relationships immediately. The source is the widest writing surface, with the Bindings inspector and preview alongside it. The inspector can collapse to a rail on desktop. On narrow screens it starts collapsed below the source.

## Interface

- Use Georgia for the application title, system sans-serif for controls, and system monospace for code, line numbers, namespace IRIs, and predicate names. Keep pane labels smaller than the title.
- Give the source editor a slightly lighter background than the surrounding tools in both themes. Use warm paper in light mode and soft graphite with off-white text in dark mode. Keep the editor focus mark to a narrow edge. Use ochre for assumed values and tentative or stale output, red for invalid source, and umber for strings. Text explains each state alongside the color. Follow the system appearance by default and remember an explicit theme choice.
- Use thin borders and a centered workspace that fills the available width up to 104rem. On desktop, size the editor and preview to the available window height. Give property rows enough room for stacked names and values. Group the source and its diagnostic footer, and group the preview and its status. The app mark connects three dots.
- Keep line numbers with the source. The inspector lists version, base, and one row per predicate, with each property name above its value. Put the binding count and progress bar together in the Bindings header. Call out available vocabulary matches on their rows. Selecting a row highlights it and opens the editor for that property directly beneath the list. Open a comparison dialog with names, identifiers, and definitions for available bindings. Adopting an option inserts an explicit alias. Errors mark their own line in the gutter and include a message under the editor.
- Default to the graph tab. Draw resource cards with named arrows for resource-to-resource relationships and literal properties on their subject cards. Keep Turtle, N-Triples, and JSON-LD in the same collapsible preview. Stack the panes below `56rem` and orient graphs vertically in narrow previews. Code scrolls within each pane and wraps visually in narrow output panes. Keep keyboard focus visible and use immediate updates without animation. The bundled HTML, CSS, and JavaScript run directly from the local file.
- The source toolbar opens a chronological History list with the current state highlighted. Typing and binding changes share one undo/redo stack. Selecting a state restores the source and refreshes its preview. History keeps the most recent 100 changes in the current page session.

## Syntax highlighting reference

Load [tripl-highlight.js](tripl-highlight.js) as a classic script and call `TriplHighlight.tokenize(source)`. It returns ordered `{ kind, text }` spans for the editor's directives, version numbers, predicates, strings, IRIs, comments, and plain text. Joining the spans reproduces the input, including whitespace and incomplete tokens. [The playground](editor.html) renders the spans as a read-only layer behind a native textarea and uses its parser for diagnostics.

A plain source click on a predicate, `@term` declaration, `@tripl`, or `@base` selects the corresponding binding. Keep focus and the caret in the source. Scroll only the property list, and respect the inspector’s collapsed state.

## References

- The “B · Research notebook” prototype informs the continuous source sheet and serif title. The dark theme carries over the same surface hierarchy.
- VS Code’s Modern themes use a slightly lighter editor surface than the sidebar in both appearances. Tripl uses that relationship with notebook paper and graphite. [Light Modern](https://github.com/microsoft/vscode/blob/main/extensions/theme-defaults/themes/light_modern.json) · [Dark Modern](https://github.com/microsoft/vscode/blob/main/extensions/theme-defaults/themes/dark_modern.json)
- Refero’s Cursor reference informs the warm surfaces, monospace identifiers, and warm accent for vocabulary matches. Linear’s Changelog contributes thin separators and tonal layers. Capacities informs the use of neutral card surfaces for comparing vocabulary options. [Cursor](https://styles.refero.design/style/4e3b4717-84c8-4599-baaf-a343c3d619b6) · [Linear Changelog](https://styles.refero.design/style/a5cc9b0f-d274-458a-b990-d18482b70838) · [Capacities](https://styles.refero.design/style/586b97ac-f687-46ba-bbf7-31031cfcc110)
- Photoshop informs the selectable History timeline. Raycast contributes the single highlighted row, and Linear informs the surrounding separators. [Photoshop History](https://helpx.adobe.com/photoshop/desktop/get-started/set-up-toolbars-panels/manage-image-states.html) · [Raycast](https://styles.refero.design/style/3b6a17f0-3bdf-418c-a95e-0b89e5a8b2f8) · [Linear Changelog](https://styles.refero.design/style/a5cc9b0f-d274-458a-b990-d18482b70838)
- The in-use prototype screenshot showed two oversized plain code fields with status and suggestions spread across several lines. The revised interface gives those controls a compact toolbar and makes the panes the primary workspace.
- The [JSON-LD Playground](https://json-ld.org/playground/) ties authoring directly to conversion. Tripl keeps its source and three output formats in the same workspace.
- [RDF 1.1 Concepts](https://www.w3.org/TR/rdf-concepts/#section-Graph-syntax) describes the directed, labeled graph model used for the preview. Literal properties appear on resource cards to keep the links between resources easy to see.
- [Primer’s segmented control](https://primer.style/product/components/segmented-control/) gives closely related choices a shared boundary and a filled selection. Tripl uses that visual pattern for its three keyboard-accessible output tabs.
- Suggestion favicons are bundled locally from [Dublin Core](https://www.dublincore.org/images/favicons/favicon.png), [Schema.org](https://schema.org/docs/favicon.ico), and the [FOAF namespace host](https://xmlns.com/favicon.ico).

## Playground backlog

- **Generated graph demo.** Use a seeded JavaScript mock-data library to generate a connected dataset with multiple resource types, shared relationships, and literal values. Write it as Tripl in the source pane. Offer timed playback that adds complete triples gradually so the graph and output update as the data arrives, plus an option to show the full dataset immediately. Use the same graph in the Turtle, N-Triples, and JSON-LD tabs so readers can compare the line-by-line Tripl source with valid RDF serializations.
