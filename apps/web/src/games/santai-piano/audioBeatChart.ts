import type { PianoChartNote, PianoDifficulty } from '@bilik-santai/shared';

/**
 * Client-side Web Audio Spectral Energy-Flux Onset & Beat Detector.
 * Turns ANY user-uploaded .MP3 / .WAV / .OGG / .M4A song into a beat-synced
 * 4-lane Piano Tiles chart (with Single Taps, Long Hold Tiles & Hard/Expert Double Chords!).
 */
export async function analyzeAudioToPianoChart(
  arrayBuffer: ArrayBuffer,
  difficulty: PianoDifficulty,
  ctx?: AudioContext,
): Promise<{
  audioBuffer: AudioBuffer;
  notes: PianoChartNote[];
  durationMs: number;
  estimatedBpm: number;
}> {
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  const localCtx = ctx ?? new Ctor();
  const shouldClose = !ctx;

  // decodeAudioData detaches the passed buffer, so slice a clean copy!
  const audioBuffer = await localCtx.decodeAudioData(arrayBuffer.slice(0));
  if (shouldClose) {
    localCtx.close().catch(() => {});
  }

  const sampleRate = audioBuffer.sampleRate;
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;

  // Cap single party round length to 3.5 minutes max so charts stay responsive & crisp
  const maxSamples = Math.min(ch0.length, Math.floor(sampleRate * 210));
  const hop = Math.floor(sampleRate * 0.025); // 25ms frame resolution
  const frameCount = Math.floor(maxSamples / hop);

  const energies = new Float32Array(frameCount);
  const brightness = new Float32Array(frameCount);

  for (let f = 0; f < frameCount; f++) {
    const start = f * hop;
    let sumSq = 0;
    let zeroCross = 0;
    let prevSample = 0;
    for (let i = 0; i < hop; i++) {
      const idx = start + i;
      const s = ch1 ? (ch0[idx] + ch1[idx]) * 0.5 : ch0[idx];
      sumSq += s * s;
      if ((s >= 0 && prevSample < 0) || (s < 0 && prevSample >= 0)) {
        zeroCross++;
      }
      prevSample = s;
    }
    energies[f] = Math.sqrt(sumSq / hop);
    brightness[f] = zeroCross / hop; // rough pitch/timbre contour -> maps lanes organically!
  }

  // Compute positive half-wave energy flux
  const flux = new Float32Array(frameCount);
  for (let f = 1; f < frameCount; f++) {
    flux[f] = Math.max(0, energies[f] - energies[f - 1]);
  }

  // Adaptive local threshold (rolling 1.0s window = 40 frames)
  const minGapMs =
    difficulty === 'easy'
      ? 520
      : difficulty === 'normal'
        ? 340
        : difficulty === 'hard'
          ? 230
          : 170;
  const sensitivity =
    difficulty === 'easy'
      ? 1.58
      : difficulty === 'normal'
        ? 1.32
        : difficulty === 'hard'
          ? 1.15
          : 1.04;

  const peaks: { timeMs: number; strength: number; bright: number; sustainMs: number }[] = [];
  let lastPeakMs = 950; // leave 1.2s visual approach at start
  const win = 20;

  for (let f = 2; f < frameCount - 2; f++) {
    const timeMs = f * 25;
    if (timeMs < 1150 || timeMs - lastPeakMs < minGapMs) continue;
    if (flux[f] <= flux[f - 1] || flux[f] < flux[f + 1]) continue;

    let localMean = 0;
    const lo = Math.max(0, f - win);
    const hi = Math.min(frameCount - 1, f + win);
    for (let k = lo; k <= hi; k++) localMean += flux[k];
    localMean /= hi - lo + 1;

    if (flux[f] > Math.max(0.012, localMean * sensitivity)) {
      // Measure if energy stays sustained right after this onset -> Long Hold Tile!
      let sustainFrames = 0;
      const baseE = energies[f];
      for (let k = f + 1; k < Math.min(frameCount, f + 34); k++) {
        if (energies[k] >= baseE * 0.62) {
          sustainFrames++;
        } else {
          break;
        }
      }
      const sustainMs = sustainFrames >= 16 ? Math.min(920, sustainFrames * 25) : 0;

      peaks.push({
        timeMs,
        strength: flux[f] / Math.max(0.001, localMean),
        bright: brightness[f],
        sustainMs,
      });
      lastPeakMs = timeMs + (sustainMs > 0 ? Math.floor(sustainMs * 0.72) : 0);
    }
  }

  // Fallback rhythmic grid if the uploaded track is ambient/super quiet
  const durationMs = Math.round((maxSamples / sampleRate) * 1000);
  if (peaks.length < 16) {
    const step = Math.max(360, minGapMs);
    for (let t = 1200; t < durationMs - 800; t += step) {
      peaks.push({
        timeMs: t,
        strength: 1.4,
        bright: ((t / step) % 4) * 0.25,
        sustainMs: 0,
      });
    }
  }

  // Normalize brightness distribution into 4 piano lanes cleanly
  const sortedBright = peaks.map((p) => p.bright).sort((a, b) => a - b);
  const q1 = sortedBright[Math.floor(sortedBright.length * 0.25)] ?? 0.05;
  const q2 = sortedBright[Math.floor(sortedBright.length * 0.5)] ?? 0.1;
  const q3 = sortedBright[Math.floor(sortedBright.length * 0.75)] ?? 0.18;

  const allowDouble = difficulty === 'hard' || difficulty === 'expert';
  const doubleThreshold = difficulty === 'expert' ? 2.15 : 2.55;

  const notes: PianoChartNote[] = [];
  let prevLane = 1;
  let nextId = 1;

  for (let i = 0; i < peaks.length; i++) {
    const pk = peaks[i];
    let lane: number =
      pk.bright < q1 ? 0 : pk.bright < q2 ? 1 : pk.bright < q3 ? 2 : 3;
    if (lane === prevLane) {
      lane = (lane + (i % 2 === 0 ? 1 : 3)) % 4;
    }

    // Don't overlap next onset with a long hold tile
    const nextPk = peaks[i + 1];
    let holdMs = pk.sustainMs;
    if (holdMs > 0 && nextPk && pk.timeMs + holdMs > nextPk.timeMs - 140) {
      holdMs = 0;
    }

    const pentatonicMidi = [60, 62, 64, 67, 69, 72, 74, 76][lane * 2 + (i % 2)];
    notes.push({
      id: nextId++,
      lane: lane as 0 | 1 | 2 | 3,
      timeMs: Math.round(pk.timeMs),
      durationMs: Math.round(holdMs),
      midiNote: pentatonicMidi,
    });

    if (allowDouble && holdMs === 0 && pk.strength >= doubleThreshold) {
      const pairLane = ((lane + 2) % 4) as 0 | 1 | 2 | 3;
      notes.push({
        id: nextId++,
        lane: pairLane,
        timeMs: Math.round(pk.timeMs),
        durationMs: 0,
        midiNote: pentatonicMidi + 4,
      });
    }

    prevLane = lane;
  }

  // Estimate average BPM from median inter-onset gap
  const gaps: number[] = [];
  for (let i = 1; i < peaks.length; i++) {
    const g = peaks[i].timeMs - peaks[i - 1].timeMs;
    if (g >= 240 && g <= 1100) gaps.push(g);
  }
  gaps.sort((a, b) => a - b);
  const medGap = gaps[Math.floor(gaps.length / 2)] ?? 480;
  const estimatedBpm = Math.max(76, Math.min(180, Math.round(60000 / medGap)));

  return {
    audioBuffer,
    notes,
    durationMs: durationMs + 1200,
    estimatedBpm,
  };
}
