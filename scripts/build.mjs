import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { part, server, browser, page } from './module-bundle.mjs';
import { universeFiles } from '../universe/build.mjs';
import { syncAccess } from './universe.mjs';
syncAccess('apps-script/Repository.gs');
const { fragment, standalone } = universeFiles();
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : join(dir, e.name)))
    .map((x) => x.replaceAll('\\', '/'));
}
function read(paths) {
  return Object.fromEntries(paths.map((p) => [p, readFileSync(p, 'utf8')]));
}
const files = walk('src').filter((p) => p.endsWith('.mjs')),
  contracts = files.filter((p) => p.startsWith('src/contracts/')),
  backend = files.filter((p) => p.startsWith('src/backend/')),
  frontend = files.filter((p) => p.startsWith('src/frontend/'));
const corePaths = [
    ...contracts,
    ...frontend.filter((p) => /src\/frontend\/(shared|entities|features)\//.test(p))
  ],
  uiPaths = frontend.filter((p) => !corePaths.includes(p));
const core = part(read(corePaths)),
  ui = part(read(uiPaths)),
  demo = part(
    read([
      ...backend.filter((p) => !p.includes('/adapters/')),
      ...files.filter((p) => p.startsWith('src/preview/'))
    ])
  );
const sprites = ['day', 'day-tall', 'earth', 'storms', 'vishnu', 'shiva', 'confluence']
  .map(
    (name) =>
      '<img hidden alt="" id="art-' +
      name +
      '" ' +
      (name === 'earth' ? 'src' : 'data-src') +
      '="data:image/webp;base64,' +
      readFileSync('src/frontend/assets/' + name + '.webp').toString('base64') +
      '">'
  )
  .join('');
const shell = readFileSync('src/frontend/app/shell.html', 'utf8').replace(
    '<body>',
    () => '<body>' + fragment + sprites
  ),
  css =
    readFileSync('universe/tokens.css', 'utf8') +
    '\n' +
    ['styles', 'world']
      .map((name) => readFileSync('src/frontend/app/' + name + '.css', 'utf8'))
      .join('\n') +
    ['horizon', 'canopy', 'portrait', 'valley', 'sentinel']
      .map(
        (name) =>
          '.' +
          name +
          '-art{background-image:url(data:image/webp;base64,' +
          readFileSync('src/frontend/assets/' + name + '.webp').toString('base64') +
          ')}'
      )
      .join('\n');
const privateScript = browser(core, ui, '', 'load("src/frontend/app/private-entry.mjs");'),
  publicScript = browser(core, ui, demo, 'load("src/preview/entry.mjs").startPreview();'),
  gateway = server(read([...contracts, ...backend]));
new Function(privateScript);
new Function(publicScript);
new Function(gateway);
// Apps Script keeps the single file. Pages caches versioned artwork separately.
const assets = {};
let preview = page(shell, css, publicScript, 'demo');
for (const name of readdirSync('src/frontend/assets').filter((n) => n.endsWith('.webp'))) {
  const bytes = readFileSync('src/frontend/assets/' + name);
  const inline = 'data:image/webp;base64,' + bytes.toString('base64');
  if (!preview.includes(inline)) continue;
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 14);
  assets['docs/assets/' + name] = bytes;
  preview = preview.replaceAll(inline, './assets/' + name + '?v=' + digest);
}
const outputs = {
  ...assets,
  'docs/universe.html': standalone,
  'apps-script/Gateway.gs': gateway,
  'apps-script/Index.html': page(shell, css, privateScript, 'private'),
  'docs/index.html': preview
};
for (const [path, content] of Object.entries(outputs)) {
  if (process.argv.includes('--write')) {
    mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
    writeFileSync(path, content);
  } else if (!readFileSync(path).equals(Buffer.from(content)))
    throw Error('Stale generated output ' + path);
}
console.log('YUTORI build ' + (process.argv.includes('--write') ? 'generated' : 'verified'));
