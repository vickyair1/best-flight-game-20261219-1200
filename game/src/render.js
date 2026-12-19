// Software 3D renderer: projected terrain mesh with sculpted relief and
// patchwork fields, glittering sea, harbour town with lit windows and street
// lamps, runway, golden rings and props. Painter's algorithm throughout;
// no library, no assets, no network. Lighting comes from atmosphere.js.
import { BALLOONS, BOATS, BUILDINGS, CLOUDS, LIGHTHOUSE, RINGS, RUNWAY, TOWN, TREES, TURBINES,
  clamp, fbm, hash2, lerp, terrainHeight } from './world.js';
import { THEME } from './atmosphere.js';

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
function fogged(c, depth) { return mix(c, THEME.fog, clamp((depth - 2400) / 7800, 0, 0.85)); }
function lit(col, nx, ny, nz) {
  const d = Math.max(0, nx * THEME.sun.x + ny * THEME.sun.y + nz * THEME.sun.z);
  return [0, 1, 2].map((i) => col[i] * (THEME.ambient[i] + THEME.sunTint[i] * d * 0.92));
}

function terrainColour(x, z, h, slope) {
  const vary = fbm(x / 330 + 91, z / 330 + 47);
  const grain = fbm(x / 64 + 7, z / 64 + 3);
  let c;
  if (h < 2) c = mix([26, 104, 142], [72, 172, 180], vary);
  else if (h < 7) c = mix([246, 231, 188], [232, 210, 156], vary);
  else if (h < 16) c = mix([228, 206, 148], [196, 178, 118], vary);
  else if (h < 105 && slope < 0.3) {
    const cell = hash2(Math.floor(x / 190), Math.floor(z / 190));
    const fields = [[204, 172, 92], [112, 172, 82], [150, 122, 84], [82, 150, 90], [178, 190, 104], [102, 162, 108]];
    c = mix(fields[Math.floor(cell * fields.length) % fields.length], [76, 142, 74], 0.25 + vary * 0.4);
  } else if (h < 170) c = mix([86, 168, 78], [44, 122, 62], vary);
  else if (h < 340) c = mix([52, 130, 70], [28, 92, 58], vary);
  else if (h < 560) c = mix([88, 116, 78], [128, 112, 92], vary);
  else c = mix([126, 120, 118], [240, 246, 250], clamp((h - 560) / 320, 0, 1));
  if (slope > 0.5 && h > 18) {
    const strata = 0.5 + 0.5 * Math.sin(h * 0.11 + vary * 3);
    const rock = mix([104, 92, 84], [158, 140, 122], strata);
    c = mix(c, rock, clamp((slope - 0.5) * 1.9, 0, 0.92));
  }
  if (h > 680) c = mix(c, [248, 251, 255], clamp((h - 680) / 240, 0, 0.94));
  const g = 0.9 + grain * 0.2;
  return [c[0] * g, c[1] * g, c[2] * g];
}

export function drawSea(ctx, cam, project, time) {
  const R = 26000, cx = Math.round(cam.x / 4000) * 4000, cz = Math.round(cam.z / 4000) * 4000;
  const corners = [[cx - R, cz - R], [cx + R, cz - R], [cx + R, cz + R], [cx - R, cz + R]]
    .map(([x, z]) => project(x, 0, z));
  if (corners.some((p) => !p)) {
    ctx.fillStyle = THEME.sea[1]; ctx.fillRect(0, ctx.canvas.height * 0.42, ctx.canvas.width, ctx.canvas.height * 0.58);
    return;
  }
  const grad = ctx.createLinearGradient(0, ctx.canvas.height * 0.28, 0, ctx.canvas.height);
  grad.addColorStop(0, THEME.sea[0]); grad.addColorStop(0.32, THEME.sea[1]); grad.addColorStop(1, THEME.sea[2]);
  ctx.fillStyle = grad; ctx.beginPath();
  corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  const step = 240, range = 5600;
  const ox = Math.round(cam.x / step) * step, oz = Math.round(cam.z / step) * step;
  const sunAz = Math.atan2(THEME.sun.x, THEME.sun.z);
  ctx.lineCap = 'round';
  for (let gz = -range; gz <= range; gz += step) for (let gx = -range; gx <= range; gx += step) {
    const x = ox + gx + (hash2(gx, gz) - 0.5) * 150, z = oz + gz + (hash2(gz, gx) - 0.5) * 150;
    const h = hash2(x * 0.01, z * 0.01);
    if (h < 0.42) continue;
    if (terrainHeight(x, z) > 1) continue;
    const p = project(x, 1.2, z);
    if (!p || p.x < -30 || p.x > ctx.canvas.width + 30 || p.y < 0 || p.y > ctx.canvas.height + 10) continue;
    const az = Math.atan2(x - cam.x, z - cam.z);
    let dAz = Math.abs(az - sunAz); if (dAz > Math.PI) dAz = Math.PI * 2 - dAz;
    const column = Math.exp(-dAz * dAz * 14);
    const twinkle = 0.6 + 0.4 * Math.sin(time * 2.6 + h * 40);
    const alpha = clamp((0.1 + column * 0.75) * twinkle * clamp(2600 / p.depth, 0.25, 1), 0, 0.9);
    if (alpha < 0.05) continue;
    ctx.strokeStyle = `rgba(${THEME.glitter},${alpha.toFixed(3)})`;
    ctx.lineWidth = clamp(p.scale * 2.6, 1, 3.4);
    const len = clamp(p.scale * (26 + h * 40), 3, 64);
    ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
  }
}

export function drawTerrain(ctx, cam, project) {
  const alt = Math.max(60, cam.y);
  const step = clamp(alt / 6.2, 58, 270);
  const N = 80, half = N / 2;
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
    const ux = step, uy = q.b.h - q.a.h, vz = step, vy = q.d.h - q.a.h;
    let nx = -uy * vz, ny = ux * vz, nz = -ux * vy;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const col = fogged(lit(terrainColour(q.a.x, q.a.z, h, slope), nx, ny, nz), q.depth);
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
  const glow = 0.45 + THEME.windowGlow * 0.9;
  quad3(ctx, project, [[x - hw - 30, y + 0.4, z - hl - 46], [x + hw + 30, y + 0.4, z - hl - 46],
    [x + hw + 30, y + 0.4, z + hl + 46], [x - hw - 30, y + 0.4, z + hl + 46]], '#7d8f63');
  quad3(ctx, project, [[x + hw, y + 0.7, z - 320], [x + 300, y + 0.7, z - 320],
    [x + 300, y + 0.7, z + 180], [x + hw, y + 0.7, z + 180]], '#4a5058');
  quad3(ctx, project, [[x - hw, y + 1, z - hl], [x + hw, y + 1, z - hl], [x + hw, y + 1, z + hl], [x - hw, y + 1, z + hl]], '#2e333b');
  for (let i = 0; i < 14; i++) {
    const zz = z - hl + 70 + i * 74;
    quad3(ctx, project, [[x - 2.2, y + 1.6, zz], [x + 2.2, y + 1.6, zz], [x + 2.2, y + 1.6, zz + 38], [x - 2.2, y + 1.6, zz + 38]], '#f4f6f2');
  }
  for (const end of [-1, 1]) for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const xx = x + i * 8.4, zz = z + end * (hl - 46);
    quad3(ctx, project, [[xx - 2.6, y + 1.6, zz - 26], [xx + 2.6, y + 1.6, zz - 26], [xx + 2.6, y + 1.6, zz + 26], [xx - 2.6, y + 1.6, zz + 26]], '#ffffff');
  }
  for (const side of [-1, 1])
    quad3(ctx, project, [[x + side * (hw - 3), y + 1.5, z - hl], [x + side * (hw - 1), y + 1.5, z - hl],
      [x + side * (hw - 1), y + 1.5, z + hl], [x + side * (hw - 3), y + 1.5, z + hl]], '#e8ece6');
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const zz = z + hl - 210 - i * 95;
    quad3(ctx, project, [[x + side * 13 - 3.4, y + 1.6, zz], [x + side * 13 + 3.4, y + 1.6, zz],
      [x + side * 13 + 3.4, y + 1.6, zz + 44], [x + side * 13 - 3.4, y + 1.6, zz + 44]], '#ffffff');
  }
  const numP = project(x, y + 2, z + hl - 150);
  if (numP && numP.depth < 2600) {
    ctx.save(); ctx.translate(numP.x, numP.y);
    ctx.scale(1, clamp(numP.scale * 0.34, 0.18, 0.6));
    ctx.fillStyle = 'rgba(244,246,242,0.92)';
    ctx.font = `900 ${clamp(numP.scale * 62, 14, 92)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('36', 0, 0); ctx.restore();
  }
  for (let i = 0; i <= 18; i++) for (const side of [-1, 1]) {
    const p = project(x + side * (hw + 7), y + 3, z - hl + i * (L / 18));
    if (!p || p.depth > 5600) continue;
    const r = clamp(p.scale * 2.6, 1.2, 6.5);
    ctx.fillStyle = `rgba(255,214,120,${0.3 * glow})`; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.1, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  for (let i = 1; i <= 8; i++) {
    const p = project(x, y + 2.5, z + hl + i * 58);
    if (!p) continue;
    const flash = (time * 2.2 - i * 0.14) % 1;
    const r = clamp(p.scale * 3, 1.4, 8);
    if (flash < 0.16) { ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, 7); ctx.fill(); }
    ctx.fillStyle = flash < 0.16 ? '#ffffff' : 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    const p = project(x - hw - 22 - i * 11, y + 4, z + hl - 260);
    if (p) {
      const r = clamp(p.scale * 3.2, 1.6, 8.5);
      ctx.fillStyle = i < 2 ? 'rgba(255,85,69,0.35)' : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = i < 2 ? '#ff5545' : '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
    }
  }
  const sockBase = project(x + 150, y, z + 330), sockTop = project(x + 150, y + 42, z + 330);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8ece6'; ctx.lineWidth = Math.max(1.5, sockBase.scale * 1.6);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const tip = project(x + 150 + 30 * Math.cos(time * 0.7), y + 38, z + 330 + 30 * Math.sin(time * 0.7));
    if (tip) { ctx.strokeStyle = '#ff7a2f'; ctx.lineWidth = Math.max(2, sockBase.scale * 3.6);
      ctx.beginPath(); ctx.moveTo(sockTop.x, sockTop.y); ctx.lineTo(tip.x, tip.y); ctx.stroke(); }
  }
}

function drawStreets(ctx, cam, project) {
  if (Math.hypot(TOWN.x - cam.x, TOWN.z - cam.z) > 6500) return;
  const y = 31.2;
  const road = (x0, z0, x1, z1, w) => {
    const dx = x1 - x0, dz = z1 - z0, m = Math.hypot(dx, dz) || 1;
    const px = -dz / m * w / 2, pz = dx / m * w / 2;
    quad3(ctx, project, [[x0 + px, y, z0 + pz], [x0 - px, y, z0 - pz], [x1 - px, y, z1 - pz], [x1 + px, y, z1 + pz]], '#3c4149');
  };
  road(TOWN.x, TOWN.z - 560, TOWN.x, TOWN.z + 560, 26);
  for (const dz of [-430, -260, -90, 90, 260, 430])
    road(TOWN.x - 470, TOWN.z + dz, TOWN.x + 470, TOWN.z + dz, 18);
  for (const dx of [-340, -170, 170, 340])
    road(TOWN.x + dx, TOWN.z - 520, TOWN.x + dx, TOWN.z + 520, 16);
  road(TOWN.x - 60, TOWN.z + 300, 300, 160, 20);
  const glow = THEME.windowGlow;
  for (let i = -6; i <= 6; i++) for (const side of [-1, 1]) {
    const p = project(TOWN.x + side * 17, y + 13, TOWN.z + i * 86);
    if (!p || p.depth > 4200) continue;
    const r = clamp(p.scale * 2.2, 1, 5);
    if (glow > 0.2) { ctx.fillStyle = `rgba(255,196,110,${0.34 * glow})`; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffe2ae'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
}

const WALLS = [[242, 226, 196], [238, 205, 170], [226, 188, 168], [204, 218, 224], [232, 214, 190], [216, 198, 214]];
function drawBuilding(ctx, project, b) {
  const hw = b.w / 2, hd = b.d / 2, y0 = b.y - 4, y1 = b.y + b.h;
  const wall = b.tower ? [216, 228, 234] : WALLS[Math.floor(b.tone * WALLS.length) % WALLS.length];
  const roof = mix([188, 84, 58], [64, 92, 116], b.roof);
  const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dz]) => [b.x + dx, b.z + dz]);
  const shade = (f) => css(fogged(lit(mix(wall, [30, 34, 52], f), 0, 1, 0), 900));
  quad3(ctx, project, [[c[3][0], y0, c[3][1]], [c[2][0], y0, c[2][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]]], shade(0.42));
  quad3(ctx, project, [[c[1][0], y0, c[1][1]], [c[2][0], y0, c[2][1]], [c[2][0], y1, c[2][1]], [c[1][0], y1, c[1][1]]], shade(0.2));
  quad3(ctx, project, [[c[0][0], y0, c[0][1]], [c[1][0], y0, c[1][1]], [c[1][0], y1, c[1][1]], [c[0][0], y1, c[0][1]]], shade(0.02));
  quad3(ctx, project, [[c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]]], css(lit(roof, 0, 1, 0)));
  const probe = project(b.x, y1, b.z);
  if (probe && probe.depth < 3400 && b.h > 60) {
    quad3(ctx, project, [[b.x - hw * 0.5, y1, b.z - hd * 0.4], [b.x + hw * 0.1, y1, b.z - hd * 0.4],
      [b.x + hw * 0.1, y1 + 7, b.z - hd * 0.4], [b.x - hw * 0.5, y1 + 7, b.z - hd * 0.4]], '#8a929c');
    if (b.h > 178) {
      const hp = project(b.x + hw * 0.42, y1 + 1, b.z + hd * 0.3);
      if (hp) {
        ctx.strokeStyle = 'rgba(255,220,120,0.95)'; ctx.lineWidth = clamp(hp.scale * 2, 1.2, 4);
        ctx.beginPath(); ctx.ellipse(hp.x, hp.y, clamp(hp.scale * 17, 4, 42), clamp(hp.scale * 8, 2, 20), 0, 0, 7); ctx.stroke();
        ctx.fillStyle = '#ffe9a8'; ctx.font = `900 ${clamp(hp.scale * 20, 8, 34)}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', hp.x, hp.y);
      }
    }
  }
  if (b.tower) {
    quad3(ctx, project, [[b.x - 22, y1, b.z - 22], [b.x + 22, y1, b.z - 22], [b.x + 22, y1 + 22, b.z - 22], [b.x - 22, y1 + 22, b.z - 22]], '#8fd8ec');
    quad3(ctx, project, [[b.x + 22, y1, b.z - 22], [b.x + 22, y1, b.z + 22], [b.x + 22, y1 + 22, b.z + 22], [b.x + 22, y1 + 22, b.z - 22]], '#5fb6d4');
    quad3(ctx, project, [[b.x - 24, y1 + 22, b.z - 24], [b.x + 24, y1 + 22, b.z - 24], [b.x + 24, y1 + 22, b.z + 24], [b.x - 24, y1 + 22, b.z + 24]], '#3c4a55');
  }
  if (probe && probe.depth < 3000 && b.h > 34) {
    const cols = Math.max(2, Math.floor(b.w / 13)), rows = Math.max(2, Math.floor(b.h / 17));
    const litRatio = 0.25 + THEME.windowGlow * 0.65;
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const seed = hash2(b.x + col * 3.1, b.z + r * 7.7);
      const wy = y0 + 13 + r * (b.h - 22) / Math.max(1, rows - 1);
      const p = project(b.x - hw + 7 + col * (b.w - 14) / Math.max(1, cols - 1), wy, b.z - hd - 0.6);
      if (p) {
        ctx.fillStyle = seed < litRatio ? `rgba(255,${205 + Math.floor(seed * 40)},130,${0.55 + THEME.windowGlow * 0.45})`
          : 'rgba(38,58,78,0.85)';
        const s = clamp(p.scale * 4.6, 1.6, 7);
        ctx.fillRect(p.x - s / 2, p.y - s * 0.72, s, s * 1.44);
      }
      if (col < cols - 1) {
        const q = project(b.x + hw + 0.6, wy, b.z - hd + 7 + col * (b.d - 14) / Math.max(1, cols - 1));
        if (q) {
          ctx.fillStyle = seed > 1 - litRatio ? 'rgba(255,214,140,0.9)' : 'rgba(34,52,72,0.85)';
          const s = clamp(q.scale * 4.2, 1.4, 6);
          ctx.fillRect(q.x - s / 2, q.y - s * 0.72, s, s * 1.44);
        }
      }
    }
  }
}

export function drawProps(ctx, cam, project, time) {
  drawStreets(ctx, cam, project);
  const items = [];
  for (const b of BUILDINGS) { const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d < 7600) items.push({ d, kind: 'building', o: b }); }
  for (const t of TREES) { const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d < 4600) items.push({ d, kind: 'tree', o: t }); }
  for (const b of BOATS) { const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d < 6800) items.push({ d, kind: 'boat', o: b }); }
  for (const t of TURBINES) { const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d < 8400) items.push({ d, kind: 'turbine', o: t }); }
  items.sort((a, b) => b.d - a.d);
  let treesDrawn = 0;
  for (const item of items) {
    const o = item.o;
    if (item.kind === 'building') drawBuilding(ctx, project, o);
    else if (item.kind === 'tree') {
      if (++treesDrawn > 640) continue;
      const base = project(o.x, o.y, o.z), top = project(o.x, o.y + 36 * o.s, o.z);
      if (!base || !top) continue;
      const w = clamp(base.scale * 16 * o.s, 1, 36);
      const autumn = o.hue > 0.86;
      const dark = autumn ? [150, 84, 34] : mix([24, 84, 44], [52, 122, 54], o.hue);
      const light = autumn ? [226, 140, 52] : mix([58, 142, 66], [118, 186, 84], o.hue);
      ctx.fillStyle = 'rgba(16,40,34,0.3)';
      ctx.beginPath(); ctx.ellipse(base.x + w * 0.5, base.y, w * 1.05, w * 0.3, 0, 0, 7); ctx.fill();
      for (let tier = 0; tier < 3; tier++) {
        const ty = base.y - (base.y - top.y) * (tier / 3), tw = w * (1 - tier * 0.26);
        const th = (base.y - top.y) * 0.54;
        ctx.fillStyle = css(fogged(lit(dark, 0, 1, 0), item.d));
        ctx.beginPath(); ctx.moveTo(base.x - tw, ty); ctx.lineTo(base.x + tw, ty);
        ctx.lineTo(base.x, ty - th); ctx.closePath(); ctx.fill();
        ctx.fillStyle = css(fogged(lit(light, -0.5, 0.8, -0.3), item.d));
        ctx.beginPath(); ctx.moveTo(base.x - tw, ty); ctx.lineTo(base.x + tw * 0.14, ty);
        ctx.lineTo(base.x, ty - th); ctx.closePath(); ctx.fill();
      }
    } else if (item.kind === 'boat') {
      const p = project(o.x, 2, o.z); if (!p) continue;
      const s = clamp(p.scale * 28 * o.s, 1.5, 50);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, s * 0.07);
      ctx.beginPath(); ctx.moveTo(p.x - s * 0.4, p.y + s * 0.2); ctx.lineTo(p.x - s * 2.1, p.y + s * 0.62);
      ctx.moveTo(p.x + s * 0.4, p.y + s * 0.2); ctx.lineTo(p.x + s * 2.1, p.y + s * 0.62); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.16, s * 1.5, s * 0.22, 0, 0, 7); ctx.fill();
      ctx.fillStyle = css(mix([242, 246, 248], [214, 92, 60], o.tone));
      ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x + s * 0.62, p.y - s * 0.36);
      ctx.lineTo(p.x - s * 0.62, p.y - s * 0.36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.32); ctx.lineTo(p.x, p.y - s * 1.85); ctx.lineTo(p.x + s * 0.92, p.y - s * 0.36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = o.tone > 0.5 ? '#ff7a2f' : '#12a5a0';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.85); ctx.lineTo(p.x, p.y - s * 1.35); ctx.lineTo(p.x + s * 0.55, p.y - s * 0.9); ctx.closePath(); ctx.fill();
    } else if (item.kind === 'turbine') {
      const base = project(o.x, o.y, o.z), hub = project(o.x, o.y + 158, o.z);
      if (!base || !hub) continue;
      ctx.strokeStyle = '#eef2f4'; ctx.lineWidth = clamp(base.scale * 3.4, 1, 5.5);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
      const r = clamp(hub.scale * 66, 3, 96);
      ctx.lineWidth = clamp(base.scale * 2.4, 1, 4.4); ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a = time * 1.5 + o.phase + k * Math.PI * 2 / 3;
        ctx.beginPath(); ctx.moveTo(hub.x, hub.y);
        ctx.lineTo(hub.x + Math.cos(a) * r, hub.y + Math.sin(a) * r); ctx.stroke();
      }
      if ((time * 0.8 + o.phase) % 1 < 0.12) {
        ctx.fillStyle = '#ff5040'; ctx.shadowColor = '#ff5040'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(hub.x, hub.y - r * 0.12, clamp(base.scale * 2.6, 1.4, 5), 0, 7); ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  }
  const lh = LIGHTHOUSE, base = project(lh.x, lh.y, lh.z), top = project(lh.x, lh.y + 126, lh.z);
  if (base && top) {
    const beamA = time * 0.55;
    const tip = project(lh.x + Math.cos(beamA) * 1500, lh.y + 96, lh.z + Math.sin(beamA) * 1500);
    if (tip && THEME.windowGlow > 0.25) {
      const beam = ctx.createLinearGradient(top.x, top.y, tip.x, tip.y);
      beam.addColorStop(0, `rgba(255,236,170,${0.4 * THEME.windowGlow})`);
      beam.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(top.x, top.y - 8);
      ctx.lineTo(tip.x, tip.y - clamp(tip.scale * 90, 8, 90));
      ctx.lineTo(tip.x, tip.y + clamp(tip.scale * 90, 8, 90));
      ctx.lineTo(top.x, top.y + 8); ctx.closePath(); ctx.fill();
    }
    const w = clamp(base.scale * 18, 2, 32);
    for (let i = 0; i < 4; i++) {
      const y0 = base.y - (base.y - top.y) * i / 4, y1 = base.y - (base.y - top.y) * (i + 1) / 4;
      ctx.fillStyle = i % 2 ? '#e8483c' : '#f6f2ea';
      ctx.beginPath(); ctx.moveTo(base.x - w, y0); ctx.lineTo(base.x + w, y0);
      ctx.lineTo(base.x + w * 0.72, y1); ctx.lineTo(base.x - w * 0.72, y1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(30,30,60,0.22)';
      ctx.beginPath(); ctx.moveTo(base.x + w * 0.25, y0); ctx.lineTo(base.x + w, y0);
      ctx.lineTo(base.x + w * 0.72, y1); ctx.lineTo(base.x + w * 0.18, y1); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffe9a8'; ctx.shadowColor = '#ffdf8a'; ctx.shadowBlur = 18 * THEME.windowGlow + 4;
    ctx.beginPath(); ctx.arc(top.x, top.y - 6, clamp(base.scale * 7.5, 2, 13), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
  }
  for (const b of BALLOONS) {
    const bob = Math.sin(time * 0.24 + b.tone * 9) * 16;
    const p = project(b.x, b.y + bob, b.z); if (!p || p.depth > 9500) continue;
    const r = clamp(p.scale * 50, 4, 100);
    const cols = ['#ff7a2f', '#12a5a0', '#e8483c', '#f2b63c'];
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = cols[(i + 2 + Math.floor(b.tone * 4)) % 4];
      ctx.beginPath(); ctx.ellipse(p.x + i * r * 0.34, p.y, r * 0.37, r * 1.1, 0, 0, 7); ctx.fill();
    }
    const shadeG = ctx.createLinearGradient(p.x - r, 0, p.x + r, 0);
    shadeG.addColorStop(0, 'rgba(255,240,210,0.34)'); shadeG.addColorStop(0.5, 'rgba(255,255,255,0)');
    shadeG.addColorStop(1, 'rgba(24,20,60,0.38)');
    ctx.fillStyle = shadeG;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.02, r * 1.1, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,30,0.85)'; ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath(); ctx.moveTo(p.x - r * 0.4, p.y + r * 0.95); ctx.lineTo(p.x - r * 0.22, p.y + r * 1.52);
    ctx.moveTo(p.x + r * 0.4, p.y + r * 0.95); ctx.lineTo(p.x + r * 0.22, p.y + r * 1.52); ctx.stroke();
    ctx.fillStyle = '#7a5230'; ctx.fillRect(p.x - r * 0.26, p.y + r * 1.52, r * 0.52, r * 0.42);
    if (THEME.windowGlow > 0.4) {
      ctx.fillStyle = 'rgba(255,170,70,0.9)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 1.32, r * 0.12, r * 0.2, 0, 0, 7); ctx.fill();
    }
  }
}

export function drawClouds(ctx, cam, project, time) {
  const sorted = CLOUDS.map((c) => ({ c, d: Math.hypot(c.x - cam.x, c.z - cam.z) }))
    .filter((e) => e.d < 16000).sort((a, b) => b.d - a.d);
  for (const { c, d } of sorted) {
    const drift = (time * 7 + c.seed * 40) % 900;
    const p = project(c.x + drift, c.y, c.z);
    if (!p) continue;
    const s = clamp(p.scale * c.s * 1.2, 8, 430);
    const alpha = clamp(0.46 - d / 26000, 0.08, 0.46);
    for (let i = 0; i < c.puff; i++) {
      const a = c.seed + i * 2.39, px = p.x + Math.cos(a) * s * 0.44, py = p.y + Math.sin(a * 1.7) * s * 0.1;
      const r = s * (0.3 + 0.17 * Math.sin(a * 3.1) ** 2);
      const g = ctx.createRadialGradient(px, py + r * 0.42, r * 0.1, px, py + r * 0.3, r);
      g.addColorStop(0, `rgba(${THEME.cloudBase},${alpha * 0.5})`);
      g.addColorStop(1, `rgba(${THEME.cloudBase},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py + r * 0.3, r * 1.5, r * 0.58, 0, 0, 7); ctx.fill();
    }
    for (let i = 0; i < c.puff; i++) {
      const a = c.seed + i * 2.39, px = p.x + Math.cos(a) * s * 0.44, py = p.y + Math.sin(a * 1.7) * s * 0.1;
      const r = s * (0.3 + 0.17 * Math.sin(a * 3.1) ** 2);
      const g = ctx.createRadialGradient(px - r * 0.3, py - r * 0.55, r * 0.08, px, py - r * 0.18, r);
      g.addColorStop(0, `rgba(${THEME.cloudTop},${alpha})`);
      g.addColorStop(0.7, `rgba(${THEME.cloudTop},${alpha * 0.66})`);
      g.addColorStop(1, `rgba(${THEME.cloudTop},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py - r * 0.16, r * 1.42, r * 0.66, 0, 0, 7); ctx.fill();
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
    const ux = -r.nz, uz = r.nx;
    const pts = [];
    for (let k = 0; k <= 44; k++) {
      const a = k / 44 * Math.PI * 2;
      pts.push(project(r.x + ux * Math.cos(a) * R, r.y + Math.sin(a) * R, r.z + uz * Math.cos(a) * R));
    }
    if (pts.some((p) => !p)) continue;
    const centre = project(r.x, r.y, r.z);
    if (isNext && centre && centre.depth < 6000) {
      const ground = project(r.x, Math.max(0, terrainHeight(r.x, r.z)), r.z);
      if (ground) {
        const beam = ctx.createLinearGradient(0, centre.y, 0, ground.y);
        beam.addColorStop(0, 'rgba(255,200,80,0.30)'); beam.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = beam;
        const bw = clamp(centre.scale * 16, 3, 30);
        ctx.fillRect(centre.x - bw / 2, centre.y, bw, Math.max(0, ground.y - centre.y));
      }
    }
    if (centre && centre.depth < 4600) {
      const disc = ctx.createRadialGradient(centre.x, centre.y, 2, centre.x, centre.y,
        Math.max(10, Math.hypot(pts[0].x - centre.x, pts[0].y - centre.y)));
      const tint = r.passed ? '90,220,140' : isNext ? '255,196,64' : '64,200,230';
      disc.addColorStop(0, `rgba(${tint},0.20)`); disc.addColorStop(1, `rgba(${tint},0.03)`);
      ctx.fillStyle = disc;
      ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
    }
    const depthScale = centre ? centre.scale : 0.2;
    const draw = (width, style) => {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    };
    const base = clamp(depthScale * 8.5, 2, 34);
    draw(base * 3, r.passed ? 'rgba(70,200,120,0.26)' : isNext ? 'rgba(255,176,32,0.4)' : 'rgba(40,180,220,0.28)');
    draw(base, r.passed ? '#57d98a' : isNext ? '#ffb020' : '#2fb9dd');
    draw(base * 0.44, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = isNext ? '#fff3cf' : '#dff6fd';
    for (let k = 0; k < 10; k++) {
      const p = pts[Math.floor(((k / 10 + (isNext ? time * 0.06 : 0)) % 1) * 44)];
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(base * 0.52, 1.4, 10), 0, 7); ctx.fill();
    }
    if (centre && centre.depth < 5600) {
      ctx.fillStyle = 'rgba(8,30,44,0.76)';
      const label = String(i + 1), fs = clamp(depthScale * 32, 11, 48);
      ctx.font = `800 ${fs}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const top = pts[11];
      ctx.beginPath(); ctx.arc(top.x, top.y, fs * 0.74, 0, 7); ctx.fill();
      ctx.strokeStyle = isNext ? '#ffd34d' : 'rgba(160,220,245,0.7)'; ctx.lineWidth = 2; ctx.stroke();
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
      const s = clamp(p.scale * 9.5, 1.5, 14), flap = Math.sin(time * 9 + i) * s * 0.55;
      ctx.strokeStyle = 'rgba(26,36,52,0.9)'; ctx.lineWidth = Math.max(1.2, s * 0.17); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x, p.y + s * 0.3, p.x + s, p.y - flap); ctx.stroke();
    }
  }
}
