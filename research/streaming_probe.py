"""Exercise a paused catalog feed and compare statement delivery with Oxigraph."""

from functools import partial
from hashlib import sha256
from io import BytesIO

from pyoxigraph import RdfFormat, parse
from rdflib import Graph

from probe import F, expand_lines, rdf11_set


def utf8_lines(source):
    pending = bytearray()
    while chunk := source.read(4096):
        first, *rest = chunk.split(b"\n")
        pending.extend(first)
        for part in rest:
            yield decode_line(pending.removesuffix(b"\r"))
            pending = bytearray(part)
    if pending:
        yield decode_line(pending)


def decode_line(raw):
    if b"\r" in raw:
        raise ValueError("lone carriage return")
    return raw.decode("utf-8")


def tripl_statements(source, store):
    return expand_lines(utf8_lines(source), store)


class PausedSource:
    """Supply short reads and distinguish an open pause, clean EOF, and reset."""

    def __init__(self, first, *, chunk_size=4096):
        self.chunk_size = chunk_size
        self.resume(first, AssertionError("Reader requested more input before yielding a statement"))

    def resume(self, tail, error=None):
        self.available = BytesIO(tail)
        self.error = error

    def read(self, size):
        chunk = self.available.read(min(size, self.chunk_size))
        if not chunk and self.error is not None:
            raise self.error
        return chunk


def catalog_parts(filename):
    lines = (F / filename).read_bytes().splitlines(keepends=True)
    header = b"".join(line for line in lines if line.startswith(b"@"))
    body = [line for line in lines if line.strip() and not line.startswith(b"@")]
    # The catalog title precedes the link and the linked author's description.
    _, link, author, *_ = body
    return header, link, author


def expect_failure(events, error, message=""):
    try:
        next(events)
    except error as caught:
        assert message in str(caught), str(caught)
    else:
        raise AssertionError(f"Expected {error.__name__}")


def check_delivery(read, parts, expected, bad_line, syntax_error):
    header, link, author = parts
    first, description = expected

    source = PausedSource(header + link)
    events = read(source)
    assert next(events) == first
    source.resume(link + author)
    assert list(events) == [first, description]

    source = PausedSource(header + link)
    events = read(source)
    assert next(events) == first
    source.resume(bad_line)
    expect_failure(events, syntax_error)

    source = PausedSource(header + link)
    events = read(source)
    assert next(events) == first
    source.resume(author.split(b'"', 1)[0], ConnectionResetError("producer disconnected"))
    expect_failure(events, ConnectionResetError, "producer disconnected")


def check_tripl_boundaries(read, pinned, inline, catalog_only, expected):
    pinned_header, pinned_link, _ = pinned
    missing_context = partial(tripl_statements, store=catalog_only)
    # The link uses the catalog context. The unused people context is still required.
    expect_failure(missing_context(PausedSource(pinned_header + pinned_link)), ValueError, "missing context")

    header, link, author = inline
    source = PausedSource(header + link)
    events = read(source)
    assert next(events) == expected[0]
    source.resume(b"@term late <https://example.org/late>\n")
    expect_failure(events, ValueError, "directive after body")

    # A resource token can look complete if an interrupted read is mistaken for EOF.
    partial_statement = b"book124 creator author"
    source = PausedSource(header + link)
    events = read(source)
    assert next(events) == expected[0]
    source.resume(partial_statement, ConnectionResetError("producer disconnected"))
    expect_failure(events, ConnectionResetError, "producer disconnected")

    # Preserve the finite probe's allowance for a last statement without a newline.
    first, shortened = read(BytesIO(header + link + partial_statement))
    assert first == expected[0] and str(shortened[2]) == "http://example.com/author"

    # Split CRLFs, tokens, and a multibyte UTF-8 character across individual reads.
    source = PausedSource((header + link).replace(b"\n", b"\r\n"), chunk_size=1)
    events = read(source)
    assert next(events) == expected[0]
    source.resume(author.replace(b"F. Scott Fitzgerald", "Café".encode()).replace(b"\n", b"\r\n"))
    subject, predicate, name = next(events)
    assert (subject, predicate) == expected[1][:2] and str(name) == "Café"
    assert list(events) == []


def main():
    nt = catalog_parts("book.nt")
    expected_quad = tuple(parse(b"".join(nt), format=RdfFormat.N_TRIPLES))
    expected_triple = tuple(
        rdf11_set(Graph().parse(data=line, format="nt")).pop() for line in nt[1:]
    )
    pinned = catalog_parts("book.tripl")
    catalog, people = [(F / name).read_bytes() for name in ("catalog.jsonld", "people.jsonld")]
    catalog_only = {sha256(catalog).hexdigest(): catalog}
    store = {**catalog_only, sha256(people).hexdigest(): people}
    inline = (
        b"@tripl 3\n@base http://example.com/\n"
        b"@term creator <http://purl.org/dc/elements/1.1/creator>\n"
        b"@term name <http://xmlns.com/foaf/0.1/name>\n",
        pinned[1].replace(b"catalog:", b""),
        pinned[2],
    )
    for name, parts, contexts in (("Pinned Tripl", pinned, store), ("Inline Tripl", inline, {})):
        read = partial(tripl_statements, store=contexts)
        check_delivery(read, parts, expected_triple, b"book123 missingAlias author1\n", ValueError)
        print(f"{name}: link before EOF, repeated statement, late syntax error, and disconnect passed")

    check_tripl_boundaries(partial(tripl_statements, store={}), pinned, inline, catalog_only, expected_triple)
    print("Tripl: context verification, late directive, truncated resource, EOF and split UTF-8/CRLF passed")

    turtle = catalog_parts("book-term-prefixes.ttl")
    for fmt, parts in ((RdfFormat.N_TRIPLES, nt), (RdfFormat.TURTLE, turtle)):
        check_delivery(partial(parse, format=fmt), parts, expected_quad, b"! invalid\n", SyntaxError)
        print(f"{fmt.name}: Oxigraph passed the same delivery, syntax error, and disconnect cases")


if __name__ == "__main__":
    main()
