// Generated WebAudio sound: engine, wind, ring chime, warning and touchdown thump.
// No audio files; everything is synthesised after the first user gesture.
export class FlightAudio {
  constructor() { this.ctx = null; this.muted = false; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
    // Engine: two detuned saws through a low-pass, pitch follows RPM.
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = 'square';
    this.engineFilter = ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 520;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    // Wind: filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2, buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.03 * white) / 1.03; data[i] = last * 3.2; }
    this.wind = ctx.createBufferSource(); this.wind.buffer = buffer; this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.55;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.wind.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
    this.wind.start();
  }
  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? plane.rpm : 0;
    this.engineOsc.frequency.setTargetAtTime(34 + rpm * 0.021, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(17 + rpm * 0.0105, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying && !this.muted ? 0.05 + plane.throttle * 0.1 : 0, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speedKt * 5.2, t, 0.15);
    this.windGain.gain.setTargetAtTime(flying && !this.muted ? Math.min(0.16, plane.speedKt / 1400) : 0, t, 0.15);
  }
  tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master); osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  ring(combo) { const base = 660 * Math.pow(1.059, Math.min(combo, 8)); this.tone(base, 0.34, 'sine', 0.2); this.tone(base * 1.5, 0.42, 'sine', 0.16, 0.07); this.tone(base * 2, 0.5, 'triangle', 0.12, 0.14); }
  click() { this.tone(880, 0.07, 'triangle', 0.1); }
  warning() { this.tone(1180, 0.16, 'square', 0.05); this.tone(1180, 0.16, 'square', 0.05, 0.2); }
  touchdown(soft) { this.tone(soft ? 120 : 74, 0.4, 'sine', 0.3, 0, 46); this.tone(2400, 0.12, 'triangle', 0.05, 0.02, 900); }
  crash() { this.tone(160, 0.9, 'sawtooth', 0.22, 0, 34); this.tone(58, 1.1, 'sine', 0.34, 0, 28); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, i * 0.13)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
