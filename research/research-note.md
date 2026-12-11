# Tripl protocol research: discovery versus meaning

**2026-12-05 | First research pass | Not a ratified specification**

## Executive finding

Tripl should be treated as a small, human-authored RDF source language with publisher-curated aliases, not as a competing RDF graph model or a new ontology system. The promising protocol question is how to let people discover and reuse vocabulary without allowing a later network response to redefine their saved statements. Separate editable source from immutable interpretation. The proposed version 3 keeps one triple per line, uses explicit inline or digest-pinned flat contexts, rejects unknown or conflicting predicates, and makes discovery an authoring operation. It can export ordinary RDF with no Tripl runtime dependency. [Candidate specification](candidate-spec.md) contains rules and fixtures.

**Strongest objection:** Turtle already solves portable hand-edited RDF, JSON-LD already has local/remote term contexts, and Knotation already explores readable labels with reusable contexts. The proposed pinning is not a reason by itself to create a new language: a restricted JSON-LD workflow and a friendly editor could provide the same benefit. Treat this as a hypothesis to test, not a claim of novelty.

## 1. What the repository actually contains

Evidence was read from `josephgardner/tripl`'s `ai-research` branch via GitHub, and from individual commit diffs and compare endpoints. `main` was at `568775c86190e77f9002f05bb111b7f1c9827f98`. The research branch was one commit ahead, adding only RESEARCH_PROMPT.md. It is six commits ahead of `aff3e28`; subsequent changes affect index.html and the research prompt, not draft-2 README. No repository writes were performed. A checkout attempt failed due to network/DNS constraints; these files are a local review package, not committed to the branch.

| Evidence | Observation |
|---|---|
| [README, draft 2](https://github.com/josephgardner/tripl/blob/ai-research/README.md), §§2–5 | Base directive required; short predicates resolved from a publisher-controlled config pointing to a JSON mapping. Subject/object references relative to base; quoted literals. Error fallback optional/ambiguous. |
| [ac4c946](https://github.com/josephgardner/tripl/commit/ac4c946) | Draft 1 bracketed/comma-separated triple syntax becomes three whitespace-separated terms. Base and mappings predate this change. |
| [aff3e28](https://github.com/josephgardner/tripl/commit/aff3e28) | Removes repeated mapping prose/config from the syntax section; mapping mechanism remains in section 3. No algorithm added. |
| [main demo](https://github.com/josephgardner/tripl/blob/568775c/index.html), [568775c](https://github.com/josephgardner/tripl/commit/568775c) | Last main change is a favicon; the example has no base. `parseTripl` trims lines, skips whole-line comments, and applies a regex. It rejects the two-token base directive; it never loads mappings. `toGraphviz` uses raw text as node ID and predicate label, strips literal quotes, and can conflate literal/resource nodes of equal displayed value. Rendering is not RDF expansion. Raw DOT and HTML interpolation also require proper escaping. |
| [Graphviz appendix](https://github.com/josephgardner/tripl/blob/ai-research/graphviz.md) | Retains bracketed draft-1 input and suggests resolution during preprocessing. Its example DOT labels show shortened terms, not a proof of their identities. |
| [dae4f11](https://github.com/josephgardner/tripl/commit/dae4f11), [main...classes](https://github.com/josephgardner/tripl/compare/main...classes) | Unmerged branch is one commit ahead, two behind main. It groups by subject and splits strings from links to offer table and node-link views. It relaxes object parsing to arbitrary trailing text. No `rdf:type` semantics, class schema, inheritance, or new resolution mechanism. Useful UX research, not a class-system foundation. |

### Reconstruct the original example

Given base `http://example.com/`, configuration `{"propertyMapping":"http://example.com/mapping.json"}` and mapping `{"creator":"http://purl.org/dc/elements/1.1/creator"}`, the intended result of `book123 creator author1` is:

```nt
<http://example.com/book123> <http://purl.org/dc/elements/1.1/creator> <http://example.com/author1> .
```

This is an inferred complete resolution, not behavior observed in the browser. The demo produces an edge from `book123` to `author1` labeled `creator`. The RDF statement requires both resource identifiers and the precise predicate IRI. The original example's date is a string, not automatically `xsd:date`. Its `name` maps to `http://purl.org/dc/elements/1.1/name`, which is not defined by the official fifteen-element Dublin Core vocabulary [1]; that IRI is still syntactically valid RDF. Correcting it to `http://xmlns.com/foaf/0.1/name` [2] is a graph change, not formatting.

### Unresolved draft decisions

Draft 2 leaves behavior of unmapped predicates, duplicate keys, absolute-versus-short identifiers, relative path joining, missing dependency fallback, context versioning, character escaping, typed strings, literal subjects (forbidden in RDF), and multiple publisher vocabularies underdefined. A reader cannot use these choices interchangeably and still claim to recover exactly the same graph. The base URI is asked to serve two roles: namespace for entities and authority for naming predicates. These should be separate.

## 2. What existing standards already solve

Standards status checked 2026-12-05. RDF 1.1 Concepts [3] and Turtle [4] remain stable Recommendations for this proposal. RDF 1.2 Concepts was a Candidate Recommendation Draft dated 16 Nov 2026 [5]; RDF 1.2 Turtle a Working Draft dated 11 Nov 2026 [6]. Do not build on their new features until necessary. JSON-LD 1.1 syntax and processing API are Recommendations dated 16 Jul 2020 [7,8]; this pass uses 1.1, not a speculative successor. RFC 3986 is Internet Standard STD 66, with updates RFC 7320 and 8820 [9]; RFC 8615 is a Proposed Standard replacing RFC 5785 [10].

- RDF: term identity is not a display label. RDF graphs are sets of triples; graph isomorphism treats blank-node renaming specially. This candidate avoids blank nodes, so equality is exact equality of sets of RDF terms. It does not claim that two different predicates produce an identical graph just because an ontology might entail a relationship.
- Turtle: local `@base`, prefix mappings, repeated-subject/predicate abbreviations, literal types and blank nodes. It needs no remote vocabulary retrieval for parsing. Turtle does not provide arbitrary unqualified term aliases for disparate predicate IRIs; using a common prefix is not the same as assigning a human word to any IRI.
- JSON-LD: contexts already map words to IRIs, include external or embedded contexts, and distinguish links from literals via `@id` and type coercion. Imported and scoped contexts allow richer composition. `@protected` limits redefinition within processing, not publisher changes to remote bytes. A pinned custom document loader or embedded context solves much of the stability issue. Unmapped properties may be ignored, so an authoring profile should validate unknown terms rather than silently discard them. [7,8]
- RFC 3986 section 5.2: `http://example.com/catalog/` + `book123` yields `http://example.com/catalog/book123`, while base `http://example.com/catalog` yields `http://example.com/book123`. Concatenation is not generic resolution. RDF term IRIs must not be indiscriminately normalized as if they were HTTP cache keys.
- RFC 8615: `/.well-known/tripl.json` belongs at the origin root, not under `/catalog/`. An interoperable new suffix requires IANA registration; registry is Specification Required. No `tripl` match in registry on inspection [11]. The RFC does not define which origin or scope Tripl should use; Tripl must do so itself if it pursues discovery. The current candidate does not need this reserved URI.

### Prior art (not a novelty claim)

RDFa 1.1's initial contexts provide term and prefix bindings and can be external or built in [12]. They exemplify both the convenience of predefined terms and the risks of evolving default tables. Old Notation3 grammar describes an `@keywords` mechanism permitting unqualified default-namespace names [13]; it was not retained in standard Turtle. The closest direct comparison found is Knotation [14,15], a line-oriented RDF/OWL syntax with reusable label contexts, datatype defaults and conversion to Turtle. It uses subject stanzas and label definitions, and explicitly describes itself as early technology; we did not establish whether active maintenance continues. Its precursor Humane OWL has an interactive implementation [16]. These are substantially closer than generic serialization comparisons. Investigate why users adopted or rejected them before claiming that Tripl fills an unmet need.

Independent implementation evidence: Apache Jena RIOT lists RDF parsers including Turtle, JSON-LD and N-Triples [17]. RDFLib 7.5.0 is installed locally and used for the concrete comparison below. Jena was inspected via documentation, not executed. No independent production Tripl implementation has been identified or tested here.

## 3. Worked comparison: a volunteer-maintained catalog

Hypothetical pilot (not a verified customer): a small cultural archive accepts plain-text catalog edits from volunteers; a maintainer curates names and a downstream library ingests RDF. Volunteers add or correct records in Git, mostly editing one line at a time. They should not have to choose between dozens of similar properties on every entry. The archive's resource IDs and terminology are separately controlled. A later RDF export must not reinterpret old records because a publisher has updated its vocabulary.

For a common comparison, use FOAF `name` deliberately (new data, not lossless conversion of the old example). Use the Dublin Core Elements `title`, `creator`, and `date`, not DCMI Terms aliases. `date` remains a string in each encoding. The four-triple expected graph is [book.nt](fixtures/book.nt). The proposed authoring interface accepts:

```text
book123 title "The Great Gatsby"
book123 creator author1
author1 name "F. Scott Fitzgerald"
book123 date "1925-04-10"
```

A standalone Tripl document adds a base, version and four explicit `@term` declarations (see candidate §5). An editor could instead select a pinned catalog and people map; if those independent maps both expose `creator` with different IRIs, the author selects `catalog:creator` or `people:creator`, as in [book.tripl](fixtures/book.tripl). Qualified syntax is explicit about what changes. The local author doesn't need to type or remember the hashes; the saved exchange representation includes them.

**Turtle** (strongest standardized plain-text comparison, [book.ttl](fixtures/book.ttl)):

```turtle
@base <http://example.com/> .
@prefix dc: <http://purl.org/dc/elements/1.1/> .
@prefix foaf: <http://xmlns.com/foaf/0.1/> .
<book123> dc:title "The Great Gatsby" ;
    dc:creator <author1> ;
    dc:date "1925-04-10" .
<author1> foaf:name "F. Scott Fitzgerald" .
```

A volunteer adds an object line or a complete triple. The reader needs only the text and a Turtle parser; no discovery. The writer must manage prefix/IRI distinctions and punctuation. In grouped data Turtle is often shorter than Tripl.

**JSON-LD** ([book.jsonld](fixtures/book.jsonld)) uses an inline context with `@base`, four term definitions and `creator` typed as `@id`; the body is two resource objects in an `@graph`. A maintainer can publish reusable contexts and a reader can use a vetted loader. This solves arbitrary human-friendly term names more completely than Tripl but requires JSON object/array syntax and attention to coercion: without `@type: @id` or explicit `{"@id":"author1"}`, the creator string would become a literal. An unknown term may be dropped by expansion. JSON-LD is a strong alternative for machine ingestion and a possible backing format for an editor. Embedded context is portable; remote context needs preservation/pinning if stable interpretation matters.

| Approach | Author | Vocabulary owner | Second reader |
|---|---|---|---|
| Draft 2, live discovery | Bare words and base only | Resource origin's currently published map | Network and current mapping; no historical guarantee |
| Turtle | Prefixes, angle brackets, punctuation | Author declares prefixes, vocabulary publishers define terms | Self-contained source plus parser |
| JSON-LD inline | JSON fields and context/coercion | Author or maintainer embeds terms | Self-contained source plus parser |
| Candidate inline | Bare words, quotes, base and term declarations | Author saves exact mappings | Self-contained source plus parser |
| Candidate pinned | Same body, qualified only on collision | Maintainer or independent publishers; author selects version | Document plus exact context bytes; no implicit discovery |

Authoring friction, not byte size, is the hypothesis. Actual fixture byte counts are 423 (Tripl pinned), 262 (Turtle), and 456 (JSON-LD inline), before the additional 255 context bytes for pinned Tripl. This small example does NOT support a claim that Tripl is a smaller exchange encoding. Context reuse across a large corpus amortizes setup; the trade-off is dependency availability. Turtle grouping reduces repeated subjects, while Tripl's line-local edits can be convenient in diffs. A GUI can hide all syntax, so measure whether raw text is actually useful.

## 4. Design choices and recommendation

A. **Keep live discovery at read time.** Convenient for rapidly changing local terminology, but old text silently changes identity, no offline certainty. Rejected for archival exchange. Live authoring remains useful.

B. **Inline immutable aliases only.** Lowest operational burden, minimal parser, naturally portable. Extra header declarations are tolerable because an editor can generate them. Strong baseline and fallback if pinned contexts do not earn their complexity.

C. **Explicit named, digest-pinned contexts with inline option.** Enables shared authoring conventions across independent sources. Bare predicate allowed only when all matching mappings agree; qualified names select a map entry, not an arbitrary namespace concatenation. Pinning ensures byte integrity, not publisher authenticity or availability; archive bytes alongside documents. Choose this as the research candidate, not a final standard. Reuse a flat JSON-LD-compatible context shape instead of inventing a comprehensive context language.

D. **No new protocol: Turtle or JSON-LD editor profile.** Keep Tripl as an authoring surface that compiles to standard RDF and store Turtle or JSON-LD as the canonical exchange artifact. Likely best if new-reader adoption is poor. A JSON-LD profile can embed contexts or use a digest-verifying loader without standardizing Tripl wire syntax. This is a credible fallback, not a failure of the project.

### Concrete collision and mutation

The catalog maps `creator` to `http://purl.org/dc/elements/1.1/creator`; the second hypothetical map uses `https://schema.org/creator` [18]. They are different RDF IRI terms, even though the underlying meanings overlap. A last-wins strategy gives a different graph when context order is reversed. A base-relative fallback for an unknown `creatr` invents a property. Candidate requires an error instead. It permits explicit `catalog:creator` to recover the intended graph. Updating a publisher mapping without updating the declared digest causes a hash error; a preserved verified cache still yields the original graph. An author can intentionally adopt a new digest with an explicit graph diff.

Digest pinning freezes the selected lexical IRI, not the future semantics or truth of that IRI. It cannot guarantee network availability, trust or authorization. Discovery should be opt-in, preserve exact bytes and be sandboxed (SSRF, redirects, DNS rebinding, privacy, resource limits); parsing should be offline by default. The richer OWL class-expression and SHACL-validation ecosystems can be layered on later via ordinary RDF. The old `classes` branch's visualization idea is orthogonal; keep view grouping separate from resolution.

## 5. Executed experiment and limits

Run `python probe.py` from `research/` with RDFLib 7.5.0. The probe is a deliberately narrow offline test implementation; it does not implement full IRI grammar, production validation, or fetching. It compares actual RDFLib-parsed Turtle, JSON-LD and N-Triples against the candidate expansion. It normalizes RDFLib's representation of plain strings to RDF 1.1 xsd:string for term comparison. Result: all four RDF triples agree. Tests passed for declaration-order invariance, alias collision, unknown aliases/labels, missing or changed bytes, non-directory base, duplicate statements, qualification yielding a different graph, literal/resource distinction, equal aliases across maps, duplicate JSON keys and forbidden context imports. These tests distinguish proposed semantics; they are not a conformance certification or independent Tripl implementations. The fixture URLs are illustrative; no live contexts were fetched.

The historical mapping snapshot used in the draft examples is available as prose; a general migration cannot assume historical server contents or infer original authors' intent. A migration tool should preserve exact expanded historical terms where known. If data owners want to correct erroneous terms, make a separate, reviewable graph change. New syntax needs an explicit version; old visualizer examples without a base are not valid interoperable documents.

### Offline archive comparison

The strict inline reader and the pinned-context probe both reproduced the four expected catalog triples. When the context URL hints changed, the pinned document still produced the original graph using archived bytes. An archive containing only the latest catalog revision could not read the old pinned document. Keeping both revisions allowed the maintainer to replay the old graph and explicitly upgrade the credit predicate from Dublin Core Elements to DCMI Terms. The equivalent inline upgrade changed the same single triple by editing the `@term` declaration. Copying the credit statement alone into a document with the new binding changed its predicate in both forms, even though the base stayed the same. [Experiment](context_archive_probe.py)

| Fixture copies | Inline bytes | Pinned bytes, including shared contexts |
|---|---:|---:|
| 1 | 355 | 678 |
| 10 | 3,550 | 4,485 |

The pinned totals count the 255 shared context bytes once. Retaining both revisions took 409 bytes across three context digests. These are raw fixture sizes before compression. The experiment used synthetic vocabulary changes and measured replay and storage. It leaves authoring time and error rates open.

Keep inline bindings as the baseline for the reader. Test pinned contexts in the catalog editing trial to see whether shared mappings reduce setup time or incorrect predicates enough to justify retaining exact context bytes.

Run `python -B research/context_archive_probe.py` from the repository root with Node.js and RDFLib 7.5.0 available. The comparison uses local fixtures.

## 6. Pilot and decision gates

1. Build a strict reader/exporter (N-Triples/Turtle) before changing the browser demo. Separate parser, term resolver and rendering. Exercise both inline and pinned forms against public fixtures; have a second implementer write a reader from the specification alone.
2. Give volunteers a catalog editing task with ten edits, vocabulary collisions and a handoff to another maintainer. Compare Tripl, Turtle and a JSON-LD or form-backed editor; record time, syntax/semantic errors, setup burden, diff clarity and reader success. Use a hypothesis, e.g. at least 20% lower median edit time/error-adjusted task time than Turtle with zero silent semantic mismatches; this threshold is proposed, not evidence.
3. Test offline archival replay after a context URL disappears or changes, deliberate upgrades, and copying statements between documents. Measure byte retention and cache management burden. Test on two independently maintained vocabularies, not only a toy catalog.
4. If pinned contexts add failure modes without material editing gains, cut them from the minimum. If the plain-text format itself shows no advantage over a standard serialization with a friendly UI, retire Tripl as a wire protocol and keep only the editor/compilation workflow. If the pilot demonstrates a specific benefit, consider registered origin discovery as an optional authoring profile, not a dependency of graph meaning.

## Sources

All sources consulted on 2026-12-05; repository permalinks and compare links are above. This is a first-pass review, not an exhaustive literature survey.

1. [DCMI Metadata Element Set 1.1, reference description](https://www.dublincore.org/documents/dces/); [creator property](https://www.dublincore.org/specifications/dublin-core/dcmi-terms/elements11/creator/).
2. [FOAF 0.99 vocabulary specification](https://xmlns.com/foaf/spec/#term_name).
3. [RDF 1.1 Concepts and Abstract Syntax](https://www.w3.org/TR/rdf11-concepts/), W3C Recommendation.
4. [RDF 1.1 Turtle](https://www.w3.org/TR/turtle/), W3C Recommendation.
5. [RDF 1.2 Concepts](https://www.w3.org/TR/rdf12-concepts/), Candidate Recommendation Draft, 16 Nov 2026.
6. [RDF 1.2 Turtle](https://www.w3.org/TR/rdf12-turtle/), Working Draft, 11 Nov 2026.
7. [JSON-LD 1.1](https://www.w3.org/TR/json-ld11/), especially §§3.1, 4.1, 4.2, 12 and IANA security considerations; Recommendation, 16 Jul 2020.
8. [JSON-LD 1.1 Processing Algorithms and API](https://www.w3.org/TR/json-ld11-api/), Recommendation, 16 Jul 2020.
9. [RFC 3986](https://www.rfc-editor.org/info/rfc3986/), especially §5.2.
10. [RFC 8615](https://www.rfc-editor.org/rfc/rfc8615), especially §§3, 4, 5.
11. [IANA Well-Known URIs registry](https://www.iana.org/assignments/well-known-uris/well-known-uris.xhtml).
12. [RDFa Core 1.1, initial contexts §9](https://www.w3.org/TR/rdfa-core/#s_initialcontexts).
13. [Tim Berners-Lee, original handwritten Notation3 grammar](https://www.w3.org/DesignIssues/OldNotation3Grammar.html).
14. [Knotation project](https://knotation.org/) and [quick start / comparison](https://knotation.org/quick-start.html).
15. [Knotation library implementation](https://github.com/knotation/knotation-cljc).
16. [Humane OWL editor](https://try.humaneowl.com/).
17. [Apache Jena RDF I/O and RIOT](https://jena.apache.org/documentation/io/).
18. [Schema.org creator](https://schema.org/creator).
