// Aurora Archipelago — Ring Runner. Flight model, input, menus, scoring and the
// deterministic screenshot scenes (?shot=chase|cockpit|ring|final) share this loop.
import { RINGS, RUNWAY, clamp, lerp, terrainHeight } from './world.js';
import { cameraBasis, drawBirds, drawClouds, drawProps, drawRings, drawRunway, drawSea, drawTerrain, makeProjector } from './render.js';
import { THEME, cycleTheme, drawGrade, drawSky, setTheme } from './atmosphere.js';
import { drawAircraftChase, drawCockpit } from './aircraft.js';
import { drawHud } from './hud.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const DIFFICULTY = {
  relaxed: { label: 'Relaxed', ringBonus: 800, wind: 0.4, stallKt: 52 },
  sport: { label: 'Sport', ringBonus: 1200, wind: 1.0, stallKt: 60 },
  ace: { label: 'Ace', ringBonus: 1800, wind: 1.8, stallKt: 68 },
};
const state = {
  screen: 'menu', mode: 'rings', difficulty: 'sport', camera: 'chase',
  score: 0, timer: 0, combo: 1, nextRing: 0, message: '', messageT: 0,
  best: Number(localStorage.getItem('aurora-best') || 0),
  popups: [], particles: [], shake: 0, finished: null, warnCooldown: 0,
};
const plane = {
  x: 0, y: 340, z: 2350, yaw: 0, pitch: 0.02, roll: 0, speed: 74, // metres per second
  throttle: 0.72, gear: 0, flaps: 0, vsFpm: 0, rpm: 2100, stalled: false,
  get speedKt() { return this.speed * 1.944; },
  get altFt() { return this.y * 3.281; },
};
const keys = new Set();
const mouse = { x: 0.5, y: 0.5, active: false };
let time = 0, lastStamp = performance.now();

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, SHOT ? 1 : 1.6);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize); resize();

function resetFlight(mode) {
  state.mode = mode; state.screen = 'flying'; state.score = 0; state.timer = 0;
  state.combo = 1; state.nextRing = 0; state.finished = null; state.popups = [];
  RINGS.forEach((r) => { r.passed = false; });
  if (mode === 'landing') {
    Object.assign(plane, { x: 0, y: 330, z: 3300, yaw: 0, pitch: -0.045, roll: 0, speed: 52, throttle: 0.34, gear: 1, flaps: 1 });
    state.camera = 'cockpit';
    say('LAND ON RUNWAY 36 — GENTLE TOUCHDOWN WINS');
  } else if (mode === 'free') {
    Object.assign(plane, { x: -2100, y: 620, z: 2100, yaw: 0.6, pitch: 0.01, roll: 0, speed: 80, throttle: 0.78, gear: 0, flaps: 0 });
    state.camera = 'chase';
    say('FREE FLIGHT — EXPLORE THE ARCHIPELAGO');
  } else {
    Object.assign(plane, { x: 0, y: 320, z: 1500, yaw: 0, pitch: 0.01, roll: 0, speed: 78, throttle: 0.8, gear: 0, flaps: 0 });
    state.camera = 'chase';
    say('FLY THROUGH RING 1 — GOLD MARKS THE WAY');
  }
  statusEl.textContent = `Flying ${mode}. Altitude ${Math.round(plane.altFt)} feet, speed ${Math.round(plane.speedKt)} knots.`;
}
function say(text) { state.message = text; state.messageT = 3.2; }
function popup(text, colour = '#ffd34d') { state.popups.push({ text, colour, t: 0 }); }

function stepFlight(dt) {
  const diff = DIFFICULTY[state.difficulty];
  // Steering: keys, or mouse position as a virtual stick.
  let rollIn = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  let pitchIn = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
  if (mouse.active && !rollIn && !pitchIn) {
    rollIn = clamp((mouse.x - 0.5) * 2.6, -1, 1);
    pitchIn = clamp((0.5 - mouse.y) * 2.2, -1, 1);
    if (Math.abs(rollIn) < 0.07) rollIn = 0;
    if (Math.abs(pitchIn) < 0.07) pitchIn = 0;
  }
  if (keys.has('KeyW')) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (keys.has('KeyS')) plane.throttle = clamp(plane.throttle - dt * 0.55, 0, 1);
  const targetRoll = rollIn * 1.05;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4);
  plane.pitch = clamp(plane.pitch + pitchIn * dt * 0.62 - plane.pitch * dt * 0.22, -0.62, 0.58);
  const turnRate = Math.tan(plane.roll) * 9.81 / Math.max(28, plane.speed);
  plane.yaw += turnRate * dt * 1.55;
  // Energy model: thrust, drag, gravity along the flight path, flap/gear drag.
  const drag = 0.00042 * plane.speed * plane.speed + plane.gear * 1.7 + plane.flaps * 1.25
    + (keys.has('Space') ? 7.5 : 0);
  plane.speed += (plane.throttle * 15.5 - drag - Math.sin(plane.pitch) * 9.81) * dt;
  plane.speed = clamp(plane.speed, 16, 118);
  plane.rpm = 620 + plane.throttle * 2080;
  plane.stalled = plane.speedKt < diff.stallKt - plane.flaps * 9 && plane.pitch > -0.08;
  if (plane.stalled) { plane.pitch -= dt * 0.55; plane.roll += Math.sin(time * 7) * dt * 0.35; }
  // Wind gusts and gentle turbulence near the mountains.
  const gust = Math.sin(time * 0.9 + plane.x * 0.001) * diff.wind;
  const vx = Math.sin(plane.yaw) * Math.cos(plane.pitch) * plane.speed + gust * 1.6;
  const vz = -Math.cos(plane.yaw) * Math.cos(plane.pitch) * plane.speed;
  let vy = Math.sin(plane.pitch) * plane.speed;
  if (plane.stalled) vy -= 13;
  plane.x += vx * dt; plane.z += vz * dt; plane.y += vy * dt;
  plane.vsFpm = vy * 196.85;
  plane.y = Math.min(plane.y, 2600);
  state.timer += dt;
  // Exhaust particles for the chase view.
  if (state.camera === 'chase' && Math.random() < 0.75)
    state.particles.push({ x: (Math.random() - 0.5) * 26, y: -96, r: 4 + Math.random() * 5, alpha: 0.8 });
  for (const p of state.particles) { p.y += dt * 150; p.r += dt * 26; p.alpha -= dt * 1.5; }
  state.particles = state.particles.filter((p) => p.alpha > 0);
  checkRings();
  checkGround(vy);
  if (state.warnCooldown > 0) state.warnCooldown -= dt;
  if ((plane.stalled || plane.speedKt > 178) && state.warnCooldown <= 0) { audio.warning(); state.warnCooldown = 1.6; }
}

function checkRings() {
  if (state.mode !== 'rings' || state.nextRing >= RINGS.length) return;
  const r = RINGS[state.nextRing];
  const dx = plane.x - r.x, dy = plane.y - r.y, dz = plane.z - r.z;
  const along = dx * r.nx + dz * r.nz;
  const radial = Math.hypot(dx - r.nx * along, dy, dz - r.nz * along);
  if (Math.abs(along) < 34 && radial < r.radius) {
    r.passed = true;
    const centreBonus = Math.round((1 - radial / r.radius) * 600);
    const gained = Math.round((DIFFICULTY[state.difficulty].ringBonus + centreBonus) * state.combo);
    state.score += gained;
    popup(`+${gained}  RING ${state.nextRing + 1}${radial < 18 ? '  •  DEAD CENTRE!' : ''}`);
    audio.ring(state.combo);
    state.combo = Math.min(5, state.combo + 0.5);
    state.nextRing++;
    if (state.nextRing >= RINGS.length) finish(true, 'COURSE COMPLETE');
    else say(`RING ${state.nextRing} CLEAR — NEXT: RING ${state.nextRing + 1}`);
  } else if (Math.abs(along) < 20 && radial >= r.radius && radial < r.radius * 1.9) {
    state.combo = 1; // clipped the rim: combo resets, no crash
  }
}

function checkGround(vy) {
  const ground = Math.max(0, terrainHeight(plane.x, plane.z));
  if (plane.y > ground + 3.2) return;
  const onRunway = Math.abs(plane.x - RUNWAY.x) < RUNWAY.width / 2 + 14
    && Math.abs(plane.z - RUNWAY.z) < RUNWAY.length / 2;
  const headingErr = Math.min(Math.abs(((plane.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)),
    Math.abs(((plane.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI * 2));
  if (onRunway && plane.gear > 0.9 && vy > -7.5 && plane.speedKt < 118 && headingErr < 0.35 && Math.abs(plane.roll) < 0.3) {
    const softness = clamp(1 - Math.abs(vy) / 7.5, 0, 1);
    const centre = clamp(1 - Math.abs(plane.x) / 40, 0, 1);
    const gained = Math.round(1500 + softness * 2200 + centre * 900);
    state.score += gained;
    audio.touchdown(softness > 0.6);
    finish(true, softness > 0.75 ? 'BUTTER-SMOOTH LANDING' : softness > 0.4 ? 'FIRM BUT SAFE LANDING' : 'HEAVY LANDING — SHE HELD');
  } else {
    audio.crash(); state.shake = 1;
    finish(false, ground <= 0.5 ? 'DITCHED IN THE SEA' : onRunway ? 'RUNWAY EXCURSION' : 'TERRAIN STRIKE');
  }
}
function finish(won, headline) {
  if (state.finished) return;
  const timeBonus = state.mode === 'rings' && won ? Math.max(0, Math.round(6000 - state.timer * 22)) : 0;
  state.score += timeBonus;
  state.finished = { won, headline, timeBonus };
  state.screen = 'finished';
  if (state.score > state.best) { state.best = state.score; localStorage.setItem('aurora-best', String(state.best)); }
  if (won) audio.fanfare();
  statusEl.textContent = `${headline}. Score ${state.score}.`;
}

function cameraFor() {
  const basis = cameraBasis(plane);
  if (state.camera === 'cockpit')
    return { cam: { x: plane.x, y: plane.y + 2.2, z: plane.z }, basis, fov: 1.0 };
  const back = plane.camBack ?? 118, up = plane.camLift ?? 30;
  return { cam: { x: plane.x - basis.fwd.x * back + 0, y: plane.y - basis.fwd.y * back + up, z: plane.z - basis.fwd.z * back },
    basis, fov: 1.0 + clamp((plane.speedKt - 130) / 500, 0, 0.1) };
}

function render() {
  const { cam, basis, fov } = cameraFor();
  const project = makeProjector(ctx, cam, basis, fov);
  ctx.save();
  if (state.shake > 0) { ctx.translate((Math.random() - 0.5) * 22 * state.shake, (Math.random() - 0.5) * 22 * state.shake); state.shake *= 0.88; }
  drawSky(ctx, plane, basis, time);
  drawSea(ctx, cam, project, time);
  drawTerrain(ctx, cam, project);
  drawRunway(ctx, project, time);
  drawProps(ctx, cam, project, time);
  drawBirds(ctx, project, time);
  if (state.mode !== 'landing') drawRings(ctx, cam, project, state.nextRing, time);
  drawClouds(ctx, cam, project, time);
  // Aircraft shadow on the ground below.
  if (state.camera === 'chase') {
    const gy = Math.max(0, terrainHeight(plane.x, plane.z)) + 1.5;
    const sh = project(plane.x + 26, gy, plane.z + 18);
    if (sh && plane.y - gy < 700) {
      ctx.fillStyle = `rgba(10,30,40,${clamp(0.34 - (plane.y - gy) / 2600, 0.05, 0.34)})`;
      ctx.beginPath(); ctx.ellipse(sh.x, sh.y, clamp(sh.scale * 120, 6, 190), clamp(sh.scale * 30, 2, 48), plane.yaw, 0, 7); ctx.fill();
    }
    drawAircraftChase(ctx, plane, time, state.particles);
  } else {
    drawCockpit(ctx, plane, time);
  }
  ctx.restore();
  drawGrade(ctx);
  if (state.screen !== 'menu') drawHud(ctx, { ...state, plane }, project);
  drawPopups();
  if (state.screen === 'menu') drawMenu();
  if (state.screen === 'paused') drawPaused();
  if (state.screen === 'finished') drawFinished();
}
function drawPopups() {
  const W = ctx.canvas.width, H = ctx.canvas.height, s = H / 720;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  state.popups.forEach((p, i) => {
    const a = clamp(1.6 - p.t, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = `900 ${34 * s}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(7,24,36,0.65)';
    const w = ctx.measureText(p.text).width + 56 * s;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H * 0.3 + i * 56 * s - p.t * 26 * s, w, 50 * s, 12 * s); ctx.fill();
    ctx.fillStyle = p.colour; ctx.fillText(p.text, W / 2, H * 0.3 + i * 56 * s - p.t * 26 * s + 26 * s);
    ctx.globalAlpha = 1;
  });
}
function overlayPanel(w, h) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = 'rgba(5,18,28,0.45)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(7,26,40,0.88)';
  ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H / 2 - h / 2, w, h, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(120,210,240,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  return { x: W / 2 - w / 2, y: H / 2 - h / 2, W, H };
}
function drawMenu() {
  const s = ctx.canvas.height / 720;
  const { y, W } = overlayPanel(880 * s, 590 * s);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd34d'; ctx.font = `900 ${58 * s}px system-ui, sans-serif`;
  ctx.fillText('AURORA ARCHIPELAGO', W / 2, y + 74 * s);
  ctx.fillStyle = '#53d8f2'; ctx.font = `800 ${25 * s}px system-ui, sans-serif`;
  ctx.fillText('— RING RUNNER —', W / 2, y + 122 * s);
  ctx.fillStyle = '#eaf6fb'; ctx.font = `600 ${19 * s}px system-ui, sans-serif`;
  ctx.fillText('Thread 12 golden rings over volcanoes, a harbour town and a crater lake,', W / 2, y + 162 * s);
  ctx.fillText('then grease the landing on Runway 36. Chase or cockpit view, full instruments.', W / 2, y + 190 * s);
  const cards = [
    ['1', 'RING RUNNER', '12-ring grand tour\nCombo scoring, timed', '#ffb020'],
    ['2', 'LANDING', 'Final approach, PAPI lights\nSoft + centred wins', '#57e389'],
    ['3', 'FREE FLIGHT', 'No timer, no rings\nExplore every island', '#53d8f2'],
  ];
  cards.forEach(([key, title, body, col], i) => {
    const cx = W / 2 + (i - 1) * 272 * s, cy = y + 318 * s;
    ctx.fillStyle = 'rgba(16,44,64,0.92)';
    ctx.beginPath(); ctx.roundRect(cx - 126 * s, cy - 92 * s, 252 * s, 184 * s, 16 * s); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = col; ctx.font = `900 ${40 * s}px system-ui, sans-serif`;
    ctx.fillText(key, cx, cy - 56 * s);
    ctx.font = `900 ${22 * s}px system-ui, sans-serif`; ctx.fillStyle = '#ffffff';
    ctx.fillText(title, cx, cy - 12 * s);
    ctx.font = `600 ${16.5 * s}px system-ui, sans-serif`; ctx.fillStyle = '#bfe3f2';
    body.split('\n').forEach((line, j) => ctx.fillText(line, cx, cy + (24 + j * 26) * s));
  });
  ctx.fillStyle = '#eaf6fb'; ctx.font = `700 ${18 * s}px system-ui, sans-serif`;
  ctx.fillText(`Difficulty:  ${DIFFICULTY[state.difficulty].label}   (press Q to change)        Best score: ${state.best.toLocaleString('en-US')}`, W / 2, y + 452 * s);
  ctx.fillStyle = '#9fc6d8'; ctx.font = `600 ${16.5 * s}px system-ui, sans-serif`;
  ctx.fillText('Mouse or arrow keys steer • W/S throttle • C camera • T time of day • G gear • F flaps • Space brake', W / 2, y + 492 * s);
  ctx.fillStyle = '#ffd34d'; ctx.font = `900 ${21 * s}px system-ui, sans-serif`;
  ctx.fillText('Press 1, 2 or 3 — or click a card — to take off', W / 2, y + 538 * s);
}
function drawPaused() {
  const s = ctx.canvas.height / 720;
  const { y, W } = overlayPanel(560 * s, 330 * s);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d'; ctx.font = `900 ${44 * s}px system-ui, sans-serif`;
  ctx.fillText('PAUSED', W / 2, y + 76 * s);
  ctx.fillStyle = '#eaf6fb'; ctx.font = `600 ${19 * s}px system-ui, sans-serif`;
  ['P or Esc — resume', 'C — chase / cockpit camera', 'R — restart this flight', 'M — sound on / off', 'Enter — back to menu']
    .forEach((line, i) => ctx.fillText(line, W / 2, y + (136 + i * 38) * s));
}
function drawFinished() {
  const s = ctx.canvas.height / 720, f = state.finished;
  const { y, W } = overlayPanel(680 * s, 420 * s);
  ctx.textAlign = 'center';
  ctx.fillStyle = f.won ? '#57e389' : '#ff6a5e'; ctx.font = `900 ${42 * s}px system-ui, sans-serif`;
  ctx.fillText(f.headline, W / 2, y + 74 * s);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 ${64 * s}px system-ui, sans-serif`;
  ctx.fillText(state.score.toLocaleString('en-US'), W / 2, y + 152 * s);
  ctx.fillStyle = '#bfe3f2'; ctx.font = `600 ${19 * s}px system-ui, sans-serif`;
  const mm = String(Math.floor(state.timer / 60)).padStart(2, '0'), ss = String(Math.floor(state.timer % 60)).padStart(2, '0');
  ctx.fillText(`Time ${mm}:${ss}${f.timeBonus ? `   •   speed bonus +${f.timeBonus.toLocaleString('en-US')}` : ''}   •   Best ${state.best.toLocaleString('en-US')}`, W / 2, y + 208 * s);
  ctx.fillText(state.mode === 'rings' ? `Rings cleared: ${RINGS.filter((r) => r.passed).length} / ${RINGS.length}` : 'The Aurora-9 thanks you for flying her.', W / 2, y + 244 * s);
  ctx.fillStyle = '#ffd34d'; ctx.font = `900 ${22 * s}px system-ui, sans-serif`;
  ctx.fillText('R — fly again        Enter — menu', W / 2, y + 330 * s);
}

// Deterministic screenshot scenes: real game state, rendered by the same code path.
function setupShot(name) {
  state.screen = 'flying'; state.mode = 'rings'; state.timer = 96; state.combo = 2.5;
  if (name === 'chase') { // blue hour over the lit harbour town
    setTheme('dusk');
    Object.assign(plane, { x: 1280, y: 345, z: 1440, yaw: -0.55, pitch: 0.015, roll: -0.42, speed: 84, throttle: 0.86, gear: 0, flaps: 0, vsFpm: 520, rpm: 2420, camLift: 52, camBack: 132 });
    state.camera = 'chase'; state.score = 44750; state.nextRing = 10;
    RINGS.forEach((r, i) => { r.passed = i < 10; });
    say('BLUE HOUR — RING 11 OVER THE HARBOUR LIGHTS');
  } else if (name === 'cockpit') { // dawn, snow peak and the gold ring on the nose
    setTheme('dawn');
    Object.assign(plane, { x: -2580, y: 645, z: -1680, yaw: -0.63, pitch: -0.015, roll: 0.16, speed: 88, throttle: 0.9, gear: 0, flaps: 0, vsFpm: 760, rpm: 2520 });
    state.camera = 'cockpit'; state.score = 32900; state.nextRing = 2;
    RINGS[0].passed = RINGS[1].passed = true;
    say('DAWN — MOUNT VESPER, RING 3 ON THE NOSE');
  } else if (name === 'ring') { // high noon, banking hard at the Coral Peak gate
    setTheme('noon');
    Object.assign(plane, { x: 3375, y: 588, z: -1175, yaw: 1.29, pitch: -0.01, roll: -0.42, speed: 86, throttle: 0.88, gear: 0, flaps: 0, vsFpm: -180, rpm: 2460, camLift: 56, camBack: 134 });
    state.camera = 'chase'; state.score = 51200; state.nextRing = 7;
    RINGS.forEach((r, i) => { r.passed = i < 7; });
    say('CORAL PEAK — RING 8, THREAD THE GOLD');
  } else if (name === 'final') { // golden-hour final, runway and town in one frame
    setTheme('golden');
    Object.assign(plane, { x: -395, y: 152, z: 1120, yaw: 0.5, pitch: -0.07, roll: -0.2, speed: 47, throttle: 0.38, gear: 1, flaps: 1, vsFpm: -540, rpm: 1420, camLift: 88, camBack: 162 });
    state.camera = 'chase'; state.mode = 'landing'; state.score = 9800; state.nextRing = 11;
    RINGS.forEach((r, i) => { r.passed = i < 11; });
    say('GOLDEN HOUR FINAL — RUNWAY 36 AHEAD');
  }
  time = 14.25;
  state.messageT = 3;
  for (let i = 0; i < 14; i++) state.particles.push({ x: (i % 5 - 2) * 7, y: -96 + i * 11, r: 4 + i * 1.7, alpha: 0.85 - i * 0.05 });
}

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  audio.start();
  keys.add(e.code);
  if (state.screen === 'menu') {
    if (e.code === 'Digit1' || e.code === 'Enter') resetFlight('rings');
    if (e.code === 'Digit2') resetFlight('landing');
    if (e.code === 'Digit3') resetFlight('free');
    if (e.code === 'KeyQ') {
      const order = ['relaxed', 'sport', 'ace'];
      state.difficulty = order[(order.indexOf(state.difficulty) + 1) % 3];
      audio.click();
    }
    return;
  }
  if (e.code === 'KeyC') { state.camera = state.camera === 'chase' ? 'cockpit' : 'chase'; audio.click(); }
  if (e.code === 'KeyG') { plane.gearTarget = plane.gear > 0.5 ? 0 : 1; audio.click(); }
  if (e.code === 'KeyF') { plane.flaps = plane.flaps > 0.5 ? 0 : 1; audio.click(); }
  if (e.code === 'KeyM') say(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
  if (e.code === 'KeyT') { cycleTheme(); say(`${THEME.label} OVER THE ARCHIPELAGO`); audio.click(); }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state.screen === 'flying') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'flying';
  }
  if (e.code === 'KeyR' && state.screen !== 'menu') resetFlight(state.mode);
  if (e.code === 'Enter' && (state.screen === 'finished' || state.screen === 'paused')) {
    state.screen = 'menu';
    Object.assign(plane, { x: -260, y: 395, z: 620, yaw: 0.1, pitch: 0.03, roll: -0.2, speed: 82, throttle: 0.84, gear: 0, flaps: 0 });
    state.camera = 'chase';
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('mousemove', (e) => { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; mouse.active = true; });
addEventListener('mousedown', (e) => {
  audio.start();
  if (state.screen !== 'menu') return;
  const s = canvas.height / 720, W = canvas.width, H = canvas.height;
  const modes = ['rings', 'landing', 'free'];
  for (let i = 0; i < 3; i++) {
    const cx = W / 2 + (i - 1) * 272 * s, cy = H / 2 - 295 * s + 318 * s;
    if (Math.abs(e.clientX * (canvas.width / innerWidth) - cx) < 126 * s
      && Math.abs(e.clientY * (canvas.height / innerHeight) - cy) < 92 * s) resetFlight(modes[i]);
  }
});
plane.gearTarget = 0;

function frame(stamp) {
  const dt = clamp((stamp - lastStamp) / 1000, 0, 0.05);
  lastStamp = stamp;
  if (!SHOT) time += dt;
  if (state.screen === 'flying' && !SHOT) stepFlight(dt);
  if (state.screen === 'menu' && !SHOT) { // gentle attract-mode orbit over the bay
    plane.yaw += dt * 0.045; plane.roll = -0.34; plane.pitch = 0.015;
    plane.x += Math.sin(plane.yaw) * 62 * dt; plane.z += -Math.cos(plane.yaw) * 62 * dt;
    plane.y = 430 + Math.sin(time * 0.24) * 36; plane.vsFpm = 320; plane.rpm = 2300;
  }
  if (plane.gearTarget !== undefined && !SHOT)
    plane.gear += clamp(plane.gearTarget - plane.gear, -dt * 0.55, dt * 0.55);
  if (state.messageT > 0 && !SHOT) state.messageT -= dt;
  for (const p of state.popups) p.t += dt;
  state.popups = state.popups.filter((p) => p.t < 1.7);
  audio.update(plane, state.screen === 'flying');
  render();
  requestAnimationFrame(frame);
}
if (SHOT) setupShot(SHOT);
else Object.assign(plane, { x: -900, y: 430, z: 1500, yaw: 0.35, roll: -0.3, speed: 80, throttle: 0.84, rpm: 2300, vsFpm: 320 });
requestAnimationFrame(frame);
