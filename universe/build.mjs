import { readFileSync } from 'node:fs';

export function universeFiles(id = 'yutori', demo = false) {
  const read = (file) => readFileSync('universe/' + file, 'utf8');
  const script = [
    'surfaces',
    'orbits',
    'light',
    'renderer',
    'planets',
    'particles',
    'atlas',
    'voyage',
    'audio',
    'cinema',
    'controls'
  ]
    .map((id) => read(id + '.js'))
    .join('\n');
  new Function(script);
  const media = [
    'earth',
    'clouds',
    'night',
    'sun',
    'moon',
    'saturn',
    'milkyway',
    'orion',
    'mercury',
    'venus',
    'mars',
    'jupiter',
    'uranus',
    'neptune'
  ]
    .map(
      (name) =>
        '<img hidden alt="" id="universe-' +
        name +
        '" data-texture="data:image/webp;base64,' +
        readFileSync('universe/textures/' + name + '.webp').toString('base64') +
        '">'
    )
    .join('');
  const attrs =
    'data-current="' + id + '" data-links="' + (id === 'yutori' ? '' : '<?= worldLinks ?>') + '"';
  const fragment =
    '<style>html[data-universe-open]{overflow:hidden!important}</style>' +
    read('scene.html')
      .replace('id="living-universe"', 'id="living-universe" ' + attrs)
      .replace(
        '<!-- atlas -->',
        () => '<template id="atlas-ui">' + read('atlas.html') + '</template>'
      )
      .replace('<template id="living-ui">', '<template id="living-ui">' + media) +
    '<script>\n(function(){\n' +
    script +
    '\n})();\n</script>\n';
  const standalone =
    '<!doctype html><html lang="en" data-runtime="universe"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<title>YUTORI · A universe that grows with you</title></head><body style="background:black">' +
    fragment +
    '</body></html>\n';
  return { fragment, standalone };
}
