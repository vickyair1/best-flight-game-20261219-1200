// The Aurora-9: chase-view aircraft, cockpit interior and lit round instruments.
import { clamp } from './world.js';

function shape(ctx, pts, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); ctx.fill();
}
function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}

// Chase view: a detailed low-wing tourer seen from behind-above, banking with roll.
export function drawAircraftChase(ctx, plane, time, particles) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const cx = W / 2, cy = H * 0.605 + plane.pitch * H * 0.1;
  const s = H / 720;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(plane.roll * 0.96); ctx.scale(s * 0.8, s * 0.8);
  // Exhaust puffs stream from the cowling.
  for (const p of particles) {
    ctx.fillStyle = `rgba(240,246,250,${p.alpha * 0.4})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  // Main wing with dihedral, ailerons and tip tanks.
  const wing = grad(ctx, -330, 0, 330, 0, [[0, '#0e7c86'], [0.5, '#17a8b4'], [1, '#0e7c86']]);
  shape(ctx, [[-26, -6], [-322, 34], [-338, 58], [-300, 74], [-30, 44]], wing);
  shape(ctx, [[26, -6], [322, 34], [338, 58], [300, 74], [30, 44]], wing);
  shape(ctx, [[-322, 34], [-338, 58], [-300, 74], [-286, 52]], '#ff7a2f');
  shape(ctx, [[322, 34], [338, 58], [300, 74], [286, 52]], '#ff7a2f');
  ctx.strokeStyle = 'rgba(6,50,60,0.55)'; ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 120, 22); ctx.lineTo(side * 292, 60); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 205, 8); ctx.lineTo(side * 222, 52); ctx.stroke();
  }
  // Navigation lights: red left, green right, white strobe.
  const strobe = (time * 1.4) % 1 < 0.07;
  for (const [x, col] of [[-330, '#ff4040'], [330, '#35e065']]) {
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(x, 52, 6, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  if (strobe) { ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 26;
    ctx.beginPath(); ctx.arc(0, 118, 6, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
  // Tailplane and fin with the Aurora sunburst.
  shape(ctx, [[-14, 96], [-138, 122], [-146, 140], [-16, 128]], '#128794');
  shape(ctx, [[14, 96], [138, 122], [146, 140], [16, 128]], '#128794');
  shape(ctx, [[-7, 62], [0, -2], [9, 58], [12, 124], [-12, 124]], grad(ctx, 0, 0, 0, 124, [[0, '#ffb020'], [1, '#ff7a2f']]));
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(0, 84, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.arc(0, 84, 7.5, 0, 7); ctx.fill();
  // Fuselage, spine stripe and registration.
  shape(ctx, [[-30, -118], [30, -118], [36, -30], [26, 66], [13, 132], [-13, 132], [-26, 66], [-36, -30]],
    grad(ctx, -36, 0, 36, 0, [[0, '#dfe9ec'], [0.38, '#ffffff'], [0.62, '#f2f6f7'], [1, '#b9ccd2']]));
  shape(ctx, [[-30, -52], [30, -52], [34, -18], [-34, -18]], '#ff7a2f');
  shape(ctx, [[-34, -18], [34, -18], [35, -6], [-35, -6]], '#ffb020');
  ctx.fillStyle = '#14586b'; ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('AURORA-9', 0, 52);
  // Bubble canopy with sky reflection and pilot silhouette.
  const canopy = grad(ctx, 0, -112, 0, -34, [[0, '#bfeaf7'], [0.45, '#4fa8c8'], [1, '#175d7e']]);
  ctx.fillStyle = canopy; ctx.beginPath();
  ctx.ellipse(0, -72, 27, 44, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(10,50,66,0.8)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath();
  ctx.ellipse(-10, -92, 8, 20, -0.35, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(16,34,46,0.9)'; ctx.beginPath(); ctx.arc(0, -66, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2f6f7'; ctx.beginPath(); ctx.arc(0, -72, 11, Math.PI, 0); ctx.fill();
  // Propeller blur disc, blades and spinner ahead of the cowling.
  ctx.fillStyle = 'rgba(220,238,246,0.20)'; ctx.beginPath(); ctx.ellipse(0, -128, 118, 17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(240,250,255,0.5)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, -128, 118, 17, 0, 0, 7); ctx.stroke();
  const bladeA = time * 46;
  ctx.strokeStyle = 'rgba(28,38,46,0.85)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const a = bladeA + k * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(0, -128);
    ctx.lineTo(Math.cos(a) * 112, -128 + Math.sin(a) * 15); ctx.stroke();
  }
  ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.ellipse(0, -128, 13, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(-4, -132, 4.5, 3, -0.4, 0, 7); ctx.fill();
  // Landing gear when lowered.
  if (plane.gear > 0.05) {
    ctx.strokeStyle = '#39434c'; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 52, 48); ctx.lineTo(side * 66, 48 + 44 * plane.gear); ctx.stroke();
      ctx.fillStyle = '#22282e'; ctx.beginPath();
      ctx.ellipse(side * 68, 54 + 44 * plane.gear, 11, 15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(side * 68, 54 + 44 * plane.gear, 5, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

// One lit round gauge with ticks, numbers and a needle.
export function drawGauge(ctx, x, y, r, label, value, min, max, unit, redFrom = null) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#10161c'; ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a5866'; ctx.lineWidth = 2.5; ctx.stroke();
  const face = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  face.addColorStop(0, '#26313c'); face.addColorStop(1, '#121a22');
  ctx.fillStyle = face; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  if (redFrom !== null) {
    ctx.strokeStyle = '#ff5545'; ctx.lineWidth = r * 0.11;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, a0 + (a1 - a0) * (redFrom - min) / (max - min), a1); ctx.stroke();
  }
  ctx.fillStyle = '#e8f2f7'; ctx.strokeStyle = '#cfe0ea'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (a1 - a0) * i / 10, big = i % 2 === 0;
    ctx.lineWidth = big ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * (big ? 0.74 : 0.8), Math.sin(a) * r * (big ? 0.74 : 0.8));
    ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); ctx.stroke();
    if (big) { ctx.font = `700 ${r * 0.24}px system-ui, sans-serif`;
      ctx.fillText(String(Math.round(min + (max - min) * i / 10)), Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58); }
  }
  const t = clamp((value - min) / (max - min), 0, 1), na = a0 + (a1 - a0) * t;
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-Math.cos(na) * r * 0.18, -Math.sin(na) * r * 0.18);
  ctx.lineTo(Math.cos(na) * r * 0.8, Math.sin(na) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#e8f2f7'; ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, 7); ctx.fill();
  ctx.font = `700 ${r * 0.2}px system-ui, sans-serif`; ctx.fillStyle = '#9fd8e8';
  ctx.fillText(label, 0, r * 0.56);
  ctx.font = `600 ${r * 0.17}px system-ui, sans-serif`; ctx.fillStyle = '#7d94a6';
  ctx.fillText(unit, 0, r * 0.79);
  ctx.restore();
}

// Artificial horizon: sky/ground ball that rolls and pitches with the aircraft.
export function drawAttitude(ctx, x, y, r, plane) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#10161c'; ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a5866'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip();
  ctx.rotate(-plane.roll); ctx.translate(0, plane.pitch * r * 1.5);
  ctx.fillStyle = grad(ctx, 0, -r * 2, 0, 0, [[0, '#2f7fc4'], [1, '#7fc4e8']]);
  ctx.fillRect(-r * 2, -r * 2.4, r * 4, r * 2.4);
  ctx.fillStyle = grad(ctx, 0, 0, 0, r * 2, [[0, '#a8733c'], [1, '#6e4a26']]);
  ctx.fillRect(-r * 2, 0, r * 4, r * 2.4);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 2, -1.6, r * 4, 3.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  for (const dy of [-0.5, -0.25, 0.25, 0.5]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.34, dy * r); ctx.lineTo(r * 0.34, dy * r); ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = r * 0.08; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.72, 0); ctx.lineTo(-r * 0.22, 0); ctx.lineTo(0, r * 0.16);
  ctx.lineTo(r * 0.22, 0); ctx.lineTo(r * 0.72, 0); ctx.stroke();
  ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(0, 0, r * 0.07, 0, 7); ctx.fill();
  ctx.fillStyle = '#9fd8e8'; ctx.font = `700 ${r * 0.19}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText('ATTITUDE', 0, r * 0.82);
  ctx.restore();
}

// Cockpit: windshield frame, glareshield, six-pack panel, yoke and throttle quadrant.
export function drawCockpit(ctx, plane, time) {
  const W = ctx.canvas.width, H = ctx.canvas.height, s = H / 720;
  const headingDeg = ((plane.yaw * 180 / Math.PI) % 360 + 360) % 360;
  // Windshield pillars and centre post.
  ctx.fillStyle = '#1c242e';
  shape(ctx, [[0, 0], [W * 0.085, 0], [W * 0.045, H * 0.78], [0, H * 0.86]], '#1c242e');
  shape(ctx, [[W, 0], [W * 0.915, 0], [W * 0.955, H * 0.78], [W, H * 0.86]], '#1c242e');
  shape(ctx, [[0, 0], [W, 0], [W, H * 0.045], [W * 0.62, H * 0.02], [W * 0.38, H * 0.02], [0, H * 0.045]], '#232d38');
  ctx.fillStyle = 'rgba(160,220,245,0.10)';
  shape(ctx, [[W * 0.1, H * 0.06], [W * 0.34, H * 0.03], [W * 0.2, H * 0.62], [W * 0.07, H * 0.7]], 'rgba(160,220,245,0.10)');
  // Glareshield and main panel.
  const panelY = H * 0.635;
  shape(ctx, [[W * 0.03, H], [W * 0.07, panelY], [W * 0.93, panelY], [W * 0.97, H]],
    grad(ctx, 0, panelY, 0, H, [[0, '#2c3742'], [0.16, '#1d262f'], [1, '#121920']]));
  ctx.fillStyle = '#39434e'; ctx.fillRect(W * 0.07, panelY, W * 0.86, 7 * s);
  // Annunciator lamps.
  const lamps = [['GEAR', plane.gear > 0.9 ? '#35e065' : '#5a4632'], ['FLAP', plane.flaps > 0.1 ? '#ffb020' : '#5a4632'],
    ['STALL', plane.stalled ? '#ff4040' : '#5a4632'], ['RING', '#2fb9dd'], ['GPS', '#35e065']];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lamps.forEach(([label, col], i) => {
    const x = W * (0.335 + i * 0.082), y = panelY + 30 * s;
    ctx.fillStyle = '#0d1218'; ctx.beginPath(); ctx.roundRect(x - 42 * s, y - 15 * s, 84 * s, 30 * s, 6 * s); ctx.fill();
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10 * s;
    ctx.font = `800 ${15 * s}px system-ui, sans-serif`; ctx.fillText(label, x, y + 1);
    ctx.shadowBlur = 0;
  });
  // Six-pack instruments.
  const gy = panelY + 96 * s, gr = 48 * s;
  drawGauge(ctx, W * 0.245, gy, gr, 'SPEED', plane.speedKt, 0, 200, 'KNOTS', 168);
  drawAttitude(ctx, W * 0.385, gy, gr, plane);
  drawGauge(ctx, W * 0.525, gy, gr, 'ALT', plane.altFt / 100, 0, 60, 'x100 FT');
  drawGauge(ctx, W * 0.245, gy + 104 * s, gr * 0.92, 'HDG', headingDeg / 10, 0, 36, 'x10 DEG');
  drawGauge(ctx, W * 0.385, gy + 104 * s, gr * 0.92, 'V/S', plane.vsFpm / 100, -20, 20, 'x100 FPM');
  drawGauge(ctx, W * 0.525, gy + 104 * s, gr * 0.92, 'RPM', plane.rpm / 100, 0, 30, 'x100');
  // Moving-map GPS screen on the right of the panel.
  const mx = W * 0.665, my = panelY + 52 * s, mw = W * 0.205, mh = 196 * s;
  ctx.fillStyle = '#0a141c'; ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10 * s); ctx.fill();
  ctx.strokeStyle = '#2fb9dd'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#0e3a52'; ctx.fillRect(mx + 6, my + 6, mw - 12, mh - 12);
  ctx.fillStyle = '#3f9e5f';
  for (const [ix, iz, ir] of [[0.5, 0.62, 0.13], [0.24, 0.34, 0.1], [0.78, 0.42, 0.09], [0.55, 0.14, 0.11], [0.3, 0.85, 0.07], [0.8, 0.82, 0.08]]) {
    ctx.beginPath(); ctx.ellipse(mx + mw * ix, my + mh * iz, mw * ir, mh * ir * 0.8, 0.4, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(mx + mw * 0.5, my + mh * 0.78);
  ctx.quadraticCurveTo(mx + mw * 0.28, my + mh * 0.4, mx + mw * 0.55, my + mh * 0.16); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff'; ctx.font = `800 ${14 * s}px system-ui, sans-serif`; ctx.textAlign = 'left';
  ctx.fillText('AURORA GPS', mx + 14 * s, my + 22 * s);
  ctx.fillStyle = '#ffd34d'; ctx.beginPath();
  ctx.arc(mx + mw * 0.5, my + mh * 0.78, 5 * s, 0, 7); ctx.fill();
  // Yoke that turns with roll, throttle lever with throttle.
  ctx.save(); ctx.translate(W * 0.385, H * 1.005); ctx.rotate(plane.roll * 0.85);
  ctx.strokeStyle = '#141a20'; ctx.lineWidth = 17 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-108 * s, -64 * s); ctx.quadraticCurveTo(0, -18 * s, 108 * s, -64 * s); ctx.stroke();
  ctx.strokeStyle = '#2c3742'; ctx.lineWidth = 12 * s;
  ctx.beginPath(); ctx.moveTo(-108 * s, -64 * s); ctx.quadraticCurveTo(0, -18 * s, 108 * s, -64 * s); ctx.stroke();
  ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(0, -34 * s, 17 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a08'; ctx.font = `900 ${17 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText('A', 0, -28 * s);
  ctx.restore();
  const tx = W * 0.615, ty = panelY + 262 * s;
  ctx.fillStyle = '#0d1218'; ctx.beginPath(); ctx.roundRect(tx - 20 * s, ty - 62 * s, 40 * s, 124 * s, 9 * s); ctx.fill();
  ctx.strokeStyle = '#39434e'; ctx.lineWidth = 2; ctx.stroke();
  const leverY = ty + 44 * s - plane.throttle * 88 * s;
  ctx.strokeStyle = '#8fa5b5'; ctx.lineWidth = 7 * s;
  ctx.beginPath(); ctx.moveTo(tx, ty + 50 * s); ctx.lineTo(tx, leverY); ctx.stroke();
  ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.ellipse(tx, leverY, 21 * s, 14 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#9fd8e8'; ctx.font = `700 ${13 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText('THR', tx, ty + 78 * s);
  // Compass card on the glareshield.
  ctx.fillStyle = '#0d1218'; ctx.beginPath(); ctx.roundRect(W / 2 - 52 * s, panelY - 44 * s, 104 * s, 40 * s, 8 * s); ctx.fill();
  ctx.fillStyle = '#ffd34d'; ctx.font = `900 ${24 * s}px system-ui, sans-serif`;
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, W / 2, panelY - 23 * s);
}
