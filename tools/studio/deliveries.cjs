#!/usr/bin/env node
// Transfer for the Wine Street, market, bakery and Well Street floor goods.
// node tools/studio/deliveries.cjs --bake /path/to/nearfield /output/folder
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('../three-classic.cjs');
const {atlas}=require('./contact-bake.cjs');
const root=path.join(__dirname,'../../src'),assets=path.join(root,'assets/props/vellara');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const seed=read('game.js').match(/^function rng32\(.+$/m)[0];
const kit=['cooper','pears','trough','deliveries'].map(k=>read('environment/vellara-'+k+'.js')).join('\n');
const loadKit=(context={})=>vm.runInNewContext(seed+'\n'+kit+
  '\n({vellaraDeliveryKinds,vellaraParcel,vellaraDeliveryLight,vellaraDeliveries,vellaraMerchant})',{THREE,...context});

// Diffuse estimates of the physical stock. Glass still reflects the
// shop's specular probe at runtime. The tracer sees its dark green body.
const pigments={vellaraBoards:'#aa825f',vellaraDuck:'#e2dfd8',vellaraCrust:'#c18445',
  vellaraGazette:'#dbc6a1',vellaraEtichette:'#ceba96',counterSkin:'#dbc658',counterLeaf:'#739546'};
function reflectance(key,g,tint){
  const color=new THREE.Color(tint).convertSRGBToLinear();
  if(pigments[key])color.multiply(new THREE.Color(pigments[key]).convertSRGBToLinear());
  const weight=key==='metal'?.14:.81;
  return color.toArray().map(c=>Math.max(.018,c*weight));
}
function run(args){
  const [action,tracer,out]=args,check=action==='--check';
  if(!check&&!(action==='--bake'&&tracer&&out))throw Error('Use --check or --bake TRACER OUT_DIR');
  const {vellaraDeliveryKinds:kinds,vellaraParcel:generate}=loadKit();
  const records=Array.from(kinds).flatMap(kind=>[false,true].map(east=>({
    kind,east,build:put=>generate(put,kind,east)
  })));
  atlas('deliveries',check?assets:path.resolve(out),records,tracer,reflectance);
}
if(require.main===module)run(process.argv.slice(2));
module.exports={loadKit};
