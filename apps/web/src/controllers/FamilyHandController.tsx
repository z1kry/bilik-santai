import { useEffect, useMemo, useState } from 'react';
import type {
  FamilyCard,
  FamilyMemberRole,
  HappyFamilyInput,
  HappyFamilyPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface FamilyHandControllerProps {
  phoneState: HappyFamilyPhoneState | null;
  onInput: (input: HappyFamilyInput) => void;
}

const ROLES: { id: FamilyMemberRole; prefix: string; icon: string }[] = [
  { id: 'mr', prefix: 'Mr.', icon: '👨' },
  { id: 'mrs', prefix: 'Mrs.', icon: '👩' },
  { id: 'master', prefix: 'Master', icon: '👦' },
  { id: 'miss', prefix: 'Miss', icon: '👧' },
];

export function FamilyHandController({
  phoneState,
  onInput,
}: FamilyHandControllerProps) {
  const [pendingAsk, setPendingAsk] = useState<{
    familyId: string;
    surname: string;
    job: string;
    emoji: string;
    color: string;
    role: FamilyMemberRole;
    memberTitle: string;
  } | null>(null);

  useEffect(() => {
    if (!phoneState?.isMyTurn) {
      setPendingAsk(null);
    }
  }, [phoneState?.isMyTurn]);

  const groupedFamilies = useMemo(() => {
    if (!phoneState) return [];
    const map = new Map<
      string,
      {
        familyId: string;
        surname: string;
        job: string;
        emoji: string;
        color: string;
        ownedRoles: Set<FamilyMemberRole>;
        cards: FamilyCard[];
      }
    >();

    for (const c of phoneState.hand) {
      let group = map.get(c.familyId);
      if (!group) {
        group = {
          familyId: c.familyId,
          surname: c.surname,
          job: c.job,
          emoji: c.emoji,
          color: c.color,
          ownedRoles: new Set(),
          cards: [],
        };
        map.set(c.familyId, group);
      }
      group.ownedRoles.add(c.role);
      group.cards.push(c);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.ownedRoles.size - a.ownedRoles.size,
    );
  }, [phoneState?.hand]);

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">🏡</div>
          <div className="font-display text-2xl font-bold">
            Dealing Classic Families...
          </div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Look at the 3D table on the host screen!
          </p>
        </div>
      </div>
    );
  }

  const askableRivals = phoneState.rivals.filter((r) => r.cardCount > 0);

  const handleConfirmAsk = (targetPlayerId: string) => {
    if (!pendingAsk || !phoneState.isMyTurn) return;
    triggerHaptic(30);
    onInput({
      gameId: 'happy-family',
      action: 'ask',
      targetPlayerId,
      familyId: pendingAsk.familyId,
      role: pendingAsk.role,
    });
    setPendingAsk(null);
  };

  return (
    <div className="flex-1 flex flex-col p-3 gap-2.5 overflow-hidden relative max-w-2xl w-full mx-auto">
      {/* Top Turn Banner */}
      <div
        className={`rounded-2xl border-[3px] border-[#141413] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-[3px_3px_0_#141413] ${
          phoneState.isMyTurn
            ? 'bg-[#B8F83B] text-[#141413]'
            : 'bg-white text-[#141413]'
        }`}
      >
        <div className="min-w-0">
          <div className="font-display text-lg sm:text-xl font-bold leading-tight truncate">
            {phoneState.isMyTurn
              ? `YOUR TURN! Tap a missing card (${phoneState.secondsLeft}s)`
              : `${phoneState.activePlayerName}’s turn...`}
          </div>
          {phoneState.lastEvent && (
            <div className="text-[11px] font-extrabold opacity-80 truncate">
              {phoneState.lastEvent}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <span className="neo-pill px-2.5 py-0.5 bg-white text-[11px]">
            🏡 {phoneState.totalCompleted}/{phoneState.totalFamilies} Sets
          </span>
          <span className="text-[10px] font-extrabold opacity-75">
            Deck: {phoneState.drawPileCount}
          </span>
        </div>
      </div>

      {/* Completed Families Trophy Strip */}
      {phoneState.myCompletedFamilies.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
            Your Sets:
          </span>
          {phoneState.myCompletedFamilies.map((f) => (
            <span
              key={f.familyId}
              style={{ backgroundColor: f.color }}
              className="neo-pill px-2.5 py-0.5 text-white text-xs shadow-[1px_1px_0_#141413]"
            >
              {f.emoji} {f.surname}
            </span>
          ))}
        </div>
      )}

      {/* Secret Hand Grouped by Classic Family */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pb-2 pr-0.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 flex items-center justify-between">
          <span>Your Secret Hand ({phoneState.hand.length} cards)</span>
          {phoneState.isMyTurn && (
            <span className="text-[#141413]">Tap dashed slot to ask!</span>
          )}
        </div>

        {groupedFamilies.length === 0 ? (
          <div className="neo-card-sm p-6 bg-white text-center">
            <div className="text-3xl mb-1">🃏</div>
            <div className="font-display text-lg font-bold">No cards left!</div>
            <p className="text-xs font-semibold text-neutral-500">
              Watch the finale on the 3D table!
            </p>
          </div>
        ) : (
          groupedFamilies.map((fam) => (
            <div
              key={fam.familyId}
              className="neo-card-sm p-3 bg-white space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-8 h-8 rounded-xl border-2 border-[#141413] flex items-center justify-center text-lg shrink-0"
                    style={{ backgroundColor: fam.color }}
                  >
                    {fam.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold leading-tight truncate">
                      The {fam.surname} Family
                    </div>
                    <div className="text-[11px] font-bold text-neutral-500">
                      {fam.job}
                    </div>
                  </div>
                </div>
                <span
                  className={`neo-pill px-2.5 py-0.5 text-xs shrink-0 ${
                    fam.ownedRoles.size === 3
                      ? 'bg-[#FFD84D]'
                      : 'bg-[#F4F3E8]'
                  }`}
                >
                  {fam.ownedRoles.size} / 4
                </span>
              </div>

              {/* 4 Member Slots (Owned vs Askable Missing) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {ROLES.map((r) => {
                  const owned = fam.ownedRoles.has(r.id);
                  const memberTitle =
                    r.id === 'mr'
                      ? `Mr. ${fam.surname}`
                      : `${r.prefix} ${fam.surname}`;
                  const canAskThis =
                    !owned && phoneState.isMyTurn && askableRivals.length > 0;

                  if (owned) {
                    return (
                      <div
                        key={r.id}
                        style={{ backgroundColor: fam.color }}
                        className="rounded-xl border-2 border-[#141413] px-2 py-2 text-white flex items-center justify-center gap-1 text-xs font-extrabold shadow-[2px_2px_0_#141413]"
                      >
                        <span>{r.icon}</span>
                        <span className="truncate">{memberTitle}</span>
                        <span>✓</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={!canAskThis}
                      onClick={() => {
                        if (!canAskThis) return;
                        triggerHaptic(18);
                        setPendingAsk({
                          familyId: fam.familyId,
                          surname: fam.surname,
                          job: fam.job,
                          emoji: fam.emoji,
                          color: fam.color,
                          role: r.id,
                          memberTitle,
                        });
                      }}
                      className={`rounded-xl border-2 border-dashed border-[#141413] px-2 py-2 flex items-center justify-center gap-1 text-xs font-extrabold transition ${
                        canAskThis
                          ? 'bg-[#FFFDF5] hover:bg-[#B8F83B] cursor-pointer active:translate-y-0.5 shadow-[2px_2px_0_#141413]'
                          : 'bg-neutral-100 text-neutral-400 cursor-default'
                      }`}
                    >
                      <span>{r.icon}</span>
                      <span className="truncate">
                        {canAskThis ? `Ask ${r.prefix}` : memberTitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Step 2 Modal: Pick Rival to Ask */}
      {pendingAsk && (
        <div
          className="absolute inset-0 z-30 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPendingAsk(null)}
        >
          <div
            className="neo-card p-5 bg-[#FFFDF5] w-full max-w-xs space-y-3 animate-pop text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="w-12 h-12 rounded-2xl border-[2.5px] border-[#141413] mx-auto flex items-center justify-center text-2xl"
              style={{ backgroundColor: pendingAsk.color }}
            >
              {pendingAsk.emoji}
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                Ask who for...
              </div>
              <h3 className="font-display text-2xl font-bold leading-tight">
                {pendingAsk.memberTitle}
              </h3>
              <div className="text-xs font-bold text-neutral-600">
                ({pendingAsk.job} Family)
              </div>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pt-1">
              {askableRivals.map((rival) => (
                <button
                  key={rival.id}
                  type="button"
                  onClick={() => handleConfirmAsk(rival.id)}
                  className="neo-btn w-full py-3 px-4 justify-between bg-white hover:bg-[#B8F83B] text-sm rounded-2xl"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="w-4 h-4 rounded-full border-2 border-[#141413] shrink-0"
                      style={{ backgroundColor: rival.color }}
                    />
                    <span className="truncate">{rival.name}</span>
                  </span>
                  <span className="neo-pill px-2 py-0.5 bg-[#F4F3E8] text-xs shrink-0">
                    🃏 {rival.cardCount}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPendingAsk(null)}
              className="text-xs font-extrabold text-neutral-500 underline pt-1 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
