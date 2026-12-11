---
title: Tripl 3 Current Draft
layout: default
---

# Tripl 3 Current Draft

**Experimental draft · 2026-12-05**

This is a deliberately small RDF 1.1 graph subset, not a replacement for all RDF serializations. See [research-note.md](research-note.md) for rationale. Normative words MUST, MUST NOT, and MAY have their ordinary RFC 2119/8174 meanings here.

[Try the playground with inline bindings](editor.html).

## 1. Contract

A successful read of a document and its declared, verified context bytes returns exactly one RDF graph. It MUST NOT depend on the file's retrieval URL, clock, current publisher defaults, installed namespaces, or declaration order. A missing or invalid dependency is an error, never a different graph. This is reproducibility of RDF terms, not a guarantee about truth, authorship, or the future meaning of external ontologies.

## 2. Syntax

UTF-8, no BOM; accept LF or CRLF line endings (reject lone CR). Strip leading/trailing ASCII space and tab on each line. Empty lines and lines beginning `#` are ignored. No inline comments. Each remaining line is one directive or one statement. Tokens are separated by one or more ASCII spaces/tabs; spaces inside a quoted string or an angle-delimited IRI are not separators (IRI whitespace is invalid). No trailing period.

```text
@tripl 3
@base http://example.com/
@term title <http://purl.org/dc/elements/1.1/title>
@context catalog <https://example.com/vocab/catalog.jsonld> sha256:HEX64
book123 creator author1
book123 title "The Great Gatsby"
```

The first non-comment line MUST be exactly the version directive (two tokens). The next MUST be `@base` with one absolute HTTP(S) URI, no userinfo, query, fragment or dot segments, and a path ending `/`. (The base is a resource identifier namespace, not necessarily an accessible location.) All `@term` and `@context` directives precede all triples; no other directives are legal. A document may contain zero triples or contexts. `HEX64` is a placeholder for exactly 64 lowercase ASCII hexadecimal characters.

Lexical classes (ASCII unless stated):

- alias and context label: `[A-Za-z][A-Za-z0-9_-]*`, case-sensitive.
- local resource token: `[A-Za-z0-9_][A-Za-z0-9_.~-]*`; a single nonempty path segment. No colon, slash, percent, whitespace, or leading dot. IDs outside this subset must use absolute IRI syntax.
- absolute IRI: `<` + absolute RDF 1.1 IRI, as defined by RFC 3987 and RDF Concepts + `>`. Validate syntax; no escaped IRI syntax, relative IRI, blank node, embedded angle bracket or whitespace. Fragment identifiers are permitted for RDF terms. Preserve the exact IRI string; do not lowercase, normalize Unicode, percent-decode, change scheme or follow redirects for RDF term identity.
- literal: a single double-quoted JSON string as defined by RFC 8259, without unescaped control characters or unpaired surrogate code points; decode escapes to Unicode scalar values. No datatype or language suffix in this initial subset. All literals have datatype `http://www.w3.org/2001/XMLSchema#string`.
- statement: subject (local resource or absolute IRI), predicate (alias, `label:alias`, or absolute IRI), object (local resource, absolute IRI, or literal). Literals in subject/predicate position are invalid. No implicit numbers, booleans, dates, blank nodes, named graphs or class inference. A class assertion can be made by using the absolute rdf:type IRI or an explicitly bound alias as predicate and a class IRI as object.

A base URI resolves local resource tokens according to RFC 3986 section 5.2; the trailing slash and single-segment grammar remove path-merging ambiguity. Aliases only resolve in predicate position. For example, `book123 title title` has a resource object `http://example.com/title`, whereas `book123 title "title"` has a string object. No base-relative fallback for predicates.

## 3. Contexts and expansion

An `@term alias <IRI>` declares an inline binding. Duplicate inline alias declarations are invalid, even if identical. A named `@context label <URL> sha256:HEX64` declares a flat remote context. The label MUST be unique; the URL MUST be an absolute HTTPS URL with no userinfo or fragment. The URL is a retrieval hint and the digest is an exact-byte integrity requirement, not a vocabulary IRI. Different labels MAY refer to identical bytes.

The loader MUST supply the context's original representation bytes (after HTTP transfer/content decoding, before JSON parsing or any reserialization). Verify the SHA-256 digest over those bytes before parsing. The context MUST be UTF-8 JSON without BOM, exactly an object with a single `@context` member whose value is an object of alias keys and absolute IRI string values. Reject duplicate JSON keys at any level, invalid Unicode, invalid IRIs, and any other shapes (including `@import`, `@vocab`, scoped contexts, keyword aliases, arrays and type coercion). Tripl reads the `@context` member as a predicate alias table. Each value MUST be used verbatim as an RDF IRI when selected by Tripl's lookup rules below. The alias grammar disallows JSON-LD keywords. There are no transitive dependencies.

Load and validate **every** declared context before expansion, even if no statement uses it. The parser MUST support a caller-supplied byte store keyed by digest for offline use. If bytes are absent, it MUST fail unless the caller has explicitly enabled a safe retrieval loader. On mismatch or retrieval failure it MUST NOT silently use live defaults or stale bytes with a different digest. A correctly pinned cache remains valid if the original publisher disappears. No availability guarantee is made without retaining the bytes.

Resolution of a predicate:

1. Absolute IRI: return the IRI itself without a lookup.
2. Qualified `label:alias`: use the alias in the specified context only; unknown label or alias is an error. Labels are not RDF namespace prefixes; do not concatenate them with alias strings.
3. Bare alias: collect the IRI values from the inline table and all declared context tables containing that alias. Deduplicate by exact RDF IRI string equality. Zero matches: unknown predicate error. One distinct value: use it. Two or more: ambiguity error, requiring qualified syntax, a fresh inline alias, or an absolute IRI. Inline declarations do not shadow other contexts; declaration order does not give precedence.

Resolve subjects and nonliteral objects independently of contexts, then form triples. Deduplicate exact triples as a set. Do not dereference RDF term IRIs, perform inference, validate vocabulary ranges, or infer datatypes. An error anywhere invalidates the entire document; a tool MAY show diagnostics or a tentative preview but MUST NOT present a partial graph as the successfully parsed result.

## 4. Authoring discovery, not exchange semantics

A tool MAY offer publisher-provided alias maps from a user-selected location (including ordinary HTTPS URLs, a project manifest or a locally configured catalog). It can cache and suggest terms, then generate inline `@term` declarations or explicit pinned contexts. It MUST NOT consult such discovery as part of interpreting a saved version-3 document. There is no mandatory automatic fetch. An editor may hide the boilerplate in its interface, but copying a triple alone into another document is not a semantically safe interchange operation.

No well-known suffix is introduced by this candidate. If a future interoperable discovery profile registers `tripl.json`, it must use RFC 8615's origin-root `/.well-known/tripl.json`, specify authority, scopes, HTTPS, port, redirects, media type and errors, and obtain IANA registration; do not append it to a resource base path. Discovery may change over time; persisted terms may not. Publishing a new digest is an explicit vocabulary upgrade, not an automatic correction of old documents.

Safe retrieval: no implicit network or RDF dereferencing; opt-in context loading SHOULD be bounded by time/size and restricted by origin policy, HTTPS and certificate validation. A network loader MUST reject loopback/private/link-local destinations and unsafe redirects, not send ambient credentials, and apply the policy after DNS resolution and at each redirect. Cache by verified digest. Integrity is not authenticity: a malicious author can pin malicious terms. Local maps must still be reviewed. Treat labels/literals as data, not DOT/HTML/script.

## 5. Complete offline example

The following fixtures ship with this proposal; the URLs below are illustrative, not live endpoints. Their exact UTF-8 bytes include one final LF. Do not pretty-print the context files if preserving these hashes.

`fixtures/catalog.jsonld`:

```json
{"@context":{"creator":"http://purl.org/dc/elements/1.1/creator","title":"http://purl.org/dc/elements/1.1/title","date":"http://purl.org/dc/elements/1.1/date"}}
```

`fixtures/people.jsonld`:

```json
{"@context":{"name":"http://xmlns.com/foaf/0.1/name","creator":"https://schema.org/creator"}}
```

`fixtures/book.tripl`:

```text
@tripl 3
@base http://example.com/
@context catalog <https://example.com/vocab/catalog.jsonld> sha256:65239d2a4d284cd76ecd69c022c057274430a6042f0bec4355aec50d21310b48
@context people <https://example.com/vocab/people.jsonld> sha256:843634d855026ab75ae60ad088c42a2ec87d2d21dd782c48852bad0b07d161e7
book123 title "The Great Gatsby"
book123 catalog:creator author1
author1 name "F. Scott Fitzgerald"
book123 date "1925-04-10"
```

Expected graph (N-Triples; plain strings denote xsd:string):

```nt
<http://example.com/book123> <http://purl.org/dc/elements/1.1/title> "The Great Gatsby" .
<http://example.com/book123> <http://purl.org/dc/elements/1.1/creator> <http://example.com/author1> .
<http://example.com/author1> <http://xmlns.com/foaf/0.1/name> "F. Scott Fitzgerald" .
<http://example.com/book123> <http://purl.org/dc/elements/1.1/date> "1925-04-10" .
```

Changing `catalog:creator` to `creator` MUST fail: the two contexts disagree even though their respective properties are related. Replacing it with `people:creator` succeeds but produces a different graph. Reordering context declarations does not resolve ambiguity or change a successful graph.

The standalone equivalent is also available as [`fixtures/book-inline.tripl`](fixtures/book-inline.tripl). The reader's conformance test checks its N-Triples export against `book.nt`.

```text
@tripl 3
@base http://example.com/
@term title <http://purl.org/dc/elements/1.1/title>
@term creator <http://purl.org/dc/elements/1.1/creator>
@term name <http://xmlns.com/foaf/0.1/name>
@term date <http://purl.org/dc/elements/1.1/date>
book123 title "The Great Gatsby"
book123 creator author1
author1 name "F. Scott Fitzgerald"
book123 date "1925-04-10"
```

### Equivalent Turtle and JSON-LD

Both Tripl examples above expand to the same four triples. For `book123 catalog:creator author1`, `@base` gives the two resource IRIs and the catalog's `creator` alias gives the Dublin Core predicate IRI.

The [Tripl playground](editor.html) experiments with shorter source. It assumes Tripl 3 and the page's origin as the base (for example `https://example.com/`) when their declarations are omitted. A bare predicate without an alias uses the active base. Authors can use `@term` for individual aliases, and vocabulary suggestions can qualify a predicate with a namespace prefix. These are experimental authoring rules. The collapsible preview shows the RDF graph and Turtle, N-Triples, and compact JSON-LD views of it.

The playground also prototypes `@prefix dc <http://purl.org/dc/elements/1.1/>`. Write this declaration before the triples and use names such as `dc:title` wherever an IRI is expected. Expansion concatenates the namespace IRI and the local name. Each prefix label can be declared once. The candidate's pinned context lookup rules above remain separate from this experiment.

The [Turtle example](fixtures/book.ttl) expresses that graph with an explicit base and vocabulary prefixes.

```turtle
@base <http://example.com/> .
@prefix dc: <http://purl.org/dc/elements/1.1/> .
@prefix foaf: <http://xmlns.com/foaf/0.1/> .

<book123> dc:title "The Great Gatsby" ;
    dc:creator <author1> ;
    dc:date "1925-04-10" .
<author1> foaf:name "F. Scott Fitzgerald" .
```

Expanded JSON-LD 1.1 uses absolute IRIs for subjects and predicates, `@id` for a resource object, and `@value` for a string object. The date stays an `xsd:string` literal. The expanded document can be read offline using a JSON-LD processor. A [compact JSON-LD example](fixtures/book.jsonld) expresses the same graph using an inline JSON-LD context.

```json
[
  {
    "@id": "http://example.com/book123",
    "http://purl.org/dc/elements/1.1/title": [{"@value": "The Great Gatsby"}],
    "http://purl.org/dc/elements/1.1/creator": [{"@id": "http://example.com/author1"}],
    "http://purl.org/dc/elements/1.1/date": [{"@value": "1925-04-10"}]
  },
  {
    "@id": "http://example.com/author1",
    "http://xmlns.com/foaf/0.1/name": [{"@value": "F. Scott Fitzgerald"}]
  }
]
```

These conversions preserve the RDF graph. Keep the Tripl source if authors need its comments, aliases, or statement order.

## 6. Migration from draft 2

Do not automatically treat old documents as version 3. A migration tool accepts the original base, exact historical mapping snapshot and triples (including legacy unbracketed absolute URIs where known). The operator confirms or explicitly selects the historical interpretation; migration writes a version marker and explicit bindings or a pinned flat context. It must not silently change `http://purl.org/dc/elements/1.1/name` to FOAF name: that's a graph change, even though the former is not defined by DCMI. Preserve it verbatim for graph fidelity or make a separate, intentional vocabulary correction. The illustrative candidate example above intentionally uses FOAF name as a corrected *new* catalog, not a lossless migration. Preserve string dates as strings. If historical mapping or relative identifier interpretation cannot be recovered, report uncertainty and do not claim equivalence. For a non-directory base, expand each known resource to its exact historical absolute IRI, then choose a valid new base (or refuse if ambiguous). Bracketed draft-1 and base-less visualizer inputs require separate explicit import; not valid version-3 documents.

## 7. Conformance discriminators

| Case | Expected |
|---|---|
| Book fixture with both pinned maps | Four triples exactly matching book.nt |
| Reverse the two context lines | Same four triples |
| Unqualified `creator` with both maps | Ambiguous predicate, no graph |
| `people:creator` | Schema.org IRI, not Dublin Core |
| Two maps agree on the same IRI | Bare alias succeeds |
| Missing alias or misspelled label | Error, never base-relative expansion |
| `book123 title title` vs `book123 title "title"` | Resource object vs xsd:string object |
| Reformat a context file, even with same JSON meaning | Hash mismatch, unless original bytes are available |
| Context file missing, even if not used | Error unless verified cached bytes available |
| Duplicate JSON key or `@import` even with matching digest | Invalid context |
| `@base http://example.com/catalog` | Invalid base, must end slash |
| Literal subject, bare numeric object, unknown directive | Literal subject/unknown directive fail; bare `123` is a resource, never a number |
| Duplicate triple | Same RDF graph |
| Move document between hosts | Same graph with same pinned bytes |

The included probe exercises a subset of these cases and compares the fixture against RDFLib's Turtle, JSON-LD and N-Triples parsers. It is not a production reader or proof of independent candidate implementations.

## 8. Open issues and exit criteria

Whether remote contexts earn their complexity remains an experiment. If inline aliases plus authoring discovery suffice, remove `@context` from the minimal standard. Consider typed/language-tagged literals only after the core is tested. Do not create a custom class language, context recursion or arbitrary ontology inference before there is a use case and conformance plan. No new media-type or well-known registration is claimed. A future interoperable public spec must address format identification and, if needed, media-type registration under RFC 6838.

The [offline archive comparison](research-note.md#offline-archive-comparison) checks replay and deliberate vocabulary upgrades for inline and pinned documents.

The document rule in §3 governs finite imports. The [streaming experiment](streaming.md) shows that a reader can deliver tentative statements before EOF. If a pilot needs durable updates on a connection that can stay open indefinitely, decide its acceptance unit and completion signal before specifying a feed profile.

Normative foundations: [RDF 1.1 Concepts](https://www.w3.org/TR/rdf11-concepts/), [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986), [RFC 3987](https://www.rfc-editor.org/rfc/rfc3987), [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), [JSON-LD 1.1](https://www.w3.org/TR/json-ld11/), [RFC 8615](https://www.rfc-editor.org/rfc/rfc8615).
