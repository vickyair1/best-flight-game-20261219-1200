// Atmosphere: four times of day over the archipelago — golden hour, dawn,
// high noon and blue-hour dusk. Each theme drives the sky gradient, the sun's
// direction and colour, fog, sea glitter, cloud tint, lit windows and the
// final colour grade, so the same islands read as four different places.
import { clamp, hash2, lerp } from './world.js';

function norm(v) { const m = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / m, y: v.y / m, z: v.z / m }; }

export const THEMES = {
  golden: {
    label: 'GOLDEN HOUR',
    sky: ['#22335f', '#5d4a7d', '#c65f4e', '#ff9e57', '#ffd98a'],
    fog: [240, 178, 138],
    sun: norm({ x: -0.22, y: 0.1, z: -0.97 }),
    sunTint: [1.3, 0.9, 0.62], ambient: [0.49, 0.45, 0.56],
    sea: ['#f2a65e', '#33708c', '#143d5c'], glitter: '255,196,110',
    cloudTop: '255,220,182', cloudBase: '158,122,146',
    windowGlow: 0.75, stars: 0, grade: 'rgba(255,150,70,0.10)',
  },
  dawn: {
    label: 'DAWN',
    sky: ['#2c4472', '#6d76a8', '#d98a7e', '#ffc98f', '#ffe7bd'],
    fog: [233, 197, 172],
    sun: norm({ x: 0.76, y: 0.24, z: -0.38 }),
    sunTint: [1.22, 0.96, 0.76], ambient: [0.45, 0.45, 0.56],
    sea: ['#f4c48d', '#3d7f9c', '#17425f'], glitter: '255,214,150',
    cloudTop: '255,226,196', cloudBase: '128,110,140',
    windowGlow: 0.45, stars: 0.12, grade: 'rgba(255,170,110,0.07)',
  },
  noon: {
    label: 'HIGH NOON',
    sky: ['#0f55a3', '#2f8fd0', '#7cc7ec', '#c9ecf7', '#eef9ec'],
    fog: [178, 216, 238],
    sun: norm({ x: -0.45, y: 0.78, z: -0.44 }),
    sunTint: [1.14, 1.11, 1.04], ambient: [0.54, 0.58, 0.62],
    sea: ['#8fd4e2', '#2f93b4', '#125e86'], glitter: '255,255,240',
    cloudTop: '255,255,255', cloudBase: '168,196,216',
    windowGlow: 0.12, stars: 0, grade: 'rgba(90,180,255,0.04)',
  },
  dusk: {
    label: 'BLUE HOUR',
    sky: ['#070d2b', '#1d2650', '#4a3566', '#a34e5e', '#e8845a'],
    fog: [116, 108, 152],
    sun: norm({ x: -0.84, y: 0.045, z: -0.3 }),
    sunTint: [1.0, 0.6, 0.46], ambient: [0.34, 0.37, 0.54],
    sea: ['#c96a52', '#24486e', '#0c2440'], glitter: '255,170,100',
    cloudTop: '200,144,156', cloudBase: '72,64,106',
    windowGlow: 1, stars: 1, grade: 'rgba(40,50,120,0.12)',
  },
};
export const THEME_ORDER = ['golden', 'noon', 'dusk', 'dawn'];
export let THEME = THEMES.golden;
export let themeName = 'golden';
export function setTheme(name) {
  if (THEMES[name]) { THEME = THEMES[name]; themeName = name; }
  return themeName;
}
export function cycleTheme() {
  const next = THEME_ORDER[(THEME_ORDER.indexOf(themeName) + 1) % THEME_ORDER.length];
  return setTheme(next);
}

// Project a world direction to screen space (for the sun and its flare).
function projectDirection(ctx, basis, dir) {
  const W = ctx.canvas.width, H = ctx.canvas.height, f = H * 0.92;
  const depth = dir.x * basis.fwd.x + dir.y * basis.fwd.y + dir.z * basis.fwd.z;
  if (depth < 0.08) return null;
  const sx = dir.x * basis.right.x + dir.y * basis.right.y + dir.z * basis.right.z;
  const sy = dir.x * basis.up.x + dir.y * basis.up.y + dir.z * basis.up.z;
  return { x: W / 2 + f * sx / depth, y: H / 2 - f * sy / depth, depth };
}

function drawStars(ctx, plane) {
  if (!THEME.stars) return;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-plane.roll * 0.92); ctx.translate(-W / 2, -H / 2);
  for (let i = 0; i < 340; i++) {
    const x = hash2(i, 71) * W * 1.7 - W * 0.35;
    const y = hash2(i, 97) * H * 0.62 - H * 0.18;
    const fade = clamp(1 - (y + H * 0.18) / (H * 0.62), 0, 1);
    const tw = 0.55 + 0.45 * Math.sin(i * 12.9898);
    ctx.fillStyle = `rgba(235,242,255,${(THEME.stars * fade * tw * 0.9).toFixed(3)})`;
    const r = hash2(i, 31) > 0.92 ? 1.9 : 1.1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Sky dome gradient, horizon glow, sun disc with halo and lens-flare ghosts.
export function drawSky(ctx, plane, basis) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const horizonY = H / 2 + Math.tan(plane.pitch) * H * 0.92;
  const grad = ctx.createLinearGradient(0, -H * 0.25, 0, Math.max(H * 0.95, horizonY + H * 0.22));
  THEME.sky.forEach((c, i) => grad.addColorStop(i / (THEME.sky.length - 1), c));
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-plane.roll * 0.92); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = grad; ctx.fillRect(-W * 0.45, -H * 0.7, W * 1.9, H * 2.4);
  ctx.restore();
  drawStars(ctx, plane);
  const sun = projectDirection(ctx, basis, THEME.sun);
  if (sun && sun.x > -W * 0.5 && sun.x < W * 1.5 && sun.y > -H * 0.6 && sun.y < H * 1.2) {
    const low = clamp(1 - THEME.sun.y * 2.4, 0.25, 1); // low sun = bigger glow
    const haloR = 300 + 340 * low;
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, haloR);
    halo.addColorStop(0, 'rgba(255,246,214,0.98)');
    halo.addColorStop(0.14, `rgba(255,205,130,${0.62 * low + 0.2})`);
    halo.addColorStop(0.45, `rgba(255,150,90,${0.26 * low})`);
    halo.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sun.x, sun.y, haloR, 0, 7); ctx.fill();
    const discR = 30 + 26 * low;
    const disc = ctx.createRadialGradient(sun.x, sun.y, 2, sun.x, sun.y, discR);
    disc.addColorStop(0, '#fffef4'); disc.addColorStop(0.75, '#fff3cf'); disc.addColorStop(1, 'rgba(255,190,110,0.9)');
    ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(sun.x, sun.y, discR, 0, 7); ctx.fill();
    // Flare ghosts marching from the sun through frame centre.
    const ghosts = [[0.34, 26, 'rgba(255,190,120,0.20)'], [0.62, 44, 'rgba(140,210,255,0.14)'],
      [0.95, 18, 'rgba(255,160,140,0.18)'], [1.3, 64, 'rgba(170,190,255,0.10)'], [1.65, 30, 'rgba(255,210,150,0.12)']];
    for (const [t, r, col] of ghosts) {
      const gx = lerp(sun.x, W / 2, t), gy = lerp(sun.y, H / 2, t);
      ctx.strokeStyle = col; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.stroke();
      ctx.fillStyle = col.replace(/[\d.]+\)$/, '0.05)');
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    }
    // Anamorphic streak through the sun.
    const streak = ctx.createLinearGradient(sun.x - W * 0.42, 0, sun.x + W * 0.42, 0);
    streak.addColorStop(0, 'rgba(255,200,140,0)');
    streak.addColorStop(0.5, `rgba(255,220,170,${0.34 * low})`);
    streak.addColorStop(1, 'rgba(255,200,140,0)');
    ctx.fillStyle = streak; ctx.fillRect(sun.x - W * 0.42, sun.y - 2.2, W * 0.84, 4.4);
  }
  return horizonY;
}

// Final grade: warm/cool wash plus a soft vignette so the frame feels filmed.
export function drawGrade(ctx) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = THEME.grade; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 1.05);
  v.addColorStop(0, 'rgba(4,10,20,0)');
  v.addColorStop(1, 'rgba(4,10,20,0.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
