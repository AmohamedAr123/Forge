import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Compass,
  Coins,
  HeartPulse,
  Lock,
  Mountain,
  Package,
  Pickaxe,
  ScrollText,
  ShieldCheck,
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
import { MATERIALS } from '../data/materials';
import {
  evaluateSquadExpeditionForecast,
  EXTERNAL_GUILD_CHARTERS,
  getEmployeeRank,
  getExternalGuildCharterSpec,
  getExternalGuildStandingDiscountPct,
  getGuildXpProgress,
} from '../engine/expeditionEngine';
import type {
  BiomeEncounterRarity,
  BiomeTierRoman,
  DetailedExpeditionReport,
  ExpeditionDispatchMode,
  ExpeditionFocus,
  ExternalGuildId,
  ProvisionTierId,
} from '../types/wiki';
import { BiomeIconSvg } from './BiomeIconSvg';
import {
  BiomeTierIconSvg,
  EncounterIconSvg,
  GuildCrestSvg,
  HazardWarningIconSvg,
  SupplyCostIconSvg,
  TravelDistanceIconSvg,
} from './EncounterIconSvg';
import { GemIconSvg } from './GemIconSvg';
import { MaterialIconSvg } from './MaterialIconSvg';
import { ALL_PURITY_IDS, PURITY_GRADE_SPECS } from '../utils/materialPurity';

const MATERIAL_BY_ID = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));
const HUNT_DURATION_PRESETS = [2, 4, 8, 12, 24, 36, 48, 72];

const TIER_FILTERS: Array<{ id: 'all' | BiomeTierRoman; label: string; shortLabel: string }> = [
  { id: 'all', label: 'All 16 Biomes', shortLabel: 'All 16' },
  { id: 'I', label: 'Tier I · Borderlands', shortLabel: 'Tier I' },
  { id: 'II', label: 'Tier II · Deep Wilds', shortLabel: 'Tier II' },
  { id: 'III', label: 'Tier III · Frontiers', shortLabel: 'Tier III' },
  { id: 'IV', label: 'Tier IV · Abyss & Rift', shortLabel: 'Tier IV' },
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

function formatDurationCompact(hours: number): string {
  if (hours >= 24 && hours % 24 === 0) {
    return `${hours}h (${hours / 24}d)`;
  }
  return `${hours}h`;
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
  const [dispatchMode, setDispatchMode] = useState<ExpeditionDispatchMode>('own_guild');
  const [externalGuildId, setExternalGuildId] = useState<ExternalGuildId>('iron_vanguard');
  const [provisionTierId, setProvisionTierId] = useState<ProvisionTierId>('standard_kit');
  const [customHuntHours, setCustomHuntHours] = useState<number>(12);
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

  const activeSquad = useMemo(() => {
    const valid = eligibleRoster.filter(
      (w) =>
        selectedWorkerIds.includes(w.id) &&
        !busyWorkerIds.has(w.id) &&
        (w.injuredDaysLeft ?? 0) <= 0
    );
    return valid.slice(0, guildProgress.maxPartySize);
  }, [eligibleRoster, selectedWorkerIds, busyWorkerIds, guildProgress.maxPartySize]);

  const selectedCharterStanding = state.guildStandings[externalGuildId] ?? 0;

  const ownGuildForecast = useMemo(() => {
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
      dispatchMode: 'own_guild',
      customOnSiteHours: customHuntHours,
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
    customHuntHours,
  ]);

  const externalForecast = useMemo(() => {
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
      dispatchMode: 'external_charter',
      externalGuildId,
      guildStanding: selectedCharterStanding,
      customOnSiteHours: customHuntHours,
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
    externalGuildId,
    selectedCharterStanding,
    customHuntHours,
  ]);

  const forecast =
    dispatchMode === 'external_charter' ? externalForecast : ownGuildForecast;

  // Baseline Light Scout supply-per-drop for efficiency comparisons across provision tiers
  const lightScoutSupplyPerDrop = useMemo(() => {
    const ls = evaluateSquadExpeditionForecast({
      biomeId: activeBiome.id,
      squad: activeSquad,
      gearVault: state.gearVault,
      focus: effectiveFocus,
      provisionTierId: 'light_scout',
      withHazardSupplies,
      guildLevel: guildProgress.level,
      marketRiskDelta: activeMarketEventSpec.minerRiskDelta,
      skillBonuses,
      dispatchMode,
      externalGuildId,
      guildStanding: selectedCharterStanding,
    });
    return Math.max(0.01, ls.costPerExpectedDropGold);
  }, [
    activeBiome.id,
    activeSquad,
    state.gearVault,
    effectiveFocus,
    withHazardSupplies,
    guildProgress.level,
    activeMarketEventSpec.minerRiskDelta,
    skillBonuses,
    dispatchMode,
    externalGuildId,
    selectedCharterStanding,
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
  const canDispatch = dispatchMode === 'external_charter' ? canAfford : hasSquad && canAfford;
  const hasConcurrentSlot =
    state.activeExpeditions.length < guildProgress.maxConcurrentExpeditions;

  const travelPct = Math.round(
    (forecast.travelHoursRoundTrip / Math.max(1, forecast.expectedDurationHours)) * 100
  );
  const onSitePct = Math.max(0, 100 - travelPct);

  return (
    <div className="rounded-xl border border-amber-500/25 bg-[#12151C] p-5 lg:p-6 space-y-6">
      {/* 1. Raid Portal Header & Guild Capacity */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-400/15">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-400">
            <Compass className="w-4 h-4" />
            <span>
              Guild &amp; Raid Portal · {guildProgress.rankTitle} (Guild Lv {guildProgress.level})
            </span>
          </div>
          <h3 className="font-display text-2xl font-bold text-[#F3EFE6]">
            16-Biome Expedition &amp; Charter Command
          </h3>
          <p className="text-xs text-stone-400 max-w-3xl">
            Every realm carries fixed round-trip travel time and exponential logistics scaling.
            Send your own Guild Squad or charter an External Guild (2.2×–2.5× gold, standing discount
            up to -30%, 100% loot kept, zero crew injury or gear wear).
          </p>
        </div>

        <div className="rounded-xl bg-[#0B0D11] border border-amber-500/25 p-3.5 min-w-[290px] space-y-2 text-xs">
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
              Slots:{' '}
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

      {/* 2. Active Concurrent Raids & Charters */}
      {state.activeExpeditions.length > 0 && (
        <div className="rounded-xl border border-sky-500/30 bg-[#0F1722] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Active Concurrent Raids ({state.activeExpeditions.length}/
              {guildProgress.maxConcurrentExpeditions})
            </span>
            <span className="text-stone-400">
              Advances in real-time &amp; +14h on Day End · Early recall yields 0–20% non-boss haul
            </span>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.activeExpeditions.map((exp) => {
              const isExternal = exp.dispatchMode === 'external_charter';
              const charter = isExternal
                ? getExternalGuildCharterSpec(exp.externalGuildId)
                : null;
              const members = state.workers.filter((w) => exp.workerIds.includes(w.id));
              const biomeSpec = getWorldBiomeById(exp.biomeId);
              const travelHrs = exp.travelHoursRoundTrip ?? biomeSpec.travelHoursRoundTrip;
              const huntHrs = exp.onSiteDurationHours ?? Math.max(4, exp.durationHours - travelHrs);
              const outboundHrs = travelHrs * 0.5;
              const elapsedHrs = Math.max(0, Math.min(exp.durationHours, exp.durationHours - exp.hoursRemaining));
              const isReady = exp.hoursRemaining <= 0;

              const outboundPct = Math.round((outboundHrs / Math.max(1, exp.durationHours)) * 100);
              const onSitePctSpan = Math.round((huntHrs / Math.max(1, exp.durationHours)) * 100);
              const returnPctSpan = Math.max(0, 100 - outboundPct - onSitePctSpan);

              const outboundFill = Math.min(100, (elapsedHrs / Math.max(0.1, outboundHrs)) * 100);
              const onSiteElapsed = Math.max(0, elapsedHrs - outboundHrs);
              const onSiteFill = Math.min(100, (onSiteElapsed / Math.max(0.1, huntHrs)) * 100);
              const returnElapsed = Math.max(0, elapsedHrs - outboundHrs - huntHrs);
              const returnFill = Math.min(100, (returnElapsed / Math.max(0.1, outboundHrs)) * 100);

              const phaseLabel = isReady
                ? 'Ready for Collection'
                : elapsedHrs < outboundHrs
                ? 'Outbound Travel (0% Loot)'
                : elapsedHrs < outboundHrs + huntHrs
                ? 'Hunting / Mining On-Site'
                : 'Return Journey';

              return (
                <div
                  key={exp.id}
                  className={`rounded-lg border p-3 space-y-2.5 text-xs ${
                    isExternal
                      ? 'border-purple-500/35 bg-[#151221]'
                      : 'border-slate-400/20 bg-[#12151C]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <BiomeIconSvg biomeId={biomeSpec.id} tier={biomeSpec.tier} className="w-7 h-7" />
                      {isExternal && charter && (
                        <GuildCrestSvg guildId={charter.id} className="w-6 h-6" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-[#F3EFE6] truncate">{exp.biomeName}</div>
                        <div className="text-[11px] text-amber-300 capitalize font-mono truncate">
                          {exp.focus} · {exp.provisionName}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded bg-[#0B0D11] border font-mono text-[11px] shrink-0 ${
                        isReady
                          ? 'border-emerald-500/50 text-emerald-300 font-semibold'
                          : 'border-sky-500/30 text-sky-300'
                      }`}
                    >
                      {isReady ? 'Ready!' : `${exp.hoursRemaining.toFixed(1)}h left`}
                    </span>
                  </div>

                  {/* 2-Phase Travel vs On-Site Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={isReady ? 'text-emerald-300 font-semibold' : 'text-sky-200'}>
                        {phaseLabel}
                      </span>
                      <span className="text-stone-400">
                        {elapsedHrs.toFixed(1)}h / {exp.durationHours}h
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0B0D11] border border-slate-400/15 overflow-hidden flex gap-px">
                      <div
                        className="h-full bg-[#181C24] relative overflow-hidden"
                        style={{ width: `${outboundPct}%` }}
                        title="Outbound Travel Phase"
                      >
                        <div
                          className="h-full bg-sky-500 transition-all"
                          style={{ width: `${outboundFill}%` }}
                        />
                      </div>
                      <div
                        className="h-full bg-[#181C24] relative overflow-hidden"
                        style={{ width: `${onSitePctSpan}%` }}
                        title="On-Site Hunt & Mining Phase"
                      >
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all"
                          style={{ width: `${onSiteFill}%` }}
                        />
                      </div>
                      <div
                        className="h-full bg-[#181C24] relative overflow-hidden"
                        style={{ width: `${returnPctSpan}%` }}
                        title="Return Journey"
                      >
                        <div
                          className="h-full bg-sky-400 transition-all"
                          style={{ width: `${returnFill}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-stone-400">
                    <span className="truncate">
                      {isExternal && charter
                        ? `Charter: ${charter.name}`
                        : `Own Squad (${members.length}): ${members.map((m) => m.name).join(', ')}`}
                    </span>
                    <span className="text-sky-300 shrink-0 ml-2">
                      {travelHrs}h trv + {huntHrs}h site
                    </span>
                  </div>

                  {isReady ? (
                    <button
                      onClick={() => {
                        dispatch({ type: 'RESOLVE_ACTIVE_EXPEDITION', expeditionId: exp.id });
                        setSelectedReportId(null);
                      }}
                      className="w-full py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] font-semibold cursor-pointer transition-colors"
                    >
                      Collect Full Raid Haul
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        dispatch({ type: 'RECALL_ACTIVE_EXPEDITION', expeditionId: exp.id });
                        setSelectedReportId(null);
                      }}
                      className="w-full py-1.5 rounded bg-[#181C24] border border-amber-500/40 hover:bg-amber-500/15 text-amber-200 font-semibold cursor-pointer transition-colors"
                    >
                      Recall Squad Early (0–20% Haul)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. 16-Biome Atlas Selector & Encounter / Drop Inspector */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {TIER_FILTERS.map((tf) => (
              <button
                key={tf.id}
                onClick={() => setTierFilter(tf.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  tierFilter === tf.id
                    ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                    : 'bg-[#181C24] border border-slate-400/15 text-stone-300 hover:text-white'
                }`}
              >
                {tf.id !== 'all' && <BiomeTierIconSvg tier={tf.id} className="w-4 h-4" />}
                <span>{tf.label}</span>
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 max-h-[395px] overflow-y-auto pr-1">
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
                    <div className="flex items-start gap-2.5 min-w-0">
                      <BiomeIconSvg biomeId={b.id} tier={b.tier} className="w-8 h-8 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase text-amber-400 truncate">
                          Tier {b.tier} · {b.tierName}
                        </div>
                        <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                          {b.name}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0 border ${
                        locked
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      {locked ? `Req Lv ${b.requiredGuildLevel}` : `Lv ${b.requiredGuildLevel}+`}
                    </span>
                  </div>

                  {/* Travel Distance & Cost Tier Badges */}
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0B0D11] border border-sky-500/25 text-sky-300">
                      <TravelDistanceIconSvg className="w-3.5 h-3.5" />
                      {formatDurationCompact(b.travelHoursRoundTrip)} travel
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0B0D11] border border-amber-500/25 text-amber-300">
                      <SupplyCostIconSvg className="w-3.5 h-3.5" />
                      {b.biomeCostMultiplier}× scale
                    </span>
                  </div>

                  <div className="text-[11px] text-stone-400 flex items-center gap-1.5">
                    <HazardWarningIconSvg variant="hazard" className="w-3.5 h-3.5" />
                    <span className="truncate">
                      <span className="text-amber-200">{b.hazard.name}</span> · Crew Lv{' '}
                      {b.recommendedMemberLevel}+
                    </span>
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
            <div className="flex items-center gap-3">
              <BiomeIconSvg biomeId={activeBiome.id} tier={activeBiome.tier} className="w-10 h-10" />
              <div>
                <div className="text-[10px] font-mono uppercase text-amber-400">
                  Tier {activeBiome.tier} · {activeBiome.recommendedGearLabel}
                </div>
                <h4 className="font-display text-lg font-bold text-[#F3EFE6]">
                  {activeBiome.name}
                </h4>
              </div>
            </div>
            {guildProgress.level < activeBiome.requiredGuildLevel && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-300 font-mono text-[10px]">
                <Lock className="w-3 h-3" /> Guild Lv {activeBiome.requiredGuildLevel}
              </span>
            )}
          </div>

          <p className="text-stone-300 leading-relaxed">{activeBiome.flavorNote}</p>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded-lg bg-[#0B0D11] border border-sky-500/25 px-2.5 py-2 flex items-center gap-2">
              <TravelDistanceIconSvg className="w-4 h-4" />
              <div>
                <div className="text-[9px] uppercase text-stone-400">Round-Trip Travel</div>
                <div className="text-sky-300 font-semibold">
                  {formatDurationCompact(activeBiome.travelHoursRoundTrip)} (0 Loot)
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-[#0B0D11] border border-amber-500/25 px-2.5 py-2 flex items-center gap-2">
              <SupplyCostIconSvg className="w-4 h-4" />
              <div>
                <div className="text-[9px] uppercase text-stone-400">Logistics Scale</div>
                <div className="text-amber-300 font-semibold">
                  {activeBiome.biomeCostMultiplier}× Biome Cost
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-[#0B0D11] border border-amber-500/20 p-2.5 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                <HazardWarningIconSvg variant="hazard" className="w-4 h-4" />
                Hazard: {activeBiome.hazard.name}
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

          <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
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
                      {node.kind === 'boss' && (
                        <HazardWarningIconSvg variant="boss" className="w-4 h-4" />
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase ${rarityBadgeStyle(
                          node.rarity
                        )}`}
                      >
                        {node.rarity}
                      </span>
                      <span className="text-[10px] font-mono text-stone-400">
                        {node.spawnWeightPercent}% · Cyc {node.minDepthCycle}+
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {node.drops.map((d) => {
                      const dropMat = MATERIAL_BY_ID[d.itemId];
                      return (
                        <span
                          key={d.itemId}
                          title={dropMat ? `${dropMat.name} (${dropMat.rarityLabel})` : d.itemName}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#181C24] border border-slate-400/20 text-[10px] font-mono text-emerald-300"
                        >
                          {dropMat ? (
                            <MaterialIconSvg material={dropMat} className="w-5 h-5" />
                          ) : (
                            <Package className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                          )}
                          <span>
                            {d.itemName}: {d.dropChancePercent}% ({d.minQty}–{d.maxQty})
                            {dropMat && (
                              <span className="text-amber-300 ml-1">
                                · {dropMat.baseMarketCost.toLocaleString()}g
                              </span>
                            )}
                          </span>
                        </span>
                      );
                    })}
                    {(node.kind === 'mob' || node.kind === 'boss') &&
                      (MOB_GEM_DROPS[node.id] ?? []).map((lg) => {
                        const gSpec = ENCHANTMENT_GEM_BY_ID[lg.gemId];
                        if (!gSpec) return null;
                        return (
                          <span
                            key={lg.gemId}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#191224] border border-fuchsia-500/35 text-[10px] font-mono text-fuchsia-300"
                            title={formatGemBonus(lg.gemId, 1)}
                          >
                            <GemIconSvg gemId={lg.gemId} level={1} className="w-4 h-4 shrink-0" />
                            <span>
                              {gSpec.name}: {lg.dropChancePct}%
                            </span>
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

      {/* 4. Focus, Dispatch Mode (Own Guild vs External Guild Charter), Provisions & Tactical Forecast */}
      <div className="grid lg:grid-cols-12 gap-5 items-start pt-2 border-t border-slate-400/10">
        {/* Left: Focus + Force Mode + Squad/Guild Selector + Provisions */}
        <div className="lg:col-span-7 space-y-4 text-xs">
          {/* Focus Selection */}
          <div className="space-y-1.5">
            <label className="text-stone-400 font-medium block">
              1. Raid Focus (Combined Unlocks at Guild Lv 21)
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

          {/* 2. Dispatch Force Toggle: Own Guild vs External Guild Charter */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-stone-400 font-medium flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                2. Deployment Force: Own Guild Squad vs External Guild Charter
              </label>
              <span className="text-[11px] font-mono text-emerald-300">
                Both modes keep 100% of loot!
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setDispatchMode('own_guild')}
                className={`text-left rounded-lg border p-3 transition-all cursor-pointer ${
                  dispatchMode === 'own_guild'
                    ? 'border-amber-500 bg-[#1B160D]'
                    : 'border-slate-400/20 bg-[#181C24] hover:border-amber-500/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F3EFE6] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-400" />
                    Own Guild Squad
                  </span>
                  <span className="font-mono text-[11px] text-amber-300">
                    {ownGuildForecast.totalGoldCost.toLocaleString()}g
                  </span>
                </div>
                <div className="text-[10px] text-stone-400 mt-1">
                  Standard wages + supplies · Crew XP · Injury &amp; gear durability risk
                </div>
              </button>

              <button
                onClick={() => setDispatchMode('external_charter')}
                className={`text-left rounded-lg border p-3 transition-all cursor-pointer ${
                  dispatchMode === 'external_charter'
                    ? 'border-purple-500 bg-[#191326]'
                    : 'border-slate-400/20 bg-[#181C24] hover:border-purple-500/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F3EFE6] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-purple-400" />
                    External Guild Charter
                  </span>
                  <span className="font-mono text-[11px] text-purple-300">
                    {externalForecast.totalGoldCost.toLocaleString()}g
                  </span>
                </div>
                <div className="text-[10px] text-stone-400 mt-1">
                  2.2×–2.5× gold (-{externalForecast.standingDiscountPct}% standing) · 0% Injury · 0 Gear Wear · 100% Loot
                </div>
              </button>
            </div>

            {/* Own Guild Roster OR External Guild Faction Picker */}
            {dispatchMode === 'own_guild' ? (
              eligibleRoster.length === 0 ? (
                <div className="rounded-lg bg-[#181C24] p-3 text-stone-400">
                  No Miners or Hunters hired yet. Hire crew in Staff &amp; Guilds or switch to an{' '}
                  <button
                    onClick={() => setDispatchMode('external_charter')}
                    className="text-purple-300 underline cursor-pointer"
                  >
                    External Guild Charter
                  </button>
                  .
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
                    <span>
                      Selected Crew ({activeSquad.length}/{guildProgress.maxPartySize} Slots)
                    </span>
                    <span>Rookie (1×) · Seasoned (2.2×) · Veteran (4.5×) · Master (9×)</span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {eligibleRoster.map((w) => {
                      const isBusy = busyWorkerIds.has(w.id);
                      const injuredDays = w.injuredDaysLeft ?? 0;
                      const isSelected = activeSquad.some((m) => m.id === w.id);
                      const rank = getEmployeeRank(w.level);
                      const diag = ownGuildForecast.memberDiagnostics.find(
                        (d) => d.workerId === w.id
                      );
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
                                  dispatch({
                                    type: 'HEAL_WORKER',
                                    workerId: w.id,
                                    costGold: healCost,
                                  });
                                }}
                                disabled={state.gold < healCost}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 hover:bg-rose-500/30 disabled:opacity-40 text-[10px] font-mono cursor-pointer"
                              >
                                <HeartPulse className="w-3 h-3" /> Injured {injuredDays}d · Heal{' '}
                                {healCost}g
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
                </div>
              )
            ) : (
              <div className="grid sm:grid-cols-2 gap-2">
                {EXTERNAL_GUILD_CHARTERS.map((g) => {
                  const standing = state.guildStandings[g.id] ?? 0;
                  const discountPct = getExternalGuildStandingDiscountPct(standing);
                  const active = g.id === externalGuildId;
                  return (
                    <button
                      key={g.id}
                      onClick={() => setExternalGuildId(g.id)}
                      className={`text-left rounded-lg border p-2.5 space-y-1.5 transition-all cursor-pointer ${
                        active
                          ? 'border-purple-400 bg-[#1D152E]'
                          : 'border-slate-400/20 bg-[#181C24] hover:border-purple-400/45'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <GuildCrestSvg guildId={g.id} className="w-7 h-7" />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#F3EFE6] truncate">{g.name}</div>
                            <div className="text-[10px] font-mono text-purple-300">
                              {g.shortTag} · {g.charterCostMultiplier.toFixed(2)}× Rate
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <div className="text-[10px] text-amber-300">Rep {standing}</div>
                          <div className="text-[10px] text-emerald-300">-{discountPct}% Fee</div>
                        </div>
                      </div>
                      <p className="text-[10px] text-stone-400 leading-snug">{g.specialtySummary}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Provision Tiers (Time-on-Site vs Supply Efficiency) + Hazard Counter-Supplies */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-stone-400 font-medium block">
                3. Provision Tier &amp; Time-on-Site Efficiency Trade-Off
              </label>
              <span className="text-[10px] font-mono text-sky-300">
                1 Grand Siege = 12× Scout cycles in 1 trip (saves {activeBiome.travelHoursRoundTrip * 11}h travel!)
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {PROVISION_TIERS.map((p) => {
                const active = p.id === provisionTierId;
                const tierPreview = evaluateSquadExpeditionForecast({
                  biomeId: activeBiome.id,
                  squad: activeSquad,
                  gearVault: state.gearVault,
                  focus: effectiveFocus,
                  provisionTierId: p.id,
                  withHazardSupplies,
                  guildLevel: guildProgress.level,
                  marketRiskDelta: activeMarketEventSpec.minerRiskDelta,
                  skillBonuses,
                  dispatchMode,
                  externalGuildId,
                  guildStanding: selectedCharterStanding,
                });
                const supplyRatio = Number(
                  (tierPreview.costPerExpectedDropGold / lightScoutSupplyPerDrop).toFixed(2)
                );
                const trvPct = Math.round(
                  (tierPreview.travelHoursRoundTrip /
                    Math.max(1, tierPreview.expectedDurationHours)) *
                    100
                );
                const equivalentScouts = p.cyclesCount / 4;
                const travelHoursSaved = Math.max(
                  0,
                  (equivalentScouts - 1) * activeBiome.travelHoursRoundTrip
                );

                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setProvisionTierId(p.id);
                      setCustomHuntHours(p.durationHours);
                    }}
                    className={`text-left rounded-lg border p-2.5 space-y-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-500 bg-[#1B160D]'
                        : 'border-slate-400/20 bg-[#181C24] hover:border-amber-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-[#F3EFE6] truncate">{p.name}</span>
                      <span className="font-mono text-[11px] text-amber-300 shrink-0">
                        {tierPreview.totalGoldCost.toLocaleString()}g
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-sky-300">
                        {tierPreview.travelHoursRoundTrip}h trv + {p.durationHours}h site ={' '}
                        {tierPreview.expectedDurationHours}h
                      </span>
                      <span className="text-emerald-300">{p.cyclesCount} cyc</span>
                    </div>

                    {/* Travel vs On-Site Share Bar */}
                    <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden flex">
                      <div
                        className="h-full bg-sky-500/80"
                        style={{ width: `${trvPct}%` }}
                        title="Round-trip travel (0 loot)"
                      />
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${Math.max(0, 100 - trvPct)}%` }}
                        title="On-site hunt/mine cycles"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span
                        className={
                          supplyRatio > 1.2 ? 'text-amber-300' : 'text-stone-300'
                        }
                      >
                        Supply/Drop: {supplyRatio.toFixed(2)}×
                      </span>
                      <span className="text-stone-400">
                        {travelHoursSaved > 0
                          ? `Saves ${travelHoursSaved}h travel`
                          : p.canReachBosses
                          ? 'Bosses Open'
                          : 'No Bosses'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Hunt Duration Control */}
            <div className="rounded-lg border border-sky-500/25 bg-[#141821] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#F3EFE6] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-300" />
                  Custom Hunt Duration (On-Site Hours)
                </span>
                <span className="font-mono text-[11px] text-amber-300">
                  {forecast.onSiteDurationHours}h on-site ({forecast.totalCycles} cycles) +{' '}
                  {forecast.travelHoursRoundTrip}h travel = {forecast.expectedDurationHours}h total
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {HUNT_DURATION_PRESETS.map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setCustomHuntHours(hrs)}
                    className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer transition-colors ${
                      customHuntHours === hrs
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200 font-semibold'
                        : 'border-slate-400/20 bg-[#0B0D11] text-stone-300 hover:border-sky-400/50'
                    }`}
                  >
                    {hrs}h
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] text-stone-400 shrink-0">2h</span>
                <input
                  type="range"
                  min={2}
                  max={72}
                  step={1}
                  value={customHuntHours}
                  onChange={(e) => setCustomHuntHours(Number(e.target.value))}
                  aria-label="Custom hunt duration in hours"
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <span className="font-mono text-[10px] text-stone-400 shrink-0">72h</span>
              </div>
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
                  <div className="font-semibold text-[#F3EFE6] flex items-center gap-1.5">
                    <HazardWarningIconSvg variant="hazard" className="w-4 h-4" />
                    <span>Pack {activeBiome.hazard.consumableName}</span>
                  </div>
                  <div className="text-[11px] text-stone-400">
                    Mitigates {activeBiome.hazard.name} (-
                    {activeBiome.hazard.unmitigatedFailurePenaltyPct}% Fail / -
                    {activeBiome.hazard.unmitigatedInjuryPenaltyPct}% Injury risk)
                  </div>
                </div>
              </div>
              <span className="font-mono text-amber-300 font-semibold">
                {withHazardSupplies
                  ? `+${forecast.hazardSupplyGold.toLocaleString()}g`
                  : '0g (Risky)'}
              </span>
            </label>
          </div>
        </div>

        {/* Right: Side-by-Side Comparison + Travel/Site Timeline + Live Tactical Forecast */}
        <div className="lg:col-span-5 space-y-3.5 text-xs">
          {/* Side-by-Side Mode Comparison */}
          <div className="rounded-xl border border-slate-400/20 bg-[#181C24] p-3.5 space-y-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400 flex items-center justify-between">
              <span>Own Squad vs External Charter Comparison</span>
              <span className="text-emerald-300">0% Material Cut</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div
                className={`rounded-lg border p-2.5 space-y-1 ${
                  dispatchMode === 'own_guild'
                    ? 'border-amber-500/60 bg-[#1B160D]'
                    : 'border-slate-400/15 bg-[#0B0D11] opacity-80'
                }`}
              >
                <div className="font-semibold text-amber-300 flex items-center justify-between">
                  <span>Own Guild</span>
                  <span className="font-mono">
                    {ownGuildForecast.totalGoldCost.toLocaleString()}g
                  </span>
                </div>
                <div className="font-mono text-[10px] text-stone-300">
                  Fail {ownGuildForecast.failureRiskPercent}% · Inj {ownGuildForecast.injuryRiskPercent}%
                </div>
                <div className="font-mono text-[10px] text-stone-400">
                  Gear Wear + Crew XP · 100% Loot
                </div>
              </div>

              <div
                className={`rounded-lg border p-2.5 space-y-1 ${
                  dispatchMode === 'external_charter'
                    ? 'border-purple-400/70 bg-[#191326]'
                    : 'border-slate-400/15 bg-[#0B0D11] opacity-80'
                }`}
              >
                <div className="font-semibold text-purple-300 flex items-center justify-between">
                  <span className="truncate">{externalForecast.externalGuildName}</span>
                  <span className="font-mono">
                    {externalForecast.totalGoldCost.toLocaleString()}g
                  </span>
                </div>
                <div className="font-mono text-[10px] text-emerald-300">
                  Fail {externalForecast.failureRiskPercent}% · 0% Injury
                </div>
                <div className="font-mono text-[10px] text-stone-300">
                  0 Gear Wear · 100% Loot Kept
                </div>
              </div>
            </div>
          </div>

          {/* Pre-Departure Forecast Card */}
          <div className="rounded-xl border border-slate-400/20 bg-[#181C24] p-4 space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-400/15 pb-2">
              <span className="font-mono uppercase tracking-wider text-amber-400 font-semibold">
                {dispatchMode === 'external_charter'
                  ? 'External Charter Forecast'
                  : 'Squad Tactical Forecast'}
              </span>
              <span className="font-mono text-stone-300">
                {forecast.expectedDurationHours}h ({forecast.totalCycles} Cycles)
              </span>
            </div>

            {/* Travel Time vs On-Site Hunt Timeline Bar */}
            <div className="rounded-lg bg-[#0B0D11] border border-slate-400/15 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-sky-300 flex items-center gap-1">
                  <TravelDistanceIconSvg className="w-3.5 h-3.5" />
                  Travel {forecast.travelHoursRoundTrip}h ({forecast.travelHoursRoundTrip / 2}h each way · 0 loot)
                </span>
                <span className="text-amber-300">
                  On-Site {forecast.onSiteDurationHours}h ({forecast.totalCycles} cyc)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#181C24] overflow-hidden flex">
                <div
                  className="h-full bg-sky-500/80"
                  style={{ width: `${Math.round(travelPct / 2)}%` }}
                  title="Outbound travel"
                />
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                  style={{ width: `${onSitePct}%` }}
                  title="On-site hunt & mining cycles"
                />
                <div
                  className="h-full bg-sky-500/80"
                  style={{ width: `${Math.max(0, 100 - Math.round(travelPct / 2) - onSitePct)}%` }}
                  title="Return travel"
                />
              </div>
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
                <div className="text-[10px] text-stone-400">Crew Injury</div>
                <div
                  className={`font-mono text-base font-bold ${
                    forecast.injuryRiskPercent === 0
                      ? 'text-emerald-300'
                      : forecast.injuryRiskPercent >= 45
                      ? 'text-rose-300'
                      : 'text-sky-300'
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
              {dispatchMode === 'own_guild' ? (
                <>
                  <div className="flex justify-between text-stone-300">
                    <span>Travel Logistics + Provisions</span>
                    <span>
                      {forecast.travelLogisticsGold.toLocaleString()}g +{' '}
                      {forecast.provisionGold.toLocaleString()}g
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-400">
                    <span>Wages + Hazard Counter-Supplies</span>
                    <span>
                      {forecast.squadWageGold.toLocaleString()}g +{' '}
                      {forecast.hazardSupplyGold.toLocaleString()}g
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between text-stone-300">
                    <span>
                      Charter ({forecast.charterMultiplier.toFixed(2)}× of{' '}
                      {forecast.ownGuildEquivalentGold.toLocaleString()}g base)
                    </span>
                    <span>{forecast.charterRawGold.toLocaleString()}g</span>
                  </div>
                  <div className="flex justify-between text-purple-300">
                    <span>
                      Standing Discount (-{forecast.standingDiscountPct}% · Rep{' '}
                      {selectedCharterStanding})
                    </span>
                    <span>-{forecast.charterDiscountGold.toLocaleString()}g</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-emerald-300">
                <span>Estimated Haul Value (100% Kept)</span>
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
                  Harvest Purity Odds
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
              {dispatchMode === 'external_charter' && (
                <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/35 text-purple-200">
                  0% Injury · 0 Gear Wear · 100% Loot
                </span>
              )}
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
                  {dispatchMode === 'external_charter'
                    ? `Charter Guard -${forecast.vanguardProtectionBonusPct}% Fail`
                    : `Vanguard Cover -${forecast.vanguardProtectionBonusPct}% Injury`}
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

            {dispatchMode === 'own_guild' && !hasSquad && (
              <div className="rounded-lg border border-slate-400/20 bg-[#0B0D11] p-2.5 text-stone-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Select at least 1 uninjured available crew member or charter an External Guild.</span>
              </div>
            )}

            {!canAfford && (
              <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-rose-200 font-mono text-[11px]">
                Insufficient treasury: need {forecast.totalGoldCost.toLocaleString()}g (have{' '}
                {state.gold.toLocaleString()}g).
              </div>
            )}

            <div className="pt-1 space-y-1.5">
              <button
                disabled={!canDispatch || !hasConcurrentSlot}
                onClick={() => {
                  dispatch({
                    type: 'DISPATCH_SQUAD_EXPEDITION',
                    biomeId: activeBiome.id,
                    workerIds:
                      dispatchMode === 'external_charter' ? [] : activeSquad.map((w) => w.id),
                    focus: effectiveFocus,
                    dispatchMode,
                    externalGuildId:
                      dispatchMode === 'external_charter' ? externalGuildId : undefined,
                    provisionTierId,
                    withHazardSupplies,
                    totalGoldCost: forecast.totalGoldCost,
                    onSiteDurationHours: forecast.onSiteDurationHours,
                    durationHours: forecast.expectedDurationHours,
                    resolveImmediately: false,
                  });
                }}
                className={`w-full py-2.5 px-3 rounded-lg disabled:opacity-40 font-semibold cursor-pointer transition-colors ${
                  dispatchMode === 'external_charter'
                    ? 'bg-purple-500 hover:bg-purple-400 text-[#0B0D11]'
                    : 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11]'
                }`}
              >
                {!hasConcurrentSlot
                  ? `All Raid Slots Full (${state.activeExpeditions.length}/${guildProgress.maxConcurrentExpeditions})`
                  : dispatchMode === 'external_charter'
                  ? `Launch External Charter (${forecast.totalGoldCost.toLocaleString()}g · ${forecast.expectedDurationHours}h)`
                  : `Launch Guild Raid (${forecast.totalGoldCost.toLocaleString()}g · ${forecast.expectedDurationHours}h)`}
              </button>
              <div className="text-[10px] font-mono text-stone-400 text-center">
                Concurrent Slots: {state.activeExpeditions.length}/
                {guildProgress.maxConcurrentExpeditions} · Advances in real-time &amp; +14h per Day End
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Chronological Cycle-by-Cycle Expedition Report & Log */}
      {activeReport && (
        <div className="rounded-xl border border-amber-500/30 bg-[#0B0D11] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-400/15">
            <div className="flex items-center gap-2.5">
              {activeReport.dispatchMode === 'external_charter' && activeReport.externalGuildId ? (
                <GuildCrestSvg guildId={activeReport.externalGuildId} className="w-7 h-7" />
              ) : activeReport.outcomeTier === 'critical_failure' ? (
                <Skull className="w-5 h-5 text-rose-400" />
              ) : activeReport.outcomeTier === 'triumphant' ? (
                <Award className="w-5 h-5 text-emerald-400" />
              ) : (
                <ScrollText className="w-5 h-5 text-amber-400" />
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-bold text-[#F3EFE6]">
                    {activeReport.biomeName} (Tier {activeReport.tier})
                  </span>
                  {activeReport.dispatchMode === 'external_charter' &&
                    activeReport.externalGuildName && (
                      <span className="px-2 py-0.5 rounded border border-purple-500/40 bg-purple-500/15 text-[10px] font-mono text-purple-200">
                        Charter: {activeReport.externalGuildName}
                      </span>
                    )}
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
                  {activeReport.travelHoursRoundTrip !== undefined
                    ? `${activeReport.travelHoursRoundTrip}h travel + ${activeReport.onSiteDurationHours ?? 0}h site`
                    : `${activeReport.durationHoursSpent}h`}
                  )
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="text-stone-300">
                Spent:{' '}
                <strong className="text-rose-300">
                  {activeReport.totalGoldSpent.toLocaleString()}g
                </strong>
              </span>
              <span className="text-stone-300">
                Haul Value:{' '}
                <strong className="text-emerald-300">
                  ~{activeReport.estimatedLootValueGold.toLocaleString()}g
                </strong>
              </span>
              <span
                className={
                  activeReport.netProfitGold >= 0
                    ? 'text-emerald-300 font-bold'
                    : 'text-rose-300 font-bold'
                }
              >
                Net:{' '}
                {activeReport.netProfitGold >= 0
                  ? `+${activeReport.netProfitGold.toLocaleString()}g`
                  : `${activeReport.netProfitGold.toLocaleString()}g`}
              </span>
            </div>
          </div>

          <p className="text-xs text-stone-200">{activeReport.summary}</p>

          {/* Metrics & Injuries */}
          <div className="flex flex-wrap gap-2 text-[11px] font-mono">
            <span className="px-2.5 py-1 rounded bg-[#181C24] text-amber-300">
              +{activeReport.guildXpGained} Guild XP
            </span>
            {activeReport.dispatchMode === 'external_charter' ? (
              <span className="px-2.5 py-1 rounded bg-purple-500/15 border border-purple-500/35 text-purple-200">
                0% Injury · 0 Gear Wear · 100% Loot Kept
              </span>
            ) : (
              <>
                <span className="px-2.5 py-1 rounded bg-[#181C24] text-sky-300">
                  +{activeReport.workerXpGained} Squad XP
                </span>
                <span className="px-2.5 py-1 rounded bg-[#181C24] text-stone-300">
                  -{activeReport.durabilityLost} Gear Durability
                </span>
              </>
            )}
            {activeReport.leveledUpWorkerNames.length > 0 && (
              <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                Level Up: {activeReport.leveledUpWorkerNames.join(', ')}!
              </span>
            )}
            {activeReport.injuredWorkers.length > 0 && (
              <span className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300">
                Injured:{' '}
                {activeReport.injuredWorkers
                  .map((i) => `${i.workerName} (${i.daysLeft}d)`)
                  .join(', ')}
              </span>
            )}
          </div>

          {/* Total Rolled Loot & Rare Enchantment Gems */}
          {(activeReport.totalLoot.length > 0 || (activeReport.totalGems?.length ?? 0) > 0) && (
            <div className="rounded-lg bg-[#12151C] border border-emerald-500/20 p-3 space-y-2">
              {activeReport.totalLoot.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase text-emerald-300 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> Recovered Materials Deposited to Silo (100% Kept)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeReport.totalLoot.map((item, idx) => {
                      const lootMat = MATERIAL_BY_ID[item.materialId];
                      return (
                        <span
                          key={`${item.materialId}_${idx}`}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#181C24] border border-slate-400/20 text-[11px] font-mono text-stone-200"
                        >
                          {lootMat && (
                            <MaterialIconSvg material={lootMat} className="w-5 h-5" />
                          )}
                          <span>
                            {item.qty}× {item.name} ({item.purity})
                          </span>
                        </span>
                      );
                    })}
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
