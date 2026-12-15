#!/usr/bin/env node
// Weathered stock used for the new ground-floor joinery. Scratches and
// fine pores affect roughness. A change in timber colour is not a ridge.
'use strict';
require('./surface-tile.cjs').material({
  name:'oak',origin:'Original image-generated worn oak for SALVO Old Town',minRough:135,losslessRough:true,
  sourceSHA256:'aed6012ca32ad4ccf271ddccddf5e71af10c066386879006182a0c5afb88906f',
  derive({field,smooth,blur,colour,rough,relief}){
    const tone=field();
    for(let i=0;i<tone.length;i++){
      const j=i*3;
      tone[i]=.213*colour[j]+.715*colour[j+1]+.072*colour[j+2];
      // Exposed grey fibres in the pale, worn areas.
      const patina=.21+.17*smooth((tone[i]-128)/54);
      for(let k=0;k<3;k++)colour[j+k]=Math.min(255,Math.round(
        colour[j+k]*(1-patina)+(tone[i]+14)*patina+7));
    }
    const grain=blur(tone,1),ridge=blur(blur(grain,2),4),base=blur(blur(ridge,8),16);
    for(let i=0;i<tone.length;i++){
      const pore=smooth((grain[i]-tone[i]-3)/28);
      const polish=smooth((ridge[i]-100)/44);
      const scuff=smooth((tone[i]-ridge[i]-6)/31);
      relief[i]=.006*(tone[i]-grain[i])+.009*(grain[i]-ridge[i])
        +.008*(ridge[i]-base[i])-.08*pore;
      const k=Math.min(.96,.74+.13*pore-.17*polish+.16*scuff);
      rough[i*3]=rough[i*3+1]=rough[i*3+2]=Math.round(k*255);
    }
  }
});
