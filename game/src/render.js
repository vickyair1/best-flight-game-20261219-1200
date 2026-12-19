// Software 3D renderer: projected terrain mesh, sea, sky, town, rings and props.
// Painter's algorithm throughout; no library, no assets, no network.
import { BALLOONS, BOATS, BUILDINGS, CLOUDS, LIGHTHOUSE, RINGS, RUNWAY, TREES, TURBINES,
  clamp, fbm, lerp, terrainHeight } from './world.js';

export const SUN = { x: -0.52, y: 0.62, z: -0.58 };
const FOG = [178, 216, 238];

export function cameraBasis(plane) {
  const cy = Math.cos(plane.yaw), sy = Math.sin(plane.yaw);
  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  const fwd = { x: sy * cp, y: sp, z: -cy * cp };
  const right0 = { x: cy, y: 0, z: sy };
  const up0 = { x: -sy * sp, y: cp, z: cy * sp };
  const cr = Math.cos(plane.roll), sr = Math.sin(plane.roll);
  const right = { x: right0.x * cr - up0.x * sr, y: right0.y * cr - up0.y * sr, z: right0.z * cr - up0.z * sr };
  const up = { x: up0.x * cr + right0.x * sr, y: up0.y * cr + right0.y * sr, z: up0.z * cr + right0.z * sr };
  return { fwd, right, up };
}
export function makeProjector(ctx, cam, basis, fovScale = 1) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const f = (H * 0.92) * fovScale;
  return (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const depth = dx * basis.fwd.x + dy * basis.fwd.y + dz * basis.fwd.z;
    if (depth < 2) return null;
    const sx = dx * basis.right.x + dy * basis.right.y + dz * basis.right.z;
    const sy = dx * basis.up.x + dy * basis.up.y + dz * basis.up.z;
    return { x: W / 2 + f * sx / depth, y: H / 2 - f * sy / depth, depth, scale: f / depth };
  };
}
function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
function css(c, alpha = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`; }
function fogged(c, depth) { return mix(c, FOG, clamp((depth - 2600) / 8200, 0, 0.82)); }

export function drawSky(ctx, plane, basis, time) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const horizonY = H / 2 + Math.tan(plane.pitch) * H * 0.92;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(H, horizonY + H * 0.3));
  grad.addColorStop(0, '#1d5fae'); grad.addColorStop(0.42, '#4f9fd8');
  grad.addColorStop(0.72, '#a8d8f0'); grad.addColorStop(1, '#e8f3e9');
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-plane.roll * 0.92); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = grad; ctx.fillRect(-W * 0.4, -H * 0.6, W * 1.8, H * 2.2);
  // Sun disc and halo, placed by its true direction.
  const project = makeProjector(ctx, { x: 0, y: 0, z: 0 }, basis);
  const sun = project(SUN.x * 9000, SUN.y * 9000, SUN.z * 9000);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 260);
    halo.addColorStop(0, 'rgba(255,250,214,0.95)'); halo.addColorStop(0.18, 'rgba(255,236,170,0.55)');
    halo.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sun.x, sun.y, 260, 0, 7); ctx.fill();
    ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, 7); ctx.fill();
  }
  ctx.restore();
  return horizonY;
}

function terrainColour(x, z, h, slope) {
  const vary = fbm(x / 330 + 91, z / 330 + 47);
  let c;
  if (h < 2) c = mix([32, 116, 150], [74, 168, 178], vary);
  else if (h < 13) c = mix([232, 211, 154], [214, 190, 128], vary);
  else if (h < 150) c = mix([92, 168, 82], [52, 128, 66], vary);
  else if (h < 330) c = mix([62, 138, 76], [38, 102, 62], vary);
  else if (h < 560) c = mix([96, 118, 84], [122, 112, 96], vary);
  else c = mix([138, 132, 128], [238, 244, 248], clamp((h - 560) / 340, 0, 1));
  if (slope > 0.62 && h > 20) c = mix(c, [128, 116, 104], clamp((slope - 0.62) * 1.7, 0, 0.85));
  if (h > 700) c = mix(c, [244, 248, 252], clamp((h - 700) / 260, 0, 0.9));
  return c;
}

export function drawSea(ctx, cam, project) {
  const R = 26000, cx = Math.round(cam.x / 4000) * 4000, cz = Math.round(cam.z / 4000) * 4000;
  const corners = [[cx - R, cz - R], [cx + R, cz - R], [cx + R, cz + R], [cx - R, cz + R]]
    .map(([x, z]) => project(x, 0, z));
  if (corners.some((p) => !p)) {
    ctx.fillStyle = '#2e7fa8'; ctx.fillRect(0, ctx.canvas.height * 0.42, ctx.canvas.width, ctx.canvas.height * 0.58);
    return;
  }
  const grad = ctx.createLinearGradient(0, ctx.canvas.height * 0.3, 0, ctx.canvas.height);
  grad.addColorStop(0, '#7fc4dc'); grad.addColorStop(0.35, '#2f8fb4'); grad.addColorStop(1, '#145e86');
  ctx.fillStyle = grad; ctx.beginPath();
  corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
}

export function drawTerrain(ctx, cam, project) {
  const alt = Math.max(60, cam.y);
  const step = clamp(alt / 5.2, 72, 300);
  const N = 68, half = N / 2;
  const ox = Math.round(cam.x / step) * step, oz = Math.round(cam.z / step) * step;
  const verts = [];
  for (let j = 0; j <= N; j++) {
    verts.push([]);
    for (let i = 0; i <= N; i++) {
      const x = ox + (i - half) * step, z = oz + (j - half) * step;
      const h = Math.max(0, terrainHeight(x, z));
      verts[j].push({ x, z, h, p: project(x, h, z) });
    }
  }
  const quads = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = verts[j][i], b = verts[j][i + 1], c = verts[j + 1][i + 1], d = verts[j + 1][i];
    if (!a.p || !b.p || !c.p || !d.p) continue;
    const depth = (a.p.depth + b.p.depth + c.p.depth + d.p.depth) / 4;
    if (depth > 13500) continue;
    const minX = Math.min(a.p.x, b.p.x, c.p.x, d.p.x), maxX = Math.max(a.p.x, b.p.x, c.p.x, d.p.x);
    const minY = Math.min(a.p.y, b.p.y, c.p.y, d.p.y), maxY = Math.max(a.p.y, b.p.y, c.p.y, d.p.y);
    if (maxX < -80 || minX > ctx.canvas.width + 80 || maxY < -80 || minY > ctx.canvas.height + 80) continue;
    quads.push({ a, b, c, d, depth });
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const h = (q.a.h + q.b.h + q.c.h + q.d.h) / 4;
    const slope = Math.max(Math.abs(q.b.h - q.a.h), Math.abs(q.d.h - q.a.h)) / step;
    // Lambert shading from the quad normal against the sun.
    const ux = step, uy = q.b.h - q.a.h, vz = step, vy = q.d.h - q.a.h;
    let nx = -uy * vz, ny = ux * vz, nz = -ux * vy;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const light = 0.58 + 0.55 * Math.max(0, nx * SUN.x + ny * SUN.y + nz * SUN.z);
    let col = terrainColour(q.a.x, q.a.z, h, slope);
    col = fogged([col[0] * light, col[1] * light, col[2] * light], q.depth);
    ctx.fillStyle = css(col);
    ctx.strokeStyle = css(col);
    ctx.beginPath();
    ctx.moveTo(q.a.p.x, q.a.p.y); ctx.lineTo(q.b.p.x, q.b.p.y);
    ctx.lineTo(q.c.p.x, q.c.p.y); ctx.lineTo(q.d.p.x, q.d.p.y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return;
  ctx.fillStyle = fill; ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
}
function quad3(ctx, project, pts, fill) { poly(ctx, pts.map(([x, y, z]) => project(x, y, z)), fill); }

export function drawRunway(ctx, project, time) {
  const { x, z, length: L, width: Wd, elev: y } = RUNWAY;
  const hw = Wd / 2, hl = L / 2;
  quad3(ctx, project, [[x - hw - 26, y + 0.4, z - hl - 40], [x + hw + 26, y + 0.4, z - hl - 40],
    [x + hw + 26, y + 0.4, z + hl + 40], [x - hw - 26, y + 0.4, z + hl + 40]], '#8a9a72');
  quad3(ctx, project, [[x - hw, y + 1, z - hl], [x + hw, y + 1, z - hl], [x + hw, y + 1, z + hl], [x - hw, y + 1, z + hl]], '#33383f');
  for (let i = 0; i < 14; i++) { // centreline dashes
    const zz = z - hl + 70 + i * 74;
    quad3(ctx, project, [[x - 2.2, y + 1.6, zz], [x + 2.2, y + 1.6, zz], [x + 2.2, y + 1.6, zz + 38], [x - 2.2, y + 1.6, zz + 38]], '#f4f6f2');
  }
  for (const end of [-1, 1]) for (let i = -3; i <= 3; i++) { // threshold piano keys
    if (!i) continue;
    const xx = x + i * 8.4, zz = z + end * (hl - 46);
    quad3(ctx, project, [[xx - 2.6, y + 1.6, zz - 26], [xx + 2.6, y + 1.6, zz - 26], [xx + 2.6, y + 1.6, zz + 26], [xx - 2.6, y + 1.6, zz + 26]], '#ffffff');
  }
  for (const side of [-1, 1]) // edge lines
    quad3(ctx, project, [[x + side * (hw - 3), y + 1.5, z - hl], [x + side * (hw - 1), y + 1.5, z - hl],
      [x + side * (hw - 1), y + 1.5, z + hl], [x + side * (hw - 3), y + 1.5, z + hl]], '#e8ece6');
  // Edge lights and approach strobes.
  for (let i = 0; i <= 16; i++) for (const side of [-1, 1]) {
    const p = project(x + side * (hw + 7), y + 3, z - hl + i * (L / 16));
    if (!p || p.depth > 5200) continue;
    const r = clamp(p.scale * 2.4, 1.2, 6);
    ctx.fillStyle = 'rgba(255,214,120,0.35)'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  for (let i = 1; i <= 7; i++) {
    const p = project(x, y + 2, z + hl + i * 62);
    if (!p) continue;
    const flash = (time * 2.2 - i * 0.16) % 1;
    ctx.fillStyle = flash < 0.14 ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2.6, 1.4, 7), 0, 7); ctx.fill();
  }
  // PAPI glidepath lights, windsock and parked gliders.
  for (let i = 0; i < 4; i++) {
    const p = project(x - hw - 22 - i * 11, y + 4, z + hl - 260);
    if (p) { ctx.fillStyle = i < 2 ? '#ff5545' : '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 3, 1.6, 8), 0, 7); ctx.fill(); }
  }
  const sockBase = project(x + 150, y, z + 330), sockTop = project(x + 150, y + 42, z + 330);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8ece6'; ctx.lineWidth = Math.max(1.5, sockBase.scale * 1.6);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const tip = project(x + 150 + 30 * Math.cos(time * 0.7), y + 38, z + 330 + 30 * Math.sin(time * 0.7));
    if (tip) { ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = Math.max(2, sockBase.scale * 3.4);
      ctx.beginPath(); ctx.moveTo(sockTop.x, sockTop.y); ctx.lineTo(tip.x, tip.y); ctx.stroke(); }
  }
}

function drawBuilding(ctx, project, b) {
  const hw = b.w / 2, hd = b.d / 2, y0 = b.y - 4, y1 = b.y + b.h;
  const wall = b.tower ? [214, 224, 230] : mix([236, 222, 196], [168, 186, 205], b.tone);
  const roof = mix([176, 84, 62], [70, 96, 118], b.roof);
  const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dz]) => [b.x + dx, b.z + dz]);
  quad3(ctx, project, [[c[3][0], y0, c[3][1]], [c[2][0], y0, c[2][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]]], css(mix(wall, [0, 0, 0], 0.22)));
  quad3(ctx, project, [[c[1][0], y0, c[1][1]], [c[2][0], y0, c[2][1]], [c[2][0], y1, c[2][1]], [c[1][0], y1, c[1][1]]], css(mix(wall, [0, 0, 0], 0.08)));
  quad3(ctx, project, [[c[0][0], y0, c[0][1]], [c[1][0], y0, c[1][1]], [c[1][0], y1, c[1][1]], [c[0][0], y1, c[0][1]]], css(wall));
  quad3(ctx, project, [[c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]]], css(roof));
  if (b.tower) { // glazed cab
    quad3(ctx, project, [[b.x - 22, y1, b.z - 22], [b.x + 22, y1, b.z - 22], [b.x + 22, y1 + 22, b.z - 22], [b.x - 22, y1 + 22, b.z - 22]], '#7fd4e8');
    quad3(ctx, project, [[b.x - 24, y1 + 22, b.z - 24], [b.x + 24, y1 + 22, b.z - 24], [b.x + 24, y1 + 22, b.z + 24], [b.x - 24, y1 + 22, b.z + 24]], '#3c4a55');
  }
  // Lit windows on the sun-facing wall when close enough to read.
  const probe = project(b.x, y1, b.z);
  if (probe && probe.depth < 2600 && b.h > 44) {
    ctx.fillStyle = 'rgba(255,224,150,0.9)';
    const cols = Math.max(2, Math.floor(b.w / 15)), rows = Math.max(2, Math.floor(b.h / 20));
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      if ((r * 7 + col * 3 + Math.floor(b.tone * 10)) % 3 === 0) continue;
      const p = project(b.x - hw + 8 + col * (b.w - 16) / Math.max(1, cols - 1), y0 + 14 + r * (b.h - 24) / Math.max(1, rows - 1), b.z - hd - 0.6);
      if (p) ctx.fillRect(p.x - 1.6, p.y - 2.2, 3.2, 4.4);
    }
  }
}

export function drawProps(ctx, cam, project, time) {
  const items = [];
  for (const b of BUILDINGS) { const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d < 7200) items.push({ d, kind: 'building', o: b }); }
  for (const t of TREES) { const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d < 4300) items.push({ d, kind: 'tree', o: t }); }
  for (const b of BOATS) { const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d < 6500) items.push({ d, kind: 'boat', o: b }); }
  for (const t of TURBINES) { const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d < 8000) items.push({ d, kind: 'turbine', o: t }); }
  items.sort((a, b) => b.d - a.d);
  let treesDrawn = 0;
  for (const item of items) {
    const o = item.o;
    if (item.kind === 'building') drawBuilding(ctx, project, o);
    else if (item.kind === 'tree') {
      if (++treesDrawn > 520) continue;
      const base = project(o.x, o.y, o.z), top = project(o.x, o.y + 34 * o.s, o.z);
      if (!base || !top) continue;
      const w = clamp(base.scale * 15 * o.s, 1, 34);
      const green = mix([34, 104, 52], [86, 150, 62], o.hue);
      ctx.fillStyle = css(fogged(green, item.d));
      for (let tier = 0; tier < 3; tier++) {
        const ty = base.y - (base.y - top.y) * (tier / 3), tw = w * (1 - tier * 0.26);
        ctx.beginPath(); ctx.moveTo(base.x - tw, ty); ctx.lineTo(base.x + tw, ty);
        ctx.lineTo(base.x, ty - (base.y - top.y) * 0.52); ctx.closePath(); ctx.fill();
      }
    } else if (item.kind === 'boat') {
      const p = project(o.x, 2, o.z); if (!p) continue;
      const s = clamp(p.scale * 26 * o.s, 1.5, 46);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.16, s * 1.5, s * 0.22, 0, 0, 7); ctx.fill();
      ctx.fillStyle = css(mix([240, 244, 246], [210, 90, 60], o.tone));
      ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x + s * 0.62, p.y - s * 0.34);
      ctx.lineTo(p.x - s * 0.62, p.y - s * 0.34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.3); ctx.lineTo(p.x, p.y - s * 1.7); ctx.lineTo(p.x + s * 0.85, p.y - s * 0.34); ctx.closePath(); ctx.fill();
    } else if (item.kind === 'turbine') {
      const base = project(o.x, o.y, o.z), hub = project(o.x, o.y + 150, o.z);
      if (!base || !hub) continue;
      ctx.strokeStyle = '#eef2f4'; ctx.lineWidth = clamp(base.scale * 3, 1, 5);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
      const r = clamp(hub.scale * 62, 3, 90);
      ctx.lineWidth = clamp(base.scale * 2.2, 1, 4);
      for (let k = 0; k < 3; k++) {
        const a = time * 1.4 + o.phase + k * Math.PI * 2 / 3;
        ctx.beginPath(); ctx.moveTo(hub.x, hub.y);
        ctx.lineTo(hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r); ctx.stroke();
      }
    }
  }
  // Lighthouse with a sweeping beam.
  const lh = LIGHTHOUSE, base = project(lh.x, lh.y, lh.z), top = project(lh.x, lh.y + 120, lh.z);
  if (base && top) {
    const w = clamp(base.scale * 17, 2, 30);
    for (let i = 0; i < 4; i++) {
      const y0 = base.y - (base.y - top.y) * i / 4, y1 = base.y - (base.y - top.y) * (i + 1) / 4;
      ctx.fillStyle = i % 2 ? '#e8483c' : '#f6f2ea';
      ctx.beginPath(); ctx.moveTo(base.x - w, y0); ctx.lineTo(base.x + w, y0);
      ctx.lineTo(base.x + w * 0.72, y1); ctx.lineTo(base.x - w * 0.72, y1); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(top.x, top.y - 6, clamp(base.scale * 7, 2, 12), 0, 7); ctx.fill();
  }
  // Hot-air balloons drifting over the islands.
  for (const b of BALLOONS) {
    const bob = Math.sin(time * 0.24 + b.tone * 9) * 16;
    const p = project(b.x, b.y + bob, b.z); if (!p || p.depth > 9000) continue;
    const r = clamp(p.scale * 46, 4, 92);
    const cols = ['#ff7a2f', '#12a5a0', '#e8483c', '#f2b63c'];
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = cols[(i + 2 + Math.floor(b.tone * 4)) % 4];
      ctx.beginPath(); ctx.ellipse(p.x + i * r * 0.34, p.y, r * 0.36, r * 1.08, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,40,30,0.8)'; ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath(); ctx.moveTo(p.x - r * 0.4, p.y + r * 0.95); ctx.lineTo(p.x - r * 0.22, p.y + r * 1.5);
    ctx.moveTo(p.x + r * 0.4, p.y + r * 0.95); ctx.lineTo(p.x + r * 0.22, p.y + r * 1.5); ctx.stroke();
    ctx.fillStyle = '#7a5230'; ctx.fillRect(p.x - r * 0.26, p.y + r * 1.5, r * 0.52, r * 0.42);
  }
}

export function drawClouds(ctx, cam, project, time) {
  const sorted = CLOUDS.map((c) => ({ c, d: Math.hypot(c.x - cam.x, c.z - cam.z) }))
    .filter((e) => e.d < 15000).sort((a, b) => b.d - a.d);
  for (const { c, d } of sorted) {
    const drift = (time * 7 + c.seed * 40) % 900;
    const p = project(c.x + drift, c.y, c.z);
    if (!p) continue;
    const s = clamp(p.scale * c.s, 8, 400);
    const alpha = clamp(0.62 - d / 26000, 0.16, 0.62);
    for (let i = 0; i < c.puff; i++) {
      const a = c.seed + i * 2.39, px = p.x + Math.cos(a) * s * 0.42, py = p.y + Math.sin(a * 1.7) * s * 0.1;
      const r = s * (0.3 + 0.16 * Math.sin(a * 3.1) ** 2);
      const g = ctx.createRadialGradient(px, py - r * 0.35, r * 0.1, px, py, r);
      g.addColorStop(0, `rgba(255,255,255,${alpha})`);
      g.addColorStop(0.72, `rgba(244,249,253,${alpha * 0.82})`);
      g.addColorStop(1, 'rgba(230,242,250,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, r * 1.45, r * 0.62, 0, 0, 7); ctx.fill();
    }
  }
}

export function drawRings(ctx, cam, project, nextIndex, time) {
  const order = RINGS.map((r, i) => ({ r, i, d: Math.hypot(r.x - cam.x, r.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { r, i } of order) {
    const isNext = i === nextIndex;
    const pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.045 : 1;
    const R = r.radius * pulse;
    const ux = -r.nz, uz = r.nx; // ring plane axes: horizontal across, world up
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = k / 40 * Math.PI * 2;
      pts.push(project(r.x + ux * Math.cos(a) * R, r.y + Math.sin(a) * R, r.z + uz * Math.cos(a) * R));
    }
    if (pts.some((p) => !p)) continue;
    const centre = project(r.x, r.y, r.z);
    if (centre && centre.depth < 4200) { // translucent disc so the gate reads at a glance
      ctx.fillStyle = r.passed ? 'rgba(90,220,140,0.10)' : isNext ? 'rgba(255,196,64,0.13)' : 'rgba(64,200,230,0.09)';
      ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
    }
    const depthScale = centre ? centre.scale : 0.2;
    const draw = (width, style) => {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    };
    const base = clamp(depthScale * 7.5, 2, 30);
    draw(base * 2.6, r.passed ? 'rgba(70,200,120,0.25)' : isNext ? 'rgba(255,176,32,0.34)' : 'rgba(40,180,220,0.26)');
    draw(base, r.passed ? '#57d98a' : isNext ? '#ffb020' : '#2fb9dd');
    draw(base * 0.42, 'rgba(255,255,255,0.92)');
    // Chevron studs around the rim.
    ctx.fillStyle = isNext ? '#fff3cf' : '#dff6fd';
    for (let k = 0; k < 8; k++) {
      const p = pts[k * 5];
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(base * 0.5, 1.4, 9), 0, 7); ctx.fill();
    }
    if (centre && centre.depth < 5200) {
      ctx.fillStyle = 'rgba(8,30,44,0.72)';
      const label = String(i + 1), fs = clamp(depthScale * 30, 11, 44);
      ctx.font = `800 ${fs}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const top = pts[10];
      ctx.beginPath(); ctx.arc(top.x, top.y, fs * 0.72, 0, 7); ctx.fill();
      ctx.fillStyle = isNext ? '#ffd34d' : '#bfeaf7'; ctx.fillText(label, top.x, top.y + 1);
    }
  }
}

export function drawBirds(ctx, project, time) {
  for (let flock = 0; flock < 3; flock++) {
    const cx = -1500 + flock * 1900 + Math.sin(time * 0.05 + flock) * 700;
    const cz = -2600 + flock * 1500 + Math.cos(time * 0.04 + flock * 2) * 700;
    for (let i = 0; i < 7; i++) {
      const p = project(cx + (i - 3) * 46, 620 + flock * 90 + Math.abs(i - 3) * 9, cz + Math.abs(i - 3) * 38);
      if (!p || p.depth > 6000) continue;
      const s = clamp(p.scale * 9, 1.5, 13), flap = Math.sin(time * 9 + i) * s * 0.55;
      ctx.strokeStyle = 'rgba(30,44,58,0.85)'; ctx.lineWidth = Math.max(1.2, s * 0.16);
      ctx.beginPath(); ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x, p.y + s * 0.3, p.x + s, p.y - flap); ctx.stroke();
    }
  }
}
