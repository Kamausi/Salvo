// Convert an original v52 match locally. Never replace an existing file.
'use strict';
const {createHash} = require('node:crypto');
const {statSync, readFileSync, writeFileSync} = require('node:fs');
const {join} = require('node:path');
require('../src/replay/v52.js');

function recover(src, dest) {
  if (!src || !dest || process.argv.length !== 4) {
    throw new Error('Usage: node tools/recover_replay.cjs original.json recovered.json');
  }
  const max = 96 * 1024 * 1024;
  const stat = statSync(src);
  if (!stat.isFile() || stat.size < 1 || stat.size > max) throw new Error('Expected a file of 1 byte to 96 MiB');
  const wasm = readFileSync(join(__dirname, '../versions/salvo-v52/sim.wasm'));
  if (createHash('sha256').update(wasm).digest('hex') !== SalvoV52.sha256) {
    throw new Error('The original simulation failed verification.');
  }
  const input = JSON.parse(readFileSync(src, 'utf8'));
  const result = SalvoV52.convert(input, wasm);
  const output = JSON.stringify(result);
  if (Buffer.byteLength(output) > max) throw new Error('Converted file exceeds the Theater limit');
  writeFileSync(dest, output, {flag:'wx', mode:0o600});
  console.log('Verified ' + result.n + ' ticks. Wrote ' + result.capture.frames.length + ' Theater frames to ' + dest);
}
try {
  recover(process.argv[2], process.argv[3]);
} catch (err) {
  console.error(err instanceof SyntaxError ? 'Invalid recording JSON' : err.message);
  process.exitCode = 1;
}
