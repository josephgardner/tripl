(function (root) {
  const gapX = 76;
  const gapY = 66;
  const margin = 52;

  function gridPositions(items, links, panelWidth, panelHeight) {
    const count = items.length;
    const aspect = Math.max(0.55, Math.min(2.4, panelWidth / panelHeight));
    const columns = Math.min(count, Math.max(1, Math.round(Math.sqrt(count * aspect))));
    const rows = Math.ceil(count / columns);
    const neighbors = new Map(items.map(item => [item, []]));
    for (const { from, to } of links) {
      if (from === to) continue;
      neighbors.get(from).push(to);
      neighbors.get(to).push(from);
    }
    const ordered = [...items].sort((a, b) => neighbors.get(b).length - neighbors.get(a).length || a.index - b.index);
    const cells = Array.from({ length: rows * columns }, (_, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const distance = (column - (columns - 1) / 2) ** 2 + (row - (rows - 1) / 2) ** 2;
      return { row, column, distance };
    });
    cells.sort((a, b) => a.distance - b.distance || a.row - b.row || a.column - b.column);
    const positions = new Map(ordered.map((item, index) => [item, cells[index]]));

    function placementCost(item, cell, excluding) {
      let cost = 0;
      for (const neighbor of neighbors.get(item)) {
        if (neighbor === excluding) continue;
        const other = positions.get(neighbor);
        const dx = Math.abs(other.column - cell.column);
        const dy = Math.abs(other.row - cell.row);
        cost += dx ** 2 + dy ** 2 + (dx && dy ? 0.25 : 0);
      }
      return cost;
    }

    if (count <= 80) {
      for (let pass = 0; pass < 6; pass += 1) {
        let improved = false;
        for (let i = 0; i < count; i += 1) {
          for (let j = i + 1; j < count; j += 1) {
            const a = ordered[i];
            const b = ordered[j];
            const first = positions.get(a);
            const second = positions.get(b);
            const current = placementCost(a, first, b) + placementCost(b, second, a);
            const swapped = placementCost(a, second, b) + placementCost(b, first, a);
            if (swapped < current) {
              positions.set(a, second);
              positions.set(b, first);
              improved = true;
            }
          }
        }
        if (!improved) break;
      }
    }

    return { columns, rows, positions };
  }

  function measureGrid(items, { columns, rows, positions }, cellWidth) {
    const rowHeights = Array(rows).fill(0);
    for (const item of items) {
      const row = positions.get(item).row;
      rowHeights[row] = Math.max(rowHeights[row], item.h);
    }
    const rowTops = [margin];
    for (let row = 1; row < rows; row += 1) rowTops.push(rowTops[row - 1] + rowHeights[row - 1] + gapY);
    return {
      columns,
      positions,
      width: margin * 2 + columns * cellWidth - gapX,
      height: rowTops.at(-1) + rowHeights.at(-1) + margin,
      rowHeights,
      rowTops,
    };
  }

  function layoutGraph(items, links, panelWidth, panelHeight) {
    const maxWidth = Math.max(...items.map(item => item.w));
    const cellWidth = maxWidth + gapX;
    const grid = gridPositions(items, links, panelWidth, panelHeight);
    const { columns, positions, rowHeights, rowTops, width, height } = measureGrid(items, grid, cellWidth);
    for (const item of items) {
      const { row, column } = positions.get(item);
      item.row = row;
      item.column = column;
      item.left = margin + column * cellWidth + (maxWidth - item.w) / 2;
      item.top = rowTops[row] + (rowHeights[row] - item.h) / 2;
    }
    return {
      width,
      height,
      xLanes: Array.from({ length: columns + 1 }, (_, index) => margin + index * cellWidth - gapX / 2),
      yLanes: [margin - gapY / 2, ...rowTops.map((top, row) => top + rowHeights[row] + gapY / 2)],
    };
  }

  function routeCandidates(from, to, layout, paired) {
    const dx = Math.sign(to.column - from.column);
    const dy = Math.sign(to.row - from.row);
    const ax = from.left + from.w / 2;
    const ay = from.top + from.h / 2;
    const bx = to.left + to.w / 2;
    const by = to.top + to.h / 2;
    const axPort = direction => direction > 0 ? from.left + from.w : from.left;
    const ayPort = direction => direction > 0 ? from.top + from.h : from.top;
    const bxPort = direction => direction > 0 ? to.left + to.w : to.left;
    const byPort = direction => direction > 0 ? to.top + to.h : to.top;
    const xLane = (item, direction) => layout.xLanes[item.column + (direction > 0 ? 1 : 0)];
    const yLane = (item, direction) => layout.yLanes[item.row + (direction > 0 ? 1 : 0)];

    if (from === to) {
      const x = axPort(1);
      const lane = xLane(from, 1);
      const spread = Math.min(10, from.h / 4);
      return [[[x, ay - spread], [lane, ay - spread], [lane, ay + spread], [x, ay + spread]]];
    }
    if (!dy && Math.abs(to.column - from.column) === 1) {
      const y = ay + (paired ? -dx * Math.min(7, from.h / 4, to.h / 4) : 0);
      return [[[axPort(dx), y], [bxPort(-dx), y]]];
    }
    if (!dx && Math.abs(to.row - from.row) === 1) {
      const x = ax + (paired ? dy * Math.min(7, from.w / 4, to.w / 4) : 0);
      return [[[x, ayPort(dy)], [x, byPort(-dy)]]];
    }

    const candidates = [];
    // The lanes run between entire rows and columns, including past taller cards.
    for (const offset of [0, -12, 12]) {
      if (!dy) {
        for (const side of [-1, 1]) {
          const y = yLane(from, side) + offset;
          candidates.push([[ax, ayPort(side)], [ax, y], [bx, y], [bx, byPort(side)]]);
        }
      } else if (!dx) {
        for (const side of [-1, 1]) {
          const x = xLane(from, side) + offset;
          candidates.push([[axPort(side), ay], [x, ay], [x, by], [bxPort(side), by]]);
        }
      } else {
        const xFrom = xLane(from, dx) + offset;
        const yTo = yLane(to, -dy) + offset;
        candidates.push([[axPort(dx), ay], [xFrom, ay], [xFrom, yTo], [bx, yTo], [bx, byPort(-dy)]]);
        const yFrom = yLane(from, dy) + offset;
        const xTo = xLane(to, -dx) + offset;
        candidates.push([[ax, ayPort(dy)], [ax, yFrom], [xTo, yFrom], [xTo, by], [bxPort(-dx), by]]);
      }
    }
    return candidates;
  }

  function segments(points) {
    return points.slice(1).map(([x, y], index) => {
      const [prevX, prevY] = points[index];
      const horizontal = y === prevY;
      const coordinate = horizontal ? y : x;
      const start = Math.min(horizontal ? x : y, horizontal ? prevX : prevY);
      const end = Math.max(horizontal ? x : y, horizontal ? prevX : prevY);
      return { horizontal, coordinate, start, end, length: end - start };
    });
  }

  function roundedPath(points) {
    const toward = (point, next, distance) => point.map((value, index) => value + Math.sign(next[index] - value) * distance);
    const distance = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
    let path = `M ${points[0].join(' ')}`;
    for (let index = 1; index < points.length - 1; index += 1) {
      const previous = points[index - 1];
      const corner = points[index];
      const next = points[index + 1];
      const radius = Math.min(7, distance(previous, corner) / 2, distance(corner, next) / 2);
      path += ` L ${toward(corner, previous, radius).join(' ')} Q ${corner.join(' ')} ${toward(corner, next, radius).join(' ')}`;
    }
    return `${path} L ${points.at(-1).join(' ')}`;
  }

  function labelPosition(parts, items, width) {
    let best = null;
    let score = -Infinity;
    for (const part of parts) {
      const mid = (part.start + part.end) / 2;
      if (part.horizontal) {
        const space = part.length - 8;
        const nextScore = Math.min(space, 96) + 12;
        if (nextScore > score) {
          score = nextScore;
          best = { x: mid, y: part.coordinate - 6, anchor: 'middle', space };
        }
        continue;
      }
      let left = 0;
      let right = width;
      for (const item of items) {
        if (mid + 8 < item.top || mid - 8 > item.top + item.h) continue;
        if (item.left >= part.coordinate) right = Math.min(right, item.left);
        if (item.left + item.w <= part.coordinate) left = Math.max(left, item.left + item.w);
      }
      const useRight = right - part.coordinate >= part.coordinate - left;
      const space = (useRight ? right - part.coordinate : part.coordinate - left) - 11;
      const nextScore = Math.min(space, 96);
      if (nextScore > score) {
        score = nextScore;
        best = { x: part.coordinate + (useRight ? 7 : -7), y: mid + 3, anchor: useRight ? 'start' : 'end', space };
      }
    }
    return best;
  }

  function routeEdges(links, items, layout) {
    const unique = new Set(links.map(({ from, to }) => `${from.index}:${to.index}`));
    const usedLanes = new Map();
    const laneKey = part => `${part.horizontal}:${part.coordinate}`;
    return links.map(link => {
      const { from, to } = link;
      const paired = unique.has(`${to.index}:${from.index}`);
      let best;
      let cost = Infinity;
      for (const points of routeCandidates(from, to, layout, paired)) {
        const parts = segments(points);
        let next = parts.reduce((total, part) => total + part.length, 0);
        for (const part of parts) {
          for (const previous of usedLanes.get(laneKey(part)) ?? []) {
            next += 3 * Math.max(0, Math.min(part.end, previous.end) - Math.max(part.start, previous.start));
          }
        }
        if (next < cost) {
          cost = next;
          best = { points, parts };
        }
      }
      for (const part of best.parts) {
        const lane = laneKey(part);
        if (!usedLanes.has(lane)) usedLanes.set(lane, []);
        usedLanes.get(lane).push(part);
      }
      return { ...link, path: roundedPath(best.points), label: labelPosition(best.parts, items, layout.width) };
    });
  }

  function neatoLayout(viz, items, links, panelWidth) {
    const padding = 28;
    const name = item => `n${item.index}`;
    const stacked = items.length === 2 && panelWidth < items[0].w + items[1].w + padding * 2 + 36;
    const labelLengths = links.map(link => Math.min(26, [...link.labelText].length + 2));
    const result = viz.render({
      directed: true,
      graphAttributes: {
        overlap: false, sep: '+16', esep: '+6', splines: true, start: 42,
        pack: 32, forcelabels: false, normalize: stacked ? -90 : false,
      },
      nodeAttributes: { shape: 'box', fixedsize: true, label: '' },
      edgeAttributes: { len: 1.55, arrowsize: 0.7, fontsize: 10.5, fontname: 'Courier' },
      // Send only generated identifiers, dimensions and label footprints to Graphviz.
      nodes: items.map(item => ({ name: name(item), attributes: { width: item.w / 72, height: item.h / 72 } })),
      edges: links.map(({ from, to }, index) => ({
        tail: name(from), head: name(to), attributes: { id: `e${index}`, xlabel: 'x'.repeat(labelLengths[index]) },
      })),
    }, { engine: 'neato', format: 'json' });
    if (result.status !== 'success') return null;

    const drawing = JSON.parse(result.output);
    const [left, bottom, right, top] = drawing.bb.split(',').map(Number);
    const project = ([x, y]) => [x - left + padding, top - y + padding];
    const point = position => project(position.split(',').map(Number));
    const nodes = new Map(drawing.objects.map(node => [node.name, point(node.pos)]));
    const edges = new Map((drawing.edges ?? []).map(edge => [edge.id, edge]));
    const routes = [];
    for (const [index, link] of links.entries()) {
      const edge = edges.get(`e${index}`);
      const splines = edge?._draw_?.filter(operation => operation.op === 'b') ?? [];
      const tip = edge?.pos?.split(/\s+/).find(position => position.startsWith('e,'));
      if (!splines.length || !tip) return null;
      const path = splines.map(({ points }) => `M ${project(points[0]).join(' ')} C ${points.slice(1).map(p => project(p).join(' ')).join(' ')}`).join(' ');
      const { points } = splines[Math.floor(splines.length / 2)];
      const start = 3 * Math.floor((points.length - 1) / 6);
      const [a, b, c, d] = points.slice(start, start + 4);
      const middle = a.map((value, axis) => (value + 3 * b[axis] + 3 * c[axis] + d[axis]) / 8);
      const [x, y] = edge.xlp ? point(edge.xlp) : project([middle[0], middle[1] + 10]);
      routes.push({
        ...link,
        path: `${path} L ${point(tip.slice(2)).join(' ')}`,
        label: { x, y: y + 3, anchor: 'middle', space: labelLengths[index] * 6.25 },
      });
    }
    for (const item of items) {
      const [x, y] = nodes.get(name(item));
      item.left = x - item.w / 2;
      item.top = y - item.h / 2;
    }
    return { width: right - left + 2 * padding, height: top - bottom + 2 * padding, routes };
  }

  root.TriplGraph = { layoutGraph, routeEdges, neatoLayout };
})(globalThis);
