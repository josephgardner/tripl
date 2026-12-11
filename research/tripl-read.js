#!/usr/bin/env node

const { isUtf8 } = require('node:buffer');
const { readFileSync } = require('node:fs');
const { TriplError, readInline, ntriples } = require('./tripl-parser.js');

function decode(bytes) {
  if (isUtf8(bytes)) return bytes.toString('utf8');

  // Only inspect lines individually when the input has a decoding error.
  let start = 0;
  for (let line = 1; start < bytes.length; line += 1) {
    const newline = bytes.indexOf(0x0a, start);
    const end = newline === -1 ? bytes.length : newline;
    if (!isUtf8(bytes.subarray(start, end))) throw new TriplError(line, 'Invalid UTF-8.');
    start = end + 1;
  }
}

const usage = 'Usage: node research/tripl-read.js [file|-]\n';
const args = process.argv.slice(2);
const input = args[0] ?? '-';
if (args.length > 1) {
  process.stderr.write(usage);
  process.exitCode = 1;
} else if (input === '--help' || input === '-h') {
  process.stdout.write(usage);
} else {
  try {
    const bytes = readFileSync(input === '-' ? 0 : input);
    const output = ntriples(readInline(decode(bytes)));
    if (output) process.stdout.write(`${output}\n`);
  } catch (error) {
    if (!(error instanceof TriplError) && !error.code) throw error;
    const name = input === '-' ? '<stdin>' : input;
    const location = error instanceof TriplError ? `${name}:${error.line}` : name;
    process.stderr.write(`${location}: ${error.message}\n`);
    process.exitCode = 1;
  }
}
