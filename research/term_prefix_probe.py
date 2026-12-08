"""Compare the catalog edit and alias failure cases using offline RDF readers."""

from hashlib import sha256

from pyoxigraph import RdfFormat, parse
from rdflib import Graph
from rdflib.plugins.parsers.notation3 import BadSyntax

from probe import F, expand, rdf11_set, reject

SCHEMA_CREDIT = "<http://example.com/book124> <https://schema.org/creator> <http://example.com/author2> .\n"


def rdflib_graph(text, fmt):
    return rdf11_set(Graph().parse(data=text, format=fmt))


def oxigraph_graph(text, fmt):
    formats = {"turtle": RdfFormat.TURTLE, "nt": RdfFormat.N_TRIPLES}
    return set(parse(text, format=formats[fmt]))


def check_turtle(reader, syntax_error, turtle, expected, edited):
    line = ":book123 creator: :author1 ."
    assert reader(turtle, "turtle") == reader(expected, "nt")
    changed = turtle.replace(line, ":book123 creator: :author2 .")
    assert reader(changed, "turtle") == reader(edited, "nt")

    try:
        reader(turtle.replace(line, ":book123 creatr: :author1 ."), "turtle")
    except syntax_error:
        pass
    else:
        raise AssertionError("Undeclared prefix creatr: was accepted")

    # A suffix on a declared prefix is legal Turtle and changes the predicate.
    assert reader(turtle.replace(line, ":book123 creator:s :author1 ."), "turtle") == reader(
        expected.replace("/1.1/creator>", "/1.1/creators>"), "nt"
    )

    # Two publishers use the word 'creator'. Try distinct labels, then reuse one.
    for label in ("peopleCreator", "creator"):
        addition = f"@prefix {label}: <https://schema.org/creator> .\n:book124 {label}: :author2 .\n"
        assert reader(turtle + addition, "turtle") == reader(expected + SCHEMA_CREDIT, "nt")


def main():
    turtle = (F / "book-term-prefixes.ttl").read_text()
    expected = (F / "book.nt").read_text()
    edited = expected.replace(
        "/creator> <http://example.com/author1>", "/creator> <http://example.com/author2>"
    )
    assert edited != expected
    readers = (("RDFLib", rdflib_graph, BadSyntax), ("Oxigraph", oxigraph_graph, SyntaxError))
    for name, reader, error in readers:
        check_turtle(reader, error, turtle, expected, edited)
        print(f"{name}: original, edit, undeclared prefix, suffix, distinct labels and rebinding passed")

    tripl = (F / "book.tripl").read_text()
    contexts = [(F / filename).read_bytes() for filename in ("catalog.jsonld", "people.jsonld")]
    store = {sha256(raw).hexdigest(): raw for raw in contexts}
    assert rdf11_set(expand(tripl, store)) == rdflib_graph(expected, "nt")
    changed = tripl.replace("catalog:creator author1", "catalog:creator author2")
    assert rdf11_set(expand(changed, store)) == rdflib_graph(edited, "nt")
    both = tripl + "\nbook124 people:creator author2\n"
    assert rdf11_set(expand(both, store)) == rdflib_graph(expected + SCHEMA_CREDIT, "nt")
    reject(tripl.replace("catalog:creator", "catalog:creators"), store, "unknown qualified predicate")
    reject(tripl.replace("catalog:creator", "creator"), store, "ambiguous predicate")
    reject(tripl, {}, "missing context")
    print("Tripl probe: original, edit, both creators, unknown member, collision and missing contexts passed")


if __name__ == "__main__":
    main()
