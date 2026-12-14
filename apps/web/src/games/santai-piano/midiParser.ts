import type { PianoChartNote, PianoDifficulty } from '@bilik-santai/shared';
import { mapPitchToLane } from './pianoSongs';

/**
 * Lightweight zero-dependency Standard MIDI File (.MID, Type 0 & Type 1) parser.
 * Converts uploaded .mid piano files directly into 4-lane Piano Tiles charts!
 */
export function parseMidiToPianoChart(
  arrayBuffer: ArrayBuffer,
  difficulty: PianoDifficulty,
): { notes: PianoChartNote[]; durationMs: number; bpm: number } {
  const view = new DataView(arrayBuffer);
  const len = arrayBuffer.byteLength;
  if (len < 14) {
    throw new Error('MIDI file is too small.');
  }

  const headerTag = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3),
  );
  if (headerTag !== 'MThd') {
    throw new Error('Invalid MIDI header (expected MThd).');
  }

  const headerLen = view.getUint32(4);
  const trackCount = view.getUint16(10);
  const division = view.getUint16(12);
  const ticksPerBeat = division & 0x8000 ? 480 : Math.max(1, division);

  let offset = 8 + headerLen;
  const rawEvents: { tick: number; type: 'on' | 'off'; pitch: number }[] = [];
  const tempos: { tick: number; usPerBeat: number }[] = [
    { tick: 0, usPerBeat: 500000 }, // default 120 BPM
  ];

  const readVarLen = (): number => {
    let val = 0;
    for (let i = 0; i < 4 && offset < len; i++) {
      const b = view.getUint8(offset++);
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return val;
  };

  for (let tr = 0; tr < trackCount && offset + 8 <= len; tr++) {
    const tag = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );
    const trLen = view.getUint32(offset + 4);
    offset += 8;
    const trackEnd = Math.min(len, offset + trLen);
    if (tag !== 'MTrk') {
      offset = trackEnd;
      continue;
    }

    let tick = 0;
    let runningStatus = 0;

    while (offset < trackEnd) {
      tick += readVarLen();
      if (offset >= trackEnd) break;

      let status = view.getUint8(offset);
      if (status < 0x80) {
        status = runningStatus;
      } else {
        offset++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        // Meta event
        const metaType = view.getUint8(offset++);
        const mLen = readVarLen();
        if (metaType === 0x51 && mLen === 3 && offset + 3 <= trackEnd) {
          const us =
            (view.getUint8(offset) << 16) |
            (view.getUint8(offset + 1) << 8) |
            view.getUint8(offset + 2);
          if (us > 0) tempos.push({ tick, usPerBeat: us });
        }
        offset += mLen;
      } else if (status === 0xf0 || status === 0xf7) {
        const sLen = readVarLen();
        offset += sLen;
      } else {
        const cmd = status & 0xf0;
        const ch = status & 0x0f;
        const d1 = offset < trackEnd ? view.getUint8(offset++) : 0;
        const needsTwo = cmd !== 0xc0 && cmd !== 0xd0;
        const d2 = needsTwo && offset < trackEnd ? view.getUint8(offset++) : 0;

        // Skip percussion channel 10 (ch === 9)
        if (ch !== 9) {
          if (cmd === 0x90 && d2 > 0) {
            rawEvents.push({ tick, type: 'on', pitch: d1 });
          } else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
            rawEvents.push({ tick, type: 'off', pitch: d1 });
          }
        }
      }
    }
    offset = trackEnd;
  }

  tempos.sort((a, b) => a.tick - b.tick);
  const tickToMs = (targetTick: number): number => {
    let ms = 0;
    let lastTick = 0;
    let curUs = 500000;
    for (const tm of tempos) {
      if (tm.tick >= targetTick) break;
      ms += ((tm.tick - lastTick) / ticksPerBeat) * (curUs / 1000);
      lastTick = tm.tick;
      curUs = tm.usPerBeat;
    }
    ms += ((targetTick - lastTick) / ticksPerBeat) * (curUs / 1000);
    return ms;
  };

  // Match Note On -> Note Off
  rawEvents.sort((a, b) => a.tick - b.tick);
  const activeNotes = new Map<number, number>();
  const rawNotes: { timeMs: number; durationMs: number; pitch: number }[] = [];

  for (const ev of rawEvents) {
    if (ev.type === 'on') {
      activeNotes.set(ev.pitch, ev.tick);
    } else if (ev.type === 'off') {
      const startTick = activeNotes.get(ev.pitch);
      if (startTick !== undefined) {
        activeNotes.delete(ev.pitch);
        const tMs = tickToMs(startTick);
        const durMs = Math.max(80, tickToMs(ev.tick) - tMs);
        if (tMs <= 210_000) {
          rawNotes.push({ timeMs: tMs, durationMs: durMs, pitch: ev.pitch });
        }
      }
    }
  }

  if (rawNotes.length === 0) {
    throw new Error('No playable piano notes found in MIDI file.');
  }

  // Shift earliest note to 1200ms lead-in
  const firstMs = Math.min(...rawNotes.map((n) => n.timeMs));
  const pitches = rawNotes.map((n) => n.pitch);
  const minMidi = Math.min(...pitches);
  const maxMidi = Math.max(...pitches);

  const minGapMs =
    difficulty === 'easy'
      ? 420
      : difficulty === 'normal'
        ? 250
        : difficulty === 'hard'
          ? 165
          : 120;
  const allowDouble = difficulty === 'hard' || difficulty === 'expert';

  const notes: PianoChartNote[] = [];
  let prevLane = 1;
  let lastTimeMs = -9999;
  let chordCountAtTime = 0;
  let nextId = 1;

  for (const rn of rawNotes) {
    const tMs = Math.round(rn.timeMs - firstMs + 1200);
    const sameBeat = Math.abs(tMs - lastTimeMs) < 35;

    if (sameBeat) {
      if (!allowDouble || chordCountAtTime >= 2) continue;
      const pairLane = ((prevLane + 2) % 4) as 0 | 1 | 2 | 3;
      notes.push({
        id: nextId++,
        lane: pairLane,
        timeMs: lastTimeMs,
        durationMs: 0,
        midiNote: rn.pitch,
      });
      chordCountAtTime++;
      continue;
    }

    if (tMs - lastTimeMs < minGapMs) continue;

    const lane = mapPitchToLane(rn.pitch, prevLane, minMidi, maxMidi);
    const holdMs = rn.durationMs >= 560 ? Math.round(Math.min(1100, rn.durationMs * 0.78)) : 0;

    notes.push({
      id: nextId++,
      lane,
      timeMs: tMs,
      durationMs: holdMs,
      midiNote: rn.pitch,
    });

    prevLane = lane;
    lastTimeMs = tMs;
    chordCountAtTime = 1;
  }

  const lastNote = notes[notes.length - 1];
  const durationMs = (lastNote ? lastNote.timeMs + lastNote.durationMs : 15000) + 1800;
  const bpm = Math.max(70, Math.min(185, Math.round(60_000_000 / (tempos[0]?.usPerBeat ?? 500000))));

  return { notes, durationMs, bpm };
}
