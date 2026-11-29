// GRAVITY WORKS — audio: one job, every sound synthesized with WebAudio.
// No downloaded audio anywhere; the game stays silent until the first input.
let ctx = null;
let muted = false;
let thrusterNodes = null;

export function setMuted(value) {
  muted = value;
  if (muted) stopThruster();
}

export function isMuted() {
  return muted;
}

function audioContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Unlock audio on the first user gesture; call from any input handler. */
export function unlockAudio() {
  const ac = audioContext();
  if (ac && ac.state === 'suspended') ac.resume();
}

function tone(freq, duration, type, volume, slideTo) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + duration);
  gain.gain.setValueAtTime(volume, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration + 0.02);
}

function noiseBurst(duration, volume, filterFreq, filterType) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const length = Math.max(1, Math.floor(ac.sampleRate * duration));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = filterType || 'lowpass';
  filter.frequency.value = filterFreq || 800;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
}

export function playClick() { tone(660, 0.06, 'square', 0.08); }
export function playPlace() { tone(220, 0.09, 'triangle', 0.16, 330); noiseBurst(0.05, 0.06, 1200); }
export function playErase() { tone(320, 0.12, 'sawtooth', 0.08, 120); }
export function playThud(strength) {
  const v = Math.min(0.3, 0.05 + strength * 0.02);
  tone(90, 0.12, 'sine', v, 45);
  noiseBurst(0.06, v * 0.5, 400);
}
export function playCreak() { tone(140, 0.18, 'sawtooth', 0.05, 90); }
export function playSnap() { noiseBurst(0.14, 0.28, 2600, 'highpass'); tone(180, 0.1, 'square', 0.1, 60); }
export function playPop() { tone(520, 0.1, 'sine', 0.18, 900); }
export function playSplash() { noiseBurst(0.3, 0.2, 900); tone(300, 0.25, 'sine', 0.1, 120); }
export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => tone(f, 0.28, 'triangle', 0.18), i * 110);
  });
}
export function playLose() {
  [392, 330, 262].forEach((f, i) => {
    setTimeout(() => tone(f, 0.3, 'triangle', 0.14), i * 140);
  });
}

export function startThruster() {
  if (muted || thrusterNodes) return;
  const ac = audioContext();
  if (!ac) return;
  const length = ac.sampleRate;
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const gain = ac.createGain();
  gain.gain.value = 0.07;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
  thrusterNodes = { src, gain };
}

export function stopThruster() {
  if (!thrusterNodes) return;
  try { thrusterNodes.src.stop(); } catch { /* already stopped */ }
  thrusterNodes = null;
}
