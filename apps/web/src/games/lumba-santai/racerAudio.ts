import type { LumbaVehicleId } from '@bilik-santai/shared';
import { VEHICLES_BY_ID } from './vehicleData';

/** Procedural Web Audio Engine for Lumba Santai — distinct car vs. moped revs, horns & arcade SFX */
class LumbaAudioEngine {
  private ctx: AudioContext | null = null;
  private engOsc: OscillatorNode | null = null;
  private engGain: GainNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private isMoped = false;
  private muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  startEngine(vehicleId: LumbaVehicleId) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.stopEngine();
    const spec = VEHICLES_BY_ID[vehicleId];
    this.isMoped = Boolean(spec?.isMoped);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = this.isMoped ? 'sawtooth' : 'triangle';
    filter.type = 'lowpass';
    filter.frequency.value = this.isMoped ? 950 : 520;
    gain.gain.value = 0.035;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    this.engOsc = osc;
    this.engFilter = filter;
    this.engGain = gain;
  }

  updateEngine(speedKmh: number, nitroActive: boolean, drifting: boolean) {
    if (!this.ctx || !this.engOsc || !this.engGain || !this.engFilter) return;
    const norm = Math.max(0, Math.min(1, speedKmh / 210));
    const now = this.ctx.currentTime;

    if (this.isMoped) {
      // Zippy high-pitched CVT moped/kapcai buzz
      const freq = 95 + norm * 240 + (nitroActive ? 60 : 0);
      this.engOsc.frequency.setTargetAtTime(freq, now, 0.05);
      this.engFilter.frequency.setTargetAtTime(700 + norm * 1600, now, 0.06);
    } else {
      // Geared 4-cyl / turbo engine note with crisp gear upshifts
      const gearMod = (norm * 4) % 1;
      const freq = 58 + norm * 85 + gearMod * 52 + (nitroActive ? 38 : 0);
      this.engOsc.frequency.setTargetAtTime(freq, now, 0.05);
      this.engFilter.frequency.setTargetAtTime(380 + norm * 900 + (nitroActive ? 500 : 0), now, 0.06);
    }
    const targetGain = 0.03 + norm * 0.045 + (nitroActive ? 0.03 : 0) + (drifting ? 0.015 : 0);
    this.engGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  stopEngine() {
    try {
      this.engOsc?.stop();
      this.engOsc?.disconnect();
      this.engFilter?.disconnect();
      this.engGain?.disconnect();
    } catch {
      // ignore
    }
    this.engOsc = null;
    this.engFilter = null;
    this.engGain = null;
  }

  playHorn(vehicleId: LumbaVehicleId) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const [f1, f2] = VEHICLES_BY_ID[vehicleId]?.hornFreqs ?? [440, 554];
    const now = ctx.currentTime;
    for (const freq of [f1, f2]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  playNitro() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.35);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playPickup() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523, 659, 880].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      g.gain.setValueAtTime(0.09, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.15);
    });
  }

  playImpact() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playCountdown(go = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(go ? 880 : 440, now);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.35 : 0.18));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (go ? 0.36 : 0.2));
  }

  playVictory() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.1);
      g.gain.setValueAtTime(0.11, now + idx * 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.4);
    });
  }
}

export const lumbaAudio = new LumbaAudioEngine();
