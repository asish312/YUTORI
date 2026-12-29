import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { format } from 'prettier';

function walk(dir) {
  const paths = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) paths.push(...walk(path));
    else paths.push(path);
  }
  return paths;
}

const roots = ['src', 'apps-script', 'scripts', 'tests'];
const paths = roots.flatMap(walk);
const write = process.argv.includes('--write');
const mismatches = [];

for (const file of paths) {
  const path = file.replaceAll('\\', '/');
  if (!/\.(mjs|cjs|gs|css|ts)$/.test(path)) continue;
  if (path === 'apps-script/Gateway.gs') continue;
  const source = readFileSync(path, 'utf8');
  const formatted = await format(source, {
    filepath: path,
    parser: path.endsWith('.gs') ? 'babel' : undefined,
    printWidth: 100,
    singleQuote: true,
    trailingComma: 'none'
  });
  if (formatted === source) continue;
  if (write) writeFileSync(path, formatted);
  else mismatches.push(path);
}

if (mismatches.length) {
  console.error('Formatting required:\n' + mismatches.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Source formatting verified.');
}
