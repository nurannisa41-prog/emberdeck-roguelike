// Generated WebAudio bleeps: no files, no network, muted-safe. The context
// is created lazily on the first user gesture and every call is guarded.

let context = null;

function ensureContext() {
  if (context) return context;
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  } catch {
    context = null;
  }
  return context;
}

function tone(freq, seconds, type = 'sine', gainValue = 0.06, delay = 0) {
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds);
  } catch {
    // Audio is decoration; never let it break a turn.
  }
}

export const sfx = {
  card() { tone(520, 0.08, 'triangle'); },
  hit() { tone(160, 0.14, 'sawtooth', 0.05); tone(90, 0.18, 'square', 0.04, 0.02); },
  block() { tone(300, 0.1, 'sine'); tone(450, 0.12, 'sine', 0.05, 0.05); },
  hurt() { tone(220, 0.16, 'sawtooth', 0.05); },
  reward() { tone(660, 0.12, 'triangle'); tone(880, 0.16, 'triangle', 0.06, 0.1); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.06, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.26, 'sine', 0.06, i * 0.16)); },
  click() { tone(700, 0.05, 'triangle', 0.04); },
};
