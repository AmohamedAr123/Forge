import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Compass,
  Coins,
  Flame,
  HeartPulse,
  Lock,
  Mountain,
  Package,
  Pickaxe,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { getWorldBiomeById, PROVISION_TIERS, WORLD_BIOMES } from '../data/biomes';
import {
  ENCHANTMENT_GEM_BY_ID,
  formatGemBonus,
  GEM_LEVEL_ROMAN,
  MOB_GEM_DROPS,
} from '../data/enchantmentGems';
import {
  evaluateSquadExpeditionForecast,
  getEmployeeRank,
  getGuildXpProgress,
} from '../engine/expeditionEngine';
import type {
  BiomeEncounterRarity,
  BiomeTierRoman,
  DetailedExpeditionReport,
  ExpeditionFocus,
  ProvisionTierId,
} from '../types/wiki';
import { EncounterIconSvg } from './EncounterIconSvg';
import { GemIconSvg } from './GemIconSvg';
import { ALL_PURITY_IDS, PURITY_GRADE_SPECS } from '../utils/materialPurity';

const TIER_FILTERS: Array<{ id: 'all' | BiomeTierRoman; label: string }> = [
  { id: 'all', label: 'All 16 Biomes' },
  { id: 'I', label: 'Tier I · Borderlands (Lv 1–8)' },
  { id: 'II', label: 'Tier II · Deep Wilds (Lv 9–18)' },
  { id: 'III', label: 'Tier III · Frontiers (Lv 19–30)' },
  { id: 'IV', label: 'Tier IV · Mythic Realms (Lv 31–45+)' },
];

function rarityBadgeStyle(rarity: BiomeEncounterRarity): string {
  if (rarity === 'boss') return 'border-rose-500/45 bg-rose-500/15 text-rose-300';
  if (rarity === 'elite') return 'border-amber-500/45 bg-amber-500/15 text-amber-300';
  if (rarity === 'uncommon') return 'border-sky-500/35 bg-sky-500/15 text-sky-300';
  return 'border-slate-400/25 bg-[#0B0D11] text-stone-300';
}

function outcomeStyle(tier: DetailedExpeditionReport['outcomeTier']): string {
  if (tier === 'triumphant') return 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300';
  if (tier === 'completed') return 'border-amber-500/40 bg-amber-500/10 text-amber-300';
  if (tier === 'early_retreat') return 'border-orange-500/40 bg-orange-500/10 text-orange-300';
  return 'border-rose-500/50 bg-rose-500/10 text-rose-300';
}

export function ExpeditionCommandCenter() {
  const { state, skillBonuses, activeMarketEventSpec, dispatch } = useGameState();

  const guildProgress = useMemo(
    () => getGuildXpProgress(state.guildXp),
    [state.guildXp]
  );

  const [tierFilter, setTierFilter] = useState<'all' | BiomeTierRoman>('all');
  const [selectedBiomeId, setSelectedBiomeId] = useState<string>(WORLD_BIOMES[0].id);
  const [focus, setFocus] = useState<ExpeditionFocus>('hunting');
  const [provisionTierId, setProvisionTierId] = useState<ProvisionTierId>('standard_kit');
  const [withHazardSupplies, setWithHazardSupplies] = useState<boolean>(true);
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>(() => {
    const first = state.workers.find((w) => w.role === 'hunter' || w.role === 'miner');
    return first ? [first.id] : [];
  });
  const [inspectPoolTab, setInspectPoolTab] = useState<'hunting' | 'mining'>('hunting');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const activeBiome = useMemo(
    () => getWorldBiomeById(selectedBiomeId),
    [selectedBiomeId]
  );

  const visibleBiomes = useMemo(
    () =>
      tierFilter === 'all'
        ? WORLD_BIOMES
        : WORLD_BIOMES.filter((b) => b.tier === tierFilter),
    [tierFilter]
  );

  const busyWorkerIds = useMemo(
    () => new Set(state.activeExpeditions.flatMap((e) => e.workerIds)),
    [state.activeExpeditions]
  );

  const effectiveFocus: ExpeditionFocus =
    focus === 'combined' && !guildProgress.canCombineFocus ? 'hunting' : focus;

  const eligibleRoster = useMemo(() => {
    return state.workers.filter((w) => w.role === 'miner' || w.role === 'hunter');
  }, [state.workers]);

  // Keep selected worker list valid (strip dismissed, busy, or injured workers)
  const activeSquad = useMemo(() => {
    const valid = eligibleRoster.filter(
      (w) =>
        selectedWorkerIds.includes(w.id) &&
        !busyWorkerIds.has(w.id) &&
        (w.injuredDaysLeft ?? 0) <= 0
    );
    return valid.slice(0, guildProgress.maxPartySize);
  }, [eligibleRoster, selectedWorkerIds, busyWorkerIds, guildProgress.maxPartySize]);

  const forecast = useMemo(() => {
    return evaluateSquadExpeditionForecast({
      biomeId: activeBiome.id,
      squad: activeSquad,
      gearVault: state.gearVault,
      focus: effectiveFocus,
      provisionTierId,
      withHazardSupplies,
      guildLevel: guildProgress.level,
      marketRiskDelta: activeMarketEventSpec.minerRiskDelta,
      skillBonuses,
    });
  }, [
    activeBiome.id,
    activeSquad,
    state.gearVault,
    effectiveFocus,
    provisionTierId,
    withHazardSupplies,
    guildProgress.level,
    activeMarketEventSpec.minerRiskDelta,
    skillBonuses,
  ]);

  const toggleWorkerInSquad = (workerId: string) => {
    if (busyWorkerIds.has(workerId)) return;
    const worker = state.workers.find((w) => w.id === workerId);
    if (!worker || (worker.injuredDaysLeft ?? 0) > 0) return;

    setSelectedWorkerIds((prev) => {
      if (prev.includes(workerId)) {
        return prev.filter((id) => id !== workerId);
      }
      if (prev.length >= guildProgress.maxPartySize) {
        return [...prev.slice(1), workerId];
      }
      return [...prev, workerId];
    });
  };

  const activeReport = useMemo(() => {
    if (selectedReportId) {
      const found = state.detailedExpeditionHistory.find((r) => r.id === selectedReportId);
      if (found) return found;
    }
    return state.lastDetailedExpeditionReport;
  }, [selectedReportId, state.detailedExpeditionHistory, state.lastDetailedExpeditionReport]);

  const canAfford = state.gold >= forecast.totalGoldCost;
  const hasSquad = activeSquad.length > 0;
  const hasConcurrentSlot =
    state.activeExpeditions.length < guildProgress.maxConcurrentExpeditions;

  return (
    <div className="rounded-xl border border-amber-500/25 bg-[#12151C] p-5 lg:p-6 space-y-6">
      {/* 1. Guild Rank & Squad Scaling Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-400/15">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-400">
            <Compass className="w-4 h-4" />
            <span>
              16-Biome Expedition Command · {guildProgress.rankTitle} (Guild Lv {guildProgress.level})
            </span>
          </div>
          <h3 className="font-display text-2xl font-bold text-[#F3EFE6]">
            World Biome Hunting &amp; Mining Expeditions
          </h3>
          <p className="text-xs text-stone-400 max-w-3xl">
            Assemble a Hunting, Mining, or Combined squad up to your Guild capacity, outfit them with
            forged gear and provisions, pack Biome Hazard counter-supplies, and run stochastic
            cycle-by-cycle expeditions.
          </p>
        </div>

        <div className="rounded-xl bg-[#0B0D11] border border-amber-500/25 p-3.5 min-w-[280px] space-y-2 text-xs">
          <div className="flex items-center justify-between font-mono">
            <span className="text-amber-300 font-semibold">
              Guild Lv {guildProgress.level} · {guildProgress.rankTitle}
            </span>
            <span className="text-stone-400">
              {guildProgress.currentIntoLevel}/{guildProgress.neededForNext} XP
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#181C24] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all"
              style={{ width: `${guildProgress.progressPct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono">
            <div className="text-stone-300">
              Max Party: <strong className="text-amber-300">{guildProgress.maxPartySize}</strong>
            </div>
            <div className="text-stone-300">
              Squads:{' '}
              <strong className="text-sky-300">
                {state.activeExpeditions.length}/{guildProgress.maxConcurrentExpeditions}
              </strong>
            </div>
            <div className={guildProgress.canCombineFocus ? 'text-emerald-300' : 'text-stone-500'}>
              Combined: {guildProgress.canCombineFocus ? 'Unlocked' : 'Lv 21'}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Concurrent Active Expeditions Tracker */}
      {state.activeExpeditions.length > 0 && (
        <div className="rounded-xl border border-sky-500/30 bg-[#0F1722] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Active Concurrent Expeditions ({state.activeExpeditions.length}/
              {guildProgress.maxConcurrentExpeditions})
            </span>
            <span className="text-stone-400">
              Advances automatically in real-time &amp; at Day End, or settle anytime
            </span>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.activeExpeditions.map((exp) => {
              const members = state.workers.filter((w) => exp.workerIds.includes(w.id));
              return (
                <div
                  key={exp.id}
                  className="rounded-lg border border-slate-400/20 bg-[#12151C] p-3 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#F3EFE6]">{exp.biomeName}</div>
                      <div className="text-[11px] text-amber-300 capitalize font-mono">
                        {exp.focus} · {exp.provisionName}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#0B0D11] border border-sky-500/30 font-mono text-[11px] text-sky-300">
                      {exp.hoursRemaining <= 0 ? 'Ready!' : `${exp.hoursRemaining.toFixed(1)}h left`}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 truncate">
                    Squad ({members.length}): {members.map((m) => m.name).join(', ')}
                  </div>
                  <button
                    onClick={() => {
                      dispatch({ type: 'RESOLVE_ACTIVE_EXPEDITION', expeditionId: exp.id });
                      setSelectedReportId(null);
                    }}
                    className="w-full py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-[#0B0D11] font-semibold cursor-pointer transition-colors"
                  >
                    {exp.hoursRemaining <= 0 ? 'Collect Expedition Haul' : 'Settle & Resolve Now'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. 16-Biome Tier Filter & Selector + Encounter / Drop Table Inspector */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {TIER_FILTERS.map((tf) => (
              <button
                key={tf.id}
                onClick={() => setTierFilter(tf.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                  tierFilter === tf.id
                    ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                    : 'bg-[#181C24] border border-slate-400/15 text-stone-300 hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
            {visibleBiomes.map((b) => {
              const selected = b.id === activeBiome.id;
              const locked = guildProgress.level < b.requiredGuildLevel;
              return (
                <button
                  key={b.id}
                  onClick={() => setSelectedBiomeId(b.id)}
                  className={`text-left rounded-lg border p-3 space-y-1.5 transition-all cursor-pointer ${
                    selected
                      ? 'border-amber-500 bg-[#1B160D]'
                      : 'border-slate-400/15 bg-[#181C24] hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-amber-400">
                        Tier {b.tier} · {b.tierName}
                      </div>
                      <div className="font-semibold text-sm text-[#F3EFE6]">{b.name}</div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 border ${
                        locked
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      {locked ? `Req Guild Lv ${b.requiredGuildLevel}` : `Lv ${b.requiredGuildLevel}+`}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400">
                    Hazard: <span className="text-amber-200">{b.hazard.name}</span> · Rec. Crew Lv{' '}
                    {b.recommendedMemberLevel}+
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-stone-300">
                    <span>Mine {b.statThresholds.miningPower}+</span>
                    <span>·</span>
                    <span>Atk {b.statThresholds.attackPower}+</span>
                    {b.statThresholds.armorPenetration > 0 && (
                      <>
                        <span>·</span>
                        <span>Pen {b.statThresholds.armorPenetration}%</span>
                      </>
                    )}
                    {b.statThresholds.defense > 0 && (
                      <>
                        <span>·</span>
                        <span>Def {b.statThresholds.defense}+</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Biome Encounter & Drop Rate Inspector */}
        <div className="lg:col-span-5 rounded-xl border border-slate-400/15 bg-[#181C24] p-4 space-y-3 text-xs">
          <div className="flex items-start justify-between gap-2 border-b border-slate-400/10 pb-2.5">
            <div>
              <div className="text-[10px] font-mono uppercase text-amber-400">
                Tier {activeBiome.tier} · {activeBiome.recommendedGearLabel}
              </div>
              <h4 className="font-display text-lg font-bold text-[#F3EFE6]">{activeBiome.name}</h4>
            </div>
            {guildProgress.level < activeBiome.requiredGuildLevel && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 font-mono text-[10px]">
                <Lock className="w-3 h-3" /> Guild Lv {activeBiome.requiredGuildLevel}
              </span>
            )}
          </div>

          <p className="text-stone-300 leading-relaxed">{activeBiome.flavorNote}</p>

          <div className="rounded-lg bg-[#0B0D11] border border-amber-500/20 p-2.5 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> Hazard: {activeBiome.hazard.name}
              </span>
              <span className="font-mono text-stone-400">
                Counter: {activeBiome.hazard.consumableName}
              </span>
            </div>
            <p className="text-[11px] text-stone-400">{activeBiome.hazard.description}</p>
          </div>

          {/* Toggle Hunting vs Mining Pool Drop Rates */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setInspectPoolTab('hunting')}
              className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                inspectPoolTab === 'hunting'
                  ? 'bg-rose-500/20 border border-rose-500/40 text-rose-200'
                  : 'bg-[#0B0D11] border border-slate-400/15 text-stone-400'
              }`}
            >
              <Swords className="w-3.5 h-3.5" /> Hunting Mobs &amp; Boss ({activeBiome.huntingPool.length})
            </button>
            <button
              onClick={() => setInspectPoolTab('mining')}
              className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                inspectPoolTab === 'mining'
                  ? 'bg-sky-500/20 border border-sky-500/40 text-sky-200'
                  : 'bg-[#0B0D11] border border-slate-400/15 text-stone-400'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" /> Mining Deposits ({activeBiome.miningPool.length})
            </button>
          </div>

          <div className="space-y-2 max-h-[225px] overflow-y-auto pr-1">
            {(inspectPoolTab === 'hunting' ? activeBiome.huntingPool : activeBiome.miningPool).map(
              (node) => (
                <div
                  key={node.id}
                  className="rounded-lg bg-[#0B0D11] border border-slate-400/15 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EncounterIconSvg
                        name={node.name}
                        kind={
                          node.kind === 'vein'
                            ? 'ore_vein'
                            : node.kind === 'boss'
                            ? 'boss'
                            : 'mob'
                        }
                        rarity={node.rarity}
                        className="w-10 h-10"
                      />
                      <div className="font-semibold text-stone-100 truncate">
                        {node.name}{' '}
                        <span className="font-mono text-[11px] text-amber-300">
                          {node.kind === 'vein' ? `Hardness ${node.level}` : `Lv ${node.level}`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase ${rarityBadgeStyle(
                          node.rarity
                        )}`}
                      >
                        {node.rarity}
                      </span>
                      <span className="text-[10px] font-mono text-stone-400">
                        {node.spawnWeightPercent}% spawn · Cyc {node.minDepthCycle}+
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {node.drops.map((d) => (
                      <span
                        key={d.itemId}
                        className="px-2 py-0.5 rounded bg-[#181C24] border border-slate-400/15 text-[10px] font-mono text-emerald-300"
                      >
                        {d.itemName}: {d.dropChancePercent}% ({d.minQty}–{d.maxQty})
                      </span>
                    ))}
                    {(node.kind === 'mob' || node.kind === 'boss') &&
                      (MOB_GEM_DROPS[node.id] ?? []).map((lg) => {
                        const gSpec = ENCHANTMENT_GEM_BY_ID[lg.gemId];
                        if (!gSpec) return null;
                        return (
                          <span
                            key={lg.gemId}
                            className="px-2 py-0.5 rounded bg-[#191224] border border-fuchsia-500/35 text-[10px] font-mono text-fuchsia-300"
                            title={formatGemBonus(lg.gemId, 1)}
                          >
                            ★ {gSpec.name}: {lg.dropChancePct}%
                          </span>
                        );
                      })}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* 4. Squad Assembler, Provisions & Pre-Departure Forecast */}
      <div className="grid lg:grid-cols-12 gap-5 items-start pt-2 border-t border-slate-400/10">
        {/* Left: Focus + Squad Selection + Provisions */}
        <div className="lg:col-span-7 space-y-4 text-xs">
          {/* Focus Selection */}
          <div className="space-y-1.5">
            <label className="text-stone-400 font-medium block">
              1. Expedition Focus (Combined Unlocks at Guild Lv 21)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'hunting' as const, label: 'Hunting Squad', icon: Swords },
                  { id: 'mining' as const, label: 'Mining Crew', icon: Pickaxe },
                  { id: 'combined' as const, label: 'Combined Focus', icon: Sparkles },
                ] as const
              ).map((f) => {
                const locked = f.id === 'combined' && !guildProgress.canCombineFocus;
                const Icon = f.icon;
                return (
                  <button
                    key={f.id}
                    disabled={locked}
                    onClick={() => setFocus(f.id)}
                    className={`py-2 px-2.5 rounded-lg border font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      effectiveFocus === f.id
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                        : 'border-slate-400/20 bg-[#181C24] text-stone-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{locked ? 'Combined (Lv 21)' : f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Squad Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-stone-400 font-medium flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                2. Select Expedition Squad ({activeSquad.length}/{guildProgress.maxPartySize} Slots)
              </label>
              <span className="text-[11px] font-mono text-stone-400">
                4 Employee Ranks: Rookie (1×) · Seasoned (2.2×) · Veteran (4.5×) · Master (9×)
              </span>
            </div>

            {eligibleRoster.length === 0 ? (
              <div className="rounded-lg bg-[#181C24] p-3 text-stone-400">
                Hire at least one Miner or Hunter above to assemble a squad.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                {eligibleRoster.map((w) => {
                  const isBusy = busyWorkerIds.has(w.id);
                  const injuredDays = w.injuredDaysLeft ?? 0;
                  const isSelected = activeSquad.some((m) => m.id === w.id);
                  const rank = getEmployeeRank(w.level);
                  const diag = forecast.memberDiagnostics.find((d) => d.workerId === w.id);
                  const healCost = Math.max(25, injuredDays * 30);

                  return (
                    <div
                      key={w.id}
                      onClick={() => toggleWorkerInSquad(w.id)}
                      className={`rounded-lg border p-2.5 transition-all ${
                        isBusy || injuredDays > 0
                          ? 'border-slate-400/15 bg-[#0B0D11] opacity-75'
                          : isSelected
                          ? 'border-amber-500 bg-[#1B160D] cursor-pointer'
                          : 'border-slate-400/20 bg-[#181C24] hover:border-amber-500/40 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#F3EFE6] flex items-center gap-1.5">
                            <span>{w.name}</span>
                            {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />}
                          </div>
                          <div className="text-[11px] font-mono text-amber-300 capitalize">
                            {w.role} · Lv {w.level} · {rank.label} ({rank.wageMultiplier}× Wage)
                          </div>
                        </div>
                        {isBusy ? (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono text-[10px]">
                            Deployed
                          </span>
                        ) : injuredDays > 0 ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch({ type: 'HEAL_WORKER', workerId: w.id, costGold: healCost });
                            }}
                            disabled={state.gold < healCost}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 hover:bg-rose-500/30 disabled:opacity-40 text-[10px] font-mono cursor-pointer"
                          >
                            <HeartPulse className="w-3 h-3" /> Injured {injuredDays}d · Heal {healCost}g
                          </button>
                        ) : (
                          <span className="text-[10px] font-mono text-stone-400">
                            Burn {rank.supplyBurnMultiplier}×
                          </span>
                        )}
                      </div>
                      {diag?.gearTierNote && (
                        <div className="mt-1 text-[10px] font-mono text-rose-300">
                          {diag.gearTierNote}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Provision Tiers + Counter-Supplies */}
          <div className="space-y-2">
            <label className="text-stone-400 font-medium block">
              3. Provision Tier &amp; Biome Hazard Counter-Supplies
            </label>
            <div className="grid sm:grid-cols-2 gap-2">
              {PROVISION_TIERS.map((p) => {
                const active = p.id === provisionTierId;
                return (
                  <button
                    key={p.id}
                    onClick={() => setProvisionTierId(p.id)}
                    className={`text-left rounded-lg border p-2.5 space-y-1 cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-500 bg-[#1B160D]'
                        : 'border-slate-400/20 bg-[#181C24] hover:border-amber-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F3EFE6]">{p.name}</span>
                      <span className="font-mono text-[11px] text-amber-300">
                        {p.durationHours}h · {p.cyclesCount} cyc
                      </span>
                    </div>
                    <p className="text-[10px] text-stone-400 leading-snug">{p.description}</p>
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between rounded-lg border border-amber-500/25 bg-[#181C24] p-3 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={withHazardSupplies}
                  onChange={(e) => setWithHazardSupplies(e.target.checked)}
                  className="accent-amber-500 w-4 h-4"
                />
                <div>
                  <div className="font-semibold text-[#F3EFE6]">
                    Pack {activeBiome.hazard.consumableName}
                  </div>
                  <div className="text-[11px] text-stone-400">
                    Mitigates {activeBiome.hazard.name} (-{activeBiome.hazard.unmitigatedFailurePenaltyPct}% Fail / -
                    {activeBiome.hazard.unmitigatedInjuryPenaltyPct}% Injury risk)
                  </div>
                </div>
              </div>
              <span className="font-mono text-amber-300 font-semibold">
                {withHazardSupplies
                  ? `+${forecast.hazardSupplyGold || Math.round(activeBiome.hazard.consumableCostGold * 0.9)}g`
                  : '0g (Risky)'}
              </span>
            </label>
          </div>
        </div>

        {/* Right: Live Forecast, Risk Breakdown & Dispatch Buttons */}
        <div className="lg:col-span-5 rounded-xl border border-slate-400/20 bg-[#181C24] p-4 space-y-3.5 text-xs">
          <div className="flex items-center justify-between border-b border-slate-400/15 pb-2">
            <span className="font-mono uppercase tracking-wider text-amber-400 font-semibold">
              Pre-Departure Tactical Forecast
            </span>
            <span className="font-mono text-stone-300">
              {forecast.expectedDurationHours}h ({forecast.totalCycles} Cycles)
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg bg-[#0B0D11] p-2.5">
              <div className="text-[10px] text-stone-400">Failure Risk</div>
              <div
                className={`font-mono text-base font-bold ${
                  forecast.failureRiskPercent >= 50
                    ? 'text-rose-400'
                    : forecast.failureRiskPercent >= 25
                    ? 'text-amber-300'
                    : 'text-emerald-300'
                }`}
              >
                {forecast.failureRiskPercent}%
              </div>
            </div>
            <div className="rounded-lg bg-[#0B0D11] p-2.5">
              <div className="text-[10px] text-stone-400">Injury Risk</div>
              <div
                className={`font-mono text-base font-bold ${
                  forecast.injuryRiskPercent >= 45 ? 'text-rose-300' : 'text-sky-300'
                }`}
              >
                {forecast.injuryRiskPercent}%
              </div>
            </div>
            <div className="rounded-lg bg-[#0B0D11] p-2.5">
              <div className="text-[10px] text-stone-400">Upfront Cost</div>
              <div className="font-mono text-base font-bold text-amber-300">
                {forecast.totalGoldCost.toLocaleString()}g
              </div>
            </div>
          </div>

          {/* Cost & Stat Breakdown */}
          <div className="rounded-lg bg-[#0B0D11] p-3 space-y-1.5 text-[11px] font-mono">
            <div className="flex justify-between text-stone-300">
              <span>Squad Wages + Provisions + Supplies</span>
              <span>
                {forecast.squadWageGold}g + {forecast.provisionGold}g + {forecast.hazardSupplyGold}g
              </span>
            </div>
            <div className="flex justify-between text-emerald-300">
              <span>Estimated Haul Value</span>
              <span>~{forecast.estimatedExpectedValueGold.toLocaleString()}g</span>
            </div>
            <div className="pt-1 border-t border-slate-400/10 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-stone-400">
              <span>Avg Lv: {forecast.combinedStats.avgMemberLevel}</span>
              <span>Mine: {forecast.combinedStats.miningPower}</span>
              <span>Atk: {forecast.combinedStats.attackPower}</span>
              <span>Pen: {forecast.combinedStats.armorPenetration}%</span>
              <span>Def: {forecast.combinedStats.defense}</span>
              <span>Yield: +{forecast.combinedStats.gatherYieldPct}%</span>
            </div>
          </div>

          {/* Guild + Tools -> Material Quality Harvest Forecast */}
          <div className="rounded-lg bg-[#0B0D11] border border-emerald-500/20 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
              <span className="text-emerald-300 font-semibold uppercase tracking-wider">
                Harvest Purity Odds (Guild + Squad Tools)
              </span>
              <span className="text-stone-400 truncate">{forecast.guildToolPuritySummary}</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
              {ALL_PURITY_IDS.map((pId) => {
                const spec = PURITY_GRADE_SPECS[pId];
                return (
                  <div
                    key={pId}
                    className={`rounded border px-1.5 py-1 text-center font-mono ${spec.badgeClass}`}
                  >
                    <div className="text-[9px] truncate">{spec.shortLabel}</div>
                    <div className="text-[11px] font-bold">
                      {forecast.expectedPurityOdds[pId]}%
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Risk Factor Pills */}
          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
            {forecast.levelDeficitPenaltyPct > 0 && (
              <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300">
                Level Deficit +{forecast.levelDeficitPenaltyPct}% Risk
              </span>
            )}
            {forecast.gearDeficitPenaltyPct > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300">
                Gear Deficit +{forecast.gearDeficitPenaltyPct}% Risk
              </span>
            )}
            {forecast.unmitigatedHazardPenaltyPct > 0 && (
              <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300">
                Unmitigated Hazard +{forecast.unmitigatedHazardPenaltyPct}% Risk
              </span>
            )}
            {forecast.underStaffedPenaltyPct > 0 && (
              <span className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-200">
                Under-Staffed +{forecast.underStaffedPenaltyPct}% Risk
              </span>
            )}
            {forecast.vanguardProtectionBonusPct > 0 && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                Vanguard Cover -{forecast.vanguardProtectionBonusPct}% Injury
              </span>
            )}
          </div>

          {forecast.unmetThresholds.length > 0 && (
            <div className="rounded-lg border border-amber-500/40 bg-[#1B160D] p-2.5 text-[11px] text-amber-200">
              <strong className="text-amber-400">Unmet Biome Thresholds:</strong>{' '}
              {forecast.unmetThresholds.join(' · ')}
            </div>
          )}

          {forecast.economicWarning && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 flex items-start gap-2 text-rose-200 text-[11px]">
              <Coins className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{forecast.economicWarning}</span>
            </div>
          )}

          {!hasSquad && (
            <div className="rounded-lg border border-slate-400/20 bg-[#0B0D11] p-2.5 text-stone-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Select at least 1 uninjured available crew member on the left.</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              disabled={!hasSquad || !canAfford}
              onClick={() => {
                dispatch({
                  type: 'DISPATCH_SQUAD_EXPEDITION',
                  biomeId: activeBiome.id,
                  workerIds: activeSquad.map((w) => w.id),
                  focus: effectiveFocus,
                  provisionTierId,
                  withHazardSupplies,
                  totalGoldCost: forecast.totalGoldCost,
                  durationHours: forecast.expectedDurationHours,
                  resolveImmediately: true,
                });
                setSelectedReportId(null);
              }}
              className="py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] font-semibold cursor-pointer transition-colors"
            >
              Run &amp; Settle Now ({forecast.totalGoldCost}g)
            </button>

            <button
              disabled={!hasSquad || !canAfford || !hasConcurrentSlot}
              onClick={() => {
                dispatch({
                  type: 'DISPATCH_SQUAD_EXPEDITION',
                  biomeId: activeBiome.id,
                  workerIds: activeSquad.map((w) => w.id),
                  focus: effectiveFocus,
                  provisionTierId,
                  withHazardSupplies,
                  totalGoldCost: forecast.totalGoldCost,
                  durationHours: forecast.expectedDurationHours,
                  resolveImmediately: false,
                });
              }}
              className="py-2.5 px-3 rounded-lg bg-[#0B0D11] border border-sky-500/40 hover:bg-sky-500/15 disabled:opacity-40 text-sky-300 font-semibold cursor-pointer transition-colors"
            >
              Dispatch Concurrent ({state.activeExpeditions.length}/
              {guildProgress.maxConcurrentExpeditions})
            </button>
          </div>
        </div>
      </div>

      {/* 5. Chronological Cycle-by-Cycle Expedition Report & Log */}
      {activeReport && (
        <div className="rounded-xl border border-amber-500/30 bg-[#0B0D11] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-400/15">
            <div className="flex items-center gap-2.5">
              {activeReport.outcomeTier === 'critical_failure' ? (
                <Skull className="w-5 h-5 text-rose-400" />
              ) : activeReport.outcomeTier === 'triumphant' ? (
                <Award className="w-5 h-5 text-emerald-400" />
              ) : (
                <ScrollText className="w-5 h-5 text-amber-400" />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-bold text-[#F3EFE6]">
                    {activeReport.biomeName} (Tier {activeReport.tier})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono uppercase ${outcomeStyle(
                      activeReport.outcomeTier
                    )}`}
                  >
                    {activeReport.outcomeLabel}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-stone-400">
                  Day {activeReport.day} · {activeReport.focus} · {activeReport.provisionName} ·{' '}
                  {activeReport.cyclesCompleted}/{activeReport.totalPlannedCycles} Cycles (
                  {activeReport.durationHoursSpent}h)
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="text-stone-300">
                Spent: <strong className="text-rose-300">{activeReport.totalGoldSpent}g</strong>
              </span>
              <span className="text-stone-300">
                Haul Value:{' '}
                <strong className="text-emerald-300">
                  ~{activeReport.estimatedLootValueGold}g
                </strong>
              </span>
              <span
                className={
                  activeReport.netProfitGold >= 0 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'
                }
              >
                Net: {activeReport.netProfitGold >= 0 ? `+${activeReport.netProfitGold}g` : `${activeReport.netProfitGold}g`}
              </span>
            </div>
          </div>

          <p className="text-xs text-stone-200">{activeReport.summary}</p>

          {/* Metrics & Injuries */}
          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            <span className="px-2.5 py-1 rounded bg-[#181C24] text-amber-300">
              +{activeReport.guildXpGained} Guild XP
            </span>
            <span className="px-2.5 py-1 rounded bg-[#181C24] text-sky-300">
              +{activeReport.workerXpGained} Squad XP
            </span>
            <span className="px-2.5 py-1 rounded bg-[#181C24] text-stone-300">
              -{activeReport.durabilityLost} Gear Durability
            </span>
            {activeReport.leveledUpWorkerNames.length > 0 && (
              <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                Level Up: {activeReport.leveledUpWorkerNames.join(', ')}!
              </span>
            )}
            {activeReport.injuredWorkers.length > 0 && (
              <span className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300">
                Injured: {activeReport.injuredWorkers.map((i) => `${i.workerName} (${i.daysLeft}d)`).join(', ')}
              </span>
            )}
          </div>

          {/* Total Rolled Loot & Rare Enchantment Gems */}
          {(activeReport.totalLoot.length > 0 || (activeReport.totalGems?.length ?? 0) > 0) && (
            <div className="rounded-lg bg-[#12151C] border border-emerald-500/20 p-3 space-y-2">
              {activeReport.totalLoot.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase text-emerald-300 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> Recovered Materials Deposited to Silo
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeReport.totalLoot.map((item, idx) => (
                      <span
                        key={`${item.materialId}_${idx}`}
                        className="px-2 py-0.5 rounded bg-[#181C24] border border-slate-400/15 text-[11px] font-mono text-stone-200"
                      >
                        {item.qty}× {item.name} ({item.purity})
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {activeReport.totalGems && activeReport.totalGems.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-slate-400/10">
                  <div className="text-[11px] font-mono uppercase text-fuchsia-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Rare Mob Enchantment Gems Recovered
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeReport.totalGems.map((g, idx) => (
                      <span
                        key={`${g.gemId}_${g.level}_${idx}`}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#191224] border border-fuchsia-500/40 text-[11px] font-mono text-fuchsia-200"
                      >
                        <GemIconSvg gemId={g.gemId} level={g.level} className="w-4 h-4" />
                        <span>
                          {g.qty}× {g.gemName} (Lv {GEM_LEVEL_ROMAN[g.level]})
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Chronological Encounter Log */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-stone-400">
              Chronological Cycle-by-Cycle Encounter Log
            </div>
            <div className="max-h-[210px] overflow-y-auto space-y-1.5 pr-1">
              {activeReport.cycleLogs.map((ev) => (
                <div
                  key={ev.cycle}
                  className="rounded-lg bg-[#12151C] border border-slate-400/10 px-3 py-2 text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono text-amber-400 mr-2">
                      [{ev.hourMark}h · Cyc {ev.cycle}]
                    </span>
                    <span className="text-stone-200">{ev.detail}</span>
                  </div>
                  {(ev.lootEarned.length > 0 || (ev.gemsEarned?.length ?? 0) > 0) && (
                    <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                      {ev.lootEarned.length > 0
                        ? `+${ev.lootEarned.map((l) => `${l.qty}× ${l.itemName}`).join(', ')}`
                        : ''}
                      {ev.gemsEarned && ev.gemsEarned.length > 0
                        ? ` ★ +${ev.gemsEarned.map((g) => `${g.qty}× ${g.gemName}`).join(', ')}`
                        : ''}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* History Switcher */}
          {state.detailedExpeditionHistory.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-400/10 text-[11px]">
              <span className="text-stone-400 mr-1">Recent Expeditions:</span>
              {state.detailedExpeditionHistory.slice(0, 6).map((hist) => (
                <button
                  key={hist.id}
                  onClick={() => setSelectedReportId(hist.id)}
                  className={`px-2 py-0.5 rounded font-mono cursor-pointer ${
                    activeReport.id === hist.id
                      ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                      : 'bg-[#181C24] text-stone-300 hover:text-white'
                  }`}
                >
                  D{hist.day} {hist.biomeName}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
