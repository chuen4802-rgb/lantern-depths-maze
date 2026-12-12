// Procedural WebAudio: every sound is synthesised, no files, no network.
// A soft step, a shard chime, a key arpeggio, a door grind, a shade sting, a clear fanfare.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.015); },
    bump() { tone(90, 0.08, 'square', 0.02); },
    shard() { tone(1320, 0.16, 'sine', 0.05); tone(1980, 0.2, 'sine', 0.03, null, 0.05); },
    flask() { tone(520, 0.18, 'sine', 0.05, 880); },
    key() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, null, i * 0.07)); },
    door() { tone(140, 0.45, 'sawtooth', 0.04, 70); tone(660, 0.25, 'triangle', 0.05, null, 0.3); },
    lamp() { tone(740, 0.3, 'sine', 0.045, 990); },
    sting() { tone(620, 0.35, 'sawtooth', 0.07, 160); },
    warn() { tone(1046, 0.12, 'sine', 0.025); },
    clear() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.32, 'triangle', 0.07, null, i * 0.11)); },
    fail() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.06, null, i * 0.16)); },
  };
}
