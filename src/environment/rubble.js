// Heavy debris is gameplay state. Never gate this pool on distance, frustum,
// graphics settings or frame time. Only the caller advances the shared world.
const SalvoRubble = (() => {
  const LIMIT=128, GROUPS=0x00040005, MAX_AGE=300;
  const surfaces={
    concrete:[0x80786c,.94,0], wood:[0x805738,.8,0], metal:[0x6e6053,.60,.43]
  };
  const slabs=new Set(["roof","floor","slab","landing"]);
  const walls=new Set(["wall","panel","divider","column","post","pier"]);
  // Relative bulk density (folded sheet includes the void behind it), and
  // the minimum descending speed for a secondary fracture, in m/s.
  const loads={
    concrete:{density:2.35,breakSpeed:2.25},
    wood:{density:.69,breakSpeed:2.65},
    metal:{density:1.20,breakSpeed:3.05}
  };

  // Chamfered fracture surface, with a chipped rim around the large faces.
  // The physical box stays axis-aligned even when a second shock kicks it.
  function fracture(){
    const points=[[-.45,-.5],[.34,-.5],[.5,-.37],[.5,.45],
                  [.41,.5],[-.38,.5],[-.5,.29],[-.5,-.41]];
    const xyz=[],rgb=[];
    function face(a,b,c,v){
      xyz.push(...a,...b,...c);
      for(let i=0;i<3;i++)rgb.push(v,v,v);
    }
    const rings=[-.5,-.31,.33,.5].map((y,j)=>points.map(([x,z],i)=>{
      const rim=j===0||j===3;
      const inset=rim ? .91+.016*((i*5+j)%6) : 1;
      return [x*inset,rim?y:y+.037*((i*3+j)%5-2),z*inset];
    }));
    for(let i=0;i<8;i++){
      const k=(i+1)%8;
      face([0,.5,0],rings[3][k],rings[3][i],.98);
      face([0,-.5,0],rings[0][i],rings[0][k],.76);
      for(let j=0;j<3;j++){
        const a=rings[j],b=rings[j+1],v=.67+.076*((j+3*i)%6);
        face(a[i],b[i],b[k],v);
        face(b[k],a[k],a[i],v*.95);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    return g;
  }

  function create(R,world,scene,callbacks={}){
    const heavy=callbacks.heavy===true;
    const geometry=fracture(),batches={},active=[];
    const matrix=new THREE.Matrix4(),pos=new THREE.Vector3(),vel=new THREE.Vector3();
    const scale=new THREE.Vector3(),cant=new THREE.Euler();
    const down=new R.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0});
    let disposed=false,peak=0,spawned=0,shattered=0,settled=0,evicted=0,dropped=0;
    for(const [kind,[color,roughness,metalness]] of Object.entries(surfaces)){
      const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({
        vertexColors:true,color:new THREE.Color(color).convertSRGBToLinear(),roughness,metalness
      }),LIMIT);
      mesh.name="Falling structure / "+kind;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.frustumCulled=mesh.visible=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count=0;
      batches[kind]=mesh;
      scene.add(mesh);
    }
    const meshes=Object.values(batches);

    // Keep the rigid sweep axis-aligned for the native contact test. Both
    // render paths tip towards the lost bearing as the section drops, never
    // while it rests on intact support. Clamp the low edge to ground level.
    function lean(s,x,y,z){
      const travel=Math.max(0,s.startY-y);
      const flex=s.flex;
      // At upper-storey speeds a narrow piece can cross its whole tipping
      // radius in one tick. Start leveling it earlier (8 radians/s).
      const horizon=Math.max(s.reach,s.speed/8);
      const slope=Math.min(flex,travel/s.reach*.62,Math.max(0,s.current.y0)/horizon);
      cant.set(s.towardZ*slope,s.twist*slope,-s.towardX*slope);
      if(s.skin){
        s.skin.position.set(x,y,z);
        s.skin.rotation.copy(cant);
        if(s.skin.userData.peel){s.skin.userData.peel(s.age);return false;}
        if(s.skin.userData.stoneCore||s.skin.userData.completeSkin)return false;
      }
      matrix.makeRotationFromEuler(cant);
      scale.set(s.sign*s.w,s.height,s.sign*s.d);
      if(s.skin)scale.multiplyScalar(.925);
      matrix.scale(scale);
      return true;
    }
    function draw(){
      for(const mesh of meshes)mesh.count=0;
      for(const s of active){
        const mesh=batches[s.kind],b=s.current;
        const x=(b.x0+b.x1)/2,y=(b.y0+b.h)/2,z=(b.z0+b.z1)/2;
        if(heavy){
          if(!lean(s,x,y,z))continue;
        }else if(s.skin){
          const angle=Math.min(1,s.age/34)*s.sign*(.25+(s.seed%673)/1000);
          const tilt=s.priority===2?.068:.39;
          s.skin.position.set(x,y,z);
          const peel=s.skin.userData.peel;
          if(peel){
            // The sheet includes both faces. A rigid filler box behind it
            // would poke through the folds as soon as the edges curl.
            peel(s.age);
            const t=Math.min(1,s.age/26);
            const lean=angle*.52,twist=t*.33*Math.sin(s.seed%151);
            s.skin.rotation.set(s.w>s.d?lean:twist,t*.29*Math.sin(s.seed%59),s.w>s.d?twist:lean);
            continue;
          }
          s.skin.rotation.set(angle*tilt,angle*.143,angle*tilt*.68);
          if(s.skin.userData.stoneCore||s.skin.userData.completeSkin)continue;
          matrix.makeRotationFromEuler(s.skin.rotation);
          matrix.scale(scale.set(s.sign*s.w*.934,s.height*.925,s.sign*s.d*.934));
        }else matrix.makeScale(s.sign*s.w,s.height,s.sign*s.d);
        matrix.setPosition(x,y,z);
        mesh.setMatrixAt(mesh.count++,matrix);
      }
      for(const mesh of meshes){
        mesh.visible=mesh.count>0;
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
      }
    }
    function release(i){
      const skin=active[i].skin;
      if(skin){scene.remove(skin);skin.geometry.dispose();}
      world.removeRigidBody(active[i].body);
      active.splice(i,1);
    }
    function bounds(s,b,x,y,z){
      b.x0=x-s.w/2;b.x1=x+s.w/2;
      b.y0=y-s.height/2;b.h=y+s.height/2;
      b.z0=z-s.d/2;b.z1=z+s.d/2;
    }

    function spawn(p,hit,seed,kind="concrete",support){
      if(disposed||!p||!hit||!Object.hasOwn(surfaces,kind))return 0;
      const {x0,x1,y0,h,z0,z1}=p;
      if(![x0,x1,y0,h,z0,z1,hit.x,hit.y,hit.z,seed].every(Number.isFinite)||
          x1<=x0||h<=y0||z1<=z0)return 0;
      const slab=slabs.has(p.role),wall=walls.has(p.role),priority=slab?2:wall?1:0;
      const width=x1-x0,depth=z1-z0,tall=h-y0;
      let state=(seed|0)||0x8f65ab2d;
      function rand(){
        state^=state<<13;state^=state>>>17;state^=state<<5;
        return (state>>>0)/4294967296;
      }
      // The outer strip can land immediately on an unbroken perimeter wall.
      // Keep an independent inner cell even on narrow workshop quadrants.
      const cells=v=>Math.max(slab&&v>=2?2:1,Math.min(5,Math.round(v/(slab?2:1.48))));
      let nx=cells(width),nz=cells(depth),ny=slab?1:Math.min(3,Math.ceil(tall/1.2));
      // Coarsen the whole grid under pressure rather than silently omitting a
      // strip of falling ceiling. Older minor props yield to structural loads.
      let budget=LIMIT;
      for(const s of active)if(s.priority>=priority)budget--;
      if(!budget&&!slab){dropped++;return 0;}
      budget=Math.max(1,budget);
      while(nx*ny*nz>budget){
        if(ny>1)ny--;
        else if(nx>=nz)nx--;
        else nz--;
      }
      const count=nx*ny*nz;
      while(active.length+count>LIMIT){
        let oldest=0;
        for(let i=1;i<active.length;i++)if(active[i].priority<active[oldest].priority)oldest=i;
        release(oldest);evicted++;
      }
      const w=width/nx,d=depth/nz,height=tall/ny;
      const xLong=width>=depth,farSide=xLong?hit.x<(x0+x1)/2:hit.z<(z0+z1)/2;
      const end=slab&&Number.isInteger(p.quadrant)
        ? (p.quadrant&1?0:nx-1)+(p.quadrant&2?0:nz-1)*nx
        : farSide?nx*nz-1:0;
      // All cells in a plate share one horizontal drift so their contiguous
      // crush sweeps cannot open gaps. The unsupported edge drops first.
      const target=Number.isFinite(support?.x)&&Number.isFinite(support?.z)?support:hit;
      const dx=target.x-(x0+x1)*.5,dz=target.z-(z0+z1)*.5;
      const span=Math.max(Math.hypot(dx,dz),.35);
      const dirX=dx/span,dirZ=dz/span;
      for(let j=0;j<ny;j++)for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
        const x=x0+(i+.5)*w,y=y0+(j+.5)*height,z=z0+(k+.5)*d;
        const tile=k*nx+i;
        const cover=(wall&&j===0&&tile===end&&tall>=.7)||
          (slab&&w*d>=1&&(tile===end||(count>=9&&tile===count-1-end)));
        // Keep neighbouring slab sweeps contiguous. Wall fragments peel
        // outward as each course breaks away from its support.
        const kick=(rand()<.5?-1:1)*(.48+rand()*1.1);
        let vx=slab?0:xLong?(rand()-.5)*.38:kick;
        let vz=slab?0:xLong?kick:(rand()-.5)*.38;
        let vy=slab?-1.6:-.62-rand();
        if(heavy){
          const offset=((i+.5)/nx-.5)*dirX+((k+.5)/nz-.5)*dirZ;
          const drift=slab?.22:.36;
          vx=vx*.29+dirX*drift;
          vz=vz*.29+dirZ*drift;
          vy=slab?-1.38-offset*1.55:vy-.28;
          if(callbacks.splitRoof&&p.role==="roof"&&count>1){
            // Let the unsupported edge run ahead of the far eaves.
            // Neighbouring courses separate vertically without lateral
            // gaps in their sweeps or extra draws from the replay RNG.
            const seam=(state>>>24)/255-.5;
            vy=Math.min(-.24,-1.85-offset*3.4+seam*1.5);
          }
        }
        const body=world.createRigidBody(R.RigidBodyDesc.dynamic().lockRotations()
          .setTranslation(x,y,z).setLinvel(vx,vy,vz)
          .setLinearDamping(heavy?.18:.07).setCcdEnabled(true));
        const half=v=>Math.max(v*.45,v*.5-.002);
        const box=R.ColliderDesc.cuboid(half(w),half(height),half(d)).setCollisionGroups(GROUPS);
        if(heavy)box.setDensity(loads[kind].density).setFriction(.85).setRestitution(.05);
        else box.setFriction(.79).setRestitution(.035);
        world.createCollider(box,body);
        const s={body,key:++spawned,seed:state>>>0,kind,w,height,d,cover,priority,
          flank:wall?(farSide?1:-1):0,
          sign:rand()<.5?-1:1,age:0,quiet:0,previous:{},current:{},speed:0};
        if(heavy){
          // Local cant follows the break point. A direct centre hit on a
          // single cell has no preferred direction, so tip on its long axis.
          let a=target.x-x,c=target.z-z;
          if(Math.hypot(a,c)<.05){
            if(xLong)a=s.sign;
            else c=s.sign;
          }
          const len=Math.hypot(a,c);
          s.towardX=a/len;s.towardZ=c/len;
          s.flex=slab?.35:kind==="metal"?.59:.44;
          if(callbacks.map===0&&p.role==="roof"&&count>1){
            // Individual tiles release at different inclinations. Use
            // existing seed bits, leaving the native sweep and RNG intact.
            const roll=((s.seed&255)/255-.5)*.45;
            const ca=Math.cos(roll),sa=Math.sin(roll);
            s.towardX=(a*ca-c*sa)/len;
            s.towardZ=(a*sa+c*ca)/len;
            s.flex=.2+((s.seed>>>16)&255)/255*.246;
          }
          s.twist=((s.seed>>>8&255)/255-.5)*.47;
          s.reach=Math.max(.28,(Math.abs(s.towardX)*w+Math.abs(s.towardZ)*d)*.5);
          s.startY=y;
        }
        bounds(s,s.current,x,y,z);
        s.skin=callbacks.cut?.(p,s.current,s.seed);
        if(s.skin){
          // Closed skins cast their own shadows in place of the core.
          if(s.skin.userData.completeSkin)s.skin.castShadow=true;
          else if(heavy)s.skin.castShadow=!!(s.skin.userData.peel||s.skin.userData.stoneCore);
          scene.add(s.skin);
        }
        active.push(s);
      }
      peak=Math.max(peak,active.length);
      draw();
      return count;
    }

    // A stopped course can still be riding another transient piece. Test
    // everyone against the same pre-step bounds, before the lower piece is
    // recycled. Permanent floors and grounded cover can still settle a load.
    function ridingDebris(s){
      const b=s.current;
      for(const other of active){
        if(other===s)continue;
        const a=other.current;
        if(Math.abs(a.h-b.y0)<.045&&a.y0<b.y0&&
           a.x0<b.x1&&a.x1>b.x0&&a.z0<b.z1&&a.z1>b.z0)return true;
      }
      return false;
    }
    function beforeStep(){
      for(const s of active){
        if(heavy&&s.quiet>=5&&s.current.y0>.035&&ridingDebris(s))s.quiet=0;
        Object.assign(s.previous,s.current);
        s.speed=-s.body.linvel(vel).y;
      }
    }

    // A pile consumes a fraction of a fallen section's footprint. Verify
    // support against fixed map geometry, never another transient fragment.
    function coverBounds(s,x,y,z){
      // Thin folded siding spreads into a low, broad fan. Keep the clear
      // approach at a jamb even when the long axis is constrained.
      const siding=s.flank&&s.kind==="metal";
      const height=.70+(siding?.14:.35)*((s.seed&255)/255);
      const scale=Math.min(.85,Math.sqrt(s.height/height*1.45));
      const limit=s.flank?Math.min(.68,Math.max(.32,(Math.max(s.w,s.d)-1)*.5)):.75;
      const spread=.43+.14*((s.seed>>>8&255)/255);
      const hw=siding?(s.w>=s.d?limit:spread):Math.max(s.flank?.34:.37,Math.min(limit,s.w*scale/2));
      const hd=siding?(s.w<s.d?limit:spread):Math.max(s.flank?.34:.37,Math.min(limit,s.d*scale/2));
      // Even a single narrow course piles at the far jamb. A central heap
      // would leave two unusable half-width entrances.
      if(s.w>=s.d)x+=s.flank*Math.max(0,s.w/2-hw);
      else z+=s.flank*Math.max(0,s.d/2-hd);
      down.origin.x=x;down.origin.y=y+.09;down.origin.z=z;
      const support=world.castRay(down,.18,false,R.QueryFilterFlags.EXCLUDE_DYNAMIC,GROUPS);
      if(!support)return null;
      const y0=down.origin.y-support.timeOfImpact;
      return {x0:x-hw,x1:x+hw,y0,h:y0+height,z0:z-hd,z1:z+hd};
    }

    function afterStep(){
      if(disposed||!active.length)return;
      for(let i=active.length-1;i>=0;i--){
        const s=active[i],b=s.current;
        s.body.translation(pos);s.body.linvel(vel);
        const x=pos.x,y=pos.y,z=pos.z;
        bounds(s,b,x,y,z);
        const speed=Math.max(s.speed,-vel.y);
        if(speed>0&&b.y0<s.previous.y0)
          callbacks.sweep?.(s.previous,b,speed,s.key,s.kind);
        const impact=s.speed>=(heavy?loads[s.kind].breakSpeed:2.45)&&vel.y>-.65;
        s.quiet=Math.abs(vel.y)<.12&&vel.x*vel.x+vel.z*vel.z<.12?s.quiet+1:0;
        if(++s.age>=MAX_AGE||b.h< -8){release(i);continue;}
        if(!impact&&s.quiet<6)continue;
        const pile=s.cover?coverBounds(s,x,b.y0,z):null;
        release(i);
        if(Math.abs(b.y0)<.035)callbacks.deposit?.(b,s.kind,s.seed);
        if(impact){
          shattered++;
          if(heavy)callbacks.shatter?.(b,{x,y:b.y0,z},s.seed,s.kind,s.speed);
          else callbacks.shatter?.(b,{x,y:b.y0,z},s.seed,s.kind);
        }
        if(pile&&callbacks.settle?.(pile,s.kind,s.seed))settled++;
      }
      draw();
    }

    function shock(hit,radius){
      if(disposed||!hit||![hit.x,hit.y,hit.z,radius].every(Number.isFinite)||radius<=0)return 0;
      let count=0;
      for(const s of active){
        s.body.translation(pos);
        const dx=pos.x-hit.x,dy=pos.y-hit.y,dz=pos.z-hit.z;
        const distance=Math.hypot(dx,dy,dz);
        if(distance>=radius)continue;
        // A second shock can shift a moving slab but should never launch
        // an entire concrete bay across the street or lift it clear again.
        const strength=heavy?1.8/Math.max(1,Math.sqrt(s.body.mass())):4.5;
        const force=strength*(1-distance/radius),scale=force/Math.max(distance,.1);
        s.body.linvel(vel);
        vel.x+=dx*scale;vel.y+=force*.48+dy*scale;vel.z+=dz*scale;
        if(heavy){
          const horizontal=Math.hypot(vel.x,vel.z);
          const limit=s.priority===2?.92:1.42;
          if(horizontal>limit){vel.x*=limit/horizontal;vel.z*=limit/horizontal;}
          vel.y=Math.min(vel.y,0);
        }
        vel.clampLength(0,18);
        s.body.setLinvel(vel,true);
        s.quiet=0;
        count++;
      }
      return count;
    }
    function dispose(){
      if(disposed)return;
      disposed=true;
      while(active.length)release(active.length-1);
      for(const mesh of meshes){
        scene.remove(mesh);
        mesh.dispose();
        mesh.material.dispose();
      }
      geometry.dispose();
    }
    function stats(){return {active:active.length,capacity:LIMIT,peak,spawned,shattered,settled,evicted,dropped};}
    return {spawn,beforeStep,afterStep,shock,dispose,stats};
  }
  return {create};
})();
