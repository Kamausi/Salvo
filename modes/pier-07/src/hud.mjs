// Canvas pixels in, no implicit clear. Call after rendering the 3D view so the
// camera matrices describe this frame. The same drawing works over HDR or SDR.
const paper = '#fffdf4', amber = '#ffba64', danger = '#ff664f';
const pair = n => String(n).padStart(2, '0');
const turn = 2 * Math.PI;

// Project the nearest remaining opponent into camera space. A behind-camera objective
// calls for a turn, even when projecting it would put it inside the screen.
function direction(ctx, camera, target, w, h) {
  if (!camera || !target) return;
  const a = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements;
  const [x,y,z] = target;
  const cx = a[0]*x + a[4]*y + a[8]*z + a[12];
  const cy = a[1]*x + a[5]*y + a[9]*z + a[13];
  const cz = a[2]*x + a[6]*y + a[10]*z + a[14];
  const dx = cx * p[0], dy = -cy * p[5];
  if (cz < 0 && Math.max(Math.abs(dx), Math.abs(dy)) <= -cz) return;
  const angle = Math.atan2(dy*h, (dx + (cx < 0 ? -1 : 1)*Math.max(0,cz))*w);
  const vx = Math.cos(angle), vy = Math.sin(angle);
  const t = Math.min(.445*w / Math.abs(vx), .375*h / Math.abs(vy));
  ctx.save();
  ctx.translate(w/2 + t*vx, h/2 + t*vy);
  ctx.rotate(angle);
  ctx.fillStyle = amber;
  ctx.beginPath();
  ctx.moveTo(5, 0); ctx.lineTo(-5, -5); ctx.lineTo(-2, 0);
  ctx.lineTo(-5, 5); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The game reports source yaw relative to the player. Zero is straight ahead
// and positive angles are clockwise in canvas coordinates.
function alertArc(ctx, damage, yaw) {
  ctx.save();
  ctx.rotate(yaw);
  ctx.globalAlpha = Math.min(1, 1.6*damage);
  ctx.beginPath();
  ctx.moveTo(-38, -72);
  ctx.quadraticCurveTo(0, -103, 38, -72);
  ctx.quadraticCurveTo(0, -89, -38, -72);
  ctx.fillStyle = danger;
  ctx.fill();
  ctx.restore();
}

function reticle(ctx, state) {
  const {aim=0, hit=0, kill=0, flash=0, reloading=0} = state;
  const d = 7 - 3*aim + 5*flash;
  ctx.save();
  ctx.fillStyle = paper;
  ctx.beginPath(); ctx.arc(0, 0, 1.55, 0, turn); ctx.fill();
  ctx.strokeStyle = paper;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = .9 - aim*.5;
  ctx.beginPath();
  for (let i=0; i<4; i++) {
    ctx.moveTo(d, 0); ctx.lineTo(d + 5, 0);
    ctx.rotate(Math.PI/2);
  }
  ctx.stroke();
  const confirm = Math.max(hit,kill);
  if (confirm > 0) {
    ctx.globalAlpha = Math.min(1, confirm*2);
    ctx.strokeStyle = kill > 0 ? amber : paper;
    ctx.lineWidth = kill > 0 ? 2.6 : 1.7;
    ctx.rotate(Math.PI/4);
    const r = 10 + 5*(1-confirm);
    ctx.beginPath();
    for (let i=0; i<4; i++) {
      ctx.moveTo(r, 0); ctx.lineTo(r+(kill > 0 ? 10 : 6), 0);
      ctx.rotate(Math.PI/2);
    }
    ctx.stroke();
    ctx.rotate(-Math.PI/4);
  }
  if (reloading > 0) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 23, -turn/4, turn*(.75 - reloading/1.65));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHUD(ctx, w, h, state, camera) {
  if (!state || w <= 0 || h <= 0) return;
  const {hits,total,score,seconds,ammo,capacity,reserve=0,combo,done,reloading,nearest,
         health=100,damage=0,damageYaw=0} = state;
  const scale = Math.min(Math.max(.8, h/840), w/450);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  w /= scale; h /= scale;
  ctx.shadowColor = 'rgba(6,16,20,.95)';
  ctx.shadowOffsetY = scale;
  ctx.shadowBlur = 3*scale;
  ctx.textBaseline = 'alphabetic';
  const x = Math.round(Math.min(w*.035, 42)), y = Math.round(h*.05);
  function type(text, px, py, size, color=paper, align='left') {
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.font = (size < 16 ? 'bold ' : '600 ') + size + 'px Arial, sans-serif';
    // Preserve legibility against bright clouds without an opaque HUD panel.
    ctx.strokeStyle = 'rgba(8,20,23,.48)';
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, px, py);
    ctx.fillText(text, px, py);
  }

  // Objective and score stay together so the remaining time can be read alone.
  ctx.fillStyle = amber;
  ctx.fillRect(x, y, 3, 19);
  type(pair(hits), x+13, y+19, 26);
  type('/ ' + pair(total), x+47, y+18, 16);
  type('KILLS', x+87, y+18, 13);
  type(score + '  PTS', x+13, y+40, 14);
  if (combo > 1) type('×' + combo, x+98, y+40, 14, amber);
  const t = Math.max(0,Math.ceil(seconds - 1e-8));
  type(pair(Math.floor(t/60))+':'+pair(t%60), w-x, y+19, 24, t<=10 ? amber : paper, 'right');

  const right = w-x, base = h-y;
  const life = Math.max(0, Math.min(100, Math.ceil(health)));
  const color = life<=25 ? danger : life<=50 ? amber : paper;
  ctx.fillStyle = color;
  ctx.fillRect(x, base-30, 16, 5);
  ctx.fillRect(x+5.5, base-35.5, 5, 16);
  type(String(life), x+24, base-17, 28, color);
  const low = ammo <= capacity*.2;
  type(pair(ammo), right-52, base-17, 31, low ? amber : paper, 'right');
  type('/ '+pair(reserve), right, base-18, 17, paper, 'right');
  if (reloading) type('RELOADING', right-102, base-19, 12, amber, 'right');
  else if (!ammo && !reserve) type('EMPTY', right-102, base-19, 12, danger, 'right');

  // Keep the two meters the same width regardless of magazine capacity.
  function meter(start, fraction, sections, tint) {
    const pitch = 112/sections;
    ctx.fillStyle = 'rgba(7,17,20,.48)';
    ctx.fillRect(start, base-6, 112, 6);
    ctx.fillStyle = tint;
    for (let i=0; i<sections; i++) {
      const amount = Math.max(0,Math.min(1,fraction*sections-i));
      if (amount>0) ctx.fillRect(start + i*pitch + 1, base-5, amount*(pitch-2), 4);
    }
  }
  meter(x, life/100, 4, color);
  meter(right-112, ammo/capacity, 6, low ? amber : paper);
  if (!done) {
    if (!damage) direction(ctx, camera, nearest, w, h);
    ctx.translate(w/2, h/2);
    if (damage>0) alertArc(ctx, damage, damageYaw);
    reticle(ctx, state);
  }
  ctx.restore();
}
