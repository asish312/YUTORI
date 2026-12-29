import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const read = (name) => readFileSync(new URL('../universe/' + name, import.meta.url), 'utf8').trim();
import { universeFiles } from '../universe/build.mjs';
const access = read('access.gs');
const notice = 'Generated from asish312/YUTORI/universe by scripts/universe.mjs. Do not edit.';
function universe(id) {
  const { fragment } = universeFiles(id);
  return '<!-- ' + notice + ' -->\n' + fragment;
}
function sync(path, begin, end, value) {
  const text = readFileSync(path, 'utf8');
  if (
    text.split(begin).length !== 2 ||
    text.split(end).length !== 2 ||
    text.indexOf(end) < text.indexOf(begin)
  )
    throw Error('Missing unique world markers in ' + path);
  const next =
    text.slice(0, text.indexOf(begin) + begin.length) +
    '\n' +
    value +
    '\n' +
    text.slice(text.indexOf(end));
  if (next.replaceAll('\r\n', '\n') === text.replaceAll('\r\n', '\n')) return;
  if (!process.argv.includes('--write')) throw Error('Stale universe in ' + path);
  writeFileSync(path, next);
}
export function syncAccess(path) {
  sync(path, '// BEGIN YUTORI ACCESS', '// END YUTORI ACCESS', '// ' + notice + '\n' + access);
}
const familyOnly = process.argv.includes('--family');
if (familyOnly || process.argv.includes('--siblings')) {
  for (const [id, folder, server] of [
    ['family', 'GrowingTogether/src', 'Security.gs'],
    ['finora', 'FINORA-Living-World/src/mobile-app', 'MobileDataService.gs']
  ]) {
    if (familyOnly && id !== 'family') continue;
    const dir = resolve('..', folder);
    if (!process.argv.includes('--ui-only')) syncAccess(resolve(dir, server));
    if (process.argv.includes('--access-only')) continue;
    sync(
      resolve(dir, 'Index.html'),
      '<!-- BEGIN YUTORI WORLDS -->',
      '<!-- END YUTORI WORLDS -->',
      universe(id)
    );
  }
}
