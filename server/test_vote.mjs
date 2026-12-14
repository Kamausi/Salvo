// Map vote between matches: three maps that suit the next mode, one vote per seated player, most votes wins.
// Also checks that squad-order requests (kind 6) survive the server's input validation.
import { spawn } from 'node:child_process';
const port = 7816;
const srv = spawn('./server/match_server', ['--port', String(port), '--time', '1', '--team', '3', '--mode', '0', '--map', '-1'], { stdio: ['ignore', 'ignore', 'inherit'] });
await new Promise((r) => setTimeout(r, 300));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function join(name) {
  return new Promise((res) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`); ws.binaryType = 'arraybuffer'; const st = { ws, seq: 0, msgs: [] };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name, cls: {} }));
    ws.onmessage = (m) => { if (typeof m.data !== 'string') return; const j = JSON.parse(m.data); st.msgs.push(j); if (j.t === 'welcome') { st.w = j; res(st); } };
  });
}
const a = await join('Alpha'), b = await join('Bravo');
const map0 = a.w.hdr.map;
let k = 0;
const iv = setInterval(() => { for (const c of [a, b]) { const buf = new ArrayBuffer(19), dv = new DataView(buf); dv.setUint8(0, 1); dv.setUint32(1, ++c.seq, true); dv.setInt16(9, 32000, true);
  dv.setInt16(17, c === a && k === 30 ? (6 | ((5 * 63 + 7 + 1) << 3)) : 0, true); if (c.ws.readyState === 1) c.ws.send(buf); } k++; }, 1000 / 60);
const vote = await new Promise((r) => { const w = setInterval(() => { const v = a.msgs.find((m) => m.t === 'vote'); if (v) { clearInterval(w); r(v); } }, 100); setTimeout(() => r(null), 80000); });
ok(vote && Array.isArray(vote.maps) && vote.maps.filter((m) => m >= 0).length === 3 && new Set(vote.maps).size === 3, 'the end of the match offers three different maps: ' + (vote && vote.maps));
ok(vote && vote.maps.every((m) => m <= 3 || m >= 0) && !vote.maps.includes(map0), 'the map just played is not on the ballot');
a.ws.send(JSON.stringify({ t: 'vote', k: 2 })); b.ws.send(JSON.stringify({ t: 'vote', k: 0 })); await new Promise((r) => setTimeout(r, 200));
b.ws.send(JSON.stringify({ t: 'vote', k: 2 })); // a changed vote replaces the old one
const counts = await new Promise((r) => setTimeout(() => r([...a.msgs].reverse().find((m) => m.t === 'votes')), 400));
ok(counts && counts.n[2] === 2 && counts.n[0] === 0, 'votes are tallied and can be changed: ' + JSON.stringify(counts && counts.n));
a.w = null; const next = await new Promise((r) => { const w = setInterval(() => { const ws = a.msgs.filter((m) => m.t === 'welcome'); if (ws.length >= 2) { clearInterval(w); r(ws[ws.length - 1]); } }, 100); setTimeout(() => r(null), 15000); });
ok(next && next.hdr.map === vote.maps[2], `the next match is on the winning map (${next && next.hdr.map})`);
ok(a.ws.readyState === 1, 'a squad order request does not get the player kicked');
clearInterval(iv); srv.kill();
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
