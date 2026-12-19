// The Aurora-9: chase-view aircraft with wingtip contrails, cockpit interior
// with a lit six-pack, glass EFIS screens and a moving-map GPS.
import { clamp } from './world.js';
import { THEME } from './atmosphere.js';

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
function line(ctx, pts, style, width) {
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}

// Vapour ribbons streaming from both wingtips — speed you can see.
function drawContrails(ctx, plane, time) {
  const strength = clamp((plane.speedKt - 95) / 80, 0, 1);
  if (strength <= 0.02) return;
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 3; layer++) {
      const spread = layer * 9;
      const ribbon = ctx.createLinearGradient(side * 330, 56, side * 430, 470);
      ribbon.addColorStop(0, `rgba(255,252,248,${0.3 * strength - layer * 0.08})`);
      ribbon.addColorStop(1, 'rgba(255,252,248,0)');
      ctx.fillStyle = ribbon;
      ctx.beginPath();
      ctx.moveTo(side * (322 - spread), 44 + layer * 4);
      ctx.quadraticCurveTo(side * (366 + spread), 190 + Math.sin(time * 3 + side) * 12, side * (402 + spread * 2.4), 392);
      ctx.quadraticCurveTo(side * (380 + spread), 210, side * (338 + spread), 66 + layer * 4);
      ctx.closePath(); ctx.fill();
    }
  }
}

// Chase view: a detailed low-wing tourer seen from behind-above, banking with roll.
export function drawAircraftChase(ctx, plane, time, particles) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const cx = W / 2, cy = H * 0.625 + plane.pitch * H * 0.1;
  const s = H / 720;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(plane.roll * 0.96); ctx.scale(s * 0.88, s * 0.88);
  drawContrails(ctx, plane, time);
  // Exhaust puffs stream from the cowling.
  for (const p of particles) {
    ctx.fillStyle = `rgba(240,246,250,${p.alpha * 0.38})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  // Main wing: swept, tapered, shaded, with panel lines and upturned winglets.
  for (const side of [-1, 1]) {
    const wing = grad(ctx, side * 20, -10, side * 340, 80,
      [[0, '#19b3c0'], [0.45, '#0f93a4'], [0.8, '#0b7284'], [1, '#095a6e']]);
    shape(ctx, [[side * 24, -14], [side * 318, 26], [side * 342, 44], [side * 330, 70], [side * 28, 46]], wing);
    // Sunlit leading-edge highlight.
    line(ctx, [[side * 26, -12], [side * 316, 28], [side * 340, 45]], 'rgba(255,236,200,0.75)', 4);
    // Winglet, orange tip cap and nav-light housing.
    shape(ctx, [[side * 318, 26], [side * 352, -6], [side * 358, 2], [side * 340, 46]], '#ff7a2f');
    shape(ctx, [[side * 300, 62], [side * 330, 70], [side * 342, 44], [side * 316, 40]], '#ff8c42');
    // Aileron + flap hinge lines, spar line, fuel cap, black walkway at the root.
    line(ctx, [[side * 118, 26], [side * 300, 58]], 'rgba(5,44,54,0.6)', 2.6);
    line(ctx, [[side * 196, 2], [side * 214, 50]], 'rgba(5,44,54,0.5)', 2.2);
    line(ctx, [[side * 96, -2], [side * 108, 42]], 'rgba(5,44,54,0.45)', 2.2);
    ctx.fillStyle = 'rgba(5,44,54,0.55)';
    ctx.beginPath(); ctx.ellipse(side * 160, 22, 13, 6, side * 0.12, 0, 7); ctx.fill();
    shape(ctx, [[side * 32, 10], [side * 80, 17], [side * 82, 36], [side * 34, 40]], 'rgba(18,28,36,0.42)');
    // Rivet rows along the spar.
    ctx.fillStyle = 'rgba(230,250,255,0.5)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath(); ctx.arc(side * (70 + i * 27), 8 + i * 4.4, 1.7, 0, 7); ctx.fill();
    }
  }
  // Navigation lights: red left, green right, white strobe — big halos at dusk.
  const strobe = (time * 1.4) % 1 < 0.07;
  const glowBoost = 1 + THEME.windowGlow * 1.6;
  for (const [x, col] of [[-348, '#ff4040'], [348, '#35e065']]) {
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 22 * glowBoost;
    ctx.beginPath(); ctx.arc(x, 20, 7, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  if (strobe) { ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 30 * glowBoost;
    ctx.beginPath(); ctx.arc(0, 142, 6.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
  // Tailplane with orange tips and the tall fin carrying the Aurora sunburst.
  for (const side of [-1, 1]) {
    shape(ctx, [[side * 13, 104], [side * 142, 130], [side * 152, 150], [side * 15, 138]],
      grad(ctx, side * 10, 100, side * 150, 150, [[0, '#15a3b2'], [1, '#0a6a7c']]));
    shape(ctx, [[side * 128, 126], [side * 152, 150], [side * 132, 146], [side * 118, 130]], '#ff7a2f');
    line(ctx, [[side * 30, 122], [side * 128, 142]], 'rgba(5,44,54,0.5)', 2.2);
  }
  shape(ctx, [[-8, 66], [0, -6], [10, 62], [13, 136], [-13, 136]],
    grad(ctx, -12, 0, 14, 136, [[0, '#ffb020'], [0.55, '#ff8c2f'], [1, '#e85d26']]));
  line(ctx, [[0, 4], [2, 130]], 'rgba(120,50,10,0.55)', 2.4);
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(0, 92, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.arc(0, 92, 8.6, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,207,0.9)'; ctx.lineWidth = 2.4;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 17, 92 + Math.sin(a) * 17);
    ctx.lineTo(Math.cos(a) * 23, 92 + Math.sin(a) * 23); ctx.stroke();
  }
  // Fuselage with cylindrical shading, cheatline swoosh, windows and door.
  shape(ctx, [[-31, -124], [31, -124], [38, -34], [28, 72], [14, 142], [-14, 142], [-28, 72], [-38, -34]],
    grad(ctx, -38, 0, 38, 0, [[0, '#b9ccd2'], [0.3, '#f4f8f9'], [0.52, '#ffffff'], [0.78, '#e2ecef'], [1, '#93aab4']]));
  // Warm rim light down the sun side.
  line(ctx, [[-34, -90], [-37, -30], [-27, 66], [-14, 138]], 'rgba(255,196,120,0.85)', 4.5);
  shape(ctx, [[-31, -58], [31, -58], [35, -22], [-35, -22]], '#ff7a2f');
  shape(ctx, [[-35, -22], [35, -22], [36, -9], [-36, -9]], '#ffb020');
  // Cheatline sweeping back to the tail.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#0f93a4'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(side * 33, 2);
    ctx.quadraticCurveTo(side * 27, 70, side * 13, 134); ctx.stroke();
    // Cabin windows behind the canopy.
    ctx.fillStyle = '#17455e';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(side * (27 - i * 3.4), 16 + i * 27, 6.4, 9.5, side * 0.1, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(190,235,250,0.8)';
      ctx.beginPath(); ctx.ellipse(side * (25 - i * 3.4), 12 + i * 27, 2.6, 4.6, side * 0.1, 0, 7); ctx.fill();
      ctx.fillStyle = '#17455e';
    }
  }
  ctx.fillStyle = '#14586b'; ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('AURORA-9', 0, 58);
  ctx.font = '700 12.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(20,88,107,0.75)';
  ctx.fillText('PK-AUR', 0, 122);
  // Cowling intakes and exhaust stain.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#22303a';
    ctx.beginPath(); ctx.ellipse(side * 19, -112, 8.5, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(40,36,32,0.35)';
    ctx.beginPath(); ctx.ellipse(side * 24, -84, 5, 20, side * 0.14, 0, 7); ctx.fill();
  }
  // Bubble canopy: frame pillars, sky reflection streaks, helmeted pilot.
  const canopy = grad(ctx, -28, -116, 28, -36, [[0, '#d9f4fd'], [0.4, '#5fb6d4'], [0.78, '#1d6a8e'], [1, '#123f58']]);
  ctx.fillStyle = canopy; ctx.beginPath();
  ctx.ellipse(0, -74, 28.5, 46, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(10,50,66,0.9)'; ctx.lineWidth = 3.4; ctx.stroke();
  line(ctx, [[-27, -74], [27, -74]], 'rgba(10,50,66,0.75)', 3);
  line(ctx, [[0, -119], [0, -74]], 'rgba(10,50,66,0.6)', 2.6);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath();
  ctx.ellipse(-11, -96, 7.5, 21, -0.38, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,160,0.55)'; ctx.beginPath();
  ctx.ellipse(13, -58, 5.5, 15, -0.3, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(16,34,46,0.92)'; ctx.beginPath(); ctx.arc(0, -66, 11.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2f6f7'; ctx.beginPath(); ctx.arc(0, -72, 11.5, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -70, 11.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  // Propeller: translucent blur disc with tip arcs, three blades, red spinner.
  const disc = ctx.createRadialGradient(0, -134, 6, 0, -134, 124);
  disc.addColorStop(0, 'rgba(225,242,250,0.05)');
  disc.addColorStop(0.82, 'rgba(225,242,250,0.16)');
  disc.addColorStop(0.97, 'rgba(255,240,214,0.34)');
  disc.addColorStop(1, 'rgba(255,240,214,0)');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.ellipse(0, -134, 124, 18.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,220,0.34)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, -134, 122, 17.5, 0, 0, 7); ctx.stroke();
  const bladeA = time * 46;
  ctx.strokeStyle = 'rgba(28,38,46,0.88)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const a = bladeA + k * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(0, -134);
    ctx.lineTo(Math.cos(a) * 116, -134 + Math.sin(a) * 16); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,90,0.9)'; ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 100, -134 + Math.sin(a) * 13.8);
    ctx.lineTo(Math.cos(a) * 116, -134 + Math.sin(a) * 16); ctx.stroke();
    ctx.strokeStyle = 'rgba(28,38,46,0.88)';
  }
  ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.ellipse(0, -134, 14, 10.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-4.5, -138, 5, 3.2, -0.4, 0, 7); ctx.fill();
  // Landing gear with struts, doors and spatted wheels when lowered.
  if (plane.gear > 0.05) {
    for (const side of [-1, 1]) {
      const gy = 52 + 48 * plane.gear;
      line(ctx, [[side * 54, 46], [side * 70, gy]], '#39434c', 7);
      line(ctx, [[side * 54, 46], [side * 70, gy]], '#9fb4c0', 2.6);
      shape(ctx, [[side * 58, 44], [side * 74, 44], [side * 76, gy - 6], [side * 62, gy - 6]], '#e8eff2');
      ctx.fillStyle = '#1d232a'; ctx.beginPath();
      ctx.ellipse(side * 72, gy + 4, 12, 16.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(side * 72, gy + 4, 5.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a6a76'; ctx.beginPath(); ctx.arc(side * 72, gy + 4, 2.4, 0, 7); ctx.fill();
    }
    line(ctx, [[0, -96], [0, -96 + 40 * plane.gear]], '#39434c', 6);
    ctx.fillStyle = '#1d232a'; ctx.beginPath();
    ctx.ellipse(0, -52 + 40 * plane.gear, 9, 13, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// One lit round gauge with ticks, numbers, needle and a glass glare arc.
export function drawGauge(ctx, x, y, r, label, value, min, max, unit, redFrom = null) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#0c1117'; ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 2.6; ctx.stroke();
  const face = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  face.addColorStop(0, '#2b3844'); face.addColorStop(1, '#111922');
  ctx.fillStyle = face; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  if (redFrom !== null) {
    ctx.strokeStyle = '#ff5545'; ctx.lineWidth = r * 0.12;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, a0 + (a1 - a0) * (redFrom - min) / (max - min), a1); ctx.stroke();
  }
  ctx.fillStyle = '#e8f2f7'; ctx.strokeStyle = '#cfe0ea'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (a1 - a0) * i / 10, big = i % 2 === 0;
    ctx.lineWidth = big ? 2.7 : 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * (big ? 0.74 : 0.8), Math.sin(a) * r * (big ? 0.74 : 0.8));
    ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); ctx.stroke();
    if (big) { ctx.font = `700 ${r * 0.24}px system-ui, sans-serif`;
      ctx.fillText(String(Math.round(min + (max - min) * i / 10)), Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58); }
  }
  const t = clamp((value - min) / (max - min), 0, 1), na = a0 + (a1 - a0) * t;
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = r * 0.075; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,176,32,0.7)'; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(-Math.cos(na) * r * 0.18, -Math.sin(na) * r * 0.18);
  ctx.lineTo(Math.cos(na) * r * 0.8, Math.sin(na) * r * 0.8); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e8f2f7'; ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, 7); ctx.fill();
  ctx.font = `700 ${r * 0.2}px system-ui, sans-serif`; ctx.fillStyle = '#9fd8e8';
  ctx.fillText(label, 0, r * 0.56);
  ctx.font = `600 ${r * 0.17}px system-ui, sans-serif`; ctx.fillStyle = '#7d94a6';
  ctx.fillText(unit, 0, r * 0.79);
  ctx.fillStyle = 'rgba(200,235,255,0.13)';
  ctx.beginPath(); ctx.ellipse(-r * 0.34, -r * 0.44, r * 0.52, r * 0.3, -0.6, 0, 7); ctx.fill();
  ctx.restore();
}

// Artificial horizon: sky/ground ball that rolls and pitches with the aircraft.
export function drawAttitude(ctx, x, y, r, plane) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#0c1117'; ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip();
  ctx.rotate(-plane.roll); ctx.translate(0, plane.pitch * r * 1.5);
  ctx.fillStyle = grad(ctx, 0, -r * 2, 0, 0, [[0, '#2f7fc4'], [1, '#8fd0f0']]);
  ctx.fillRect(-r * 2, -r * 2.4, r * 4, r * 2.4);
  ctx.fillStyle = grad(ctx, 0, 0, 0, r * 2, [[0, '#b57e42'], [1, '#6e4a26']]);
  ctx.fillRect(-r * 2, 0, r * 4, r * 2.4);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 2, -1.7, r * 4, 3.4);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.1;
  for (const dy of [-0.5, -0.25, 0.25, 0.5]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.34, dy * r); ctx.lineTo(r * 0.34, dy * r); ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = r * 0.085; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,176,32,0.8)'; ctx.shadowBlur = 7;
  ctx.beginPath(); ctx.moveTo(-r * 0.72, 0); ctx.lineTo(-r * 0.22, 0); ctx.lineTo(0, r * 0.16);
  ctx.lineTo(r * 0.22, 0); ctx.lineTo(r * 0.72, 0); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(0, 0, r * 0.07, 0, 7); ctx.fill();
  ctx.fillStyle = '#9fd8e8'; ctx.font = `700 ${r * 0.19}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText('ATTITUDE', 0, r * 0.82);
  ctx.restore();
}

// Glass EFIS primary flight display: synthetic vision, tapes and flight director.
function drawEfis(ctx, x, y, w, h, plane, s) {
  ctx.fillStyle = '#05090f'; ctx.beginPath(); ctx.roundRect(x - 5 * s, y - 5 * s, w + 10 * s, h + 10 * s, 12 * s); ctx.fill();
  ctx.strokeStyle = '#46586a'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 8 * s); ctx.clip();
  const horizon = y + h * 0.52 + plane.pitch * h * 0.9;
  ctx.save(); ctx.translate(x + w / 2, horizon); ctx.rotate(-plane.roll);
  ctx.fillStyle = grad(ctx, 0, -h, 0, 0, [[0, '#1d6fb8'], [1, '#7cc7ec']]);
  ctx.fillRect(-w, -h * 1.4, w * 2, h * 1.4);
  ctx.fillStyle = grad(ctx, 0, 0, 0, h, [[0, '#8a6234'], [1, '#54381c']]);
  ctx.fillRect(-w, 0, w * 2, h * 1.4);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-w, -1.4, w * 2, 2.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.8;
  for (const dy of [-0.3, -0.15, 0.15, 0.3]) {
    ctx.beginPath(); ctx.moveTo(-w * 0.16, dy * h); ctx.lineTo(w * 0.16, dy * h); ctx.stroke();
  }
  ctx.restore();
  // Speed and altitude tapes on the glass.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [tx, val, unit, col] of [[x + 30 * s, plane.speedKt, 'KT', '#53d8f2'], [x + w - 30 * s, plane.altFt, 'FT', '#57e389']]) {
    ctx.fillStyle = 'rgba(4,14,24,0.72)';
    ctx.beginPath(); ctx.roundRect(tx - 26 * s, y + h * 0.14, 52 * s, h * 0.72, 7 * s); ctx.fill();
    ctx.fillStyle = col; ctx.font = `900 ${21 * s}px system-ui, sans-serif`;
    ctx.fillText(String(Math.round(val)), tx, y + h * 0.47);
    ctx.font = `800 ${11 * s}px system-ui, sans-serif`; ctx.fillStyle = '#cfe9f5';
    ctx.fillText(unit, tx, y + h * 0.47 + 19 * s);
    ctx.strokeStyle = 'rgba(210,238,250,0.65)'; ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      const ty = y + h * 0.47 + i * h * 0.15;
      ctx.beginPath(); ctx.moveTo(tx - 14 * s, ty); ctx.lineTo(tx + 14 * s, ty); ctx.stroke();
    }
  }
  // Flight-director chevron and mode annunciation.
  ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 34 * s, y + h * 0.52); ctx.lineTo(x + w / 2 - 10 * s, y + h * 0.52);
  ctx.lineTo(x + w / 2, y + h * 0.52 + 11 * s); ctx.lineTo(x + w / 2 + 10 * s, y + h * 0.52);
  ctx.lineTo(x + w / 2 + 34 * s, y + h * 0.52); ctx.stroke();
  ctx.fillStyle = '#57e389'; ctx.font = `800 ${12.5 * s}px system-ui, sans-serif`;
  ctx.fillText('FD  AP  GPS', x + w / 2, y + 16 * s);
  // Engine bars along the glass bottom: RPM, manifold, oil, fuel.
  const bars = [['RPM', plane.rpm / 2800, '#ffb020'], ['MAP', plane.throttle, '#53d8f2'],
    ['OIL', 0.72, '#57e389'], ['FUEL', 0.64, '#ffd34d']];
  bars.forEach(([label, v, col], i) => {
    const bx = x + 12 * s + i * (w - 24 * s) / 4, bw = (w - 24 * s) / 4 - 8 * s;
    ctx.fillStyle = 'rgba(4,14,24,0.72)'; ctx.fillRect(bx - 3 * s, y + h - 30 * s, bw + 6 * s, 26 * s);
    ctx.fillStyle = '#9fc6d8'; ctx.font = `700 ${9.5 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'left'; ctx.fillText(label, bx, y + h - 21 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(bx, y + h - 14 * s, bw, 6 * s);
    ctx.fillStyle = col; ctx.fillRect(bx, y + h - 14 * s, bw * clamp(v, 0, 1), 6 * s);
    ctx.textAlign = 'center';
  });
  ctx.restore();
}

// Cockpit: windshield frame, glareshield, six-pack, EFIS, GPS, yoke, throttle.
export function drawCockpit(ctx, plane, time) {
  const W = ctx.canvas.width, H = ctx.canvas.height, s = H / 720;
  const headingDeg = ((plane.yaw * 180 / Math.PI) % 360 + 360) % 360;
  shape(ctx, [[0, 0], [W * 0.075, 0], [W * 0.04, H * 0.8], [0, H * 0.88]], '#1a222c');
  shape(ctx, [[W, 0], [W * 0.925, 0], [W * 0.96, H * 0.8], [W, H * 0.88]], '#1a222c');
  shape(ctx, [[0, 0], [W, 0], [W, H * 0.04], [W * 0.62, H * 0.018], [W * 0.38, H * 0.018], [0, H * 0.04]], '#232d38');
  // Windshield reflection streaks.
  shape(ctx, [[W * 0.1, H * 0.05], [W * 0.3, H * 0.028], [W * 0.17, H * 0.6], [W * 0.065, H * 0.68]], 'rgba(170,225,250,0.10)');
  shape(ctx, [[W * 0.72, H * 0.03], [W * 0.84, H * 0.04], [W * 0.93, H * 0.55], [W * 0.86, H * 0.6]], 'rgba(255,205,160,0.08)');
  const panelY = H * 0.655;
  shape(ctx, [[W * 0.025, H], [W * 0.065, panelY], [W * 0.935, panelY], [W * 0.975, H]],
    grad(ctx, 0, panelY, 0, H, [[0, '#323f4c'], [0.14, '#1e2833'], [1, '#10161f']]));
  ctx.fillStyle = '#46586a'; ctx.fillRect(W * 0.065, panelY, W * 0.87, 7 * s);
  // Panel screw heads and a carbon-weave hint.
  ctx.fillStyle = 'rgba(190,215,230,0.35)';
  for (let i = 0; i < 26; i++) {
    ctx.beginPath(); ctx.arc(W * (0.09 + i * 0.033), panelY + 16 * s, 2.2 * s, 0, 7); ctx.fill();
  }
  const lamps = [['GEAR', plane.gear > 0.9 ? '#35e065' : '#5a4632'], ['FLAP', plane.flaps > 0.1 ? '#ffb020' : '#5a4632'],
    ['STALL', plane.stalled ? '#ff4040' : '#5a4632'], ['RING', '#2fb9dd'], ['GPS', '#35e065']];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lamps.forEach(([label, col], i) => {
    const x = W * (0.315 + i * 0.078), y = panelY + 36 * s;
    ctx.fillStyle = '#0a0f16'; ctx.beginPath(); ctx.roundRect(x - 40 * s, y - 15 * s, 80 * s, 30 * s, 6 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(120,150,175,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 11 * s;
    ctx.font = `800 ${15 * s}px system-ui, sans-serif`; ctx.fillText(label, x, y + 1);
    ctx.shadowBlur = 0;
  });
  // Six-pack on the left, glass EFIS centre-right, moving-map GPS far right.
  const gy = panelY + 98 * s, gr = 45 * s;
  drawGauge(ctx, W * 0.155, gy, gr, 'SPEED', plane.speedKt, 0, 200, 'KNOTS', 168);
  drawAttitude(ctx, W * 0.278, gy, gr, plane);
  drawGauge(ctx, W * 0.155, gy + 97 * s, gr * 0.92, 'HDG', headingDeg / 10, 0, 36, 'x10 DEG');
  drawGauge(ctx, W * 0.278, gy + 97 * s, gr * 0.92, 'V/S', plane.vsFpm / 100, -20, 20, 'x100 FPM');
  drawEfis(ctx, W * 0.385, panelY + 58 * s, W * 0.205, 182 * s, plane, s);
  const mx = W * 0.665, my = panelY + 58 * s, mw = W * 0.205, mh = 182 * s;
  ctx.fillStyle = '#05090f'; ctx.beginPath(); ctx.roundRect(mx - 5 * s, my - 5 * s, mw + 10 * s, mh + 10 * s, 12 * s); ctx.fill();
  ctx.strokeStyle = '#2fb9dd'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 8 * s); ctx.clip();
  ctx.fillStyle = '#0d3550'; ctx.fillRect(mx, my, mw, mh);
  // Chart grid, islands with shaded relief, course line and range rings.
  ctx.strokeStyle = 'rgba(110,190,230,0.22)'; ctx.lineWidth = 1.2;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(mx + mw * i / 5, my); ctx.lineTo(mx + mw * i / 5, my + mh); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx, my + mh * i / 5); ctx.lineTo(mx + mw, my + mh * i / 5); ctx.stroke();
  }
  for (const [ix, iz, ir] of [[0.5, 0.62, 0.13], [0.24, 0.34, 0.1], [0.78, 0.42, 0.09], [0.55, 0.14, 0.11], [0.3, 0.85, 0.07], [0.8, 0.82, 0.08]]) {
    const g = ctx.createRadialGradient(mx + mw * ix - 6, my + mh * iz - 6, 2, mx + mw * ix, my + mh * iz, mw * ir);
    g.addColorStop(0, '#8fd07a'); g.addColorStop(0.7, '#3f9e5f'); g.addColorStop(1, '#e3d29a');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.ellipse(mx + mw * ix, my + mh * iz, mw * ir, mh * ir * 0.8, 0.4, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,211,77,0.55)'; ctx.lineWidth = 1.6;
  for (const rr of [0.22, 0.4]) { ctx.beginPath(); ctx.arc(mx + mw * 0.5, my + mh * 0.78, mw * rr, 0, 7); ctx.stroke(); }
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.6; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(mx + mw * 0.5, my + mh * 0.78);
  ctx.quadraticCurveTo(mx + mw * 0.28, my + mh * 0.4, mx + mw * 0.55, my + mh * 0.16); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff'; ctx.font = `800 ${14 * s}px system-ui, sans-serif`; ctx.textAlign = 'left';
  ctx.fillText('AURORA GPS', mx + 13 * s, my + 21 * s);
  ctx.fillStyle = '#ffd34d'; ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 9;
  ctx.beginPath(); ctx.arc(mx + mw * 0.5, my + mh * 0.78, 5.5 * s, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  // Yoke that turns with roll, throttle quadrant with mixture and prop levers.
  ctx.save(); ctx.translate(W * 0.278, H * 1.01); ctx.rotate(plane.roll * 0.85);
  ctx.strokeStyle = '#11171f'; ctx.lineWidth = 18 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-110 * s, -66 * s); ctx.quadraticCurveTo(0, -18 * s, 110 * s, -66 * s); ctx.stroke();
  ctx.strokeStyle = '#33414f'; ctx.lineWidth = 12 * s;
  ctx.beginPath(); ctx.moveTo(-110 * s, -66 * s); ctx.quadraticCurveTo(0, -18 * s, 110 * s, -66 * s); ctx.stroke();
  for (const gx of [-110, 110]) {
    ctx.fillStyle = '#1a232e'; ctx.beginPath(); ctx.ellipse(gx * s, -66 * s, 17 * s, 13 * s, gx > 0 ? 0.5 : -0.5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(0, -36 * s, 18 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a08'; ctx.font = `900 ${18 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText('A', 0, -30 * s);
  ctx.restore();
  const tx = W * 0.625, ty = panelY + 168 * s;
  ctx.fillStyle = '#0a0f16'; ctx.beginPath(); ctx.roundRect(tx - 43 * s, ty - 78 * s, 86 * s, 158 * s, 10 * s); ctx.fill();
  ctx.strokeStyle = '#46586a'; ctx.lineWidth = 2; ctx.stroke();
  const levers = [[-27, plane.throttle, '#e8483c', 'THR'], [0, 0.78, '#2f6fd0', 'PROP'], [27, 0.66, '#c22f2f', 'MIX']];
  for (const [off, v, col, label] of levers) {
    const lx = tx + off * s, leverY = ty + 52 * s - v * 104 * s;
    ctx.strokeStyle = '#5a6a7a'; ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.moveTo(lx, ty + 58 * s); ctx.lineTo(lx, ty - 58 * s); ctx.stroke();
    ctx.strokeStyle = '#9fb4c0'; ctx.lineWidth = 5.5 * s;
    ctx.beginPath(); ctx.moveTo(lx, ty + 58 * s); ctx.lineTo(lx, leverY); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(lx, leverY, 11 * s, 8.5 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(lx - 3 * s, leverY - 3 * s, 4 * s, 2.6 * s, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#9fd8e8'; ctx.font = `700 ${9 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(label, lx, ty + 74 * s);
  }
  // Compass card on the glareshield.
  ctx.fillStyle = '#0a0f16'; ctx.beginPath(); ctx.roundRect(W / 2 - 54 * s, panelY - 46 * s, 108 * s, 42 * s, 8 * s); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffd34d'; ctx.font = `900 ${25 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, W / 2, panelY - 24 * s);
}
