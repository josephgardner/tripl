# Tripl editor design

The playground lets someone write triples and see their relationships immediately. The first screen shows the source and a graph preview. Namespace and version controls are available below the workspace.

## Interface

- Use Georgia for the application title, system sans-serif for controls, and system monospace for code, line numbers, namespace IRIs, and predicate names. Keep pane labels smaller than the title.
- Use warm paper surfaces in light mode and slate surfaces in dark mode. Use ink blue for identifiers, available actions, and valid output, with muted plum for syntax keys and umber for strings. Use red for invalid source and amber for stale output. Text explains each state alongside the color. Follow the system light or dark appearance.
- Use thin borders and compact controls. Group the source and its diagnostic footer, and group the preview and its status. The app mark connects three dots to distinguish it from the ellipsis used for line actions.
- Keep line numbers with the source. An ellipsis beside a line opens vocabulary suggestions and selects the related predicate. Suggestion buttons use the vocabulary favicon and name. The picker shows how many uses a change affects. Adopting a suggestion inserts an explicit alias. Errors mark their own line in the gutter and include a message under the editor.
- Default to the graph tab. Draw resource cards with named arrows for resource-to-resource relationships and literal properties on their subject cards. Keep Turtle, N-Triples, and JSON-LD in the same collapsible preview. Stack the panes below `56rem` and orient graphs vertically in narrow previews. Code scrolls within each pane and wraps visually in narrow output panes. Keep keyboard focus visible and use immediate updates without animation. The bundled HTML, CSS, and JavaScript run directly from the local file.

## References

- The in-use prototype screenshot showed two oversized plain code fields with status and suggestions spread across several lines. The revised interface gives those controls a compact toolbar and makes the panes the primary workspace.
- The [JSON-LD Playground](https://json-ld.org/playground/) ties authoring directly to conversion. Tripl keeps its source and three output formats in the same workspace.
- [RDF 1.1 Concepts](https://www.w3.org/TR/rdf-concepts/#section-Graph-syntax) describes the directed, labeled graph model used for the preview. Literal properties appear on resource cards to keep the links between resources easy to see.
- [Primer’s segmented control](https://primer.style/product/components/segmented-control/) gives closely related choices a shared boundary and a filled selection. Tripl uses that visual pattern for its three keyboard-accessible output tabs.
- Suggestion favicons are bundled locally from [Dublin Core](https://www.dublincore.org/images/favicons/favicon.png), [Schema.org](https://schema.org/docs/favicon.ico), and the [FOAF namespace host](https://xmlns.com/favicon.ico).
