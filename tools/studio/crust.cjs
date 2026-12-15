#!/usr/bin/env node
// Old Town bakery. Periodic sRGB colour, OpenGL tangent normal and roughness.
'use strict';
require('./surface-tile.cjs').material({
  name:'crust',origin:'Original image-generated bread crust for SALVO Old Town',minRough:150,
  sourceSHA256:'8c40cfccd0279fcbe9494be2623de701efcf0d1fe391ea74651ba091453ef18f',
  derive({field,smooth,blur,colour,rough,relief}){
    const dough=field(),flour=field();
    for(let i=0;i<dough.length;i++){
      const r=colour[3*i],g=colour[3*i+1],b=colour[3*i+2];
      const luma=.2126*r+.7152*g+.0722*b;
      // Pale, low-chroma flour catches light but sits only slightly proud.
      // Separate it before inferring relief so it cannot swell into a blister.
      flour[i]=smooth((luma-.55*(r-b)-80)/90);
      dough[i]=luma-44*flour[i];
    }

    // Undecimated band-pass pyramid. Keep the pores sharp, allow a softer
    // blister crown, and reject broad changes in browning as a source of slope.
    const skin=blur(dough,1),bubble=blur(blur(skin,2),4);
    const base=blur(blur(bubble,8),16),dust=blur(flour,1);
    for(let i=0;i<relief.length;i++){
      const grain=dough[i]-skin[i],rim=skin[i]-bubble[i];
      const pore=smooth((-rim-8)/26)*smooth((103-dough[i])/42);
      relief[i]=.008*grain+.015*rim+.037*(bubble[i]-base[i])-.42*pore+.15*dust[i];
      // Matte flour and torn pores scatter more light than taut golden crust.
      const matte=.69+.13*flour[i]+.077*dust[i]+.109*pore+
        .076*smooth((134-bubble[i])/66)+.045*smooth(Math.abs(grain)/23);
      const v=Math.round(255*Math.min(.97,matte));
      rough[3*i]=rough[3*i+1]=rough[3*i+2]=v;
    }
  }
});
