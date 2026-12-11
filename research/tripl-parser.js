(() => {
  // Shared Tripl parser and serializers. Loaded as a classic script by the
  // playground and require()d by the fuzz test. Keep it free of DOM access.
  const aliasPattern = /^[A-Za-z][A-Za-z0-9_-]*$/;
  const localIdPattern = /^[A-Za-z0-9_][A-Za-z0-9_.~-]*$/;
  const httpIriPattern = /^https?:\/\/([^/?#]+)((?:\/[^?#]*)?(?:\?[^#]*)?(?:#.*)?)$/i;
  const iriCharacters = /^[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+$/;
  // RFC 3987 allows different characters in each component. Validate the
  // original text so case, percent escapes, and Unicode survive expansion.
  const iriParts = /^([A-Za-z][A-Za-z0-9+.-]*):(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#([^#]*))?$/u;
  const authorityParts = /^(?:([^@]*)@)?(\[[^\]]*\]|[^:]*)(?::[0-9]*)?$/u;
  const unicodeIriChars = '\u00A0-\uD7FF\uF900-\uFDCF\uFDF0-\uFFEF'
    + '\u{10000}-\u{DFFFD}\u{E1000}-\u{EFFFD}';
  const privateIriChars = '\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}';
  const iriComponent = extra => new RegExp(`^(?:[-A-Za-z0-9._~!$&'()*+,;=${unicodeIriChars}${extra}]|%[0-9A-Fa-f]{2})*$`, 'u');
  const iriHost = iriComponent('');
  const iriUser = iriComponent(':');
  const iriPath = iriComponent(':@/');
  const iriFragment = iriComponent(':@/?');
  const iriQuery = iriComponent(`:@/?${privateIriChars}`);

  class TriplError extends Error {
    constructor(line, message) {
      super(message);
      this.name = 'TriplError';
      this.line = line;
    }
  }

  function checkedIri(value, line) {
    if (typeof value !== 'string') throw new TriplError(line, 'Use an absolute HTTP or HTTPS identifier.');
    const parts = value.match(httpIriPattern);
    if (!parts || !iriCharacters.test(value) || /%(?![\da-f]{2})/i.test(value)) {
      throw new TriplError(line, 'Use an absolute HTTP or HTTPS identifier, such as https://example.com/book123.');
    }
    const [, authority, tail] = parts;
    let parseable = false;
    try { parseable = URL.canParse(value); } catch { parseable = false; }
    if (authority.includes('@') || /[\[\]]/.test(tail) || !parseable) {
      throw new TriplError(line, 'Check the host and characters in this HTTP(S) identifier.');
    }
    return value;
  }

  function strictIri(value, line, isBase = false) {
    const invalid = () => new TriplError(line, isBase
      ? 'Use an absolute HTTP(S) base ending in /, with no userinfo, query, fragment, or dot segments.'
      : 'Use a valid absolute IRI inside angle brackets.');
    const parts = value.match(iriParts);
    if (!parts || /\p{White_Space}/u.test(value)) throw invalid();
    // The last two code points of each Unicode plane fall outside RFC 3987.
    for (const character of value) {
      if ((character.codePointAt(0) & 0xffff) >= 0xfffe) throw invalid();
    }
    const [, scheme, authority, path, query, fragment] = parts;
    const authorityMatch = (authority ?? '').match(authorityParts);
    if (!authorityMatch) throw invalid();
    const [, user, host] = authorityMatch;
    const validHost = host.startsWith('[')
      ? /^\[v[0-9a-f]+\.[-a-z0-9._~!$&'()*+,;=:]+\]$/i.test(host) || URL.canParse(`http://${host}/`)
      : iriHost.test(host);
    const http = /^https?$/i.test(scheme);
    if (!validHost || !iriUser.test(user ?? '') || !iriPath.test(path)
      || !iriQuery.test(query ?? '') || !iriFragment.test(fragment ?? '')
      || (http && (authority === undefined || !host))) throw invalid();
    if (isBase && (!http || !iriCharacters.test(value) || user !== undefined
      || query !== undefined || fragment !== undefined || !path.endsWith('/') || /\/\.{1,2}\//.test(path))) throw invalid();
    return value;
  }

  function explicitIri(token, line, validate = checkedIri) {
    if (!token.startsWith('<') || !token.endsWith('>')) throw new TriplError(line, 'Put the full identifier inside angle brackets.');
    return validate(token.slice(1, -1), line);
  }

  function baseIri(token, line) {
    const base = checkedIri(token, line);
    if (!base.endsWith('/') || /[?#]/.test(base) || /\/\.{1,2}\//.test(base)) {
      throw new TriplError(line, 'Use a base ending in /, with no query, fragment, or dot segments.');
    }
    return base;
  }

  function resourceIri(token, base, line, prefixes, validate = checkedIri) {
    if (token.startsWith('<')) return explicitIri(token, line, validate);
    if (prefixes && token.includes(':')) {
      const [prefix, local, ...rest] = token.split(':');
      if (!aliasPattern.test(prefix) || !localIdPattern.test(local ?? '') || rest.length) {
        throw new TriplError(line, 'Use a prefixed name such as dc:title.');
      }
      if (!prefixes.has(prefix)) throw new TriplError(line, `Declare the ${prefix} prefix first.`);
      return checkedIri(prefixes.get(prefix) + local, line);
    }
    if (localIdPattern.test(token)) return base + token;
    throw new TriplError(line, 'Use a local ID such as book123 or a full identifier in angle brackets.');
  }

  function stringLiteral(token, line) {
    let value;
    try { value = JSON.parse(token); } catch { throw new TriplError(line, 'Close the quoted string and use JSON escapes for quotes or line breaks.'); }
    if (typeof value !== 'string') throw new TriplError(line, 'Enclose the literal value in double quotes.');
    if (/[\uD800-\uDFFF]/u.test(value)) throw new TriplError(line, 'Use a complete Unicode character in the quoted string.');
    return value;
  }

  function readHeader(source, options = {}) {
    const strict = options.strict === true;
    const supportedVersion = strict ? '3' : (options.supportedVersion ?? '3');
    const defaultBase = options.defaultBase ?? 'https://example.com/';
    if (typeof source !== 'string') throw new TriplError(1, 'Read the document as text.');
    if (source.startsWith('\uFEFF')) throw new TriplError(1, 'Remove the byte order mark at the start.');
    const lines = source.split(/\r?\n/).map((raw, index) => {
      const number = index + 1;
      if (raw.includes('\r')) throw new TriplError(number, 'Use a line feed or CRLF line ending.');
      return { number, offset: raw.match(/^[ \t]*/)[0].length, text: raw.replace(/^[ \t]+|[ \t]+$/g, '') };
    }).filter(({ text }) => text && !text.startsWith('#'));
    let position = 0;
    const versionLine = /^@tripl(?:[ \t]|$)/.test(lines[position]?.text ?? '') ? lines[position++] : null;
    if (strict && !versionLine) throw new TriplError(lines[0]?.number ?? 1, 'Start the document with @tripl 3.');
    if (versionLine && versionLine.text.match(/^@tripl[ \t]+([^ \t]+)$/)?.[1] !== supportedVersion) {
      throw new TriplError(versionLine.number, strict ? 'Use @tripl 3.' : `This preview supports @tripl ${supportedVersion}.`);
    }
    const baseLine = /^@base(?:[ \t]|$)/.test(lines[position]?.text ?? '') ? lines[position++] : null;
    if (strict && !baseLine) throw new TriplError(lines[position]?.number ?? versionLine.number + 1, 'Declare @base after @tripl 3.');
    let base = defaultBase;
    if (baseLine) {
      const token = baseLine.text.match(/^@base[ \t]+([^ \t]+)$/)?.[1];
      if (!token) throw new TriplError(baseLine.number, 'Supply one namespace URL after @base.');
      base = strict ? strictIri(token, baseLine.number, true) : baseIri(token, baseLine.number);
    }
    return { version: supportedVersion, versionLine, base, baseLine, body: lines.slice(position) };
  }

  function expand({ body, base }, options = {}) {
    const strict = options.strict === true;
    const validateIri = strict ? strictIri : checkedIri;
    const vocabularyOptions = options.vocabularyOptions ?? new Map();
    const aliases = new Map();
    const prefixes = new Map();
    const qualified = new Map();
    const occurrences = new Map();
    const triples = new Map();
    const suggestions = new Map();
    const assumedPredicates = new Map();
    const uses = new Map();
    const resolveResource = (token, line) => resourceIri(token, base, line, strict ? null : prefixes, validateIri);
    for (const { number, offset, text } of body) {
      if (text.startsWith('@')) {
        const [directive, alias, token, ...extra] = text.split(/[ \t]+/);
        if (directive === '@tripl' || directive === '@base') {
          throw new TriplError(number, strict ? 'Declare @tripl and @base only once at the top.'
            : 'Put optional @tripl and @base declarations at the top, in that order, once each.');
        }
        if (directive === '@context') throw new TriplError(number, strict ? 'This reader supports inline @term bindings only.'
          : 'Use inline @term declarations here. This preview reads local aliases.');
        if (triples.size) throw new TriplError(number, 'Move directives above the first triple.');
        if (directive === '@prefix' && !strict) {
          if (!aliasPattern.test(alias ?? '') || !token || extra.length) throw new TriplError(number, 'Use @prefix followed by a label and an identifier in angle brackets.');
          if (prefixes.has(alias)) throw new TriplError(number, `Declare prefix ${alias} once.`);
          prefixes.set(alias, explicitIri(token, number));
          continue;
        }
        if (directive !== '@term' || !aliasPattern.test(alias ?? '') || !token || extra.length) throw new TriplError(number, 'Use @term followed by a predicate alias and an identifier in angle brackets.');
        if (aliases.has(alias)) throw new TriplError(number, `Declare ${alias} once.`);
        aliases.set(alias, explicitIri(token, number, validateIri));
        continue;
      }
      const fields = text.match(/^([^ \t]+)[ \t]+([^ \t]+)[ \t]+([\s\S]+)$/d);
      if (!fields) throw new TriplError(number, 'Add a subject, predicate, and object on this line.');
      const [, subjectToken, predicateToken, objectToken] = fields;
      const subject = resolveResource(subjectToken, number);
      const [start, end] = fields.indices[2];
      if (!occurrences.has(predicateToken)) occurrences.set(predicateToken, []);
      occurrences.get(predicateToken).push({ number, start: offset + start, end: offset + end });
      let predicate = aliases.get(predicateToken);
      if (!predicate) {
        if (predicateToken.startsWith('<')) {
          predicate = explicitIri(predicateToken, number, validateIri);
        } else if (strict) {
          throw new TriplError(number, `Unknown predicate ${JSON.stringify(predicateToken)}. Declare it with @term or use a full IRI.`);
        } else if (predicateToken.includes(':')) {
          predicate = resolveResource(predicateToken, number);
          qualified.set(predicateToken, predicate);
        } else if (localIdPattern.test(predicateToken)) {
          const optionsForName = vocabularyOptions.get(predicateToken) ?? [];
          const assumedIri = base + predicateToken;
          predicate = assumedIri;
          const [from, to] = fields.indices[2];
          const info = assumedPredicates.get(predicateToken) ?? { alias: predicateToken, line: number, from: offset + from, to: offset + to, options: optionsForName, assumedIri, uses: 0 };
          info.uses += 1;
          assumedPredicates.set(predicateToken, info);
          suggestions.set(number, { alias: predicateToken, from: offset + from, to: offset + to });
        } else {
          throw new TriplError(number, 'Use a declared alias or a full identifier in angle brackets for the predicate.');
        }
      }
      uses.set(predicateToken, (uses.get(predicateToken) ?? 0) + 1);
      const object = objectToken.startsWith('"') ? { '@value': stringLiteral(objectToken, number) } : { '@id': resolveResource(objectToken, number) };
      const serializedObject = '@id' in object ? `<${object['@id']}>` : JSON.stringify(object['@value']);
      triples.set(`<${subject}> <${predicate}> ${serializedObject}`, { subject, predicate, object });
    }
    return { triples, aliases, prefixes, qualified, occurrences, suggestions, assumedPredicates, uses };
  }

  function readInline(source) {
    const options = { strict: true };
    return expand(readHeader(source, options), options).triples;
  }

  function ntriples(triples) {
    return [...triples.keys()].map(row => `${row} .`).join('\n');
  }

  function groupTriples(triples) {
    const subjects = new Map();
    for (const { subject, predicate, object } of triples.values()) {
      if (!subjects.has(subject)) subjects.set(subject, new Map());
      const properties = subjects.get(subject);
      if (!properties.has(predicate)) properties.set(predicate, []);
      properties.get(predicate).push(object);
    }
    return subjects;
  }

  function turtle(graph, base) {
    const namespaces = [
      ['', base], ['dc', 'http://purl.org/dc/elements/1.1/'], ['dcterms', 'http://purl.org/dc/terms/'],
      ['foaf', 'http://xmlns.com/foaf/0.1/'], ['schema', 'https://schema.org/'],
      ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
    ];
    const used = new Map();
    function term(iri) {
      for (const [prefix, namespace] of namespaces) {
        const suffix = iri.startsWith(namespace) ? iri.slice(namespace.length) : '';
        if (/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(suffix) && !suffix.endsWith('.')) {
          used.set(prefix, namespace);
          return `${prefix}:${suffix}`;
        }
      }
      return `<${iri}>`;
    }
    const statements = [];
    for (const [subject, properties] of graph) {
      const subjectName = term(subject);
      const rows = [...properties].map(([predicate, objects], index) => {
        const propertyName = predicate === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' ? 'a' : term(predicate);
        const values = objects.map(object => '@id' in object ? term(object['@id']) : JSON.stringify(object['@value']));
        return `${index ? '    ' : `${subjectName} `}${propertyName} ${values.join(', ')}`;
      });
      statements.push(`${rows.join(' ;\n')} .`);
    }
    const prefixes = [...used].map(([prefix, namespace]) => `@prefix ${prefix}: <${namespace}> .`);
    return [prefixes.join('\n'), ...statements].filter(Boolean).join('\n\n');
  }

  function jsonLd(graph, base, aliases) {
    const context = new Map();
    const predicateAliases = new Map([...aliases].map(([name, iri]) => [iri, name]));
    const url = new URL(base);
    const canShortenIds = url.href === base && !url.pathname.includes('//');
    function localName(iri) {
      const local = iri.startsWith(base) ? iri.slice(base.length) : '';
      return localIdPattern.test(local) ? local : '';
    }
    function identifier(iri) {
      const local = canShortenIds ? localName(iri) : '';
      if (local) context.set('@base', base);
      return local || iri;
    }
    function property(iri) {
      const alias = predicateAliases.get(iri);
      if (alias) { context.set(alias, iri); return alias; }
      const local = localName(iri);
      if (!local || aliases.has(local)) return iri;
      context.set('@vocab', base);
      return local;
    }
    const nodes = [...graph].map(([subject, properties]) => {
      const fields = [['@id', identifier(subject)]];
      for (const [predicate, objects] of properties) {
        const values = objects.map(object => '@id' in object ? { '@id': identifier(object['@id']) } : object['@value']);
        fields.push([property(predicate), values.length === 1 ? values[0] : values]);
      }
      return Object.fromEntries(fields);
    });
    const document = {
      ...(context.size ? { '@context': Object.fromEntries(context) } : {}),
      ...(nodes.length === 1 ? nodes[0] : { '@graph': nodes }),
    };
    return JSON.stringify(document, null, 2);
  }

  const api = { TriplError, readHeader, expand, readInline, groupTriples, ntriples, turtle, jsonLd, aliasPattern, localIdPattern, httpIriPattern, iriCharacters };
  globalThis.TriplParser = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
