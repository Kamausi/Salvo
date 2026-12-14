// Parse the game's inline script to catch syntax errors before a browser run.
import fs from 'fs';
const h = fs.readFileSync('/home/claude/salvo/salvo.html', 'utf8');
const scripts = [...h.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
let bad = 0;
for (const [i, src] of scripts.entries()) {
  if (src.length < 200) continue;
  try { new Function(src); } catch (e) { bad++; console.log('script', i, 'syntax error:', e.message); }
}
console.log(bad ? 'SYNTAX FAIL' : 'SYNTAX OK', scripts.length, 'inline scripts');
