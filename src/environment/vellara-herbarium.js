// WeedsJS sage. Retain the six growing stems, central tip and leaf
// paths. The flat upper spikes disappear edge-on in a reverse view.
// Replace them with round stalks, whorls of flowers and terminal buds.
function vellaraHerbarium(sage){
  const V=THREE.Vector3;
  const {position:p,normal:n,uv}=sage.attributes,source=sage.userData.roomRadiance;
  const points=[],rgb=[],wind=[],faces=[],retained=[];
  const remap=new Int32Array(p.count).fill(-1);
  let height=0;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),light=uv.getX(i);
    height=Math.max(height,y);
    // Sage v0.15.0: .72/.76 transmit through leaves, .38 through stems.
    if(light>.4)continue;
    remap[i]=retained.length;
    retained.push(i);
    points.push(p.getX(i),y,p.getZ(i));
    rgb.push(source[3*i],source[3*i+1],source[3*i+2]);
    wind.push(light,uv.getY(i));
  }

  // The source emits connected strips in order. The last six separate
  // two-triangle rib cards are replaced by ribs that follow the blade.
  const strips=[];
  for(let i=0;i<sage.index.count;i+=3){
    const a=sage.index.getX(i),b=sage.index.getX(i+1),c=sage.index.getX(i+2);
    if(remap[a]>=0)faces.push(remap[a],remap[b],remap[c]);
    else if(uv.getX(a)>.7&&uv.getX(a)<.8){
      const first=Math.min(a,b,c),last=Math.max(a,b,c),tail=strips[strips.length-1];
      if(!tail||first>tail.last)strips.push({first,last});
      else tail.last=Math.max(tail.last,last);
    }
  }
  if(strips.length!==14||strips.some(({first,last},i)=>i<8?
    ![15,21].includes(last-first+1):last-first!==3))
    throw Error("Review the new sage topology before dressing Old Town");

  const at=i=>new V().fromBufferAttribute(p,i);
  const {sin,cos,abs,PI}=Math;
  const bands=[-1,-.53,-.052,0,.052,.53,1];
  for(const {first,last} of strips.slice(0,8)){
    // WeedsJS packs the two halves of its first quad before the other
    // edge. The remaining sections run left, midrib, right.
    const centers=[first+1,first+3];
    for(let i=first+7;i<last;i+=3)centers.push(i);
    const mid=centers[(centers.length-1)/2];
    const spine=new THREE.CatmullRomCurve3(centers.map(at));
    const cross=at(mid+1).sub(at(mid-1));
    const width=cross.length()*.445;
    cross.normalize();
    const light=uv.getX(mid),phase=first*2.39996;
    const hue=new V().fromArray(source,3*mid);
    const sign=spine.getTangent(.5).cross(cross).dot(new V().fromBufferAttribute(n,mid))<0?-1:1;

    // Extend the petiole into the rosette. The quiet root has no wind.
    for(let j=-1;j<=20;j++){
      const t=Math.max(0,j/20),arc=sin(PI*t),petiole=j<0;
      const center=spine.getPoint(t),forward=spine.getTangent(t);
      const up=forward.clone().cross(cross).normalize().multiplyScalar(sign);
      const side=up.clone().cross(forward).multiplyScalar(sign);
      if(petiole)center.setY(0).setLength(.009);
      const radius=petiole?.0019:width*(.033+.967*sin(PI*t**.91)**.65);
      const ridge=.033*sin(11*t+phase);
      for(let k=0;k<bands.length;k++){
        const u=bands[k],a=abs(u),edge=a===1,vein=a===0;
        const branch=j%2===0&&j>0&&j<20;
        const scallop=edge&&branch?.916:1;
        const tilt=.145*sin(5*t+phase)+.083*sin(11*t-phase);
        const roll=edge?.039*sin(j*1.81+u*phase):0;
        const fold=tilt*u-.15*a*a+ridge*a+roll+(branch&&a>.1?-.033:0);
        const v=center.clone().addScaledVector(side,u*radius*scallop)
          .addScaledVector(forward,a*arc*arc*.018)
          .addScaledVector(up,radius*fold+(vein?.00056*arc:0));
        if(petiole)v.y=0;
        points.push(v.x,v.y,v.z);
        wind.push(light,.022*light*(v.y/height)**2);
        // Silver down on the edge, pale central rib and fine paired veins.
        const exposure=(petiole?.28:.53+.20*Math.sqrt(t)+.036*cos(phase));
        const shade=exposure*(vein?1.47:edge?1.07:branch&&a>.1?1:.86);
        rgb.push(hue.x*shade*(vein?1.23:1),hue.y*shade,hue.z*shade*1.14);
        if(j<0||k===0)continue;
        const d=points.length/3-1,c=d-1,b=d-bands.length,a0=b-1;
        if(sign>0)faces.push(a0,c,b,b,c,d);
        else faces.push(a0,b,c,b,d,c);
      }
    }
  }
  // Each stem ends with a three-vertex ring and a four-vertex spike.
  // Use its actual tip even on the six different, inclined paths.
  if(retained.length!==54)throw Error("Unexpected sage stems");
  for(let j=0;j<retained.length;j+=9){
    const r=retained[j+8]+1;
    const base=at(r-1).add(at(r-2)).add(at(r-3)).multiplyScalar(1/3);
    const tip=at(r+2),weight=uv.getX(r+2);
    const phase=j*2.39996;
    // The terminal raceme flowers first. Let five younger lateral
    // shoots stop at different heights along their own growth axes.
    if(j)tip.lerp(base,.175+.13*sin(phase));
    function vertex(v,red,green,blue,light=weight,rise=v.y){
      points.push(v.x,v.y,v.z);
      rgb.push(red,green,blue);
      wind.push(light,.022*light*(rise/height)**2);
      return points.length/3-1;
    }
    // Section tube with a closed seam. Spans and colours are in stem space.
    function join(i,count,reverse=false){
      for(let k=0;k<count;k++){
        const a=i+(reverse?(k+1)%count:k),b=i+(reverse?k:(k+1)%count);
        faces.push(a-count,a,b-count,b-count,a,b);
      }
    }
    for(let row=0;row<=8;row++){
      const t=row/8*.978,o=base.clone().lerp(tip,t);
      const radius=.00285-.00145*t;
      for(let k=0;k<6;k++){
        const a=phase+k*PI/3;
        const hue=1+.23*cos(k*PI);
        const v=new V(o.x+cos(a)*radius,o.y,o.z+sin(a)*radius);
        vertex(v,.065*hue,.066*hue,.034*hue,.38+(weight-.38)*t);
      }
      if(row)join(points.length/3-6,6);
    }

    // Salvia nemorosa bears paired tiers of violet flowers. A wine-red
    // calyx surrounds a pale throat. The two lips curl in opposite directions.
    for(let tier=0;tier<10;tier++){
      const t=.037+tier*.099,axis=base.clone().lerp(tip,t);
      for(let lobe=0;lobe<4;lobe++){
        const seed=tier*1.63+phase+3.7*lobe;
        const a=seed*.043+lobe*PI/2+tier*.87+phase;
        const dx=cos(a),dz=sin(a);
        const size=.001*(1+.11*sin(seed))*(1-.52*t*t*t);
        const rise=3*sin(seed*2.9);
        const brightness=.86+.14*cos(seed);
        const sway=.38+(weight-.38)*t;
        // Root and calyx share the stalk's wind. Transmission varies
        // independently so a gust cannot separate the two surfaces.
        function add(out,y,cross,r,g,b){
          const v=new V(axis.x+size*(out*dx-cross*dz),axis.y+size*(rise+y),
                        axis.z+size*(out*dz+cross*dx));
          vertex(v,r*brightness,g*brightness,b*brightness,weight);
          wind[wind.length-1]=.022*sway*(axis.y/height)**2;
        }
        for(let row=0;row<3;row++){
          for(let k=0;k<6;k++){
            const angle=PI*k/3,h=sin(angle),w=cos(angle);
            const ridge=k%2?.65:1;
            if(!row)add(0,h,w,.035,.026,.023);
            if(row===1)add(6,3+4*h,4*w,.14*ridge,.021,.064*ridge);
            if(row===2)add(10+ridge*3,6+3*h,3*w,.112*ridge,.02,.089);
          }
          if(row)join(points.length/3-6,6);
        }
        // Sparse unopened buds stagger the flowering spiral.
        if(sin(seed*4)<-.61+t*.56)continue;
        for(const hood of [false,true]){
          for(let row=0;row<=3;row++){
            const u=row/3;
            for(let k=-1;k<=1;k++){
              const edge=k*k,w=k*(2.7+sin(PI*u)*(hood?1.25:3.1));
              const out=hood?9+8*u+2.1*u*u:9+13*u;
              const y=hood?5.7+13*u-4.5*u*u:5.6-3.4*u-2.1*sin(PI*u);
              const b=(1-.24*edge)*(.8+.25*u);
              const vein=!edge&&!hood&&row===1;
              add(out-edge*u,y+(hood?-1:1)*edge*1.44,w,
                  (vein?.36:.215)*b,(vein?.24:.081)*b,(vein?.65:.54)*b);
              if(!row||k===-1)continue;
              const q=points.length/3-1;
              if(hood)faces.push(q-4,q-3,q,q-4,q,q-1);
              else faces.push(q-4,q,q-3,q-4,q-1,q);
            }
          }
        }
      }
    }

    // A shallow crown. The visitor lands on the surface at full stem
    // displacement. The centre is the first highest vertex for this stalk.
    const center=vertex(tip,.43,.26,.74);
    for(let row=1;row<=3;row++){
      for(let k=0;k<16;k++){
        const a=phase+k*PI/8;
        const radius=row===1?.007:row===2?.009+.0016*sin(4*a):.002;
        const drop=row===1?.00004:row===2?.00013+.0019*(1+cos(4*a)):.009;
        const v=new V(tip.x+cos(a)*radius,tip.y-drop,
                      tip.z+sin(a)*radius);
        const f=1+.16*cos(4*a);
        if(row===3)vertex(v,.093,.033,.107,weight,tip.y);
        else vertex(v,.193*f,.066*f,.43*f,weight,tip.y);
        if(row===1)faces.push(center,center+1+(k+1)%16,center+1+k);
      }
      if(row>1)join(points.length/3-16,16,true);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(wind,2));
  g.setIndex(faces);
  g.computeVertexNormals();
  retained.forEach((v,i)=>g.attributes.normal.setXYZ(i,n.getX(v),n.getY(v),n.getZ(v)));
  g.userData.roomRadiance=new Float32Array(rgb);
  return g;
}
