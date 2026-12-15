// Small white (Pieris rapae), AnimaJS. The path follows the actual three
// sage tips around the outside of the trunk. No simulation entities, global
// random draws, wall-clock timers or billboards.
const vellaraWhite=(()=>{
  const visitors=[];
  const pivot=[
    [0,0,0],
    [.004175621662,.0009752,.0007452],[.004175621662,.0009752,-.0007452],
    [.002676021662,.0005244,.0007452],[.002676021662,.0005244,-.0007452]
  ];
  const tau=2*Math.PI,period=5.7,rest=3.4;
  const A=new THREE.Vector3(),B=new THREE.Vector3(),foot=new THREE.Vector3();
  function follow(out,tip,t){
    // Same world-space displacement as townVerge.breeze.
    const p=tip.pos,phase=p.x*1.35-p.z*.48-t*2.7;
    const d=tip.weight*(Math.sin(phase)+.34*Math.sin(2.4*phase+p.y*13));
    return out.set(p.x+.83*d,p.y-.23*d,p.z+.57*d);
  }
  function pose(visitor,t,still){
    const {root,tips,box,phase}=visitor;
    const clock=still?phase:phase+t;
    const turn=Math.floor(clock/period),i=turn%3;
    const fraction=Math.max(0,clock-turn*period-rest)/(period-rest);
    const u=fraction*fraction*(3-2*fraction);
    // Open before lifting, then flare on the last few centimetres.
    const lift=Math.sin(u*Math.PI);
    const flight=Math.min(1,Math.sin(fraction*Math.PI)*2.7);
    const beat=clock*tau*(3.9+.12*Math.sin(phase));
    follow(A,tips[i],t);
    follow(B,tips[(i+1)%3],t);
    const a=Math.atan2(A.z-box.cz,A.x-box.cx);
    const b=Math.atan2(B.z-box.cz,B.x-box.cx);
    const r0=Math.hypot(A.z-box.cz,A.x-box.cx),r1=Math.hypot(B.z-box.cz,B.x-box.cx);
    const phi=a+u*((b-a+tau)%tau);
    const r=r0+(r1-r0)*u+lift*(.176+.031*Math.sin(beat*.32));
    const height=A.y+(B.y-A.y)*u+lift*(.153+.021*Math.sin(beat*.45)+.009*Math.cos(beat));
    root.rotation.set(.19*lift*Math.sin(beat*.19),-phi-Math.PI/2,
      .08*lift+.25*lift*Math.cos(u*Math.PI),"YXZ");
    foot.set(.003377062,-.0029348,0).applyQuaternion(root.quaternion);
    root.position.set(box.cx+r*Math.cos(phi),height,box.cz+r*Math.sin(phi)).sub(foot);
    for(let j=1;j<=4;j++){
      const sign=j%2===1?1:-1,hind=j>2;
      const flap=beat-(hind?.16:0);
      const closed=.72+.39*Math.cos(2.18*clock+phase);
      const stroke=closed*(1-flight)+flight*(.37+.74*Math.sin(flap));
      const sweep=.035+flight*(.11+.072*Math.cos(flap)-(hind?.06:0));
      root.children[j].rotation.set(-sign*stroke,sign*sweep,.09*flight*Math.cos(flap));
    }
  }
  function install(group,blooms){
    visitors.length=0;
    if(!blooms.size)return;
    const bytes=new Uint8Array(assetBytes("@@SALVO_ASSET:assets/props/vellara/anima/white.bin@@"));
    const parts=readTintedProps(bytes,5);
    const body=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.74});
    const wing=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.71});
    for(const g of parts){
      g.setAttribute("color",new THREE.BufferAttribute(g.userData.roomRadiance,3));
      delete g.userData.roomRadiance;
    }
    for(const {box,tips} of blooms.values()){
      if(box.cx*box.cz<0||tips.length!==3)continue;
      const root=new THREE.Group();
      root.name="Vellara / Pieris rapae";
      root.visible=false;
      // A visitor follows a flower at render time. Registering it as a
      // fixed fixture lets a structural reset force it visible at a stale
      // position, even in rain. update() reads the same native damage byte.
      root.userData.planter=box.i;
      for(let k=0;k<5;k++){
        const mesh=new THREE.Mesh(parts[k],k?wing:body);
        mesh.position.fromArray(pivot[k]);
        mesh.receiveShadow=true;
        mesh.userData.salvoInsect=true;
        root.add(mesh);
      }
      group.add(root);
      visitors.push({root,tips,box,phase:box.cx>0?6.39:.17});
    }
  }
  function update(t,eye,wet,still,state){
    for(const visitor of visitors){
      const {box,root}=visitor;
      // At this scale the near mesh is sub-pixel across most of the town.
      const dx=eye.x-box.cx,dz=eye.z-box.cz,dy=eye.y-box.h;
      root.visible=!wet&&dx*dx+dz*dz+dy*dy<42&&state[4*(box.i+1)]!==255;
      if(root.visible)pose(visitor,t,still);
    }
  }
  return {install,update};
})();
