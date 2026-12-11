"""Compare inline and pinned catalog documents through an offline vocabulary upgrade."""

from hashlib import sha256
from subprocess import run

from rdflib import Graph, URIRef

from probe import F, expand, rdf11_set, reject

OLD_CREATOR = "http://purl.org/dc/elements/1.1/creator"
NEW_CREATOR = "http://purl.org/dc/terms/creator"


def read_inline(document):
    result = run(
        ["node", str(F.parent / "tripl-read.js"), "-"],
        input=document,
        text=True,
        encoding="utf-8",
        capture_output=True,
        check=False,
    )
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return rdf11_set(Graph().parse(data=result.stdout, format="nt"))


def main():
    inline = (F / "book-inline.tripl").read_text(encoding="utf-8")
    pinned = (F / "book.tripl").read_text(encoding="utf-8")
    catalog = (F / "catalog.jsonld").read_bytes()
    people = (F / "people.jsonld").read_bytes()
    old_digest = sha256(catalog).hexdigest()
    people_digest = sha256(people).hexdigest()
    archive = {old_digest: catalog, people_digest: people}

    expected = rdf11_set(Graph().parse(F / "book.nt", format="nt"))
    assert read_inline(inline) == rdf11_set(expand(pinned, archive)) == expected

    # Point the hints at a different host. All actual reads still use the archive.
    moved = pinned.replace("https://example.com/vocab/", "https://mirror.example.net/catalog/")
    assert moved != pinned
    assert rdf11_set(expand(moved, archive)) == expected
    reject(moved, {}, "missing context")
    assert read_inline(inline) == expected
    print("PASS: both forms reproduce book.nt; pinned replay survives changed URLs with archived bytes")

    revised_catalog = catalog.replace(OLD_CREATOR.encode("ascii"), NEW_CREATOR.encode("ascii"))
    revised_digest = sha256(revised_catalog).hexdigest()
    assert revised_digest != old_digest
    current_only = {revised_digest: revised_catalog, people_digest: people}
    reject(pinned, current_only, "missing context")
    reject(pinned, {old_digest: revised_catalog, people_digest: people}, "digest mismatch")

    # Keep the old and new revisions under their own verified digests.
    both_revisions = {**archive, **current_only}
    pinned_upgrade = pinned.replace(old_digest, revised_digest)
    inline_upgrade = inline.replace(
        f"@term creator <{OLD_CREATOR}>", f"@term creator <{NEW_CREATOR}>"
    )
    old_credit = (
        URIRef("http://example.com/book123"),
        URIRef(OLD_CREATOR),
        URIRef("http://example.com/author1"),
    )
    new_credit = (old_credit[0], URIRef(NEW_CREATOR), old_credit[2])
    assert old_credit in expected and new_credit not in expected
    upgraded = (expected - {old_credit}) | {new_credit}
    assert rdf11_set(expand(pinned, both_revisions)) == read_inline(inline) == expected
    assert rdf11_set(expand(pinned_upgrade, both_revisions)) == read_inline(inline_upgrade) == upgraded
    print("PASS: the old graph survives an upgrade; deliberately selecting the new mapping changes only its credit")

    # Copy just the credit statement with the same base. The receiver has a
    # different alias mapping, so its header determines the resulting credit.
    for original, destination, read, statement in (
        (inline, inline_upgrade, read_inline, "book123 creator author1"),
        (
            pinned, pinned_upgrade, lambda doc: rdf11_set(expand(doc, both_revisions)),
            "book123 catalog:creator author1",
        ),
    ):
        assert statement in original.splitlines()
        for document, credit in ((original, old_credit), (destination, new_credit)):
            directives = [line for line in document.splitlines() if line.startswith("@")]
            assert read("\n".join([*directives, statement, ""])) == {credit}
    print("PASS: copying a credit statement alone can change its predicate in either form")

    context_bytes = sum(map(len, archive.values()))
    inline_size = len((F / "book-inline.tripl").read_bytes())
    pinned_size = len((F / "book.tripl").read_bytes())
    for label, copies in (("One fixture", 1), ("Ten fixture copies", 10)):
        print(f"{label}: {copies * inline_size} inline bytes; "
              f"{copies * pinned_size + context_bytes} pinned bytes, including {context_bytes} shared context bytes")
    print(f"Dual-version archive: {sum(map(len, both_revisions.values()))} context bytes across {len(both_revisions)} digests")


if __name__ == "__main__":
    main()
