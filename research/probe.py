"""Offline semantic experiment, not a conformant general-purpose parser.
Requires RDFLib. Scope: fixture's HTTP(S) IRIs, common local IDs, flat contexts,
JSON literals. Full RFC 3987/URI validation and network policy are out of scope.
"""
from pathlib import Path
from hashlib import sha256
from urllib.parse import urljoin, urlsplit
import json
import re
from rdflib import Graph, Literal, URIRef, XSD

F = Path(__file__).parent / 'fixtures'
ALIAS = re.compile(r'[A-Za-z][A-Za-z0-9_-]*\Z')
LOCAL = re.compile(r'[A-Za-z0-9_][A-Za-z0-9_.~-]*\Z')

def require(test, message):
    if not test:
        raise ValueError(message)

def distinct(pairs):
    obj = {}
    for k, v in pairs:
        require(k not in obj, 'duplicate JSON key')
        obj[k] = v
    return obj

def iri(s):
    require(isinstance(s, str) and re.match(r'^https?://[^\s<>]+$', s), 'IRI outside probe subset')
    return s

def read_context(raw, digest):
    require(sha256(raw).hexdigest() == digest, 'digest mismatch')
    doc = json.loads(raw.decode('utf-8'), object_pairs_hook=distinct)
    require(isinstance(doc, dict) and set(doc) == {'@context'} and isinstance(doc['@context'], dict), 'invalid context')
    for k, v in doc['@context'].items():
        require(ALIAS.fullmatch(k), 'invalid alias')
        iri(v)
    return doc['@context']

def expand_lines(lines, store):
    """Yield statement occurrences. Exhaust the iterator to validate the input."""
    trimmed = (line.strip(' \t') for line in lines)
    significant = (line for line in trimmed if line and not line.startswith('#'))
    require(next(significant, None) == '@tripl 3', 'invalid version')
    base_tokens = next(significant, '').split()
    require(len(base_tokens) == 2 and base_tokens[0] == '@base', 'missing base')
    base = iri(base_tokens[1]); b = urlsplit(base)
    require(b.path.endswith('/') and not (b.query or b.fragment or b.username) and not any(x in ('.', '..') for x in b.path.split('/')), 'invalid base')
    maps = {}
    inline = {}

    def resource(t):
        if t.startswith('<') and t.endswith('>'):
            return URIRef(iri(t[1:-1]))
        require(LOCAL.fullmatch(t), 'invalid resource')
        return URIRef(urljoin(base, t))
    def predicate(t):
        if t.startswith('<') and t.endswith('>'):
            return URIRef(iri(t[1:-1]))
        if ':' in t:
            label, alias = t.split(':',1)
            require(label in maps and alias in maps[label], 'unknown qualified predicate')
            return URIRef(maps[label][alias])
        hits = {m[t] for m in [inline, *maps.values()] if t in m}
        require(len(hits) == 1, 'ambiguous predicate' if hits else 'unknown predicate')
        return URIRef(next(iter(hits)))
    body_started = False
    for line in significant:
        if line.startswith('@'):
            require(not body_started, 'directive after body')
            t = line.split()
            if t[0] == '@context':
                require(len(t) == 4 and ALIAS.fullmatch(t[1]) and t[1] not in maps, 'invalid context label')
                require(t[2].startswith('<https://') and t[2].endswith('>'), 'invalid context URL')
                require(re.fullmatch(r'sha256:[0-9a-f]{64}', t[3]), 'invalid digest')
                digest = t[3][7:]; require(digest in store, 'missing context')
                maps[t[1]] = read_context(store[digest], digest)
            elif t[0] == '@term':
                require(len(t) == 3 and ALIAS.fullmatch(t[1]) and t[1] not in inline and t[2].startswith('<') and t[2].endswith('>'), 'invalid term')
                inline[t[1]] = iri(t[2][1:-1])
            else:
                raise ValueError('unknown directive')
            continue

        body_started = True
        t = line.split(None,2); require(len(t) == 3, 'invalid triple')
        s,p,o = t
        if o.startswith('"'):
            v = json.loads(o); require(isinstance(v,str), 'invalid literal')
            obj = Literal(v, datatype=XSD.string)
        else:
            obj = resource(o)
        yield resource(s), predicate(p), obj


def expand(doc, store):
    result = Graph()
    for triple in expand_lines(doc.splitlines(), store):
        result.add(triple)
    return result

def rdf11_set(g):
    # RDF 1.1 simple literals are xsd:string. RDFLib may represent these
    # with datatype=None depending on input syntax; normalize that API detail.
    return {(s,p,Literal(str(o),datatype=XSD.string) if isinstance(o,Literal) and o.datatype is None and o.language is None else o) for s,p,o in g}

def reject(doc,store,message):
    try:
        expand(doc,store)
    except ValueError as e:
        assert message in str(e), (message,str(e))
    else:
        raise AssertionError(f'expected rejection: {message}')

if __name__ == '__main__':
    doc = (F/'book.tripl').read_text()
    store = {sha256(raw).hexdigest(): raw for raw in [(F/'catalog.jsonld').read_bytes(), (F/'people.jsonld').read_bytes()]}
    expected = rdf11_set(Graph().parse(F/'book.nt',format='nt'))
    assert len(expected) == 4
    assert rdf11_set(expand(doc,store)) == expected
    for fn,fmt in [('book.ttl','turtle'),('book.jsonld','json-ld')]:
        assert rdf11_set(Graph().parse(F/fn,format=fmt)) == expected
    print('PASS: Tripl probe, N-Triples, Turtle and JSON-LD produce the same four RDF 1.1 triples')
    lines = doc.splitlines(); lines[2],lines[3] = lines[3],lines[2]
    assert rdf11_set(expand('\n'.join(lines),store)) == expected
    reject(doc.replace('catalog:creator','creator'),store,'ambiguous predicate')
    reject(doc.replace('catalog:creator','creatr'),store,'unknown predicate')
    reject(doc.replace('catalog:creator','bogus:creator'),store,'unknown qualified predicate')
    reject(doc,{},'missing context')
    k = next(iter(store)); tampered = dict(store); tampered[k] = tampered[k] + b' '
    reject(doc,tampered,'digest mismatch')
    reject(doc.replace('@base http://example.com/','@base http://example.com/catalog'),store,'invalid base')
    assert len(expand(doc+'\nbook123 title "The Great Gatsby"\n',store)) == 4
    assert rdf11_set(expand(doc.replace('catalog:creator','people:creator'),store)) != expected
    assert len(expand(doc+'\nbook123 title title\nbook123 title "title"\n',store)) == 6
    same = b'{"@context":{"creator":"http://purl.org/dc/elements/1.1/creator"}}'
    digest = sha256(same).hexdigest()
    # Use a separate minimal document for equal-alias test.
    equal_doc = '\n'.join(['@tripl 3','@base http://example.com/',doc.splitlines()[2],f'@context same <https://example.com/same> sha256:{digest}','book123 creator author1'])
    assert len(expand(equal_doc,{**store,digest:same})) == 1
    for raw,msg in [(b'{"@context":{"title":"http://ex.org/a","title":"http://ex.org/b"}}','duplicate JSON key'),(b'{"@context":{"@import":"https://example.com/other"}}','invalid alias')]:
        d=sha256(raw).hexdigest()
        bad='\n'.join(['@tripl 3','@base http://example.com/',f'@context invalid <https://example.com/bad> sha256:{d}'])
        reject(bad,{d:raw},msg)
    print('PASS: order, collision, unknown alias/label, missing/tampered context, base, duplicate triple, explicit qualification, literal identity, equal alias, duplicate JSON key, forbidden import')
