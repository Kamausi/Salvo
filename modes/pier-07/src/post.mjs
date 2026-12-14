// Port 07 | Perspective camera, linear scene color, WebGL 2.
// Call resize with *drawing buffer* dimensions, reset on cuts, render once
// after the planar reflection pass. sunWorld points from the scene to the sun.
import * as THREE from '../vendor/three.module.min.js';

const vert = `
precision highp float;
in vec3 position;
out vec2 uv;
void main() {
    gl_Position = vec4(position.xy,0.,1.);
    uv = position.xy * .5 + .5;
}`;

const prelude = `
precision highp float;
precision highp sampler2D;
in vec2 uv;
const vec3 LUMA = vec3(.2126,.7152,.0722);
`;

// Reconstruct from positive view depth. A view offset is valid, so use the
// projection matrix centre as well as its focal lengths. The second output
// carries thresholded HDR radiance and log luminance into one mip pyramid.
const gather = prelude + `
layout(location=0) out vec4 visibility;
layout(location=1) out vec4 bloom;
uniform sampler2D zBuffer, sceneColor;
uniform vec2 rangeZ, px, reducedPx;
uniform vec4 lens;
uniform vec3 sun;
uniform mat4 viewToSun;
uniform sampler2D sunDepth;
uniform bool shadows;
#ifdef ECONOMY
const int rays=4;
#else
const int rays=8;
#endif
uniform vec4 altitude;
uniform float phase;
float depth(vec2 p) {
    float d = textureLod(zBuffer,p,0.).r;
    return rangeZ.x / (1. - d*(1. - rangeZ.x / rangeZ.y));
}
vec3 ray(vec2 p) { return vec3((p*2.-1.+lens.zw)/lens.xy,-1.); }
// Depth is nearest filtered. Reconstruct at the actual texel centre so
// adjacent samples on a sloped floor remain coplanar as the lens moves.
vec3 positionAt(vec2 p) {
    vec2 centre=(floor(p/px+.001)+.5)*px;
    return ray(centre) * depth(centre);
}
vec3 tangentAt(vec2 stepUV, vec3 P) {
    vec3 a = positionAt(uv+stepUV)-P;
    vec3 b = P-positionAt(uv-stepUV);
    return abs(a.z)<abs(b.z)?a:b;
}

// Cosine-weighted obscurance in a 36 cm hemisphere. Use forward or
// backward differences according to continuity across depth edges.
float contact(vec3 P, float rnd) {
    if (-P.z>42.) return 0.;
    vec3 dx = tangentAt(vec2(px.x,0.),P);
    vec3 dy = tangentAt(vec2(0.,px.y),P);
    vec3 axis = cross(dx,dy);
    vec3 n = axis * inversesqrt(max(dot(axis,axis),1e-18));
    float radius = min(.36, -.24*P.z);
    float a = 6.2831853*rnd;
    vec2 heading = vec2(cos(a),sin(a));
    float occ=0.;
    for (int i=0;i<rays;++i) {
        float radiusFrac = (.7+float(i))/float(rays);
        vec2 s = uv + heading * lens.xy * (.5*radius*radiusFrac / -P.z);
        vec3 D = positionAt(s)-P;
        float d2=dot(D,D);
        float bias = .0005 + .05 * sqrt(d2);
        occ += max(dot(n,D)-bias,0.) * inversesqrt(d2+.000001)
              * max(1. - d2/(radius*radius),0.);
        heading = mat2(-.73737,.67549,-.67549,-.73737)*heading;
    }
    return min(.54,occ*(2.56/float(rays)))*(1.-smoothstep(18.,42.,-P.z));
}

// Single scattering in a low salt mist. March between the lens and the
// nearest surface. Each point tests the same sun depth atlas as the world.
// Fall back to a screen-space visibility estimate without the atlas.
float shafts(vec3 P, float rnd) {
    vec3 dir=normalize(P);
    float alignment = max(0.,dot(dir,sun));
    float scatter = .03 + .082*alignment*alignment + .67*pow(alignment,10.);
    float stride=min(length(P),50.)/float(rays);
    float sum=0.;
    for(int i=0; i<rays; ++i){
        vec3 point=dir*(float(i)+rnd)*stride;
        float up=dot(altitude,vec4(point,1.));
        float density=exp2(-.16*max(-1.,up));
        float visible=1.;
        if (shadows) {
            vec4 clip=viewToSun*vec4(point,1.);
            vec3 lightUV=clip.xyz/clip.w;
            if(all(greaterThanEqual(lightUV,vec3(0.))) && all(lessThanEqual(lightUV,vec3(1.)))) {
                float blocker=textureLod(sunDepth,lightUV.xy,0.).r;
                visible=1.-smoothstep(.0007,.002,lightUV.z-blocker);
            }
        } else for(int j=0;j<2;++j){
            float f=(j==0?.04:.28)+fract(rnd*9.+float(i)*.618)*float(j+1)*.14;
            vec3 q=point + sun*f*(-point.z);
            vec2 s=.5+.5*(q.xy*lens.xy/max(-q.z,.001)-lens.zw);
            float border=max(abs(s.x-.5),abs(s.y-.5));
            float sceneZ=depth(s);
            float hit=smoothstep(.005,.028,(-q.z-sceneZ)/max(.1,-q.z));
            visible *= 1. - hit*(1.-smoothstep(.44,.5,border))*smoothstep(.2,.6,sceneZ);
        }
        sum+=density*mix(.06,1.,visible);
    }
    return scatter*(1.-exp(-sum*stride*.022));
}

void main(){
    vec3 P=positionAt(uv);
    float d=-P.z;
    float rnd=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))) + phase);
    vec2 effect=vec2(contact(P,rnd),shafts(P,rnd));
    visibility=vec4(effect,log2(d/rangeZ.x)/log2(rangeZ.y/rangeZ.x),1.);

    vec2 k=reducedPx*.25;
    vec3 rgb=(textureLod(sceneColor,uv+k,0.).rgb+textureLod(sceneColor,uv-k,0.).rgb+
              textureLod(sceneColor,uv+vec2(k.x,-k.y),0.).rgb+
              textureLod(sceneColor,uv+vec2(-k.x,k.y),0.).rgb)*.25;
    rgb=clamp(rgb,vec3(0.),vec3(12.));
    float l=dot(rgb,LUMA);
    bloom=vec4(rgb*smoothstep(.65,1.9,l),clamp((log2(max(l,.00390625))+8.)*.1,0.,1.));
}`;

// A wall stays at the same depth when a moving object no longer occludes
// its light. Depth rejection alone would keep that object's outline. Clip
// reprojected visibility to the current neighborhood's depth-aware moments.
const temporal = prelude + `
out vec4 result;
uniform sampler2D current, previous;
uniform vec4 lens;
uniform vec2 rangeZ, reducedPx, px;
uniform mat4 currentToPrevious;
uniform float keep;
void main(){
    vec3 centre=textureLod(current,uv,0.).xyz;
    vec2 first=centre.xy*4., second=first*centre.xy;
    float weight=4.;
    float stops=log2(rangeZ.y/rangeZ.x);
    const vec2 taps[8]=vec2[8](vec2(1,0),vec2(0,1),vec2(-1,0),vec2(0,-1),
        vec2(1,1),vec2(-1,1),vec2(-1,-1),vec2(1,-1));
#ifdef ECONOMY
    const int samples=4;
#else
    const int samples=8;
#endif
    for(int i=0;i<samples;i++) {
        vec3 tap=textureLod(current,uv+taps[i]*reducedPx,0.).xyz;
        float dz=abs(tap.z-centre.z)*stops;
        float w=(i<4?2.:1.)*(1.-smoothstep(.012,.056,dz));
        first+=tap.xy*w;
        second+=tap.xy*tap.xy*w;
        weight+=w;
    }
    vec2 mean=first/weight;
    vec2 effect=mean;
    vec2 centreUV=(floor(uv/px+.001)+.5)*px;
    vec3 ray=vec3((centreUV*2.-1.+lens.zw)/lens.xy,-1.);
    vec3 P=ray*(rangeZ.x*exp2(centre.z*stops));
    vec4 projected=currentToPrevious*vec4(P,1.);
    vec2 prevUV=.5+.5*projected.xy/max(projected.w,.001)+(uv-centreUV);
    if (keep>0. && projected.w>0. && max(abs(prevUV.x-.5),abs(prevUV.y-.5))<.499) {
        vec3 old=textureLod(previous,prevUV,0.).xyz;
        float err=abs(old.z*stops-log2(max(projected.w,rangeZ.x)/rangeZ.x));
        // Repeated subpixel resampling softens contact edges under motion.
        // Shorten history while turning or zooming across a surface.
        float travel=length((prevUV-uv)/reducedPx);
        float trust=keep*(1.-smoothstep(.009,.042,err))*
                    (1.-.55*smoothstep(.35,4.,travel));
        vec2 sigma=sqrt(max(vec2(0.),second/weight-mean*mean));
        vec2 bound=min(sigma*1.4+vec2(.005,.002),vec2(.16,.08));
        effect=mix(effect,clamp(old.xy,mean-bound,mean+bound),trust);
    }
    result=vec4(effect,centre.z,1.);
}`;

const meter = prelude + `
out vec4 result;
uniform sampler2D pyramid, previous;
uniform float dt, keep, centreLod;
void main(){
    float frame=textureLod(pyramid,vec2(.5),14.).a;
    float centre=textureLod(pyramid,vec2(.5),centreLod).a;
    float stops=mix(frame,centre,.38)*10.-8.;
    float desired=clamp(exp2(( -2.1-stops)*.31),.78,1.52);
    float start=textureLod(previous,vec2(.5),0.).r*2.;
    float rate=desired>start?1.55:3.4;
    float e=keep>.0?mix(start,desired,1.-exp(-rate*dt)):desired;
    result=vec4(e*.5,0.,0.,1.);
}`;

const finish = prelude + `
out vec4 result;
uniform sampler2D sceneColor, visibility, pyramid, exposure, zBuffer;
uniform vec2 rangeZ;
uniform float gain, distortion;

vec3 filmic(vec3 x){
    vec3 c=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    float l=dot(c,LUMA);
    // Slightly cooler shade and warm clear-sky highlights.
    c=mix(vec3(l),c,.945);
    c*=mix(vec3(.94,1.,1.04),vec3(1.033,1.,.955),smoothstep(.12,.78,l));
    return clamp(c,0.,1.);
}
vec3 srgb(vec3 x){
    return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(vec3(.0031308),x));
}
void main(){
    vec2 r=uv*2.-1.;
    float r2=dot(r,r);
    vec2 s=.5+.5*r*(1.-distortion*r2);
    vec3 c=texture(sceneColor,s).rgb;
    vec3 effect=texture(visibility,s).rgb;
    float depth=texture(zBuffer,s).r;
    float sceneZ=-log2(1.-depth*(1.-rangeZ.x/rangeZ.y))/log2(rangeZ.y/rangeZ.x);
    float valid=1.-smoothstep(.004,.035,abs(sceneZ-effect.z));
    c*=1.-valid*effect.r;
    c+=vec3(1.,.866,.659)*effect.g*valid;
    vec3 glow=textureLod(pyramid,s,1.5).rgb*.045
             +textureLod(pyramid,s,3.4).rgb*.036
             +textureLod(pyramid,s,5.5).rgb*.022;
    float e=textureLod(exposure,vec2(.5),0.).r*2.;
    c=(c+glow)*e*gain*(1.-.088*r2);
    result=vec4(srgb(filmic(max(c,0.))),1.);
}`;

/**
 * Create a camera-specific chain. Pass dt in seconds and keep the camera
 * aspect/projection current. The presentation destination is the default
 * sRGB display framebuffer. Distortion is settings.distortion.value.
 *
 * Optional sunWorld.shadow contains {map, matrix}. The texture stores
 * red-channel depth. matrix maps world points to homogeneous texture
 * coordinates with the [-1,1] to [0,1] bias already applied.
 *
 * hdrTarget exposes scene-linear radiance before grading or exposure. Check
 * hdr before sending that surface to a wide-gamut compositor. Without
 * EXT_color_buffer_float the fallback clamps everything above SDR white.
 * Temporal history covers visibility and scattering, not geometry AA.
 * The low mode changes the sampling density and fog/contact step counts.
 */
export function makePost(renderer,camera,{low=false}={}){
    const hdr=renderer.extensions.has('EXT_color_buffer_float');
    const type=hdr?THREE.HalfFloatType:THREE.UnsignedByteType;
    const screen=new THREE.WebGLRenderTarget(1,1,{type,
        depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)});
    const raw=new THREE.WebGLRenderTarget(1,1,{type,count:2,depthBuffer:false});
    const pyramid=raw.textures[1];
    pyramid.generateMipmaps=true;
    pyramid.minFilter=THREE.LinearMipmapLinearFilter;
    const history=[],meters=[];
    for(let i=0;i<2;i++){
        history.push(new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false}));
        meters.push(new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false}));
    }
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const flat=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    function pass(frag,values){
        const uniforms=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
        return new THREE.RawShaderMaterial({uniforms,fragmentShader:frag,vertexShader:vert,
            glslVersion:THREE.GLSL3,defines:low?{ECONOMY:1}:{},depthWrite:false,depthTest:false,toneMapped:false,blending:THREE.NoBlending});
    }
    const sizes=new THREE.Vector2(), rangeZ=new THREE.Vector2();
    const precalc=pass(gather,{zBuffer:screen.depthTexture,sceneColor:screen.texture,
        rangeZ,px:new THREE.Vector2(),reducedPx:new THREE.Vector2(),lens:new THREE.Vector4(),
        sunDepth:null,shadows:false,viewToSun:new THREE.Matrix4(),
        sun:new THREE.Vector3(),altitude:new THREE.Vector4(),phase:0});
    const resolve=pass(temporal,{current:raw.texture,previous:null,rangeZ,
        px:precalc.uniforms.px.value,lens:precalc.uniforms.lens.value,reducedPx:precalc.uniforms.reducedPx.value,
        currentToPrevious:new THREE.Matrix4(),keep:0});
    const exposure=pass(meter,{pyramid,previous:null,dt:0,keep:0,centreLod:0});
    const grade=pass(finish,{sceneColor:screen.texture,zBuffer:screen.depthTexture,rangeZ,
        visibility:null,pyramid,exposure:null,gain:1,distortion:.006});
    const triangle=new THREE.Mesh(geom,precalc);
    triangle.frustumCulled=false;
    const prevVP=new THREE.Matrix4();
    const eye=new THREE.Vector3(),priorEye=new THREE.Vector3();
    const axis=new THREE.Vector3(),priorAxis=new THREE.Vector3();
    let tick=0,slot=0;
    function reset(){tick=slot=0;prevVP.identity();}
    function resize(w,h){
        w=Math.max(1,w|0); h=Math.max(1,h|0);
        screen.setSize(w,h);
        const scale=low?Math.max(3,w/600,h/384):Math.max(2,w/960,h/640);
        const x=Math.ceil(w/scale),y=Math.ceil(h/scale);
        raw.setSize(x,y);
        for(const rt of history)rt.setSize(x,y);
        // Meter a central patch of constant angular extent across resolutions.
        exposure.uniforms.centreLod.value=Math.max(0,Math.log2(Math.min(x,y)*.25));
        precalc.uniforms.px.value.set(1/w,1/h);
        precalc.uniforms.reducedPx.value.set(1/x,1/y);
        reset();
    }
    function draw(mat,target){
        renderer.setRenderTarget(target);
        triangle.material=mat;
        renderer.render(triangle,flat);
    }
    function render(scene,dt,sunWorld){
        const dest=renderer.getRenderTarget();
        try{
            renderer.setRenderTarget(screen);
            if(!renderer.autoClear)renderer.clear();
            renderer.render(scene,camera);
            const u=precalc.uniforms, v=resolve.uniforms, m=exposure.uniforms, g=grade.uniforms;
            const proj=camera.projectionMatrix.elements;
            const world=camera.matrixWorld.elements;
            eye.setFromMatrixPosition(camera.matrixWorld);
            axis.setFromMatrixColumn(camera.matrixWorld,2).normalize();
            // Cuts invalidate exposure too. Normal walking and gradual FOV
            // changes while aiming retain history through the old projection.
            if(tick && (priorEye.distanceToSquared(eye)>4 || axis.dot(priorAxis)<.5 ||
                rangeZ.x!==camera.near || rangeZ.y!==camera.far))reset();
            const past=1-slot;
            const step=Math.min(.15,Math.max(0,dt||0));
            rangeZ.set(camera.near,camera.far);
            u.lens.value.set(proj[0],proj[5],proj[8],proj[9]);
            u.altitude.value.set(world[1],world[5],world[9],world[13]);
            u.sun.value.copy(sunWorld).transformDirection(camera.matrixWorldInverse);
            u.shadows.value=!!(sunWorld.shadow?.map && sunWorld.shadow.matrix);
            u.sunDepth.value=sunWorld.shadow?.map||null;
            if(u.shadows.value)u.viewToSun.value.multiplyMatrices(sunWorld.shadow.matrix,camera.matrixWorld);
            u.phase.value=(tick*.61803398875)%1;
            draw(precalc,raw);
            v.currentToPrevious.value.multiplyMatrices(prevVP,camera.matrixWorld);
            v.previous.value=history[past].texture;
            v.keep.value=tick===0?0:Math.min(.88,Math.exp(-step*7));
            draw(resolve,history[slot]);
            m.previous.value=meters[past].texture;
            m.keep.value=tick>0?1:0;
            m.dt.value=step;
            draw(exposure,meters[slot]);
            g.gain.value=renderer.toneMappingExposure;
            g.visibility.value=history[slot].texture;
            g.exposure.value=meters[slot].texture;
            draw(grade,dest);
            prevVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
            priorEye.copy(eye);priorAxis.copy(axis);
            slot=past;
            tick++;
        }finally{renderer.setRenderTarget(dest);}
    }
    function dispose(){
        for(const item of [geom,precalc,resolve,exposure,grade,screen,raw,...history,...meters])item.dispose();
    }
    renderer.getDrawingBufferSize(sizes);
    resize(sizes.x,sizes.y);
    return {render,resize,reset,dispose,hdr,hdrTarget:screen,settings:grade.uniforms};
}
