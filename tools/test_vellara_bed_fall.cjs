// A released bed retains its authored open underside while the complete
// collision envelope still sweeps the room below. No WebGL context needed.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const game=read('game.js');
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const context=vm.createContext({THREE,TextEncoder,TextDecoder,performance,console});
const R=vm.runInContext(read('vendor/rapier.js')+'\nSALVO_RAPIER',context);
const {build,cutters,rubble}=vm.runInContext([
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  ...['vellara-bedstead','vellara-linen','fracture-skin','rubble'].map(name=>read('environment/'+name+'.js')),
  `({cutters:SalvoFractureSkin,rubble:SalvoRubble,build(part,seed){
    CUR_BID=part.i+1;
    const group=new THREE.Group(),f=face('-z',0,-1,0,1,1.44);
    BK={};
    for(const key of ['metal','wood','plain','valeTimber','vellaraDuck','vellaraBedspread'])BK[key]=new Batch();
    vellaraBedstead(f,0,part.y0,1.44,2,seed);
    vellaraBedLinen(f,0,part.y0,1.44,2,seed);
    for(const [key,batch] of Object.entries(BK))if(batch.count)
      group.add(batch.mesh(new THREE.MeshStandardMaterial({name:key})));
    return group;
  }})`
].join('\n'),context);

function check(seed,heavy){
  const part={role:'bed',i:695,x0:-.79,x1:.79,y0:3.1,h:3.67,z0:-1.08,z1:1.06};
  const group=build(part,seed),cut=cutters.create(group,0);
  const scene=new THREE.Scene(),world=new R.World({x:0,y:heavy?-16.5:-9.81,z:0});
  world.createCollider(R.ColliderDesc.cuboid(8,.5,8).setTranslation(0,-.5,0));
  let swept=false,disposed=false;
  const falling=rubble.create(R,world,scene,{map:0,heavy,cut,
    sweep(a,b){if(a.y0>1.6&&b.y0<=1.6)swept=true;}
  });
  try{
    assert.equal(falling.spawn(part,{x:0,y:3.1,z:0},seed,'wood'),1);
    const body=scene.getObjectByName('Detached cladding '+part.i);
    assert(body?.userData.completeSkin&&body.castShadow);
    assert.equal(body.scale.lengthSq(),3);
    assert.equal(body.geometry.attributes.position.count,
      group.children.reduce((sum,m)=>sum+m.geometry.index.count,0),'Missing frame or cloth');
    body.geometry.addEventListener('dispose',()=>{disposed=true;});
    const core=scene.getObjectByName('Falling structure / wood');
    for(let tick=0;tick<120&&falling.stats().active;tick++){
      assert.equal(core.count,0,'Solid filler visible through the legs');
      assert.equal(world.bodies.len(),1);
      falling.beforeStep();world.step();falling.afterStep();
    }
    assert(swept&&disposed&&!body.parent);
    assert.equal(world.bodies.len(),0);
  }finally{
    falling.dispose();world.free();
  }
}
(async()=>{
  await R.init();
  for(const seed of [8,9])for(const heavy of [true,false])check(seed,heavy);
  console.log('Both bed frames retain their full skin, shadow and collision sweep without a solid filler.');
})().catch(err=>{console.error(err);process.exitCode=1;});
