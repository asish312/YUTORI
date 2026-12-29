import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
const root = resolve('src');
function scan(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? scan(join(dir, e.name)) : [join(dir, e.name)]
  );
}
const all = scan(root).filter((p) => p.endsWith('.mjs'));
const imports = new Map();
const layers = ['shared', 'entities', 'features', 'widgets', 'pages', 'app'];
function policy(from, to) {
  const a = from.split('/'),
    b = to.split('/');
  if (a[0] === 'contracts') return b[0] === 'contracts';
  if (a[0] === 'backend') {
    if (b[0] === 'contracts') return true;
    if (b[0] !== 'backend') return false;
    if (a[1] === 'composition') return ['platform', 'modules', 'adapters'].includes(b[1]);
    if (a[1] === 'platform') return b[1] === 'platform';
    if (a[1] === 'modules') return b[1] === 'platform' || (b[1] === 'modules' && a[2] === b[2]);
    if (a[1] === 'adapters')
      return (
        b[1] === 'platform' || b[1] === 'composition' || (b[1] === 'adapters' && a[2] === b[2])
      );
    return false;
  }
  if (a[0] === 'frontend') {
    if (b[0] === 'contracts') return true;
    if (b[0] !== 'frontend') return false;
    const x = layers.indexOf(a[1]),
      y = layers.indexOf(b[1]);
    if (x < 0 || y < 0) return false;
    if (x === y)
      return a[2] === b[2] || a[1] === 'app' || (a[1] === 'shared' && b.at(-1) === 'index.mjs');
    return y < x && b.at(-1) === 'index.mjs';
  }
  return a[0] === 'preview' && ['contracts', 'backend', 'frontend', 'preview'].includes(b[0]);
}
const rel = (p) => relative(root, p).replaceAll('\\', '/');
for (const file of all) {
  const code = readFileSync(file, 'utf8'),
    from = rel(file);
  const clean = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  if (/\bimport\s*\(|\brequire\s*\(/.test(clean))
    throw Error('Dynamic import/require not allowed: ' + from);
  const targets = [];
  for (const match of clean.matchAll(
    /^(?:import|export)\s+(?:[^;]*?\sfrom\s*)?['"]([^'"]+)['"]/gm
  )) {
    if (!match[1].startsWith('.')) throw Error('Unexpected dependency: ' + from);
    const target = resolve(dirname(file), match[1]),
      to = rel(target);
    if (!all.includes(target) || !policy(from, to))
      throw Error('Forbidden dependency: ' + from + ' -> ' + to);
    targets.push(to);
  }
  imports.set(from, targets);
}
const done = new Set(),
  active = new Set();
function visit(path) {
  if (active.has(path)) throw Error('Dependency cycle: ' + path);
  if (done.has(path)) return;
  active.add(path);
  for (const child of imports.get(path) || []) visit(child);
  active.delete(path);
  done.add(path);
}
for (const path of imports.keys()) visit(path);
console.log('Boundaries verified: ' + all.length + ' modules');
