// Glass HUD: compass ribbon, speed/altitude tapes, minimap, objective and warnings.
import { ISLANDS, RINGS, RUNWAY, clamp, terrainHeight } from './world.js';
import { THEME } from './atmosphere.js';

const INK = '#eaf6fb', CYAN = '#53d8f2', GOLD = '#ffd34d', GREEN = '#57e389', RED = '#ff6a5e';
function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(7,24,36,0.46)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,250,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
}
export function headingDeg(plane) { return ((plane.yaw * 180 / Math.PI) % 360 + 360) % 360; }

function drawCompass(ctx, plane) {
  const W = ctx.canvas.width, s = ctx.canvas.height / 720;
  const w = 408 * s, x = W / 2 - w / 2, y = 13 * s, h = 44 * s, hdg = headingDeg(plane);
  panel(ctx, x, y, w, h, 10 * s);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 10 * s); ctx.clip();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const pxPerDeg = w / 110;
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const offset = ((deg - hdg + 540) % 360) - 180;
    const tx = W / 2 + offset * pxPerDeg;
    if (tx < x + 8 || tx > x + w - 8) continue;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? INK : 'rgba(190,225,240,0.6)'; ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath(); ctx.moveTo(tx, y + h - 6 * s); ctx.lineTo(tx, y + h - (major ? 20 : 13) * s); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] ?? String(deg / 10).padStart(2, '0');
      ctx.fillStyle = deg === 0 ? GOLD : INK;
      ctx.font = `800 ${19 * s}px system-ui, sans-serif`;
      ctx.fillText(label, tx, y + 17 * s);
    }
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(W / 2 - 10 * s, y + h + 2); ctx.lineTo(W / 2 + 10 * s, y + h + 2);
  ctx.lineTo(W / 2, y + h - 12 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(7,24,36,0.85)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 58 * s, y + h + 6 * s, 116 * s, 34 * s, 8 * s); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = `900 ${21 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + h + 24 * s);
}

function drawTape(ctx, x, y, w, h, value, step, label, unit, colour, s) {
  panel(ctx, x, y, w, h, 12 * s);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 12 * s); ctx.clip();
  const pxPerUnit = (h * 0.62) / (step * 4);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const base = Math.round(value / step) * step;
  for (let v = base - step * 5; v <= base + step * 5; v += step) {
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPerUnit;
    if (ty < y + 12 * s || ty > y + h - 12 * s) continue;
    ctx.strokeStyle = 'rgba(200,232,246,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + w - 20 * s, ty); ctx.lineTo(x + w - 6 * s, ty); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = `700 ${17 * s}px system-ui, sans-serif`;
    ctx.fillText(String(v), x + w / 2 - 8 * s, ty);
  }
  ctx.restore();
  // Current-value window in the middle of the tape.
  ctx.fillStyle = 'rgba(4,18,28,0.92)';
  ctx.beginPath(); ctx.roundRect(x - 5 * s, y + h / 2 - 27 * s, w + 10 * s, 54 * s, 9 * s); ctx.fill();
  ctx.strokeStyle = colour; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = colour; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${31 * s}px system-ui, sans-serif`;
  ctx.fillText(String(Math.round(value)), x + w / 2, y + h / 2 - 8 * s);
  ctx.font = `800 ${13 * s}px system-ui, sans-serif`; ctx.fillStyle = INK;
  ctx.fillText(unit, x + w / 2, y + h / 2 + 17 * s);
  ctx.font = `900 ${15 * s}px system-ui, sans-serif`; ctx.fillStyle = colour;
  ctx.fillText(label, x + w / 2, y - 16 * s);
}

function drawMinimap(ctx, plane, nextRing, s) {
  const H = ctx.canvas.height, size = 146 * s, x = 20 * s, y = H - size - 20 * s;
  panel(ctx, x - 6 * s, y - 30 * s, size + 12 * s, size + 40 * s, 14 * s);
  ctx.fillStyle = CYAN; ctx.font = `900 ${15 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('ARCHIPELAGO', x + 2 * s, y - 15 * s);
  ctx.fillStyle = '#ffd34d'; ctx.textAlign = 'right'; ctx.fillText('N ↑', x + size, y - 15 * s);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, size, size, 10 * s); ctx.clip();
  ctx.fillStyle = '#155e86'; ctx.fillRect(x, y, size, size);
  const scale = size / 13500, cx = x + size / 2, cy = y + size / 2 + 30 * s;
  const toMap = (wx, wz) => [cx + wx * scale, cy + wz * scale];
  for (const isl of ISLANDS) {
    const [ix, iy] = toMap(isl.x, isl.z);
    const g = ctx.createRadialGradient(ix, iy, 2, ix, iy, isl.rx * scale);
    g.addColorStop(0, '#7dbb6a'); g.addColorStop(0.62, '#4d9a5c'); g.addColorStop(0.88, '#e3d29a'); g.addColorStop(1, 'rgba(227,210,154,0)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.ellipse(ix, iy, isl.rx * scale, isl.rz * scale, 0, 0, 7); ctx.fill();
  }
  // Course line and rings.
  ctx.strokeStyle = 'rgba(255,211,77,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
  ctx.beginPath();
  RINGS.forEach((r, i) => { const [rx, ry] = toMap(r.x, r.z); i ? ctx.lineTo(rx, ry) : ctx.moveTo(rx, ry); });
  ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  RINGS.forEach((r, i) => {
    const [rx, ry] = toMap(r.x, r.z);
    ctx.fillStyle = r.passed ? GREEN : i === nextRing ? GOLD : CYAN;
    ctx.beginPath(); ctx.arc(rx, ry, i === nextRing ? 6.5 * s : 4 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(4,20,30,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  // Runway strip and town dot.
  const [rwx, rwy] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = '#f4f6f2'; ctx.fillRect(rwx - 2.4 * s, rwy - 13 * s, 4.8 * s, 26 * s);
  const [tx, ty] = toMap(620, 260);
  ctx.fillStyle = '#ffb37a'; ctx.beginPath(); ctx.arc(tx, ty, 4.5 * s, 0, 7); ctx.fill();
  // Aircraft arrow.
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(plane.yaw);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0a2a3c'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -12 * s); ctx.lineTo(8 * s, 9 * s); ctx.lineTo(0, 4.5 * s);
  ctx.lineTo(-8 * s, 9 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

export function drawHud(ctx, state, project) {
  const { plane, mode, score, timer, nextRing, message, messageT, combo } = state;
  const W = ctx.canvas.width, H = ctx.canvas.height, s = H / 720;
  drawCompass(ctx, plane);
  drawTape(ctx, 26 * s, H * 0.315, 90 * s, H * 0.345, plane.speedKt, 10, 'AIRSPEED', 'KNOTS', CYAN, s);
  drawTape(ctx, W - 116 * s, H * 0.315, 90 * s, H * 0.345, plane.altFt, 100, 'ALTITUDE', 'FEET', GREEN, s);
  // Vertical-speed and throttle readouts under the altitude tape.
  panel(ctx, W - 122 * s, H * 0.69, 102 * s, 78 * s, 12 * s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = INK; ctx.font = `800 ${14 * s}px system-ui, sans-serif`;
  ctx.fillText('VERT SPEED', W - 71 * s, H * 0.69 + 17 * s);
  ctx.fillStyle = plane.vsFpm < -900 ? RED : GREEN;
  ctx.font = `900 ${24 * s}px system-ui, sans-serif`;
  ctx.fillText(`${plane.vsFpm >= 0 ? '+' : ''}${Math.round(plane.vsFpm)}`, W - 71 * s, H * 0.69 + 43 * s);
  ctx.fillStyle = '#9fc6d8'; ctx.font = `700 ${12.5 * s}px system-ui, sans-serif`;
  ctx.fillText('FT / MIN', W - 71 * s, H * 0.69 + 63 * s);
  if (state.camera !== 'cockpit') { panel(ctx, 186 * s, H - 112 * s, 104 * s, 78 * s, 12 * s);
  ctx.fillStyle = INK; ctx.font = `800 ${14 * s}px system-ui, sans-serif`;
  ctx.fillText('THROTTLE', 238 * s, H - 96 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(200 * s, H - 82 * s, 76 * s, 13 * s, 6.5 * s); ctx.fill();
  ctx.fillStyle = plane.throttle > 0.9 ? RED : GOLD;
  ctx.beginPath(); ctx.roundRect(200 * s, H - 82 * s, 76 * s * plane.throttle, 13 * s, 6.5 * s); ctx.fill();
  ctx.fillStyle = INK; ctx.font = `900 ${19 * s}px system-ui, sans-serif`;
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, 238 * s, H - 52 * s);
  drawMinimap(ctx, plane, nextRing, s); }
  // Mission card, top-left.
  panel(ctx, 20 * s, 14 * s, 258 * s, 104 * s, 14 * s);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = `900 ${19 * s}px system-ui, sans-serif`;
  ctx.fillText(mode === 'rings' ? '★ RING RUNNER' : mode === 'landing' ? '★ LANDING' : '★ FREE FLIGHT', 36 * s, 38 * s);
  ctx.fillStyle = INK; ctx.font = `800 ${21 * s}px system-ui, sans-serif`;
  const passed = RINGS.filter((r) => r.passed).length;
  ctx.fillText(mode === 'rings' ? `Rings  ${passed} / ${RINGS.length}` : `Score  ${score.toLocaleString('en-US')}`, 36 * s, 67 * s);
  ctx.fillStyle = '#bfe3f2'; ctx.font = `700 ${17 * s}px system-ui, sans-serif`;
  const mm = String(Math.floor(timer / 60)).padStart(2, '0'), ss = String(Math.floor(timer % 60)).padStart(2, '0');
  ctx.fillText(mode === 'rings' ? `Score ${score.toLocaleString('en-US')}   •   ${mm}:${ss}` : `Time ${mm}:${ss}   •   Combo x${combo}`, 36 * s, 93 * s);
  // Ring progress pips.
  RINGS.forEach((r, i) => {
    ctx.fillStyle = r.passed ? GREEN : i === nextRing ? GOLD : 'rgba(190,225,240,0.35)';
    ctx.beginPath(); ctx.arc(42 * s + i * 19.5 * s, 110 * s, 5.8 * s, 0, 7); ctx.fill();
  });
  // Aircraft state card, top-right.
  panel(ctx, W - 278 * s, 14 * s, 258 * s, 104 * s, 14 * s);
  ctx.fillStyle = CYAN; ctx.font = `900 ${18 * s}px system-ui, sans-serif`;
  ctx.fillText('AURORA-9', W - 262 * s, 38 * s);
  ctx.fillStyle = INK; ctx.font = `700 ${17 * s}px system-ui, sans-serif`;
  ctx.fillText(`Gear ${plane.gear > 0.9 ? 'DOWN ●' : plane.gear < 0.1 ? 'UP ○' : 'MOVING'}   Flaps ${Math.round(plane.flaps * 100)}%`, W - 262 * s, 66 * s);
  const agl = Math.max(0, plane.y - Math.max(0, terrainHeight(plane.x, plane.z)));
  ctx.fillText(`Above ground  ${Math.round(agl * 3.281)} ft`, W - 262 * s, 90 * s);
  ctx.fillStyle = '#bfe3f2';
  ctx.font = `700 ${15 * s}px system-ui, sans-serif`;
  ctx.fillText(`Wind 240°/8 kt • ${THEME.label}`, W - 262 * s, 110 * s);
  // Flight-path marker and boresight.
  const cx = W / 2, cy = H / 2;
  ctx.strokeStyle = 'rgba(120,235,190,0.95)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, 15 * s, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 42 * s, cy); ctx.lineTo(cx - 15 * s, cy);
  ctx.moveTo(cx + 15 * s, cy); ctx.lineTo(cx + 42 * s, cy);
  ctx.moveTo(cx, cy - 15 * s); ctx.lineTo(cx, cy - 30 * s); ctx.stroke();
  ctx.fillStyle = 'rgba(120,235,190,0.95)';
  ctx.beginPath(); ctx.arc(cx, cy, 3 * s, 0, 7); ctx.fill();
  // Next-ring target diamond with distance, or an edge arrow when off-screen.
  if (mode === 'rings' && nextRing < RINGS.length && project) {
    const r = RINGS[nextRing];
    const dist = Math.hypot(r.x - plane.x, r.y - plane.y, r.z - plane.z);
    const p = project(r.x, r.y, r.z);
    ctx.textAlign = 'center';
    if (p && p.x > 60 && p.x < W - 60 && p.y > 60 && p.y < H - 60) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-17 * s, -17 * s, 34 * s, 34 * s); ctx.restore();
      ctx.fillStyle = 'rgba(7,24,36,0.78)';
      ctx.beginPath(); ctx.roundRect(p.x - 74 * s, p.y + 28 * s, 148 * s, 36 * s, 9 * s); ctx.fill();
      ctx.fillStyle = GOLD; ctx.font = `900 ${19 * s}px system-ui, sans-serif`;
      ctx.fillText(`RING ${nextRing + 1} • ${Math.round(dist)} m`, p.x, p.y + 47 * s);
    } else {
      const bearing = Math.atan2(r.x - plane.x, -(r.z - plane.z));
      let rel = bearing - plane.yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const ax = cx + Math.sin(rel) * W * 0.36, ay = cy - Math.cos(rel) * H * 0.3;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(0, -26 * s); ctx.lineTo(17 * s, 14 * s); ctx.lineTo(0, 5 * s);
      ctx.lineTo(-17 * s, 14 * s); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.fillStyle = GOLD; ctx.font = `900 ${18 * s}px system-ui, sans-serif`;
      ctx.fillText(`RING ${nextRing + 1} • ${Math.round(dist)} m`, ax, ay + 42 * s);
    }
  }
  // Warnings, centre-top under the compass.
  const warnings = [];
  if (plane.stalled) warnings.push(['⚠ STALL — NOSE DOWN', RED]);
  else if (agl < 55 && plane.vsFpm < -650) warnings.push(['⚠ PULL UP — TERRAIN', RED]);
  else if (plane.speedKt > 178) warnings.push(['⚠ OVERSPEED', GOLD]);
  else if (mode === 'landing' && plane.gear < 0.9 && agl < 160) warnings.push(['⚠ GEAR NOT DOWN', GOLD]);
  warnings.forEach(([text, col], i) => {
    const y = 128 * s + i * 46 * s;
    ctx.fillStyle = 'rgba(40,8,6,0.72)';
    ctx.beginPath(); ctx.roundRect(cx - 190 * s, y, 380 * s, 40 * s, 10 * s); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = col; ctx.font = `900 ${21 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(text, cx, y + 21 * s);
  });
  // Centre message banner (ring passed, touchdown grade...).
  if (message && messageT > 0) {
    const a = clamp(messageT, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = `900 ${24 * s}px system-ui, sans-serif`;
    const bw = Math.min(W * 0.8, ctx.measureText(message).width + 56 * s);
    ctx.fillStyle = 'rgba(7,24,36,0.52)';
    ctx.beginPath(); ctx.roundRect(cx - bw / 2, H * 0.165, bw, 50 * s, 13 * s); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'center'; ctx.fillText(message, cx, H * 0.165 + 26 * s);
    ctx.globalAlpha = 1;
  }
  // Controls hint strip (chase view only; the cockpit panel carries its own labels).
  if (state.camera === 'cockpit') return;
  ctx.fillStyle = 'rgba(7,24,36,0.38)';
  ctx.beginPath(); ctx.roundRect(W - 468 * s, H - 36 * s, 448 * s, 26 * s, 8 * s); ctx.fill();
  ctx.fillStyle = 'rgba(207,233,245,0.92)'; ctx.font = `700 ${13 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
  ctx.fillText('Mouse steer • W/S throttle • C camera • T time of day • G gear • F flaps', W - 244 * s, H - 22 * s);
}
