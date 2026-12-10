/*
 * Course Prerequisite Dependency Explorer
 *
 * Model: a directed graph G = (V, E).
 *   V = courses
 *   E = { (A, B) : course A is a prerequisite of course B }, drawn A -> B
 *
 * Sections: 1 data, 2 graph algorithms, 3 validation, 4 layout, 5 interface.
 * Sections 1 to 4 are pure functions with no DOM access.
 */
(function () {
  'use strict';

  /* ===================================================================== */
  /* 1. Data                                                               */
  /* ===================================================================== */

  const SAMPLE_COURSES = [
    { code: 'CS101', name: 'Introduction to Programming', prereqs: [] },
    { code: 'CS201', name: 'Data Structures', prereqs: ['CS101'] },
    { code: 'MA201', name: 'Discrete Mathematics', prereqs: [] },
    { code: 'CS301', name: 'Design and Analysis of Algorithms', prereqs: ['CS201', 'MA201'] },
    { code: 'CS202', name: 'Database Management Systems', prereqs: ['CS101'] },
    { code: 'CS302', name: 'Operating Systems', prereqs: ['CS201', 'CS202'] },
    { code: 'CS303', name: 'Computer Networks', prereqs: ['CS202'] },
    { code: 'CS401', name: 'Artificial Intelligence', prereqs: ['CS301', 'MA201'] }
  ];

  const CYCLE_COURSES = [
    { code: 'A', name: 'Course A', prereqs: ['C'] },
    { code: 'B', name: 'Course B', prereqs: ['A'] },
    { code: 'C', name: 'Course C', prereqs: ['B'] }
  ];

  function cloneCourses(courses) {
    return courses.map((c) => ({ code: c.code, name: c.name, prereqs: c.prereqs.slice() }));
  }

  /* ===================================================================== */
  /* 2. Graph algorithms                                                   */
  /* ===================================================================== */

  /** Build adjacency lists (outgoing and incoming) from the course list. */
  function buildGraph(courses) {
    const ids = courses.map((c) => c.code);
    const out = new Map(ids.map((id) => [id, []]));
    const inc = new Map(ids.map((id) => [id, []]));
    const edges = [];

    courses.forEach((course) => {
      course.prereqs.forEach((prereq) => {
        if (!out.has(prereq)) return; // ignore edges to unknown vertices
        out.get(prereq).push(course.code);
        inc.get(course.code).push(prereq);
        edges.push({ from: prereq, to: course.code });
      });
    });

    return { ids, out, inc, edges };
  }

  /** Indegree of a vertex = number of incoming edges. */
  function computeIndegrees(graph) {
    const indegree = new Map(graph.ids.map((id) => [id, 0]));
    graph.edges.forEach((e) => indegree.set(e.to, indegree.get(e.to) + 1));
    return indegree;
  }

  /**
   * Kahn's algorithm, O(V + E).
   * Returns the order produced, a step-by-step trace, and the vertices that
   * could never be processed (non-empty exactly when the graph has a cycle).
   */
  function kahnSort(graph) {
    const indegree = computeIndegrees(graph);
    const queue = graph.ids.filter((id) => indegree.get(id) === 0);
    const initialQueue = queue.slice();
    const order = [];
    const trace = [];
    let head = 0; // index of the front of the queue

    while (head < queue.length) {
      const vertex = queue[head++];
      order.push(vertex);

      const updates = graph.out.get(vertex).map((next) => {
        const before = indegree.get(next);
        indegree.set(next, before - 1);
        if (before - 1 === 0) queue.push(next);
        return { vertex: next, before, after: before - 1 };
      });

      trace.push({ vertex, updates, queue: queue.slice(head) });
    }

    const placed = new Set(order);
    const remaining = graph.ids.filter((id) => !placed.has(id));

    return { order, trace, initialQueue, remaining, isDAG: remaining.length === 0 };
  }

  /**
   * Depth-first search with three colours.
   * An edge into a GREY vertex (one still on the recursion stack) closes a cycle.
   * Returns one cycle as [A, B, C, A], or null if the graph is acyclic.
   */
  function findCycle(graph) {
    const WHITE = 0;
    const GREY = 1;
    const BLACK = 2;
    const colour = new Map(graph.ids.map((id) => [id, WHITE]));
    const path = [];

    function visit(vertex) {
      colour.set(vertex, GREY);
      path.push(vertex);

      for (const next of graph.out.get(vertex)) {
        if (colour.get(next) === GREY) {
          return path.slice(path.indexOf(next)).concat(next);
        }
        if (colour.get(next) === WHITE) {
          const cycle = visit(next);
          if (cycle) return cycle;
        }
      }

      path.pop();
      colour.set(vertex, BLACK);
      return null;
    }

    for (const id of graph.ids) {
      if (colour.get(id) === WHITE) {
        const cycle = visit(id);
        if (cycle) return cycle;
      }
    }
    return null;
  }

  /**
   * Breadth-first traversal. direction 'out' finds every course unlocked by
   * `start`; 'inc' finds every direct and indirect prerequisite of `start`.
   * `start` is included only if it can be reached from itself (a cycle).
   */
  function reachable(graph, start, direction) {
    const adjacency = graph[direction];
    const seen = new Set();
    const queue = [start];

    for (let head = 0; head < queue.length; head++) {
      for (const next of adjacency.get(queue[head])) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen;
  }

  /** Shortest directed path from `from` to `to` (BFS), or null. */
  function findPath(graph, from, to) {
    const parent = new Map([[from, null]]);
    const queue = [from];

    for (let head = 0; head < queue.length; head++) {
      const vertex = queue[head];
      if (vertex === to) {
        const path = [];
        for (let v = to; v !== null; v = parent.get(v)) path.unshift(v);
        return path;
      }
      for (const next of graph.out.get(vertex)) {
        if (!parent.has(next)) {
          parent.set(next, vertex);
          queue.push(next);
        }
      }
    }
    return null;
  }

  /** Every vertex that lies on at least one cycle. */
  function verticesOnCycles(graph) {
    return graph.ids.filter((id) => reachable(graph, id, 'out').has(id));
  }

  /** An order is valid when every edge (A, B) has A placed before B. */
  function countSatisfiedEdges(graph, order) {
    const position = new Map(order.map((id, i) => [id, i]));
    return graph.edges.filter(
      (e) => position.has(e.from) && position.has(e.to) && position.get(e.from) < position.get(e.to)
    ).length;
  }

  /**
   * Level of a vertex = length of the longest path reaching it. Used to place
   * the drawing in columns. Back edges found by DFS are set aside first, so
   * this also works for graphs that contain cycles.
   */
  function computeLevels(graph) {
    const state = new Map();
    const backEdges = new Set();
    const finished = [];

    function visit(vertex) {
      state.set(vertex, 'active');
      for (const next of graph.out.get(vertex)) {
        if (state.get(next) === 'active') backEdges.add(edgeKey(vertex, next));
        else if (!state.has(next)) visit(next);
      }
      state.set(vertex, 'done');
      finished.push(vertex);
    }
    graph.ids.forEach((id) => { if (!state.has(id)) visit(id); });

    const level = new Map(graph.ids.map((id) => [id, 0]));
    finished.reverse().forEach((vertex) => {
      graph.out.get(vertex).forEach((next) => {
        if (!backEdges.has(edgeKey(vertex, next))) {
          level.set(next, Math.max(level.get(next), level.get(vertex) + 1));
        }
      });
    });

    return { level, backEdges };
  }

  function edgeKey(from, to) {
    return from + '>' + to;
  }

  /* ===================================================================== */
  /* 3. Validation                                                         */
  /* ===================================================================== */

  const CODE_PATTERN = /^[A-Z0-9-]{1,10}$/;
  const MAX_NAME_LENGTH = 60;

  function normaliseCode(raw) {
    return String(raw).replace(/\s+/g, '').toUpperCase();
  }

  /** Returns { ok, course } or { ok: false, field, message }. */
  function validateNewCourse(courses, input) {
    const name = String(input.name).trim().replace(/\s+/g, ' ');
    const code = normaliseCode(input.code);
    const prereqs = Array.from(new Set(input.prereqs.map(normaliseCode)));
    const fail = (field, message) => ({ ok: false, field, message });

    if (!name) return fail('name', 'Enter a course name.');
    if (name.length > MAX_NAME_LENGTH) return fail('name', `Keep the name under ${MAX_NAME_LENGTH} characters.`);
    if (!code) return fail('code', 'Enter a course code.');
    if (!CODE_PATTERN.test(code)) return fail('code', 'Use up to 10 letters, digits or hyphens.');
    if (prereqs.includes(code)) return fail('prereqs', 'A course cannot be its own prerequisite.');
    if (courses.some((c) => c.code === code)) return fail('code', `${code} already exists. Course codes must be unique.`);

    const unknown = prereqs.find((p) => !courses.some((c) => c.code === p));
    if (unknown) return fail('prereqs', `${unknown} is not a course in this graph.`);

    return { ok: true, course: { code, name, prereqs } };
  }

  /** Check a new edge from -> to before it is added to the graph. */
  function validateNewLink(courses, from, to) {
    const graph = buildGraph(courses);
    const fail = (message) => ({ ok: false, message });

    if (!from || !to) return fail('Choose both courses.');
    if (!graph.out.has(from) || !graph.out.has(to)) return fail('Choose courses that exist in this graph.');
    if (from === to) return fail('A course cannot be its own prerequisite.');
    if (graph.out.get(from).includes(to)) return fail(`${from} is already a prerequisite of ${to}.`);

    // A path to -> ... -> from means the new edge would close a loop.
    const path = findPath(graph, to, from);
    if (path) {
      return fail(`Rejected: this would create the cycle ${path.concat(to).join(' → ')}.`);
    }
    return { ok: true };
  }

  /* ===================================================================== */
  /* 4. Layered layout                                                     */
  /* ===================================================================== */

  /**
   * Place vertices in columns by level (rows on narrow screens), then reorder
   * each column by the average position of its neighbours to reduce crossings.
   * Edges that skip a column get invisible waypoints so they pass between nodes.
   */
  function layoutGraph(courses, vertical) {
    const graph = buildGraph(courses);
    const { level, backEdges } = computeLevels(graph);
    const size = vertical
      ? { w: 96, h: 74, layerGap: 50, gap: 8, pad: 10, waypoint: 8 }
      : { w: 172, h: 62, layerGap: 66, gap: 48, pad: 20, waypoint: 10 };
    const mainSize = vertical ? size.h : size.w;
    const crossSize = vertical ? size.w : size.h;

    const layers = [];
    const items = new Map();
    const layerAt = (i) => { while (layers.length <= i) layers.push([]); return layers[i]; };
    const addItem = (id, i, dummy) => {
      const item = { id, layer: i, dummy, before: [], after: [] };
      items.set(id, item);
      layerAt(i).push(item);
      return item;
    };

    graph.ids.forEach((id) => addItem(id, level.get(id), false));

    const chains = graph.edges.map((edge) => {
      const key = edgeKey(edge.from, edge.to);
      if (backEdges.has(key)) return { edge, back: true, chain: [] };

      const chain = [items.get(edge.from)];
      for (let i = level.get(edge.from) + 1; i < level.get(edge.to); i++) {
        chain.push(addItem(`${key}@${i}`, i, true));
      }
      chain.push(items.get(edge.to));
      for (let k = 1; k < chain.length; k++) {
        chain[k - 1].after.push(chain[k]);
        chain[k].before.push(chain[k - 1]);
      }
      return { edge, back: false, chain };
    });

    // Barycentre ordering: sweep forwards and backwards a few times.
    const indexLayers = () => layers.forEach((layer) => layer.forEach((item, i) => { item.index = i; }));
    const sortBy = (layer, side) => {
      layer.forEach((item) => {
        const near = item[side];
        item.weight = near.length ? near.reduce((sum, n) => sum + n.index, 0) / near.length : item.index;
      });
      layer.sort((a, b) => a.weight - b.weight);
      indexLayers();
    };
    indexLayers();
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < layers.length; i++) sortBy(layers[i], 'before');
      for (let i = layers.length - 2; i >= 0; i--) sortBy(layers[i], 'after');
    }

    const extent = (item) => (item.dummy ? size.waypoint : crossSize);
    const layerExtent = (layer) =>
      layer.reduce((sum, item) => sum + extent(item), 0) + size.gap * Math.max(0, layer.length - 1);
    const crossTotal = Math.max(0, ...layers.map(layerExtent));

    layers.forEach((layer, i) => {
      let cross = size.pad + (crossTotal - layerExtent(layer)) / 2;
      layer.forEach((item) => {
        item.main = size.pad + i * (mainSize + size.layerGap);
        item.cross = cross + extent(item) / 2; // centre line
        cross += extent(item) + size.gap;
      });
    });

    const loopRoom = backEdges.size ? 64 : 0;
    const mainTotal = size.pad * 2 + layers.length * mainSize + Math.max(0, layers.length - 1) * size.layerGap;
    const crossFull = crossTotal + size.pad * 2 + loopRoom;
    const point = (main, cross) => (vertical ? `${cross},${main}` : `${main},${cross}`);

    // Spread arrowheads that arrive at the same vertex.
    const portOffset = new Map();
    graph.ids.forEach((id) => {
      const arriving = chains.filter((c) => !c.back && c.edge.to === id);
      arriving.sort((a, b) => a.chain[a.chain.length - 2].cross - b.chain[b.chain.length - 2].cross);
      const step = Math.min(12, (crossSize - 20) / Math.max(1, arriving.length - 1));
      arriving.forEach((c, i) => portOffset.set(c, (i - (arriving.length - 1) / 2) * step));
    });

    const routes = chains.map((item) => {
      const { edge, back, chain } = item;
      const source = items.get(edge.from);
      const target = items.get(edge.to);

      if (back) {
        const c1 = source.cross + crossSize / 2;
        const c2 = target.cross + crossSize / 2;
        const m1 = source.main + mainSize / 2;
        const m2 = target.main + mainSize / 2;
        const bend = Math.max(c1, c2) + 70;
        return { edge, back, d: `M${point(m1, c1)} C${point(m1, bend)} ${point(m2, bend)} ${point(m2, c2 + 3)}` };
      }

      let main = source.main + mainSize;
      let cross = source.cross;
      let d = `M${point(main, cross)}`;
      for (let k = 1; k < chain.length; k++) {
        const next = chain[k];
        const nextCross = next.dummy ? next.cross : next.cross + portOffset.get(item);
        const nextMain = next.dummy ? next.main : next.main - 3;
        const half = (nextMain - main) / 2;
        d += ` C${point(main + half, cross)} ${point(nextMain - half, nextCross)} ${point(nextMain, nextCross)}`;
        main = nextMain;
        cross = nextCross;
        if (next.dummy) {
          main = next.main + mainSize;
          d += ` L${point(main, cross)}`;
        }
      }
      return { edge, back, d };
    });

    const nodes = graph.ids.map((id) => {
      const item = items.get(id);
      return {
        id,
        x: vertical ? item.cross - size.w / 2 : item.main,
        y: vertical ? item.main : item.cross - size.h / 2
      };
    });

    return {
      nodes,
      routes,
      nodeWidth: size.w,
      nodeHeight: size.h,
      width: vertical ? crossFull : mainTotal,
      height: vertical ? mainTotal : crossFull
    };
  }

  /** Split a course name into a few short lines for drawing inside a node. */
  function wrapName(name, maxChars, maxLines = 2) {
    const lines = [''];
    let truncated = false;

    for (const word of name.split(' ')) {
      const current = lines[lines.length - 1];
      const joined = current ? `${current} ${word}` : word;
      if (joined.length <= maxChars) {
        lines[lines.length - 1] = joined;
      } else if (!current) {
        lines[lines.length - 1] = word.slice(0, maxChars - 1) + '…';
      } else if (lines.length < maxLines) {
        lines.push(word.length <= maxChars ? word : word.slice(0, maxChars - 1) + '…');
      } else {
        truncated = true;
        break;
      }
    }
    if (truncated) {
      const end = lines.length - 1;
      const last = lines[end];
      lines[end] = (last.length >= maxChars ? last.slice(0, maxChars - 1) : last).replace(/…$/, '') + '…';
    }
    return lines;
  }

  /* ===================================================================== */
  /* 5. Interface                                                          */
  /* ===================================================================== */

  function initApp() {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const NARROW_GRAPH = 600;
    const MAX_HISTORY = 20;

    const state = {
      courses: cloneCourses(SAMPLE_COURSES),
      selected: null,
      history: [],
      vertical: false
    };

    const $ = (id) => document.getElementById(id);

    /** Create an element; text is always set as text, never as HTML. */
    function el(tag, attrs = {}, ...children) {
      const node = document.createElement(tag);
      Object.entries(attrs).forEach(([key, value]) => {
        if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
        else node.setAttribute(key, value);
      });
      node.append(...children);
      return node;
    }

    function svg(tag, attrs = {}, ...children) {
      const node = document.createElementNS(SVG_NS, tag);
      Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
      node.append(...children);
      return node;
    }

    const courseByCode = (code) => state.courses.find((c) => c.code === code);
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

    /** Analyse the current graph once; every panel reads from this result. */
    function analyse() {
      const graph = buildGraph(state.courses);
      const kahn = kahnSort(graph);
      const cycle = findCycle(graph);
      const cyclic = new Set(cycle ? verticesOnCycles(graph) : []);
      return { graph, kahn, cycle, cyclic, indegree: computeIndegrees(graph) };
    }

    /* ---------- state changes ------------------------------------------ */

    function commit(nextCourses, message) {
      state.history.push(state.courses);
      if (state.history.length > MAX_HISTORY) state.history.shift();
      state.courses = nextCourses;
      if (state.selected && !courseByCode(state.selected)) state.selected = null;
      render();
      announce(message, true);
    }

    function undo() {
      if (!state.history.length) return;
      state.courses = state.history.pop();
      if (state.selected && !courseByCode(state.selected)) state.selected = null;
      render();
      announce('Last change undone.', false);
    }

    function removeCourse(code) {
      const links = buildGraph(state.courses).edges.filter((e) => e.from === code || e.to === code).length;
      const next = cloneCourses(state.courses)
        .filter((c) => c.code !== code)
        .map((c) => ({ ...c, prereqs: c.prereqs.filter((p) => p !== code) }));
      commit(next, `Removed ${code} and ${plural(links, 'connected edge')}.`);
    }

    function removeLink(from, to) {
      const next = cloneCourses(state.courses);
      const target = next.find((c) => c.code === to);
      target.prereqs = target.prereqs.filter((p) => p !== from);
      commit(next, `Removed the edge ${from} → ${to}.`);
    }

    function select(code) {
      state.selected = state.selected === code ? null : code;
      const analysis = analyse();
      renderGraph(analysis);
      renderInspector(analysis);
    }

    function announce(message, canUndo) {
      $('notice-text').textContent = message;
      $('undo-button').hidden = !canUndo;
      $('notice').hidden = false;
    }

    /* ---------- rendering ---------------------------------------------- */

    function render() {
      const analysis = analyse();
      renderStats(analysis);
      renderBanner(analysis);
      renderGraph(analysis);
      renderInspector(analysis);
      renderForms();
      renderOrder(analysis);
      renderStatus(analysis);
      renderTrace(analysis);
      renderTable(analysis);
    }

    function renderStats({ graph, kahn }) {
      $('stat-vertices').textContent = graph.ids.length;
      $('stat-edges').textContent = graph.edges.length;
      $('stat-sources').textContent = graph.ids.filter((id) => graph.inc.get(id).length === 0).length;
      $('stat-dag').textContent = kahn.isDAG ? 'Yes' : 'No';
      $('stat-order').textContent = kahn.isDAG ? 'Topological order exists' : 'No topological order';
      $('stat-dag-card').classList.toggle('is-invalid', !kahn.isDAG);
    }

    function renderBanner({ cycle }) {
      $('cycle-banner').hidden = !cycle;
      if (cycle) $('cycle-banner-path').textContent = cycle.join(' → ');
    }

    function kindOf(code, { graph, cyclic }) {
      if (cyclic.has(code)) return 'cycle';
      if (graph.inc.get(code).length === 0) return 'source';
      if (graph.out.get(code).length === 0) return 'final';
      return 'middle';
    }

    function marker(id) {
      return svg('marker', {
        id, viewBox: '0 0 10 10', refX: '7', refY: '5',
        markerWidth: '9', markerHeight: '9', markerUnits: 'userSpaceOnUse', orient: 'auto'
      }, svg('path', { d: 'M0,0 L10,5 L0,10 z', class: `${id}-head` }));
    }

    function renderGraph(analysis) {
      const host = $('graph');
      const focused = document.activeElement && document.activeElement.getAttribute('data-code');
      host.replaceChildren();
      $('graph-empty').hidden = state.courses.length > 0;
      host.hidden = state.courses.length === 0;
      if (!state.courses.length) return;

      state.vertical = $('graph-area').clientWidth < NARROW_GRAPH;
      const layout = layoutGraph(state.courses, state.vertical);
      const { graph, cyclic } = analysis;

      // The selected vertex with everything before it and everything after it.
      const before = state.selected ? reachable(graph, state.selected, 'inc') : new Set();
      const after = state.selected ? reachable(graph, state.selected, 'out') : new Set();
      const inFocus = (id) => !state.selected || id === state.selected || before.has(id) || after.has(id);

      const root = svg('svg', {
        viewBox: `0 0 ${layout.width} ${layout.height}`,
        role: 'group',
        'aria-label': `Prerequisite graph with ${plural(graph.ids.length, 'course')} and ${plural(graph.edges.length, 'edge')}`
      });
      root.style.maxWidth = `${layout.width}px`;
      root.style.minWidth = `${Math.round(layout.width * 0.72)}px`;
      root.append(svg('defs', {}, marker('arrow'), marker('arrow-active'), marker('arrow-cycle')));

      const edgeLayer = svg('g');
      layout.routes.forEach(({ edge, d }) => {
        const onCycle = cyclic.has(edge.from) && cyclic.has(edge.to) && findPath(graph, edge.to, edge.from);
        const upstream = (id) => id === state.selected || before.has(id);
        const downstream = (id) => id === state.selected || after.has(id);
        const traced = state.selected &&
          ((upstream(edge.from) && upstream(edge.to)) || (downstream(edge.from) && downstream(edge.to)));

        let kind = 'arrow';
        let className = 'edge';
        if (onCycle) { kind = 'arrow-cycle'; className += ' edge-cycle'; }
        else if (traced) { kind = 'arrow-active'; className += ' edge-active'; }
        if (state.selected && !traced) className += ' is-dimmed';

        edgeLayer.append(svg('path', { d, class: className, 'marker-end': `url(#${kind})` },
          svg('title', {}, `${edge.from} is a prerequisite of ${edge.to}`)));
      });
      root.append(edgeLayer);

      const maxChars = state.vertical ? 15 : 26;
      layout.nodes.forEach(({ id, x, y }) => {
        const course = courseByCode(id);
        const middle = layout.nodeWidth / 2;
        let className = `node node-${kindOf(id, analysis)}`;
        if (id === state.selected) className += ' is-selected';
        if (!inFocus(id)) className += ' is-dimmed';

        const group = svg('g', {
          class: className,
          transform: `translate(${x} ${y})`,
          tabindex: '0',
          role: 'button',
          'data-code': id,
          'aria-pressed': String(id === state.selected),
          'aria-label': `${id}, ${course.name}. Indegree ${graph.inc.get(id).length}.`
        },
        svg('title', {}, `${id}: ${course.name}`),
        svg('rect', { width: layout.nodeWidth, height: layout.nodeHeight, rx: 10 }),
        svg('text', { x: middle, y: 20, class: 'node-code' }, id));

        wrapName(course.name, maxChars, state.vertical ? 3 : 2).forEach((line, i) => {
          group.append(svg('text', { x: middle, y: 37 + i * 13, class: 'node-name' }, line));
        });

        group.addEventListener('click', (event) => { event.stopPropagation(); select(id); });
        group.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(id); }
        });
        root.append(group);
      });

      host.append(root);

      if (focused) {
        const again = host.querySelector(`[data-code="${focused}"]`);
        if (again) again.focus({ preventScroll: true });
      }
    }

    function renderInspector({ graph, indegree }) {
      const panel = $('inspector');
      panel.replaceChildren();
      const course = state.selected && courseByCode(state.selected);

      if (!course) {
        panel.append(el('p', { class: 'muted' },
          state.courses.length
            ? 'Select a course in the graph to trace its prerequisite chain and what it unlocks.'
            : 'The graph is empty.'));
        return;
      }

      const listed = (set) => graph.ids.filter((id) => set.has(id)).join(', ') || 'None';
      const direct = graph.inc.get(course.code);
      const directList = el('dd', { class: 'link-list' });
      if (!direct.length) directList.append('None');
      direct.forEach((from) => {
        directList.append(el('button', {
          type: 'button',
          class: 'link-chip',
          'aria-label': `Remove the edge ${from} to ${course.code}`,
          onclick: () => removeLink(from, course.code)
        }, from, el('span', { 'aria-hidden': 'true' }, '×')));
      });

      panel.append(
        el('div', { class: 'inspector-head' },
          el('h3', {}, `${course.code}: ${course.name}`),
          el('button', { type: 'button', class: 'button button-danger', onclick: () => removeCourse(course.code) },
            'Remove course')),
        el('dl', { class: 'inspector-facts' },
          el('div', {}, el('dt', {}, 'Direct prerequisites (press to remove)'), directList),
          el('div', {}, el('dt', {}, 'All prerequisites'), el('dd', {}, listed(reachable(graph, course.code, 'inc')))),
          el('div', {}, el('dt', {}, 'Unlocks'), el('dd', {}, listed(reachable(graph, course.code, 'out')))),
          el('div', {}, el('dt', {}, 'Indegree'), el('dd', {}, String(indegree.get(course.code))))));
    }

    function renderForms() {
      const list = $('prereq-options');
      const checked = new Set(Array.from(list.querySelectorAll('input:checked'), (i) => i.value));
      list.replaceChildren();

      if (!state.courses.length) {
        list.append(el('p', { class: 'muted' }, 'No courses yet. This one will have no prerequisites.'));
      }
      state.courses.forEach((course) => {
        const box = el('input', { type: 'checkbox', name: 'prereq', value: course.code });
        box.checked = checked.has(course.code);
        list.append(el('label', { class: 'check' }, box,
          el('span', {}, el('strong', {}, course.code), ` ${course.name}`)));
      });

      ['link-from', 'link-to'].forEach((id) => {
        const select = $(id);
        const previous = select.value;
        select.replaceChildren(el('option', { value: '' }, 'Choose a course'));
        state.courses.forEach((c) => select.append(el('option', { value: c.code }, `${c.code}: ${c.name}`)));
        select.value = courseByCode(previous) ? previous : '';
      });
    }

    function renderOrder({ graph, kahn }) {
      const panel = $('order');
      panel.replaceChildren();

      if (!graph.ids.length) {
        panel.append(el('p', { class: 'muted' }, 'Add a course to generate an order.'));
        return;
      }

      if (!kahn.isDAG) {
        panel.append(
          el('p', { class: 'verdict verdict-bad' }, 'A valid topological ordering is impossible.'),
          el('p', {}, kahn.order.length
            ? `Kahn's algorithm placed ${kahn.order.length} of ${graph.ids.length} courses (${kahn.order.join(', ')}), then the queue ran empty.`
            : "Kahn's algorithm could not start: no course has indegree 0, so the queue is empty."),
          el('p', {}, `Never placed: ${kahn.remaining.join(', ')}.`));
        return;
      }

      const { level } = computeLevels(graph);
      const stages = [];
      kahn.order.forEach((code, i) => {
        const stage = level.get(code);
        (stages[stage] = stages[stage] || []).push({ code, position: i + 1 });
      });

      const timeline = el('ol', { class: 'stages' });
      stages.forEach((members, i) => {
        const courses = el('ol', { class: 'sequence' });
        members.forEach(({ code, position }) => {
          courses.append(el('li', {},
            el('span', { class: 'position' }, String(position)),
            el('span', {}, el('strong', {}, code), el('span', { class: 'sequence-name' }, courseByCode(code).name))));
        });
        timeline.append(el('li', { class: 'stage' }, el('h3', {}, `Stage ${i + 1}`), courses));
      });

      const satisfied = countSatisfiedEdges(graph, kahn.order);
      panel.append(
        timeline,
        el('p', { class: 'verdict verdict-good' },
          `Checked: ${satisfied} of ${plural(graph.edges.length, 'edge')} point forward in this order.`),
        el('p', {},
          'A course is placed only when its indegree reaches 0, which means all of its prerequisites are already placed. ' +
          'Courses in the same stage do not depend on each other, so they can be taken together. Other valid orders may exist.'));
    }

    function renderStatus({ graph, kahn, cycle, cyclic }) {
      const panel = $('status');
      panel.replaceChildren();

      if (!cycle) {
        panel.append(
          el('p', { class: 'verdict verdict-good' }, 'No cycle found. This graph is a DAG.'),
          el('p', {}, graph.ids.length
            ? 'Depth-first search never met a vertex that was still on its current path, so no course depends on itself.'
            : 'An empty graph has no edges, so it is trivially acyclic.'));
        return;
      }

      const members = graph.ids.filter((id) => cyclic.has(id));
      const blocked = kahn.remaining.filter((id) => !cyclic.has(id));
      const facts = el('dl', { class: 'status-facts' },
        el('dt', {}, 'Cycle found by depth-first search'), el('dd', { class: 'cycle-path' }, cycle.join(' → ')),
        el('dt', {}, 'Courses on a cycle'), el('dd', {}, members.join(', ')));
      if (blocked.length) {
        facts.append(el('dt', {}, 'Blocked behind a cycle'), el('dd', {}, blocked.join(', ')));
      }

      panel.append(
        el('p', { class: 'verdict verdict-bad' }, 'Circular dependency. This graph is not a DAG.'),
        facts,
        el('p', {},
          `${cycle[0]} must be completed before ${cycle[1]}, and following the arrows leads back to ${cycle[0]}. ` +
          'So a course would have to be finished before it could be started. Remove one edge of the loop to fix it.'));
    }

    function renderTrace({ graph, kahn }) {
      $('trace-start').textContent = graph.ids.length
        ? `Initial queue (indegree 0): ${kahn.initialQueue.join(', ') || 'empty'}`
        : 'Nothing to trace yet.';

      const body = $('trace-body');
      body.replaceChildren();
      kahn.trace.forEach((step, i) => {
        const updates = step.updates.map((u) => `${u.vertex}: ${u.before} → ${u.after}`).join(', ');
        body.append(el('tr', {},
          el('td', {}, String(i + 1)),
          el('td', {}, el('strong', {}, step.vertex)),
          el('td', {}, updates || 'None'),
          el('td', {}, step.queue.join(', ') || 'empty')));
      });
      $('trace-table').hidden = kahn.trace.length === 0;
    }

    function renderTable({ graph, indegree }) {
      const body = $('course-body');
      body.replaceChildren();
      state.courses.forEach((course) => {
        body.append(el('tr', {},
          el('td', {}, el('strong', {}, course.code)),
          el('td', {}, course.name),
          el('td', {}, graph.inc.get(course.code).join(', ') || 'None'),
          el('td', { class: 'number' }, String(indegree.get(course.code))),
          el('td', { class: 'action' }, el('button', {
            type: 'button',
            class: 'button button-quiet',
            'aria-label': `Remove ${course.code}`,
            onclick: () => removeCourse(course.code)
          }, 'Remove'))));
      });
      $('course-table').hidden = state.courses.length === 0;
      $('course-empty').hidden = state.courses.length > 0;
    }

    /* ---------- forms and buttons -------------------------------------- */

    function showError(id, message) {
      const box = $(id);
      box.textContent = message;
      box.hidden = !message;
    }

    function clearCourseErrors() {
      showError('course-error', '');
      ['course-name', 'course-code', 'course-prereqs'].forEach((id) => $(id).removeAttribute('aria-invalid'));
    }

    $('course-form').addEventListener('submit', (event) => {
      event.preventDefault();
      clearCourseErrors();
      const form = event.currentTarget;
      const result = validateNewCourse(state.courses, {
        name: $('course-name').value,
        code: $('course-code').value,
        prereqs: Array.from(form.querySelectorAll('input[name="prereq"]:checked'), (i) => i.value)
      });

      if (!result.ok) {
        showError('course-error', result.message);
        const field = $(`course-${result.field}`);
        if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
        return;
      }

      form.reset();
      form.querySelectorAll('input[name="prereq"]').forEach((box) => { box.checked = false; });
      state.selected = result.course.code;
      commit(cloneCourses(state.courses).concat(result.course),
        `Added ${result.course.code} with ${plural(result.course.prereqs.length, 'prerequisite')}.`);
    });

    $('link-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const from = $('link-from').value;
      const to = $('link-to').value;
      const result = validateNewLink(state.courses, from, to);
      showError('link-error', result.ok ? '' : result.message);
      if (!result.ok) return;

      const next = cloneCourses(state.courses);
      next.find((c) => c.code === to).prereqs.push(from);
      commit(next, `Added the edge ${from} → ${to}.`);
    });

    function loadDataset(courses, message) {
      state.selected = null;
      clearCourseErrors();
      showError('link-error', '');
      $('course-form').reset();
      commit(cloneCourses(courses), message);
    }

    const restoreSample = () => loadDataset(SAMPLE_COURSES, 'Sample dataset restored.');
    $('reset-button').addEventListener('click', restoreSample);
    $('banner-restore').addEventListener('click', restoreSample);
    $('empty-restore').addEventListener('click', restoreSample);
    $('cycle-button').addEventListener('click', () => loadDataset(CYCLE_COURSES, 'Cycle example loaded.'));
    $('clear-button').addEventListener('click', () => loadDataset([], 'All courses removed.'));
    $('undo-button').addEventListener('click', undo);
    $('dismiss-button').addEventListener('click', () => { $('notice').hidden = true; });

    $('graph-area').addEventListener('click', () => { if (state.selected) select(state.selected); });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.selected) select(state.selected);
    });

    window.addEventListener('resize', () => {
      const vertical = $('graph-area').clientWidth < NARROW_GRAPH;
      if (vertical !== state.vertical && state.courses.length) renderGraph(analyse());
    });

    render();
  }

  const api = {
    SAMPLE_COURSES, CYCLE_COURSES, buildGraph, computeIndegrees, kahnSort, findCycle, findPath,
    reachable, verticesOnCycles, countSatisfiedEdges, computeLevels, validateNewCourse,
    validateNewLink, layoutGraph, wrapName
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') initApp();
})();
