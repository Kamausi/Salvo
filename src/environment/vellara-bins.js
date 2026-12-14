// Market Street's two larger greengrocers use the return beside the stair.
// Stay between the horizontal handrail and the order slips. All the stock
// uses the support of this wall, independently of the counter by the window.
function vellaraFruitRack(room,f,u,base){
  const rnd=rng32(0x362d+room.id),iron="#645948",oak="#eab979";
  const board=(m,x,h,z,w,a,d,c,rx=0)=>
    fbox(m,f,u+x,base+h,z,w,a,d,c,{rx,tu:.62,tv:.89});
  const pin=new THREE.CylinderGeometry(.006,.007,.005,7).rotateX(Math.PI/2);
  const types=room.id===8?["pear","citrus","lemon","apple"]:["apple","lemon","pear","citrus"];
  for(const x of [-.61,0,.61]){
    board("valeTimber",x,1.249,.011,.048,.576,.022,"#693c26");
    for(const h of [.986,1.52])
      fput("metal",pin,f,u+x,base+h,.023,iron);
  }
  for(let tier=0;tier<2;tier++){
    const h=1.04+.27*tier;
    // The back edge sits higher so the rear fruit clears the lip.
    board("wood",0,h+.026,.112,1.29,.016,.189,"#683f23",.30);
    board("wood",0,h+.104,.031,1.29,.125,.018,oak);
    for(const x of [-.61,0,.61]){
      board("metal",x,h+.015,.111,.03,.011,.188,iron,.30);
      board("metal",x,h-.01,.094,.021,.014,.182,iron,-.57);
    }
    for(const x of [-.631,0,.631]){
      board("valeTimber",x,h+.076,.116,.023,.109,.179,oak,.3);
      board("wood",x,h+.133,.13,.025,.006,.17,"#daa46c",.3);
    }
    for(const [dy,c] of [[.013,"#c5824d"],[.05,tier?oak:"#efc396"]]){
      board("valeTimber",0,h+dy,.207,1.288,.03,.012,c);
      board("wood",0,h+dy+.014,.208,1.29,.003,.013,"#ffe6ac");
      for(const x of [-.63,0,.63])fput("metal",pin,f,u+x,base+h+dy,.214,iron);
    }
    for(let half=0;half<2;half++){
      const type=types[2*tier+half],pile=[];
      // Stagger the two rows and nest the crown between them. Keep leaf
      // sprigs on the crown, with room for the stems to turn in either bay.
      for(let row=0;row<3;row++){
        const count=row===0?8:7, depth=[.151,.085,.119][row];
        for(let i=0;i<count;i++){
          if(row===2&&rnd()<.31)continue;
          const cx=(half-.5)*.631+(i-(count-1)*.5)*.074;
          const offset=depth+(row===2?.041:.013)*(rnd()-.5);
          const [x,z]=fpoint(f,u+cx+(row===2?.039:.011)*(rnd()-.5),offset);
          const s=(type==="pear"||type==="lemon"?.033:.036)*(.91+.14*rnd());
          // Approximate each contact by its equator. Rest the top layer
          // on its neighbours rather than lining the tops up in space.
          let y=base+h+.035+(.112-offset)*.31+s;
          for(const other of pile){
            const d2=(x-other.u)**2+(z-other.v)**2;
            const dy2=(.98*(s+other.s))**2-d2;
            if(dy2>0)y=Math.max(y,other.y+Math.sqrt(dy2));
          }
          if(y>base+h+.147)continue;
          pile.push({u:x,v:z,s,y,lower:row<2,seed:(rnd()*4294967296)>>>0});
        }
      }
      MarketProduce.tray(pile,type);
    }
  }
}
