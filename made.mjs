// Writes made.json: what the program that imports this first made, and of what. Each file it writes under the current
// folder is told with the files it and the modules it is of were read from, a copied file with its origin alone, each
// path with the crc32 of its text (line ends as \n). The check of the repository compares them with the files as they
// are, so a made file left behind by its source stops a landing. A program that writes by a child process, or lists a
// folder, does so unseen, and a file that is no text is left out.
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

const real = { ...fs }, root = process.cwd(), read = new Set(), wrote = new Set(), copied = new Map();
const own = p => { const q = relative(root, resolve(p instanceof URL ? fileURLToPath(p) : String(p))).split(sep).join('/'); return q && !/(^|\/)(\.|node_modules\/)/.test(q) && !/^[A-Za-z]:/.test(q) ? q : null; };
const add = (set, p) => { if (typeof p !== 'number') { const q = own(p); if (q) set.add(q); } };
fs.readFileSync = (p, ...a) => { add(read, p); return real.readFileSync(p, ...a); };
fs.writeFileSync = (p, ...a) => { add(wrote, p); return real.writeFileSync(p, ...a); };
fs.cpSync = (from, to, ...a) => {
  const pair = (x, y) => { if (real.statSync(x).isDirectory()) for (const n of real.readdirSync(x)) pair(join(x, n), join(y, n)); else if (own(x) && own(y)) copied.set(own(y), own(x)); };
  pair(from, to); return real.cpSync(from, to, ...a);
};
syncBuiltinESMExports();

// the program and the modules it imports by a relative path
const program = p => { const q = own(p); if (!q || read.has(q)) return; read.add(q);
  for (const [, to] of real.readFileSync(p, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) program(join(dirname(p), to)); };

process.on('exit', code => {
  if (code) return;
  program(process.argv[1]);
  const text = p => real.existsSync(p) && !real.readFileSync(p).subarray(0, 8000).includes(0);   // as git tells a binary file
  const sums = ps => Object.fromEntries([...ps].filter(text).sort().map(p => [p, crc32(real.readFileSync(p, 'utf8').replace(/\r\n/g, '\n'))]));
  const groups = [{ of: sums([...read].filter(p => !wrote.has(p) && !copied.has(p))), made: sums(wrote) },
    ...[...copied].filter(([to]) => text(to)).sort().map(([to, from]) => ({ of: sums([from]), made: sums([to]) }))];
  real.writeFileSync('made.json', '[\n' + groups.map(g => JSON.stringify(g)).join(',\n') + '\n]\n');
});
