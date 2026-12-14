// Run both builders in the same Classic batches, independently of room placement.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('./three-classic.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const game=read('game.js');
const section=(a,b)=>game.slice(game.indexOf(a),game.indexOf(b,game.indexOf(a)));
const build=vm.runInNewContext([
  section('const COLC =','const SUN ='),section('const DUMMY =','const FLOWERS ='),
  read('environment/vellara-bedstead.js'),read('environment/vellara-linen.js'),
  `(function(width,length,seed,side,owner){
    BK={};
    for(const k of ['metal','wood','plain','valeTimber','vellaraDuck','vellaraBedspread'])BK[k]=new Batch();
    const f=facesOf({x0:-12,x1:-7,z0:21,z1:27})[side];
    RND=rng32(97);
    CUR_BID=owner;
    vellaraBedstead(f,1,3.2,width,length,seed);
    const frame=Object.fromEntries(Object.entries(BK).map(([k,b])=>[k,b.count]));
    vellaraBedLinen(f,1,3.2,width,length,seed);
    return {f,BK,frame,untouched:CUR_BID===owner&&RND()===rng32(97)()};
  })`
].join('\n'),{THREE});

function review(width,length,seed,side){
  const owner=101+side,eps=1e-5,half=width/2;
  const {f,BK,frame,untouched}=build(width,length,seed,side,owner);
  assert(untouched,'Bed changed the room owner or dressing stream');
  const feet=new Set(),drops=new Set(),pillows=new Set();
  let deck=0,underside=Infinity,top=1,crown;
  for(const [key,b] of Object.entries(BK)){
    if(!b.count)continue;
    const g=b.mesh(new THREE.MeshStandardMaterial()).geometry;
    const {position:p,normal:n,uv,bid}=g.attributes;
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),key);
    assert(g.index.array.every(j=>j<p.count),key+' invalid index');
    for(let i=0;i<p.count;i++){
      assert.equal(bid.getX(i),owner,key+' left its native part');
      assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<eps,key+' bad normal');
      const dx=p.getX(i)-f.cx,dz=p.getZ(i)-f.cz;
      const x=dx*f.tx+dz*f.tz-1,y=p.getY(i)-3.2,z=dx*f.nx+dz*f.nz;
      assert(Math.abs(x)<half+.07+eps&&z>=-.08-eps&&z<=length+.06+eps&&y>=-eps&&y<=1.13,key+' out of bounds');
      if(i<frame[key]){
        if(y<eps)feet.add((x<0?'L':'R')+(z<length/2?'H':'F'));
        if(z>eps)deck=Math.max(deck,y);
        if(y>top){top=y;crown=key;}
      }else{
        assert(z>=-eps&&y>.08&&y<.8,key+' intersects the headboard or floor');
        if(Math.abs(x)<half-.04)underside=Math.min(underside,y);
        if(key==='vellaraDuck'){
          assert(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>.225&&uv.getY(i)<1,'Luggage print on sheets');
          if(z<.48&&y>.64)pillows.add(Math.sign(x));
        }
        if(key==='vellaraBedspread'&&Math.abs(x)>half&&y<.34)drops.add(Math.sign(x));
      }
    }
  }
  assert.equal(feet.size,4);
  assert.equal(crown,seed&1?'metal':'valeTimber');
  assert(Math.abs(deck-.335)<eps&&Math.abs(underside-deck)<eps,'Mattress detached from slats');
  assert.equal(drops.size,2,'Missing side drape');
  assert(pillows.has(-1)&&pillows.has(1),'Missing pillow volume');
  return BK.vellaraDuck.count;
}
for(let side=0;side<4;side++){
  const single=review(.92,1.95,side,side);
  const double=review(1.44,2.04,side+1,side);
  assert(double>single,'Double bed lacks the second pillow');
}
console.log('Vellara bedsteads and linen passed both frame styles and mattress sizes on all four walls.');
