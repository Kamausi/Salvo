// node tools/test_verge.cjs — production Classic plant loading, placement,
// batching and shader callbacks. No DOM, browser, GL or authoring packages.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file));
const env=name=>read('environment/'+name+'.js').toString();
const binary=read('assets/props/vellara/plants.bin');
const models=JSON.parse(read('assets/props/vellara/plants.json')).models;
const sim=new WebAssembly.Module(read('assets/sim.wasm'));
const game=read('game.js').toString(),fronts=env('facades');
function section(src,a,b){
  const i=src.indexOf(a),j=src.indexOf(b,i+1);
  assert(i>=0&&j>i,'Missing source section '+a);
  return src.slice(i,j);
}
const part=(a,b)=>section(game,a,b);
const verge=env('verge').replace('@@SALVO_ASSET:assets/props/vellara/plants.bin@@',binary.toString('base64'));
const fronds=env('vellara-fronds').replace('@@SALVO_ASSET:assets/props/vellara/rootcause/fronds.bin@@',
  read('assets/props/vellara/rootcause/fronds.bin').toString('base64'));
let loads=0;
const ctx={THREE,window:{},vellaraSurfaces:{bind(){}},renderer:{capabilities:{isWebGL2:true}},GRASS_T:{value:0},
  SHARED_MATS:new Set(),MAT:{},LAMPS:[],atob(s){loads++;return atob(s);}};
// Non-plant decorations do not consume space in this isolated fixture.
// Leave the real facade selection, native openings and ownership scopes intact.
for(const name of [
  'rivieraSurfaces','rivieraShell','buildRoom','roomFront','rivieraEndWall','towerFace','dressBay',
  'vellaraDrain','vellaraStreetPlate','roofFor','vellaraEaves','rivieraFacadeAtlas','valeGarden',
  'vellaraStreet','vellaraEntries','vellaraWallStrip','crossesBay','rivieraPane','rivieraShutter',
  'valeGeraniums','parishService','parishFooting','shippingCase','vellaraCover','vellaraColumn','rivieraLoggia',
  'piazzaEarth','stall','fountain','cart','barrel','tree','groveSpray','vellaraWashing','vellaraNotices','vellaraLoanBills','vellaraPescheria','vellaraCortile','rivieraTownHorizon'
])ctx[name]=()=>{};
for(const name of ['FOLIAGE_DEPTH','valeBloomDepth','groveDepth','piazzaDepth','hedgeDepth','NEEDLE_DEPTH','FROND_DEPTH'])
  ctx[name]=null;

const api=vm.runInNewContext([
  env('floorplan'),env('owners'),env('shelter'),env('props'),env('vellara-receivers'),env('vellara-bench'),env('vellara-herbarium'),verge,
  env('vellara-fern'),env('vellara-citrus'),fronds,
  env('vellara-graffiti'),env('vellara-limewash'),env('vellara-mount-light'),env('vellara-paste'),
  section(env('vellara-keepsakes'),'function vellaraBacking','function vellaraPrintBatch'),
  part('const COLC =','const SUN ='),
  part('const WET =','const MAT ='),
  part('const DUMMY =','const FLOWERS ='),
  part('function assetBytes(','\n}')+'\n}',
  part('function house(b, S,','// ---------- props built'),
  part('function townContent(','// ---------- sky and lighting'),
  section(fronts,'function vellaraPlinth(','function vellaraFoldedDoor('),
  section(fronts,'function rivieraFront(','function rivieraPane('),
  section(env('piazza'),'function vellaraMason(','function fountain('),
  section(env('piazza'),'function vellaraTreeBed(','function vellaraColumn('),
  section(env('surfaces'),'function surfaceMaterial(','\n}')+'\n}',
  `let floorplan,HALF,MAPID,WEATHER,rows,pots,insets;
   const submit=put;
   box=()=>{};
   put=function(key,g,x,y,z,tone,o){
     if(key==="valeLime"&&g.type==="LatheGeometry")pots.push({x,y,z,o,id:CUR_BID,g});
     if(key==="vellaraStone"&&CUR_BID)insets.push({x,y,z,o,id:CUR_BID,g});
     if(key==="saucerShade")return submit(key,g,x,y,z,tone,o);
     if(key!=="townHerb")return;
     const name=[...propSources].find(([,source])=>source===g)?.[0].replace(/^verge_/,"")||"gate";
     rows.push({name,x,y,z,tone,scale:o.sx,angle:o.ry,id:CUR_BID,base:BK[key].count,g});
     submit(key,g,x,y,z,tone,o);
   };
   // Exercise the shared facade path with the other maps' native boxes,
   // especially Ferro's second interior plan. Only Town has kind-10 beds.
   function other(boxes){
     SOLIDS=boxes.filter(b=>b.kind===2);
     for(const b of SOLIDS)house(b,makeStyle());
   }
   const yardContent=other,ridgeContent=other,wellsContent=other,valleyContent=other,
     basinContent=other,crossingContent=other;
   function build(X,map,wet,version){
     MAPID=map;WEATHER=wet;HALF=X.sim_half();rows=[];pots=[];insets=[];RND=rng32(7+map*31);
     floorplan=SalvoRooms.install(X,{map,fracture:version??SalvoRooms.fractureVersion(map),
       floorplan:SalvoRooms.supports(map)?SalvoRooms.revision:undefined});
     const F=new Float32Array(X.memory.buffer),state=X.sim_checksum();
     let worldGroup,COVER_AVOID,pierView=null;vellaraBench.begin();`,
  part('BK = {}; for (const k of Object.keys(MAT))','BOX_STATE.d.fill(0);'),
  part('const renderBoxes=boxes.filter','if (worldGroup)'),
  part('worldGroup = new THREE.Group();','SalvoCloth.batch();'),
  `return {floorplan,worldGroup,rows,pots,insets,boxes,state,sources:propSources.size};
   }
   ({build,get depth(){return townVerge.depth;}})`
].join('\n'),ctx);

function run(map,wet=0,version){
  const x=new WebAssembly.Instance(sim).exports;
  x.sim_set_map(map);x.sim_set_mode(0);x.sim_set_rules(0);x.sim_init(1123,0,1,1,10000);
  const before=loads;
  const result=api.build(x,map,wet,version);
  assert.equal(x.sim_checksum(),result.state,'Plant dressing changed native simulation');
  assert.equal(result.boxes.length,x.sim_box_count());
  assert.equal(result.sources,0,'Source geometry retained after batching');
  assert.equal(loads-before,map===0?2:0,'Unexpected plant asset loads for map '+map);
  assert.equal(result.worldGroup.children.length,map===0?2:0);
  if(map===0){
    const shade=result.worldGroup.children.find(m=>m.material===ctx.MAT.saucerShade);
    assert.ok(shade && !shade.castShadow && !shade.material.depthWrite && shade.material.transparent && shade.material.vertexColors);
    const {position,bid}=shade.geometry.attributes;
    assert.equal(position.count,4*result.pots.length);
    for(const [i,pot] of result.pots.entries()){
      const center=new THREE.Vector3();
      for(let j=0;j<4;j++){
        const k=i*4+j;
        assert.equal(bid.getX(k),pot.id);
        center.add(new THREE.Vector3().fromBufferAttribute(position,k).multiplyScalar(.25));
      }
      for(const axis of ['x','y','z'])near(center[axis],pot[axis],'misplaced contact');
    }
  }
  result.herbs=result.worldGroup.children.find(m=>m.material===ctx.MAT.townHerb);
  if(map!==0)assert.equal(result.rows.length,0);
  return result;
}
for(let map=1;map<=6;map++)run(map);

// Exercise the real r187 shader hooks, including the shadow pass and damage
// ownership. A clear-weather build must not install the rain shader.
function shaders(mesh,wet){
  const {material,customDepthMaterial:depth}=mesh;
  assert.equal(material,ctx.MAT.townHerb);
  assert.equal(depth,api.depth);
  assert.ok(mesh.castShadow&&mesh.receiveShadow&&material.vertexColors);
  function compile(mat,lib){
    assert.equal(mat.side,THREE.DoubleSide);
    assert.ok(ctx.SHARED_MATS.has(mat));
    const sh={...THREE.ShaderLib[lib],uniforms:{}};
    mat.onBeforeCompile(sh);
    assert.equal(sh.uniforms.leafClock,ctx.GRASS_T);
    assert.match(sh.vertexShader,/texture2D\(uBoxState/);
    assert.match(sh.vertexShader,/bladeLight=uv.x;[\s\S]*?leafClock[\s\S]*?transformed\+=uv.y\*twitch/);
    return sh;
  }
  const sun=compile(material,'standard'),shadow=compile(depth,'depth');
  assert.equal(sun.uniforms.uBoxState,shadow.uniforms.uBoxState);
  const motion=sh=>sh.vertexShader.match(/bladeLight=uv\.x;[\s\S]*?transformed\+=uv\.y[^;]*;/)[0];
  assert.equal(motion(sun),motion(shadow),'Leaves and shadows move apart');
  assert.match(sun.fragmentShader,/#define RE_Direct vergeDirect/);
  // The override must accept the same argument types and qualifiers as
  // the actual lighting chunk. Older releases passed a GeometricContext.
  const signature=(source,name)=>{
    const args=source.split('void '+name+'(')[1].split(')')[0];
    return args.split(',').map(s=>s.trim().split(/\s+/).slice(0,-1).join(' '));
  };
  assert.deepEqual(signature(sun.fragmentShader,'vergeDirect'),
    signature(THREE.ShaderChunk.lights_physical_pars_fragment,'RE_Direct_Physical'));
  assert.doesNotMatch(shadow.fragmentShader,/vergeDirect/);
  assert.ok(sun.uniforms.uWet);
  assert.equal(sun.fragmentShader.includes('uniform float uWet;'),wet);
  assert.equal(sun.fragmentShader.includes('texture2D(uShelter'),wet);
  return material.customProgramCacheKey();
}

// Native door centres use the same tangent convention as the wall cuts.
// Reserve an extra 10 cm either side and 90 cm in front of each threshold.
function entrances(room){
  const b=room.box;
  return room.doors.map(d=>{
    const nx=d.face[1]==='x',s=d.face[0]==='+'?1:-1,half=d.width*.5+.1;
    const x=b.cx+s*(nx?b.w*.5+.25:d.u),z=b.cz+s*(nx?-d.u:b.d*.5+.25);
    const dx=nx?.65:half,dz=nx?half:.65;
    return new THREE.Box3(new THREE.Vector3(x-dx,0,z-dz),new THREE.Vector3(x+dx,d.height,z+dz));
  });
}
function near(actual,expected,msg){
  if(!(Math.abs(actual-expected)<.000003))assert.fail(msg+' '+actual+' vs '+expected);
}
function checkLayout({herbs,rows,pots,insets,floorplan,boxes},expectedHerbs){
  const rooms=[...floorplan.rooms.values()],doors=rooms.flatMap(entrances);
  const walls=new Map(rooms.flatMap(r=>r.parts.filter(p=>p.role==='wall').map(p=>[p.i+1,p])));
  const beds=boxes.filter(b=>b.kind===10),planted=new Map(beds.map(b=>[b,new Set()]));
  const sources=new Map(),faces=new Set();
  const shrubs=rows.filter(row=>row.name==="gate");
  assert.equal(shrubs.length,8);
  assert.equal(pots.length,12);
  assert.equal(insets.length,1);
  assert.equal(new Set(pots.map(p=>p.id)).size,8);
  assert.equal(rows.length-shrubs.length,expectedHerbs+8);
  const genera=new Map();
  const g=herbs.geometry;
  const {position,normal,uv,bid,color}=g.attributes;
  assert.equal(rooms.length,22);
  assert.equal(beds.length,4);
  assert.ok(doors.length>=rooms.length);
  const tower=rooms.find(r=>r.id===24);
  const back=tower.parts.find(p=>p.face==='+z'&&p.role==='wall'&&!p.y0);
  const trained=rows.filter(row=>row.id===back.i+1&&row.name==='ivy');
  assert.equal(trained.length,4,'missing ivy from the tower trellis');
  assert.ok(trained.some(row=>row.y<.1)&&trained.some(row=>row.y>1.7),
    'growth must reach from the plinth to the top scroll');
  let vertices=0,indices=0,maxOut=0;
  for(const row of rows){
    const {base,name,id}=row,m=models.find(m=>m.name===name);
    const msg=name+' at '+row.x+', '+row.z;
    if(name.startsWith('rootcause_')){
      const fern=name.includes('fern'),reach=(fern?.35:.31)*row.scale;
      const bed=beds.find(b=>Math.abs(row.x-b.cx)<.517&&Math.abs(row.z-b.cz)<.517);
      assert(bed&&id===0&&base===vertices,msg+' bad planting');
      near(row.y,bed.h+.039,msg+' off the loam');
      assert(Math.abs(row.x-bed.cx)+reach<.65&&Math.abs(row.z-bed.cz)+reach<.65,msg+' past the lip');
      const k=bed.i+(fern?'fern':'tuft');
      assert(!genera.has(k),msg+' duplicate in a planter');
      genera.set(k,row.g);
      for(let i=0;i<row.g.attributes.position.count;i++){
        const j=vertices+i;
        near(uv.getY(j),row.g.userData.bladeWeight[i]*row.scale,msg+' wind');
        near(bid.getX(j),0,msg+' unexpectedly attached to a wall');
      }
      vertices+=row.g.attributes.position.count;indices+=row.g.index.count;
      continue;
    }
    if(name==='gate'){
      const group=pots.filter(p=>p.id===id),pot=group.find(p=>p.o.sy>.5);
      const wall=walls.get(id);
      assert.ok(pot&&wall,msg+' missing planter or support');
      const axis=wall.face[1],sign=wall.face[0]==='+'?1:-1;
      const plane=wall[axis+(sign>0?'1':'0')],across=axis==='x'?'z':'x';
      near(pot[across],row[across],msg+' off-centre pot');
      near(row[axis],plane,msg+' wrong mounting plane');
      assert.equal(base,vertices,msg);
      const bounds=new THREE.Box3(),v=new THREE.Vector3();
      if(row.y>0){
        const stone=insets[0];
        assert.equal(stone.id,id,msg+' unsupported market planter');
        stone.g.computeBoundingBox();
        const {min,max}=stone.g.boundingBox;
        near(stone.y+max.y,row.y,msg+' unsupported saucer');
        near(stone.y+min.y,0,msg+' floating step');
        assert.ok(row.y>.014&&max.z>.07&&max.x>.106,msg+' inadequate step');
        near(stone.x,pot.x,msg);
        near(stone.z,pot.z,msg);
      }
      for(const vessel of group){
        let minY=Infinity;
        for(let i=0;i<vessel.g.attributes.position.count;i++){
          v.fromBufferAttribute(vessel.g.attributes.position,i);
          const depth=sign*(vessel[axis]-plane)+v.z*vessel.o.sz;
          const y=vessel.y+v.y*vessel.o.sy;
          assert.ok(depth<.26 && depth>(y<.16?.086:.005),msg+' saucer clips stone or lane');
          assert.ok(Math.abs(vessel[across]-row[across])+Math.abs(v.x*vessel.o.sx)<.28,msg);
          minY=Math.min(y,minY);
          maxOut=Math.max(maxOut,depth);
        }
        near(minY,row.y,msg+' floating pot');
      }
      let sway=0;
      for(let i=base;i<base+row.g.attributes.position.count;i++){
        const gust=1.34*uv.getY(i);
        const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
        bounds.expandByPoint(v.set(x-gust,y-.23*gust,z-gust));
        bounds.expandByPoint(v.set(x+gust,y+.23*gust,z+gust));
        near(v.fromBufferAttribute(normal,i).length(),1,msg+' invalid normal');
        assert.equal(bid.getX(i),id,msg+' missing ownership');
        sway=Math.max(sway,gust);
      }
      const {min,max}=bounds;
      const out=sign*((sign>0?max:min)[axis]-plane);
      const limit=pot.o.sy<.8?.78:1.12;
      assert.ok(min[across]>row[across]-.28&&max[across]<row[across]+.28&&max.y<limit,
        msg+' covers casing or window sill');
      assert.ok(sign*((sign>0?min:max)[axis]-plane)>.01 && out<.26,
        msg+' clips wall or walking lane under wind');
      assert.ok(!doors.some(d=>d.intersectsBox(bounds)),msg+' covers an entry');
      assert.ok(min.y<=pot.y+pot.o.sy*.254 && min.y>=.09 && sway>.003,msg+' disconnected crown');
      maxOut=Math.max(out,maxOut);
      vertices+=row.g.attributes.position.count;indices+=row.g.index.count;
      continue;
    }
    assert.ok(m,msg);
    assert.equal(base,vertices,msg);
    // The sage crown is retessellated before batching. The independent
    // herbarium test checks it against the source stalks and flowers.
    const crown=name==='sage';
    const count=crown?9824:m.vertices,length=crown?37512:m.indices;
    if(!sources.has(name)){
      sources.set(name,row.g);
      assert.equal(row.g.index.count,length,msg);
      assert.equal(row.g.attributes.position.count,count,msg);
      row.g.computeBoundingBox();
      const {min,max}=row.g.boundingBox;
      [...min.toArray(),...max.toArray()].forEach((v,k)=>crown?assert(Math.abs(v-m.bounds[k])<.001,msg+' crown'):near(v,m.bounds[k],msg+' bounds'));
    }
    assert.equal(row.g,sources.get(name),'Repeated decode of '+name);
    for(let i=0;i<length;i++){
      const local=crown?row.g.index.getX(i):binary.readUInt16LE(m.offset+32+16*m.vertices+2*i);
      assert.ok(local<count&&g.index.getX(indices+i)===base+local,msg);
    }
    // Independent expected colours from the linear RGB+transmission trailer.
    const tail=m.offset+m.bytes-4*m.vertices;
    const tone=new THREE.Color(row.tone).convertSRGBToLinear().toArray();
    const local=row.g.attributes.position;
    const bounds=new THREE.Box3(),point=new THREE.Vector3();
    let maxSway=0,minSway=Infinity;
    for(let i=0;i<count;i++){
      const j=base+i,light=crown?row.g.attributes.uv.getX(i):binary[tail+4*i+3]/255;
      const t=Math.max(0,Math.min(1,local.getY(i)/m.bounds[4]));
      const shade=.44+.6*Math.sqrt(t);
      for(let c=0;c<3;c++)
        near(color.array[3*j+c],tone[c]*(crown?row.g.userData.roomRadiance[3*i+c]:shade*binary[tail+4*i+c]/255),msg);
      near(uv.getX(j),light,msg);
      const sway=uv.getY(j);
      assert.ok(sway>=0&&sway<=.022*light+1e-7,msg);
      minSway=Math.min(minSway,sway);maxSway=Math.max(maxSway,sway);
      near(point.fromBufferAttribute(normal,j).length(),1,msg);
      assert.equal(bid.getX(j),id,msg);
      // Conservative AABB at the full amplitude of both wind harmonics.
      const gust=1.34*sway,x=position.getX(j),y=position.getY(j),z=position.getZ(j);
      bounds.expandByPoint(point.set(x-gust,y-.23*gust,z-gust));
      bounds.expandByPoint(point.set(x+gust,y+.23*gust,z+gust));
    }
    assert.ok(maxSway>.0001&&minSway<.00001,msg+' unanchored or rigid');
    const {min,max}=bounds;
    assert.ok(!doors.some(d=>d.intersectsBox(bounds)),msg+' spills into an entry');
    if(m.placement==='ground'){
      assert.equal(id,0,msg);
      const bed=beds.find(b=>Math.abs(row.x-b.cx)<b.w/2-.083&&Math.abs(row.z-b.cz)<b.d/2-.083);
      assert.ok(bed,msg+' root outside soil');
      planted.get(bed).add(name);
      assert.ok(min.y>=bed.h&&min.x>=bed.x0-.05&&max.x<=bed.x1+.05&&
        min.z>=bed.z0-.05&&max.z<=bed.z1+.05,msg+' extends past planter lip');
    }else{
      const wall=walls.get(id);
      assert.ok(wall,msg+' missing wall owner');
      const axis=wall.face[1],sign=wall.face[0]==='+'?1:-1,tangent=axis==='x'?'z':'x';
      const plane=wall[axis+(sign>0?'1':'0')];
      faces.add(wall.face);
      near(axis==='x'?Math.sin(row.angle):Math.cos(row.angle),sign,msg+' facing');
      const root=sign*(row[axis]-plane),out=sign*((sign>0?max:min)[axis]-plane);
      assert.ok(root>=0&&root<=(name==='ivy'?.02:.071),msg+' floating above stone');
      assert.ok(min[tangent]>=wall[tangent+'0']&&max[tangent]<=wall[tangent+'1']&&
        min.y>=wall.y0&&max.y<=wall.h,msg+' exceeds support panel');
      // Inside the native player radius, even under the strongest gust.
      assert.ok(out>root&&out<.26,msg+' projects into a lane');
      maxOut=Math.max(maxOut,out);
    }
    vertices+=count;indices+=length;
  }
  assert.equal(g.index.count,indices);
  assert.equal(genera.size,8);
  assert.equal(new Set(genera.values()).size,6);
  for(const attr of [position,normal,uv,bid,color])assert.equal(attr.count,vertices);
  assert.equal(faces.size,4);
  assert.equal(sources.size,models.length);
  const flowers=new Set(models.filter(m=>m.placement==='ground').map(m=>m.name));
  for(const s of planted.values())assert.deepEqual(s,flowers);
  return (rows.length-shrubs.length)+' herbs, '+shrubs.length+' trees in '+pots.length+' pots, '+beds.length+' beds, '+doors.length+' doors clear, '+maxOut.toFixed(3)+
    ' m max projection, '+indices/3+' triangles';
}
function digest(mesh){
  const h=createHash('sha256');
  for(const attr of [...Object.values(mesh.geometry.attributes),mesh.geometry.index])h.update(attr.array);
  return h.digest('hex');
}

checkLayout(run(0,0,2),237);
const town=run(0),dry=town.herbs;
const result=checkLayout(town,223),key=shaders(dry,false);
run(1); // Return through another map with an active floorplan.
const rainy=run(0,1).herbs;
assert.equal(digest(rainy),digest(dry),'Plant batch changed across map/weather switch');
assert.notEqual(shaders(rainy,true),key,'Rain reused dry shader');
console.log('Vellara verge OK: '+result+', 1 foliage batch + 1 contact batch. Other 6 maps clear.');

// A control wall can grow the same small plants, but its display rack
// reserves the full height for real merchandise. Keep the scatter stable.
const plantJoint=vm.runInNewContext([
  part('function rng32(', '\n'), 'let grow;',
  section(verge,'  const gates={','  return {get depth()'),
  `(spans)=>{
    const samples=[];
    grow=(...entry)=>samples.push(entry);
    joint({nx:1,nz:0,yaw:0,openings:[],shopSpans:spans},{i:13,h:3},0,1.55);
    return samples;
  }`
].join('\n'),{fpoint:(f,u,z)=>[u,z],exposed:()=>true});
const open=plantJoint(),rack=plantJoint([[0,1.2]]);
assert(open.some(([name])=>name==='ivy'));
assert.deepEqual(rack,open.filter(([name])=>name!=='ivy'));
assert.deepEqual(plantJoint([[4,.5]]),open);
