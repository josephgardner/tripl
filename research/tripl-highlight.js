(() => {
  // Return lexical spans without changing any source text or validating the graph.
  function tokenize(source) {
    const tokens = [];
    const lexemes = /"(?:\\.|[^"\\])*(?:"|\\?$)|<[^>]*>?|[ \t]+|[^ \t]+/g;
    for (const line of source.split(/(\r\n|\r|\n)/)) {
      if (!line) continue;
      if (/^[ \t]*#/.test(line)) {
        tokens.push({ kind: 'comment', text: line });
        continue;
      }

      let field = 0;
      let directive = '';
      for (const [text] of line.matchAll(lexemes)) {
        let kind = 'plain';
        if (!/^\s+$/.test(text)) {
          if (field === 0 && text.startsWith('@')) {
            directive = text;
            kind = 'directive';
          } else if (text.startsWith('"')) {
            kind = 'string';
          } else if (text.startsWith('<') || (field === 1 && directive === '@base')) {
            kind = 'iri';
          } else if (field === 1 && directive === '@tripl' && /^\d+$/.test(text)) {
            kind = 'version';
          } else if (field === 1 && (!directive || directive === '@term')) {
            kind = 'predicate';
          }
          field += 1;
        }
        tokens.push({ kind, text });
      }
    }
    return tokens;
  }

  globalThis.TriplHighlight = { tokenize };
})();
