// Run without WebGL. Exercise the actual seeded texture field, placement
// and the same destruction callbacks used by Classic with its real layout.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const file=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const game=file('game.js').toString();
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const {field,material,init,assemble}=vm.runInNewContext([
  // Keep the million-texel generator's hot loops inside the VM.
  'const Math=globalThis.Math;',
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  section('const std =','const MAT ='),
  ...['floorplan','owners','room-finish','vellara-furnishings','vellara-glaze','vellara-light'].map(f=>file('environment/'+f+'.js')),
  `const MAPID=0,WEATHER=0,SUN=new THREE.Vector3(.46,.71,.54),MAT={valeLime:{}};
  const renderer={capabilities:{isWebGL2:true}},SHARED_TEX=new Set(),SHARED_MATS=new Set(),WET_MATS=new Set();
  const WET={},atmosphereTile={},pavingUniforms={},SalvoShelter={uniforms:{}};
  function atmosphereSurface(sh){sh.uniforms.indirect=true;}
  function canvasTex(w,h,draw){
    let data;
    draw({createImageData:()=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>data=image.data});
    return {data};
  }
  vellaraTileMaterial();
  function init(X){
    return SalvoRooms.install(X,{map:0,fracture:SalvoRooms.fractureVersion(0),cascade:1,floorplan:SalvoRooms.revision});
  }
  function assemble(room,expand=false){
    BK={entryTiles:new Batch(),valeLime:new Batch()};
    const b=room.box,t=room.thickness;
    FerroOwners.begin(room);
    const level=vellaraRoomLayout(room)[0],plan=vellaraRafterPlan(room,level);
    const wallIds=level.lamps.map(l=>FerroOwners.at(l.x,l.y,l.z)-1);
    const p=plan?.pendant;
    const id=p?FerroOwners.at(p.x,plan.top+.009,p.z)-1:null;
    vellaraSlab(room,'entryTiles',b.w-t,.018,b.d-t,b.cx,b.y0+.008,b.cz,'#f2e9dc',2.24);
    // Build each actual soffit with its structural owner and an unrelated
    // section of plaster in the same batch.
    box("valeLime",1,1,1,0,0,0,"#aaa");
    for(const s of [...room.roofs,...room.parts.filter(p=>p.role==='floor')]){
      const h=s.h-s.y0-(s.role==='floor'?.021:0);
      FerroOwners.withId(s.i+1,()=>vellaraSoffit(room,s.x1-s.x0,h,s.z1-s.z0,
        (s.x0+s.x1)*.5,s.y0+h*.5,(s.z0+s.z1)*.5,"#eee"));
    }
    FerroOwners.end();
    const children=Object.keys(BK).map(key=>BK[key].mesh(MAT[key]));
    if(expand)for(const m of children)m.geometry=m.geometry.toNonIndexed();
    return {id,p,wallIds,plan,g:children[0].geometry,ceiling:children[1].geometry,update:vellaraDeckLighting({children})};
  }
  ({field:vellaraGlazeField,material:MAT.entryTiles,init,assemble})`
].join('\n'),{THREE});
const {n,base,finish,normals}=field();
const sha=a=>createHash('sha256').update(a).digest('hex');
assert.equal(sha(base),sha(material.map.data));
const sh={...THREE.ShaderLib.standard,uniforms:{}};
material.onBeforeCompile(sh);
assert(sh.uniforms.indirect&&sh.vertexShader.includes('vTileContact=tileContact;'));
assert(sh.fragmentShader.includes('1.-vTileContact')&&sh.fragmentShader.includes('wax*visible*visible'));
assert.equal(material.defaultAttributeValues.tileContact[0],0);
assert(material.defaultAttributeValues.tileFoot.every(v=>v===0));
assert(sh.vertexShader.includes('tileFoot.w<0.?127./6.:127./20.'));
const glaze=sh.fragmentShader;
assert(glaze.includes('vec2(abs(vTileFoot.x)-vTileFoot.z,vTileFoot.y)'));
assert(glaze.includes('if(vTileFoot.w<-.99)')&&glaze.includes('dot(sole,sole)'));
assert(glaze.includes('directSpecular*=glint*glint')&&glaze.includes('indirectSpecular*=glint'));
assert(glaze.indexOf('float contact=')>glaze.indexOf('#include <lights_fragment_end>'));
assert(glaze.indexOf('float contact=')<glaze.indexOf('float visible=(1.-vTileContact)*(1.-contact)'));
let seams=0,glass=0,clay=0;
for(let i=0;i<n*n;i++){
  const k=i*4;
  const mag=Math.hypot(normals[k]-128,normals[k+1]-128,normals[k+2]-128);
  assert(Math.abs(mag-127)<1);
  if(finish[k+1]>=220)seams++;
  else if(base[k+1]>base[k]&&finish[k+1]<115)glass++;
  else if(base[k]>155&&finish[k+1]<175)clay++;
}
assert(seams>24000&&glass>27000&&clay>680000,'Missing relief, glass or warm glazed tile');
const X=new WebAssembly.Instance(new WebAssembly.Module(file('assets/sim.wasm'))).exports;
X.sim_set_map(0);X.sim_set_mode(0);X.sim_init(1123,0,1,1,10000);
const layout=init(X);
let lights=0,sconces=0;
function verify(room,expanded){
  const {id,p,wallIds,plan,g,ceiling,update}=assemble(room,expanded);
  const {tileContact:contact,color,deckTint}=g.attributes,base=color.array.slice();
  assert(contact.normalized&&contact.array.BYTES_PER_ELEMENT===1);
  const mask=contact.array.slice();
  assert(mask.some(v=>v>=200)&&mask.some(v=>v===0),room.name+' missing contact or clear tile');
  assert.equal(deckTint.count,color.count);
  assert(deckTint.normalized&&deckTint.itemSize===4&&deckTint.array.BYTES_PER_ELEMENT===1);
  const originalTint=deckTint.array.slice(),clay=new THREE.Color('#f2e9dc').convertSRGBToLinear().toArray().map(c=>Math.round(c*255));
  let deck=0,hot=0;
  for(let i=0;i<deckTint.count;i++){
    const a=originalTint[i*4+3];
    if(!a)continue;
    assert.equal(a,255-mask[i],'contact applied twice');
    for(let j=0;j<3;j++)assert.equal(originalTint[i*4+j],clay[j],'light baked into pigment');
    if(color.getX(i)>2)hot++;
    deck++;
  }
  assert(deck>0&&deck<deckTint.count,'floor underside must keep its own material colour');
  if(room.id===15)assert(hot>0,'bookshop test must include strong window spill');
  const {color:paint,position,bid}=ceiling.attributes,original=paint.array.slice();
  assert(original.every(v=>v>=0&&Number.isFinite(v)));
  for(const wallId of wallIds){
    update(new Set([wallId]));
    assert(paint.array.some((v,i)=>i%3===0&&original[i]-v>.04),'Stale sconce glow in '+room.name);
    if(!expanded)sconces++;
  }
  update(new Set(room.parts.map(o=>o.i)));
  assert(contact.array.every(v=>v===0),'Stale tile contact in '+room.name);
  for(let i=0;i<deckTint.count;i++){
    const a=4*i+3;
    assert.equal(deckTint.array[a],originalTint[a]?255:0,'stale contact tint');
  }
  assert.deepStrictEqual(paint.array.slice(0,72),original.slice(0,72),'Unrelated plaster changed');
  update(new Set());
  assert.deepStrictEqual(contact.array,mask);
  assert.deepStrictEqual(deckTint.array,originalTint);
  assert.deepStrictEqual(paint.array,original);
  assert.deepStrictEqual(color.array,base);
  if(!p)return;
  const host=room.parts.concat(room.roofs).find(b=>b.i===id);
  assert(host&&['roof','floor'].includes(host.role),room.name+' lamp missing support');
  assert(p.x>=host.x0&&p.x<=host.x1&&p.z>=host.z0&&p.z<=host.z1);
  assert(base.every(c=>c>=0&&Number.isFinite(c)));
  update(new Set([-1]));
  assert.deepStrictEqual(color.array,base);
  update(new Set([id]));
  assert.deepStrictEqual(contact.array,mask,'Pendant removal changed the contact mask');
  let changed=0,neighbor=0,shoulder=0,outer=0,nInner=0,nOuter=0;
  const {b,top,alongX,rows,depth,center,clear}=plan;
  for(let i=0;i<position.count;i++){
    if(Math.abs(position.getY(i)-top)>.0001){
      assert.equal(paint.getX(i),original[i*3],'Pendant affected another storey');
      continue;
    }
    if(original[i*3]-paint.getX(i)>.005){
      changed++;
      if(bid.getX(i)!==id+1)neighbor++;
    }
    const x=position.getX(i)-b.cx,z=position.getZ(i)-b.cz;
    if(Math.abs((alongX?x:-z)-center)>clear*.45)continue;
    const pitch=depth/rows,t=(alongX?z:x)/pitch+rows*.5;
    const dist=pitch*Math.abs(t-Math.floor(t)-.5);
    if(Math.abs(dist-.062)<.0001){shoulder+=original[3*i+2];nInner++;}
    if(Math.abs(dist-.126)<.0001){outer+=original[3*i+2];nOuter++;}
  }
  assert(changed>80,room.name+' ceiling lamp stayed on');
  if(room.id===4)assert(neighbor>0,'No dimming on neighboring Wine Street slab');
  assert(nInner&&nOuter&&shoulder/nInner<.8*outer/nOuter,room.name+' missing beam shadow');
  let diff=0;
  for(let j=0;j<base.length;j+=3){
    const r=base[j]-color.array[j],b=base[j+2]-color.array[j+2];
    assert(r>=0&&r>=b&&b>=0);
    if(r>.1)diff++;
  }
  assert(diff>80,'No warm light removed from '+room.name);
  update(new Set());
  assert.deepStrictEqual(color.array,base);
  assert.deepStrictEqual(paint.array,original);
  if(!expanded)lights++;
}
for(const room of layout.rooms.values())verify(room,false);
verify(layout.rooms.get(4),true);
const lit={...THREE.ShaderLib.standard,uniforms:{}};
material.onBeforeCompile(lit);
assert(lit.vertexShader.includes('vColor.rgb=pigment;'));
assert(lit.fragmentShader.includes('reflectedLight.indirectDiffuse*=vDeckBounce;'));
assert(!lit.fragmentShader.includes('reflectedLight.directDiffuse*=vDeckBounce;'));
assert(lights>=6&&sconces>10);
console.log('Glazed tile relief, contact masks and ceiling beam shadows passed. '+lights+
  ' ground-floor pendants and '+sconces+' wall lights retired and restored.');
