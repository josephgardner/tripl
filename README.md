# Tripl

Tripl is an experimental plain-text language for writing RDF triples.

- [Read the current draft (Tripl 3)](https://algoplay.com/tripl/research/candidate-spec.html)
- [Open the Tripl playground](https://algoplay.com/tripl/)
- [Read archived Draft 2](docs/draft-2.md)
- [Open the legacy editor](https://algoplay.com/tripl/legacy/)

## Read a document from the command line

With Node.js, convert an inline Tripl 3 document to N-Triples offline.

```sh
node research/tripl-read.js research/fixtures/book-inline.tripl
```

Pass `-` or omit the path to read from standard input. The reader requires `@tripl 3` and `@base`, and resolves predicates through inline `@term` bindings or full IRIs. An invalid document produces a line-numbered error on standard error and exits with status 1 before writing any triples. The [research probe](research/probe.py) covers pinned `@context` files.

Run the reader's conformance tests with `node --test research/tripl-read.test.js`.
