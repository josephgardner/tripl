#!/usr/bin/env node
// Deterministic fuzz test for research/tripl-parser.js.
//
// Run with: node research/fuzz-tripl.js [--iterations N] [--seed N] [--verbose]
//
// The test builds valid documents, mutates them (and sometimes makes fully
// random ones), then reports any case where the parser throws something other
// than TriplError, returns an inconsistent graph, or a serializer crashes.

const { TriplError, readHeader, expand, groupTriples, turtle, jsonLd } = require('./tripl-parser.js');
const { generate: generateDemo } = require('./tripl-demo.js');

const argv = process.argv.slice(2);
function flag(name, fallback) {
  const index = argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) return true;
  return value;
}
const iterations = Number(flag('iterations', 5000));
const seed = Number(flag('seed', 0x5eed));
const verbose = Boolean(flag('verbose', false));

function mulberry32(a) {
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(seed);
const integer = (n) => Math.floor(random() * n);
const pick = (list) => list[integer(list.length)];
const chance = (p) => random() < p;

const bases = [
  'https://example.com/',
  'http://example.com/',
  'https://books.example.org/catalog/',
  'https://example.com/a/b/',
];
const prefixes = [
  ['dc', 'http://purl.org/dc/elements/1.1/'],
  ['schema', 'https://schema.org/'],
  ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
];
const predicateIris = [
  'http://purl.org/dc/elements/1.1/title',
  'https://schema.org/author',
  'http://xmlns.com/foaf/0.1/name',
  'https://schema.org/datePublished',
];
const stringValues = [
  'The Great Gatsby',
  'To Kill a Mockingbird',
  'café',
  '書名',
  'emoji 😀 and \\u263A',
  'quote \\" and backslash \\\\',
  'line\\nbreak and tab\\t',
  '',
];

function localId() {
  return pick(['book', 'author', 'subject', 'publisher', 'catalog', 'award']) + integer(60);
}

function resourceToken(declaredTerms) {
  const roll = random();
  if (roll < 0.35) return localId();
  if (roll < 0.65 && declaredTerms.length) return pick(declaredTerms);
  return `<${pick(bases)}${localId()}>`;
}

function predicateToken(declaredTerms, declaredPrefixes) {
  const roll = random();
  if (roll < 0.3 && declaredTerms.length) return pick(declaredTerms);
  if (roll < 0.6 && declaredPrefixes.length) {
    const [label, namespace] = pick(declaredPrefixes);
    return `${label}:${namespace.split(/[\/#]/).filter(Boolean).at(-1)}`;
  }
  if (roll < 0.8) return `<${pick(predicateIris)}>`;
  return pick(['title', 'creator', 'name', 'date']);
}

function literalToken() {
  return `"${pick(stringValues)}"`;
}

function makeValidSource() {
  const lines = [];
  if (chance(0.7)) lines.push('@tripl 3');
  if (chance(0.8)) lines.push(`@base ${pick(bases)}`);
  const declaredPrefixes = prefixes.filter(() => chance(0.4));
  for (const [label, namespace] of declaredPrefixes) lines.push(`@prefix ${label} <${namespace}>`);
  const declaredTerms = [];
  for (let i = 0, count = integer(3); i < count; i += 1) {
    const alias = pick(['title', 'creator', 'name', 'date', 'label']);
    if (declaredTerms.includes(alias)) continue;
    declaredTerms.push(alias);
    lines.push(`@term ${alias} <${pick(predicateIris)}>`);
  }
  if (chance(0.15)) lines.push('# a comment');
  const triples = integer(9);
  for (let i = 0; i < triples; i += 1) {
    if (chance(0.1)) lines.push('');
    if (chance(0.1)) lines.push('# another comment');
    const indent = chance(0.2) ? pick([' ', '\t', '  ']) : '';
    const object = chance(0.5) ? literalToken() : resourceToken(declaredTerms);
    lines.push(`${indent}${resourceToken(declaredTerms)} ${predicateToken(declaredTerms, declaredPrefixes)} ${object}`);
  }
  const ending = chance(0.15) ? '\r\n' : '\n';
  return lines.join(ending) + (chance(0.5) ? ending : '');
}

const mutationChars = [
  'a', 'Z', '0', '<', '>', '"', '\\', ':', '/', ' ', '\t', '\n', '\r', '@', '#', '.', '~', '-', '_',
  '%', '%zz', 'é', '書', '😀', '\u0000', '\u000b', '\uD800', '\uDFFF', '[]', '{}', '|', '^', '`', '?', '&',
];

function mutate(source) {
  let text = source;
  for (let count = 1 + integer(3); count > 0; count -= 1) {
    const index = integer(text.length + 1);
    switch (integer(8)) {
      case 0:
        text = text.slice(0, index) + pick(mutationChars) + text.slice(index);
        break;
      case 1:
        text = text.slice(0, index) + text.slice(index + 1 + integer(6));
        break;
      case 2:
        text = text.slice(0, index) + pick(mutationChars).repeat(1 + integer(4)) + text.slice(index + integer(4));
        break;
      case 3:
        text = text.slice(0, index);
        break;
      case 4: {
        const line = pick(['@term', '@prefix dc <https://x/>', 'book1 title "x"', '# x', '', '@base https://x/', '@tripl 3']);
        text = text.slice(0, index) + '\n' + line + text.slice(index);
        break;
      }
      case 5: {
        const lines = text.split('\n');
        if (lines.length) lines.splice(integer(lines.length + 1), 0, pick(lines));
        text = lines.join('\n');
        break;
      }
      case 6:
        text = '\uFEFF' + text;
        break;
      default:
        text = text.replace(/\n/g, '\r');
        break;
    }
  }
  return text;
}

const randomTokens = ['@tripl', '@base', '@prefix', '@term', '3', 'dc', 'schema', 'book1', 'author2', 'title',
  'creator', '"value"', '"unterminated', '<https://example.com/>', '<>', '<bad>', 'dc:title', ':::', 'a:b:c',
  '#', '', 'https://example.com/', '\uFEFF', '\r', '\u0000', 'café', '😀', '%', '%20', '~', '.', '..'];

function randomSource() {
  const lines = [];
  for (let i = 0, count = integer(8); i < count; i += 1) {
    const fields = [];
    for (let j = 0, fieldCount = integer(5); j < fieldCount; j += 1) fields.push(pick(randomTokens));
    lines.push(fields.join(pick([' ', '\t', '  ', ''])));
  }
  return lines.join(pick(['\n', '\r\n', '\r']));
}

const absoluteHttp = (value) => {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false;
  try { return new URL(value).protocol === 'http:' || new URL(value).protocol === 'https:'; } catch { return false; }
};

function exercise(source) {
  const header = readHeader(source, { supportedVersion: '3', defaultBase: 'https://example.com/' });
  const result = expand(header, {});
  const { triples } = result;
  const ser = [...triples.values()];
  for (const { subject, predicate, object } of ser) {
    if (!absoluteHttp(subject)) throw new Error(`subject is not an absolute HTTP IRI: ${subject}`);
    if (!absoluteHttp(predicate)) throw new Error(`predicate is not an absolute HTTP IRI: ${predicate}`);
    const keys = Object.keys(object);
    if (keys.length !== 1 || (keys[0] !== '@id' && keys[0] !== '@value')) throw new Error(`bad object shape: ${JSON.stringify(object)}`);
    if ('@id' in object && !absoluteHttp(object['@id'])) throw new Error(`object IRI is not absolute HTTP: ${object['@id']}`);
    if ('@value' in object && typeof object['@value'] !== 'string') throw new Error(`object value is not a string: ${JSON.stringify(object)}`);
  }

  const graph = groupTriples(triples);
  let grouped = 0;
  for (const properties of graph.values()) for (const objects of properties.values()) grouped += objects.length;
  if (grouped !== triples.size) throw new Error(`groupTriples lost triples: ${grouped} !== ${triples.size}`);

  const nt = [...triples.keys()].map(line => `${line} .`).join('\n');
  for (const line of nt.split('\n').filter(Boolean)) {
    if (!/^<[^<>\s]+> <[^<>\s]+> (?:"(?:[^"\\]|\\.)*"|<[^<>\s]+>) \.$/.test(line)) throw new Error(`bad N-Triples line: ${line}`);
  }

  turtle(graph, header.base);
  const json = jsonLd(graph, header.base, result.aliases);
  const parsed = JSON.parse(json);
  if (triples.size && !parsed['@graph'] && !parsed['@id']) throw new Error('JSON-LD lost the graph');

  const again = expand(readHeader(source, { supportedVersion: '3', defaultBase: 'https://example.com/' }), {});
  if ([...again.triples.keys()].join('\n') !== [...triples.keys()].join('\n')) throw new Error('parser is not deterministic');

  return result;
}

const expectations = [
  { name: 'empty document', source: '', valid: true, triples: 0 },
  { name: 'comments only', source: '# one\n  # two\n', valid: true, triples: 0 },
  { name: 'version and base', source: '@tripl 3\n@base https://example.com/\n', valid: true, triples: 0 },
  { name: 'wrong version', source: '@tripl 2', valid: false, line: 1 },
  { name: 'base without slash', source: '@base https://example.com/x', valid: false },
  { name: 'base with query', source: '@base https://example.com/?a', valid: false },
  { name: 'base with fragment', source: '@base https://example.com/#a', valid: false },
  { name: 'base with dot segment', source: '@base https://example.com/a/../', valid: false },
  { name: 'lone carriage return', source: '@base https://example.com/\rbook1 title "x"', valid: false },
  { name: 'byte order mark', source: '\uFEFF@base https://example.com/', valid: false, line: 1 },
  { name: 'duplicate triple', source: 'book1 title "x"\nbook1 title "x"', valid: true, triples: 1 },
  { name: 'directive after triple', source: 'book1 title "x"\n@term a <https://example.com/a>', valid: false, line: 2 },
  { name: 'duplicate term', source: '@term a <https://example.com/a>\n@term a <https://example.com/a>', valid: false, line: 2 },
  { name: 'duplicate prefix', source: '@prefix a <https://example.com/>\n@prefix a <https://example.com/>', valid: false, line: 2 },
  { name: 'unknown prefix', source: 'book1 a:b "x"', valid: false },
  { name: 'literal subject', source: '"s" title "x"', valid: false },
  { name: 'local resource object', source: 'book1 title title', valid: true, triples: 1, triple: '<https://example.com/book1> <https://example.com/title> <https://example.com/title>' },
  { name: 'literal object', source: 'book1 title "title"', valid: true, triples: 1, triple: '<https://example.com/book1> <https://example.com/title> "title"' },
  { name: 'escaped astral literal', source: 'book1 title "\\uD83D\\uDE00"', valid: true },
  { name: 'unpaired surrogate', source: 'book1 title "\\uD800"', valid: false },
  { name: 'invalid percent escape', source: '<https://example.com/%zz> title "x"', valid: false },
  { name: 'userinfo in identifier', source: '<https://user@example.com/x> title "x"', valid: false },
  { name: 'query and fragment in identifier', source: '<https://example.com/x?y#z> title "x"', valid: true },
  { name: 'qualified prefix predicate', source: '@prefix dc <http://purl.org/dc/elements/1.1/>\nbook1 dc:title "x"', valid: true, triples: 1, triple: '<https://example.com/book1> <http://purl.org/dc/elements/1.1/title> "x"' },
  { name: 'inline term alias', source: '@term title <http://purl.org/dc/elements/1.1/title>\nbook1 title "x"', valid: true, triples: 1, triple: '<https://example.com/book1> <http://purl.org/dc/elements/1.1/title> "x"' },
  { name: 'crlf line endings', source: '@base https://example.com/\r\nbook1 title "x"\r\n', valid: true, triples: 1 },
  { name: 'indented statements', source: '   @base https://example.com/\n\tbook1 title "x"', valid: true, triples: 1 },
  { name: 'comment before triple', source: '@base https://example.com/\n# note\nbook1 title "x"', valid: true, triples: 1 },
  { name: 'unsupported context directive', source: '@context a <https://example.com/a> sha256:00', valid: false },
  { name: 'bare absolute url object', source: 'book1 title https://example.com/other', valid: false },
];
let expectationFailures = 0;
for (const expectation of expectations) {
  let result = null;
  let error = null;
  try {
    result = exercise(expectation.source);
  } catch (caught) {
    error = caught;
  }
  const problems = [];
  if (Boolean(result) !== expectation.valid) problems.push(`expected ${expectation.valid ? 'accept' : 'reject'}, got ${error ? error.name : 'accept'}`);
  if (result && expectation.triples !== undefined && result.triples.size !== expectation.triples) {
    problems.push(`expected ${expectation.triples} triples, got ${result.triples.size}`);
  }
  if (result && expectation.triple && !result.triples.has(expectation.triple)) problems.push(`missing triple ${expectation.triple}`);
  if (error && !(error instanceof TriplError)) problems.push(`threw ${error.name} instead of TriplError: ${error.message}`);
  if (error instanceof TriplError && expectation.line !== undefined && error.line !== expectation.line) {
    problems.push(`expected line ${expectation.line}, got ${error.line}`);
  }
  if (problems.length) {
    expectationFailures += 1;
    report(expectation.source, `expectation: ${expectation.name}`, problems.join('; '));
  }
}

let valid = 0;
let invalid = 0;
let internal = 0;
let lineFailures = 0;
let reported = 0;
const messages = new Map();
const started = Date.now();

function run(source, label) {
  try {
    exercise(source);
    valid += 1;
  } catch (error) {
    if (error instanceof TriplError) {
      invalid += 1;
      if (!Number.isInteger(error.line) || error.line < 1 || error.line > source.split(/\r\n|\r|\n/).length) {
        lineFailures += 1;
        report(source, label, `TriplError has implausible line ${error.line}: ${error.message}`);
      }
      return;
    }
    internal += 1;
    const key = `${error.name}: ${error.message}`;
    messages.set(key, (messages.get(key) ?? 0) + 1);
    if (verbose || reported < 5) {
      reported += 1;
      report(source, label, `${error.name}: ${error.message}\n${error.stack}`);
    }
  }
}

function report(source, label, message) {
  console.error(`\n--- ${label} ---`);
  console.error(message);
  console.error('source:', JSON.stringify(source));
}

for (let i = 0; i < iterations; i += 1) {
  if (i % 3 === 0) {
    run(randomSource(), `random #${i}`);
  } else {
    const source = makeValidSource();
    run(source, `valid #${i}`);
    run(mutate(source), `mutated #${i}`);
  }
  if ((i + 1) % 1000 === 0 && verbose) process.stderr.write(`  ${i + 1} cases\n`);
}

let demoFailures = 0;
for (let demoSeed = 1; demoSeed <= 25; demoSeed += 1) {
  const demo = generateDemo({ seed: demoSeed });
  try {
    for (let count = 0; count <= demo.lines.length; count += 1) {
      exercise([...demo.headerLines, ...demo.lines.slice(0, count)].join('\n'));
    }
    const perSubject = new Map();
    const perTarget = new Map();
    for (const line of demo.lines) {
      const [subject, , object] = line.split(' ');
      perSubject.set(subject, (perSubject.get(subject) ?? 0) + 1);
      if (/^[A-Za-z][A-Za-z0-9_-]*$/.test(object)) perTarget.set(object, (perTarget.get(object) ?? 0) + 1);
    }
    if (Math.min(...perSubject.values()) < 2) throw new Error('demo has a one-property entity');
    if (perSubject.size < 10) throw new Error(`demo has only ${perSubject.size} described entities`);
    if (Math.max(...perTarget.values()) < 3) throw new Error('demo does not reuse link targets');
  } catch (error) {
    demoFailures += 1;
    report(demo.source, `demo seed ${demoSeed}`, `${error.name}: ${error.message}`);
  }
}

const elapsed = Date.now() - started;
console.log(`seed ${seed}: ${iterations} seeds, ${valid} accepted, ${invalid} rejected, ${internal} internal errors, ${lineFailures} bad lines, ${elapsed} ms`);
console.log(`demo: 25 seeds, ${demoFailures} failures`);
console.log(`expectations: ${expectations.length} cases, ${expectationFailures} failures`);
if (messages.size) {
  console.error('Internal error kinds:');
  for (const [key, count] of [...messages].sort((a, b) => b[1] - a[1])) console.error(`  ${count}x ${key}`);
}
process.exit(internal || lineFailures || demoFailures || expectationFailures ? 1 : 0);
