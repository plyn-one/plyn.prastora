// The rules of a page's first paint, taken from a built core: an index of the core's rules, each with what a page must
// hold for it to apply, and the choice of those a given page can use.
//
//   index(css)          the index of a built core (core.min.css or a core-<palette>.min.css): its first comment, its
//                       at-rule wrappers and its items in order; written by variants.mjs beside each core as *.rules.json
//   atoms(elements)     what a page holds, from its elements: t:tag, a:attr, a:attr=value, c:class, i:id
//   select(ix, atoms)   the core's rules this page can use, as one stylesheet, in the core's own order
//
// A rule is kept when one of its selectors can match: every element, class, id and attribute the selector names
// outside :not(), :has(), other functional pseudo-classes and :is()/:where() of more than one selector is on the page.
// That is always as much as the page uses, never less: states (:hover, :focus, :checked), both colour schemes,
// every frame and print are kept with the element they style. What only a script adds later is not on the page,
// so a page that inlines the selection still links the whole core, without blocking its first paint (CONNECT.md).
// Attributes the core styles but a script or the reader sets on a page already shown (the saved colour scheme, an
// opened details) never count as missing.

const SET_LATER = new Set(['data-theme', 'open']);
const ALWAYS_THERE = new Set(['html', 'body', '*']);
const GROUPS = /^@(media|supports|layer|container|scope)\b/i;

// Reads up to (not including) one of the stop characters at depth 0, skipping strings, comments and brackets.
function readTo(s, i, stops) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") { i = skipString(s, i); continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2) + 1; continue; }
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && stops.includes(c)) return i;
  }
  return i;
}
function skipString(s, i) {
  const q = s[i];
  for (i++; i < s.length && s[i] !== q; i++) if (s[i] === '\\') i++;
  return i;
}
// The index of the brace closing the block that opens at s[i] === '{'.
function closing(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") { i = skipString(s, i); continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2) + 1; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  throw new Error('unbalanced braces');
}
// Splits at commas of depth 0.
function splitTop(s) {
  const out = [];
  let from = 0;
  for (let i = 0; i <= s.length; i = readTo(s, i, ',') + 1) {
    const at = readTo(s, i, ',');
    out.push(s.slice(from, at).trim());
    from = at + 1;
    if (at >= s.length) break;
  }
  return out.filter(Boolean);
}

// The alternatives a list of selectors offers, at most LIMIT of them; past that the list asks for nothing (kept always).
const LIMIT = 64;
function alternativesOf(list) {
  const out = splitTop(list).flatMap(s => needsOfSelector(s));
  return out.length > LIMIT ? [new Set()] : out;
}

// What one selector (no top-level comma) needs on the page: its alternatives, each a set of what must be there.
function needsOfSelector(sel) {
  let alts = [new Set()];
  const add = atom => { for (const a of alts) a.add(atom); };
  let i = 0;
  const name = () => { const m = /^-?(?:[_a-zA-Z]|\P{ASCII})(?:[-_a-zA-Z0-9]|\P{ASCII})*/u.exec(sel.slice(i)); i += m ? m[0].length : 0; return m ? m[0] : ''; };
  const unused = () => { const m = /^-?[_a-zA-Z -￿][-_a-zA-Z0-9 -￿]*/.exec(sel.slice(i)); i += m ? m[0].length : 0; return m ? m[0] : ''; };
  let compoundStart = true;
  while (i < sel.length) {
    const c = sel[i];
    if (/\s|>|\+|~/.test(c)) { i++; compoundStart = true; continue; }
    if (c === '*') { i++; compoundStart = false; continue; }
    if (c === '.') { i++; add('c:' + name()); compoundStart = false; continue; }
    if (c === '#') { i++; add('i:' + name()); compoundStart = false; continue; }
    if (c === '[') {
      const end = readTo(sel, i + 1, ']');
      const m = /^\s*([-\w]+)\s*(?:([~|^$*]?=)\s*("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|[^\s\]]+))?/.exec(sel.slice(i + 1, end));
      if (m) {
        const attr = m[1].toLowerCase();
        if (!SET_LATER.has(attr)) {
          let v = m[3];
          if (v && /^["']/.test(v)) v = v.slice(1, -1);
          add(m[2] === '=' && v !== undefined && !/\si\s*$/.test(sel.slice(i + 1, end)) ? `a:${attr}=${v}` : `a:${attr}`);
        }
      }
      i = end + 1; compoundStart = false; continue;
    }
    if (c === ':') {
      const pseudoElement = sel[i + 1] === ':';
      i += pseudoElement ? 2 : 1;
      const fn = name().toLowerCase();
      if (sel[i] === '(') {
        const end = readTo(sel, i + 1, ')');
        const inner = sel.slice(i + 1, end);
        if (!pseudoElement && (fn === 'where' || fn === 'is')) {
          const inside = alternativesOf(inner);
          const product = alts.flatMap(a => inside.map(b => new Set([...a, ...b])));
          if (product.length <= LIMIT) alts = product;
        }
        i = end + 1;
      }
      compoundStart = false; continue;
    }
    if (compoundStart) {
      const tag = name().toLowerCase();
      if (tag && !ALWAYS_THERE.has(tag)) add('t:' + tag);
      if (!tag) i++;
      compoundStart = false; continue;
    }
    i++;
  }
  return alts;
}

// What a rule needs: null when it always applies, else its alternatives, any one of which is enough.
export function needsOf(selectorList) {
  const alternatives = alternativesOf(selectorList).map(s => [...s].sort());
  if (alternatives.some(a => a.length === 0)) return null;
  const seen = new Set();
  return alternatives.filter(a => { const k = a.join(' '); return !seen.has(k) && seen.add(k); });
}

export function index(css) {
  const head = (css.match(/^\/\*![\s\S]*?\*\//) || [''])[0];
  const wrappers = [[]];
  const wrapperId = new Map([['', 0]]);
  const items = [];
  const idOf = chain => {
    const key = chain.join('\u0000');
    if (!wrapperId.has(key)) { wrapperId.set(key, wrappers.length); wrappers.push(chain); }
    return wrapperId.get(key);
  };
  const walk = (s, from, to, chain) => {
    let i = from;
    while (i < to) {
      while (i < to && /\s/.test(s[i])) i++;
      if (s.startsWith('/*', i)) { i = s.indexOf('*/', i) + 2; continue; }
      if (i >= to) break;
      const stop = readTo(s, i, '{;}');
      if (stop >= to || s[stop] === '}') break;
      const prelude = s.slice(i, stop).trim();
      if (s[stop] === ';') { items.push([idOf(chain), prelude + ';', null]); i = stop + 1; continue; }
      const end = closing(s, stop);
      if (GROUPS.test(prelude)) walk(s, stop + 1, end, [...chain, prelude]);
      else items.push([idOf(chain), s.slice(i, end + 1).trim(), prelude.startsWith('@') ? null : needsOf(prelude)]);
      i = end + 1;
    }
  };
  walk(css, head.length, css.length, []);
  return { format: 1, head, wrappers, items };
}

// What a page holds, from its elements (a DOM collection, or plain objects with tagName, attributes, classList, id).
export function atoms(elements) {
  const out = new Set();
  for (const e of elements) {
    out.add('t:' + e.tagName.toLowerCase());
    for (const { name, value } of e.attributes) { out.add('a:' + name.toLowerCase()); out.add(`a:${name.toLowerCase()}=${value}`); }
    for (const c of e.classList || []) out.add('c:' + c);
    if (e.id) out.add('i:' + e.id);
  }
  return out;
}

// node subset.mjs core.min.css [core-paper.min.css …]: writes the index of each core beside it, as *.rules.json
if (typeof process !== 'undefined' && process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, '/').replace(/^\/?/, '/')}`).href) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  for (const core of process.argv.slice(2)) {
    if (!core.endsWith('.min.css')) throw new Error(`${core}: a minified core (*.min.css) is indexed`);
    writeFileSync(core.slice(0, -'.min.css'.length) + '.rules.json', JSON.stringify(index(readFileSync(core, 'utf8'))));
  }
}

export function select(ix, have) {
  const keep = need => need === null || need.some(alt => alt.every(a => have.has(a)));
  let out = ix.head;
  let open = [];
  for (const [w, css, need] of ix.items) {
    if (!keep(need)) continue;
    const chain = ix.wrappers[w];
    let same = 0;
    while (same < open.length && same < chain.length && open[same] === chain[same]) same++;
    out += '}'.repeat(open.length - same);
    for (const p of chain.slice(same)) out += p + '{';
    open = chain;
    out += css;
  }
  return out + '}'.repeat(open.length) + '\n';
}
