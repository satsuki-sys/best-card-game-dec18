// Tiny WebAudio synth: every sound is generated, nothing is loaded.
let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'triangle', gain = 0.12) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  amp.gain.setValueAtTime(gain, ac.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.02);
}

export const sfx = {
  draw: () => tone(660, 0, 0.09, 'sine', 0.05),
  play: () => { tone(392, 0, 0.14); tone(587, 0.07, 0.16); },
  attack: () => { tone(196, 0, 0.16, 'sawtooth', 0.09); tone(98, 0.03, 0.2, 'square', 0.06); },
  burn: () => { tone(880, 0, 0.22, 'sawtooth', 0.07); tone(440, 0.08, 0.26, 'sawtooth', 0.06); },
  heal: () => { tone(523, 0, 0.18, 'sine', 0.09); tone(784, 0.1, 0.24, 'sine', 0.09); },
  resonance: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.24, 'triangle', 0.1)),
  hurt: () => tone(147, 0, 0.24, 'square', 0.09),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.4, 'triangle', 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.17, 0.42, 'triangle', 0.11)),
};
