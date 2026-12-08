# Reading Tripl while the producer is still writing

A catalog can send `book123 creator author1` before it knows anything else about either resource. Once the reader has the base and the binding for `creator`, it can expand the link as soon as the line ends. A later line can describe `author1`. This supports a different task from editing a saved file: two processes can exchange human-readable statements while the source is still growing.

## Where the reader can pause

In the candidate, the first statement closes the header. All declared contexts must already be verified, including unused contexts. The book-to-author link uses only `catalog:creator`, but a missing people context still prevents the triple from being emitted. A header with inline bindings for `creator` and `name` needs no context files. A producer that encounters an unforeseen predicate midstream can use its absolute IRI. Adding a new alias at that point would invalidate the document. [Candidate rules](candidate-spec.md) and [book fixture](fixtures/book.tripl).

The experiment starts with the book-to-author link and withholds the author's description and EOF. The Tripl reader yields the link from both inline and pinned headers before asking for more bytes. After the producer resumes, it yields a repeated link and then the author's description. A late unknown predicate or directive raises an error. The iterator yields each statement occurrence, and the finite expander adds them to a deduplicated RDF graph. The two readers share the same term resolution. [Experiment](streaming_probe.py) and [baseline probe](probe.py).

Oxigraph yielded the same link and description for N-Triples and the line-oriented Turtle template. Both reported a malformed tail and propagated a simulated connection reset during the next statement. The Tripl reader also propagated the reset when the buffered bytes ended in an apparently valid resource token. Those bytes might be a prefix of a longer identifier. If the transport reports a cut as ordinary EOF, a reader that accepts an unterminated final line can accept that shorter identifier. The probe accepts that final line for finite input, matching the baseline. [Experiment](streaming_probe.py), [Turtle fixture](fixtures/book-term-prefixes.ttl), and [Apache Jena's streaming RDF API](https://jena.apache.org/documentation/io/streaming-io.html).

## Which result can a consumer keep?

For a **finite import**, keep the candidate's whole-document acceptance rule. A consumer can display each resolved triple as tentative or stage it in a transaction. It can accept the graph after clean EOF and successful validation. An invalid tail or a reported transport failure rejects the document. Detecting a duplicate anywhere in the graph requires state in the reader or its destination. A consumer interested in statement occurrences can deliver each occurrence as it arrives.

For a **continuous feed**, the producer may stay connected indefinitely. If the catalog needs accepted updates to survive a later failure, decide the unit of acceptance with its producers and consumers. Compare committing each newline-terminated statement under a fixed header with sending finite batches that carry an explicit completion signal. The statement approach can preserve earlier links, and the batch approach can keep related edits atomic. Both can discard incomplete input. The observed behavior of Turtle and N-Triples gives the pilot a baseline for comparing setup, punctuation, and recovery.

Add a producer pause and a disconnect to the pilot. Have the producer send a link before its target's description, pause with the connection open, and then send a malformed line. Observe when the consumer can display the link and whether the publisher expects it to survive the error. That answer determines whether the candidate's document rule fits the workload.

## Reproduce

Use the same environment as the [Turtle comparison](turtle-term-prefixes.md) with RDFLib 7.5.0 and PyOxigraph 0.5.13. From the repository root run `python -B research/streaming_probe.py`. The probe simulates short reads, a producer pause, clean EOF, and a reset. Its scope is statement delivery and error propagation in the fixture formats.
