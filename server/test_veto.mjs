// Ranked map veto: three arenas, each team strikes one, the third is played. Teams can't strike the same map.
import { spawn } from 'node:child_process';
const port = 7817;
const srv = spawn('./server/match_server', ['--port', String(port), '--ranked', '--guests', '--time', '1'], { stdio: ['ignore', 'ignore', 'inherit'] });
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
ok(a.w.ranked === true && a.w.hdr.mode === 4 && a.w.hdr.map < 4 && a.w.hdr.team === 4, `ranked rules (mode ${a.w.hdr.mode}, map ${a.w.hdr.map}, ${a.w.hdr.team}v${a.w.hdr.team})`);
const iv = setInterval(() => { for (const c of [a, b]) { const buf = new ArrayBuffer(19), dv = new DataView(buf); dv.setUint8(0, 1); dv.setUint32(1, ++c.seq, true); dv.setInt16(9, 32000, true); if (c.ws.readyState === 1) c.ws.send(buf); } }, 1000 / 60);
const veto = await new Promise((r) => { const w = setInterval(() => { const v = a.msgs.find((m) => m.t === 'veto'); if (v) { clearInterval(w); r(v); } }, 100); setTimeout(() => r(null), 80000); });
ok(veto && veto.maps.every((m) => m >= 0 && m < 4) && new Set(veto.maps).size === 3 && !veto.maps.includes(a.w.hdr.map), 'the veto offers the three other arenas: ' + (veto && veto.maps));
ok(veto && veto.mode === 5, 'the next ranked mode is Search & Destroy');
a.ws.send(JSON.stringify({ t: 'ban', k: 0 })); await new Promise((r) => setTimeout(r, 200));
b.ws.send(JSON.stringify({ t: 'ban', k: 0 })); await new Promise((r) => setTimeout(r, 200));
let last = [...b.msgs].reverse().find((m) => m.t === 'veto');
ok(last.banned[1] === 0 && last.banned[0] === -1, 'the second team cannot strike the same map: ' + JSON.stringify(last.banned));
b.ws.send(JSON.stringify({ t: 'ban', k: 1 })); a.ws.send(JSON.stringify({ t: 'ban', k: 2 })); await new Promise((r) => setTimeout(r, 300));
last = [...b.msgs].reverse().find((m) => m.t === 'veto');
ok(last.banned.includes(0) && last.banned.includes(1), 'each team gets one strike, and a second strike is ignored: ' + JSON.stringify(last.banned));
const next = await new Promise((r) => { const w = setInterval(() => { const ws = a.msgs.filter((m) => m.t === 'welcome'); if (ws.length >= 2) { clearInterval(w); r(ws[ws.length - 1]); } }, 100); setTimeout(() => r(null), 15000); });
ok(next && next.hdr.map === veto.maps[2] && next.hdr.mode === 5, `the remaining map is played (${next && next.hdr.map}, mode ${next && next.hdr.mode})`);
clearInterval(iv); srv.kill();
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
