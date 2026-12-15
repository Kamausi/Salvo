// node tools/test_vellara_citrus.cjs
// Change only the sunlight or an occluder around the same seeded plant.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const game=read('game.js'),verge=read('environment/verge.js');
const part=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const {build,gates,sun}=new Function('THREE',[
  part('const COLC =','const SUN ='),part('function rng32(', '\n'),
  part('function face(', 'const FLOWERS ='),part('const THEMES =','const SHARED_MATS'),
  verge.slice(verge.indexOf('const gates={'),verge.indexOf('function joint(')),
  read('environment/vellara-fern.js'),read('environment/vellara-citrus.js'),
  `const MAT={saucerShade:{}},BK={saucerShade:{}},sun=THEMES[0].sun;
   let SOLIDS,trees;
   function put(key,g){if(key==='townHerb')trees.push(g);}
   function build([id,u,height,fruit,base=0,side=0],solids=[],axis=sun){
     const s=id[0]==='+'?1:-1;
     SOLIDS=solids;trees=[];THEMES[0].sun=axis;
     vellaraCitrus(face(id,0,0,id[1]==='x'?s:0,id[1]==='z'?s:0,8),u,height,fruit,'townHerb',base,side);
     if(trees.length!==1)throw Error('split crown batch');
     return trees[0];
   }
   return {build,gates,sun};`
].join('\n'))(THREE);

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const V=THREE.Vector3;
assert(verge.includes('sin(wave)+.34*sin(2.4*wave+position.y*13.)'),'review verge harmonics');
function attachments(g,face){
  const {position:p,uv}=g.attributes;
  // The exposed petiole has transmission .14. A blade comprises its root,
  // three triples (edges and vein), and its tip. Each twig has two rings.
  const petiole=i=>i<p.count&&Math.abs(uv.getX(i)-.14)<1e-6;
  const point=new V(),root=new V(),axis=new V(),gust=Math.hypot(.83,.23,.57);
  // Sum complex coefficients at both frequencies. A translation changes
  // only their shared phase, but each wall rotates the breeze differently.
  const sign=face[0]==='+'?1:-1;
  function harmonics(i){
    const x=p.getX(i),z=p.getZ(i);
    const a=sign*(face[1]==='x'?1.35*z+.48*x:1.35*x-.48*z),b=2.4*a+13*p.getY(i);
    return new THREE.Vector4(Math.sin(a),Math.cos(a),.34*Math.sin(b),.34*Math.cos(b))
      .multiplyScalar(uv.getY(i));
  }
  let count=0;
  for(let i=0;i<p.count;){
    if(!petiole(i)){i++;continue;}
    const start=i-10;
    let leaves=0;
    while(petiole(i+leaves*11))leaves++;
    assert(leaves===5||leaves===8,'unrecognised shoot topology');
    for(let j=0;j<leaves;j++,i+=11){
      const t=leaves===8?(j+.4)/8:.31+.17*j;
      near(uv.getX(i+10),.86);
      axis.set(0,0,0);
      const error=harmonics(i);
      let weight=0;
      for(let k=0;k<10;k++){
        const fraction=(k%2?t:1-t)/5;
        axis.addScaledVector(point.fromBufferAttribute(p,start+k),fraction);
        error.addScaledVector(harmonics(start+k),-fraction);
        weight+=fraction*uv.getY(start+k);
      }
      near(uv.getY(i),weight);
      near(root.fromBufferAttribute(p,i).distanceTo(axis),0);
      // Bound the mismatch for every animation time, relative to the
      // inscribed radius of this pentagonal branch at the same fraction.
      const radius=(leaves===8?.003-.0017*t:.0016-.0008*t)*Math.cos(Math.PI/5);
      const drift=gust*(Math.hypot(error.x,error.y)+Math.hypot(error.z,error.w));
      assert(drift<.5*radius,'gust can detach a petiole');
      count++;
    }
  }
  return count;
}

let total=0;
for(const entry of Object.values(gates).flat()){
  const leaves=attachments(build(entry),entry[0]);
  assert.equal(leaves,(entry[2]>.8?22:17)*16+(entry[5]?80:0));
  total+=leaves;
}

const sample=gates[11].find(p=>p[0]==='+z');
const blocker={x0:-3,x1:3,y0:0,h:4,z0:1,z1:2};
const lit=build(sample),dark=build(sample,[blocker]);
const partial=build(sample,[{...blocker,h:1.8}]);
function same(a,b){
  assert.deepEqual(a.index.array,b.index.array);
  for(const key of ['position','normal','uv'])assert.deepEqual(a.attributes[key].array,b.attributes[key].array);
  assert.deepEqual(a.userData.roomRadiance,b.userData.roomRadiance);
}
same(dark,build(sample,[],[sun[0],sun[1],-sun[2]]));
same(lit,build(sample,[{...blocker,z0:-2,z1:-1}]));
same(lit,build(sample));
assert.deepEqual(lit.index.array,dark.index.array);
const p=lit.attributes.position,q=dark.attributes.position;
const uv=lit.attributes.uv,other=dark.attributes.uv;
let curled=0,half=0,amber=0,flex=0;
for(let i=0;i<p.count;i++){
  near(uv.getX(i),other.getX(i));
  // All non-leaf vertices, including the fruit and the roots, stay put.
  if(uv.getX(i)<.2){
    for(let k=3*i;k<3*i+3;k++)near(p.array[k],q.array[k]);
    near(uv.getY(i),other.getY(i));
  }
  if(Math.abs(uv.getX(i)-.86)>1e-6)continue;
  const drop=q.getY(i)-p.getY(i),extra=uv.getY(i)-other.getY(i);
  assert(drop>=0&&drop<.017&&Math.abs(extra)<.0008,'excessive tip movement');
  if(drop>.001)curled++;
  if(q.getY(i)-partial.attributes.position.getY(i)>.001)half++;
  if(lit.userData.roomRadiance[3*i]-dark.userData.roomRadiance[3*i]>.02)amber++;
  if(extra>.0001)flex++;
}
assert(curled>180&&half>50&&half<curled-50,'horizon does not mask the lower branches');
assert(amber>25&&amber<curled/2&&flex>80,'missing or excessive tip variation');
console.log('Old Town citrus checked',total,'leaf attachments, curled tips in full and partial sun',curled,half);
