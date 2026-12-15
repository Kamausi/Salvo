// Use real Classic welcomes and the guest directory rather than mocked seat counts.
import assert from 'node:assert/strict';

const [base] = process.argv.slice(2);
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const { url, code, simSha256, scripted } = JSON.parse(process.env.SALVO_TEST_ROOM);
const sockets = [];

async function connect(room, key = '') {
  assert.match(room, /^ws:\/\/127\.0\.0\.1:\d+$/);
  const ws = new WebSocket(room);
  sockets.push(ws);
  const hello = { t: 'hello', name: 'Guest ' + sockets.length, proto: 2, simSha256, code: key,
    fortificationStateVersion: 1, holdRoleStateVersion: 1 };
  const welcome = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Timed out waiting for welcome')), 3000);
    ws.onopen = () => ws.send(JSON.stringify(hello));
    ws.onerror = () => reject(Error('Local match connection failed'));
    let welcome;
    ws.onmessage = ({data}) => {
      if (typeof data !== 'string') {
        if (welcome) {
          clearTimeout(timeout);
          resolve(welcome);
        }
        return;
      }
      assert.doesNotMatch(data, /OnBegin|salvo-script-|\.svs/);
      const packet = JSON.parse(data);
      assert.equal(packet.script, undefined);
      if (packet.t === 'welcome') welcome = packet;
      if (packet.t === 'kick') {
        clearTimeout(timeout);
        resolve(packet);
      }
    };
  });
  assert.equal(welcome.t, 'welcome');
  assert.equal(welcome.hdr.simSha256, simSha256);
  assert.equal(welcome.ranked, false);
  assert.equal(welcome.private, Boolean(key));
  assert.equal(welcome.hdr.scripted, scripted || undefined);
  assert.equal(welcome.hdr.script, undefined);
  assert.equal(welcome.hdr.params, undefined);
  return welcome.slot;
}

async function view() {
  const data = await (await fetch(base + '/v1/servers')).json();
  assert.equal(data.servers.length, 1);
  return data.servers[0];
}

async function capacity() {
  await connect((await view()).url);
  const slots = new Set();
  for (let i = 0; i < 4; i++) slots.add(await connect(url, code));
  assert.equal(slots.size, 4);
  assert.equal((await view()).players, 1);
  const result = await fetch(base + '/v1/private/join', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({v:1, code})
  });
  assert.equal(result.status, 409);
  assert.equal((await result.json()).error, 'Private room is full');
}

try {
  if (scripted === undefined) {
    await capacity();
  } else {
    await connect(url, code);
    if (scripted) {
      const replay = await fetch(url.replace('ws:', 'http:') + '/replay/current');
      assert.equal(replay.status, 403);
    }
  }
} finally {
  for (const ws of sockets) ws.close();
}
