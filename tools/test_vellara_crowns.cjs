// Headless canopy review. node tools/test_vellara_crowns.cjs [--sheet crowns.svg]
// EX3D Tree Lab's plan and elevation views and TreeGen's moving foliage
// comparisons informed this check. All geometry comes from the Classic map.
// https://github.com/EX3D/treelab/tree/0c6a77de2b6fe72158827e05e87085937fb5b24e
// https://github.com/SamG-Coder/ProcThreeTree/tree/v2.15.0
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto'),{inflateSync}=require('node:zlib');
const THREE=require('./three-classic.cjs'),V=THREE.Vector3;
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name));
const game=read('game.js').toString(),lines=game.split('\n');
const env=name=>read('environment/'+name+'.js').toString();
const sim=new WebAssembly.Instance(new WebAssembly.Module(read('assets/sim.wasm'))).exports;
sim.sim_set_map(0);sim.sim_set_mode(0);sim.sim_init(17075,0,1,1,0);
const boxes=new Float32Array(sim.memory.buffer,sim.sim_boxes(),7*sim.sim_box_count());
const beds=[];
for(let i=0;i<boxes.length;i+=7){
  const [x0,,z0,x1,h,z1,kind]=boxes.subarray(i,i+7);
  if(kind===10)beds.push({i:i/7,cx:(x0+x1)/2,cz:(z0+z1)/2,h,w:x1-x0,d:z1-z0});
}
assert.equal(beds.length,4);

// Store a low-resolution silhouette of the shipped plane leaf so offline
// checks need no WebP decoder. Regenerate when the painted cutout changes.
// Python + Pillow:
// a=Image.open('src/assets/foliage/plane.webp').getchannel('A').resize((64,64),Image.Resampling.BOX)
// print(base64.b64encode(zlib.compress(bytes(int(v>=.36*255) for v in a.getdata()),9)).decode())
assert.equal(createHash('sha256').update(read('assets/foliage/plane.webp')).digest('hex'),
  '2fecd32f3e3b53fdcd2c26182e85b0c755d98db16d493d036cf44fc08e73a2d6','refresh plane leaf mask');
const leaf=inflateSync(Buffer.from('eNrll9sSgCAIRNn//+mmHspR0s3V6MJTY5wNDRkwm2uI5QFE8hjAQ6MFAZHHYQE8MJDvkJB4lKbyUHlWYfVT+BP4q7yzTPPb0v4KNI+0NhUuVRypg3/TarwXUO4G2hrnzeH9Air/lPhNxO2n8Y/agLr9PgWuZpG8ibiJuN38ef3448tHo9zzIYTf34D81/LnUtvAdxLev3Wl6ZbZSdLqrOZ2GsIwgexZ4V84vs63BbW+CCk=','base64'));
assert.equal(leaf.length,64*64);

// Replay only the opaque ellipses on the actual atlas's first tile.
// This conservative proxy ignores fine twigs, glints and edge antialiasing.
// It can catch a bald centre that a sum of card areas would miss.
const tile=new Uint8Array(256*256);
function atlas(w,h,paint){
  // groveSurfaces draws bark and leaves from the same seeded stream.
  if(w===128&&h===256&&!MAT.groveLeaf)
    paint({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}},w,h);
  if(w===512&&h===512&&!MAT.groveLeaf){
    const ctx={
      save(){},restore(){},beginPath(){},rect(){},clip(){},moveTo(){},
      quadraticCurveTo(){},stroke(){},fill(){},translate(x,y){this.active=!x&&!y;},
      ellipse(cx,cy,rx,ry,a){
        if(!this.active||this.fillStyle==='#fffdd738')return;
        const r=Math.max(rx,ry),c=Math.cos(a),s=Math.sin(a);
        for(let y=Math.max(4,Math.floor(cy-r));y<=Math.min(251,cy+r);y++)
          for(let x=Math.max(4,Math.floor(cx-r));x<=Math.min(251,cx+r);x++){
            const u=x+.5-cx,v=y+.5-cy;
            if(((u*c+v*s)/rx)**2+((v*c-u*s)/ry)**2<1)tile[256*y+x]=1;
          }
      }
    };
    paint(ctx,w,h);
  }
  return new THREE.Texture({width:w,height:h});
}

const BK={},MAT={},GRASS_T={value:0};
const build=vm.runInNewContext([
  ...['function rng32(','const hash3 =','const smooth =','const rgba ='].map(x=>lines.find(l=>l.startsWith(x))),
  game.slice(game.indexOf('function box(mat,'),game.indexOf('function seg(mat,')),
  env('riviera'),env('piazza'),
  // Match the production state on reaching box 38, as in test_vellara_trees.
  'const RND=rng32(7);for(let n=0;n<2545;n++)RND();',
  'piazzaTreeSurfaces();vellaraTreeBed=()=>{};planter'
].join('\n'),{
  THREE,BK,MAT,GRASS_T,MAPID:0,SHARED_MATS:new Set(),SHARED_TEX:new Set(),Batch:class{},
  _v:new V(),DUMMY:new THREE.Object3D(),canvasTex:atlas,std:o=>new THREE.MeshStandardMaterial(o),
  reliefMaps:t=>({n:t.clone(),r:t.clone()}),freightMaterial(){},townVerge:{bed(){}},
  loadSurfaceTexture:()=>new THREE.Texture()
});
assert(tile.some(Boolean),'empty crown atlas');
assert.equal(MAT.piazzaCrown.alphaTest,.39);
assert.equal(MAT.piazzaLeaf.alphaTest,.36);
// Keep the CPU projection coupled to the live wind model.
const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'',uniforms:{}};
MAT.piazzaLeaf.onBeforeCompile(shader);
assert.equal(shader.uniforms.vellaraTime,GRASS_T);
for(const term of ['dot(position.xz,vec2(1.35,-.48))-vellaraTime*2.7',
  'sin(phase)+.53*sin(phase*2.6+position.y*11.)','normal*(.009*uv.y*uv.y*flutter)'])
  assert(shader.vertexShader.replace(/\s/g,'').includes(term),'update crown wind projection');

function canopy(b){
  const foliage=[],wood=[],soil=new THREE.Box3();
  BK.piazzaEarth={add(g,m){soil.setFromBufferAttribute(g.attributes.position).applyMatrix4(m);}};
  BK.vellaraStone={add(){}};
  for(const name of ['piazzaBark','groveLeaf','piazzaLeaf']){
    BK[name]={add(g,m){
      const {position:p,normal:n,uv}=g.attributes;
      // Ignore the low ground-cover sprays emitted after the actual tree.
      if(name==='groveLeaf'&&m.elements[13]<b.h+1)return;
      const transform=new THREE.Matrix3().getNormalMatrix(m);
      const points=Array.from({length:p.count},(_,i)=>{
        const pt=new V().fromBufferAttribute(p,i).applyMatrix4(m);
        const axis=new V().fromBufferAttribute(n,i).applyNormalMatrix(transform);
        const u=uv.getX(i),v=uv.getY(i);
        if(name==='groveLeaf')
          assert(u>=0&&u<.5&&v>.5&&v<=1,'inner crown moved off the first atlas tile');
        return {pt,axis,u,v};
      });
      if(name==='piazzaBark')wood.push(points);
      else foliage.push({points,indices:g.index.array,blade:name==='piazzaLeaf'});
    }};
  }
  build(b);
  assert(!soil.isEmpty(),'missing planting surface');
  const roots=wood.filter(row=>row.some(v=>v.pt.y<=soil.max.y)&&row.some(v=>v.pt.y>soil.max.y));
  assert.equal(roots.length,7,'trunk and six spreading roots must meet soil at bed '+b.i);
  // The lower rings can be embedded below the thin topsoil surface.
  // Only their horizontal extent must remain inside the planter.
  for(const row of roots)for(const {pt} of row)
    if(pt.y<=soil.max.y)assert(pt.x>=soil.min.x&&pt.x<=soil.max.x&&pt.z>=soil.min.z&&
      pt.z<=soil.max.z,'exposed root outside soil at bed '+b.i);
  return foliage;
}

// Project at eye height onto the plane through the crown centre. A cell is
// occupied if any opaque fragment covers its centre. No depth sorting needed.
const size=160,span=6.4,scale=size/span,middle=size/2;
function raster(foliage,b,view,time){
  const mask=new Uint8Array(size*size),sign=Math.sign(b.cz);
  const aim=new V(b.cx,b.h+3.16,b.cz);
  const eye=view==='alley'?new V(b.cx,1.62,sign*7.02):
    view==='arcade'?new V(b.cx,1.62,0):new V(0,1.62,b.cz);
  const axis=aim.clone().sub(eye),distance=axis.length();
  axis.normalize();
  const right=axis.clone().cross(new V(0,1,0)).normalize(),up=right.clone().cross(axis);
  const delta=new V();
  for(const {points,indices,blade} of foliage){
    const verts=points.map(({pt,axis:normal,u,v})=>{
      delta.copy(pt);
      if(blade){
        const phase=1.35*pt.x-.48*pt.z-time*2.7;
        const flutter=Math.sin(phase)+.53*Math.sin(phase*2.6+pt.y*11);
        delta.addScaledVector(normal,.009*v*v*flutter);
      }
      delta.sub(aim);
      const plan=view==='plan',factor=plan?scale:scale*distance/(distance+delta.dot(axis));
      assert(factor>0&&Number.isFinite(factor),'canopy behind camera');
      return {x:middle+(plan?delta.x:delta.dot(right))*factor,
        y:middle+(plan?delta.z:-delta.dot(up))*factor,u,v,w:factor};
    });
    for(let i=0;i<indices.length;i+=3){
      const a=verts[indices[i]],c=verts[indices[i+1]],d=verts[indices[i+2]];
      const left=Math.max(0,Math.ceil(Math.min(a.x,c.x,d.x)-.5));
      const top=Math.max(0,Math.ceil(Math.min(a.y,c.y,d.y)-.5));
      const limitX=Math.min(size-1,Math.max(a.x,c.x,d.x)-.5);
      const limitY=Math.min(size-1,Math.max(a.y,c.y,d.y)-.5);
      const cx=c.x-a.x,cy=c.y-a.y,dx=d.x-a.x,dy=d.y-a.y,det=cx*dy-cy*dx;
      if(Math.abs(det)<1e-8)continue;
      for(let y=top;y<=limitY;y++)for(let x=left;x<=limitX;x++){
        const ax=x+.5-a.x,ay=y+.5-a.y;
        const s=(ax*dy-ay*dx)/det,t=(ay*cx-ax*cy)/det;
        if(s<0||t<0||s+t>1)continue;
        const wa=(1-s-t)*a.w,wc=s*c.w,wd=t*d.w,total=wa+wc+wd;
        const u=(wa*a.u+wc*c.u+wd*d.u)/total,v=(wa*a.v+wc*c.v+wd*d.v)/total;
        const n=blade?64:512,limit=blade?63:255;
        const px=Math.min(limit,Math.floor(u*n)),py=Math.min(limit,Math.floor((1-v)*n));
        if((blade?leaf:tile)[py*(limit+1)+px])mask[y*size+x]|=blade?2:1;
      }
    }
  }
  return mask;
}

function score(mask){
  let area=0,core=0,slots=0,fringe=0;
  const portions=[0,0,0,0];
  for(let j=0;j<mask.length;j++){
    const x=j%size-middle+.5,y=(j/size|0)-middle+.5;
    if(x*x+y*y<scale*scale){slots++;if(mask[j])core++;}
    if(!mask[j])continue;
    if(mask[j]===2)fringe++;
    area++;
    portions[(x<0?0:1)+(y<0?0:2)]++;
  }
  return {area:area/(scale*scale),core:core/slots,side:Math.min(...portions)/area,fringe:fringe/area};
}

// Rounded projected area (m²) at the four original sites. Allow up to 8%
// thinning in any single view. Also protect against a full mass on one
// side concealing a bare opposite side or the loss of individual leaves.
const views=['arcade','alley','square','plan'];
const reference={
  38:[7.25,12.14,9.33,10.48],39:[8.61,8.79,8.98,9.26],
  40:[9.51,12.11,9.72,9.63],41:[8.50,9.01,7.97,9.31]
};
const frames=[],failures=[];
for(const b of beds){
  const foliage=canopy(b);
  for(const [i,view] of views.entries()){
    const framesAt=[0,1.17].map(time=>{
      const mask=raster(foliage,b,view,time);
      const {area,core,side,fringe}=score(mask);
      const check=(ok,msg)=>{if(!ok)failures.push('Bed '+b.i+' '+view+' '+time+'s, '+msg);};
      check(area>=.92*reference[b.i][i],'projected area fell to '+area.toFixed(2)+' m²');
      check(core>=.91,'centre coverage fell to '+(100*core).toFixed(1)+'%');
      check(side>=.13,'thinnest quadrant has '+(100*side).toFixed(1)+'% of the silhouette');
      check(fringe>=.035,'outer leaves contribute just '+(100*fringe).toFixed(1)+'%');
      return {mask,area,core};
    });
    frames.push(framesAt[0]);
    const changed=framesAt[0].mask.reduce((n,v,j)=>n+Number(v!==framesAt[1].mask[j]),0);
    if(changed<10)failures.push('Bed '+b.i+' '+view+' has no visible flutter');
  }
}

// Optional diagnostic sheet. Draw horizontal runs of coverage at the same
// scale for every site. Screen area refers to the plane through the crown.
function sheet(){
  const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="1110" viewBox="0 0 1100 1110">',
    '<rect width="1100" height="1110" fill="#f5f4ec"/>',
    '<g font-family="DejaVu Sans, sans-serif" fill="#20362e">'];
  function label(x,y,size,text,style=''){
    svg.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" '+style+'>'+text+'</text>');
  }
  label(36,55,31,'Vellara   /   Plane tree crowns','font-weight="bold"');
  label(37,83,15,'Old Town square      •      Projected area in m² and cover inside the 1 m ring');
  label(1063,54,13,'SALVO    /    FIELD STUDY','text-anchor="end" letter-spacing="2"');
  const center='text-anchor="middle"';
  for(const [col,title] of ['Arcade','Reverse alley','Square','Plan'].entries())
    label(260+col*226,128,17,title,center+' font-weight="bold"');
  for(const [i,{mask,area,core}] of frames.entries()){
    const row=i>>2,col=i%4,b=beds[row],x=260+col*226,y=240+row*222;
    if(!col){
      label(36,y-9,19,'Bed '+b.i,'font-weight="bold"');
      label(36,y+15,14,'X '+b.cx.toFixed(1));
      label(36,y+35,14,'Z '+b.cz.toFixed(1));
    }
    svg.push('<g transform="translate('+(x-80)+' '+(y-80)+')">');
    for(const kind of [1,2]){
      let d='';
      for(let j=0;j<mask.length;j++){
        if(!(mask[j]&kind))continue;
        const start=j;
        while((j+1)%size&&(mask[j+1]&kind))j++;
        d+='M'+(start%size)+' '+(start/size|0)+'h'+(j-start+1)+'v1H'+(start%size)+'Z';
      }
      svg.push('<path fill="'+(kind===1?'#203f31':'#789c58')+'" d="'+d+'"/>');
    }
    svg.push('<circle cx="80" cy="80" r="'+scale+'" fill="none" stroke="#ffd98f" stroke-width="1.2" stroke-dasharray="4 3"/></g>');
    label(x,y+95,14,area.toFixed(2)+' m²     /     '+(100*core).toFixed(1)+'%',center);
  }
  label(36,1068,14,'Dark green shows the inner sprays.   Light green shows individual leaves.   Views are isolated foliage projections.');
  return svg.join('\n')+'</g></svg>\n';
}
if(process.argv.length>2){
  assert(process.argv[2]==='--sheet'&&process.argv.length===4&&process.argv[3].endsWith('.svg'),
    'Use node tools/test_vellara_crowns.cjs [--sheet crowns.svg]');
  fs.writeFileSync(process.argv[3],sheet());
}
assert.equal(failures.length,0,failures.join('\n'));
const minimum=Math.min(...frames.map(f=>f.core));
console.log('Old Town crowns passed for 4 planters, 16 silhouettes at two wind phases,',
  (100*minimum).toFixed(1)+'% minimum central cover at t=0.');
