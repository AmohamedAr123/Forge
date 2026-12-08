import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FlaskConical,
  Hammer,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  checkBlueprintResearchPrereqs,
  useGameState,
} from '../context/GameStateContext';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES } from '../data/blueprints';
import type { Blueprint, BlueprintTier, EquipmentTypeId } from '../types/wiki';
import { getSlotSocketBadge, isSpecializedSocket } from '../utils/forgeSimulator';
import { EquipmentSvg } from './EquipmentSvg';

const TECH_TIERS: BlueprintTier[] = [
  'Starter',
  'Apprentice',
  'Journeyman',
  'Veteran',
  'Master',
  'Mythic',
];

interface ResearchTechTreeProps {
  initialTypeId?: EquipmentTypeId;
  onSendToForge?: (blueprint: Blueprint) => void;
}

export function ResearchTechTree({
  initialTypeId = 'longswords',
  onSendToForge,
}: ResearchTechTreeProps) {
  const {
    state,
    synergies,
    dailyResearchEffortPerDay,
    dailyWageTotal,
    dailyHearthUpkeep,
    startResearch,
    cancelResearch,
    advanceDay,
  } = useGameState();

  const [selectedType, setSelectedType] = useState<EquipmentTypeId>(initialTypeId);
  const [selectedBpId, setSelectedBpId] = useState<string>(() => {
    const first = ALL_BLUEPRINTS.find((b) => b.typeId === initialTypeId);
    return first?.id ?? ALL_BLUEPRINTS[0].id;
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const unlockedIdSet = useMemo(
    () => new Set(state.unlockedBlueprintIds),
    [state.unlockedBlueprintIds]
  );

  const branchCounts = useMemo(() => {
    const map: Record<string, { total: number; unlocked: number }> = {};
    ALL_BLUEPRINTS.forEach((b) => {
      if (!map[b.typeId]) map[b.typeId] = { total: 0, unlocked: 0 };
      map[b.typeId].total += 1;
      if (unlockedIdSet.has(b.id)) map[b.typeId].unlocked += 1;
    });
    return map;
  }, [unlockedIdSet]);

  const branchBlueprints = useMemo(
    () => ALL_BLUEPRINTS.filter((b) => b.typeId === selectedType),
    [selectedType]
  );

  const byTier = useMemo(() => {
    const grouped: Record<BlueprintTier, Blueprint[]> = {
      Starter: [],
      Apprentice: [],
      Journeyman: [],
      Veteran: [],
      Master: [],
      Mythic: [],
    };
    branchBlueprints.forEach((b) => {
      grouped[b.tier].push(b);
    });
    return grouped;
  }, [branchBlueprints]);

  const selectedBp = useMemo(
    () =>
      branchBlueprints.find((b) => b.id === selectedBpId) ??
      branchBlueprints[0] ??
      ALL_BLUEPRINTS[0],
    [branchBlueprints, selectedBpId]
  );

  const focusScale = Math.max(0.65, Math.min(1.25, 1 - synergies.researchBonusPct / 150));

  const getStatus = (bp: Blueprint) => {
    const isUnlocked = unlockedIdSet.has(bp.id);
    const isActive = state.activeResearch?.blueprintId === bp.id;
    const queueIdx = state.researchQueue.findIndex((q) => q.blueprintId === bp.id);
    const isQueued = queueIdx >= 0;
    const prereqStatus = checkBlueprintResearchPrereqs(bp, state);
    const prereqName = bp.researchCost.prerequisiteName;
    const prereqMet = prereqStatus.ok;
    const goldCost = bp.isStarter ? 0 : Math.max(5, Math.round(bp.researchCost.gold * focusScale));
    const estDays = Math.max(1, Math.ceil(bp.researchCost.effort / dailyResearchEffortPerDay));
    return {
      isUnlocked,
      isActive,
      isQueued,
      queueIdx,
      prereqName,
      prereqMet,
      prereqStatus,
      goldCost,
      estDays,
    };
  };

  const selectedStatus = getStatus(selectedBp);
  const prereqBlueprint = selectedStatus.prereqStatus.prereqBlueprint;
  const childBlueprints = useMemo(
    () => branchBlueprints.filter((b) => b.researchCost.prerequisiteName === selectedBp.name),
    [branchBlueprints, selectedBp.name]
  );

  const activePct = state.activeResearch
    ? Math.min(
        100,
        Math.round(
          (state.activeResearch.accumulatedEffort / Math.max(1, state.activeResearch.requiredEffort)) *
            100
        )
      )
    : 0;

  return (
    <div className="space-y-4">
      {/* Workstation Status & Active Research Queue */}
      <div className="rounded-xl border border-sky-500/30 bg-[#0F141D] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-bold text-[#F3EFE6]">
                Drafting Workstation &amp; Tech Tree
              </h3>
              <p className="text-[11px] text-stone-400">
                Research Rate:{' '}
                <span className="font-mono text-sky-300 font-semibold">
                  {dailyResearchEffortPerDay} Effort / Day
                </span>{' '}
                (Desk Focus{' '}
                <span className={synergies.researchBonusPct >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {synergies.researchBonusPct >= 0 ? `+${synergies.researchBonusPct}%` : `${synergies.researchBonusPct}%`}
                </span>
                ) · Upkeep:{' '}
                <span className="font-mono text-amber-300">
                  {dailyWageTotal + dailyHearthUpkeep.goldCost}g/d
                </span>{' '}
                · Research Exp Pool:{' '}
                <span className="font-mono text-fuchsia-300 font-semibold">
                  {state.xp.researchPoints} RP
                </span>
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              advanceDay();
              setFeedback(
                `Settled Day ${state.day}: applied ${dailyResearchEffortPerDay} Effort to active research.`
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Advance 1 Day (+{dailyResearchEffortPerDay} Effort)</span>
          </button>
        </div>

        {state.activeResearch ? (
          <div className="rounded-lg border border-sky-500/25 bg-[#141B26] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono text-sky-300 uppercase tracking-wider text-[10px] mr-2">
                  Active Study
                </span>
                <span className="font-semibold text-[#F3EFE6]">{state.activeResearch.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-amber-300">
                  {state.activeResearch.accumulatedEffort}/{state.activeResearch.requiredEffort} Effort ({activePct}%)
                </span>
                <button
                  onClick={() => {
                    cancelResearch(state.activeResearch!.blueprintId);
                    setFeedback('Cancelled active study (50% Gold & Research Exp refunded).');
                  }}
                  className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-200 text-[11px] hover:bg-rose-500/25 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
            <div className="h-2 rounded-full bg-[#0B0D11] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-all"
                style={{ width: `${activePct}%` }}
              />
            </div>
            {state.researchQueue.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-stone-400">
                <span>Queued:</span>
                {state.researchQueue.map((q, idx) => (
                  <span
                    key={q.blueprintId}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B0D11] border border-slate-400/20 text-stone-200"
                  >
                    #{idx + 1} {q.name}
                    <button
                      onClick={() => cancelResearch(q.blueprintId)}
                      className="text-rose-300 hover:text-rose-200 cursor-pointer"
                      title="Remove from queue (80% refund)"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-slate-400/15 bg-[#12151C] px-3 py-2 text-xs text-stone-400">
            No blueprint currently on the Drafting Bench. Pick any unlocked-prerequisite node below to begin researching!
          </div>
        )}

        {feedback && (
          <div className="rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
            {feedback}
          </div>
        )}
      </div>

      {/* Equipment Branch Selector (24 Tech Branches) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {EQUIPMENT_TYPES.map((t) => {
          const cnt = branchCounts[t.id] ?? { total: 8, unlocked: 0 };
          const hasActiveInBranch =
            branchBlueprints.length >= 0 &&
            ((state.activeResearch &&
              ALL_BLUEPRINTS.find((b) => b.id === state.activeResearch?.blueprintId)?.typeId ===
                t.id) ||
              state.researchQueue.some(
                (q) => ALL_BLUEPRINTS.find((b) => b.id === q.blueprintId)?.typeId === t.id
              ));
          return (
            <button
              key={t.id}
              onClick={() => {
                setSelectedType(t.id);
                const first = ALL_BLUEPRINTS.find((b) => b.typeId === t.id);
                if (first) setSelectedBpId(first.id);
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedType === t.id
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                  : hasActiveInBranch
                  ? 'border-sky-500/50 bg-[#131C2A] text-sky-200'
                  : 'border-slate-400/15 bg-[#181C24] text-stone-300 hover:border-amber-500/40'
              }`}
            >
              {t.name}{' '}
              <span className="font-mono text-[10px] opacity-80">
                ({cnt.unlocked}/{cnt.total})
              </span>
            </button>
          );
        })}
      </div>

      {/* Visual 6-Tier Progression Tree */}
      <div className="rounded-xl border border-amber-500/20 bg-[#0D1017] p-3.5 overflow-x-auto">
        <div className="flex items-stretch gap-3 min-w-[920px]">
          {TECH_TIERS.map((tier, tierIdx) => {
            const nodes = byTier[tier];
            return (
              <div key={tier} className="flex items-stretch gap-2 flex-1 min-w-[148px]">
                <div className="flex-1 space-y-2">
                  <div className="px-2 py-1 rounded bg-[#181C24] border border-slate-400/15 text-[11px] font-mono text-amber-300 flex items-center justify-between">
                    <span>{tier}</span>
                    <span className="text-stone-400">{nodes.length}</span>
                  </div>

                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {nodes.map((bp) => {
                      const st = getStatus(bp);
                      const isSelected = bp.id === selectedBp.id;
                      const isPrereqOfSelected =
                        selectedBp.researchCost.prerequisiteName === bp.name;
                      const isChildOfSelected =
                        bp.researchCost.prerequisiteName === selectedBp.name;

                      return (
                        <button
                          key={bp.id}
                          onClick={() => setSelectedBpId(bp.id)}
                          className={`w-full text-left rounded-lg border p-2 transition-all cursor-pointer space-y-1 ${
                            isSelected
                              ? 'border-amber-400 bg-[#211A0E] ring-1 ring-amber-400/50'
                              : isPrereqOfSelected
                              ? 'border-sky-400/60 bg-[#131C28]'
                              : isChildOfSelected
                              ? 'border-emerald-400/50 bg-[#11201A]'
                              : st.isUnlocked
                              ? 'border-emerald-500/35 bg-[#121917] hover:border-emerald-400/60'
                              : st.isActive || st.isQueued
                              ? 'border-sky-500/45 bg-[#121926]'
                              : st.prereqMet
                              ? 'border-amber-500/25 bg-[#161922] hover:border-amber-400/60'
                              : 'border-slate-400/10 bg-[#111319] opacity-65 hover:opacity-95'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <EquipmentSvg
                              typeId={bp.typeId}
                              name={bp.name}
                              silhouette={bp.silhouette}
                              tier={bp.tier}
                              className="w-8 h-8 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-semibold text-[#F3EFE6] truncate">
                                {bp.name}
                              </div>
                              <div className="text-[10px] font-mono text-stone-400 truncate">
                                Diff {bp.difficulty} · Max {bp.maxQualityClass === 'Mysterious' ? 'Mythic' : bp.maxQualityClass}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-mono pt-0.5">
                            {st.isUnlocked ? (
                              <span className="inline-flex items-center gap-1 text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" /> Unlocked
                              </span>
                            ) : st.isActive ? (
                              <span className="text-sky-300">Studying ({activePct}%)</span>
                            ) : st.isQueued ? (
                              <span className="text-sky-400">Queued #{st.queueIdx + 1}</span>
                            ) : st.prereqMet ? (
                              <span className="text-amber-300">
                                {st.goldCost}g · {st.prereqStatus.requiredResearchXp} RP · {st.estDays}d
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-stone-500 truncate">
                                <Lock className="w-2.5 h-2.5 shrink-0" /> Locked
                              </span>
                            )}
                            {isPrereqOfSelected && (
                              <span className="text-sky-300">Parent</span>
                            )}
                            {isChildOfSelected && (
                              <span className="text-emerald-300">Unlocks</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {tierIdx < TECH_TIERS.length - 1 && (
                  <div className="flex items-center justify-center text-stone-600 shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Tech Node Inspector */}
      <div className="rounded-xl border border-amber-500/25 bg-[#12151C] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <EquipmentSvg
            typeId={selectedBp.typeId}
            name={selectedBp.name}
            silhouette={selectedBp.silhouette}
            tier={selectedBp.tier}
            className="w-14 h-14 shrink-0"
          />
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-amber-400">
                {selectedBp.tier} · {selectedBp.typeName} · {selectedBp.archetypeDifficultyBand}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#181C24] border border-amber-500/30 text-amber-200">
                Max Quality:{' '}
                {selectedBp.maxQualityClass === 'Mysterious'
                  ? 'Mythic'
                  : selectedBp.exceptionalQualityClass
                  ? `${selectedBp.maxQualityClass} (${selectedBp.exceptionalQualityClass} roll)`
                  : selectedBp.maxQualityClass}
              </span>
              {selectedBp.setId && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-purple-300 bg-purple-500/15 border border-purple-500/30 px-1.5 py-0.5 rounded">
                  <Sparkles className="w-2.5 h-2.5" /> Set Piece
                </span>
              )}
            </div>
            <h4 className="font-display text-base font-bold text-[#F3EFE6]">{selectedBp.name}</h4>
            <p className="text-xs text-stone-300">{selectedBp.lore}</p>
            <p className="text-[11px] text-sky-300">{selectedBp.mechanicalNotes}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-400 pt-0.5">
              <span>
                {selectedBp.primaryStatLabel}:{' '}
                <strong className="text-stone-200 font-mono">
                  {selectedBp.basePowerMin}–{selectedBp.basePowerMax}
                </strong>{' '}
                <span className="text-amber-300/90 font-mono">
                  (Cap {selectedBp.statCeilings.primaryStatMax})
                </span>
              </span>
              <span>
                Slots:{' '}
                <strong className="text-stone-200 font-mono">
                  {selectedBp.slotSpecs
                    .map((s) => `${getSlotSocketBadge(s.kind).replace(' Slot', '')} ${s.quantity}`)
                    .join(' · ')}
                </strong>
              </span>
              {selectedBp.slotSpecs.some((s) => isSpecializedSocket(s.kind)) && (
                <span className="text-emerald-300 font-mono">
                  Specialized Sockets Unlocked
                </span>
              )}
            </div>

            {!selectedBp.isStarter && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono">
                <span
                  className={`px-1.5 py-0.5 rounded border ${
                    selectedStatus.prereqStatus.mainXpOk
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  Main XP {selectedStatus.prereqStatus.currentMainXp}/{selectedStatus.prereqStatus.requiredMainXp}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded border ${
                    selectedStatus.prereqStatus.typeXpOk
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  {selectedBp.typeName} XP {selectedStatus.prereqStatus.currentTypeXp}/
                  {selectedStatus.prereqStatus.requiredTypeXp}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded border ${
                    selectedStatus.prereqStatus.researchXpOk
                      ? 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  Research Exp {selectedStatus.prereqStatus.currentResearchXp}/
                  {selectedStatus.prereqStatus.requiredResearchXp} RP
                </span>
                {prereqBlueprint && (
                  <button
                    onClick={() => setSelectedBpId(prereqBlueprint.id)}
                    className={`px-1.5 py-0.5 rounded border underline cursor-pointer ${
                      selectedStatus.prereqStatus.prereqUnlocked
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    Parent: {prereqBlueprint.name}{' '}
                    {selectedStatus.prereqStatus.prereqUnlocked ? '✓' : '(Locked)'}
                  </button>
                )}
                {prereqBlueprint && selectedStatus.prereqStatus.requiredParentQuality && (
                  <span
                    className={`px-1.5 py-0.5 rounded border ${
                      selectedStatus.prereqStatus.parentQualityMet
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    Forge Parent at {selectedStatus.prereqStatus.requiredParentQuality}+{' '}
                    {selectedStatus.prereqStatus.parentQualityMet ? '✓' : '(Pending)'}
                  </span>
                )}
                {childBlueprints.length > 0 && (
                  <span className="text-sky-300">
                    → Unlocks {childBlueprints.length} next-tier node(s)
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {selectedStatus.isUnlocked ? (
            onSendToForge && (
              <button
                onClick={() => onSendToForge(selectedBp)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer"
              >
                <Hammer className="w-3.5 h-3.5" />
                <span>Send to Forge</span>
              </button>
            )
          ) : selectedStatus.isActive || selectedStatus.isQueued ? (
            <button
              onClick={() => {
                cancelResearch(selectedBp.id);
                setFeedback(`Cancelled research on ${selectedBp.name}.`);
              }}
              className="px-3.5 py-2 rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200 text-xs font-semibold cursor-pointer"
            >
              Cancel Study
            </button>
          ) : (
            <button
              disabled={
                !selectedStatus.prereqMet ||
                state.gold < selectedStatus.goldCost ||
                state.xp.researchPoints < selectedStatus.prereqStatus.requiredResearchXp
              }
              onClick={() => {
                const res = startResearch(selectedBp.id);
                setFeedback(res.message);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#0B0D11] text-xs font-semibold cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>
                {!selectedStatus.prereqMet
                  ? 'Prerequisites Unmet'
                  : state.activeResearch
                  ? `Queue (${selectedStatus.goldCost}g + ${selectedStatus.prereqStatus.requiredResearchXp} RP · ~${selectedStatus.estDays}d)`
                  : `Research (${selectedStatus.goldCost}g + ${selectedStatus.prereqStatus.requiredResearchXp} RP · ~${selectedStatus.estDays}d)`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
