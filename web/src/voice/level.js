// A 0..1 "voice level" for the orb, built from Web Speech events only.
// We never open a second microphone stream: on Android that steals the mic from speech recognition.
let target = 0;
let value = 0;
let active = false;
let lastLen = 0;
let last = 0;

export const voiceLevel = {
  /** recognition started: a little life while we wait for sound */
  start() {
    active = false;
    target = 0.15;
    lastLen = 0;
  },
  sound() {
    active = true;
    target = Math.max(target, 0.5);
  },
  speech() {
    active = true;
    target = Math.max(target, 0.8);
  },
  /** interim transcript grew: the person is talking */
  interim(text) {
    const len = (text || '').length;
    const grew = Math.max(0, len - lastLen);
    lastLen = len;
    active = true;
    target = Math.min(1, Math.max(target, 0.55 + Math.min(0.45, grew * 0.06)));
  },
  quiet() {
    active = false;
    target = 0.1;
  },
  stop() {
    active = false;
    target = 0;
  },
  /** called once per animation frame */
  get(now = performance.now()) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    const floor = active ? 0.35 : 0.04;
    target += (floor - target) * (1 - Math.exp(-dt * 1.6));
    value += (target - value) * (1 - Math.exp(-dt * 10));
    const t = now / 1000;
    // smooth synthetic wave so the orb feels alive between events
    const wave = active ? 0.14 * (Math.sin(t * 9.1) * 0.5 + 0.5) * (Math.sin(t * 2.3) * 0.5 + 0.5) : 0.03 * (Math.sin(t * 2) * 0.5 + 0.5);
    return Math.max(0, Math.min(1, value + wave));
  },
};
