// node tools/studio/silex/check.cjs /path/to/silex
// Offline comparison of a Silex drawing with Classic's actual open copper mesh.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const THREE=require('../../three-classic.cjs');

function gameOutlet(){
  const source=name=>fs.readFileSync(path.join(__dirname,'../../../src/environment',name+'.js'),'utf8');
  const piazza=source('piazza'),start=piazza.indexOf('function vellaraOutlet(');
  assert(start>=0,'Missing runtime outlet');
  // Stop at the local geometry callback. Exercise the four stream profiles
  // without setting up materials, a scene, wall owners or a GL context.
  return new Function('THREE',[
    piazza.slice(start),source('vellara-rills'),
    `const MAT={vellaraTrickle:{}},BK={vellaraTrickle:{}},Batch={omit:false};
     const FerroOwners={grounded(){}},fpoint=(f,u,z)=>[u,z],streams=[];
     let shoe;
     function fput(key,g){
       if(key==='metal')shoe=g;
       if(key==='vellaraTrickle'&&g.type==='TubeGeometry')streams.push(g.parameters);
     }
     for(const [room,nx,nz,u] of [[4,1,0,4.8],[5,0,1,-3.3],[14,-1,0,-3.8],[13,0,-1,4.3]]){
       const f={nx,nz,cx:0,cz:0};
       vellaraRills.place(room,f,u,0,vellaraOutlet(f,u));
     }
     return {shoe,streams};`
  ].join('\n'))(THREE);
}

function verify(obj){
  const {shoe,streams}=gameOutlet(),points=[],triangles=[];
  for(const line of obj.split(/\r?\n/)){
    if(line.startsWith('v '))points.push(new THREE.Vector3(...line.slice(2).split(/\s+/).map(Number)));
    if(line.startsWith('f ')){
      const quad=line.slice(2).split(/\s+/).map(pair=>Number(pair.split('/')[0])-1);
      assert.equal(quad.length,4,'unexpected cap or non-quad');
      const [a,b,c,d]=quad;
      triangles.push(a,b,d,b,c,d);
    }
  }
  assert.equal(points.length,540);
  assert.equal(shoe.attributes.position.count,points.length);
  assert.deepEqual([...shoe.index.array],triangles,'grid winding, seam or lip changed');
  const at=new THREE.Vector3();
  let worst=0;
  for(const [i,v] of points.entries()){
    worst=Math.max(worst,v.distanceTo(at.fromBufferAttribute(shoe.attributes.position,i)));
  }
  // OBJ coordinates use six decimal places in metres. Allow one micrometre
  // for rounding all three components and the game's Float32 conversion.
  assert(worst<=1e-6,'Silex / Classic mismatch of '+worst+' m');
  const size=new THREE.Box3().setFromPoints(points).getSize(at);
  assert.deepEqual(size.toArray().map(m=>Math.round(m*1000)),[122,239,267]);

  // At the final straight station the inner return is 54 mm in radius.
  // The lowest inside vertex is 5 mm below the water axis in the lip plane.
  const lip=points[15*20+15];
  assert.equal(streams.length,4,'missing native drain');
  for(const {path:curve,radius} of streams){
    const gap=curve.getPoint(0).distanceTo(lip);
    assert(Math.abs(gap-.005)<1e-6&&radius>gap,'water no longer meets the roll');
  }
  console.log('Old Town outlet, 540 vertices, 4 streams, maximum deviation',
    (worst*1e6).toFixed(3),'µm');
}

const exe=process.argv[2]?path.resolve(process.argv[2]):'silex';
const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'salvo-outlet-'));
try{
  const run=(...args)=>execFileSync(exe,args,{cwd,encoding:'utf8'}).trim();
  assert.equal(run('--version'),'silex 0.6.1','Use the pinned Silex release');
  const recipe=path.join(__dirname,'outlet.slx');
  run('run',recipe);
  const stats=JSON.parse(run('inspect','outlet.obj'));
  // A coupling has two open twenty-sided rims. Capping it would obstruct
  // the bore. Inspect the individual counters instead of requiring ok=true.
  assert.equal(stats.watertight,false);
  assert.equal(stats.boundary_edges,40);
  assert.equal(stats.shells,1);
  for(const k of ['nonmanifold_edges','nan_verts','degenerate_faces'])assert.equal(stats[k],0,k);
  verify(fs.readFileSync(path.join(cwd,'outlet.obj'),'utf8'));
  run('draw',recipe,'outlet.svg');
  assert(fs.readFileSync(path.join(cwd,'outlet.svg')).equals(fs.readFileSync(path.join(__dirname,'outlet.svg'))),
    'regenerate outlet.svg with the pinned Silex CLI');
}finally{
  fs.rmSync(cwd,{recursive:true,force:true});
}
