import type { FleetPlacedShip, FleetShipKind } from '@bilik-santai/shared';

/**
 * Plato-Faithful Turquoise Ocean Backdrop with Soft Caustics & Corner Tropical Islands
 */
export function PlatoOceanBackdrop({ className = '' }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
      style={{
        background:
          'radial-gradient(circle at 26% 24%, #2596BE 0%, #166B9A 38%, #0E4E7B 75%, #0A375B 100%)',
      }}
    >
      {/* Subtle luminous ocean caustic patches */}
      <div
        className="absolute -top-16 left-1/4 w-96 h-96 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #38BDF8 0%, transparent 70%)' }}
      />
      <div
        className="absolute bottom-8 right-1/5 w-80 h-80 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #2DD4BF 0%, transparent 70%)' }}
      />
      <div
        className="absolute top-1/2 -left-16 w-72 h-72 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #06B6D4 0%, transparent 70%)' }}
      />

      {/* Top-Right Sandy Tropical Island & Rocks (just like Plato!) */}
      <svg
        viewBox="0 0 180 120"
        className="absolute -top-3 -right-4 w-36 sm:w-44 h-auto opacity-95 drop-shadow-[0_6px_12px_rgba(6,28,50,0.45)]"
      >
        <ellipse cx="148" cy="24" rx="68" ry="44" fill="rgba(45,212,191,0.32)" />
        <path
          d="M 96 0 Q 100 38 134 50 Q 162 58 180 42 L 180 0 Z"
          fill="#D4A373"
          stroke="#E9C496"
          strokeWidth="3"
        />
        <polygon points="134,8 158,2 172,22 152,32 132,24" fill="#64748B" stroke="#334155" strokeWidth="2" />
        <polygon points="146,12 162,8 166,22 150,24" fill="#94A3B8" />
        <circle cx="122" cy="14" r="9" fill="#15803D" />
        <circle cx="131" cy="22" r="7" fill="#22C55E" />
      </svg>

      {/* Bottom-Left Rocky Islet */}
      <svg
        viewBox="0 0 120 110"
        className="absolute bottom-2 -left-3 w-20 sm:w-28 h-auto opacity-90 drop-shadow-[0_6px_10px_rgba(6,28,50,0.45)]"
      >
        <ellipse cx="22" cy="70" rx="34" ry="26" fill="rgba(56,189,248,0.22)" />
        <polygon points="0,42 28,52 34,76 12,92 0,88" fill="#64748B" stroke="#1E293B" strokeWidth="2" />
        <polygon points="6,52 24,58 26,72 10,80" fill="#94A3B8" />
        <circle cx="14" cy="64" r="6" fill="#16A34A" />
      </svg>

      {/* Bottom-Right Jagged Sea Rocks */}
      <svg
        viewBox="0 0 120 90"
        className="absolute bottom-6 -right-2 w-20 sm:w-24 h-auto opacity-90 drop-shadow-[0_6px_10px_rgba(6,28,50,0.45)]"
      >
        <ellipse cx="90" cy="48" rx="34" ry="20" fill="rgba(45,212,191,0.22)" />
        <polygon points="64,46 84,26 116,32 120,62 94,68 72,58" fill="#64748B" stroke="#1E293B" strokeWidth="2" />
        <polygon points="84,32 106,36 108,52 88,54" fill="#94A3B8" />
        <polygon points="48,54 58,46 62,58" fill="#64748B" stroke="#1E293B" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

/**
 * Crisp Top-Down Illustrated Steel Warship SVG matching Plato Sea Battle!
 * Drawn horizontally (width x height in grid units) and cleanly rotated 90deg when vertical.
 */
export function WarshipSprite({
  kind,
  rotated = false,
  sunk = false,
  className = '',
}: {
  kind: FleetShipKind;
  rotated?: boolean;
  sunk?: boolean;
  className?: string;
}) {
  const baseW = kind === 'carrier-2x5' ? 500 : kind === 'battleship-1x5' ? 500 : kind === 'cruiser-1x4' ? 400 : kind === 'destroyer-1x3' || kind === 'submarine-1x3' ? 300 : 200;
  const baseH = kind === 'carrier-2x5' ? 200 : 100;

  const vw = rotated ? baseH : baseW;
  const vh = rotated ? baseW : baseH;

  return (
    <svg
      viewBox={`0 0 ${vw} ${vh}`}
      className={`w-full h-full pointer-events-none select-none ${
        sunk ? 'opacity-80 saturate-75' : 'drop-shadow-[0_4px_5px_rgba(4,20,38,0.62)]'
      } ${className}`}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="steelHull" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="35%" stopColor="#94A3B8" />
          <stop offset="70%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="deckDark" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="50%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="gunMetal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      <g transform={rotated ? `translate(${baseH}, 0) rotate(90)` : undefined}>
        {kind === 'carrier-2x5' && <Carrier2x5Artwork />}
        {kind === 'battleship-1x5' && <Battleship1x5Artwork />}
        {kind === 'cruiser-1x4' && <Cruiser1x4Artwork />}
        {kind === 'destroyer-1x3' && <Destroyer1x3Artwork />}
        {kind === 'submarine-1x3' && <Submarine1x3Artwork />}
        {kind === 'patrol-1x2' && <Patrol1x2Artwork />}
      </g>
    </svg>
  );
}

function FighterJet({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Swept delta jet silhouette matching Plato carrier jets */}
      <polygon
        points="28,0 10,-6 -8,-22 -14,-20 -4,-5 -22,-11 -25,-7 -12,0 -25,7 -22,11 -4,5 -14,20 -8,22 10,6"
        fill="#E2E8F0"
        stroke="#334155"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <ellipse cx="10" cy="0" rx="6" ry="2.2" fill="#0F172A" />
    </g>
  );
}

function Carrier2x5Artwork() {
  return (
    <g>
      {/* Main Wide Armored Carrier Hull with Plato Twin-Stern Notch */}
      <path
        d="M 28,28 L 88,16 L 478,22 L 478,80 L 404,92 L 404,108 L 478,120 L 478,178 L 88,184 L 28,172 Q 12,100 28,28 Z"
        fill="url(#steelHull)"
        stroke="#1E293B"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* Flight Deck Surface */}
      <path
        d="M 78,28 L 468,32 L 468,74 L 392,88 L 392,112 L 468,126 L 468,168 L 78,172 Z"
        fill="#64748B"
        stroke="#334155"
        strokeWidth="3"
      />
      {/* White Deck Edge Safety Ticks */}
      {[120, 170, 220, 270, 320, 370, 420].map((x) => (
        <g key={x}>
          <rect x={x} y="30" width="16" height="6" fill="#E2E8F0" opacity="0.8" />
          <rect x={x} y="164" width="16" height="6" fill="#E2E8F0" opacity="0.8" />
        </g>
      ))}
      {/* Runway Centerline */}
      <line x1="175" y1="100" x2="380" y2="100" stroke="#CBD5E1" strokeWidth="4" strokeDasharray="16 12" opacity="0.7" />
      {/* 4 Parked Fighter Jets on Deck! */}
      <FighterJet x={225} y={64} />
      <FighterJet x={318} y={64} />
      <FighterJet x={225} y={136} />
      <FighterJet x={318} y={136} />
      {/* Bow Superstructure & Dual Heavy Cannon Stacks */}
      <rect x="34" y="42" width="112" height="116" rx="14" fill="#94A3B8" stroke="#1E293B" strokeWidth="3.5" />
      <rect x="44" y="54" width="44" height="92" rx="8" fill="#475569" stroke="#1E293B" strokeWidth="2.5" />
      {/* Twin Heavy Forward Cannons */}
      <circle cx="114" cy="76" r="18" fill="url(#gunMetal)" stroke="#1E293B" strokeWidth="3" />
      <rect x="114" y="69" width="42" height="14" rx="5" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2.5" />
      <circle cx="114" cy="124" r="18" fill="url(#gunMetal)" stroke="#1E293B" strokeWidth="3" />
      <rect x="114" y="117" width="42" height="14" rx="5" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2.5" />
      {/* Perimeter Defense AA Turrets */}
      {[102, 200, 300, 412].map((x) => (
        <g key={`aa-${x}`}>
          <circle cx={x} cy="19" r="7.5" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
          <circle cx={x} cy="181" r="7.5" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
        </g>
      ))}
    </g>
  );
}

function Battleship1x5Artwork() {
  return (
    <g>
      {/* Sleek Dreadnought 1x5 Hull */}
      <path
        d="M 20,50 Q 52,18 140,18 L 365,20 Q 445,26 484,50 Q 445,74 365,80 L 140,82 Q 52,82 20,50 Z"
        fill="url(#steelHull)"
        stroke="#1E293B"
        strokeWidth="4.5"
      />
      <path
        d="M 55,50 Q 82,28 150,28 L 352,30 Q 418,34 448,50 Q 418,66 352,70 L 150,72 Q 82,72 55,50 Z"
        fill="url(#deckDark)"
        stroke="#334155"
        strokeWidth="2.5"
      />
      {/* Command Bridge & Superstructure */}
      <rect x="165" y="30" width="110" height="40" rx="8" fill="#94A3B8" stroke="#1E293B" strokeWidth="3" />
      <rect x="195" y="38" width="46" height="24" rx="5" fill="#334155" stroke="#CBD5E1" strokeWidth="2" />
      {/* Twin Heavy Turrets Fore & Aft */}
      {[106, 326, 386].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="50" r="14" fill="url(#gunMetal)" stroke="#1E293B" strokeWidth="2.8" />
          <rect x={cx + 6} y="44" width="24" height="4.5" rx="2" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.5" />
          <rect x={cx + 6} y="51.5" width="24" height="4.5" rx="2" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.5" />
        </g>
      ))}
      {/* Secondary Side Turrets */}
      {[188, 250].map((cx) => (
        <g key={`sec-${cx}`}>
          <circle cx={cx} cy="24" r="7" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
          <circle cx={cx} cy="76" r="7" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
        </g>
      ))}
    </g>
  );
}

function Cruiser1x4Artwork() {
  return (
    <g>
      <path
        d="M 16,50 Q 65,20 155,20 L 315,22 Q 368,28 386,50 Q 368,72 315,78 L 155,80 Q 65,80 16,50 Z"
        fill="url(#steelHull)"
        stroke="#1E293B"
        strokeWidth="4.5"
      />
      {/* Warm Bronze Wood Mid-Deck Accent (matching Plato's 1x4 Cruiser!) */}
      <rect x="148" y="30" width="94" height="40" rx="6" fill="#785A3A" stroke="#334155" strokeWidth="2.5" />
      <rect x="166" y="36" width="52" height="28" rx="5" fill="#475569" stroke="#1E293B" strokeWidth="2.5" />
      {/* Main Turrets */}
      <circle cx="96" cy="50" r="13" fill="url(#gunMetal)" stroke="#1E293B" strokeWidth="2.6" />
      <rect x="64" y="45" width="28" height="4" rx="2" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.5" />
      <rect x="64" y="51" width="28" height="4" rx="2" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.5" />
      <circle cx="290" cy="50" r="14" fill="url(#gunMetal)" stroke="#1E293B" strokeWidth="2.8" />
      <rect x="298" y="46" width="32" height="8" rx="3" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
    </g>
  );
}

function Destroyer1x3Artwork() {
  return (
    <g>
      <path
        d="M 16,50 Q 48,18 110,18 L 240,20 Q 278,28 286,50 Q 278,72 240,80 L 110,82 Q 48,82 16,50 Z"
        fill="url(#steelHull)"
        stroke="#1E293B"
        strokeWidth="4.5"
      />
      <rect x="92" y="28" width="118" height="44" rx="10" fill="#64748B" stroke="#1E293B" strokeWidth="2.8" />
      <rect x="128" y="36" width="46" height="28" rx="6" fill="#334155" stroke="#CBD5E1" strokeWidth="2" />
      {/* Bow Dual Gun */}
      <circle cx="68" cy="50" r="12" fill="url(#gunMetal)" stroke="#1E293B" strokeWidth="2.5" />
      <rect x="38" y="46" width="26" height="8" rx="3" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.8" />
      {/* Stern Twin Funnels */}
      <circle cx="232" cy="40" r="8" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2.2" />
      <circle cx="232" cy="60" r="8" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2.2" />
    </g>
  );
}

function Submarine1x3Artwork() {
  return (
    <g>
      <path
        d="M 18,50 Q 44,22 124,24 L 245,30 Q 280,38 286,50 Q 280,62 245,70 L 124,76 Q 44,78 18,50 Z"
        fill="#475569"
        stroke="#0F172A"
        strokeWidth="4.5"
      />
      <path d="M 38,50 Q 65,34 132,36 L 242,40 L 242,60 L 132,64 Q 65,66 38,50 Z" fill="#64748B" />
      {/* Diving Planes */}
      <rect x="118" y="16" width="28" height="68" rx="6" fill="#334155" stroke="#0F172A" strokeWidth="3" />
      {/* Conning Tower */}
      <rect x="108" y="36" width="60" height="28" rx="12" fill="#94A3B8" stroke="#0F172A" strokeWidth="3" />
      <circle cx="130" cy="50" r="6" fill="#0F172A" />
      <circle cx="150" cy="50" r="4" fill="#38BDF8" />
    </g>
  );
}

function Patrol1x2Artwork() {
  return (
    <g>
      <path
        d="M 16,50 Q 44,18 98,18 L 166,24 Q 186,34 186,50 Q 186,66 166,76 L 98,82 Q 44,82 16,50 Z"
        fill="url(#steelHull)"
        stroke="#1E293B"
        strokeWidth="4.5"
      />
      <rect x="76" y="28" width="68" height="44" rx="12" fill="#64748B" stroke="#1E293B" strokeWidth="2.6" />
      <circle cx="104" cy="41" r="8" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
      <circle cx="104" cy="59" r="8" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2" />
      <circle cx="52" cy="50" r="11" fill="url(#gunMetal)" stroke="#1E293B" strokeWidth="2.5" />
      <rect x="26" y="46.5" width="22" height="7" rx="3" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1.8" />
    </g>
  );
}

/**
 * Plato-Exact Glowing Red Target-Blast Explosion Marker + Animated Smoke Plumes!
 */
export function HitBlastMarker({
  compact = false,
  fresh = false,
}: {
  compact?: boolean;
  fresh?: boolean;
}) {
  return (
    <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
      {/* Glowing Red Concentric Reticle Blast */}
      <svg
        viewBox="0 0 64 64"
        className={`w-[86%] h-[86%] ${fresh ? 'animate-pop' : ''}`}
      >
        <circle cx="32" cy="32" r="26" fill="rgba(220, 38, 38, 0.52)" stroke="#EF4444" strokeWidth="3.5" />
        <circle cx="32" cy="32" r="16" fill="rgba(249, 115, 22, 0.58)" stroke="#FCA5A5" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="7" fill="#FEF08A" />
        <line x1="32" y1="4" x2="32" y2="16" stroke="#FCA5A5" strokeWidth="3" strokeLinecap="round" />
        <line x1="32" y1="48" x2="32" y2="60" stroke="#FCA5A5" strokeWidth="3" strokeLinecap="round" />
        <line x1="4" y1="32" x2="16" y2="32" stroke="#FCA5A5" strokeWidth="3" strokeLinecap="round" />
        <line x1="48" y1="32" x2="60" y2="32" stroke="#FCA5A5" strokeWidth="3" strokeLinecap="round" />
      </svg>

      {/* Billowing Dark Smoke Puffs on Hit! */}
      {!compact && (
        <span
          className="absolute -top-1.5 right-0.5 w-3.5 h-3.5 rounded-full bg-slate-800/70 blur-[1px] animate-pulse"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

/**
 * Plato-Exact Crisp Translucent White X Miss Mark with Fresh Splash Ring
 */
export function MissXMarker({ fresh = false }: { fresh?: boolean }) {
  return (
    <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
      {fresh && (
        <span className="absolute inset-1 rounded-full border-2 border-cyan-200/80 animate-ping" />
      )}
      <svg viewBox="0 0 40 40" className="w-[62%] h-[62%]">
        <line
          x1="8"
          y1="8"
          x2="32"
          y2="32"
          stroke="rgba(241, 245, 249, 0.78)"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <line
          x1="32"
          y1="8"
          x2="8"
          y2="32"
          stroke="rgba(241, 245, 249, 0.78)"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/**
 * Miniature Ship Status Badge for TV & Spectator Fleet Roster Strip
 */
export function MiniShipPill({ ship }: { ship: FleetPlacedShip }) {
  const isWide = ship.kind === 'carrier-2x5';
  return (
    <div
      title={ship.name}
      className={`relative flex items-center justify-center rounded-md border px-1.5 py-0.5 transition ${
        ship.sunk
          ? 'bg-red-950/65 border-red-500/70 opacity-65'
          : 'bg-slate-900/55 border-sky-300/35'
      }`}
    >
      <div
        className="relative"
        style={{
          width: isWide ? 44 : Math.max(20, (ship.rotated ? ship.height : ship.width) * 10),
          height: isWide ? 18 : 12,
        }}
      >
        <WarshipSprite kind={ship.kind} rotated={false} sunk={ship.sunk} />
      </div>
      {ship.sunk && (
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-red-400 drop-shadow">
          ✕
        </span>
      )}
    </div>
  );
}
