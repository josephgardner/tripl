# Tripl protocol research

Work in this checkout as a protocol researcher and language designer. Learn the linked-data domain well enough to challenge this draft on its own terms, then develop the most promising extension you can defend. Tripl starts with an appealing proposition. Someone can write `book123 creator author1` by hand, and an independent reader can recover the intended RDF statement, including the identity of “creator.” What would it take for that promise to hold when people exchange, edit, and keep these documents? Find where it would actually matter.

## Reconstruct the design

Start with `docs/draft-2.md` (archived experimental draft 2), the `parseTripl` and `toGraphviz` functions in `legacy/index.html`, and the examples in `graphviz.md`. Read the syntax change at `ac4c946`, the mapping work at `aff3e28`, and the unmerged `classes` experiment at `dae4f11` with `git show`. Check what has changed since those commits. Trace one example all the way from what the author types to the fully expanded RDF terms. The main-branch demo at `568775c` draws the book example without a base declaration. The draft requires one, and the Graphviz appendix uses an older bracketed form. Distinguish promises in the draft, behavior in the demo, and questions the historical record leaves open.

## Learn enough to argue both sides

Build a working understanding of RDF terms and graph equivalence, vocabularies, IRI resolution, compact serializations, and how Web clients discover and retain context. Consult primary specifications and independent implementations. Start with [RDF Concepts](https://www.w3.org/TR/rdf11-concepts/), [Turtle](https://www.w3.org/TR/turtle/), [JSON-LD term definitions and contexts](https://www.w3.org/TR/json-ld11/), [relative reference resolution](https://www.rfc-editor.org/rfc/rfc3986), and [well-known URIs](https://www.rfc-editor.org/rfc/rfc8615). Check their current status, successors and applicable registration rules. Follow the closest prior art you find, including abandoned approaches if they illuminate a design choice.

Demonstrate what you learned with a worked comparison. Give an author a plausible editing task and give a reader the resulting document. Show how both would accomplish the same thing using Tripl and the strongest established alternative. Include the vocabulary setup each requires, who controls it, and what a second reader needs to produce the same graph. A shorter line of source can move considerable work onto someone else.

## Push the protocol

Find an author or publisher with a concrete reason to choose Tripl. Compare materially different ways of helping them. One tension worth exploring is whether the same saved text should follow a publisher’s evolving vocabulary or continue to mean what its author wrote. Another is whether an author can compose independent vocabularies while keeping the common case easy to read. You may find a better question. Treat the classes branch as a design someone tried, with its value still to be established.

Take the strongest direction as far as a **candidate protocol revision**. Write the smallest coherent rules an independent implementer would need. Pair the proposed syntax and resolution behavior with a complete example, its expanded graph, and a case where a reader must report ambiguity or failure. Show what happens to an existing draft-2 document. Choose cases that would distinguish two reasonable but incompatible implementations. If an existing standard already achieves the goal more cleanly, pursue the best profile or simplification and show precisely what Tripl would contribute or could retire.

Leave a cited research note and the candidate specification together under `research/` in this checkout. Make the benefit, strongest objection, compatibility cost, and evidence that would reverse your recommendation easy to find. A hand-worked example or a small local conformance check is worthwhile when it settles a semantic question. Keep the effort centered on the protocol. Preserve the historical draft as a comparison point, and keep proposals local for review.
