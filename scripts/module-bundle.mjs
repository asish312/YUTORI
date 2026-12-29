// Deterministic restricted ESM bundler for Apps Script V8. Supports named static imports
// and named function/class/const exports only. Rejects unsupported module forms.
// Generated code is never edited. No external runtime dependencies.
export function normalize(path) {
  const parts = [];
  for (const x of path.split('/')) {
    if (x === '..') {
      if (!parts.length) throw Error('Import outside source');
      parts.pop();
    } else if (x && x !== '.') parts.push(x);
  }
  return parts.join('/');
}
export function registration(path, source) {
  const names = Array.from(
    source.matchAll(/^export\s+(?:function|class|const)\s+(\w+)/gm),
    (m) => m[1]
  );
  const code = source
    .replace(/^import\s+(\{[^}]+\})\s+from\s+['"]([^'"]+)['"];?\s*$/gm, (_, bindings, ref) => {
      if (!ref.startsWith('.')) throw Error('External import ' + ref);
      return (
        'const ' +
        bindings +
        ' = load(' +
        JSON.stringify(normalize(path.split('/').slice(0, -1).join('/') + '/' + ref)) +
        ');'
      );
    })
    .replace(/^export\s+(function|class|const)\s+(\w+)/gm, '$1 $2');
  if (
    /^\s*(?:import|export)\s/m.test(code) ||
    /\bimport\s*\(/.test(code.replace(/\/\*[\s\S]*?\*\//g, ''))
  )
    throw Error('Unsupported ESM form in ' + path);
  return (
    'define(' +
    JSON.stringify(path) +
    ',function(load){\n' +
    code +
    '\nreturn Object.freeze({' +
    names.join(',') +
    '});\n});\n'
  );
}
export function prelude() {
  return 'const factories=Object.create(null),modules=Object.create(null),active=new Set();\nfunction define(id,factory){if(factories[id])throw Error("Duplicate module "+id);factories[id]=factory;}\nfunction load(id){if(active.has(id))throw Error("Circular module "+id);if(modules[id])return modules[id];if(!factories[id])throw Error("Unknown module "+id);active.add(id);try{return modules[id]=factories[id](load);}finally{active.delete(id);}}\n';
}
export function part(files) {
  return Object.keys(files)
    .sort()
    .map((path) => registration(path, files[path]))
    .join('');
}
export function server(files) {
  return (
    '// Generated from src/ by scripts/build.mjs. Do not edit.\nvar YutoriGateway=(function(){\n' +
    prelude() +
    part(files) +
    'return load("src/backend/adapters/apps-script/entry.mjs");\n})();\nfunction yutoriRpc(request){return YutoriGateway.handle(request);}\nfunction yutoriRpcJson(request){return JSON.stringify(yutoriRpc(request));}\n'
  );
}
export function browser(core, ui, extra, entry) {
  return (
    '// Generated from src/ by scripts/build.mjs. Do not edit.\n(function(){\n' +
    prelude() +
    core +
    ui +
    extra +
    entry +
    '\n})();\n'
  );
}
export function page(shell, css, script, runtime) {
  return shell
    .replace('__RUNTIME__', runtime)
    .replace('__STYLE__', () => css)
    .replace('__SCRIPT__', () => script.replace(/<\/script/gi, '<\\/script'));
}
