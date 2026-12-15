#!/usr/bin/env python3
"""Review Classic world art from native eye height, offline in Chromium.

python3 tools/test_environments.py index.html --maps 0 3 --out /tmp/maps
python3 tools/test_environments.py --source --maps ferro --view -7 15 -20 2.5 8
python3 tools/test_environments.py --map vellara --tier 3 --surface-audit
For hardware/Mesa on a desktop set DISPLAY and PIER_MESA=1. CHROMIUM chooses
the browser binary. --source expands the working src/ package in memory.
"""
import argparse
import base64
from contextlib import contextmanager
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json
import math
import os
from pathlib import Path
import shutil

from playwright.sync_api import sync_playwright
from trade_views import ALLEYS, DELIVERIES, SHELVES, SHOP_STOCK, TRADE_ROUTE

ROOT = Path(__file__).resolve().parents[1]

# x, z, look X, look Y, look Z. The WebAssembly client supplies the floor.
# Key lane and landmark viewpoints adapted from the archived SALVO map reviews.
VIEWS = {
    'vellara': [('fountain', 1.36, -6.89, 0, 2.2, .17),
                ('alley', -3.74, -7.65, -.11, 2.8, -19.62),
                ('shop', 14.76, -16.41, 18.23, 1.9, -22.12)],
    'ferro': [('clock', -2, 15.45, -8.85, 4.15, 24.8),
              ('transfer', -28.75, -22.32, -20.4, 3.9, -13.35),
              ('yards', 0, -19, -4.6, 2, -2.3)],
    'kessa': [('lodge', -12.82, 13.4, -20.55, 3.55, 20.4),
              ('gate', -20.82, -.56, -11.5, 1.28, -.17),
              ('cabin', -28.9, -2.75, -23.2, 2.5, -9.17)],
    'harra': [('sails', -3.7, -2.5, -9.6, 3.74, 2.6),
              ('palms', -2.92, 5.29, 5.1, 2.78, 16.82),
              ('market', -11, -4, -9.5, 3.5, 7.1)],
    'kestrel': [('chapel', -13.48, -1.46, 0, 5.2, 0),
                ('street', -4.1, 1.9, -10.8, 2.35, 8.35),
                ('road', -36.42, 1.44, -52.35, 1.87, .08)],
    'qarat': [('sails', -3.5, 2, -8, 3.5, 10),
              ('canopy', 6, 1.3, 12, 2.78, -1.2),
              ('caravan', -17, -33, -26, 3.5, -46)],
    'varn': [('signal', -9.94, -55.14, -20.1, 3.25, -50.74),
             ('village', -61.6, 2.56, -54.5, 1.45, 7.27),
             ('town', -10.5, 3.14, -16.85, 1.9, 10.04)],
}

# Native street views. The two wall materials and both poster crops need
# an eye-height inspection, including the far side of each market stall.
INSCRIPTIONS = [
    ('pane-e-pace', -3.48, -11.8, -6, 1.5, -12),
    ('basta-guerra', -4.3, -20, -2, 1.49, -20.15),
    ('vellara', -14.6, -10.25, -17, 1.46, -10),
    ('initials', 14.7, 10, 17, 1.42, 10),
    ('dove', 3.4, 12.2, 6, 1.56, 12),
    ('sailboat', -15.1, 10.4, -18, 1.23, 10.6),
    ('torna-presto', 15.7, -13.81, 18, 1.54, -13.43),
    ('tallies', 4.3, 20, 2, 1.3, 19.82),
    ('lionne', 8.18, -6.98, 7.92, 1.56, -9),
    ('mauzan', 4.1, -23.6, 6, 1.6, -23.34),
]

# Storyboard lenses and sightlines for docs/visual-targets. These supplement
# the wider, locked traversal review. The player eye remains at native height.
# Each tuple is vertical field of view followed by the five camera coordinates.
TARGETS = {
    'vellara': (58, -1.25, -7.51, -.16, 2.18, 0),
    'ferro': (62, -2, 15.45, -8.85, 4.15, 24.8),
    'kessa': (60, -28.9, -2.75, -23.2, 2.5, -9.17),
    'harra': (59, -5.95, 5.23, -15, 1.62, 4.25),
    'kestrel': (60, -47.99, 2.65, -67, 2.78, 4.5),
    'qarat': (59, -17.2, -34.2, -23, 1.9, -49),
    'varn': (53, -7.6, 56.6, -.5, .53, 46.99),
}

# East Little Square, ground floor, standing eye. Labels and lens angles
# stay fixed between lighting passes. The rear mark faces the way out.
BOOKSELLER = [
    ('entry', [9.65, -22.53, 8.8, 1.35, -28.8], 62),
    ('return', [6.88, -29.1, 8.63, 1.19, -23.58], 65),
    ('counter', [6.97, -28.602, 6.402, .983, -28.577], 61),
    ('spines', [7.87, -28.14, 6.38, 1.22, -28.77], 60),
    ('case', [10.49, -28.16, 10.787, 1.239, -29.702], 59),
    ('prints', [10.29, -28.895, 10.8, 1.47, -29.705], 52),
    ('orders', [10.61, -28.836, 10.73, .89, -29.536], 53),
    ('parcels', [10.431, -24.84, 11.439, .245, -26.116], 49),
    ('apron', [9.36, -25.35, 12.475, 1.35, -23.132], 73),
    ('exit', [11.15, -23.649, 11.7, 1.854, -22.18], 50),
    ('threshold', [8.28, -25.83, 6.33, .497, -25.47], 66),
    ('street', [8.2, -17.81, 9.42, 1.54, -29.53], 43),
]

# Door leaves at full, returning and narrow shop widths. The final
# fountain mark checks the wider square. Use the texture tour for roof caps.
JOINERY = [
    ('piazzetta', [8.195, -17.82, 9.43, 1.20, -22.3], 51),
    ('libreria', [9.54, -19.13, 9.5, 1.47, -22.75], 57),
    ('pull', [11.49, -21.38, 11.657, 1.097, -21.799], 31),
    ('bottom-rail', [7.82, -20.63, 7.63, .82, -21.82], 44),
    ('sunlight', [9.81, -20.9, 9.56, .03, -22.85], 51),
    ('from-the-shop', [6.88, -29.1, 8.63, 1.19, -23.58], 65),
    ('west-fold', [4.01, -26.1, 6.05, 1.31, -26.65], 51),
    ('lime', [11.94, -21.28, 12.21, .94, -22], 46),
    ('masonry', [4.44, -23.6, 6, 1.236, -23.34], 56),
    ('market', [8.18, -6.98, 9.6, 1.43, -9], 58),
    ('canal', [-3.48, -11.8, -7.17, 1.45, -12.5], 54),
    ('square', [-1.25, -7.51, -.16, 2.18, 0], 58),
]

# La Fonte from the back of the room, at hand distance, along the wall,
# across Well Street and back to the counter. The second stop matches F.
LA_FONTE = [
    ('la-fonte', [21.96, 28.13, 17.97, .98, 23.22], 61),
    ('east-approach', [20.01, 25.45, 22.11, .985, 22.43], 52),
    ('east-near', [22.53, 23.42, 22.5, .644, 22.32], 50),
    ('east-lip', [21.91, 23.27, 22.396, .79, 22.31], 34),
    ('carafe', [22.335, 22.723, 22.47, .84, 22.31], 29),
    ('profile', [21.02, 22.97, 22.38, .64, 22.31], 41),
    ('return', [19.43, 22.67, 22.47, .93, 22.41], 45),
    ('reflection', [-21.85, -26.61, -22.15, .94, -22.35], 47),
    ('west-service', [-22.47, -23.91, -22.53, .644, -22.32], 45),
    ('west-rim', [-22.59, -22.99, -22.29, .737, -22.32], 38),
    ('behind', [-20.13, -24.58, -22.28, .964, -22.31], 50),
    ('south-counter', [21.04, 23.41, 22.81, 1.07, 26.06], 55),
]

# Tanners' Lane. Inspect the same cuts at an oblique angle and both
# rolled ends from above.
TANNERS_LANE = [
    ('shop', [-8.6, -27.82, -8.45, 1.43, -25.28], 64),
    ('prints', [-7.1, -26.41, -6.94, 1.756, -25.19], 42),
    ('plate', [-8.16, -26.23, -8.08, 1.936, -25.19], 32),
    ('profile', [-9.42, -26.85, -7.81, 1.576, -25.19], 42),
    ('wicker', [-9.45, -26.72, -10.54, 0.58, -25.91], 45),
    ('bench', [-8.34, -26.27, -8.465, 1.113, -25.43], 47),
    ('needle-west', [-7.95, -26.13, -8.425, 1.07, -25.39], 38),
    ('entry', [6.97, 27.31, 9.07, 1.21, 25.37], 57),
    ('stock', [8.76, 27.05, 9.43, 1.07, 25.47], 69),
    ('ends', [9.92, 26.26, 10.56, 0.605, 25.91], 47),
    ('red', [8.16, 26.23, 8.08, 1.936, 25.19], 32),
    ('tissue', [7.1, 26.41, 6.94, 1.756, 25.19], 42),
    ('wheel-east', [9.64, 26.085, 8.72, 1.14, 25.39], 27),
    ('return', [7.14, 26.23, 8.895, 1.57, 28.64], 68),
    ('west-door', [-9.75, -26.22, -6.02, 1.43, -27.0], 68),
    ('east-door', [10.11, 26.69, 6.05, 1.38, 27.06], 65),
]

# The bakery in house 11, both sides of the shop and the return toward
# the door. Check the other kitchen's radio and the heel of the staircase.
BAKERS_ROW = [
    ('bakery', [22.94, 13.49, 18.7, 1.22, 8.51], 54),
    ('side-entry', [23.19, 11.48, 18.37, 1.31, 8.01], 54),
    ('rack', [19.04, 8.41, 18.9, 1.59, 7.26], 49),
    ('over-sacks', [19.48, 8.44, 23.52, 1.15, 14.55], 61),
    ('north-door', [20.65, 6.46, 20.38, 1.41, 9.04], 56),
    ('sieves', [19.13, 9.4, 17.26, 1.355, 8.28], 55),
    ('cupboard', [20.77, 11.96, 18.40, .908, 12.68], 49),
    ('east-board', [22.34, 14.40, 23.53, 1.12, 14.72], 53),
    ('radio', [-22.42, -14.46, -23.55, 1.14, -14.06], 37),
    ('mesh', [18.21, 8.82, 17.22, 1.496, 8.04], 41),
    ('loaves', [18.827, 7.946, 18.909, 1.465, 7.26], 35),
    ('delivery', [19.28, 8.62, 18.99, .456, 7.42], 41),
    ('pegs', [22.29, 14.64, 22.34, 1.67, 15.82], 37),
    ('copper', [22.52, 15.28, 22.52, 1.809, 15.82], 41),
    ('supply', [22.95, 14, 22.33, 1.66, 15.82], 49),
    ('plaster', [20.08, 8.85, 19.12, .962, 7.37], 50),
]


def bakers_interiors():
    """Matched stills on the shop floor and the two rooms directly above it."""
    from upper_review import REVERSE_VIEWS
    marks = {k: (k, pos, fov) for k, pos, fov in BAKERS_ROW + DELIVERIES}
    plan = [
        ('shop', [19.25, 8.31, 21.53, 1.34, 15.55], 59),
        ('hearth', [21.34, 11.19, 20.73, 1.34, 15.76], 55),
        ('list', [20.16, 13.61, 19.16, 1.63, 15.82], 42),
        ('breadlist', [-20.92, -12.57, -21.61, 1.43, -15.78], 46),
        marks['loaves'], marks['madia'],
        ('wool', [20.83, 9.82, 20.94, .024, 11.61], 48),
    ]
    for m in REVERSE_VIEWS.values():
        if m.building in (10, 11):
            plan.append((f'room-{m.building}', [m.building, m.level, *m.waypoints, *m.target], 64))
    return plan


def vellara_rooms():
    """Close studies from the stalls, stair returns and furnished upper floors."""
    from upper_review import BEDROOM_VIEWS, REVERSE_VIEWS
    # Each upper mark supplies the landing and destination on the same floor.
    # The game verifies the route and obtains the eye from the standing pose.
    plan = bakers_interiors()
    for m in BEDROOM_VIEWS.values():
        if m.building in (4, 5, 8, 9, 10, 11, 12, 13, 20, 21):
            plan.append((f'room-bed-{m.building}', [m.building, m.level, *m.waypoints, *m.target], 64))
    for m in REVERSE_VIEWS.values():
        if m.building in (12, 13):
            plan.append((f'room-landing-{m.building}', [m.building, m.level, *m.waypoints, *m.target], 64))
    for offset, side in [(0, -1), (1, 1)]:
        i = 10 + offset
        plan.extend([
            (f'room-rail-{i}', [i, 1, 20*side, 13.9*side, 20.82*side, 10.22*side,
                                22.54*side, 4.61, 7.26*side], 37),
            (f'room-herbs-{i+2}', [i+2, 1, 19*side, 28.26*side, 20.36*side, 25.89*side,
                                   23.76*side, 4.26, 24.40*side], 41),
            (f'packing-{i-2}', [21.93*side, -14.11*side, 23.73*side, 1.626, -14.68*side], 42),
            (f'plates-{i+2}', [17.47*side, 28.09*side, 17.45*side, 1.594, 29.75*side], 50),
            (f'water-{i+2}', [19.34*side, 26.88*side, 16.96*side, .83, 25.16*side], 47),
        ])
    return plan


def vellara_landings():
    """Eight paired cupboard angles and both directions in the remaining bedrooms."""
    from upper_review import BEDROOM_VIEWS, REVERSE_VIEWS
    plan = []
    for i, x, z, a, b in [(13, 18.12, 27.87, 16.4, 27.19), (5, 20.5, -26.8, 19.325, -28.6),
                          (11, 20.2, 11.94, 18.4, 12.67), (21, 9.73, 11.11, 11.6, 10.89)]:
        for j, side in enumerate((1, -1)):
            plan.append((f'drop-{i-j}', [x*side, z*side, a*side, .94, b*side], 53))
    for prefix, views in [('bed', BEDROOM_VIEWS), ('landing', REVERSE_VIEWS)]:
        for m in views.values():
            if m.building in (14, 15, 16, 17, 18, 19, 22, 23):
                plan.append((f'room-{prefix}-{m.building}', [m.building, m.level, *m.waypoints, *m.target], 64))
    return plan


def vellara_crafts():
    """Near studies of the weave, crust, reflected light and wall fittings."""
    from upper_review import BEDROOM_VIEWS
    plan = [
        ('crust', [18.67, 7.96, 18.912, 1.483, 7.26], 28),
        ('scores', [19.09, 11.44, 18.61, .537, 11.15], 25),
        ('binding', [20.68, 9.91, 21.30, .026, 10.78], 25),
        ('medallion', [-20.84, -9.97, -20.94, .026, -11.45], 31),
        ('well-lamp', [18.14, 26.37, 16.45, .537, 25.75], 43),
        ('spring-lamp', [-18.33, -26.03, -16.45, .537, -25.75], 43),
    ]
    for m in BEDROOM_VIEWS.values():
        i = m.building
        if i not in (4, 5, 8, 9, 20, 21):
            continue
        side = 1 if i % 2 else -1
        x, y, z, lens = {4: (23.74, 4.61, -24.81, 28), 8: (21.66, 4.1, -15.72, 27),
                         20: (6.24, 4.52, 11.81, 27)}[i - i % 2]
        plan.append((f'room-study-{i}', [i, 1, *m.waypoints, side*x, y, side*z], lens))
    return plan


# One uninterrupted collapse per district. Reuse the same marks at every
# phase, with simulation-derived eye heights. Each tuple ends in vertical FOV.
COLLAPSE_VIEWS = {
    'ferro': [('', [-14.7,-23.3,-22.1,2.25,-26.4], 56),
              ('side-', [-16.9,-28.65,-21.9,1.74,-26.75], 63),
              ('reverse-', [-28.6,-23.12,-23.9,1.82,-26.35], 66)],
    'vellara': [('', [0,16.15,-8.6,2.81,12.55], 62),
                ('side-', [-3.1,21.6,-9.85,2.66,14.4], 64),
                ('reverse-', [-17.1,4.68,-10.7,2.85,10.96], 67)],
}

# Stop only the continuous match loop. Leave boot and asynchronous asset
# decoding active. Production scripts in the HTML are never rewritten.
SETUP = """tier=>{
  localStorage.setItem('salvo.gfx',String(tier));
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='frame'?0:raf(fn);
  let seed=734;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}"""

LOAD = """async ([map,tier,weather])=>{
  Object.assign(CFG,{team:1,map,mode:0,rules:0,weather,gfx:tier});
  applyQuality();
  const header={...matchHeader(false),seed:17075};
  startSim(false,header);
  views();
  if(MAPID!==map||X.sim_map_id()!==map||builtMap!==map||SIM_MODE!==0)
    throw Error('Wrong simulation map or mode');
  const count=X.sim_box_count();
  const gi=typeof indirectField!=='undefined' && typeof CLASSIC_GI!=='undefined'
    && Object.prototype.hasOwnProperty.call(CLASSIC_GI,map);
  if(typeof indirectField!=='undefined' && indirectField.id!==(gi?map:-1))
    throw Error('Indirect field retained the wrong map');
  if(!count||count!==WORLD_BOXES.length||worldGroup.parent!==scene)
    throw Error('World missing or native box count mismatch');
  $('menu').hidden=true;
  for(const s of soldiers)if(s){s.mesh.visible=false;if(s.marker)s.marker.visible=false}
  const geometries=new Set(), attrs=new Set();
  let meshes=0,vertices=0,triangles=0,bytes=0;
  worldGroup.traverse(o=>{
    if(!o.isMesh)return;
    meshes++;
    const g=o.geometry;
    const positions=g.attributes.position;
    if(!positions?.count)throw Error('Empty world mesh');
    const copies=o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?g.instanceCount:1;
    triangles+=(g.index?.count??positions.count)*copies/3;
    if(geometries.has(g))return;
    geometries.add(g);
    vertices+=positions.count;
    for(const attr of [...Object.values(g.attributes),g.index])if(attr&&!attrs.has(attr.array)){
      attrs.add(attr.array);bytes+=attr.array.byteLength;
    }
    if(!g.boundingSphere)g.computeBoundingSphere();
    const r=g.boundingSphere.radius;
    if(!Number.isFinite(r)||r<0)throw Error('Invalid mesh bound');
  });
  if(!(triangles>0&&bytes>0))throw Error('No geometry');
  if(map===0 && typeof piazzaTree==='function'){
    const leaves=worldGroup.children.find(o=>o.material===MAT.piazzaLeaf);
    const depth=leaves?.customDepthMaterial;
    if(!depth || !depth.alphaTest || depth.alphaTest!==leaves.material.alphaTest ||
       depth.map!==leaves.material.map)throw Error('Canopy cutout and shadow disagree');
    const base=WORLD_BOXES.find(b=>b.kind===7), column=WORLD_BOXES.find(b=>b.kind===11);
    if(!base||!column||!worldGroup.getObjectByName('Vellara / spring and spray'))
      throw Error('Missing native fountain or water');
    // Check the visible masonry and water against the native collision solids.
    // Ignore the decorative outlets over the pool and the moving droplets.
    for(const key of ['vellaraTravertine','vellaraFrieze','vellaraPool']){
      const mesh=worldGroup.children.find(o=>o.material===MAT[key]);
      if(!mesh)throw Error('Missing fountain batch '+key);
      const p=mesh.geometry.attributes.position,eps=.00001;
      let top=0;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),b=y>base.h+eps?column:base;
        if(x<b.x0-eps||x>b.x1+eps||z<b.z0-eps||z>b.z1+eps||y>b.h+eps)
          throw Error(key+' outside the native fountain at '+[x,y,z]);
        top=Math.max(top,y);
      }
      if(key==='vellaraTravertine' && Math.abs(top-column.h)>eps)
        throw Error('Fountain column height changed');
    }
  }
  return {id:map,name:MAPS[map],weather:WEATHER,half:HALF,boxes:count,meshes,gi,
          geometries:geometries.size,vertices,triangles,geometryBytes:bytes};
}"""

# sim_dbg_place keeps velocity, mantle and climb state. Save an independent
# copy of the native spawn pose once, before any ground or landing captures.
IDLE_MOVE = """()=>{
  X.sim_get_move(0);
  return Array.from(new Float32Array(X.memory.buffer,X.sim_move_buf(),33));
}"""

# Walk up from the bottom pad using the real simulation. Do not synthesize
# a camera elevation for the upper floors. This also catches missing slabs.
SHOT = """([x,z,tx,ty,tz,fov,landing,freeze,idle,encoding='png'])=>{
  if(idle && !freeze){
    new Float32Array(X.memory.buffer,X.sim_move_buf(),33).set(idle);
    X.sim_set_move(0);
    X.sim_input_e(0,0,0,0,0,0,0,0,0,0,0);
  }
  if(landing){
    const [id,level]=landing, room=floorplan.rooms.get(id);
    if(!room?.levels[level] || level<1)throw Error('Unknown landing '+landing);
    for(let i=0;i<X.sim_ent_count();i++){
      const o=X.sim_ents()/4+i*X.sim_ent_stride();
      X.sim_set_human(i,1,F[o+16],F[o+18],0,0,0,0,0,0,0,-1);
    }
    const route=room.routes.slice(0,level).flat();
    if(landing.length===6){
      const [, ,x1,z1,x2,z2]=landing;
      route.push({x:x1,z:z1,y:room.levels[level]},{x:x2,z:z2,y:room.levels[level]});
    }
    X.sim_dbg_place(0,route[0].x,route[0].z,0);
    const m=new Float32Array(X.memory.buffer,X.sim_move_buf(),33);
    for(const target of route){
      for(let i=0;;i++){
        X.sim_get_move(0);
        const dx=target.x-m[0],dz=target.z-m[2],d=Math.hypot(dx,dz);
        if(!m[26] || m[7] || m[13] || m[21] || m[28] || m[8]<1.79)
          throw Error('Lost standing posture in '+room.name);
        if(d<.06 && m[6] && Math.abs(m[1]-target.y)<.02)break;
        if(i>=240)throw Error('Stair obstructed in '+room.name);
        const k=d<.06?0:1/Math.max(d,.24);
        X.sim_clear_events();
        X.sim_input_e(0,dx*k,dz*k,0,0,0,0,0,dx/(d||1),0,dz/(d||1));
        X.sim_tick();
      }
    }
    x=m[0];z=m[2];
  }else{
    X.sim_dbg_place(0,x,z,0);
    if(freeze)X.sim_get_move(0);
    else X.sim_tick();
  }
  X.sim_write_state();views();
  const p=(freeze?X.sim_move_buf():X.sim_ents())>>2,feet=Array.from(F.subarray(p,p+3));
  if(!feet.every(Number.isFinite)||Math.hypot(feet[0]-x,feet[2]-z)>.025)
    throw Error('Native camera position rejected: '+feet);
  const height=freeze?F[p+8]:F[(X.sim_state()>>2)+21];
  if(landing && !(Math.abs(height-1.8)<.002))throw Error('Unexpected stair stance height '+height);
  const eyeHeight=(freeze?height:height||1.8)-.18;
  camera.position.set(feet[0],feet[1]+eyeHeight,feet[2]);
  camera.fov=fov;
  camera.updateProjectionMatrix();
  camera.lookAt(tx,ty,tz);
  camera.updateMatrixWorld(true);
  // Run the actual world/post stack with the review camera and no actors,
  // first-person overlay or menu pass. Read the canvas before browser compositing.
  const previous=[updateCamera,updateSoldiers];
  try {
    updateCamera=()=>{};
    // updateSoldiers normally syncs vehicles too. Keep their native poses.
    updateSoldiers=updateTanks;
    renderer.shadowMap.needsUpdate=true;
    frameRest(1/60,1000);
  } finally {[updateCamera,updateSoldiers]=previous}
  const canvas=renderer.domElement, gl=renderer.getContext(), info=renderer.info;
  const vehicles=TANK.groups.filter(g=>g.root.visible).length;
  if(TANK.ready&&vehicles!==X.sim_vehicle_count())throw Error('Vehicle visibility mismatch');
  let depthBits=gl.getParameter(gl.DEPTH_BITS);
  if(POST.on()){
    const lastTarget=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(POST.target());
      depthBits=gl.getParameter(gl.DEPTH_BITS);
    } finally {renderer.setRenderTarget(lastTarget)}
    const packed=POST.stats().resources?.some(r=>r.format==='depth24-stencil8');
    if(packed&&depthBits<24)throw Error('Scene depth precision '+depthBits);
  }
  const air=typeof DEPTH_FX!=='undefined'?DEPTH_FX.stats():{};
  if(air.airMode!==undefined){
    const high=CFG.gfx===3&&qLevel===3&&POST.on();
    // Archived builds only expose airMode and only march the yard.
    const local=MAPID===0&&air.oldTownAir!==undefined;
    if(local&&air.oldTownAir!==high)throw Error('Missing Old Town air composite');
    const mode=(local||MAPID===1)&&high?(WEATHER?-1:renderer.shadowMap.enabled&&sun.shadow.map?.depthTexture?2:1):0;
    if(air.airMode!==mode)throw Error('Unexpected atmosphere '+JSON.stringify(air));
  }
  const frame=canvas.toDataURL('image/'+encoding,.95);
  const error=gl.getError();
  const hasMirror=typeof activeMapReflection!=='undefined' && !!activeMapReflection;
  const planar=hasMirror && activeMapReflection.ready.value ? activeMapReflection.texture.value.image.width : 0;
  const hdr=POST.on()&&POST.target().texture.type===THREE.HalfFloatType;
  const planarHDR=!!planar&&activeMapReflection.texture.value.type===THREE.HalfFloatType;
  if(hasMirror&&activeMapReflection.colorType!==undefined&&planar){
    const half=MAPID===0&&renderer.extensions.has('EXT_color_buffer_float');
    if(planarHDR!==half)throw Error('Unexpected planar reflection precision');
  }
  if(typeof pavement==='function'){
    const expected=MAPID===0||MAPID===1||MAPID===6||(!!WEATHER&&MAPID===4);
    if(expected!==hasMirror)throw Error('Invalid reflection owner for map '+MAPID);
    if(qLevel<2 && planar)throw Error('Unexpected low-tier reflection');
    if(MAPID===0 && Math.hypot(x,z)<10 && qLevel>=2 && renderer.capabilities.isWebGL2 &&
       planar!==(qLevel===3?512:320))throw Error('Missing fountain reflection');
  }
  if(error||gl.isContextLost()||!info.render.triangles||!info.render.calls)
    throw Error('WebGL failure '+error+' '+JSON.stringify(info.render));
  const mini=document.createElement('canvas');mini.width=64;mini.height=36;
  const ctx=mini.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(canvas,0,0,64,36);
  const pixels=ctx.getImageData(0,0,64,36).data;
  // A shader can poison the bloom pyramid while the remaining picture
  // still has full contrast and the driver reports NO_ERROR. Find the
  // largest solid near-black square. Isolated shadows don't fill a square.
  let min=255,max=0,blackSquare=0;
  const above=new Uint8Array(65);
  let diagonal=0;
  for(let i=0;i<pixels.length;i+=4){
    const col=(i/4)%64+1,old=above[col];
    const black=Math.max(pixels[i],pixels[i+1],pixels[i+2])<=2;
    above[col]=black?1+Math.min(old,above[col-1],col===1?0:diagonal):0;
    blackSquare=Math.max(blackSquare,above[col]);
    diagonal=old;
    const l=(pixels[i]+pixels[i+1]*2+pixels[i+2])/4;
    min=Math.min(min,l);max=Math.max(max,l);
  }
  if(max-min<6)throw Error('Blank or flat frame');
  return {feet,eye:camera.position.toArray(),exposure:renderer.toneMappingExposure,target:[tx,ty,tz],fov,width:canvas.width,height:canvas.height,
     planar,hdr,planarHDR,depthBits,vehicles,airMode:air.airMode,drawCalls:info.render.calls,renderedTriangles:info.render.triangles,post:POST.on(),blackSquare,[encoding]:frame};
}"""


# Exercise the real break-event state machine after capturing intact views.
# Restore the temporary event slot and verify that no collision box drifted.
BREAK = """()=>{
  const count=X.sim_box_count();
  const counters={boards:0,barricades:0,geometries:0,released:0}, native=new Float32Array(F.buffer,X.sim_boxes(),count*7).slice();
  const before = Array.from(BRK.g.children);
  for(const [i,box] of WORLD_BOXES.entries())if(box.kind===20){
    const b=BRK.byBox[i]; if(!b||b.planks.length!==6||b.g.parent!==BRK.g)throw Error("Missing barricade "+i);
    counters.barricades++;
    b.g.updateMatrixWorld(true);
    for(const [n,o] of b.planks.entries()){
      counters.boards++;
      const sub=new THREE.Box3();
      o.traverse(c=>{
        const geom=c.geometry;
        if(!geom)throw Error("Missing board mesh");
        if(!SHARED_MATS.has(c.material))throw Error("Untracked kit material");
        counters.geometries++;
        geom.addEventListener('dispose',()=>{counters.released++});
        for(const attr of Object.values(geom.attributes))
          if(!attr.array.every(Number.isFinite))throw Error('Bad barricade vertex');
        const p=new THREE.Vector3();
        for(let j=0;j<geom.attributes.position.count;j++){
          p.fromBufferAttribute(geom.attributes.position,j).applyMatrix4(c.matrixWorld);sub.expandByPoint(p);
        }
      });
      const E=.000015;
      if(sub.max.x>box.x1+E||sub.max.z>box.z1+E||sub.max.y>box.h+E||sub.min.x<box.x0-E||sub.min.z<box.z0-E||sub.min.y<box.y0-E)throw Error("Exceeded native bounds "+i+"."+n);
    }
    const slot=X.sim_events()>>2,saved=F.slice(slot,slot+8);
    try{
      for(const [stage,remaining] of [[1,5],[2,3],[3,0]]){
        F.set([23,i,stage,box.cx,box.h*.6,box.cz,20,0],slot);
        breakEvent(slot);
        if(b.planks.filter(m=>m.visible).length!==remaining)throw Error("Stage "+stage+" visibility");
        let visible=0;
        b.g.traverseVisible(c=>{if(c.isMesh)visible++});
        if(visible!==[0,8,4,0][stage])throw Error("Loose hardware "+i+" stage "+stage+" count "+visible);
      }
    }finally{F.set(saved,slot)}
  }
  clearWorldFx();
  rebuildProps();
  if(before.some(obj=>obj.parent))throw Error("Old barricade retained");
  if(counters.released!==counters.geometries)throw Error("Resource cleanup failed");
  if(!native.every((v,i)=>v===F[(X.sim_boxes()>>2)+i]))throw Error("Native state changed");
  if(counters.barricades!==Object.keys(BRK.byBox).length)throw Error("Incomplete reset");
  for(const b of Object.values(BRK.byBox))if(b.planks.some(m=>!m.visible))throw Error("Failed to restore planks");
  return counters;
}"""

PARAPET = """gone=>{
  const wall=WORLD_BOXES.find(b=>b.kind===3&&b.cz===44.25&&spanRail(b));
  if(!wall)throw Error('Missing mill parapet');
  const id=wall.i+1;
  let leafVertices=0;
  worldGroup.traverse(mesh=>{
    if(mesh.material!==MAT.hedgeLeaf||!mesh.geometry.attributes.bid)return;
    const geom=mesh.geometry, v=geom.attributes.position, tag=geom.attributes.bid;
    for(let i=0;i<v.count;i++){
      if(Math.abs(v.getX(i))>7||Math.abs(v.getZ(i)-44.61)>.68||v.getY(i)<.1)continue;
      if(tag.getX(i)!==id)throw Error('Detached parapet vegetation');
      leafVertices++;
    }
  });
  if(leafVertices<12)throw Error('No mill vine triangles');
  BOX_STATE.d[id*4]=gone?255:0;
  BOX_STATE.t.needsUpdate=renderer.shadowMap.needsUpdate=true;
  return leafVertices;
}"""


@contextmanager
def serve(html):
    # Pass large self-contained builds directly to Chromium over loopback.
    # Only this URL may use the network. Optional services are stubbed below.
    class Package(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != '/classic/index.html':
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(html)))
            self.end_headers()
            self.wfile.write(html)

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(('127.0.0.1', 0), Package) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/classic/index.html'
        finally:
            server.shutdown()
            thread.join()


def parse_map(value):
    if value.isdigit() and int(value) in range(len(VIEWS)):
        return list(VIEWS)[int(value)]
    key = value.strip().lower().partition(' ')[0]
    if key in VIEWS:
        return key
    raise argparse.ArgumentTypeError('Use 0–6 or ' + ', '.join(VIEWS))


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('entry', nargs='?', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--source', action='store_true')
    parser.add_argument('--out', '--output', type=Path, default=Path('environment-review'))
    parser.add_argument('--webp', action='store_true', help='Save the camera frames as WebP at quality 95 (default lossless PNG)')
    parser.add_argument('--maps', '--map', nargs='+', type=parse_map, default=list(VIEWS))
    parser.add_argument('--texture-hashes', action='store_true',
                        help='Include a surface audit with SHA-256 of each decoded or generated texture')
    parser.add_argument('--shader-review', action='store_true',
                        help='Recompile and archive linked WebGL programs after the camera review')
    parser.add_argument('--surface-audit', action='store_true',
                        help='Review room density and texture bindings. Turn in place after capture for undrawn Old Town materials')
    parser.add_argument('--bloom-check',action='store_true',help='Inject two invalid HDR values after capture and check the presented frame')
    parser.add_argument('--restore-check', action='store_true',
                        help='Force WebGL context loss and check restored HDR reflection atlases on the GPU')
    parser.add_argument('--portals', action='store_true', help='Check rendered door and window clearances for Vellara and Ferro')
    parser.add_argument('--collapse',action='store_true',help='Record a local support failure, impact, cover and reset in Ferro or Vellara')
    parser.add_argument('--last-side', action='store_true',
                        help='Keep one wall standing during the Old Town collapse check')
    parser.add_argument('--breakables', action='store_true', help='Audit damage stages and reset')
    parser.add_argument('--pane-cycle', action='store_true',
                        help='Measure daylight in East Well Street before and after a broken window and a restart')
    probes = parser.add_mutually_exclusive_group()
    probes.add_argument('--shop-probe', action='store_const', const='well-street', help='Capture the Well Street counter in linear RGBE')
    probes.add_argument('--bookseller-probe', action='store_const', dest='shop_probe', const='bookseller',
                        help='Capture the Little Square glass reflection in linear RGBE')
    probes.add_argument('--tailor-probe', dest='shop_probe', choices=('tanners-west','tanners-east'),
                        help='Capture one Tanners’ Lane workbench')
    counters = ('well-street', 'bookseller', 'tanners-west', 'tanners-east')
    probes.add_argument('--counter-probes', action='store_const', dest='shop_probe', const='counters',
                        help='Capture Well Street, the bookshop and both Tanners’ Lane counters in one load')
    deliveries = tuple(f'{name}-{side}' for name in ('wine','fruit','well') for side in ('west','east'))
    probes.add_argument('--delivery-probe', dest='shop_probe', choices=deliveries+('all',),
                        help='Capture the six shop deliveries together, or select a location')
    parser.add_argument('--export-light', action='store_true',
                        help='Write static transport inputs in place of camera captures')
    parser.add_argument('--joinery', action='store_true', help='Check Old Town shop fronts and the light at the threshold')
    parser.add_argument('--la-fonte', action='store_true', help='Review both La Fonte ceramic displays from twelve floor marks')
    parser.add_argument('--vellara-landings', action='store_true',
                        help='Inspect the cupboards and both sides of eight upstairs rooms')
    parser.add_argument('--vellara-crafts', action='store_true',
                        help='Inspect wool, crust, bottles and six upstairs wall fittings at standing height')
    parser.add_argument('--vellara-rooms', action='store_true',
                        help='Review bakery walls, loaves, rugs, bedrooms, packing and spring-house details')
    parser.add_argument('--vellara-details', action='store_true',
                        help='Inspect the market, rear shops, east courtyard and side doors from 32 standing positions')
    parser.add_argument('--bakers-row', action='store_true', help='Review the bakery and both worktops from sixteen floor marks')
    parser.add_argument('--bakers-interiors', action='store_true', help='Compare the two bakery interiors and upstairs rooms')
    parser.add_argument('--tanners-lane', action='store_true', help='Review the two tailors from sixteen standing positions')
    parser.add_argument('--shelves', action='store_true', help='Review the ceramic vessels from six floor marks')
    parser.add_argument('--alleys', action='store_true', help='Review all four outlets, citrus and two flowering beds in both directions')
    parser.add_argument('--trade-route', action='store_true', help='Deliveries, shelves, alleys, vehicles, stall and square in one review')
    parser.add_argument('--highlights', action='store_true', help='Selected cameras from the Old Town trade route for paired 4K reviews')
    parser.add_argument('--deliveries', action='store_true', help='Review the ten Old Town shops with deliveries')
    parser.add_argument('--shop-stock', action='store_true', help='Compare the two merchants of each trade and inspect both label prints')
    parser.add_argument('--bookseller', action='store_true', help='Visit the Little Square bookshop at twelve fixed camera marks')
    parser.add_argument('--inscriptions', action='store_true', help='Walk the Old Town graffiti and loan bills')
    parser.add_argument('--targets', action='store_true', help='One storyboard composition per map')
    parser.add_argument('--coverage', action='store_true',
                        help='Check one storyboard, four reverse headings and three traversal marks')
    parser.add_argument('--shots', type=int, choices=(1, 2, 3), default=3)
    parser.add_argument('--landing', type=float, nargs=5, action='append',
                        metavar=('BUILDING','FLOOR','TX','TY','TZ'),
                        help='Walk to an upper landing, then look at a world-space point')
    parser.add_argument('--room', type=float, nargs=9, action='append',
                        metavar=('BUILDING','FLOOR','TURN_X','TURN_Z','X','Z','TX','TY','TZ'),
                        help='Climb stairs, walk via a turn to an upper room and aim at a world-space point')
    parser.add_argument('--view', type=float, nargs=5, action='append', metavar=('X','Z','TX','TY','TZ'))
    parser.add_argument('--tier', type=int, choices=(1, 2, 3), default=2)
    parser.add_argument('--rain', action='store_true', help='Rain where supported by Classic')
    parser.add_argument('--fov', type=float, default=67)
    parser.add_argument('--width', type=int, default=960)
    parser.add_argument('--height', type=int, default=540)
    args = parser.parse_args()
    if not (args.width > 0 and args.height > 0 and 0 < args.fov < 180):
        parser.error('Expected positive dimensions and a field of view between 0 and 180 degrees')
    args.surface_audit |= args.texture_hashes
    upstairs = args.landing or args.room
    if args.surface_audit and (args.shop_probe or args.export_light):
        parser.error('--surface-audit requires a camera capture, which exports skip')
    if args.restore_check and (args.maps!=['vellara'] or args.shop_probe or args.export_light or args.tier!=3):
        parser.error('--restore-check requires a High Old Town camera capture')
    routes = [args.bookseller, args.joinery, args.inscriptions, args.la_fonte, args.bakers_row,
              args.tanners_lane, args.deliveries, args.shop_stock, args.shelves, args.alleys, args.trade_route,
              args.highlights, args.pane_cycle, args.bakers_interiors, args.vellara_details, args.vellara_rooms,
              args.vellara_landings, args.vellara_crafts]
    if any(routes) and (sum(routes)>1 or args.maps!=['vellara'] or args.view or upstairs or args.targets
                        or args.coverage or args.export_light or args.collapse or args.shop_probe):
        parser.error('Choose a single Old Town route with --map vellara and no other camera or export options')
    if args.portals and any(key not in ('vellara', 'ferro') for key in args.maps):
        parser.error('--portals requires --map vellara, ferro or both. Use tools/test_layouts.cjs for the other districts.')
    if upstairs and (args.coverage or args.export_light or args.targets or len(args.maps)!=1):
        parser.error('Use --landing or --room with one --map and optional ground --view marks')
    if args.targets and args.view:
        parser.error('Use --targets or --view separately')
    if args.coverage and (args.targets or args.view or args.export_light or len(args.maps)!=1):
        parser.error('Use --coverage with one --map and no other camera or export options')
    if args.last_side and (not args.collapse or args.maps!=['vellara']):
        parser.error('Use --last-side with --collapse --map vellara')
    if args.collapse and (len(args.maps)!=1 or args.maps[0] not in COLLAPSE_VIEWS or args.view
                          or args.coverage or args.export_light or upstairs or args.targets):
        parser.error('Use --collapse with --map ferro or --map vellara and no other camera options')
    if args.shop_probe and (args.maps!=['vellara'] or args.rain or args.tier!=3 or
                            args.export_light or args.collapse or args.view or upstairs or
                            args.targets or args.coverage or args.portals or args.breakables or args.bloom_check):
        parser.error('Use a reflection probe option with --map vellara --tier 3 and no camera options')
    if args.export_light and (args.rain or args.tier!=3):
        parser.error('Export the static clear-sky geometry with --tier 3 and no --rain')
    if args.shader_review and (args.export_light or args.shop_probe):
        parser.error('--shader-review needs camera views')
    if args.source:
        from bundle import build
        html = build(str(ROOT / 'src'))
    else:
        html = args.entry.read_bytes()
    args.out.mkdir(parents=True, exist_ok=True)
    errors, records = [], []
    report = dict(sha256=sha256(html).hexdigest(), tier=args.tier, maps=records, failures=errors)
    output = args.out / 'environments.json'

    def failure(text):
        errors.append(str(text)[:8000])
        print('FAIL', errors[-1], flush=True)

    def route(r):
        if r.request.url == url:
            r.continue_()
        elif r.request.url == 'http://localhost:8080/v1/leaderboard':
            r.fulfill(json={'players':[]},headers={'Access-Control-Allow-Origin':'*'})
        elif r.request.url.endswith(('/favicon.ico','/classic/modes/pier-07/index.html')):
            r.fulfill(status=204)
        else:
            failure('Blocked request: ' + r.request.url[:180])
            r.abort()

    mesa = os.getenv('PIER_MESA') == '1'
    flags = ['--ignore-gpu-blocklist','--disable-dev-shm-usage']
    flags += ['--use-gl=angle','--use-angle=gl','--disable-software-rasterizer'] if mesa else ['--enable-unsafe-swiftshader']
    with serve(html) as url, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                    headless=not mesa,args=flags)
        report['browser'] = browser.version
        ctx = browser.new_context(viewport={'width':args.width,'height':args.height},
                                  service_workers='block',device_scale_factor=1)
        ctx.route('**/*', route)
        page = ctx.new_page()
        page.set_default_timeout(240000)
        page.on('pageerror', failure)
        page.on('console',lambda msg:failure(msg.text) if msg.type=='error' else None)
        page.add_init_script('('+SETUP+')('+str(args.tier)+')')
        if args.shop_probe in deliveries+('all',):
            # Omit deliveries before static batches combine their parts
            # with the surrounding shop. No other export changes the scene.
            page.add_init_script('globalThis.SALVO_HIDE_DELIVERIES=true;')
        try:
            print('Loading',len(html),'bytes',flush=True)
            page.goto(url, wait_until='domcontentloaded')
            print('Waiting for Classic boot',flush=True)
            page.wait_for_function("typeof BOOTED!=='undefined'&&(BOOTED||BOOT_FAILED)",polling=100)
            if not page.evaluate('BOOTED'):
                raise RuntimeError(page.evaluate("document.getElementById('err').textContent"))
            report['renderer'] = page.evaluate("""() => {
                const gl = renderer.getContext();
                return {three: THREE.REVISION, gl: gl.getParameter(gl.VERSION)};
            }""")
            print('Classic ready', report['renderer'], flush=True)
            if args.source and (report['renderer']['three'] != '187' or 'WebGL 2' not in report['renderer']['gl']):
                raise RuntimeError('Unexpected Classic renderer')
            for visit,key in enumerate(args.maps):
                # Repeating a district in one WebGL context tests cached
                # programs. Preserve both frames for a direct comparison.
                occurrence = args.maps[:visit].count(key) + 1
                suffix = '' if occurrence == 1 else f'-visit{occurrence}'
                try:
                    i = list(VIEWS).index(key)
                    record = page.evaluate(LOAD,[i,args.tier,int(args.rain)])
                    records.append(record)
                    # Changing maps may queue a fresh batch of WebP decodes.
                    # Use a bounded poll, independent of the suspended match loop.
                    page.wait_for_function("typeof environmentTexturesReady!=='function'||environmentTexturesReady()",polling=50)
                    print(key,record['geometries'],'geometries',record['triangles'],'triangles',flush=True)
                    record['views'] = []
                    if args.shop_probe:
                        script = (ROOT/'tools/export_shop_probe.js').read_text()
                        # Both sets restore hidden surfaces after each capture. Only the delivery
                        # set needs its stock omitted when the static room batches are built.
                        groups = {'all': (deliveries, 'deliveryProbes'), 'counters': (counters, 'counterProbes')}
                        sites, group = groups.get(args.shop_probe, ((args.shop_probe,), None))
                        for site in sites:
                            capture = page.evaluate('('+script+')',site)
                            raw = base64.b64decode(capture.pop('data'), validate=True)
                            if len(raw)!=128*64*4:
                                raise ValueError('Unexpected shop probe resolution')
                            # Measure the shipped RGBE samples before display tone mapping.
                            peak = max((max(raw[i:i+3]) / 255 * 2**(raw[i+3] - 128)
                                        for i in range(0, len(raw), 4) if raw[i+3]), default=0)
                            if peak <= 1:
                                raise ValueError(f'{site} lacks an above-white HDR sample (peak {peak})')
                            probe = dict(**capture, peak=peak, sha256=sha256(raw).hexdigest())
                            print(site, probe, flush=True)
                            if group:
                                record.setdefault(group, {})[site] = probe
                            else:
                                record['shopProbe'] = probe
                            file = args.out/(site+'.rgbe')
                            file.write_bytes(raw)
                            if file.read_bytes()!=raw:
                                raise IOError(f'RGBE readback failed for {site}')
                        output.write_text(json.dumps(report, indent=2)+'\n')
                        continue
                    if args.export_light:
                        script = (ROOT / 'tools/export_lighting.js').read_text()
                        data = page.evaluate('(' + script + ')')
                        for suffix in ['scene', 'env']:
                            (args.out / (key + '.' + suffix)).write_text(data[suffix])
                        if key == 'vellara':
                            (args.out/'vellara.supports.json').write_text(json.dumps(data['supports'])+'\n')
                        output.write_text(json.dumps(report, indent=2) + '\n')
                        continue
                    poses = [('view'+str(n),*v) for n,v in enumerate(args.view or [],1)] or ([] if upstairs else VIEWS[key][:args.shots])
                    lens = args.fov
                    if args.inscriptions:
                        poses = INSCRIPTIONS
                    if args.targets:
                        lens, *target = TARGETS[key]
                        poses = [('target', *target)]
                    plan = [(label,coords,lens) for label,*coords in poses]
                    if args.bookseller:
                        plan = BOOKSELLER
                    if args.joinery:
                        plan = JOINERY
                    if args.la_fonte:
                        plan = LA_FONTE
                    if args.vellara_details:
                        plan = json.loads((ROOT / 'docs/visual-targets/vellara-detail-views.json').read_text())
                    if args.bakers_row:
                        plan = BAKERS_ROW
                    if args.tanners_lane:
                        plan = TANNERS_LANE
                    if args.deliveries:
                        plan = DELIVERIES
                    if args.shop_stock:
                        plan = SHOP_STOCK
                    if args.shelves:
                        plan = SHELVES
                    if args.alleys:
                        plan = ALLEYS
                    if args.trade_route:
                        plan = TRADE_ROUTE
                    if args.highlights:
                        marks = {'west-trim', 'demijohn', 'bornholm', 'returns', 'belgrade',
                                 'gazette', 'madia', 'well-ware-east', 'downpipe-west', 'copper-east',
                                 'sage-west', 'yard', 'fruit-stall', 'canopy', 'fountain'}
                        plan = [shot for shot in TRADE_ROUTE if shot[0] in marks]
                        if len(plan) != len(marks):
                            raise ValueError('Missing a camera for the Old Town highlights')
                    if args.coverage:
                        angle,x,z,tx,ty,tz=TARGETS[key]
                        yaw = math.atan2(tx-x,tz-z)
                        plan = [('target',[x,z,tx,ty,tz],angle)]
                        for step in range(1,5):
                            heading = yaw + math.tau*step/5
                            look = [x,z,x+10*math.sin(heading),1.62,z+10*math.cos(heading)]
                            plan.append(('turn-'+str(step*72),look,62))
                        plan.extend((label,coords,67) for label,*coords in VIEWS[key])
                    if args.bakers_interiors:
                        plan = bakers_interiors()
                    if args.vellara_rooms:
                        plan = vellara_rooms()
                    if args.vellara_crafts:
                        plan = vellara_crafts()
                    if args.vellara_landings:
                        plan = vellara_landings()
                    staged = (upstairs or args.bakers_interiors or args.vellara_rooms or
                              args.vellara_crafts or args.vellara_landings)
                    idle = page.evaluate(IDLE_MOVE) if staged else None
                    for n,(building,level,tx,ty,tz) in enumerate(args.landing or [],1):
                        plan.append((f'landing-{building:g}-{level:g}-{n}',[building,level,tx,ty,tz],lens))
                    for n,coords in enumerate(args.room or [],1):
                        plan.append((f'room-{coords[0]:g}-{coords[1]:g}-{n}',coords,lens))
                    if args.pane_cycle:
                        pane = (ROOT / 'tools/check_opening_flux.js').read_text()
                        marks = {}
                        phases = ['intact', 'break']
                        if args.restore_check:
                            phases.append('recovered')
                        plan = [(label,[21.96,25.1,23.03,1.42,22.38],64)
                                for label in [*phases,'reset']]
                    if args.collapse:
                        scenario = (ROOT / 'tools/check_collapse.js').read_text()
                        marks = {}
                        plan = [(prefix+phase,coords,fov)
                                for phase in ['intact','release','fall','impact','settled','reset']
                                for prefix,coords,fov in COLLAPSE_VIEWS[key]]
                    for label,coords,lens in plan:
                        try:
                            landing = coords[:2] if label.startswith('landing-') else None
                            if label.startswith('room-'):
                                landing = coords[:6]
                                coords = [*coords[4:6],*coords[-3:]]
                            if args.collapse and '-' not in label:
                                record.setdefault('collapse',{})[label] = page.evaluate('('+scenario+')',[label,args.last_side])
                            if args.pane_cycle and label!='intact':
                                if label=='recovered':
                                    script = (ROOT / 'tools/check_reflection_restore.js').read_text()
                                    record['restored'] = page.evaluate('(' + script + ')()')
                                record.setdefault('opening',{})[label] = page.evaluate('('+pane+')', label)
                            encoding = 'webp' if args.webp else 'png'
                            freeze = args.collapse or args.pane_cycle
                            data = page.evaluate(SHOT,[*coords,lens,landing,freeze,idle,encoding])
                            image = args.out / f'{i}-{key}-{label}{suffix}.{encoding}'
                            mime, payload = data.pop(encoding).split(',', 1)
                            if mime != f'data:image/{encoding};base64':
                                raise ValueError(f'Unexpected camera encoding {mime}')
                            pixels = base64.b64decode(payload, validate=True)
                            image.write_bytes(pixels)
                            record['views'].append(dict(path=image.name,sha256=sha256(pixels).hexdigest(),**data))
                            if freeze:
                                angle = label.rpartition('-')[0]
                                mark = (data['feet'], data['eye'], data['target'], data['fov'])
                                if mark != marks.setdefault(angle, mark):
                                    failure(f'{image.name} camera moved during damage review')
                            # Calibrated for the eight outdoor Old Town cameras only.
                            # Keep the frame and stats on a failure for diagnosis.
                            if key=='vellara' and not args.view and not args.rain and data['blackSquare']>=5:
                                failure(f"{image.name} contains a {data['blackSquare']}-cell blackout on a 64x36 grid")
                            print(image,data['drawCalls'],'calls',flush=True)
                        except Exception as exc:
                            failure(f'{key}/{label}: {exc}')
                    if args.surface_audit:
                        # Never change the requested shots. Log extra material coverage
                        # separately from the screenshots and their frame statistics.
                        if key == 'vellara' and record['views']:
                            turn = (ROOT / 'tools/cover_surfaces.js').read_text()
                            coverage = page.evaluate('(' + turn + ')')
                            record['surfaceCoverage'] = coverage
                            if coverage['turns']:
                                print(key, len(coverage['turns']), 'additional camera turns for',
                                      len(coverage['initial']), 'materials', flush=True)
                        script = (ROOT / 'tools/inspect_surfaces.js').read_text()
                        audit = page.evaluate('(' + script + ')', {'hashes': args.texture_hashes})
                        record['surfaces'] = audit
                        counts = audit['counts']
                        print(key, counts['bothEdgesPass'], 'of', counts['surfaceTextures'],
                              'surface textures meet', counts['reviewPixels'], 'px on both axes,',
                              counts['belowDensity'], 'of', counts['segments'], 'room surfaces below',
                              counts['reviewTexelsPerMetre'], 'texels/metre', flush=True)
                    if args.portals:
                        script = (ROOT / 'tools/check_portals.js').read_text()
                        record['portals'] = page.evaluate('(' + script + ')')
                        if not record['portals']:
                            failure('No portal geometry on ' + key)
                    if args.breakables:
                        record['breakables'] = page.evaluate(BREAK)
                        if key == 'varn':
                            record['millVineVertices'] = page.evaluate(PARAPET, True)
                            try:
                                data = page.evaluate(SHOT, [*TARGETS[key][1:], TARGETS[key][0]])
                                (args.out/'mill-broken.png').write_bytes(base64.b64decode(
                                    data['png'].split(',')[1], validate=True))
                            finally:
                                page.evaluate(PARAPET, False)
                    if args.bloom_check:
                        script = (ROOT / 'tools/check_bloom.js').read_text()
                        record['bloom'] = page.evaluate('(' + script + ')')
                    if args.shader_review:
                        from glsl_review import REVIEW, archive
                        linked = page.evaluate('(' + REVIEW + ')(renderer)')
                        record['shaders'] = archive(args.out/f'{key}-glsl.zip', linked,
                                                    entrySha256=report['sha256'], map=key,
                                                    tier=args.tier, rain=args.rain)
                        print(key, record['shaders']['programs'], 'programs relinked', flush=True)
                    if args.restore_check and not args.pane_cycle:
                        script = (ROOT / 'tools/check_reflection_restore.js').read_text()
                        record['restored'] = page.evaluate('(' + script + ')()')
                        print('Checked',len(record['restored']),'restored reflection atlases',flush=True)
                except Exception as exc:
                    failure(f'{key}: {exc}')
                output.write_text(json.dumps(report,indent=2)+'\n')
        except Exception as exc:
            failure(exc)
        finally:
            ctx.close()
            browser.close()
            output.write_text(json.dumps(report,indent=2)+'\n')
    if errors:
        raise SystemExit(1)


if __name__=='__main__':
    main()
