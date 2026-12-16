import { useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type SantaiJutariaInput,
  type SantaiJutariaPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import { JAIL_BAIL, formatRM } from '../games/santai-jutaria/boardData';

interface JutariaControllerProps {
  phoneState: SantaiJutariaPhoneState | null;
  onInput: (input: SantaiJutariaInput) => void;
  onReact: (emoji: EmojiReaction) => void;
}

type WalletTab = 'play' | 'deeds' | 'standings';

export function JutariaController({
  phoneState,
  onInput,
  onReact,
}: JutariaControllerProps) {
  const [tab, setTab] = useState<WalletTab>('play');

  const send = (input: SantaiJutariaInput, hapticMs = 20) => {
    triggerHaptic(hapticMs);
    onInput(input);
  };

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white max-w-xs w-full">
          <div className="text-4xl mb-2">🏙️</div>
          <div className="font-display text-2xl font-bold">
            Setting Up 3D Jutaria Board...
          </div>
          <p className="text-sm font-semibold text-slate-600 mt-1">
            Counting your starting RM 15,000 wallet!
          </p>
        </div>
      </div>
    );
  }

  // ─── Spectator Cheer & Live Standings View ────────────────────────
  if (phoneState.role === 'spectator') {
    return (
      <div className="flex-1 flex flex-col p-4 gap-3 overflow-y-auto select-none">
        <div className="neo-card bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5">
              👀 SPECTATOR · R{phoneState.roundNum}/{phoneState.maxRounds}
            </span>
            <span className="neo-pill bg-[#10B981] text-[#0F172A] px-2.5 py-0.5">
              🅿️ Pot {formatRM(phoneState.freeParkingPot)}
            </span>
          </div>
          {phoneState.paused && (
            <div className="rounded-xl border-2 border-[#0F172A] bg-[#FFC83D] px-3 py-2 text-xs font-extrabold text-[#0F172A] text-center">
              ⏸️ {phoneState.pauseReason ?? 'Game Paused'} — waiting for Host to resume on TV
            </div>
          )}
          <p className="text-xs font-bold text-slate-700 bg-[#EEF6FF] rounded-xl p-2.5 border-2 border-[#0F172A]">
            {phoneState.lastEvent}
          </p>
          <div className="space-y-1.5">
            {phoneState.standings.map((s) => (
              <div
                key={s.id}
                className={`rounded-xl border-2 border-[#0F172A] px-3 py-2 flex items-center justify-between text-xs font-extrabold ${
                  s.isActive ? 'bg-[#FFC83D]' : 'bg-[#F8FBFF]'
                } ${s.bankrupt ? 'opacity-50 line-through' : ''}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full border border-[#0F172A] shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate">{s.name}</span>
                  {s.botControlled && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-200 border border-[#0F172A] text-[9px] font-black shrink-0">
                      🤖 BOT
                    </span>
                  )}
                  {s.disconnected && !s.botControlled && (
                    <span className="px-1.5 py-0.5 rounded bg-red-200 border border-red-700 text-red-900 text-[9px] font-black shrink-0">
                      📡 OFF
                    </span>
                  )}
                  <span className="text-[10px] text-slate-500">({s.deedCount} deeds)</span>
                </div>
                <span>{formatRM(s.netWorth)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="neo-card bg-[#F8FBFF] p-4 flex-1 flex flex-col justify-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 text-center mb-3">
            Send Live Cheers to the 3D Board
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  onReact(emoji);
                }}
                className="neo-btn bg-white py-4 text-3xl active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Active Tycoon Wallet Controller ──────────────────────────────
  const buildableCount = phoneState.myDeeds.filter((d) => d.canBuild).length;
  const offer = phoneState.offerDeed;
  const landedUpgradeDeed =
    phoneState.landedUpgradeTileId != null
      ? phoneState.myDeeds.find((d) => d.tileId === phoneState.landedUpgradeTileId) ?? null
      : null;

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none overflow-hidden">
      {/* Top Wallet Balance Bar */}
      <div className="px-3 pt-2.5 pb-2 shrink-0 space-y-2">
        <div className="neo-card-sm bg-white px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              My Cash Wallet
            </div>
            <div className="font-display text-2xl font-extrabold leading-none text-[#0F172A]">
              {formatRM(phoneState.myCash)}
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Net Worth · R{phoneState.roundNum}/{phoneState.maxRounds}
            </div>
            <div className="font-display text-base font-extrabold text-[#0284C7]">
              {formatRM(phoneState.myNetWorth)}
            </div>
          </div>
        </div>

        {/* Status Chips + Tab Bar */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setTab('play')}
            className={`neo-pill py-1.5 text-xs font-extrabold justify-center cursor-pointer ${
              tab === 'play' ? 'bg-[#FF7A1A] text-[#0F172A]' : 'bg-white text-[#0F172A]'
            }`}
          >
            🎲 Play
            {phoneState.isMyTurn && (
              <span className="w-2 h-2 rounded-full bg-[#0F172A] animate-ping" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('deeds')}
            className={`neo-pill py-1.5 text-xs font-extrabold justify-center cursor-pointer ${
              tab === 'deeds' ? 'bg-[#00D4FF] text-[#0F172A]' : 'bg-white text-[#0F172A]'
            }`}
          >
            📜 Deeds ({phoneState.myDeeds.length})
            {buildableCount > 0 && (
              <span className="px-1.5 rounded-full bg-[#22C55E] text-[#0F172A] text-[10px]">
                +{buildableCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('standings')}
            className={`neo-pill py-1.5 text-xs font-extrabold justify-center cursor-pointer ${
              tab === 'standings' ? 'bg-[#FFC83D] text-[#0F172A]' : 'bg-white text-[#0F172A]'
            }`}
          >
            🏆 Ranks
          </button>
        </div>
      </div>

      {/* Main Scrollable Tab Content */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-3">
        {/* ── TAB 1: PLAY / TURN DECK ── */}
        {tab === 'play' && (
          <>
            {/* Current Location & Pot Banner */}
            <div className="neo-card-sm bg-[#F8FBFF] px-3.5 py-2.5 flex items-center justify-between text-xs font-extrabold">
              <span className="truncate">
                📍 On: <span className="text-[#0284C7]">{phoneState.myTileName}</span>
                {phoneState.myInJail && ' ⛓️ (IN JAIL)'}
              </span>
              <span className="shrink-0 text-emerald-700">
                🅿️ {formatRM(phoneState.freeParkingPot)}
              </span>
            </div>

            {/* Lap 1 Safe Cruise Status Pill */}
            {phoneState.myLapsCompleted < 1 && !phoneState.myBankrupt && (
              <div className="rounded-xl border-2 border-[#0F172A] bg-amber-100 px-3 py-2 text-[11px] font-extrabold text-amber-950 flex items-center justify-between gap-2">
                <span>🛡️ Lap 1 Safe Cruise: Pass GO once to unlock buying, tax, jail &amp; cards!</span>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-white border border-[#0F172A] text-[10px]">
                  Lap 0
                </span>
              </div>
            )}

            {phoneState.paused ? (
              <div className="neo-card bg-[#FFC83D] text-[#0F172A] p-5 text-center space-y-2">
                <div className="text-4xl">⏸️</div>
                <div className="font-display text-2xl font-extrabold leading-tight">
                  Game Paused
                </div>
                <p className="text-xs font-extrabold">
                  {phoneState.pauseReason ?? 'Waiting for Host to resume on TV'}
                </p>
                {phoneState.disconnectedNames && phoneState.disconnectedNames.length > 0 && (
                  <p className="text-[11px] font-bold bg-white/85 rounded-xl px-3 py-2 border-2 border-[#0F172A]">
                    📡 Offline: {phoneState.disconnectedNames.join(', ')} — Host can click{' '}
                    <strong>Resume Game</strong> on TV (Bot AI will cover until they rejoin).
                  </p>
                )}
              </div>
            ) : phoneState.myBankrupt ? (
              <div className="neo-card bg-[#0F172A] text-white p-5 text-center space-y-2">
                <div className="text-4xl">💸</div>
                <div className="font-display text-2xl font-bold text-[#FFC83D]">
                  Bankrupt!
                </div>
                <p className="text-xs font-semibold text-slate-300">
                  Cheer on the remaining Tycoons until a Jutawan is crowned!
                </p>
              </div>
            ) : phoneState.isMyTurn ? (
              <div className="neo-card bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-3 py-1 text-xs font-extrabold">
                    ⭐ YOUR TURN
                  </span>
                  <span className="neo-pill bg-[#0F172A] text-white px-2.5 py-1 text-xs font-extrabold">
                    ⏱ {phoneState.turnSecondsLeft}s
                  </span>
                </div>

                {/* Phase: AWAIT ROLL */}
                {phoneState.phase === 'await-roll' && (
                  <div className="space-y-2.5">
                    {phoneState.myInJail && (
                      <div className="rounded-xl border-2 border-[#0F172A] bg-amber-50 p-3 space-y-2">
                        <div className="text-xs font-extrabold text-amber-900">
                          ⛓️ You are in Jail (Attempt {phoneState.myJailTurns + 1}/3)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={phoneState.myCash < JAIL_BAIL}
                            onClick={() =>
                              send({ gameId: 'santai-jutaria', action: 'pay-bail' })
                            }
                            className="neo-btn bg-[#FFC83D] py-2.5 text-xs font-extrabold disabled:opacity-45"
                          >
                            💸 Pay {formatRM(JAIL_BAIL)}
                          </button>
                          <button
                            type="button"
                            disabled={phoneState.myJailFreeCards <= 0}
                            onClick={() =>
                              send({ gameId: 'santai-jutaria', action: 'use-jail-card' })
                            }
                            className="neo-btn bg-[#00D4FF] py-2.5 text-xs font-extrabold disabled:opacity-45"
                          >
                            🎫 Free Card ({phoneState.myJailFreeCards})
                          </button>
                        </div>
                      </div>
                    )}

                    {landedUpgradeDeed && (
                      <div className="rounded-xl border-2 border-[#0F172A] bg-emerald-50 p-3 space-y-2">
                        <div className="text-xs font-extrabold text-emerald-950 flex items-center justify-between">
                          <span>
                            🏠 Landed on {landedUpgradeDeed.name}! (1 Upgrade Available)
                          </span>
                          <span>
                            {landedUpgradeDeed.houses === 4 ? '🏨 Hotel' : `🏠 #${landedUpgradeDeed.houses + 1}`}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!landedUpgradeDeed.canBuild}
                          onClick={() =>
                            send(
                              {
                                gameId: 'santai-jutaria',
                                action: 'build',
                                tileId: landedUpgradeDeed.tileId,
                              },
                              28,
                            )
                          }
                          className="neo-btn w-full bg-[#22C55E] text-[#0F172A] py-2.5 text-xs font-extrabold disabled:opacity-45"
                        >
                          {landedUpgradeDeed.canBuild
                            ? `⬆️ Upgrade to ${landedUpgradeDeed.houses === 4 ? '🏨 Hotel' : `House #${landedUpgradeDeed.houses + 1}`} (${formatRM(landedUpgradeDeed.houseCost)})`
                            : `Need ${formatRM(landedUpgradeDeed.houseCost)} to Upgrade`}
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => send({ gameId: 'santai-jutaria', action: 'roll' }, 32)}
                      className="neo-btn w-full bg-[#FF7A1A] text-[#0F172A] py-5 rounded-2xl text-2xl font-display font-extrabold tracking-wide active:scale-[0.98]"
                    >
                      🎲 {phoneState.wasDoubles ? 'ROLL DOUBLES AGAIN!' : 'ROLL 3D DICE'}
                    </button>
                  </div>
                )}

                {/* Phase: ROLLING / MOVING */}
                {(phoneState.phase === 'rolling' || phoneState.phase === 'moving') && (
                  <div className="rounded-2xl border-2 border-[#0F172A] bg-[#EEF6FF] p-5 text-center">
                    <div className="text-4xl animate-bounce mb-1">🎲</div>
                    <div className="font-display text-xl font-bold">
                      {phoneState.phase === 'rolling' ? 'Rolling 3D Dice...' : 'Hopping across Malaysia!'}
                    </div>
                    <p className="text-xs font-bold text-slate-600 mt-1">
                      Watch the big TV screen!
                    </p>
                  </div>
                )}

                {/* Phase: BUY DECISION */}
                {phoneState.phase === 'buy-decision' && offer && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border-[3px] border-[#0F172A] overflow-hidden bg-white shadow-[3px_3px_0_#0F172A]">
                      <div
                        className="px-4 py-3 text-white border-b-[3px] border-[#0F172A] flex items-center justify-between"
                        style={{ backgroundColor: offer.groupColor }}
                      >
                        <div>
                          <div className="text-[10px] font-extrabold uppercase opacity-90">
                            Title Deed · {offer.ownedInGroup}/{offer.groupTotal} Owned
                          </div>
                          <div className="font-display text-xl font-extrabold leading-tight">
                            {offer.name}
                          </div>
                        </div>
                        <span className="neo-pill bg-white text-[#0F172A] px-2.5 py-1 text-sm font-extrabold">
                          {formatRM(offer.price)}
                        </span>
                      </div>

                      <div className="p-3 text-xs font-bold space-y-1 text-slate-700">
                        {offer.kind === 'property' ? (
                          <>
                            <div className="flex justify-between">
                              <span>Base Rent</span>
                              <span>{formatRM(offer.rentBase)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Full Color Set Rent</span>
                              <span className="text-emerald-700">
                                {formatRM(offer.rentMonopoly ?? offer.rentBase * 2)}
                              </span>
                            </div>
                            {offer.rentHouses && (
                              <div className="flex justify-between">
                                <span>With Hotel (🏨)</span>
                                <span className="text-[#FF7A1A] font-extrabold">
                                  {formatRM(offer.rentHouses[4])}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span>House Cost</span>
                              <span>{formatRM(offer.houseCost)}</span>
                            </div>
                          </>
                        ) : offer.kind === 'station' ? (
                          <div className="flex justify-between">
                            <span>Station Rent (1 / 2 / 3 / 4)</span>
                            <span>RM 250 – 2,000</span>
                          </div>
                        ) : (
                          <div className="flex justify-between">
                            <span>Utility Rent</span>
                            <span>40× / 100× Dice Roll</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={!offer.canAfford}
                        onClick={() => send({ gameId: 'santai-jutaria', action: 'buy' }, 30)}
                        className="neo-btn bg-[#22C55E] text-[#0F172A] py-4 text-base font-extrabold disabled:opacity-45"
                      >
                        💰 BUY
                        <div className="text-[11px]">{formatRM(offer.price)}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => send({ gameId: 'santai-jutaria', action: 'pass' }, 15)}
                        className="neo-btn bg-white text-[#0F172A] py-4 text-base font-extrabold"
                      >
                        ⏭️ PASS
                        <div className="text-[11px] text-slate-500">Save Cash</div>
                      </button>
                    </div>
                  </div>
                )}

                {/* Phase: DEBT RESCUE */}
                {phoneState.phase === 'debt-rescue' && (
                  <div className="rounded-2xl border-[3px] border-[#0F172A] bg-red-50 p-4 space-y-3">
                    <div className="text-center">
                      <div className="text-xs font-extrabold uppercase text-red-700">
                        ⚠️ Short on Cash!
                      </div>
                      <div className="font-display text-2xl font-extrabold text-[#0F172A]">
                        Owe {formatRM(phoneState.debtAmount)}
                      </div>
                      <p className="text-xs font-bold text-slate-600 mt-0.5">
                        To {phoneState.debtCreditorName ?? 'Bank'} · Have{' '}
                        {formatRM(phoneState.myCash)}
                      </p>
                    </div>

                    {phoneState.myCash >= phoneState.debtAmount ? (
                      <button
                        type="button"
                        onClick={() => send({ gameId: 'santai-jutaria', action: 'pay-debt' }, 30)}
                        className="neo-btn w-full bg-[#22C55E] text-[#0F172A] py-3.5 text-base font-extrabold"
                      >
                        ✅ PAY {formatRM(phoneState.debtAmount)} & CONTINUE
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTab('deeds')}
                        className="neo-btn w-full bg-[#FFC83D] text-[#0F172A] py-3 text-sm font-extrabold"
                      >
                        🏦 Open My Deeds to Mortgage / Sell Houses
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        send({ gameId: 'santai-jutaria', action: 'declare-bankrupt' }, 50)
                      }
                      className="neo-btn w-full bg-[#EF4444] text-white py-2.5 text-xs font-extrabold"
                    >
                      💸 Declare Bankruptcy
                    </button>
                  </div>
                )}

                {/* Phase: POST ACTION */}
                {phoneState.phase === 'post-action' && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-slate-700 bg-[#EEF6FF] rounded-xl p-3 border-2 border-[#0F172A]">
                      {phoneState.lastEvent}
                    </p>
                    {landedUpgradeDeed && (
                      <div className="rounded-xl border-2 border-[#0F172A] bg-emerald-50 p-3 space-y-2">
                        <div className="text-xs font-extrabold text-emerald-950 flex items-center justify-between">
                          <span>🏠 Landed on {landedUpgradeDeed.name}!</span>
                          <span>
                            {landedUpgradeDeed.houses === 4
                              ? '🏨 Next: Hotel'
                              : `🏠 Next: House #${landedUpgradeDeed.houses + 1}`}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!landedUpgradeDeed.canBuild}
                          onClick={() =>
                            send(
                              {
                                gameId: 'santai-jutaria',
                                action: 'build',
                                tileId: landedUpgradeDeed.tileId,
                              },
                              28,
                            )
                          }
                          className="neo-btn w-full bg-[#00D4FF] text-[#0F172A] py-3 text-sm font-extrabold disabled:opacity-45"
                        >
                          {landedUpgradeDeed.canBuild
                            ? `⬆️ Upgrade ${landedUpgradeDeed.name} (${formatRM(landedUpgradeDeed.houseCost)})`
                            : `Need ${formatRM(landedUpgradeDeed.houseCost)} to Upgrade`}
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => send({ gameId: 'santai-jutaria', action: 'end-turn' }, 20)}
                      className="neo-btn w-full bg-[#22C55E] text-[#0F172A] py-4 rounded-2xl text-lg font-display font-extrabold"
                    >
                      ✅ END TURN
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Waiting for another player */
              <div className="neo-card bg-white p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-4 h-4 rounded-full border-2 border-[#0F172A] shrink-0"
                    style={{ backgroundColor: phoneState.activePlayerColor }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Current Turn · {phoneState.turnSecondsLeft}s
                    </div>
                    <div className="font-display text-lg font-extrabold truncate">
                      {phoneState.activePlayerName}
                    </div>
                  </div>
                </div>
                <p className="text-xs font-bold text-slate-700 bg-[#EEF6FF] rounded-xl p-3 border-2 border-[#0F172A]">
                  {phoneState.lastEvent}
                </p>
              </div>
            )}

            {/* Quick Live Emoji Cheer Strip */}
            <div className="neo-card-sm bg-[#F8FBFF] p-3">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                React on TV Screen
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {EMOJI_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      triggerHaptic(15);
                      onReact(emoji);
                    }}
                    className="h-11 rounded-xl border-2 border-[#0F172A] bg-white shadow-[2px_2px_0_#0F172A] active:translate-y-0.5 text-xl flex items-center justify-center cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ── TAB 2: MY TITLE DEEDS ── */}
        {tab === 'deeds' && (
          <div className="space-y-2.5">
            {phoneState.phase === 'debt-rescue' && phoneState.isMyTurn && (
              <div className="neo-card-sm bg-red-100 p-3 flex items-center justify-between gap-2 text-xs font-extrabold">
                <span>
                  ⚠️ Need {formatRM(phoneState.debtAmount)} (Have {formatRM(phoneState.myCash)})
                </span>
                <button
                  type="button"
                  onClick={() => setTab('play')}
                  className="neo-pill bg-white px-2.5 py-1 text-xs"
                >
                  Back
                </button>
              </div>
            )}

            {phoneState.myDeeds.length === 0 ? (
              <div className="neo-card bg-white p-6 text-center">
                <div className="text-3xl mb-1">📜</div>
                <div className="font-display text-lg font-bold">No Deeds Yet</div>
                <p className="text-xs font-semibold text-slate-500 mt-1">
                  Pass GO once (complete Lap 1) to unlock buying Malaysian streets, stations, and utilities!
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border-2 border-[#0F172A] bg-[#EEF6FF] px-3 py-2 text-[11px] font-bold text-slate-700">
                  🏠 Upgrades unlock automatically when you land directly on your own property (1 upgrade per landing).
                </div>
                {phoneState.myDeeds.map((d) => (
                <div
                  key={d.tileId}
                  className="neo-card-sm bg-white overflow-hidden"
                >
                  <div
                    className="px-3 py-2 text-white flex items-center justify-between border-b-2 border-[#0F172A]"
                    style={{ backgroundColor: d.groupColor }}
                  >
                    <div className="font-display font-bold text-sm truncate">
                      {d.name}
                      {d.hasMonopoly && ' ★'}
                    </div>
                    <span className="neo-pill bg-white text-[#0F172A] px-2 py-0.5 text-[10px] font-extrabold shrink-0">
                      {d.mortgaged
                        ? 'MORTGAGED'
                        : d.houses >= 5
                          ? '🏨 HOTEL'
                          : d.houses > 0
                            ? `${'🏠'.repeat(d.houses)}`
                            : `Rent ${formatRM(d.currentRent)}`}
                    </span>
                  </div>

                  <div className="p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-bold text-slate-600">
                      Value {formatRM(d.price)} · Rent {formatRM(d.currentRent)}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {d.canBuild && (
                        <button
                          type="button"
                          onClick={() =>
                            send({ gameId: 'santai-jutaria', action: 'build', tileId: d.tileId }, 25)
                          }
                          className="neo-pill bg-[#22C55E] text-[#0F172A] px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
                        >
                          +{d.houses === 4 ? '🏨' : '🏠'} {formatRM(d.houseCost)}
                        </button>
                      )}
                      {d.canSellHouse && (
                        <button
                          type="button"
                          onClick={() =>
                            send(
                              { gameId: 'santai-jutaria', action: 'sell-house', tileId: d.tileId },
                              18,
                            )
                          }
                          className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
                        >
                          -🏠 +{formatRM(Math.round(d.houseCost * 0.5))}
                        </button>
                      )}
                      {d.canMortgage && (
                        <button
                          type="button"
                          onClick={() =>
                            send(
                              { gameId: 'santai-jutaria', action: 'mortgage', tileId: d.tileId },
                              18,
                            )
                          }
                          className="neo-pill bg-slate-200 text-[#0F172A] px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
                        >
                          🏦 +{formatRM(Math.round(d.price * 0.5))}
                        </button>
                      )}
                      {d.canUnmortgage && (
                        <button
                          type="button"
                          onClick={() =>
                            send(
                              { gameId: 'santai-jutaria', action: 'unmortgage', tileId: d.tileId },
                              22,
                            )
                          }
                          className="neo-pill bg-[#00D4FF] text-[#0F172A] px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
                        >
                          ♻️ {formatRM(Math.round(d.price * 0.55))}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              </>
            )}
          </div>
        )}

        {/* ── TAB 3: STANDINGS ── */}
        {tab === 'standings' && (
          <div className="space-y-2">
            {[...phoneState.standings]
              .sort((a, b) => b.netWorth - a.netWorth)
              .map((s, idx) => (
                <div
                  key={s.id}
                  className={`neo-card-sm p-3 flex items-center justify-between gap-2 ${
                    s.isActive ? 'bg-[#FFC83D]' : 'bg-white'
                  } ${s.bankrupt ? 'opacity-50 line-through' : ''}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display font-extrabold text-sm w-5 text-center">
                      #{idx + 1}
                    </span>
                    <span
                      className="w-3.5 h-3.5 rounded-full border-2 border-[#0F172A] shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm truncate flex items-center gap-1.5">
                        <span className="truncate">{s.name}</span>
                        {s.inJail && <span>⛓️</span>}
                        {s.botControlled && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-200 border border-[#0F172A] text-[9px] font-black shrink-0">
                            🤖 BOT
                          </span>
                        )}
                        {s.disconnected && !s.botControlled && (
                          <span className="px-1.5 py-0.5 rounded bg-red-200 border border-red-700 text-red-900 text-[9px] font-black shrink-0">
                            📡 OFF
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-slate-600 truncate">
                        {s.tileName} · {s.deedCount} deeds · Cash {formatRM(s.cash)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-extrabold uppercase text-slate-500">
                      Net Worth
                    </div>
                    <div className="font-display font-extrabold text-sm">
                      {formatRM(s.netWorth)}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
