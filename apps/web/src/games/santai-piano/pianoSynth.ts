// Rich Web Audio Grand Piano Synthesizer + AudioBuffer Player + Real-Time FFT Analyser

export class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> = new Uint8Array(64);
  private activeSource: AudioBufferSourceNode | null = null;
  private muted = false;

  ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqBins = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount),
      );

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  stopAudioBuffer() {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeSource = null;
    }
  }

  playAudioBuffer(buffer: AudioBuffer, offsetSec = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.stopAudioBuffer();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.masterGain);
    src.start(0, Math.max(0, offsetSec));
    this.activeSource = src;
  }

  /** Play a warm multi-harmonic Grand Piano note (MIDI 21..108, 60 = C4) */
  playPianoNote(midiNote: number, durationSec = 0.55, velocity = 0.85) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;

    const now = ctx.currentTime;
    const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
    const hold = Math.max(0.24, Math.min(2.6, durationSec + 0.35));

    const noteGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7200, freq * 6.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 2.1), now + hold);

    // Natural piano hammer envelope
    const peak = 0.24 * velocity;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.008);
    noteGain.gain.exponentialRampToValueAtTime(peak * 0.42, now + 0.14);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, now + hold);

    // Fundamental triangle + subtle detuned 2nd harmonic + gentle 3rd harmonic bell
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.detune.setValueAtTime(2.5, now);

    const g2 = ctx.createGain();
    g2.gain.value = 0.32;

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    const g3 = ctx.createGain();
    g3.gain.value = 0.09;

    osc1.connect(filter);
    osc2.connect(g2).connect(filter);
    osc3.connect(g3).connect(filter);
    filter.connect(noteGain).connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    const stopAt = now + hold + 0.04;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  playCountdownTick(isGo = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isGo ? 880 : 523.25, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.32 : 0.14));
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.35 : 0.16));
  }

  playErrorClunk() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.16);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Normalized 0..1 spectrum bars (length = barCount) for the 3D Equalizer Towers */
  getSpectrumLevels(barCount = 16): number[] {
    const out = new Array<number>(barCount).fill(0);
    if (!this.analyser) return out;
    this.analyser.getByteFrequencyData(this.freqBins);
    const usable = Math.min(this.freqBins.length, 40);
    const step = Math.max(1, Math.floor(usable / barCount));
    for (let i = 0; i < barCount; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) {
        sum += this.freqBins[Math.min(this.freqBins.length - 1, i * step + j)];
      }
      out[i] = Math.min(1, sum / (step * 215));
    }
    return out;
  }

  dispose() {
    this.stopAudioBuffer();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const sharedPhoneSynth = new PianoAudioEngine();
