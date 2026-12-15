#!/usr/bin/env node
// Bake the oak caps and their actual Kogus glazes as six individual sets.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const THREE=require('../three-classic.cjs');
const {atlas}=require('./contact-bake.cjs');
const root=path.join(__dirname,'../../src');
const read=name=>fs.readFileSync(path.join(root,'environment',name+'.js'),'utf8');
const layout=new Function('THREE',read('props')+'\n'+read('vellara-crockery').replace(
  /@@SALVO_ASSET:(assets\/props\/vellara\/kogus\/\w+\.bin)@@/g,
  (_,name)=>fs.readFileSync(path.join(root,name)).toString('base64'))+'\nreturn vellaraCrockery;')(THREE);

const pigment={vellaraBowl:'#c4955d',vellaraJug:'#95392c',vellaraOak:'#a67c5b'};
function reflectance(key,g,tint){
  const c=new THREE.Color(tint).convertSRGBToLinear();
  c.multiply(new THREE.Color(pigment[key]).convertSRGBToLinear());
  return c.toArray().map(v=>Math.max(.015,.81*v));
}
const [action,tracer,out]=process.argv.slice(2),check=action==='--check';
if(check?tracer:!(action==='--bake'&&tracer&&out))throw Error('Use --check or --bake TRACER OUT_DIR');
const target=check?path.join(root,'assets/props/vellara/kogus'):path.resolve(out);
atlas('shelves',target,layout.ids.map(room=>({room,build:emit=>layout.shelf(room,emit)})),tracer,reflectance);
