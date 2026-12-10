import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FlaskConical,
  Hammer,
  LayoutGrid,
  Lock,
  ScrollText,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { EquipmentSvg } from '../components/EquipmentSvg';
import { ResearchTechTree } from '../components/ResearchTechTree';
import { SkillsTechTree } from '../components/SkillsTechTree';
import {
  checkBlueprintResearchPrereqs,
  computeScaledBlueprintResearchCost,
  useGameState,
} from '../context/GameStateContext';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES } from '../data/blueprints';
import { getMaxGemSlotsForTier } from '../data/enchantmentGems';
import { EQUIPMENT_SETS } from '../data/materials';
import type { Blueprint, BlueprintTier, EquipmentTypeId } from '../types/wiki';
import { getSlotSocketBadge, isSpecializedSocket } from '../utils/forgeSimulator';

interface BlueprintsViewProps {
  onSendToSimulator: (blueprint: Blueprint) => void;
  initialBlueprintId?: string | null;
}

const TIER_FILTERS: ('All' | BlueprintTier)[] = [
  'All',
  'Starter',
  'Apprentice',
  'Journeyman',
  'Veteran',
  'Master',
  'Mythic',
];

const PAGE_SIZE = 24;

export function BlueprintsView({
  onSendToSimulator,
  initialBlueprintId,
}: BlueprintsViewProps) {
  const {
    state,
    synergies,
    skillBonuses,
    maxResearchQueueSlots,
    dailyResearchEffortPerDay,
    dailyWageTotal,
    dailyHearthUpkeep,
    startResearch,
    cancelResearch,
    advanceDay,
  } = useGameState();
  const [viewMode, setViewMode] = useState<'tree' | 'catalog' | 'skills'>(() =>
    initialBlueprintId ? 'catalog' : 'tree'
  );
  const [selectedType, setSelectedType] = useState<'all' | EquipmentTypeId>('all');
  const [tierFilter, setTierFilter] = useState<'All' | BlueprintTier>('All');
  const [onlySets, setOnlySets] = useState(false);
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [researchFeedback, setResearchFeedback] = useState<string | null>(null);

  const initialBp =
    ALL_BLUEPRINTS.find((b) => b.id === initialBlueprintId) ??
    ALL_BLUEPRINTS.find((b) => b.typeId === 'spears') ??
    ALL_BLUEPRINTS[0];

  const [selectedBlueprint, setSelectedBlueprint] = useState<Blueprint>(initialBp);

  useEffect(() => {
    if (initialBlueprintId) {
      const found = ALL_BLUEPRINTS.find((b) => b.id === initialBlueprintId);
      if (found) {
        setViewMode('catalog');
        setSelectedBlueprint(found);
        setSelectedType(found.typeId);
        setTierFilter('All');
        setPage(1);
        setResearchFeedback(null);
      }
    }
  }, [initialBlueprintId]);

  const unlockedIdSet = useMemo(
    () => new Set(state.unlockedBlueprintIds),
    [state.unlockedBlueprintIds]
  );

  const countsByType = useMemo(() => {
    const map: Record<string, number> = {};
    ALL_BLUEPRINTS.forEach((b) => {
      map[b.typeId] = (map[b.typeId] ?? 0) + 1;
    });
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_BLUEPRINTS.filter((b) => {
      if (selectedType !== 'all' && b.typeId !== selectedType) return false;
      if (tierFilter !== 'All' && b.tier !== tierFilter) return false;
      if (onlySets && !b.setId) return false;
      if (onlyUnlocked && !unlockedIdSet.has(b.id)) return false;
      if (q) {
        return (
          b.name.toLowerCase().includes(q) ||
          b.typeName.toLowerCase().includes(q) ||
          b.silhouette.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [selectedType, tierFilter, onlySets, onlyUnlocked, unlockedIdSet, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeSet = selectedBlueprint.setId
    ? EQUIPMENT_SETS.find((s) => s.id === selectedBlueprint.setId) ?? null
    : null;

  const scaledResearchCost = computeScaledBlueprintResearchCost(
    selectedBlueprint,
    state,
    synergies,
    skillBonuses
  );
  const adjustedResearchGold = scaledResearchCost.goldCost;
  const effRequiredEffort = scaledResearchCost.requiredEffort;
  const estimatedResearchDays = selectedBlueprint.isStarter
    ? 0
    : Math.max(1, Math.ceil(effRequiredEffort / dailyResearchEffortPerDay));

  const isSelectedUnlocked = unlockedIdSet.has(selectedBlueprint.id);
  const isActivelyResearching = state.activeResearch?.blueprintId === selectedBlueprint.id;
  const isQueuedForResearch = state.researchQueue.some((q) => q.blueprintId === selectedBlueprint.id);
  const queueFull = Boolean(state.activeResearch && state.researchQueue.length >= maxResearchQueueSlots);
  const prereqStatus = checkBlueprintResearchPrereqs(selectedBlueprint, state);
  const prereqName = selectedBlueprint.researchCost.prerequisiteName;
  const prereqMet = prereqStatus.ok;

  const handleResearchStart = () => {
    if (isSelectedUnlocked) return;
    const res = startResearch(selectedBlueprint.id);
    setResearchFeedback(res.message);
  };

  const activePct = state.activeResearch
    ? Math.min(100, Math.round((state.activeResearch.accumulatedEffort / state.activeResearch.requiredEffort) * 100))
    : 0;

  return (
    <div className="space-y-6">
      {/* Medieval Drafting Ledger Header (Zero photo assets) */}
      <section className="rounded-xl border border-amber-500/20 bg-[#12151C] p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-400">
            <ScrollText className="w-4 h-4" />
            <span>
              {EQUIPMENT_TYPES.length} Craftable Types · {ALL_BLUEPRINTS.length.toLocaleString()}{' '}
              Total · {state.unlockedBlueprintIds.length} Unlocked ·{' '}
              <span className="text-fuchsia-300 tabular-nums">{state.xp.researchPoints} SP</span>
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F3EFE6]">
            The Royal Blueprint Registry
          </h1>
          <p className="text-sm leading-relaxed text-stone-300">
            Each hand-crafted pattern has distinct slot sockets, stat ceilings, and Max Quality caps.
            Research progresses day-by-day using your{' '}
            <strong className="text-amber-300 font-mono">{dailyResearchEffortPerDay} Effort/Day</strong>{' '}
            (quiet Drafting Desks, hired Blacksmiths, and Crimson Arcanum standing) once experience, Skill Points (SP), and parent mastery prerequisites are met.
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-400/20 bg-[#0D1017] p-1">
            <button
              onClick={() => setViewMode('tree')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'tree'
                  ? 'bg-sky-500 text-[#0B0D11]'
                  : 'text-stone-300 hover:text-stone-100'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Blueprint Tech Tree</span>
            </button>
            <button
              onClick={() => setViewMode('skills')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'skills'
                  ? 'bg-fuchsia-400 text-[#0B0D11]'
                  : 'text-stone-300 hover:text-stone-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Skill Tree (88 Nodes)</span>
            </button>
            <button
              onClick={() => setViewMode('catalog')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'catalog'
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'text-stone-300 hover:text-stone-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Full Catalog ({ALL_BLUEPRINTS.length})</span>
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            {(
              [
                { typeId: 'daggers', name: 'Abyssal Shadowfang', silhouette: 'Shadowfang' },
                { typeId: 'shortswords', name: 'Sovereign Gladius', silhouette: 'Gladius' },
                { typeId: 'longswords', name: 'Celestial Flamberge', silhouette: 'Flamberge' },
                { typeId: 'pickaxes', name: 'Astral Vein-Breaker', silhouette: 'Mattock' },
                { typeId: 'greatswords', name: 'Abyss-Reaver Odachi', silhouette: 'Odachi' },
              ] as const
            ).map((item, idx) => (
              <EquipmentSvg
                key={`${item.typeId}-${idx}`}
                typeId={item.typeId}
                name={item.name}
                silhouette={item.silhouette}
                tier="Mythic"
                className="w-12 h-12"
              />
            ))}
          </div>
        </div>
      </section>

      {viewMode === 'tree' ? (
        <ResearchTechTree
          initialTypeId={selectedType === 'all' ? 'longswords' : selectedType}
          onSendToForge={onSendToSimulator}
        />
      ) : viewMode === 'skills' ? (
        <SkillsTechTree />
      ) : (
        <>
          {/* Active Time-Based Research Queue Bar */}
          <section className="rounded-xl border border-sky-500/25 bg-[#12151C] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider text-sky-300 font-semibold">
                  <Clock className="w-3.5 h-3.5" />
                  Active Research Bench (Day {state.day})
                </span>
                <span className="text-stone-500">·</span>
                <span className="font-mono text-amber-300">
                  +{dailyResearchEffortPerDay} Effort/Day
                </span>
                <span className="text-stone-400">
                  (Desk Focus {synergies.researchBonusPct >= 0 ? `+${synergies.researchBonusPct}%` : `${synergies.researchBonusPct}%`} · {state.workers.filter((w) => w.role === 'blacksmith').length} Blacksmiths)
                </span>
              </div>

              {state.activeResearch ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[#F3EFE6] truncate">
                      Researching: {state.activeResearch.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-sky-300">
                        {state.activeResearch.accumulatedEffort} / {state.activeResearch.requiredEffort} Effort ({activePct}%)
                      </span>
                      <button
                        onClick={() => cancelResearch(state.activeResearch!.blueprintId)}
                        className="p-1 rounded bg-[#181C24] text-stone-400 hover:text-rose-300 cursor-pointer"
                        title="Cancel & refund 50%"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#0B0D11] overflow-hidden border border-slate-400/15">
                    <div
                      className="h-full bg-sky-400 transition-all"
                      style={{ width: `${activePct}%` }}
                    />
                  </div>
                  {state.researchQueue.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-stone-400">
                      <span>Queued ({state.researchQueue.length}/{maxResearchQueueSlots}):</span>
                      {state.researchQueue.map((q) => (
                        <span
                          key={q.blueprintId}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#181C24] border border-slate-400/15 text-stone-200"
                        >
                          <span>{q.name}</span>
                          <button
                            onClick={() => cancelResearch(q.blueprintId)}
                            className="text-stone-400 hover:text-rose-300 cursor-pointer"
                            title="Remove from queue"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-stone-400">
                  No blueprint currently in study. Select any locked blueprint on the right to start daily research instead of skipping time.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
              <button
                onClick={() => {
                  advanceDay();
                  setResearchFeedback(
                    `Advanced to Day ${state.day + 1}: settled ${dailyWageTotal}g wages + ${dailyHearthUpkeep.goldCost}g hearth upkeep and applied +${dailyResearchEffortPerDay} research effort.`
                  );
                }}
                className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0D11] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Advance 1 Day (+{dailyResearchEffortPerDay} Effort &amp; Settle Ledger)
              </button>
              <span className="text-[11px] font-mono text-stone-400">
                Daily Upkeep: {dailyWageTotal}g wages + ~{dailyHearthUpkeep.goldCost}g hearth
              </span>
            </div>
          </section>

          {/* Main 3-Column Browser */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: 20 Equipment Types Sidebar */}
        <aside className="lg:col-span-3 rounded-xl border border-amber-500/15 bg-[#12151C] p-4 space-y-3">
          <div className="flex items-center justify-between px-2">
            <span className="text-xs font-semibold text-stone-300">
              Equipment Types ({EQUIPMENT_TYPES.length})
            </span>
            <span className="text-xs font-mono tabular-nums text-amber-400">
              {ALL_BLUEPRINTS.length}
            </span>
          </div>
          <div className="space-y-1 max-h-[580px] overflow-y-auto pr-1">
            <button
              onClick={() => {
                setSelectedType('all');
                setPage(1);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                selectedType === 'all'
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                  : 'text-stone-300 hover:bg-[#181C24]'
              }`}
            >
              <span className="truncate">All {EQUIPMENT_TYPES.length} Types</span>
              <span className="font-mono tabular-nums text-stone-400">
                {ALL_BLUEPRINTS.length}
              </span>
            </button>
            {EQUIPMENT_TYPES.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setSelectedType(t.id);
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  selectedType === t.id
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                    : 'text-stone-300 hover:bg-[#181C24]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <EquipmentSvg typeId={t.id} className="w-6 h-6 shrink-0" />
                  <span className="truncate">{t.name}</span>
                </div>
                <span className="font-mono tabular-nums text-stone-400 shrink-0">
                  {countsByType[t.id] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* Center: Filter Bar & High-Density Icon-Backed Table */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={`Search ${ALL_BLUEPRINTS.length.toLocaleString()} blueprints (e.g. Spear, Orb, Hammer, Claymore)...`}
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {TIER_FILTERS.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setTierFilter(t);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === t
                      ? 'bg-amber-500 text-[#0B0D11]'
                      : 'bg-[#181C24] text-stone-300 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
              <button
                onClick={() => {
                  setOnlyUnlocked((prev) => !prev);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  onlyUnlocked
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-[#181C24] text-stone-300 hover:text-white'
                }`}
              >
                Unlocked ({state.unlockedBlueprintIds.length})
              </button>
              <button
                onClick={() => {
                  setOnlySets((prev) => !prev);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-auto ${
                  onlySets
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-[#181C24] text-stone-300 hover:text-white'
                }`}
              >
                Set Pieces Only
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-amber-500/15 bg-[#181C24] text-xs text-stone-400">
              <span>
                Showing <strong className="text-stone-200 font-mono tabular-nums">{filtered.length}</strong> blueprints
              </span>
              <span className="font-mono tabular-nums">
                Page {safePage} / {totalPages}
              </span>
            </div>

            {pageItems.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm text-stone-300">No blueprints match your current filters.</p>
                <button
                  onClick={() => {
                    setSelectedType('all');
                    setTierFilter('All');
                    setOnlySets(false);
                    setOnlyUnlocked(false);
                    setSearch('');
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#181C24] text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-400/10 max-h-[540px] overflow-y-auto">
                {pageItems.map((bp) => {
                  const active = bp.id === selectedBlueprint.id;
                  const unlocked = unlockedIdSet.has(bp.id);
                  return (
                    <button
                      key={bp.id}
                      onClick={() => {
                        setSelectedBlueprint(bp);
                        setResearchFeedback(null);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active ? 'bg-amber-500/10' : 'hover:bg-[#181C24]/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <EquipmentSvg
                          typeId={bp.typeId}
                          name={bp.name}
                          silhouette={bp.silhouette}
                          tier={bp.tier}
                          className="w-12 h-12 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium text-[#F3EFE6] truncate">
                              {bp.name}
                            </span>
                            {unlocked ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Lock className="w-3 h-3 text-stone-500 shrink-0" />
                            )}
                          </div>
                          <div className="text-xs text-stone-400 flex items-center gap-1.5 mt-0.5 truncate">
                            <span>{bp.typeName}</span>
                            <span aria-hidden="true">·</span>
                            <span className={bp.isStarter ? 'text-emerald-400' : ''}>{bp.tier}</span>
                            {bp.setId && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-400">Set</span>
                              </>
                            )}
                            {getMaxGemSlotsForTier(bp.tier) > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-fuchsia-300 font-mono">
                                  {getMaxGemSlotsForTier(bp.tier)} Gem Slots
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono tabular-nums text-stone-200">
                          Diff {bp.difficulty} · Max{' '}
                          {bp.maxQualityClass === 'Mysterious' ? 'Mythic' : bp.maxQualityClass}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-stone-400">
                          Cap {bp.statCeilings.primaryStatMax} · {bp.maxMaterialSlots} slots
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between px-4 py-2.5 border-t border-amber-500/15 bg-[#181C24]">
              <button
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs text-stone-300 disabled:opacity-40 hover:bg-[#222733] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs text-stone-300 disabled:opacity-40 hover:bg-[#222733] cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Blueprint Inspector Panel */}
        <aside className="lg:col-span-4 rounded-xl border border-amber-500/20 bg-[#12151C] p-6 space-y-5 sticky top-20">
          <div className="flex items-start gap-4">
            <EquipmentSvg
              typeId={selectedBlueprint.typeId}
              name={selectedBlueprint.name}
              silhouette={selectedBlueprint.silhouette}
              tier={selectedBlueprint.tier}
              className="w-20 h-20 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
                <span>
                  {selectedBlueprint.typeName} · {selectedBlueprint.tier}
                </span>
                {isSelectedUnlocked ? (
                  <span className="text-emerald-400">· Unlocked</span>
                ) : (
                  <span className="text-stone-400">· Locked</span>
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-[#F3EFE6] leading-snug">
                {selectedBlueprint.name}
              </h2>
              <div className="text-xs text-stone-400">
                Pattern: {selectedBlueprint.silhouette}
                {getMaxGemSlotsForTier(selectedBlueprint.tier) > 0 ? (
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-300 font-mono text-[10px]">
                    {getMaxGemSlotsForTier(selectedBlueprint.tier)} Enchantment Gem Slots
                  </span>
                ) : (
                  <span className="ml-2 text-stone-500 font-mono text-[10px]">
                    · 0 Gem Slots (Veteran+ unlocks sockets)
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="text-sm text-stone-300 leading-relaxed">{selectedBlueprint.lore}</p>
          <div className="rounded-lg bg-[#181C24] border border-sky-500/25 px-3 py-2 text-xs text-sky-200">
            <span className="font-mono uppercase text-[10px] text-sky-400 block mb-0.5">
              Archetype Profile · {selectedBlueprint.archetypeDifficultyBand}
            </span>
            {selectedBlueprint.mechanicalNotes}
          </div>

          {/* Typed & Specialized Socket Slots */}
          <div className="space-y-2 pt-2 border-t border-slate-400/15">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-200">
                Forge Sockets ({selectedBlueprint.maxMaterialSlots} Slots)
              </span>
              <span className="text-stone-400">
                {selectedBlueprint.slotSpecs.some((s) => isSpecializedSocket(s.kind))
                  ? 'Specialized Sockets Active'
                  : 'Structural Slots Only'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {selectedBlueprint.slotSpecs.map((spec, idx) => {
                const specialized = isSpecializedSocket(spec.kind);
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-2.5 py-2 ${
                      specialized
                        ? 'bg-[#191524] border-purple-500/35'
                        : 'bg-[#181C24] border-slate-400/15'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={specialized ? 'text-purple-300 font-semibold' : 'text-stone-300'}>
                        {getSlotSocketBadge(spec.kind)}
                      </span>
                      <span className="font-mono text-amber-400 font-semibold">{spec.quantity}u</span>
                    </div>
                    <div className="text-[10px] text-stone-400 truncate mt-0.5">{spec.label}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Physical, Ceiling & Readiness Metrics */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-400/15 text-xs">
            <div>
              <div className="text-stone-400">Max Quality Ceiling</div>
              <div className="font-mono tabular-nums text-sm font-semibold text-amber-300">
                {selectedBlueprint.maxQualityClass === 'Mysterious'
                  ? 'Mythic (Mysterious)'
                  : selectedBlueprint.exceptionalQualityClass
                  ? `${selectedBlueprint.maxQualityClass} (${selectedBlueprint.exceptionalQualityClass} roll)`
                  : selectedBlueprint.maxQualityClass}
              </div>
            </div>
            <div>
              <div className="text-stone-400">
                {selectedBlueprint.primaryStatLabel} Band &amp; Cap
              </div>
              <div className="font-mono tabular-nums text-sm font-semibold text-stone-100">
                {selectedBlueprint.basePowerMin}–{selectedBlueprint.basePowerMax}{' '}
                <span className="text-amber-400 text-xs">
                  (Cap {selectedBlueprint.statCeilings.primaryStatMax})
                </span>
              </div>
            </div>
            <div>
              <div className="text-stone-400">Required Main XP</div>
              <div
                className={`font-mono tabular-nums text-sm ${
                  prereqStatus.mainXpOk ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                Lv {prereqStatus.currentMainXp} / {prereqStatus.requiredMainXp}
              </div>
            </div>
            <div>
              <div className="text-stone-400">Required {selectedBlueprint.typeName} XP</div>
              <div
                className={`font-mono tabular-nums text-sm ${
                  prereqStatus.typeXpOk ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                Lv {prereqStatus.currentTypeXp} / {prereqStatus.requiredTypeXp}
              </div>
            </div>
          </div>

          {/* Research Cost & Unlock Action */}
          <div className="space-y-2.5 pt-2 border-t border-slate-400/15">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-200">Research &amp; Unlock Rules</span>
              <span className="font-mono text-amber-300 tabular-nums">
                {state.gold.toLocaleString()}g ·{' '}
                <span className="text-fuchsia-300">{state.xp.researchPoints} SP</span>
              </span>
            </div>
            {selectedBlueprint.isStarter ? (
              <p className="text-xs text-emerald-400">
                Starter Blueprint — Unlocked Day 1. Capped at{' '}
                {selectedBlueprint.statCeilings.primaryStatMax} {selectedBlueprint.primaryStatLabel} &amp;{' '}
                {selectedBlueprint.maxQualityClass} ({selectedBlueprint.exceptionalQualityClass} roll).
              </p>
            ) : (
              <div className="space-y-1.5 text-xs text-stone-300">
                <div className="flex justify-between">
                  <span className="text-stone-400">
                    Research Effort
                    {scaledResearchCost.completedCount > 0
                      ? ` (+${scaledResearchCost.completedCount * 18}%)`
                      : ''}
                  </span>
                  <span className="font-mono tabular-nums">
                    {effRequiredEffort.toLocaleString()} pts
                    {effRequiredEffort !== scaledResearchCost.baseEffort && (
                      <span className="text-stone-500 line-through ml-1">
                        {scaledResearchCost.baseEffort.toLocaleString()}
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Study Duration</span>
                  <span className="font-mono tabular-nums">
                    ~{estimatedResearchDays} Days ({dailyResearchEffortPerDay}/day)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">
                    Research Gold
                    {scaledResearchCost.completedCount > 0
                      ? ` (×1.22^${scaledResearchCost.completedCount})`
                      : ''}
                  </span>
                  <span className="font-mono tabular-nums text-amber-400">
                    {adjustedResearchGold.toLocaleString()}g
                    {adjustedResearchGold !== scaledResearchCost.baseGoldCost && (
                      <span className="text-stone-500 line-through ml-1">
                        {scaledResearchCost.baseGoldCost.toLocaleString()}g
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Skill Points (SP)</span>
                  <span
                    className={`font-mono tabular-nums ${
                      prereqStatus.researchXpOk ? 'text-fuchsia-300' : 'text-rose-400'
                    }`}
                  >
                    {prereqStatus.requiredResearchXp} SP (Have {prereqStatus.currentResearchXp} SP)
                  </span>
                </div>
                {prereqName && (
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-400 shrink-0">Parent Blueprint</span>
                    <span
                      className={`text-right truncate ${
                        prereqStatus.prereqUnlocked ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {prereqName} {prereqStatus.prereqUnlocked ? '✓' : '(Locked)'}
                    </span>
                  </div>
                )}
                {prereqName && prereqStatus.requiredParentQuality && (
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-400 shrink-0">Parent Mastery Req</span>
                    <span
                      className={`text-right truncate ${
                        prereqStatus.parentQualityMet ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      Forge {prereqName} at {prereqStatus.requiredParentQuality}+{' '}
                      {prereqStatus.parentQualityMet ? '✓' : '(Not forged yet)'}
                    </span>
                  </div>
                )}
                <div className="text-stone-400 pt-1">
                  Source: <span className="text-stone-300">{selectedBlueprint.unlockSource}</span>
                </div>
              </div>
            )}
          </div>

          {activeSet && (
            <div className="rounded-lg bg-[#181C24] border border-amber-500/30 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Set Member: {activeSet.name}</span>
              </div>
              <p className="text-xs text-stone-300">{activeSet.shopPedestalEffect}</p>
            </div>
          )}

          {researchFeedback && (
            <div className="rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
              {researchFeedback}
            </div>
          )}

          <div className="space-y-2">
            {!isSelectedUnlocked && (
              <button
                onClick={handleResearchStart}
                disabled={
                  !prereqMet ||
                  isActivelyResearching ||
                  isQueuedForResearch ||
                  queueFull ||
                  state.gold < adjustedResearchGold ||
                  state.xp.researchPoints < prereqStatus.requiredResearchXp
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-amber-500/50 bg-[#181C24] hover:bg-amber-500/15 disabled:opacity-45 text-amber-300 font-semibold text-sm transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {isActivelyResearching
                    ? 'Currently Researching...'
                    : isQueuedForResearch
                    ? 'In Research Queue'
                    : queueFull
                    ? `Queue Full (${state.researchQueue.length}/${maxResearchQueueSlots})`
                    : !prereqMet
                    ? 'Prerequisites Unmet'
                    : `${state.activeResearch ? 'Queue Research' : 'Start Research'} (${adjustedResearchGold.toLocaleString()}g + ${prereqStatus.requiredResearchXp} SP · ~${estimatedResearchDays}d)`}
                </span>
              </button>
            )}

            <button
              onClick={() => onSendToSimulator(selectedBlueprint)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-semibold text-sm transition-colors cursor-pointer"
            >
              <Hammer className="w-4 h-4" />
              <span>Load into Forge Bench</span>
            </button>
          </div>
        </aside>
      </div>
        </>
      )}
    </div>
  );
}
