import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FolderOpen,
  LogOut,
  Music,
  Play,
  Plus,
  Save,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  PianoChartNote,
  PianoDifficulty,
  PianoJudgement,
  SantaiPianoPhoneState,
} from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import type { HostGameProps } from '../types';
import { analyzeAudioToPianoChart } from './audioBeatChart';
import { parseMidiToPianoChart } from './midiParser';
import {
  BUILTIN_PIANO_SONGS,
  buildBuiltInChart,
  getScrollWindowMs,
} from './pianoSongs';
import { PianoStage3D } from './PianoStage3D';
import { PianoAudioEngine } from './pianoSynth';
import {
  deletePlaylistFromDb,
  loadSavedPlaylists,
  savePlaylistToDb,
  type PlaylistTrackItem,
  type SavedPianoPlaylist,
} from './playlistStorage';

interface LivePlayerScore {
  playerId: string;
  name: string;
  color: string;
  accessory: HostGameProps['room']['players'][number]['accessory'];
  isBot: boolean;
  priorScore: number;
  trackScore: number;
  combo: number;
  maxCombo: number;
  stars: number;
  accuracyPct: number;
  perfects: number;
  misses: number;
  fever: boolean;
  lastJudgement?: PianoJudgement;
  lastJudgeAt: number;
  // Bot simulation internal state
  botSkill: number;
  botNoteCursor: number;
}

interface PreparedTrack {
  runId: string;
  item: PlaylistTrackItem;
  notes: PianoChartNote[];
  durationMs: number;
  bpm: number;
  scrollWindowMs: number;
  audioBuffer?: AudioBuffer;
}

const DIFF_OPTIONS: PianoDifficulty[] = ['easy', 'normal', 'hard', 'expert'];

function makeDefaultPlaylist(): PlaylistTrackItem[] {
  const rasa = BUILTIN_PIANO_SONGS.find((s) => s.id === 'rasa-sayang') ?? BUILTIN_PIANO_SONGS[0];
  return [
    {
      uid: `track-${Date.now()}-1`,
      source: 'builtin',
      builtinId: rasa.id,
      title: rasa.title,
      artist: rasa.artist,
      difficulty: rasa.defaultDifficulty,
      accent: rasa.accent,
    },
  ];
}

export function SantaiPianoHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const stageMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<PianoStage3D | null>(null);
  const audioRef = useRef<PianoAudioEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [phase, setPhase] = useState<SantaiPianoPhoneState['phase']>('setup');
  const [muted, setMuted] = useState(false);
  const [playlist, setPlaylist] = useState<PlaylistTrackItem[]>(makeDefaultPlaylist);
  const [savedPlaylists, setSavedPlaylists] = useState<SavedPianoPlaylist[]>([]);
  const [playlistName, setPlaylistName] = useState('My Party Mix');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);

  const [trackIndex, setTrackIndex] = useState(0);
  const [countdownNum, setCountdownNum] = useState(3);
  const [nowPlayingMeta, setNowPlayingMeta] = useState<{
    title: string;
    artist: string;
    difficulty: PianoDifficulty;
    bpm: number;
    durationMs: number;
    elapsedMs: number;
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LivePlayerScore[]>([]);

  // Live mutable refs for 60fps loop & Socket.IO sync
  const phaseRef = useRef<SantaiPianoPhoneState['phase']>('setup');
  const activeTrackRef = useRef<PreparedTrack | null>(null);
  const trackStartPerfRef = useRef<number>(0);
  const playedNoteIdxRef = useRef<number>(0);
  const audioBufferStartedRef = useRef<boolean>(false);
  const trackIndexRef = useRef<number>(0);
  const playlistRef = useRef<PlaylistTrackItem[]>(playlist);
  const playersRef = useRef<Map<string, LivePlayerScore>>(new Map());
  const chartSentRunIdRef = useRef<string>('');
  const finishedRef = useRef(false);

  playlistRef.current = playlist;
  phaseRef.current = phase;

  // Initialize player scoreboard entries
  useEffect(() => {
    const map = new Map<string, LivePlayerScore>();
    room.players.forEach((p, idx) => {
      const existing = playersRef.current.get(p.id);
      map.set(
        p.id,
        existing ?? {
          playerId: p.id,
          name: p.name,
          color: p.color,
          accessory: p.accessory,
          isBot: p.isBot,
          priorScore: 0,
          trackScore: 0,
          combo: 0,
          maxCombo: 0,
          stars: 0,
          accuracyPct: 100,
          perfects: 0,
          misses: 0,
          fever: false,
          lastJudgeAt: 0,
          botSkill: 0.84 + ((idx * 37) % 12) * 0.01,
          botNoteCursor: 0,
        },
      );
    });
    playersRef.current = map;
    setLeaderboard(Array.from(map.values()));
  }, [room.players]);

  // Mount Three.js 3D Neon Piano Concert Stage & load saved IndexedDB playlists
  useEffect(() => {
    const audio = new PianoAudioEngine();
    audioRef.current = audio;

    if (stageMountRef.current) {
      const stage = new PianoStage3D(stageMountRef.current, audio);
      stageRef.current = stage;
    }

    loadSavedPlaylists()
      .then((list) => setSavedPlaylists(list))
      .catch(() => {});

    return () => {
      stageRef.current?.dispose();
      stageRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const getSortedPlayers = useCallback((): LivePlayerScore[] => {
    return Array.from(playersRef.current.values()).sort(
      (a, b) => b.priorScore + b.trackScore - (a.priorScore + a.trackScore),
    );
  }, []);

  const syncPhones = useCallback(
    (includeChart: boolean) => {
      const sorted = getSortedPlayers();
      const leader = sorted[0];
      const prepared = activeTrackRef.current;
      const nowPerf = performance.now();
      const startInMs = prepared
        ? Math.round(trackStartPerfRef.current - nowPerf)
        : 0;
      const pPreview = playlistRef.current.map((t) => t.title);

      sorted.forEach((ps, idx) => {
        if (ps.isBot) return;
        const payload: SantaiPianoPhoneState = {
          gameId: 'santai-piano',
          phase: phaseRef.current,
          trackRunId: prepared?.runId ?? 'setup',
          trackIndex: trackIndexRef.current,
          totalTracks: playlistRef.current.length,
          trackTitle: prepared?.item.title ?? (pPreview[0] || 'Santai Piano'),
          trackArtist: prepared?.item.artist ?? 'Custom Playlist Studio',
          difficulty: prepared?.item.difficulty ?? 'normal',
          bpm: prepared?.bpm ?? 120,
          durationMs: prepared?.durationMs ?? 30000,
          scrollWindowMs: prepared?.scrollWindowMs ?? 1350,
          startInMs,
          priorScore: ps.priorScore,
          rank: idx + 1,
          totalPlayers: sorted.length,
          leaderName: leader?.name ?? '',
          leaderScore: leader ? leader.priorScore + leader.trackScore : 0,
          playlistPreview: pPreview,
        };
        if (includeChart && prepared) {
          payload.notes = prepared.notes;
        }
        onSendPhoneState(payload, ps.playerId);
      });
    },
    [getSortedPlayers, onSendPhoneState],
  );

  const finishConcert = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    audioRef.current?.stopAudioBuffer();
    phaseRef.current = 'finished';
    setPhase('finished');
    syncPhones(false);

    const sorted = getSortedPlayers();
    const winner = sorted[0];
    const scores: Record<string, { points: number; badge?: string }> = {};
    for (const p of sorted) {
      const total = Math.max(100, Math.round(p.priorScore + p.trackScore));
      const starTxt = p.stars >= 3 ? '★★★' : p.stars === 2 ? '★★' : p.stars === 1 ? '★' : '🎹';
      scores[p.playerId] = {
        points: total,
        badge:
          p.maxCombo >= 50
            ? `⚡ FEVER ${p.maxCombo}x · ${starTxt}`
            : `${starTxt} ${p.accuracyPct}% Acc · Max ${p.maxCombo}x`,
      };
    }

    onFinishRound({
      gameId: 'santai-piano',
      headline: winner
        ? `🎹 ${winner.name} ruled the Santai Piano Concert!`
        : 'Santai Piano Concert Complete!',
      scores,
    });
  }, [getSortedPlayers, onFinishRound, syncPhones]);

  const launchTrackAtIndex = useCallback(
    async (idx: number) => {
      const items = playlistRef.current;
      if (idx >= items.length) {
        finishConcert();
        return;
      }

      const item = items[idx];
      trackIndexRef.current = idx;
      setTrackIndex(idx);
      setAnalyzing(true);
      setStatusMsg(
        item.source === 'audio'
          ? `Analyzing beats for "${item.title}"...`
          : `Preparing "${item.title}"...`,
      );

      try {
        const ctx = audioRef.current?.ensureContext() ?? undefined;
        let notes: PianoChartNote[] = [];
        let durationMs = 30000;
        let bpm = 120;
        let audioBuffer: AudioBuffer | undefined;

        if (item.source === 'builtin') {
          const song =
            BUILTIN_PIANO_SONGS.find((s) => s.id === item.builtinId) ??
            BUILTIN_PIANO_SONGS[0];
          const built = buildBuiltInChart(song, item.difficulty);
          notes = built.notes;
          durationMs = built.durationMs;
          bpm = built.bpm;
        } else if (item.source === 'midi' && item.customBlob) {
          const buf = await item.customBlob.arrayBuffer();
          const parsed = parseMidiToPianoChart(buf, item.difficulty);
          notes = parsed.notes;
          durationMs = parsed.durationMs;
          bpm = parsed.bpm;
        } else if (item.source === 'audio' && item.customBlob) {
          const buf = await item.customBlob.arrayBuffer();
          const res = await analyzeAudioToPianoChart(buf, item.difficulty, ctx);
          notes = res.notes;
          durationMs = res.durationMs;
          bpm = res.estimatedBpm;
          audioBuffer = res.audioBuffer;
        }

        const runId = `run-${Date.now()}-${idx}`;
        const scrollWindowMs = getScrollWindowMs(item.difficulty);

        // Bank prior scores & reset per-track stats
        for (const ps of playersRef.current.values()) {
          ps.priorScore += ps.trackScore;
          ps.trackScore = 0;
          ps.combo = 0;
          ps.stars = 0;
          ps.perfects = 0;
          ps.misses = 0;
          ps.accuracyPct = 100;
          ps.fever = false;
          ps.botNoteCursor = 0;
        }

        const prepared: PreparedTrack = {
          runId,
          item,
          notes,
          durationMs,
          bpm,
          scrollWindowMs,
          audioBuffer,
        };
        activeTrackRef.current = prepared;
        playedNoteIdxRef.current = 0;
        audioBufferStartedRef.current = false;
        trackStartPerfRef.current = performance.now() + 3000;
        chartSentRunIdRef.current = runId;

        stageRef.current?.setTrackChart(notes, scrollWindowMs);
        setNowPlayingMeta({
          title: item.title,
          artist: item.artist,
          difficulty: item.difficulty,
          bpm,
          durationMs,
          elapsedMs: 0,
        });

        setAnalyzing(false);
        setStatusMsg('');
        phaseRef.current = 'countdown';
        setPhase('countdown');
        setCountdownNum(3);
        audioRef.current?.playCountdownTick(false);
        syncPhones(true);
      } catch (err) {
        setAnalyzing(false);
        setStatusMsg(
          err instanceof Error
            ? `Could not load "${item.title}": ${err.message}`
            : `Could not load "${item.title}"`,
        );
        // Skip broken track cleanly if more exist, else stay in setup
        if (idx + 1 < items.length) {
          window.setTimeout(() => launchTrackAtIndex(idx + 1), 1500);
        } else {
          phaseRef.current = 'setup';
          setPhase('setup');
          syncPhones(false);
        }
      }
    },
    [finishConcert, syncPhones],
  );

  // Subscribe to phone score/combo progress updates
  useEffect(() => {
    return subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-piano' || input.action !== 'progress') return;
      const prepared = activeTrackRef.current;
      if (!prepared || input.trackRunId !== prepared.runId) return;

      const ps = playersRef.current.get(playerId);
      if (!ps) return;
      ps.trackScore = Math.max(0, input.score);
      ps.combo = Math.max(0, input.combo);
      ps.maxCombo = Math.max(ps.maxCombo, input.maxCombo);
      ps.stars = input.stars;
      ps.accuracyPct = input.accuracyPct;
      ps.perfects = input.perfects;
      ps.misses = input.misses;
      ps.fever = input.fever;
      if (input.lastJudgement) {
        ps.lastJudgement = input.lastJudgement;
        ps.lastJudgeAt = performance.now();
        if (input.lastLane !== undefined && input.lastJudgement !== 'miss') {
          stageRef.current?.pulseLane(
            input.lastLane,
            input.lastJudgement === 'perfect' ? 1.0 : 0.7,
            input.lastJudgement === 'perfect',
          );
        }
      }
    });
  }, [subscribeInputs]);

  // Main high-precision playback, synth, Bot AI, and phone sync loop
  useEffect(() => {
    let lastCountBeep = 3;
    let lastUiRefresh = 0;
    let lastPhonePulse = 0;
    let summaryAdvanceAt = 0;

    const timer = window.setInterval(() => {
      const now = performance.now();
      const curPhase = phaseRef.current;
      const prepared = activeTrackRef.current;

      if (curPhase === 'setup') {
        if (now - lastPhonePulse > 700) {
          lastPhonePulse = now;
          syncPhones(false);
        }
        return;
      }

      if (curPhase === 'track-summary') {
        if (summaryAdvanceAt === 0) summaryAdvanceAt = now + 3400;
        if (now >= summaryAdvanceAt) {
          summaryAdvanceAt = 0;
          launchTrackAtIndex(trackIndexRef.current + 1);
        }
        return;
      }
      summaryAdvanceAt = 0;

      if (!prepared || curPhase === 'finished') return;

      const songTimeMs = now - trackStartPerfRef.current;

      // Countdown ticks (3, 2, 1 -> GO!)
      if (curPhase === 'countdown') {
        const secLeft = Math.max(0, Math.ceil(-songTimeMs / 1000));
        if (secLeft !== lastCountBeep && secLeft > 0) {
          lastCountBeep = secLeft;
          setCountdownNum(secLeft);
          audioRef.current?.playCountdownTick(false);
        }
        if (songTimeMs >= 0) {
          lastCountBeep = 3;
          phaseRef.current = 'playing';
          setPhase('playing');
          audioRef.current?.playCountdownTick(true);
          if (prepared.audioBuffer && !audioBufferStartedRef.current) {
            audioBufferStartedRef.current = true;
            audioRef.current?.playAudioBuffer(prepared.audioBuffer, 0);
          }
          syncPhones(false);
        }
      }

      // Check if ANY player is in ×4 FEVER!
      let anyFever = false;
      for (const ps of playersRef.current.values()) {
        if (ps.fever) {
          anyFever = true;
          break;
        }
      }
      stageRef.current?.setPlaybackState(songTimeMs, anyFever);

      // Drive TV Grand Piano Synth (for built-in & MIDI tracks) + 3D key lights
      if (phaseRef.current === 'playing') {
        const notes = prepared.notes;
        while (
          playedNoteIdxRef.current < notes.length &&
          notes[playedNoteIdxRef.current].timeMs <= songTimeMs
        ) {
          const n = notes[playedNoteIdxRef.current++];
          if (!prepared.audioBuffer) {
            audioRef.current?.playPianoNote(
              n.midiNote,
              n.durationMs > 0 ? n.durationMs / 1000 : 0.45,
              0.85,
            );
          }
          stageRef.current?.pulseLane(n.lane, 0.9, false);
        }

        // Simulate realistic Smart Bot AI pianists
        for (const ps of playersRef.current.values()) {
          if (!ps.isBot) continue;
          while (
            ps.botNoteCursor < notes.length &&
            notes[ps.botNoteCursor].timeMs <= songTimeMs
          ) {
            const bn = notes[ps.botNoteCursor++];
            const roll = Math.random();
            if (roll < ps.botSkill) {
              const isPerfect = roll < ps.botSkill * 0.72;
              ps.combo += 1;
              ps.maxCombo = Math.max(ps.maxCombo, ps.combo);
              const mult =
                ps.combo >= 50 ? 4 : ps.combo >= 25 ? 3 : ps.combo >= 10 ? 2 : 1;
              ps.fever = ps.combo >= 50;
              const base = bn.durationMs > 0 ? 120 : isPerfect ? 100 : 65;
              ps.trackScore += base * mult;
              if (isPerfect) ps.perfects += 1;
              ps.lastJudgement = isPerfect ? 'perfect' : 'great';
            } else {
              ps.combo = 0;
              ps.fever = false;
              ps.misses += 1;
              ps.trackScore = Math.max(0, ps.trackScore - 30);
              ps.lastJudgement = 'miss';
            }
            ps.lastJudgeAt = now;
            const totalTried = ps.botNoteCursor;
            const hits = Math.max(0, totalTried - ps.misses);
            ps.accuracyPct = Math.round((hits / Math.max(1, totalTried)) * 100);
            const maxExpected = Math.max(1, notes.length * 140);
            const ratio = ps.trackScore / maxExpected;
            ps.stars = ratio >= 0.72 ? 3 : ratio >= 0.42 ? 2 : ratio >= 0.16 ? 1 : 0;
          }
        }

        // Check Track Completion
        if (songTimeMs >= prepared.durationMs) {
          audioRef.current?.stopAudioBuffer();
          if (trackIndexRef.current + 1 < playlistRef.current.length) {
            phaseRef.current = 'track-summary';
            setPhase('track-summary');
            syncPhones(false);
          } else {
            finishConcert();
            return;
          }
        }
      }

      if (now - lastUiRefresh >= 120) {
        lastUiRefresh = now;
        setLeaderboard(getSortedPlayers());
        setNowPlayingMeta((prev) =>
          prev ? { ...prev, elapsedMs: Math.max(0, songTimeMs) } : prev,
        );
      }

      if (now - lastPhonePulse >= 450) {
        lastPhonePulse = now;
        // Re-send chart once during countdown in case a phone joined/reconnected slightly late
        syncPhones(phaseRef.current === 'countdown' && songTimeMs < -1200);
      }
    }, 30);

    return () => window.clearInterval(timer);
  }, [finishConcert, getSortedPlayers, launchTrackAtIndex, syncPhones]);

  // Playlist Studio Actions
  const addBuiltInTrack = (songId: string) => {
    const song = BUILTIN_PIANO_SONGS.find((s) => s.id === songId);
    if (!song) return;
    setPlaylist((prev) => [
      ...prev,
      {
        uid: `bi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        source: 'builtin',
        builtinId: song.id,
        title: song.title,
        artist: song.artist,
        difficulty: song.defaultDifficulty,
        accent: song.accent,
      },
    ]);
  };

  const handleUploadFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: PlaylistTrackItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const lower = f.name.toLowerCase();
      const isMidi = lower.endsWith('.mid') || lower.endsWith('.midi');
      const cleanTitle = f.name.replace(/\.[^/.]+$/, '').slice(0, 42);
      added.push({
        uid: `up-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
        source: isMidi ? 'midi' : 'audio',
        title: cleanTitle || 'Custom Track',
        artist: isMidi ? 'Uploaded MIDI Piano' : 'Uploaded MP3/Audio (Auto-Beat)',
        difficulty: 'normal',
        accent: isMidi ? '#06B6D4' : '#EC4899',
        customBlob: f,
        customFileName: f.name,
      });
    }
    setPlaylist((prev) => [...prev, ...added]);
    setStatusMsg(`Added ${added.length} custom track${added.length > 1 ? 's' : ''} to your playlist!`);
  };

  const updateTrackDifficulty = (uid: string, diff: PianoDifficulty) => {
    setPlaylist((prev) =>
      prev.map((t) => (t.uid === uid ? { ...t, difficulty: diff } : t)),
    );
  };

  const moveTrack = (idx: number, dir: -1 | 1) => {
    setPlaylist((prev) => {
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  };

  const removeTrack = (uid: string) => {
    setPlaylist((prev) => prev.filter((t) => t.uid !== uid));
  };

  const handleSavePlaylist = async () => {
    if (playlist.length === 0) return;
    const cleanName = playlistName.trim() || 'My Piano Playlist';
    const record: SavedPianoPlaylist = {
      id: `pl-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      name: cleanName,
      updatedAt: Date.now(),
      tracks: playlist,
    };
    try {
      await savePlaylistToDb(record);
      const updated = await loadSavedPlaylists();
      setSavedPlaylists(updated);
      setStatusMsg(`Saved playlist "${cleanName}" (${playlist.length} tracks) locally!`);
    } catch {
      setStatusMsg('Browser storage blocked saving — you can still play this playlist now!');
    }
  };

  const handleLoadPlaylist = (pl: SavedPianoPlaylist) => {
    setPlaylist(pl.tracks);
    setPlaylistName(pl.name);
    setStatusMsg(`Loaded playlist "${pl.name}" (${pl.tracks.length} tracks)!`);
  };

  const handleDeletePlaylist = async (id: string) => {
    await deletePlaylistFromDb(id).catch(() => {});
    const updated = await loadSavedPlaylists();
    setSavedPlaylists(updated);
  };

  const progressPct = nowPlayingMeta
    ? Math.min(100, Math.round((nowPlayingMeta.elapsedMs / Math.max(1, nowPlayingMeta.durationMs)) * 100))
    : 0;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#060916] text-white select-none">
      {/* Three.js 3D Neon Piano Concert Stage */}
      <div ref={stageMountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Concert Header */}
      <header className="absolute top-0 left-0 right-0 z-30 px-5 py-3 flex items-center justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 bg-[#0B1024]/90 border-2 border-indigo-400/70 rounded-2xl px-4 py-2 shadow-xl backdrop-blur">
          <span className="text-2xl">🎹</span>
          <div>
            <div className="font-display text-lg font-black text-white leading-tight">
              Santai Piano
            </div>
            <div className="text-xs font-bold text-indigo-300">
              {phase === 'setup'
                ? `Playlist Studio · ${playlist.length} track${playlist.length === 1 ? '' : 's'} queued`
                : `Track ${trackIndex + 1} / ${playlist.length} · ${nowPlayingMeta?.difficulty.toUpperCase() ?? ''}`}
            </div>
          </div>
        </div>

        {/* Center Now-Playing Bar during Concert */}
        {phase !== 'setup' && nowPlayingMeta && (
          <div className="flex-1 max-w-xl bg-[#0B1024]/90 border-2 border-cyan-400/70 rounded-2xl px-5 py-2 shadow-xl backdrop-blur">
            <div className="flex items-center justify-between text-xs font-bold text-cyan-200">
              <span className="font-display text-base font-black text-white truncate">
                🎵 {nowPlayingMeta.title}
              </span>
              <span className="shrink-0 ml-2 text-amber-300">
                {nowPlayingMeta.bpm} BPM · {progressPct}%
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-500 transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => {
                audioRef.current?.stopAudioBuffer();
                if (trackIndexRef.current + 1 < playlistRef.current.length) {
                  launchTrackAtIndex(trackIndexRef.current + 1);
                } else {
                  finishConcert();
                }
              }}
              className="neo-pill px-3 py-2 bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
              title="Skip to next track or finish"
            >
              <SkipForward className="w-4 h-4" />
              {trackIndex + 1 < playlist.length ? 'Next' : 'Finish'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMuted((v) => !v)}
            className="neo-pill px-3 py-2 bg-[#0B1024]/90 text-white border-indigo-400/70 cursor-pointer"
            title={muted ? 'Unmute TV Music' : 'Mute TV Music'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="neo-pill px-3.5 py-2 bg-white text-[#0F172A] text-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Lobby
          </button>
        </div>
      </header>

      {/* SETUP PHASE: Full Custom Playlist Studio Overlay */}
      {phase === 'setup' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pt-20 pb-6 px-5">
          <div className="w-full max-w-6xl h-full max-h-[600px] grid grid-cols-12 gap-4 bg-[#0B1024]/92 border-[3px] border-indigo-400/70 rounded-3xl p-5 shadow-2xl backdrop-blur-md overflow-hidden">
            {/* LEFT: Built-in Song Library + Upload MP3/WAV/MID */}
            <div className="col-span-6 flex flex-col min-h-0 gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-black text-cyan-200 flex items-center gap-2">
                  <Music className="w-5 h-5" />
                  Song Library & Custom Upload
                </h2>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp3,.wav,.ogg,.m4a,.mid,.midi,audio/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleUploadFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="neo-pill px-3.5 py-1.5 bg-gradient-to-r from-pink-500 to-amber-400 text-[#0F172A] text-xs font-black cursor-pointer shadow"
                >
                  <Upload className="w-4 h-4" />
                  Upload MP3 / WAV / MID
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 overflow-y-auto pr-1 flex-1">
                {BUILTIN_PIANO_SONGS.map((song) => (
                  <div
                    key={song.id}
                    className="rounded-2xl bg-slate-900/90 border-2 border-slate-700 hover:border-indigo-400 p-3 flex flex-col justify-between gap-2 transition"
                  >
                    <div>
                      <span
                        className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black text-[#0F172A]"
                        style={{ backgroundColor: song.accent }}
                      >
                        {song.tag}
                      </span>
                      <div className="font-display text-base font-extrabold text-white mt-1 leading-tight">
                        {song.title}
                      </div>
                      <div className="text-xs text-slate-400">
                        {song.artist} · {song.bpm} BPM
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addBuiltInTrack(song.id)}
                      className="w-full py-1.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/45 border border-indigo-400/60 text-indigo-100 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add to Playlist
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-indigo-950/70 border border-indigo-400/40 px-3 py-2 text-xs text-indigo-200">
                💡 <strong>Custom Songs:</strong> Upload any <code>.MP3</code>/<code>.WAV</code> (we auto-detect beats & play your real music on TV!) or <code>.MID</code> piano file, then save your playlist locally!
              </div>
            </div>

            {/* RIGHT: Active Concert Playlist Queue + Saved Playlists */}
            <div className="col-span-6 flex flex-col min-h-0 gap-3 border-l border-slate-700/80 pl-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-black text-amber-300">
                  Your Concert Setlist ({playlist.length})
                </h2>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={playlistName}
                    onChange={(e) => setPlaylistName(e.target.value)}
                    placeholder="Playlist name..."
                    className="w-36 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-600 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={playlist.length === 0}
                    onClick={handleSavePlaylist}
                    className="neo-pill px-2.5 py-1 bg-amber-400 text-[#0F172A] text-xs font-black cursor-pointer disabled:opacity-40"
                    title="Save this playlist in browser"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save
                  </button>
                </div>
              </div>

              {/* Queued Tracks */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-0">
                {playlist.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 border-2 border-dashed border-slate-700 rounded-2xl p-6">
                    <div className="text-3xl mb-1">🎶</div>
                    <div className="font-bold text-sm">Playlist is empty!</div>
                    <div className="text-xs mt-1">
                      Add songs from the left or upload your own MP3/WAV/MID.
                    </div>
                  </div>
                ) : (
                  playlist.map((track, idx) => (
                    <div
                      key={track.uid}
                      className="rounded-2xl bg-slate-900/95 border border-slate-700 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-amber-300">
                            #{idx + 1}
                          </span>
                          <span className="font-display font-extrabold text-sm text-white truncate">
                            {track.title}
                          </span>
                          {track.source !== 'builtin' && (
                            <span className="px-1.5 py-0.5 rounded bg-pink-500/25 border border-pink-400/50 text-[9px] font-black text-pink-200 uppercase shrink-0">
                              {track.source}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          {DIFF_OPTIONS.map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => updateTrackDifficulty(track.uid, d)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase cursor-pointer ${
                                track.difficulty === d
                                  ? 'bg-cyan-400 text-[#0F172A]'
                                  : 'bg-slate-800 text-slate-400 hover:text-white'
                              }`}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveTrack(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveTrack(idx, 1)}
                          disabled={idx === playlist.length - 1}
                          className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeTrack(track.uid)}
                          className="p-1 rounded-lg bg-rose-950/80 text-rose-300 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Saved Local Playlists Strip */}
              {savedPlaylists.length > 0 && (
                <div className="shrink-0 bg-slate-900/80 border border-slate-700 rounded-2xl p-2">
                  <div className="text-[10px] uppercase tracking-wider font-black text-slate-400 mb-1 flex items-center gap-1">
                    <FolderOpen className="w-3 h-3" />
                    Saved Playlists
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {savedPlaylists.map((pl) => (
                      <div
                        key={pl.id}
                        className="flex items-center gap-1 bg-indigo-950 border border-indigo-500/50 rounded-xl px-2 py-1 shrink-0"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadPlaylist(pl)}
                          className="text-xs font-bold text-indigo-100 hover:text-amber-300 cursor-pointer"
                        >
                          {pl.name} ({pl.tracks.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlaylist(pl.id)}
                          className="text-rose-400 hover:text-rose-200 text-xs cursor-pointer ml-1"
                          title="Delete saved playlist"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {statusMsg && (
                <div className="text-xs font-bold text-emerald-300 text-center">
                  {statusMsg}
                </div>
              )}

              <button
                type="button"
                disabled={playlist.length === 0 || analyzing}
                onClick={() => {
                  audioRef.current?.ensureContext();
                  launchTrackAtIndex(0);
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#22C55E] via-[#38BDF8] to-[#A855F7] text-[#0F172A] border-[3px] border-white font-display text-xl font-black flex items-center justify-center gap-2 shadow-xl cursor-pointer hover:brightness-110 disabled:opacity-40"
              >
                <Play className="w-6 h-6 fill-current" />
                {analyzing ? 'Analyzing Audio...' : `START CONCERT! (${playlist.length} ${playlist.length === 1 ? 'Song' : 'Songs'})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COUNTDOWN OVERLAY */}
      {phase === 'countdown' && nowPlayingMeta && (
        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="bg-[#0B1024]/90 border-4 border-cyan-400 rounded-3xl px-10 py-6 text-center shadow-2xl backdrop-blur">
            <div className="text-xs uppercase tracking-widest font-black text-cyan-300">
              Track {trackIndex + 1} of {playlist.length} · {nowPlayingMeta.difficulty}
            </div>
            <div className="font-display text-3xl font-black text-white mt-1">
              {nowPlayingMeta.title}
            </div>
            <div className="font-display text-7xl font-black text-amber-300 mt-2 animate-bounce">
              {countdownNum}
            </div>
            <div className="text-xs font-bold text-indigo-200 mt-1">
              Thumbs ready on your phone — don’t tap the white tiles!
            </div>
          </div>
        </div>
      )}

      {/* TRACK SUMMARY INTERSTITIAL (Between Songs in a Playlist) */}
      {phase === 'track-summary' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="bg-[#0B1024]/92 border-4 border-amber-400 rounded-3xl px-10 py-6 text-center shadow-2xl backdrop-blur">
            <div className="text-4xl mb-1">🌟</div>
            <div className="font-display text-3xl font-black text-amber-300">
              Track Complete!
            </div>
            <div className="text-sm font-bold text-cyan-200 mt-2">
              Up Next: {playlist[trackIndex + 1]?.title ?? 'Final Results'}...
            </div>
          </div>
        </div>
      )}

      {/* LIVE PLAYER SCOREBOARD RAIL (Right Side during Concert) */}
      {phase !== 'setup' && (
        <aside className="absolute top-20 right-4 bottom-4 z-20 w-72 flex flex-col gap-2 pointer-events-none overflow-y-auto">
          <div className="bg-[#0B1024]/88 border-2 border-indigo-400/60 rounded-2xl p-3 backdrop-blur-md shadow-xl">
            <div className="text-[11px] uppercase tracking-wider font-black text-indigo-300 mb-2 flex items-center justify-between">
              <span>Live Concert Race</span>
              <span>Score-Attack</span>
            </div>
            <div className="space-y-2">
              {leaderboard.map((p, idx) => {
                const total = p.priorScore + p.trackScore;
                const showFlash = performance.now() - p.lastJudgeAt < 700;
                return (
                  <div
                    key={p.playerId}
                    className={`rounded-xl px-2.5 py-2 border transition-all ${
                      p.fever
                        ? 'bg-gradient-to-r from-amber-500/30 to-pink-500/30 border-amber-400'
                        : idx === 0
                          ? 'bg-indigo-950/90 border-cyan-400/80'
                          : 'bg-slate-900/80 border-slate-700/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-black text-amber-300 w-4">
                          #{idx + 1}
                        </span>
                        <Avatar color={p.color} accessory={p.accessory} size={26} />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs text-white truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] font-bold text-amber-300">
                            {'★'.repeat(p.stars)}
                            {'☆'.repeat(3 - p.stars)}{' '}
                            <span className="text-slate-300">{p.accuracyPct}%</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-display font-black text-sm text-cyan-300">
                          {total.toLocaleString()}
                        </div>
                        <div className="text-[10px] font-black">
                          {p.fever ? (
                            <span className="text-amber-300 animate-pulse">
                              ⚡ {p.combo}x FEVER!
                            </span>
                          ) : p.combo >= 5 ? (
                            <span className="text-emerald-300">
                              🔥 {p.combo}x
                            </span>
                          ) : showFlash && p.lastJudgement === 'miss' ? (
                            <span className="text-rose-400">MISS!</span>
                          ) : (
                            <span className="text-slate-400">
                              {p.combo} streak
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Floating Spectator / Player Emoji Reactions */}
          {reactions.length > 0 && (
            <div className="flex flex-col gap-1.5 items-end">
              {reactions.slice(-4).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B1024]/90 border border-white/25 text-xs font-bold"
                >
                  <span className="text-lg">{r.emoji}</span>
                  <span style={{ color: r.color }}>{r.playerName}</span>
                </div>
              ))}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
