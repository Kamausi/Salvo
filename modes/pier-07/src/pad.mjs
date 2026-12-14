// W3C standard mapping. Snapshots may contain empty slots and browser-owned
// objects that mutate in place. Retain only the slot, identity and input bits.
const A=1<<0, B=1<<1, X=1<<2, Y=1<<3, LT=1<<6, RT=1<<7;
const START=1<<9, L3=1<<10, LEFT=1<<14, RIGHT=1<<15;
const mappedButtons=A|B|X|Y|LT|RT|START|L3|LEFT|RIGHT;
const empty=Object.freeze([]);
const neutral=Object.freeze({
  connected:false,index:-1,forward:0,right:0,lookX:0,lookY:0,
  jump:false,crouch:false,sprint:false,reload:false,interact:false,aim:false,shoot:false,
  start:false,pause:false,restart:false,prev:false,next:false
});

export function readPads(nav=globalThis.window?.navigator ?? globalThis.navigator){
  // A host page may disable Gamepad via Permissions Policy.
  try{return nav?.getGamepads?.() ?? empty}
  catch{return empty}
}

function supported(pad){
  return pad && pad.connected!==false && (pad.mapping==null || pad.mapping==='standard');
}

function buttons(pad,last){
  let mask=0;
  for(let index=0;index<=15;index++){
    const bit=1<<index;
    if(!(mappedButtons&bit))continue;
    const button=pad.buttons?.[index];
    if(!button)continue;
    const value=typeof button==='number'?button:button.value;
    // Analog triggers may report only a value. Use a lower release threshold
    // to avoid rapidly alternating actions near the actuation point.
    const threshold=bit===LT||bit===RT ? (last&bit ? .28 : .45) : .5;
    if(button.pressed || (Number.isFinite(value)&&value>=threshold))mask|=bit;
  }
  return mask;
}

const axis=v=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
// A common multiplier preserves angles across both the deadzone and the
// response curve. Clamp the *length* to avoid a diagonal speed advantage.
function stickScale(x,y,deadzone,power){
  const r=Math.hypot(x,y);
  return r<=deadzone ? 0 : ((Math.min(1,r)-deadzone)/(1-deadzone))**power/r;
}

/**
 * Poll once per frame. The host applies its own dt and camera sensitivity.
 * Positive lookX/lookY mean right/down. Gameplay buttons are levels, and
 * start, pause, restart, prev and next are one-sample presses.
 */
export function createPad(){
  let slot=-1,id,last=0,blocked=0,lockMove=false,lockLook=false;

  function sample(pads=readPads(),mode='play'){
    const oldSlot=slot;
    if(!supported(pads?.[slot])){
      slot=-1;
      for(let i=0;i<(pads?.length??0);i++){
        if(supported(pads[i])){slot=i;break}
      }
    }
    if(slot<0){
      last=blocked=0;
      lockMove=lockLook=false;
      id=undefined;
      return neutral;
    }
    const pad=pads[slot];
    const replaced=oldSlot>=0 && (oldSlot!==slot || id!==pad.id);
    id=pad.id;
    const keys=buttons(pad,replaced?0:last);
    const axes=pad.axes;
    const x=axis(axes?.[0]),y=axis(axes?.[1]),u=axis(axes?.[2]),v=axis(axes?.[3]);
    const move=stickScale(x,y,.16,1.25),look=stickScale(u,v,.13,1.65);
    const out={...neutral,connected:true,index:pad.index??slot};

    // Releasing either stick frees that entire stick. Rotating it around
    // the gate during a restart must not leak motion on the other axis.
    if(!move)lockMove=false;
    if(!look)lockLook=false;
    blocked&=keys;
    const down=keys&~blocked,edge=down&~last;
    last=keys;
    if(mode!=='play'||replaced){
      blocked=keys;
      lockMove=!!move;
      lockLook=!!look;
      if(!replaced && (mode==='ready'||mode==='pause'||mode==='end')){
        out.restart=mode!=='ready' && !!(edge&Y);
        out.start=!out.restart && !!(edge&(A|START));
        out.prev=!!(edge&LEFT) && !(keys&RIGHT);
        out.next=!!(edge&RIGHT) && !(keys&LEFT);
      }
      return out;
    }
    out.pause=!!(edge&START);
    if(!lockMove && move){
      if(x)out.right=x*move;
      if(y)out.forward=-y*move;
    }
    if(!lockLook && look){
      if(u)out.lookX=u*look;
      if(v)out.lookY=v*look;
    }
    out.jump=!!(down&A);
    out.crouch=!!(down&B);
    out.sprint=!!(down&L3);
    out.reload=!!(down&X);
    out.interact=!!(down&Y);
    out.aim=!!(down&LT);
    out.shoot=!!(down&RT);
    return out;
  }
  function reset(pads=readPads()){sample(pads,'reset')}
  return {sample,reset};
}
