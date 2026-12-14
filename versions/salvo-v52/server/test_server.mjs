// Two headless clients join, run and shoot for a few seconds; checks welcome, snapshots, acks and reconnect.
import { spawn } from 'node:child_process';
const port = 7811;
const srv = spawn(new URL('./match_server', import.meta.url).pathname, ['--port', String(port), '--mode', process.argv[2] || '0', '--team', '4'], { stdio: ['ignore', 'inherit', 'inherit'] });
await new Promise((r) => setTimeout(r, 400));
function client(name, resume) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`); ws.binaryType = 'arraybuffer';
    const st = { name, snaps: 0, bytes: 0, events: 0, ack: 0, seq: 0, welcome: null, roster: null, kills: 0, ents: 0, ws };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', proto: 2, name, resume, cls: { primary: 0, secondary: 4, att0: 1, att1: 0, perks: 0, lethal: 1, stims: 0, lethalType: 0, tactType: 0, fu: -1 } }));
    ws.onmessage = (m) => {
      if (typeof m.data === 'string') { const j = JSON.parse(m.data); if (j.t === 'welcome') { st.welcome = j; resolve(st); } if (j.t === 'roster') st.roster = j.names; if (j.t === 'kick') console.log(name, 'kicked', j.why); return; }
      const dv = new DataView(m.data); st.snaps++; st.bytes += m.data.byteLength; st.ack = dv.getUint32(5, true);
      // walk the snapshot layout to make sure it parses
      let o = 9; const ne = dv.getUint8(o); o++; const bm = dv.getUint8(o); o++; o += 8 + 33 * 4;
      const sizes = [40, 24, 12, 32, 128, 144, 72]; for (let b = 0; b < 7; b++) if (bm & (1 << b)) o += sizes[b] * 4;
      const em = dv.getUint32(o, true); o += 4; for (let i = 0; i < ne; i++) if (em & (1 << i)) { o += 96; st.ents++; }
      const nev = dv.getUint16(o, true); o += 2; st.events += nev;
      for (let k = 0; k < nev; k++) { const ty = dv.getFloat32(o + k * 32, true); if (ty === 3 && dv.getFloat32(o + k * 32 + 8, true) === 0) st.kills++; }
      o += nev * 32; if (o !== m.data.byteLength) { console.log('LAYOUT MISMATCH', o, m.data.byteLength); process.exit(1); }
    };
  });
}
function drive(st, secs) {
  return new Promise((res) => {
    let k = 0; const iv = setInterval(() => {
      for (let n = 0; n < 1; n++) {
        const b = new ArrayBuffer(5 + 14), dv = new DataView(b); dv.setUint8(0, 1); dv.setUint32(1, ++st.seq, true);
        const a = (k++ / 60) * 1.3; dv.setInt16(5, Math.round(Math.sin(a) * 32767), true); dv.setInt16(7, Math.round(Math.cos(a) * 32767), true);
        dv.setInt16(9, Math.round(Math.cos(a * 2) * 32767), true); dv.setInt16(11, 0, true); dv.setInt16(13, Math.round(Math.sin(a * 2) * 32767), true);
        dv.setInt16(15, 4 | 2, true); dv.setInt16(17, k % 300 === 5 ? 1 : 0, true); st.ws.send(b);
      }
    }, 1000 / 60);
    setTimeout(() => { clearInterval(iv); res(); }, secs * 1000);
  });
}
const a = await client('Alpha'), b = await client('Bravo');
console.log('welcome', a.welcome.slot, b.welcome.slot, 'teams via hdr mode', a.welcome.hdr.mode, 'ne', a.welcome.ne);
await Promise.all([drive(a, 6), drive(b, 6)]);
await new Promise((r) => setTimeout(r, 300));
for (const s of [a, b]) console.log(s.name, `snaps ${s.snaps} (${(s.snaps / 6).toFixed(1)}/s) ${(s.bytes / 6 / 1024).toFixed(1)} KB/s ack ${s.ack}/${s.seq} events ${s.events} kills ${s.kills} ents/snap ${(s.ents / s.snaps).toFixed(1)}`);
console.log('roster', JSON.stringify(a.roster));
// reconnect: drop Bravo and come back with the resume key
const key = b.welcome.resume, slot = b.welcome.slot; b.ws.close();
await new Promise((r) => setTimeout(r, 500));
const b2 = await client('Bravo', key);
console.log('reconnect same slot:', b2.welcome.slot === slot);
const st = await (await fetch(`http://127.0.0.1:${port}/status`)).json(); console.log('status', JSON.stringify(st));
a.ws.close(); b2.ws.close(); srv.kill('SIGTERM');
await new Promise((r) => setTimeout(r, 300)); process.exit(0);
