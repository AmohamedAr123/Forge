import { CheckCircle2, Gift, Hand, Handshake, MessageSquare, Wrench, X } from 'lucide-react';
import { NpcPortraitSvg } from '../../components/NpcPortraitSvg';
import {
  evaluateCommissionItemMatch,
  useGameState,
  type VaultGearItem,
} from '../../context/GameStateContext';
import { ALL_BLUEPRINTS } from '../../data/blueprints';
import { getRelationshipTierLabel, type GeneratedNpc } from '../../data/npcParts';
import type { Blueprint, EquipmentTypeId } from '../../types/wiki';

interface CustomerHaggleModalProps {
  gold: number;
  day: number;
  heldGear: VaultGearItem | null;
  liveTownNpc: GeneratedNpc | null;
  townFeedback: string | null;
  setTownFeedback: (msg: string | null) => void;
  counterOpen: boolean;
  counterFeedback: string | null;
  setCounterFeedback: (msg: string | null) => void;
  setCounterOpen: (open: boolean) => void;
  setResearchFocusTypeId: (typeId: EquipmentTypeId) => void;
  setResearchModalOpen: (open: boolean) => void;
  onSendToForge?: (blueprint: Blueprint) => void;
  onNavigateNpcs: () => void;
  onClose: () => void;
}

export function CustomerHaggleModal({
  gold,
  day,
  heldGear,
  liveTownNpc,
  townFeedback,
  setTownFeedback,
  counterOpen,
  counterFeedback,
  setCounterFeedback,
  setCounterOpen,
  setResearchFocusTypeId,
  setResearchModalOpen,
  onSendToForge,
  onNavigateNpcs,
  onClose,
}: CustomerHaggleModalProps) {
  const { state, synergies, activeMarketEventSpec, dispatch } = useGameState();

  const activeCustomer = state.activeCustomer;
  const orderFulfilled = activeCustomer.completed;
  const vaultGear = state.gearVault;

  const townDailyKey = liveTownNpc ? `${day}_${liveTownNpc.id}` : '';
  const townChatsUsed = townDailyKey ? state.dailyNpcChats[townDailyKey] ?? 0 : 0;
  const townGiftsUsed = townDailyKey ? state.dailyNpcGifts[townDailyKey] ?? 0 : 0;
  const townNpcTrustScore = liveTownNpc
    ? state.townNpcTrust[liveTownNpc.id] ?? liveTownNpc.relationshipScore
    : 0;

  const handleTownChat = () => {
    if (!liveTownNpc) return;
    if (townChatsUsed >= 2) {
      setTownFeedback(
        `${liveTownNpc.name} needs to return to town duties (2/2 daily chats reached).`
      );
      return;
    }
    dispatch({
      type: 'TOWN_NPC_CHAT',
      npcKey: townDailyKey,
      npcId: liveTownNpc.id,
      currentScore: townNpcTrustScore,
    });
    setTownFeedback(
      `${liveTownNpc.name} shared news from ${liveTownNpc.guildAffiliation} (+3 Trust · ${townChatsUsed + 1}/2 today).`
    );
  };

  const handleTownGift = () => {
    if (!liveTownNpc) return;
    if (townGiftsUsed >= 1) {
      setTownFeedback(`${liveTownNpc.name} already received a gift from you today (1/1 limit).`);
      return;
    }
    if (gold < 30) {
      setTownFeedback('You need 30g to gift travelers supplies & ale.');
      return;
    }
    dispatch({
      type: 'TOWN_NPC_GIFT',
      npcKey: townDailyKey,
      npcId: liveTownNpc.id,
      currentScore: townNpcTrustScore,
    });
    setTownFeedback(
      `${liveTownNpc.name} warmly accepted your gift (+18 Trust, +5 Fame · 1/1 today).`
    );
  };

  const handleDeliverCommissionItem = (item: VaultGearItem) => {
    if (orderFulfilled) return;
    const check = evaluateCommissionItemMatch(item, activeCustomer);
    if (!check.canDeliver) {
      setCounterFeedback(`Cannot deliver ${item.name}: ${check.reasons.join(' · ')}.`);
      return;
    }
    const nextDeliveredCount = activeCustomer.deliveredGearIds.length + 1;
    const willComplete = nextDeliveredCount >= activeCustomer.requiredQty;
    dispatch({ type: 'DELIVER_COMMISSION_ITEM', gearId: item.id });
    setCounterFeedback(
      willComplete
        ? `Commission complete! Delivered ${item.name} (${nextDeliveredCount}/${activeCustomer.requiredQty}) to ${activeCustomer.npc.name} for full payout + ${activeCustomer.bonusGoldOnCompletion}g completion bonus (+${activeCustomer.bonusFame} Fame)!`
        : `Delivered ${item.name} (${nextDeliveredCount}/${activeCustomer.requiredQty}) to ${activeCustomer.npc.name}. Forge ${activeCustomer.requiredQty - nextDeliveredCount} more to earn the +${activeCustomer.bonusGoldOnCompletion}g completion bonus.`
    );
  };

  const handleChatCustomer = () => {
    if (activeCustomer.chatCount >= 2) {
      setCounterFeedback(
        `${activeCustomer.npc.name} has already chatted twice this visit (2/2 limit). Focus on fulfilling the commission!`
      );
      return;
    }
    dispatch({ type: 'CHAT_CUSTOMER' });
    setCounterFeedback(
      `${activeCustomer.npc.name} enjoyed the conversation (+4 Trust, +5m stay · ${activeCustomer.chatCount + 1}/2 chats used this visit).`
    );
  };

  const handleGiveGift = () => {
    if (activeCustomer.giftGiven) {
      setCounterFeedback(`${activeCustomer.npc.name} already received hospitality this visit.`);
      return;
    }
    if (gold < 30) {
      setCounterFeedback('You need 30g for a whetstone & ale hospitality gift.');
      return;
    }
    dispatch({ type: 'GIFT_CUSTOMER' });
    setCounterFeedback(
      `${activeCustomer.npc.name} appreciated the hospitality (+18 Trust, +5 Fame, +10m stay).`
    );
  };

  const handleNextVisitor = () => {
    dispatch({ type: 'NEXT_CUSTOMER' });
    setCounterFeedback('Welcomed the next guild patron to your counter (1h stay timer reset).');
  };

  return (
    <>
      {/* IN-WORLD MODAL: WALKING TOWN NPC ENCOUNTER */}
      {liveTownNpc && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-5 h-5 text-amber-400" />
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#F3EFE6]">
                  Town Square Encounter
                </h2>
              </div>
              <button
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid sm:grid-cols-12 gap-4 items-start overflow-y-auto overscroll-contain [transform:translateZ(0)]">
              <div className="sm:col-span-5 flex sm:flex-col items-center gap-3 rounded-lg border border-slate-400/15 bg-[#0D1017] p-3">
                <NpcPortraitSvg traits={liveTownNpc.traits} className="w-24 h-24 sm:w-32 sm:h-32 shrink-0" />
                <div className="sm:text-center space-y-1 min-w-0">
                  <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                    {liveTownNpc.name}
                  </div>
                  <div className="text-xs text-stone-400">
                    {liveTownNpc.role} · {liveTownNpc.guildAffiliation}
                  </div>
                  <div className="text-xs font-mono text-amber-300 tabular-nums">
                    Trust: {townNpcTrustScore} ({getRelationshipTierLabel(townNpcTrustScore)})
                  </div>
                </div>
              </div>

              <div className="sm:col-span-7 space-y-3">
                <div className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 space-y-1.5 text-xs">
                  <div className="text-amber-400 font-mono uppercase tracking-wider">
                    {liveTownNpc.personalities.join(' · ')}
                  </div>
                  <p className="text-stone-200 leading-relaxed">
                    {liveTownNpc.storyChapters[0]}
                  </p>
                  <div className="text-stone-400 pt-1">
                    Prefers: <span className="text-stone-200">{liveTownNpc.preferredGear}</span>
                  </div>
                </div>

                {townFeedback && (
                  <div className="rounded-lg border border-amber-500/30 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                    {townFeedback}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleTownChat}
                    disabled={townChatsUsed >= 2}
                    className="px-3.5 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                  >
                    Chat &amp; Greet (+3 Trust · {townChatsUsed}/2)
                  </button>
                  <button
                    onClick={handleTownGift}
                    disabled={townGiftsUsed >= 1 || gold < 30}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 disabled:opacity-45 text-xs text-stone-200 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Gift Ale (-30g · {townGiftsUsed}/1)</span>
                  </button>
                  <button
                    onClick={onNavigateNpcs}
                    className="px-3 min-h-[40px] rounded-lg border border-slate-400/20 text-xs text-amber-300 hover:underline cursor-pointer"
                  >
                    Full NPC Studio
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: PERSISTENT VISITING CUSTOMER & DETAILED COMMISSION */}
      {counterOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Handshake className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#F3EFE6] truncate">
                    Shop Counter · {activeCustomer.title}
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Customer stays for 1 hour ({Math.max(1, Math.ceil(activeCustomer.remainingMinutes))}m remaining) across tab changes
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 grid sm:grid-cols-12 gap-4 items-start overflow-y-auto overscroll-contain [transform:translateZ(0)]">
              {/* Left: Customer Identity & Stay Timer */}
              <div className="sm:col-span-4 flex flex-col items-center gap-3 rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 sm:p-4">
                <NpcPortraitSvg traits={activeCustomer.npc.traits} className="w-24 h-24 sm:w-28 sm:h-28 shrink-0" />
                <div className="text-center space-y-1 min-w-0 w-full">
                  <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                    {activeCustomer.npc.name}
                  </div>
                  <div className="inline-block px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[11px] font-mono text-amber-300">
                    Class: {activeCustomer.expectedClass}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {activeCustomer.npc.guildAffiliation} · {activeCustomer.npc.personalities.join(' / ')}
                  </div>
                  <div className="text-xs font-mono text-amber-300 tabular-nums pt-0.5">
                    Trust: {activeCustomer.npc.relationshipScore} (
                    {getRelationshipTierLabel(activeCustomer.npc.relationshipScore)})
                  </div>
                </div>

                {/* 1-Hour Stay Countdown Bar */}
                <div className="w-full space-y-1 pt-2 border-t border-slate-400/10">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-stone-400">Stay Timer</span>
                    <span
                      className={
                        activeCustomer.remainingMinutes <= 12 ? 'text-rose-300' : 'text-emerald-300'
                      }
                    >
                      {Math.max(1, Math.ceil(activeCustomer.remainingMinutes))} / {activeCustomer.maxStayMinutes}m
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#181C24] overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        activeCustomer.remainingMinutes <= 12 ? 'bg-rose-400' : 'bg-emerald-400'
                      }`}
                      style={{
                        width: `${Math.max(
                          4,
                          Math.min(100, (activeCustomer.remainingMinutes / activeCustomer.maxStayMinutes) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="w-full grid grid-cols-1 gap-1.5 pt-1">
                  <button
                    onClick={handleChatCustomer}
                    disabled={activeCustomer.chatCount >= 2}
                    className="w-full min-h-[36px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 disabled:opacity-45 text-xs text-stone-200 cursor-pointer"
                  >
                    Chat &amp; Greet ({activeCustomer.chatCount}/2)
                  </button>
                  <button
                    onClick={handleGiveGift}
                    disabled={activeCustomer.giftGiven || gold < 30}
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 disabled:opacity-45 text-xs text-stone-200 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{activeCustomer.giftGiven ? 'Hospitality Given (1/1)' : 'Gift Ale (-30g · 0/1)'}</span>
                  </button>
                  <button
                    onClick={handleNextVisitor}
                    className={`w-full min-h-[36px] rounded-lg border text-xs cursor-pointer ${
                      orderFulfilled
                        ? 'border-amber-400 bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-stone-300'
                    }`}
                  >
                    {orderFulfilled ? 'Invite Next Customer' : 'Dismiss & Next Visitor'}
                  </button>
                </div>
              </div>

              {/* Right: Detailed Multi-Item Commission Specs + Forge Shortcut + Vault Delivery */}
              <div className="sm:col-span-8 space-y-3">
                <div className="rounded-lg border border-amber-500/25 bg-[#181C24] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                        Detailed Commission Order
                      </div>
                      <div className="text-base font-bold text-[#F3EFE6]">
                        {activeCustomer.requiredQty}× {activeCustomer.blueprintName}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold ${
                        orderFulfilled
                          ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                          : 'bg-[#0D1017] border border-amber-500/35 text-amber-300'
                      }`}
                    >
                      Progress: {activeCustomer.deliveredGearIds.length} / {activeCustomer.requiredQty}
                    </span>
                  </div>

                  <p className="text-xs text-stone-300 leading-relaxed">{activeCustomer.loreNote}</p>

                  {/* Explicit Spec Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Expected Class</span>
                      <span className="font-semibold text-amber-300">{activeCustomer.expectedClass}</span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Min Quality</span>
                      <span className="font-semibold text-sky-300">{activeCustomer.minQualityLabel}+</span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Min {activeCustomer.primaryStatName}</span>
                      <span className="font-mono font-semibold text-[#F3EFE6]">
                        ≥ {activeCustomer.minPrimaryStat}
                      </span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Min Durability</span>
                      <span className="font-mono font-semibold text-[#F3EFE6]">
                        ≥ {activeCustomer.minDurability}
                      </span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Max Weight</span>
                      <span className="font-mono font-semibold text-[#F3EFE6]">
                        {activeCustomer.maxWeightKg !== null ? `≤ ${activeCustomer.maxWeightKg} kg` : 'Any Weight'}
                      </span>
                    </div>
                    <div className="rounded bg-[#0D1017] px-2.5 py-1.5 border border-slate-400/10">
                      <span className="text-stone-400 block">Desired Element</span>
                      <span className="font-semibold text-amber-200">
                        {activeCustomer.desiredElement ?? 'Any / Physical'}
                      </span>
                    </div>
                  </div>
                  {activeCustomer.specializedSpecSummary && (
                    <div className="rounded bg-[#141925] px-2.5 py-1.5 border border-sky-500/30 text-[11px] flex items-center justify-between gap-2">
                      <span className="text-sky-300 font-mono uppercase text-[10px]">
                        Patron Specialized Threshold
                      </span>
                      <span className="font-mono font-semibold text-sky-100">
                        {activeCustomer.specializedSpecSummary}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-400/10 text-xs">
                    <div className="text-stone-300">
                      Pay:{' '}
                      <span className="font-mono font-semibold text-amber-300">
                        {activeCustomer.rewardGoldPerItem}g+/ea
                      </span>{' '}
                      · Completion Bonus:{' '}
                      <span className="font-mono font-semibold text-emerald-300">
                        +{activeCustomer.bonusGoldOnCompletion}g &amp; +{activeCustomer.bonusFame} Fame
                      </span>
                    </div>

                    {!orderFulfilled && (
                      <button
                        onClick={() => {
                          const targetBp = ALL_BLUEPRINTS.find(
                            (b) => b.id === activeCustomer.blueprintId
                          );
                          const isUnlocked = targetBp
                            ? state.unlockedBlueprintIds.includes(targetBp.id)
                            : false;
                          if (targetBp && isUnlocked && onSendToForge) {
                            onClose();
                            onSendToForge(targetBp);
                          } else {
                            setCounterOpen(false);
                            setResearchFocusTypeId(activeCustomer.typeId);
                            setResearchModalOpen(true);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-[11px] font-semibold cursor-pointer"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>
                          {state.unlockedBlueprintIds.includes(activeCustomer.blueprintId)
                            ? `Forge ${activeCustomer.blueprintName}`
                            : `Research ${activeCustomer.blueprintName}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {counterFeedback && (
                  <div className="rounded-lg border border-amber-500/30 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                    {counterFeedback}
                  </div>
                )}

                {orderFulfilled ? (
                  <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 flex items-center justify-between gap-2 text-xs text-emerald-200">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        Order fulfilled ({activeCustomer.requiredQty}/{activeCustomer.requiredQty} delivered)! Invite the next patron whenever you are ready.
                      </span>
                    </div>
                    <button
                      onClick={handleNextVisitor}
                      className="px-3 min-h-[32px] rounded-md bg-emerald-500 text-[#0B0D11] font-semibold cursor-pointer shrink-0"
                    >
                      Next Customer
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {heldGear && (() => {
                      const heldMatch = evaluateCommissionItemMatch(heldGear, activeCustomer);
                      const heldPay = Math.max(
                        activeCustomer.rewardGoldPerItem,
                        Math.round(
                          Math.max(heldGear.estimatedValue, activeCustomer.rewardGoldPerItem) *
                            (1 + synergies.shopTrafficPct / 100) *
                            (1 + Math.max(0, activeCustomer.npc.relationshipScore) / 350) *
                            (activeMarketEventSpec.sellTypeMultipliers[heldGear.typeId] ?? 1.0) *
                            (heldMatch.exactBlueprint ? 1.25 : 1.0)
                        )
                      );
                      return (
                        <div className="rounded-lg border border-emerald-500/45 bg-[#102119] p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Hand className="w-4 h-4 text-emerald-400 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold text-emerald-200 truncate">
                                Held in Hand: {heldGear.name}{' '}
                                {heldMatch.exactBlueprint && (
                                  <span className="text-[10px] font-mono text-amber-300">
                                    · Exact Pattern +25%
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-stone-300">
                                {heldGear.qualityClass} · {heldGear.primaryStatLabel} {heldGear.power} ·{' '}
                                {heldGear.weightKg}kg · Dur {heldGear.durability}
                              </div>
                              {!heldMatch.canDeliver && (
                                <div className="text-[10px] text-rose-300 mt-0.5">
                                  Missing: {heldMatch.reasons.join(' · ')}
                                </div>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeliverCommissionItem(heldGear)}
                            disabled={!heldMatch.canDeliver}
                            className="px-3 min-h-[34px] rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-[#0B0D11] text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            Deliver Held Item ({heldPay}g)
                          </button>
                        </div>
                      );
                    })()}

                    <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-wider text-amber-400">
                          Deliver Crafted Gear From Vault ({vaultGear.length})
                        </span>
                        <span className="text-stone-400">
                          Exact Blueprint grants +25% payout
                        </span>
                      </div>
                      {vaultGear.length === 0 ? (
                        <p className="text-xs text-stone-400 py-2">
                          Your Gear Vault has no items yet. Click &ldquo;Forge {activeCustomer.blueprintName}&rdquo; above to craft the order!
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto overscroll-contain [transform:translateZ(0)] pr-1">
                          {vaultGear.map((item) => {
                            const match = evaluateCommissionItemMatch(item, activeCustomer);
                            const estPay = Math.max(
                              activeCustomer.rewardGoldPerItem,
                              Math.round(
                                Math.max(item.estimatedValue, activeCustomer.rewardGoldPerItem) *
                                  (1 + synergies.shopTrafficPct / 100) *
                                  (1 + Math.max(0, activeCustomer.npc.relationshipScore) / 350) *
                                  (activeMarketEventSpec.sellTypeMultipliers[item.typeId] ?? 1.0) *
                                  (match.exactBlueprint ? 1.25 : 1.0)
                              )
                            );
                            return (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#181C24] px-2.5 py-2 text-xs"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="font-medium text-[#F3EFE6] truncate">
                                    {item.name}{' '}
                                    {match.exactBlueprint && (
                                      <span className="text-[10px] font-mono text-emerald-300">
                                        · Exact Pattern +25%
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-stone-400">
                                    {item.qualityClass} · {item.primaryStatLabel} {item.power} · {item.weightKg}kg · Dur {item.durability}
                                    {item.rpgStats.elementalDamage
                                      ? ` · ${item.rpgStats.elementalDamage.type}`
                                      : ''}
                                  </div>
                                  {!match.canDeliver && (
                                    <div className="text-[10px] text-rose-300 mt-0.5">
                                      Missing: {match.reasons.join(' · ')}
                                    </div>
                                  )}
                                </div>
                                <button
                                  onClick={() => handleDeliverCommissionItem(item)}
                                  disabled={!match.canDeliver}
                                  className="px-2.5 min-h-[32px] rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-35 text-[#0B0D11] text-[11px] font-semibold cursor-pointer shrink-0"
                                >
                                  Deliver ({estPay}g)
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
