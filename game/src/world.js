// Aurora Archipelago: analytic island terrain, course rings, town, trees and props.
// Everything is deterministic (seeded) so screenshots and play share one world.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export function hash2(x, z) { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); }
export function noise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
export function fbm(x, z) { return noise2(x, z) * 0.55 + noise2(x * 2.13 + 7, z * 2.13 + 3) * 0.3 + noise2(x * 4.7 + 13, z * 4.7 + 9) * 0.15; }

// Islands: centre, radii, peak height, ruggedness. Runway island is first and gentle.
export const ISLANDS = [
  { x: 0, z: 500, rx: 2700, rz: 3300, h: 300, rough: 0.55, name: 'Aurora Isle' },
  { x: -3600, z: -2100, rx: 2400, rz: 2600, h: 880, rough: 1.0, name: 'Mount Vesper' },
  { x: 3800, z: -700, rx: 2300, rz: 2100, h: 520, rough: 0.8, name: 'Coral Peak' },
  { x: 700, z: -4700, rx: 2600, rz: 2200, h: 660, rough: 0.9, name: 'North Crown' },
  { x: -2900, z: 2900, rx: 1500, rz: 1300, h: 300, rough: 0.7, name: 'Ember Cay' },
  { x: 3300, z: 3000, rx: 1700, rz: 1500, h: 360, rough: 0.75, name: 'Lagoon Isle' },
  { x: -800, z: -8200, rx: 3200, rz: 2400, h: 980, rough: 1.1, name: 'Far Spine' },
  { x: 6500, z: -4200, rx: 2400, rz: 2600, h: 760, rough: 0.95, name: 'East Wall' },
];
export const RUNWAY = { x: 0, z: 0, length: 1150, width: 64, elev: 22, heading: 0 };
export const TOWN = { x: 620, z: 260 };

export function terrainHeight(x, z) {
  let h = -46;
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.rx, dz = (z - isl.z) / isl.rz;
    const d2 = dx * dx + dz * dz;
    if (d2 > 2.6) continue;
    const fall = Math.exp(-d2 * 1.55);
    const ridge = 0.62 + 0.65 * fbm(x / 620 + isl.x * 0.001, z / 620 + isl.z * 0.001);
    const crag = isl.rough * 130 * Math.pow(fbm(x / 210 + 31, z / 210 + 17), 2.2) * fall;
    h = Math.max(h, -46 + isl.h * Math.pow(fall, 1.25) * ridge + crag);
  }
  // A river valley carves Aurora Isle from the hills to the south coast.
  const riverX = 980 + 420 * Math.sin(z / 850) + 160 * Math.sin(z / 310);
  const riverD = Math.abs(x - riverX);
  if (z > -1500 && z < 3300 && h > 4) h = lerp(3.5, h, smooth(55, 340, riverD));
  // A crater lake on Coral Peak.
  const lakeD = Math.hypot(x - 3950, z + 950);
  if (lakeD < 520) h = lerp(118, h, smooth(300, 520, lakeD));
  // Flatten the airfield plateau and the town bench.
  const airD = Math.hypot(x / 620, (z - 350) / 1650);
  h = lerp(RUNWAY.elev, h, smooth(0.72, 1.55, airD));
  const townD = Math.hypot((x - TOWN.x) / 560, (z - TOWN.z) / 620);
  h = lerp(30, h, smooth(0.55, 1.35, townD));
  return h;
}
export function isWater(x, z) { return terrainHeight(x, z) < 1.5; }

// Ring course: a grand tour of the archipelago, finishing over the runway.
export const RINGS = [
  { x: 0, y: 285, z: -720 }, { x: -1250, y: 430, z: -2350 }, { x: -2850, y: 620, z: -2050 },
  { x: -3600, y: 980, z: -3300 }, { x: -1400, y: 760, z: -4300 }, { x: 700, y: 820, z: -4700 },
  { x: 2500, y: 640, z: -3300 }, { x: 3800, y: 560, z: -1500 }, { x: 3300, y: 380, z: 500 },
  { x: 1750, y: 320, z: 1500 }, { x: 650, y: 260, z: 950 }, { x: 0, y: 210, z: 780 },
].map((r, i, all) => {
  const next = all[(i + 1) % all.length], prev = all[(i + all.length - 1) % all.length];
  const dx = next.x - prev.x, dz = next.z - prev.z, m = Math.hypot(dx, dz) || 1;
  return { ...r, radius: 62, nx: dx / m, nz: dz / m, passed: false };
});

function scatter(count, seed, accept) {
  const rnd = seeded(seed), out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const x = (rnd() - 0.5) * 15000, z = (rnd() - 0.5) * 15000 - 1200;
    const item = accept(x, z, rnd);
    if (item) out.push(item);
  }
  return out;
}
export const TREES = scatter(2400, 9182, (x, z, rnd) => {
  const h = terrainHeight(x, z);
  if (h < 14 || h > 430) return null;
  if (Math.abs(x) < 420 && Math.abs(z) < 900) return null;
  if (Math.hypot(x - TOWN.x, z - TOWN.z) < 430) return null;
  if (fbm(x / 480 + 51, z / 480 + 23) < 0.42) return null;
  return { x, z, y: h, s: 0.75 + rnd() * 0.9, hue: rnd() };
});
export const BUILDINGS = (() => {
  const rnd = seeded(4471), out = [];
  for (let i = 0; i < 150; i++) {
    const gx = Math.floor(rnd() * 11) - 5, gz = Math.floor(rnd() * 13) - 6;
    const x = TOWN.x + gx * 86 + (rnd() - 0.5) * 34, z = TOWN.z + gz * 86 + (rnd() - 0.5) * 34;
    if (Math.abs(gx) < 1 && gz > -7) continue; // main street stays clear
    const tall = Math.hypot(gx, gz) < 2.4;
    out.push({ x, z, y: terrainHeight(x, z), w: 30 + rnd() * 34, d: 30 + rnd() * 34,
      h: tall ? 70 + rnd() * 130 : 22 + rnd() * 58, tone: rnd(), roof: rnd() });
  }
  // Harbour warehouses and the control tower beside the runway.
  for (let i = 0; i < 8; i++) out.push({ x: -330 - i * 8, z: -420 + i * 118, y: RUNWAY.elev, w: 74, d: 52, h: 30, tone: 0.82, roof: 0.15 });
  out.push({ x: 230, z: -180, y: RUNWAY.elev, w: 34, d: 34, h: 118, tone: 0.35, roof: 0.9, tower: true });
  return out;
})();
export const BOATS = scatter(42, 7331, (x, z, rnd) => {
  if (!isWater(x, z) || Math.abs(x) > 7000 || z < -8000 || z > 6000) return null;
  return { x, z, y: 0, a: rnd() * TAU, s: 0.8 + rnd() * 1.5, tone: rnd() };
});
export const CLOUDS = scatter(120, 2214, (x, z, rnd) => ({
  x: x * 1.25, z: z * 1.25, y: 1280 + rnd() * 640, s: 200 + rnd() * 380, puff: 4 + Math.floor(rnd() * 4), seed: rnd() * 100,
}));
export const BALLOONS = [
  { x: -1750, y: 720, z: -3050, tone: 0.05 }, { x: 2650, y: 650, z: -2350, tone: 0.55 },
  { x: 1250, y: 560, z: 2350, tone: 0.8 }, { x: -2450, y: 520, z: 1250, tone: 0.35 },
];
export const TURBINES = scatter(16, 5510, (x, z, rnd) => {
  const h = terrainHeight(x, z);
  if (h < 240 || h > 560 || Math.hypot(x, z) < 2600) return null;
  return { x, z, y: h, phase: rnd() * TAU };
});
export const LIGHTHOUSE = { x: -2050, z: 2380 };
LIGHTHOUSE.y = Math.max(6, terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z));
