(() => {
  // Deterministic, seeded mock graph for the playground demo. Entities are
  // kept in a small LRU-ish pool so a few authors, publishers, and subjects
  // are reused while books rotate through the pool.
  function mulberry32(a) {
    return function random() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const kindDefs = {
    author: {
      classIri: 'https://schema.org/Person',
      hubMax: 3,
      fields: [
        { pred: 'foaf:name', literal: 'personName' },
        { pred: 'schema:birthDate', literal: 'year' },
        { pred: 'schema:nationality', literal: 'nationality' },
        { pred: 'schema:worksFor', link: 'publisher' },
      ],
    },
    publisher: {
      classIri: 'https://schema.org/Organization',
      hubMax: 2,
      fields: [
        { pred: 'foaf:name', literal: 'orgName' },
        { pred: 'schema:foundingDate', literal: 'year' },
        { pred: 'schema:location', link: 'place' },
      ],
    },
    subject: {
      classIri: 'https://schema.org/Thing',
      hubMax: 4,
      fields: [
        { pred: 'foaf:name', literal: 'subjectName' },
        { pred: 'schema:description', literal: 'description' },
      ],
    },
    place: {
      classIri: 'https://schema.org/Place',
      hubMax: 2,
      fields: [
        { pred: 'foaf:name', literal: 'placeName' },
      ],
    },
    catalog: {
      classIri: 'https://schema.org/Collection',
      hubMax: 1,
      fields: [
        { pred: 'dc:title', literal: 'catalogTitle' },
        { pred: 'schema:dateModified', literal: 'year' },
      ],
    },
    book: {
      classIri: 'https://schema.org/Book',
      hubMax: 0,
      fields: [
        { pred: 'dc:title', literal: 'bookTitle' },
        { pred: 'schema:datePublished', literal: 'year' },
        { pred: 'dc:identifier', literal: 'isbn' },
        { pred: 'schema:author', link: 'author' },
        { pred: 'schema:publisher', link: 'publisher' },
        { pred: 'schema:about', link: 'subject' },
        { pred: 'schema:isPartOf', link: 'catalog' },
      ],
    },
    award: {
      classIri: 'https://schema.org/Award',
      hubMax: 0,
      fields: [
        { pred: 'schema:name', literal: 'awardName' },
        { pred: 'schema:dateCreated', literal: 'year' },
        { pred: 'schema:awardedTo', link: 'book' },
      ],
    },
  };

  const pools = {
    bookTitle: ['The Great Gatsby', 'To Kill a Mockingbird', 'Beloved', 'Invisible Man', 'Middlemarch',
      'The Left Hand of Darkness', 'The Dispossessed', 'Kindred', 'A Wizard of Earthsea', 'The Remains of the Day',
      'Never Let Me Go', 'The Master and Margarita', 'One Hundred Years of Solitude', 'The Overstory'],
    personName: ['F. Scott Fitzgerald', 'Harper Lee', 'Toni Morrison', 'Ralph Ellison', 'George Eliot',
      'Ursula K. Le Guin', 'Octavia Butler', 'Kazuo Ishiguro', 'Mikhail Bulgakov', 'Gabriel García Márquez',
      'Richard Powers', 'Virginia Woolf'],
    orgName: ['Scribner', 'J. B. Lippincott & Co.', 'Alfred A. Knopf', 'Penguin Random House', 'Faber & Faber',
      'Harcourt Brace'],
    subjectName: ['American fiction', 'Race relations', 'Gender', 'Environment', 'Space exploration',
      'Social justice', 'Modernism', 'Fantasy', 'History', 'Memory'],
    placeName: ['New York', 'London', 'Tokyo', 'Lagos', 'Paris', 'Toronto', 'Berlin'],
    catalogTitle: ['Reading room catalog', 'Staff picks', 'Archive catalog'],
    awardName: ['National Book Award', 'Pulitzer Prize', 'Nebula Award', 'Booker Prize', 'Hugo Award'],
    nationality: ['American', 'British', 'Canadian', 'Japanese', 'French', 'Nigerian', 'Irish'],
    description: ['A story about memory and place.', 'Critically acclaimed and widely taught.',
      'An influential work in its genre.', 'Award-winning and frequently reprinted.',
      'A foundational text for the field.'],
  };

  function generate(options = {}) {
    const seed = options.seed ?? 1;
    const entityLimit = options.entityLimit ?? 16;
    const tripleLimit = options.tripleLimit ?? 96;
    const base = options.base ?? 'https://example.com/';
    const random = mulberry32(seed);
    const integer = (n) => Math.floor(random() * n);
    const pick = (list) => list[integer(list.length)];
    const chance = (p) => random() < p;

    const headerLines = [
      '@tripl 3',
      `@base ${base}`,
      '@prefix dc <http://purl.org/dc/elements/1.1/>',
      '@prefix schema <https://schema.org/>',
      '@prefix foaf <http://xmlns.com/foaf/0.1/>',
      '@prefix rdf <http://www.w3.org/1999/02/22-rdf-syntax-ns#>',
    ];

    const entities = new Map();
    const buffer = [];
    const lines = [];
    const counters = {};
    const hubCounts = {};
    let clock = 0;

    function literalValue(field, entity) {
      if (field === 'year') return String(1900 + ((entity.number * 37 + 11) % 117));
      if (field === 'isbn') return `978${String(1000000000 + entity.number * 7919).slice(0, 10)}`;
      const list = pools[field];
      if (!list) throw new Error(`Unknown literal pool ${field}`);
      return list[(entity.number + field.length) % list.length];
    }

    function touch(entity) {
      entity.lastTouched = ++clock;
    }

    function createEntity(kind) {
      const def = kindDefs[kind];
      if (!def) throw new Error(`Unknown kind ${kind}`);
      const hub = def.hubMax > 0;
      if (entities.size >= entityLimit) {
        const churn = [...entities.values()].filter(entity => !kindDefs[entity.kind].hubMax);
        const described = churn.filter(entity => entity.emitted.size >= 2);
        const victims = (described.length ? described : churn).sort((a, b) => a.lastTouched - b.lastTouched);
        if (victims.length) entities.delete(victims[0].id);
        else if (!hub) return null;
        else if ([...entities.values()].filter(entity => entity.kind === kind).length >= def.hubMax) {
          return [...entities.values()].filter(entity => entity.kind === kind).sort((a, b) => a.lastTouched - b.lastTouched)[0];
        }
      }
      counters[kind] = (counters[kind] ?? 0) + 1;
      hubCounts[kind] = hubCounts[kind] ?? 0;
      if (hub) hubCounts[kind] += 1;
      const entity = {
        id: `${kind}${counters[kind]}`,
        kind,
        number: counters[kind] + (hub ? 0 : hubCounts[kind] ?? 0),
        emitted: new Set(),
        lastTouched: 0,
      };
      entities.set(entity.id, entity);
      touch(entity);
      buffer.push(`${entity.id} rdf:type <${def.classIri}>`);
      return entity;
    }

    function pickReusable(kind, roomLeft) {
      const def = kindDefs[kind];
      const same = [...entities.values()].filter(entity => entity.kind === kind);
      if (def.hubMax && same.length < def.hubMax && roomLeft > 10 && chance(0.18)) return createEntity(kind);
      if (!same.length) return createEntity(kind);
      same.sort((a, b) => b.lastTouched - a.lastTouched);
      return chance(0.7) ? same[0] : same[integer(Math.min(same.length, 3))];
    }

    function score(entity) {
      const def = kindDefs[entity.kind];
      const missing = def.fields.length - entity.emitted.size;
      const recency = 1 / (1 + (clock - entity.lastTouched) / 5);
      const bookBias = entity.kind === 'book' ? 1.4 : entity.kind === 'award' ? 0.6 : 1;
      return (missing * 1.6 + recency * 2) * bookBias * (0.85 + random() * 0.3);
    }

    function selectSubject() {
      const candidates = [...entities.values()].filter(entity => entity.emitted.size < kindDefs[entity.kind].fields.length);
      if (!candidates.length) return null;
      return candidates.reduce((best, entity) => (score(entity) > score(best) ? entity : best));
    }

    function chooseNewKind() {
      const hubs = ['author', 'publisher', 'subject', 'place', 'catalog']
        .filter(kind => {
          const def = kindDefs[kind];
          return (hubCounts[kind] ?? 0) < def.hubMax;
        });
      if (hubs.length && chance(0.25)) return pick(hubs);
      return chance(0.82) ? 'book' : 'award';
    }

    function emitOne() {
      if (lines.length >= tripleLimit) return false;
      const roomLeft = tripleLimit - lines.length;
      if (entities.size < entityLimit && (entities.size < 5 || (roomLeft > 12 && chance(0.3)))) {
        createEntity(chooseNewKind());
      }
      let subject = selectSubject();
      if (!subject) {
        if (roomLeft <= 3) return false;
        if (!createEntity(chance(0.82) ? 'book' : 'award')) return false;
        return true;
      }
      const def = kindDefs[subject.kind];
      const pending = def.fields.filter(field => !subject.emitted.has(field.pred));
      if (!pending.length) {
        if (roomLeft <= 3) return false;
        if (!createEntity(chance(0.82) ? 'book' : 'award')) return false;
        return true;
      }
      const field = chance(0.5) ? pending.find(entry => entry.link) ?? pending[0] : pick(pending);
      subject.emitted.add(field.pred);
      touch(subject);
      if (field.literal) {
        lines.push(`${subject.id} ${field.pred} ${JSON.stringify(literalValue(field.literal, subject))}`);
        return true;
      }
      const target = pickReusable(field.link, roomLeft);
      if (!target) return false;
      touch(target);
      lines.push(`${subject.id} ${field.pred} ${target.id}`);
      return true;
    }


    function orderTypesFirst(raw) {
      // Put each resource's rdf:type line before the first statement that
      // mentions it, so links never point at an undescribed card.
      const types = new Map();
      for (const line of raw) {
        const match = line.match(/^(\S+) rdf:type <[^>]*>$/);
        if (match) types.set(match[1], line);
      }
      const emitted = new Set();
      const ordered = [];
      for (const line of raw) {
        const [subject, , object] = line.split(' ');
        for (const id of [subject, object]) {
          if (id && types.has(id) && !emitted.has(id)) {
            ordered.push(types.get(id));
            emitted.add(id);
          }
        }
        if (types.has(subject) && types.get(subject) === line) continue;
        ordered.push(line);
      }
      return ordered;
    }

    for (const kind of ['catalog', 'author', 'author', 'publisher', 'subject', 'subject', 'place']) {
      const entity = createEntity(kind);
      const field = entity && kindDefs[kind].fields.find(entry => entry.literal);
      if (!entity || !field) continue;
      entity.emitted.add(field.pred);
      touch(entity);
      buffer.push(`${entity.id} ${field.pred} ${JSON.stringify(literalValue(field.literal, entity))}`);
    }
    while (buffer.length && lines.length < tripleLimit) lines.push(buffer.shift());
    while (lines.length < tripleLimit && emitOne()) {
      while (buffer.length && lines.length < tripleLimit) lines.push(buffer.shift());
    }
    while (buffer.length && lines.length < tripleLimit) lines.push(buffer.shift());

    const ordered = orderTypesFirst(lines.slice(0, tripleLimit));
    return {
      seed,
      headerLines,
      lines: ordered,
      source: [...headerLines, ...ordered].join('\n'),
    };
  }

  const api = { generate };
  globalThis.TriplDemo = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
