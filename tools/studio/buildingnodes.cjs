// Export Old Town's installed offline plan and independently read back its wall colliders.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const read = name => fs.readFileSync(path.resolve(__dirname, '../../src', name));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const wasm = read('assets/sim.wasm'), plan = read('environment/floorplan.js');
const S = vm.runInNewContext(plan.toString()+'\nSalvoRooms');
const X = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
X.sim_set_map(0);
X.sim_set_mode(0);
X.sim_init(1123,0,1,1,30);
const layout = S.install(X, {map:0, floorplan:S.revision, fracture:S.fractureVersion(0)});
const boxes = new Float32Array(X.memory.buffer, X.sim_boxes(), X.sim_box_count()*7);
const rooms = [];
for (const {id,name,box,thickness,ceiling,doors,windows,parts} of layout.rooms.values()) {
  const walls = parts.filter(p=>p.role==='wall').map(({i,face})=>{
    const bounds = [...boxes.subarray(i*7,i*7+6)];
    if (bounds.length!==6 || X.sim_box_hp(i)<=0) throw Error('Missing active wall '+i);
    return {i,face,bounds};
  });
  rooms.push({id,name,box,thickness,ceiling,doors,windows,walls});
}
process.stdout.write(JSON.stringify({
  revision:layout.revision, simSha256:digest(wasm), planSha256:digest(plan), rooms
})+'\n');
