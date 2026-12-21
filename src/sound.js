// All sounds are synthesized with WebAudio.

let ctx = null;
let master = null;
let enabled = true;
let noiseBuf = null;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSoundEnabled(on) { enabled = !!on; }
export function unlockAudio() { if (enabled) ac(); }

function noise(c, t, dur, { type = 'bandpass', freq = 3000, q = 1, gain = 0.3, attack = 0.002, release = null } = {}) {
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (release ?? dur));
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
  return { src, f, g };
}

function tone(c, t, dur, { freq = 120, to = null, type = 'sine', gain = 0.2 } = {}) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

export function playPrint(dur = 1.4) {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  const o = c.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(92, t0);
  const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 420;
  const og = c.createGain();
  og.gain.setValueAtTime(0, t0);
  og.gain.linearRampToValueAtTime(0.045, t0 + 0.06);
  og.gain.setValueAtTime(0.045, t0 + dur - 0.08);
  og.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(of); of.connect(og); og.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
  // stepper
  const step = 1 / 62;
  for (let t = t0; t < t0 + dur; t += step) {
    const lineGap = ((t - t0) % 0.21) > 0.17;
    if (lineGap) continue;
    noise(c, t, 0.012, { freq: 3800 + Math.random() * 900, q: 2.2, gain: 0.11 + Math.random() * 0.04, attack: 0.001 });
  }
}

export function playCut() {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + 0.005;
  noise(c, t, 0.03, { type: 'highpass', freq: 2500, gain: 0.35 });
  tone(c, t, 0.05, { freq: 1900, to: 700, type: 'triangle', gain: 0.05 });
  noise(c, t + 0.055, 0.04, { type: 'bandpass', freq: 5200, q: 1.5, gain: 0.28 });
}

export function playPierce() {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + 0.005;
  tone(c, t, 0.12, { freq: 170, to: 70, gain: 0.32 });
  noise(c, t, 0.07, { type: 'bandpass', freq: 1700, q: 0.8, gain: 0.32 });
  noise(c, t + 0.012, 0.09, { type: 'highpass', freq: 3500, gain: 0.12 });
}

export function playSettle() {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + 0.005;
  noise(c, t, 0.11, { type: 'lowpass', freq: 1300, gain: 0.16, attack: 0.01 });
  tone(c, t, 0.08, { freq: 110, to: 80, gain: 0.07 });
}

export function playPaper() {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + 0.005;
  noise(c, t, 0.22, { type: 'bandpass', freq: 2400, q: 0.6, gain: 0.07, attack: 0.05 });
}

export function playButton() {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + 0.003;
  noise(c, t, 0.018, { type: 'highpass', freq: 1800, gain: 0.16 });
  tone(c, t, 0.03, { freq: 600, to: 300, type: 'triangle', gain: 0.04 });
}

export function playCrumple() {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + 0.005;
  for (let i = 0; i < 9; i++) {
    const t = t0 + i * 0.028 + Math.random() * 0.02;
    noise(c, t, 0.03, { freq: 2000 + Math.random() * 3000, q: 1.2, gain: 0.12 + Math.random() * 0.08 });
  }
}

export function playPen(chars = 12) {
  if (!enabled) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + 0.005;
  const lines = Math.min(2, Math.ceil(chars / 17));
  let t = t0;
  for (let l = 0; l < lines; l++) {
    const dur = 0.12 + 0.2 * Math.min(1, (chars - l * 17) / 17);
    const src = c.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(2600, t); f.frequency.linearRampToValueAtTime(3600, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.02);
    g.gain.setValueAtTime(0.09, t + dur - 0.03);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
    t += dur + 0.04;
  }
  // tick
  noise(c, t, 0.05, { freq: 3000, q: 1.2, gain: 0.08 });
  noise(c, t + 0.07, 0.06, { freq: 3400, q: 1.2, gain: 0.07 });
}
