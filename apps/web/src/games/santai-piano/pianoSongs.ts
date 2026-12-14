import type { PianoChartNote, PianoDifficulty } from '@bilik-santai/shared';

export interface BuiltInSongDef {
  id: string;
  title: string;
  artist: string;
  tag: string;
  defaultDifficulty: PianoDifficulty;
  bpm: number;
  accent: string;
  /** Compact melody tokens: [midiNote (0 = rest), beats] */
  melody: [number, number][];
}

// MIDI helpers: C4=60, D4=62, E4=64, F4=65, G4=67, A4=69, B4=71, C5=72, D5=74, E5=76, F5=77, G5=79, A5=81
export const BUILTIN_PIANO_SONGS: BuiltInSongDef[] = [
  {
    id: 'twinkle-blitz',
    title: 'Twinkle Star Blitz',
    artist: 'Classic Warm-Up',
    tag: 'Easy · Classic',
    defaultDifficulty: 'easy',
    bpm: 118,
    accent: '#38BDF8',
    melody: [
      [60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2],
      [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2],
      [67, 1], [67, 1], [65, 1], [65, 1], [64, 1], [64, 1], [62, 2],
      [67, 1], [67, 1], [65, 1], [65, 1], [64, 1], [64, 1], [62, 2],
      [60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2],
      [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2],
      // Speedier octave variation!
      [72, 0.5], [72, 0.5], [79, 0.5], [79, 0.5], [81, 0.5], [81, 0.5], [79, 1.5],
      [77, 0.5], [77, 0.5], [76, 0.5], [76, 0.5], [74, 0.5], [74, 0.5], [72, 2],
    ],
  },
  {
    id: 'rasa-sayang',
    title: 'Rasa Sayang',
    artist: 'Malaysian Folk Classic',
    tag: 'Easy · Malaysia 🇲🇾',
    defaultDifficulty: 'easy',
    bpm: 116,
    accent: '#22C55E',
    melody: [
      // "Rasa sayang hey! Rasa sayang sayang hey!"
      [67, 0.5], [69, 0.5], [67, 1], [64, 1], [67, 2],
      [67, 0.5], [69, 0.5], [67, 0.5], [64, 0.5], [62, 1], [64, 2],
      // "Hey lihat nona jauh, rasa sayang sayang hey!"
      [60, 0.5], [62, 0.5], [64, 1], [67, 1], [69, 1], [67, 1.5],
      [64, 0.5], [62, 1], [64, 1], [62, 1], [60, 2],
      // Verse melody
      [64, 1], [64, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2],
      [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [64, 1], [62, 2],
      // Chorus reprise upbeat!
      [67, 0.5], [69, 0.5], [67, 1], [64, 1], [67, 1.5],
      [67, 0.5], [69, 0.5], [72, 0.5], [69, 0.5], [67, 1], [64, 1.5],
      [60, 0.5], [62, 0.5], [64, 1], [67, 1], [69, 1], [67, 1],
      [64, 0.5], [62, 0.5], [64, 1], [62, 1], [60, 2.5],
    ],
  },
  {
    id: 'chan-mali-chan',
    title: 'Chan Mali Chan',
    artist: 'Malaysian Nostalgia Medley',
    tag: 'Normal · Malaysia 🇲🇾',
    defaultDifficulty: 'normal',
    bpm: 132,
    accent: '#F59E0B',
    melody: [
      // "Di mana dia anak kambing saya..."
      [60, 0.5], [64, 0.5], [67, 1], [67, 1], [69, 0.5], [67, 0.5], [64, 1], [60, 1],
      [62, 0.5], [64, 0.5], [65, 1], [65, 1], [67, 0.5], [65, 0.5], [64, 1], [62, 1],
      [60, 0.5], [64, 0.5], [67, 1], [67, 1], [69, 0.5], [67, 0.5], [64, 1], [67, 1],
      [69, 1], [67, 0.5], [65, 0.5], [64, 1], [62, 1], [60, 2],
      // "Chan mali chan, chan mali chan, ketipung payung!"
      [67, 0.5], [67, 0.5], [69, 0.5], [67, 0.5], [64, 1], [60, 1],
      [67, 0.5], [67, 0.5], [69, 0.5], [67, 0.5], [64, 1], [67, 1],
      [72, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [65, 0.5], [64, 0.5], [62, 1],
      [64, 0.5], [65, 0.5], [67, 1], [64, 0.5], [62, 0.5], [60, 2],
      // Finale high energy repeat
      [72, 0.5], [72, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [67, 0.5], [64, 1],
      [67, 0.5], [69, 0.5], [72, 0.5], [74, 0.5], [76, 1], [72, 2],
    ],
  },
  {
    id: 'fur-elise',
    title: 'Für Elise',
    artist: 'Ludwig van Beethoven',
    tag: 'Normal · Masterpiece',
    defaultDifficulty: 'normal',
    bpm: 126,
    accent: '#A855F7',
    melody: [
      [76, 0.5], [75, 0.5], [76, 0.5], [75, 0.5], [76, 0.5], [71, 0.5], [74, 0.5], [72, 0.5], [69, 1.5],
      [60, 0.5], [64, 0.5], [69, 0.5], [71, 1.5],
      [64, 0.5], [68, 0.5], [71, 0.5], [72, 1.5],
      [64, 0.5], [76, 0.5], [75, 0.5], [76, 0.5], [75, 0.5], [76, 0.5], [71, 0.5], [74, 0.5], [72, 0.5], [69, 1.5],
      [60, 0.5], [64, 0.5], [69, 0.5], [71, 1.5],
      [64, 0.5], [72, 0.5], [71, 0.5], [69, 2],
      // B-section
      [71, 0.5], [72, 0.5], [74, 0.5], [76, 1.5],
      [67, 0.5], [77, 0.5], [76, 0.5], [74, 1.5],
      [65, 0.5], [76, 0.5], [74, 0.5], [72, 1.5],
      [64, 0.5], [74, 0.5], [72, 0.5], [71, 1.5],
      // Reprise
      [76, 0.5], [75, 0.5], [76, 0.5], [75, 0.5], [76, 0.5], [71, 0.5], [74, 0.5], [72, 0.5], [69, 2],
    ],
  },
  {
    id: 'canon-in-d',
    title: 'Canon in D (Rock Mix)',
    artist: 'Johann Pachelbel',
    tag: 'Hard · Virtuoso',
    defaultDifficulty: 'hard',
    bpm: 138,
    accent: '#EC4899',
    melody: [
      // Graceful half notes (Hold Tiles!)
      [78, 1.5], [76, 1.5], [74, 1.5], [73, 1.5],
      [71, 1.5], [69, 1.5], [71, 1.5], [73, 1.5],
      // Flowing 8th notes
      [74, 0.5], [78, 0.5], [81, 0.5], [79, 0.5], [78, 0.5], [74, 0.5], [78, 0.5], [76, 0.5],
      [74, 0.5], [71, 0.5], [74, 0.5], [78, 0.5], [79, 0.5], [78, 0.5], [76, 0.5], [74, 0.5],
      [71, 0.5], [74, 0.5], [79, 0.5], [78, 0.5], [76, 0.5], [79, 0.5], [78, 0.5], [76, 0.5],
      [74, 0.5], [73, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [66, 0.5], [64, 0.5], [69, 0.5],
      // Virtuoso arpeggio run
      [74, 0.45], [76, 0.45], [78, 0.45], [79, 0.45], [81, 0.45], [79, 0.45], [78, 0.45], [76, 0.45],
      [74, 0.45], [73, 0.45], [74, 0.45], [76, 0.45], [78, 0.45], [76, 0.45], [74, 0.45], [73, 0.45],
      [71, 0.5], [74, 0.5], [76, 0.5], [78, 0.5], [79, 0.5], [81, 0.5], [79, 0.5], [78, 0.5],
      [76, 0.5], [78, 0.5], [79, 0.5], [76, 0.5], [74, 2.0],
    ],
  },
  {
    id: 'turkish-march',
    title: 'Turkish March',
    artist: 'Wolfgang A. Mozart',
    tag: 'Expert · Lightning',
    defaultDifficulty: 'expert',
    bpm: 152,
    accent: '#EF4444',
    melody: [
      [71, 0.35], [69, 0.35], [68, 0.35], [69, 0.35], [72, 1.0],
      [74, 0.35], [72, 0.35], [71, 0.35], [72, 0.35], [76, 1.0],
      [77, 0.35], [76, 0.35], [75, 0.35], [76, 0.35], [83, 0.35], [81, 0.35], [80, 0.35], [81, 0.35],
      [83, 0.35], [81, 0.35], [80, 0.35], [81, 0.35], [84, 1.2],
      [81, 0.5], [84, 0.5], [79, 0.5], [81, 0.5], [83, 0.5], [81, 0.5], [79, 0.5], [81, 0.5],
      [79, 0.5], [81, 0.5], [83, 0.5], [81, 0.5], [79, 0.5], [78, 0.5], [76, 1.2],
      // Rapid fire reprise
      [71, 0.35], [69, 0.35], [68, 0.35], [69, 0.35], [72, 0.8],
      [74, 0.35], [72, 0.35], [71, 0.35], [72, 0.35], [76, 0.8],
      [77, 0.35], [76, 0.35], [75, 0.35], [76, 0.35], [83, 0.35], [81, 0.35], [80, 0.35], [81, 0.35],
      [84, 0.5], [81, 0.5], [79, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [71, 0.5], [69, 1.8],
    ],
  },
];

export function getScrollWindowMs(diff: PianoDifficulty): number {
  switch (diff) {
    case 'easy':
      return 1650;
    case 'normal':
      return 1350;
    case 'hard':
      return 1120;
    case 'expert':
      return 920;
  }
}

export function mapPitchToLane(
  midiNote: number,
  prevLane: number,
  minMidi: number,
  maxMidi: number,
): 0 | 1 | 2 | 3 {
  const span = Math.max(4, maxMidi - minMidi);
  const norm = (midiNote - minMidi) / span;
  let lane = Math.max(0, Math.min(3, Math.floor(norm * 3.99)));
  // Avoid robotic 3x same-lane repetitions while preserving melody direction
  if (lane === prevLane) {
    lane = (lane + (midiNote % 2 === 0 ? 1 : 3)) % 4;
  }
  return lane as 0 | 1 | 2 | 3;
}

export function buildBuiltInChart(
  song: BuiltInSongDef,
  difficulty: PianoDifficulty,
): { notes: PianoChartNote[]; durationMs: number; bpm: number } {
  const speedMult =
    difficulty === 'easy'
      ? 0.88
      : difficulty === 'normal'
        ? 1.0
        : difficulty === 'hard'
          ? 1.14
          : 1.28;
  const effBpm = Math.round(song.bpm * speedMult);
  const beatMs = 60000 / effBpm;

  const pitches = song.melody.filter(([m]) => m > 0).map(([m]) => m);
  const minMidi = Math.min(...pitches, 60);
  const maxMidi = Math.max(...pitches, 76);

  const notes: PianoChartNote[] = [];
  let cursorMs = 1200; // Clean 1.2s visual approach before first tile hits line
  let prevLane = 1;
  let nextId = 1;

  const allowDoubleChords = difficulty === 'hard' || difficulty === 'expert';
  const chordChance = difficulty === 'expert' ? 0.24 : 0.14;

  song.melody.forEach(([midi, beats], idx) => {
    const durMs = beats * beatMs;
    if (midi > 0) {
      const lane = mapPitchToLane(midi, prevLane, minMidi, maxMidi);
      // Long notes (>= 1.45 beats) become glowing Hold / Sustain Tiles!
      const holdMs = beats >= 1.45 ? Math.round(Math.min(1150, durMs * 0.78)) : 0;

      notes.push({
        id: nextId++,
        lane,
        timeMs: Math.round(cursorMs),
        durationMs: holdMs,
        midiNote: midi,
      });

      // Occasional thrilling 2-thumb Double Chords on Hard/Expert (only on non-hold beats)
      if (
        allowDoubleChords &&
        holdMs === 0 &&
        idx > 2 &&
        idx % 5 === 0 &&
        ((idx * 17 + midi) % 100) / 100 < chordChance
      ) {
        const chordLane = ((lane + 2) % 4) as 0 | 1 | 2 | 3;
        notes.push({
          id: nextId++,
          lane: chordLane,
          timeMs: Math.round(cursorMs),
          durationMs: 0,
          midiNote: midi - 5, // Musical harmonic fifth below!
        });
      }

      prevLane = lane;
    }
    cursorMs += durMs;
  });

  return {
    notes,
    durationMs: Math.round(cursorMs + 1600),
    bpm: effBpm,
  };
}
