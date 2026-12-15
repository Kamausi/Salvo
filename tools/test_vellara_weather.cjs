// node tools/test_vellara_weather.cjs
// Compare the cached replay path with fresh floor colours in both weathers.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const THREE=require('./three-classic.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js').toString(),sim=new WebAssembly.Module(read('assets/sim.wasm'));
function part(start,end){
  const a=game.indexOf(start),b=game.indexOf(end,a);
  assert(a>=0&&b>a,'missing source '+start);
  return game.slice(a,b);
}
const sun=part('const THEMES =','sunCol:').match(/sun:\s*(\[[^\]]+\])/)[1];
const session=new Function('THREE','X',[
  part('const COLC =','const SUN ='),part('const DUMMY =','const FLOWERS ='),
  ...['floorplan','owners','room-finish','vellara-furnishings','vellara-light','vellara-receivers']
    .map(n=>read('environment/'+n+'.js')),
  `const SUN=new THREE.Vector3(...${sun}).normalize(),MAPID=0,LAMPS=[];
   const MAT={entryTiles:new THREE.MeshStandardMaterial({vertexColors:true})};
   let WEATHER,worldGroup,floorplan,builtMap=-1,builtLayout=null,builtWeather=-1,WORLD_BOXES=[];
   const SalvoLanding={reset(){}};
   // Run the actual deck-light hook up to its first unrelated fixture.
   ${part('function mountDestruction(h){','  const updateShopLights=')}
   }
   function play(weather,fracture,sealed=false){
     X.sim_set_map(MAPID);X.sim_set_mode(0);X.sim_init(1123,0,1,1,10000);
     WEATHER=weather;
     const h={map:MAPID,fracture,floorplan:sealed?null:SalvoRooms.revision};
     floorplan=SalvoRooms.install(X,h);
     ${part('  const rebuild=builtMap','  if (!rebuild)')}
     if(rebuild){
       BK={entryTiles:new Batch()};
       for(const id of [16,17]){
         const room=floorplan.rooms.get(id);
         if(!room)continue;
         const {box:b,thickness:t}=room;
         ferroAssembly(room,()=>vellaraSlab(room,'entryTiles',b.w-t,.018,b.d-t,
           b.cx,b.y0+.008,b.cz,'#f2e9dc',2.24));
       }
       const mesh=BK.entryTiles.mesh(MAT.entryTiles);
       worldGroup={children:mesh?[mesh]:[]};
       builtMap=MAPID;builtLayout=floorplan.revision;WORLD_BOXES.length=X.sim_box_count();
     }
     builtWeather=WEATHER;
     mountDestruction(h);
     return worldGroup;
   }
   return play;`
].join('\n'));
const start=()=>session(THREE,new WebAssembly.Instance(sim).exports);
const colours=world=>world.children[0].geometry.attributes.color.array;
for(const fracture of [undefined,2,3]){
  const replay=start();
  const dry=replay(0,fracture),reference=colours(dry).slice();
  const wetReference=colours(start()(1,fracture));
  assert(reference.some((v,i)=>Math.abs(v-wetReference[i])>.05),'no sunshine on the sampled decks');
  assert.equal(replay(0,fracture),dry,'unchanged replay rebuilt the scene');
  const wet=replay(1,fracture);
  assert(colours(wet).every((v,i)=>v===wetReference[i]),'stale sunshine on rain replay '+fracture);
  assert.equal(replay(1,fracture),wet);
  const again=replay(0,fracture);
  assert(colours(again).every((v,i)=>v===reference[i]),'stale rain on dry replay '+fracture);
  if(fracture)assert(dry===wet&&wet===again,'live light updates rebuilt the geometry');
}
const sealed=start();
assert.equal(sealed(0,undefined,true),sealed(1,undefined,true),'sealed replay has no decks to refresh');
console.log('Old Town static and fracture replays match fresh clear and rainy floor lighting');
