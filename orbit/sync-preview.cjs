// Orbit.js and preview.html each have to work as a single offline file.
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const region = /\/\/ BEGIN SHARED WATERSHED[\s\S]*?\/\/ END SHARED WATERSHED/;
const normalizeEol = text => text.replace(/\r\n/g, '\n');
const widget = normalizeEol(read('Orbit.js'));
const html = normalizeEol(read('preview.html'));
const shared = widget.match(region);
if (!shared || !region.test(html)) throw new Error('Missing shared renderer markers');
const plates = {};
for (const name of fs.readdirSync(path.join(__dirname, 'assets')).filter(name => name.endsWith('.jpg')).sort()) {
  plates[name] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'assets', name)).toString('base64');
}
const output = html.replace(region, () => shared[0])
  .replace(/^const PLATES = .*;$/m, () => 'const PLATES = ' + JSON.stringify(plates) + ';');
if (output !== html) fs.writeFileSync(path.join(__dirname, 'preview.html'), output);

// The public portrait demo lives in the project's GitHub Pages source.
const publicDir = path.resolve(__dirname, '../docs/orbit');
const portraitPath = path.join(publicDir, 'index.html');
const portrait = normalizeEol(fs.readFileSync(portraitPath, 'utf8'));
const lockRegion = /\/\/ BEGIN ORBIT LOCK MODEL[\s\S]*?\/\/ END ORBIT LOCK MODEL/;
if (!region.test(portrait) || !lockRegion.test(portrait) || !lockRegion.test(widget)) {
  throw new Error('Missing portrait renderer or Lock Screen markers');
}
const page = portrait.replace(region, () => shared[0])
  .replace(lockRegion, () => widget.match(lockRegion)[0])
  .replace(/^const PLATES = .*;$/m, () => 'const PLATES = ' + JSON.stringify(plates) + ';');
if (page !== portrait) fs.writeFileSync(portraitPath, page);

// Package the checked-in script only. Credentials and snapshots stay on the device.
const archive = {
  name: 'Orbit',
  icon: { color: 'deep-green', glyph: 'dot-circle' },
  always_run_in_app: false,
  script: widget,
  share_sheet_inputs: []
};
fs.writeFileSync(path.join(publicDir, 'Orbit.scriptable'), JSON.stringify(archive, null, 2) + '\n');
