import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type PianoChartNote,
  type PianoJudgement,
  type PlayerInputPayload,
  type SantaiPianoPhoneState,
} from '@bilik-santai/shared';
import { sharedPhoneSynth } from '../games/santai-piano/pianoSynth';
import { triggerHaptic } from '../lib/sfx';

interface PianoTilesControllerProps {
  phoneState: SantaiPianoPhoneState | null;
  onInput: (input: PlayerInputPayload) => void;
  onReact: (emoji: EmojiReaction) => void;
}

interface RuntimeNote extends PianoChartNote {
  state: 'pending' | 'holding' | 'hit' | 'missed';
  holdProgress: number; // 0..1
  holdScored: boolean;
}

const LANE_ACCENTS = ['#38BDF8', '#A855F7', '#EC4899', '#F59E0B'] as const;
const KEY_MAP: Record<string, 0 | 1 | 2 | 3> = {
  d: 0,
  f: 1,
  j: 2,
  k: 3,
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
};

export function PianoTilesController({
  phoneState,
  onInput,
  onReact,
}: PianoTilesControllerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [localSound, setLocalSound] = useState(false);
  const localSoundRef = useRef(false);
  localSoundRef.current = localSound;

  const [hudStats, setHudStats] = useState({
    score: 0,
    combo: 0,
    stars: 0,
    accuracyPct: 100,
    fever: false,
    judgement: '' as string,
  });

  // 60fps mutable rhythm engine state (zero React re-renders per frame!)
  const runIdRef = useRef<string>('');
  const notesRef = useRef<RuntimeNote[]>([]);
  const songStartPerfRef = useRef<number>(0);
  const scrollWindowMsRef = useRef<number>(1350);
  const phaseRef = useRef<SantaiPianoPhoneState['phase']>('setup');
  const onInputRef = useRef(onInput);
  onInputRef.current = onInput;

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const perfectsRef = useRef(0);
  const hitsRef = useRef(0);
  const missesRef = useRef(0);
  const lastJudgeRef = useRef<{
    text: string;
    color: string;
    judgement: PianoJudgement;
    lane?: 0 | 1 | 2 | 3;
    at: number;
  }>({ text: '', color: '#38BDF8', judgement: 'perfect', at: 0 });

  const laneFlashRef = useRef<
    { color: string; alpha: number }[]
  >([
    { color: '#38BDF8', alpha: 0 },
    { color: '#A855F7', alpha: 0 },
    { color: '#EC4899', alpha: 0 },
    { color: '#F59E0B', alpha: 0 },
  ]);
  const activePointersRef = useRef<Map<number, 0 | 1 | 2 | 3>>(new Map());
  const heldLanesRef = useRef<boolean[]>([false, false, false, false]);
  const lastEmitRef = useRef<number>(0);

  const computeStars = (score: number, totalNotes: number): number => {
    const maxExpected = Math.max(1, totalNotes * 140);
    const ratio = score / maxExpected;
    return ratio >= 0.72 ? 3 : ratio >= 0.42 ? 2 : ratio >= 0.16 ? 1 : 0;
  };

  const emitProgress = useCallback((force = false) => {
    const now = performance.now();
    if (!force && now - lastEmitRef.current < 175) return;
    if (!runIdRef.current || runIdRef.current === 'setup') return;
    lastEmitRef.current = now;

    const totalTried = hitsRef.current + missesRef.current;
    const accuracyPct =
      totalTried > 0 ? Math.round((hitsRef.current / totalTried) * 100) : 100;
    const stars = computeStars(scoreRef.current, notesRef.current.length);
    const fever = comboRef.current >= 50;

    onInputRef.current({
      gameId: 'santai-piano',
      action: 'progress',
      trackRunId: runIdRef.current,
      score: scoreRef.current,
      combo: comboRef.current,
      maxCombo: maxComboRef.current,
      stars,
      accuracyPct,
      perfects: perfectsRef.current,
      misses: missesRef.current,
      lastJudgement: lastJudgeRef.current.judgement,
      lastLane: lastJudgeRef.current.lane,
      fever,
    });

    setHudStats({
      score: scoreRef.current,
      combo: comboRef.current,
      stars,
      accuracyPct,
      fever,
      judgement: now - lastJudgeRef.current.at < 650 ? lastJudgeRef.current.text : '',
    });
  }, []);

  // Sync incoming chart & start clock from Host TV
  useEffect(() => {
    if (!phoneState) return;
    phaseRef.current = phoneState.phase;
    scrollWindowMsRef.current = phoneState.scrollWindowMs || 1350;

    if (
      phoneState.trackRunId &&
      phoneState.trackRunId !== 'setup' &&
      phoneState.trackRunId !== runIdRef.current &&
      phoneState.notes &&
      phoneState.notes.length > 0
    ) {
      runIdRef.current = phoneState.trackRunId;
      notesRef.current = phoneState.notes.map((n) => ({
        ...n,
        state: 'pending',
        holdProgress: 0,
        holdScored: false,
      }));
      songStartPerfRef.current = performance.now() + phoneState.startInMs;
      scoreRef.current = 0;
      comboRef.current = 0;
      maxComboRef.current = 0;
      perfectsRef.current = 0;
      hitsRef.current = 0;
      missesRef.current = 0;
      setHudStats({
        score: 0,
        combo: 0,
        stars: 0,
        accuracyPct: 100,
        fever: false,
        judgement: '',
      });
    } else if (
      phoneState.trackRunId === runIdRef.current &&
      phoneState.phase === 'countdown'
    ) {
      // Gently tighten clock sync during countdown
      const targetStart = performance.now() + phoneState.startInMs;
      if (Math.abs(targetStart - songStartPerfRef.current) > 85) {
        songStartPerfRef.current = targetStart;
      }
    }
  }, [phoneState]);

  const registerMiss = useCallback(
    (lane: 0 | 1 | 2 | 3, label: string) => {
      comboRef.current = 0;
      missesRef.current += 1;
      scoreRef.current = Math.max(0, scoreRef.current - 30);
      laneFlashRef.current[lane] = { color: '#EF4444', alpha: 0.9 };
      lastJudgeRef.current = {
        text: label,
        color: '#FB7185',
        judgement: 'miss',
        lane,
        at: performance.now(),
      };
      triggerHaptic(45);
      if (localSoundRef.current) {
        sharedPhoneSynth.playErrorClunk();
      }
      emitProgress(true);
    },
    [emitProgress],
  );

  const handleLaneDown = useCallback(
    (lane: 0 | 1 | 2 | 3) => {
      heldLanesRef.current[lane] = true;
      if (phaseRef.current !== 'playing' && phaseRef.current !== 'countdown') return;

      const songMs = performance.now() - songStartPerfRef.current;
      // Find earliest pending note in this lane within hit window (±230ms)
      let bestNote: RuntimeNote | null = null;
      let bestAbs = 9999;
      for (const n of notesRef.current) {
        if (n.lane !== lane || n.state !== 'pending') continue;
        const diff = Math.abs(n.timeMs - songMs);
        if (diff <= 230 && diff < bestAbs) {
          bestAbs = diff;
          bestNote = n;
        }
        if (n.timeMs > songMs + 260) break;
      }

      if (!bestNote) {
        // White tile tap mistake (only penalize once song has actually started!)
        if (songMs > 400) {
          registerMiss(lane, 'WHITE TILE!');
        }
        return;
      }

      const prevFever = comboRef.current >= 50;
      comboRef.current += 1;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      hitsRef.current += 1;

      const mult =
        comboRef.current >= 50
          ? 4
          : comboRef.current >= 25
            ? 3
            : comboRef.current >= 10
              ? 2
              : 1;

      let judge: PianoJudgement = 'good';
      let basePts = 35;
      let jText = 'GOOD';
      let jCol = '#38BDF8';

      if (bestAbs <= 80) {
        judge = 'perfect';
        basePts = 100;
        jText = 'PERFECT!';
        jCol = '#FDE047';
        perfectsRef.current += 1;
      } else if (bestAbs <= 150) {
        judge = 'great';
        basePts = 65;
        jText = 'GREAT!';
        jCol = '#4ADE80';
      }

      scoreRef.current += basePts * mult;

      if (bestNote.durationMs > 0) {
        bestNote.state = 'holding';
        bestNote.holdProgress = 0.08;
      } else {
        bestNote.state = 'hit';
      }

      laneFlashRef.current[lane] = { color: LANE_ACCENTS[lane], alpha: 0.95 };
      lastJudgeRef.current = {
        text: comboRef.current >= 50 ? `⚡ ${jText} ×4` : jText,
        color: jCol,
        judgement: judge,
        lane,
        at: performance.now(),
      };

      triggerHaptic(judge === 'perfect' ? 18 : 12);
      if (localSoundRef.current) {
        sharedPhoneSynth.playPianoNote(
          bestNote.midiNote,
          bestNote.durationMs > 0 ? bestNote.durationMs / 1000 : 0.35,
          0.65,
        );
      }

      const nowFever = comboRef.current >= 50;
      emitProgress(nowFever !== prevFever);
    },
    [emitProgress, registerMiss],
  );

  const handleLaneUp = useCallback((lane: 0 | 1 | 2 | 3) => {
    heldLanesRef.current[lane] = false;
    // Complete any active holding note in this lane
    for (const n of notesRef.current) {
      if (n.lane === lane && n.state === 'holding') {
        n.state = 'hit';
      }
    }
  }, []);

  // Optional keyboard controls (D, F, J, K or 1, 2, 3, 4) for desktop/testing convenience!
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const lane = KEY_MAP[e.key.toLowerCase()];
      if (lane !== undefined) handleLaneDown(lane);
    };
    const up = (e: KeyboardEvent) => {
      const lane = KEY_MAP[e.key.toLowerCase()];
      if (lane !== undefined) handleLaneUp(lane);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [handleLaneDown, handleLaneUp]);

  // 60fps Canvas Render & Hold-Tile / Miss Evaluation Loop
  useEffect(() => {
    let raf = 0;

    const renderFrame = () => {
      raf = requestAnimationFrame(renderFrame);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(300, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const now = performance.now();
      const songMs = now - songStartPerfRef.current;
      const scrollMs = scrollWindowMsRef.current;
      const laneW = w / 4;
      const hitY = h * 0.82;
      const pxPerMs = hitY / scrollMs;
      const isFever = comboRef.current >= 50;

      // 1. Background (Crisp Concert Ivory/White Tiles or FEVER Gold-Neon Glow!)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (isFever) {
        bgGrad.addColorStop(0, '#1E1B4B');
        bgGrad.addColorStop(0.6, '#312E81');
        bgGrad.addColorStop(1, '#4C1D95');
      } else {
        bgGrad.addColorStop(0, '#F8FAFC');
        bgGrad.addColorStop(1, '#E2E8F0');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Lane Press & Flash Highlights
      for (let l = 0; l < 4; l++) {
        const fl = laneFlashRef.current[l];
        if (fl.alpha > 0.01) {
          ctx.fillStyle = fl.color;
          ctx.globalAlpha = fl.alpha * 0.28;
          ctx.fillRect(l * laneW, 0, laneW, h);
          ctx.globalAlpha = 1;
          fl.alpha *= 0.86;
        }
        if (heldLanesRef.current[l]) {
          ctx.fillStyle = LANE_ACCENTS[l];
          ctx.globalAlpha = 0.14;
          ctx.fillRect(l * laneW, 0, laneW, h);
          ctx.globalAlpha = 1;
        }
      }

      // 3. Crisp Lane Divider Lines
      ctx.strokeStyle = isFever ? 'rgba(250, 204, 21, 0.3)' : 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 2;
      for (let l = 1; l < 4; l++) {
        ctx.beginPath();
        ctx.moveTo(l * laneW, 0);
        ctx.lineTo(l * laneW, h);
        ctx.stroke();
      }

      // 4. Hit-Zone Bar & Lane Keys at bottom
      ctx.fillStyle = isFever ? 'rgba(250, 204, 21, 0.25)' : 'rgba(99, 102, 241, 0.12)';
      ctx.fillRect(0, hitY - 22, w, 44);

      ctx.strokeStyle = isFever ? '#FACC15' : '#4F46E5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, hitY);
      ctx.lineTo(w, hitY);
      ctx.stroke();

      // Bottom piano key touch zones
      for (let l = 0; l < 4; l++) {
        ctx.fillStyle = heldLanesRef.current[l]
          ? LANE_ACCENTS[l]
          : isFever
            ? 'rgba(15, 23, 42, 0.55)'
            : 'rgba(15, 23, 42, 0.06)';
        ctx.fillRect(l * laneW + 3, hitY + 4, laneW - 6, h - hitY - 8);
      }

      // 5. Update & Draw Falling Black Tiles & Glowing Hold Ribbons!
      if (phaseRef.current === 'playing' || phaseRef.current === 'countdown') {
        for (const n of notesRef.current) {
          // Check missed black tiles
          if (
            phaseRef.current === 'playing' &&
            n.state === 'pending' &&
            songMs > n.timeMs + 220
          ) {
            n.state = 'missed';
            registerMiss(n.lane, 'MISS!');
            continue;
          }

          // Update active Long Hold tile progress
          if (n.state === 'holding') {
            const prog = Math.min(1, (songMs - n.timeMs) / Math.max(1, n.durationMs));
            n.holdProgress = Math.max(n.holdProgress, prog);
            if (prog >= 0.88 && !n.holdScored) {
              n.holdScored = true;
              n.state = 'hit';
              const mult =
                comboRef.current >= 50
                  ? 4
                  : comboRef.current >= 25
                    ? 3
                    : comboRef.current >= 10
                      ? 2
                      : 1;
              scoreRef.current += 120 * mult;
              laneFlashRef.current[n.lane] = { color: '#FACC15', alpha: 0.9 };
              lastJudgeRef.current = {
                text: '✨ FULL HOLD!',
                color: '#FDE047',
                judgement: 'perfect',
                lane: n.lane,
                at: now,
              };
              emitProgress(false);
            }
          }

          if (n.state === 'hit' && n.durationMs === 0) continue;

          const headY = hitY - (n.timeMs - songMs) * pxPerMs;
          const tileH =
            n.durationMs > 0
              ? Math.max(96, n.durationMs * pxPerMs)
              : Math.max(82, Math.min(118, h * 0.16));
          const topY = headY - tileH;

          if (topY > h + 40 || headY < -40) continue;

          const tx = n.lane * laneW + 5;
          const tw = laneW - 10;

          if (n.durationMs > 0) {
            // Long Hold / Sustain Ribbon Tile
            ctx.save();
            const holdGrad = ctx.createLinearGradient(tx, topY, tx, headY);
            holdGrad.addColorStop(0, LANE_ACCENTS[n.lane]);
            holdGrad.addColorStop(1, '#0F172A');
            ctx.fillStyle = n.state === 'missed' ? '#991B1B' : holdGrad;
            ctx.beginPath();
            ctx.roundRect(tx, topY, tw, tileH, 12);
            ctx.fill();

            // Glowing fill progress while holding!
            if (n.holdProgress > 0) {
              const fillH = tileH * n.holdProgress;
              ctx.fillStyle = '#FACC15';
              ctx.globalAlpha = 0.78;
              ctx.beginPath();
              ctx.roundRect(tx + 4, headY - fillH, tw - 8, fillH, 9);
              ctx.fill();
              ctx.globalAlpha = 1;
            }

            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(tx, topY, tw, tileH, 12);
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = '900 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('HOLD', tx + tw / 2, headY - 14);
            ctx.restore();
          } else {
            // Classic Glossy Black Piano Tile!
            ctx.save();
            ctx.fillStyle = n.state === 'missed' ? '#DC2626' : '#0B1024';
            ctx.beginPath();
            ctx.roundRect(tx, topY, tw, tileH, 12);
            ctx.fill();

            // Glossy top highlight & colored bottom rim
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            ctx.fillRect(tx + 6, topY + 6, tw - 12, tileH * 0.26);

            ctx.fillStyle = isFever ? '#FACC15' : LANE_ACCENTS[n.lane];
            ctx.fillRect(tx + 4, headY - 9, tw - 8, 5);

            ctx.strokeStyle = isFever ? '#FDE047' : 'rgba(255,255,255,0.35)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(tx, topY, tw, tileH, 12);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 6. Center Judgement Burst Text
      const jAge = now - lastJudgeRef.current.at;
      if (jAge < 550 && lastJudgeRef.current.text) {
        const alpha = 1 - jAge / 550;
        const rise = (jAge / 550) * 28;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#0F172A';
        ctx.strokeText(lastJudgeRef.current.text, w / 2, hitY - 90 - rise);
        ctx.fillStyle = lastJudgeRef.current.color;
        ctx.fillText(lastJudgeRef.current.text, w / 2, hitY - 90 - rise);
        ctx.restore();
      }

      if (phaseRef.current === 'playing') {
        emitProgress(false);
      }
    };

    raf = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(raf);
  }, [emitProgress, registerMiss]);

  const laneFromClientX = (clientX: number): 0 | 1 | 2 | 3 => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const ratio = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
    return Math.floor(ratio * 4) as 0 | 1 | 2 | 3;
  };

  if (!phoneState || phoneState.phase === 'setup') {
    const tracks = phoneState?.playlistPreview ?? [];
    return (
      <div className="flex-1 flex flex-col justify-between p-4 bg-gradient-to-b from-[#0F172A] via-[#1E1B4B] to-[#0B1024] text-white">
        <div className="text-center mt-2">
          <div className="text-5xl mb-2">🎹</div>
          <h2 className="font-display text-2xl font-black text-cyan-300">
            Santai Piano Concert
          </h2>
          <p className="text-xs font-bold text-indigo-200 mt-1">
            Host is building the Playlist on the TV screen...
          </p>
        </div>

        <div className="rounded-2xl bg-white/10 border border-indigo-400/40 p-3.5 my-3">
          <div className="text-[10px] uppercase tracking-wider font-black text-amber-300 mb-2">
            Queued Setlist ({tracks.length || 1})
          </div>
          {tracks.length > 0 ? (
            <ol className="space-y-1 text-sm font-bold text-indigo-100">
              {tracks.slice(0, 5).map((t, i) => (
                <li key={`${t}-${i}`} className="truncate">
                  <span className="text-amber-300 mr-1.5">#{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
          ) : (
            <div className="text-sm font-bold text-indigo-100">
              #1 Rasa Sayang (Ready!)
            </div>
          )}
          <div className="mt-3 pt-2 border-t border-white/15 text-[11px] text-cyan-200 space-y-0.5">
            <div>🖤 Tap black tiles on the hit line</div>
            <div>✨ Hold glowing ribbons until they fill</div>
            <div>⚡ Chain 50+ hits for <strong>×4 FEVER!</strong></div>
          </div>
        </div>

        <div className="bg-black/30 border border-white/15 rounded-2xl p-3">
          <div className="text-[10px] uppercase tracking-wider font-black text-center text-slate-300 mb-2">
            Hype Up the Stage!
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  onReact(emoji);
                }}
                className="py-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-2xl cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (phoneState.phase === 'track-summary' || phoneState.phase === 'finished') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#1E1B4B] to-[#0B1024] text-white">
        <div className="text-5xl mb-2">🌟</div>
        <h2 className="font-display text-3xl font-black text-amber-300">
          {phoneState.phase === 'finished' ? 'Encore Complete!' : 'Track Cleared!'}
        </h2>
        <div className="text-2xl text-amber-300 mt-1">
          {'★'.repeat(hudStats.stars)}
          {'☆'.repeat(3 - hudStats.stars)}
        </div>
        <div className="mt-3 rounded-2xl bg-white/10 border border-cyan-400/50 px-6 py-3">
          <div className="text-xs uppercase font-bold text-cyan-200">
            Your Total Score
          </div>
          <div className="font-display text-4xl font-black text-white">
            {(phoneState.priorScore + hudStats.score).toLocaleString()}
          </div>
          <div className="text-xs font-bold text-indigo-200 mt-1">
            Rank #{phoneState.rank} of {phoneState.totalPlayers} · {hudStats.accuracyPct}% Accuracy
          </div>
        </div>
        <p className="text-xs text-slate-300 mt-4">
          {phoneState.phase === 'finished'
            ? 'Check the TV for final Concert Podium!'
            : 'Get your thumbs ready for the next song...'}
        </p>
      </div>
    );
  }

  // Active 60fps 4-Lane Portrait Piano Highway
  return (
    <div className="flex-1 flex flex-col bg-[#0B1024] text-white overflow-hidden select-none">
      {/* Compact Live Rhythm HUD Strip */}
      <div
        className={`px-3 py-1.5 flex items-center justify-between gap-2 border-b-2 shrink-0 ${
          hudStats.fever
            ? 'bg-gradient-to-r from-amber-500 via-pink-500 to-indigo-600 border-amber-300'
            : 'bg-[#0F172A] border-indigo-500/60'
        }`}
      >
        <div className="min-w-0">
          <div className="font-display font-black text-sm truncate leading-tight">
            {phoneState.trackTitle}
          </div>
          <div className="text-[10px] font-extrabold text-amber-300">
            {'★'.repeat(hudStats.stars)}
            {'☆'.repeat(3 - hudStats.stars)} · #{phoneState.rank}/{phoneState.totalPlayers} · {hudStats.accuracyPct}%
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <div className="font-display font-black text-base text-cyan-300 leading-none">
              {(phoneState.priorScore + hudStats.score).toLocaleString()}
            </div>
            <div className="text-[10px] font-black text-amber-200">
              {hudStats.fever
                ? `⚡ ${hudStats.combo}x FEVER!`
                : `${hudStats.combo} streak`}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !localSound;
              setLocalSound(next);
              if (next) sharedPhoneSynth.ensureContext();
            }}
            className="p-1.5 rounded-lg bg-white/10 border border-white/25 text-white cursor-pointer"
            title={localSound ? 'Mute phone tap chimes' : 'Enable phone tap chimes'}
          >
            {localSound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Full-Height Multi-Touch 4-Lane Canvas Highway */}
      <div className="flex-1 relative min-h-0">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            const lane = laneFromClientX(e.clientX);
            activePointersRef.current.set(e.pointerId, lane);
            handleLaneDown(lane);
          }}
          onPointerUp={(e) => {
            const lane = activePointersRef.current.get(e.pointerId);
            activePointersRef.current.delete(e.pointerId);
            if (lane !== undefined) handleLaneUp(lane);
          }}
          onPointerCancel={(e) => {
            const lane = activePointersRef.current.get(e.pointerId);
            activePointersRef.current.delete(e.pointerId);
            if (lane !== undefined) handleLaneUp(lane);
          }}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {phoneState.phase === 'countdown' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
            <div className="bg-[#0B1024]/90 border-2 border-cyan-400 rounded-2xl px-6 py-3 text-center">
              <div className="font-display text-xl font-black text-amber-300">
                GET READY!
              </div>
              <div className="text-xs font-bold text-cyan-200">
                {phoneState.trackTitle} ({phoneState.difficulty.toUpperCase()})
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
