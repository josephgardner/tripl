const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const cli = join(__dirname, 'tripl-read.js');
const fixture = name => join(__dirname, 'fixtures', name);
const header = '@tripl 3\n@base https://example.com/\n';
const term = '@term title <urn:example:title>\n';

function run(args, input) {
  const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

test('the standalone book fixture matches the N-Triples fixture byte for byte', () => {
  const result = run([fixture('book-inline.tripl')]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, readFileSync(fixture('book.nt'), 'utf8'));
  assert.equal(result.stderr, '');
});

test('reads stdin, preserves IRI spelling and Unicode, and deduplicates exact triples', () => {
  const source = '# book\n@tripl\t3\n@base HTTPS://Example.com/%2f/\n' + term
    + 'book title 123\nbook title "123"\nbook <urn:example:title> "123"\n'
    + '<https://例え.example/café> <urn:example:name> "😀\\n\\"雪\\""\n';
  const result = run(['-'], source.replaceAll('\n', '\r\n'));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '<HTTPS://Example.com/%2f/book> <urn:example:title> <HTTPS://Example.com/%2f/123> .\n'
    + '<HTTPS://Example.com/%2f/book> <urn:example:title> "123" .\n'
    + '<https://例え.example/café> <urn:example:name> "😀\\n\\"雪\\"" .\n');
});

test('accepts an empty graph with explicit headers', () => {
  const result = run([], header);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
});

const rejected = [
  ['missing version', header.split('\n')[1], 1, /Start.*@tripl 3/],
  ['wrong version', header.replace('@tripl 3', '@tripl 2'), 1, /Use @tripl 3/],
  ['missing base', '@tripl 3\nbook title "x"', 2, /Declare @base/],
  ['base path without slash', header.replace('example.com/', 'example.com/catalog'), 2, /ending in/],
  ['base with userinfo', header.replace('example.com/', 'me@example.com/'), 2, /userinfo/],
  ['base with dot segments', header.replace('example.com/', 'example.com/catalog/../'), 2, /dot segments/],
  ['duplicate alias', header + term + term, 4, /once/],
  ['late alias', header + 'book <urn:p> "x"\n' + term, 4, /above the first triple/],
  ['unknown predicate after a valid triple', header + term + 'book title "ok"\n# typo\nbook tiel "x"', 6, /Unknown predicate "tiel"/],
  ['qualified predicate without a context', header + 'book catalog:title "x"', 3, /Unknown predicate "catalog:title"/],
  ['prefix directive', header + '@prefix catalog <https://example.com/>', 3, /@term/],
  ['unknown directive', header + '@unknown', 3, /@term/],
  ['literal subject', header + term + '"book" title "x"', 4, /local ID/],
  ['invalid relative IRI', header + term + 'book title <elsewhere>', 4, /absolute IRI/],
  ['invalid percent escape', header + term + 'book title <urn:example:%xx>', 4, /absolute IRI/],
  ['multiple fragment delimiters', header + term + 'book title <urn:x#f#x>', 4, /absolute IRI/],
  ['brackets outside authority', header + term + 'book title <urn:x[y]>', 4, /absolute IRI/],
  ['invalid IPv6 literal', header + term + 'book title <http://[1:2:3]/>', 4, /absolute IRI/],
  ['unpaired surrogate escape', header + term + 'book title "\\uD800"', 4, /complete Unicode character/],
  ['lone carriage return', header + '# comment\rsecond line', 3, /CRLF/],
  ['UTF-8 BOM', '\uFEFF' + header, 1, /byte order mark/],
  ['invalid UTF-8 after a valid triple', Buffer.concat([Buffer.from(header + term + 'book title "ok"\n'), Buffer.from([0xff])]), 5, /Invalid UTF-8/],
];

for (const [name, source, line, message] of rejected) {
  test(`rejects ${name}`, () => {
    const result = run(['-'], source);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.startsWith(`<stdin>:${line}: `), result.stderr);
    assert.match(result.stderr, message);
  });
}

test('rejects the pinned-context fixture without producing a partial graph', () => {
  const path = fixture('book.tripl');
  const result = run([path]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.ok(result.stderr.startsWith(`${path}:3: `), result.stderr);
  assert.match(result.stderr, /supports inline @term bindings only/);
});
