// Procedural Web Audio soundscape for Lagenda Royale

class LagendaAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    delay = 0,
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, filterFreq: number, gainVal = 0.14, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.1, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public draftPick() {
    this.tone(520, 780, 0.09, 'triangle', 0.13);
    this.tone(880, 1040, 0.08, 'sine', 0.08, 0.04);
  }

  public deploy(isHeavy = false) {
    if (isHeavy) {
      this.tone(140, 62, 0.22, 'sawtooth', 0.18);
      this.noise(0.16, 220, 0.14);
    } else {
      this.tone(320, 540, 0.1, 'triangle', 0.12);
    }
  }

  public kompangFanfare() {
    const beats = [0, 0.11, 0.22, 0.38, 0.5, 0.65];
    beats.forEach((d, idx) => {
      const f = idx % 2 === 0 ? 195 : 260;
      this.tone(f, f * 0.55, 0.11, 'triangle', 0.2, d);
      this.noise(0.06, 950, 0.11, d);
    });
    this.tone(523.25, 523.25, 0.22, 'triangle', 0.12, 0.22);
    this.tone(659.25, 659.25, 0.22, 'triangle', 0.12, 0.38);
    this.tone(783.99, 783.99, 0.42, 'triangle', 0.16, 0.55);
  }

  public durianSlam() {
    this.tone(180, 38, 0.34, 'sawtooth', 0.24);
    this.noise(0.28, 320, 0.22);
  }

  public lightning() {
    this.noise(0.36, 1800, 0.24);
    this.tone(1100, 95, 0.25, 'sawtooth', 0.18);
    this.tone(90, 42, 0.45, 'triangle', 0.2, 0.08);
  }

  public waterSplash() {
    this.noise(0.14, 2400, 0.09);
  }

  public parry() {
    this.tone(1320, 1760, 0.14, 'square', 0.13);
    this.tone(980, 1480, 0.18, 'triangle', 0.1, 0.03);
  }

  public frogHex() {
    this.tone(240, 460, 0.08, 'square', 0.11);
    this.tone(210, 420, 0.1, 'square', 0.11, 0.1);
  }

  public stealSemangat() {
    this.tone(740, 1180, 0.12, 'sine', 0.12);
    this.tone(1180, 1560, 0.12, 'sine', 0.1, 0.06);
  }

  public frenzyGong() {
    this.tone(165, 110, 0.9, 'triangle', 0.24);
    this.tone(330, 290, 0.75, 'sine', 0.14, 0.02);
    this.noise(0.3, 600, 0.14);
  }

  public towerDestroy() {
    this.tone(130, 32, 0.55, 'sawtooth', 0.28);
    this.noise(0.45, 360, 0.26);
    this.tone(523.25, 659.25, 0.24, 'triangle', 0.16, 0.18);
    this.tone(783.99, 1046.5, 0.35, 'triangle', 0.16, 0.34);
  }

  public cheer(kind: 'kompang' | 'horn' | 'fire' | 'clap') {
    if (kind === 'kompang') {
      this.tone(210, 120, 0.1, 'triangle', 0.16);
      this.tone(265, 150, 0.1, 'triangle', 0.16, 0.11);
      this.tone(210, 120, 0.12, 'triangle', 0.16, 0.22);
    } else if (kind === 'horn') {
      this.tone(440, 448, 0.3, 'sawtooth', 0.13);
      this.tone(554, 560, 0.3, 'sawtooth', 0.1, 0.02);
    } else if (kind === 'fire') {
      this.noise(0.2, 1200, 0.12);
      this.tone(420, 880, 0.16, 'triangle', 0.1);
    } else {
      this.noise(0.06, 1700, 0.14);
      this.noise(0.06, 1900, 0.14, 0.09);
      this.noise(0.07, 1650, 0.14, 0.18);
    }
  }
}

export const lagendaSfx = new LagendaAudio();
