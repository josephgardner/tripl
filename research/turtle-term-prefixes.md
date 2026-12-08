# Can a catalog keep its short predicate names in Turtle?

The book example can. Bind the Turtle prefix `creator:` to the complete Dublin Core property IRI. A cataloger can then change a credit by editing one line, and a second reader can recover the exact predicate from the saved file. This gives the volunteer-catalog pilot a stronger control than conventional prefixed Turtle alone. It also exposes a difference worth testing with authors. A Turtle prefix can produce an unintended predicate even when the document parses successfully.

## The editing task

A maintainer declares resource identifiers and predicate labels at the top of the document. These two declarations suffice for the credit line. The complete fixture also declares `title:`, `name:`, and `date:`. Giving the prefix an empty local part yields the exact IRI in its declaration. The maintainer can therefore pick labels for properties from unrelated vocabularies. [Turtle IRI syntax](https://www.w3.org/TR/turtle/#sec-iri) and [prefixed-name grammar](https://www.w3.org/TR/turtle/#grammar-production-PrefixedName).

```turtle
@prefix : <http://example.com/> .
@prefix creator: <http://purl.org/dc/elements/1.1/creator> .
:book123 creator: :author1 .
```

A cataloger reassigns the credit on book 123 to author 2. The Turtle edit is `:book123 creator: :author2 .`. In the supplied pinned Tripl file it is `book123 catalog:creator author2`. In both, the old credit is replaced by the following triple and the other three triples survive, including the name on the original author. [Turtle fixture](fixtures/book-term-prefixes.ttl), [Tripl fixture](fixtures/book.tripl), and [original expected graph](fixtures/book.nt).

```nt
<http://example.com/book123> <http://purl.org/dc/elements/1.1/creator> <http://example.com/author2> .
```

## What the readers accepted

RDFLib and Oxigraph each parsed the Turtle inputs and compared their own RDF graph terms against independently specified N-Triples. The supplied Tripl probe used the same expected graphs with the archived context bytes. The fixtures contain no blank nodes, so set equality suffices. The edited graph, including every retained triple, was checked separately from the original. [Experiment](term_prefix_probe.py) and [RDF graph comparison](https://www.w3.org/TR/rdf11-concepts/#graph-isomorphism).

| Case | Turtle with whole-property prefixes | Pinned Tripl fixture |
|---|---|---|
| Read the original, then read the edit | Both readers recovered the expected four triples in each run. | The probe recovered the same two graphs. |
| Read the document with no context files | The declarations in the file sufficed. | The probe rejected the missing context. The candidate also offers self-contained inline declarations. |
| Use an undeclared name | Both rejected `creatr:`. | The probe rejected the unknown entry `catalog:creators`. |
| Append a letter to a known prefix | Both accepted `creator:s` and emitted the unintended IRI ending in `/creators`. | Looking up `catalog:creators` required an actual map entry. |
| Credit a second book using Schema.org's creator | A second prefix `peopleCreator:` added exactly the intended fifth triple. Rebinding `creator:` partway through the file also succeeded. Earlier uses retained their Dublin Core IRI. | `people:creator` added the same fifth triple. With both mappings in scope the probe rejected bare `creator`. |

The complete alias-style Turtle fixture takes 392 bytes, compared with 262 for the supplied conventional Turtle and 423 for the pinned Tripl document plus 255 for its two contexts. The Tripl maps also carry the second publisher's alternative `creator`; the four-triple Turtle fixture declares only the properties it uses. These are file sizes for one record layout. They do not measure effort or storage across a collection.

## Decision for the pilot

The live-feed task gives the pilot a second criterion. A cataloger can send a link while a downstream process is already reading. Test when the first link becomes usable and what the consumer keeps if the feed later fails. [Streaming experiment](streaming.md).

Include a one-statement-per-line Turtle template in the next editing trial. Arbitrary short labels, line-local edits, and offline replay of this graph already work with existing readers. The remaining case for Tripl is more specific. Its table lookup catches some legal-but-unintended predicates, and the candidate detects conflicts between publishers before selecting a bare name. If maintainers want those checks in Turtle, someone must validate the authoring convention, including suffixes and rebinding. An ordinary Turtle reader accepts both.

Give catalogers the same credit correction and conflicting-vocabulary task in this Turtle template, inline Tripl, and pinned Tripl. Count incorrect predicate IRIs as errors even when parsing succeeds. Record header setup separately from edit time and have a fresh reader replay the handoff offline. A repeatable reduction in semantic errors or editing time could justify the extra reader or context-management work. This experiment measured protocol behavior only. It leaves that human benefit open.

## Reproduce

From the repository root, with Python 3.10.10 and a virtual environment active, run the following. The package installation is the only step that needs a package source. Both probes use local data.

```sh
python -m pip install rdflib==7.5.0 pyoxigraph==0.5.13
python research/probe.py
python -B research/term_prefix_probe.py
```

The baseline probe reproduced the [supplied output](probe-results.txt) byte for byte. The new experiment prints one passing line each for RDFLib, Oxigraph, and the Tripl probe. The two independent readers test Turtle interoperability. The candidate side still has a single experimental reader. [Oxigraph parser documentation](https://pyoxigraph.readthedocs.io/en/stable/io.html#pyoxigraph.parse).
