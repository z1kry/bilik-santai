import { loadSfxEnabled, saveSfxEnabled } from './storage';

class SfxEngine {
  private ctx: AudioContext | null = null;
  private enabled = loadSfxEnabled();

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(value: boolean) {
    this.enabled = value;
    saveSfxEnabled(value);
  }

  toggle(): boolean {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.pop();
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    endFreq?: number,
    delay = 0,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration,
      );
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  pop() {
    this.tone(420, 0.08, 'sine', 0.12, 680);
  }

  join() {
    this.tone(440, 0.09, 'triangle', 0.12, 554);
    this.tone(659, 0.14, 'triangle', 0.12, 880, 0.07);
  }

  countdownTick() {
    this.tone(520, 0.1, 'square', 0.08, 480);
  }

  goSignal() {
    this.tone(660, 0.12, 'sawtooth', 0.11, 880);
    this.tone(880, 0.24, 'triangle', 0.16, 1046, 0.08);
  }

  fakeOut() {
    this.tone(360, 0.12, 'sawtooth', 0.08, 280);
  }

  dash() {
    this.tone(240, 0.14, 'sawtooth', 0.1, 620);
  }

  bump() {
    this.tone(180, 0.14, 'square', 0.14, 70);
  }

  eliminated() {
    this.tone(380, 0.18, 'sawtooth', 0.12, 110);
    this.tone(180, 0.28, 'triangle', 0.12, 65, 0.12);
  }

  powerup() {
    this.tone(523, 0.09, 'triangle', 0.12, 659);
    this.tone(659, 0.09, 'triangle', 0.12, 784, 0.07);
    this.tone(784, 0.16, 'triangle', 0.14, 1046, 0.14);
  }

  foul() {
    this.tone(190, 0.22, 'sawtooth', 0.14, 120);
    this.tone(140, 0.25, 'square', 0.11, 95, 0.1);
  }

  correct() {
    this.tone(587, 0.1, 'triangle', 0.13);
    this.tone(880, 0.2, 'triangle', 0.15, 932, 0.08);
  }

  wrong() {
    this.tone(240, 0.16, 'sawtooth', 0.12, 160);
  }

  victory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      this.tone(n, idx === 3 ? 0.36 : 0.13, 'triangle', 0.14, undefined, idx * 0.1);
    });
  }
}

export const sfx = new SfxEngine();

export function triggerHaptic(ms = 25) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported browsers
  }
}
