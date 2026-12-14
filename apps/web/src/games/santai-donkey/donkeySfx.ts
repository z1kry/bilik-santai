// Procedural Web Audio sound effects for Santai Donkey

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playShuffleRiffle() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < 8; i++) {
    const t = now + i * 0.035;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320 + i * 32, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.028);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.036);
  }
}

export function playHoverTick() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(680, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.034);
}

export function playNudgeBoing() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
  osc.frequency.exponentialRampToValueAtTime(360, now + 0.22);
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.25);
}

export function playCardPull() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(280, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playPairSlam() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  // Crisp thud + joyous major triad chime
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const t = now + idx * 0.045;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  });
}

export function playNoPair() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playPlayerSafe() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [587.33, 739.99, 880, 1174.66];
  notes.forEach((freq, i) => {
    const t = now + i * 0.08;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.38);
  });
}

export function playHeeHaw() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  // Two comedic "HEE-HAW! HEE-HAW!" glides using sawtooth + bandpass formant filter
  for (let rep = 0; rep < 2; rep++) {
    const base = now + rep * 0.56;
    // "HEE!" (rising nasal)
    const o1 = ctx.createOscillator();
    const f1 = ctx.createBiquadFilter();
    const g1 = ctx.createGain();
    o1.type = 'sawtooth';
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(1100, base);
    f1.Q.value = 3.2;
    o1.frequency.setValueAtTime(420, base);
    o1.frequency.exponentialRampToValueAtTime(760, base + 0.18);
    g1.gain.setValueAtTime(0.14, base);
    g1.gain.exponentialRampToValueAtTime(0.001, base + 0.22);
    o1.connect(f1).connect(g1).connect(ctx.destination);
    o1.start(base);
    o1.stop(base + 0.24);

    // "HAW!" (falling bray)
    const o2 = ctx.createOscillator();
    const f2 = ctx.createBiquadFilter();
    const g2 = ctx.createGain();
    o2.type = 'sawtooth';
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(620, base + 0.22);
    f2.Q.value = 2.6;
    o2.frequency.setValueAtTime(360, base + 0.22);
    o2.frequency.exponentialRampToValueAtTime(165, base + 0.5);
    g2.gain.setValueAtTime(0.16, base + 0.22);
    g2.gain.exponentialRampToValueAtTime(0.001, base + 0.52);
    o2.connect(f2).connect(g2).connect(ctx.destination);
    o2.start(base + 0.22);
    o2.stop(base + 0.54);
  }
}
