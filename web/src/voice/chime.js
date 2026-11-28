// Tiny sound cues (no audio files): listen blip, success chime, error buzz.
let ctx = null;
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', gain = 0.18) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime + start;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const chime = {
  unlock: () => ac(),
  listen: () => tone(880, 0, 0.12, 'sine', 0.12),
  success: () => {
    tone(660, 0, 0.14);
    tone(990, 0.12, 0.22);
  },
  error: () => tone(220, 0, 0.25, 'triangle', 0.15),
};
