// Compare the raised-bed sage against the shipped WeedsJS mesh and
// verify the replacement crown from the production planter callback.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f));
const env=name=>read('environment/'+name+'.js').toString();
const binary=read('assets/props/vellara/plants.bin');
const sage=JSON.parse(read('assets/props/vellara/plants.json')).models.find(m=>m.name==='sage');
const plant=read('game.js').toString().match(/^function rng32\(.+$/m)[0];
const rows=[];
let calls=0;
const api=vm.runInNewContext([env('props'),env('verge'),env('vellara-herbarium'),plant,
  '({readPropGeometry,bed:townVerge.bed,sources:propSources})'].join('\n'),{
  THREE,MAT:{townHerb:{}},BK:{townHerb:{}},vellaraFronds(){},
  put:(key,geo,...pose)=>rows.push({key,geo,pose}),
  assetBytes(token){
    assert.equal(token,'@@SALVO_ASSET:assets/props/vellara/plants.bin@@');
    calls++;
    return binary;
  }
});
for(let i=0;i<4;i++)api.bed({i,cx:0,cz:0,h:.7});
assert.equal(calls,1,'each planter decoded another copy');
const g=api.sources.get('verge_sage');
assert.equal(rows.filter(r=>r.geo===g&&r.key==='townHerb').length,12);
assert.equal(api.sources.size,7);
const {position:p,normal:n,uv}=g.attributes,tint=g.userData.roomRadiance;
assert.equal(tint.length,3*p.count);
assert.equal(p.count,9824);
assert.equal(g.index.count,37512);

const end=sage.offset+sage.bytes-4*sage.vertices;
const raw=api.readPropGeometry(binary.subarray(sage.offset,end));
const A=raw.attributes,V=THREE.Vector3;
const mapped=new Map();
function close(a,b,t=1e-6){assert(Math.abs(a-b)<t,a+' differs from '+b);}
// Preserve every authored lower stalk, including the exact
// index winding and all source vertex channels after the ordinary decode.
for(let i=0;i<sage.vertices;i++){
  const y=A.position.getY(i),w=binary[end+4*i+3];
  if(w!==97)continue;
  const j=mapped.size;
  mapped.set(i,j);
  for(const attr of ['position','normal']){
    const a=new V().fromBufferAttribute(A[attr],i);
    const b=new V().fromBufferAttribute(g.attributes[attr],j);
    assert(a.equals(b));
  }
  const t=Math.max(0,y/sage.bounds[4]);
  close(uv.getX(j),w/255);
  close(uv.getY(j),.022*t*t*w/255);
  for(let k=0;k<3;k++)
    close(tint[3*j+k],(.44+.6*Math.sqrt(t))*binary[end+4*i+k]/255);
}
assert.equal(mapped.size,54);
let at=0;
for(const i of raw.index.array)if(mapped.has(i))assert.equal(g.index.getX(at++),mapped.get(i));
assert.equal(at,6*12*3);

const bladesEnd=mapped.size+8*22*7;
const touched=new Set();
for(let i=at;i<g.index.count;i+=3){
  const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
  for(const v of ids){
    assert(v>=mapped.size&&v<p.count);
    touched.add(v);
  }
  const [a,b,c]=ids.map(v=>new V().fromBufferAttribute(p,v));
  const face=b.sub(a).cross(c.sub(a));
  assert(face.length()>1e-9,'degenerate flower or leaf');
  const normals=ids.reduce((s,v)=>s.add(new V().fromBufferAttribute(n,v)),new V());
  if(ids[0]<bladesEnd)assert(face.dot(normals)>0,'reversed leaf fold');
}
assert.equal(touched.size,p.count-mapped.size,'unused blade or rib vertices');
for(let i=mapped.size;i<p.count;i++){
  close(new V().fromBufferAttribute(n,i).length(),1);
  const light=uv.getX(i),y=p.getY(i);
  if(i<bladesEnd){
    assert(Math.abs(light-184/255)<1e-6||Math.abs(light-194/255)<1e-6);
    close(uv.getY(i),.022*light*(y/sage.bounds[4])**2);
  }else{
    assert(light>=.38-1e-6&&light<.9&&uv.getY(i)>0&&uv.getY(i)<=light*.022+1e-7);
  }
  assert(y-.23*1.34*uv.getY(i)>=0,'gust drives leaf through soil');
  for(let j=i*3;j<i*3+3;j++)assert(tint[j]>0&&tint[j]<1);
}

for(let blade=0;blade<8;blade++){
  const start=mapped.size+blade*22*7;
  const point=(row,col)=>new V().fromBufferAttribute(p,start+row*7+col);
  const width=row=>point(row,0).distanceTo(point(row,6));
  const arch=point(11,3);
  assert(arch.y>.14&&Math.max(width(10),width(11),width(12))>.035);
  assert(width(21)<.003&&width(1)<.003,'blunt leaf ends');
  for(let col=0;col<7;col++){
    const foot=point(0,col);
    assert(foot.y===0&&foot.length()<.012,'petiole above soil or outside crown');
    assert.equal(uv.getY(start+col),0,'sliding petiole');
  }
  for(let row=2;row<=20;row++){
    const rib=point(row,3);
    const up=rib.clone().sub(point(row-1,3)).normalize();
    const down=point(row+1,3).sub(rib).normalize();
    assert(up.dot(down)>.88,'visible angular break in midrib');
    const i=start+row*7;
    assert(tint[3*(i+3)+1]>1.15*tint[3*(i+2)+1],'lost pale midrib');
  }
}
// The flower heads have a real top and lip. Preserve the original wind
// and plant dimensions. Catch doubled, detached or upside-down caps.
const tips=Array.from(mapped.keys()).filter((_,i)=>i%9===8).map(i=>i+3);
const heads=[];
for(let i=bladesEnd;i<p.count;i++)if(Math.abs(tint[i*3+2]-.74)<1e-6)heads.push(i);
assert.equal(heads.length,6);
const heights=new Set();
for(const [j,center] of heads.entries()){
  const oldTip=tips[j],o=new V().fromBufferAttribute(A.position,oldTip);
  const v=new V().fromBufferAttribute(p,center);
  if(j===0)assert(v.equals(o));
  else assert(v.y<o.y-.008 && o.distanceTo(v)<.081);
  heights.add(v.y);
  const weight=.022*binary[end+oldTip*4+3]/255*(v.y/sage.bounds[4])**2;
  for(let k=0;k<=48;k++){
    const i=center+k;
    close(uv.getY(i),weight);
    if(k<=16)assert(n.getY(i)>.7,'terminal petals turn under');
    const radius=v.distanceTo(new V().fromBufferAttribute(p,i));
    if(k>0&&k<=16)close(radius,.007);
    if(k>16&&k<=32)assert(radius>.007&&radius<.012);
  }
}
assert.equal(heights.size,6);
console.log('Old Town sage passed for 12 crowns, 96 curved leaves, wind and 72 flower spikes.');
