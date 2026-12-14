// Regenerate the offline renderers and matching add-ons, without a CDN.
// npm install --prefix /tmp/salvo-three --ignore-scripts --no-audit three@0.187.0 esbuild@0.25.12
// node tools/vendor_three.mjs /tmp/salvo-three [--check]
import { createRequire } from 'node:module';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = resolve(process.argv[2] || '.');
const load = createRequire(join(base, 'package.json'));
const esbuild = load('esbuild');
const dir = dirname(dirname(load.resolve('three')));
const pkg = JSON.parse(readFileSync(join(dir, 'package.json')));
if (esbuild.version !== '0.25.12' || pkg.version !== '0.187.0') {
  throw Error('Install three@0.187.0 and esbuild@0.25.12 at the supplied prefix');
}
const upstreamLicense = readFileSync(join(dir, 'LICENSE'), 'utf8');
const license = upstreamLicense.trim();
const build = await esbuild.build({
  stdin: {
    resolveDir: base, sourcefile:'salvo-three.mjs',
    contents: `
      export * from 'three';
      export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
      import { clone } from 'three/addons/utils/SkeletonUtils.js';
      export const SkeletonUtils = {clone};`
  },
  format:'iife',globalName:'THREE',target:'es2020',platform:'browser',bundle:true,
  minify:true, legalComments:'none', write:false,
  banner:{js:'/*! three.js r187, GLTFLoader and SkeletonUtils\n'+license+'\n*/'},
  footer:{js:'if(typeof module==="object" && module.exports)module.exports=THREE;'}
});
const code = build.outputFiles[0].text;
if (/<\/script/i.test(code)) throw Error('Renderer cannot be embedded in a script element');
// Keep Pier's two native ES modules separate so imports and re-exports
// resolve to one set of constructors, including the offline HTML export.
const pier = await Promise.all(['core','module'].map(async part=>{
  const source = readFileSync(join(dir,'build','three.'+part+'.js'),'utf8')
    .replaceAll("'./three.core.js'", "'./three.core.min.js'");
  const {code} = await esbuild.transform(source, {
    format:'esm',minify:true,legalComments:'inline'
  });
  return ['modes/pier-07/vendor/three.'+part+'.min.js',code];
}));
for (const [name, text] of [
  ...pier,
  ['modes/pier-07/vendor/THREE-LICENSE',upstreamLicense],
  ['src/vendor/three-r187.js',code],
  ['licenses/THREE_LICENSE.txt','three.js r187 — https://github.com/mrdoob/three.js\n'+license+'\n']
]) {
  const file = join(root, name);
  if (process.argv.includes('--check')) {
    if (text !== readFileSync(file,'utf8')) throw Error('Stale '+name);
  } else writeFileSync(file,text);
  console.log(name,Buffer.byteLength(text),'bytes');
}
