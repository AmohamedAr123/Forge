import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  Flame,
  Layers,
  Mountain,
  Pickaxe,
  Search,
  Skull,
  Sparkles,
  Trees,
} from 'lucide-react';
import { DictionaryIcon } from '../components/DictionaryIcon';
import { EncounterIconSvg } from '../components/EncounterIconSvg';
import { GemIconSvg } from '../components/GemIconSvg';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import { PURITY_ORDER, useGameState } from '../context/GameStateContext';
import { GAME_DICTIONARY, type DictionaryCategory } from '../data/dictionary';
import {
  ENCHANTMENT_GEMS,
  formatMobDisplayName,
  GEM_LEVEL_ROMAN,
  GEM_SOURCE_MOBS_BY_GEM_ID,
  gemStorageKey,
  MOB_GEM_TIER_ODDS,
} from '../data/enchantmentGems';
import { ALLOY_RECIPES, EQUIPMENT_SETS, MATERIALS } from '../data/materials';
import { BIOMES, PURITY_TIERS, WORLD_ENTITIES } from '../data/systemsAndLore';
import type {
  GemLevel,
  MaterialFamily,
  MaterialPurityId,
  MaterialRarityLabel,
  WorldEntityType,
} from '../types/wiki';
import {
  estimateSmeltInheritedPurity,
  PURITY_GRADE_SPECS,
} from '../utils/materialPurity';

const FAMILIES: ('All' | MaterialFamily)[] = [
  'All',
  'Metals & Alloys',
  'Hardwoods & Shafts',
  'Hides & Scales',
  'Monster Cores',
  'Gemstones & Runes',
  'Forge Fuels & Fluxes',
];

const RARITY_FILTERS: ('All' | MaterialRarityLabel)[] = [
  'All',
  'Common',
  'Uncommon',
  'Rare',
  'Very Rare',
  'Super Rare',
  'Mythic Artifact',
];

const DICT_CATEGORIES: ('All' | DictionaryCategory)[] = [
  'All',
  'Forging & Risk',
  'Materials & Effects',
  'Combat & Weight',
  'Economy & Auctions',
  'NPCs, Staff & Guilds',
  'Progression & Endless',
];

function rarityBadgeStyle(r: MaterialRarityLabel): string {
  switch (r) {
    case 'Common':
      return 'text-stone-300 border-stone-500/35';
    case 'Uncommon':
      return 'text-emerald-300 border-emerald-500/40';
    case 'Rare':
      return 'text-sky-300 border-sky-500/40';
    case 'Very Rare':
      return 'text-indigo-300 border-indigo-500/45';
    case 'Super Rare':
      return 'text-amber-300 border-amber-500/50';
    case 'Mythic Artifact':
      return 'text-cyan-200 border-cyan-400/60';
  }
}

interface MaterialsAndSetsViewProps {
  initialSection?: 'dictionary' | 'materials' | 'sets' | 'entities' | 'gems';
}

export function MaterialsAndSetsView({ initialSection = 'dictionary' }: MaterialsAndSetsViewProps) {
  const { state, smeltAlloy, startRefiningJob, advanceDay } = useGameState();
  const [section, setSection] = useState<'dictionary' | 'materials' | 'sets' | 'entities' | 'gems'>(
    initialSection
  );

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [dictCat, setDictCat] = useState<'All' | DictionaryCategory>('All');
  const [dictSearch, setDictSearch] = useState('');
  const [family, setFamily] = useState<'All' | MaterialFamily>('All');
  const [rarityFilter, setRarityFilter] = useState<'All' | MaterialRarityLabel>('All');
  const [forgeRoleFilter, setForgeRoleFilter] = useState<'All' | 'fuel' | 'flux' | 'quench'>('All');
  const [matSearch, setMatSearch] = useState('');
  const [onlyOwnedStorage, setOnlyOwnedStorage] = useState(false);
  const [entityTypeFilter, setEntityTypeFilter] = useState<'All' | WorldEntityType>('All');
  const [entityBiomeFilter, setEntityBiomeFilter] = useState<string>('All');
  const [entitySearch, setEntitySearch] = useState('');
  const [workshopMsg, setWorkshopMsg] = useState<string | null>(null);
  const [refineMatId, setRefineMatId] = useState<string>('bog_iron');
  const [refineFromPurity, setRefineFromPurity] = useState<MaterialPurityId>('Impure');
  const [refineQty, setRefineQty] = useState<number>(2);

  const cruciblePower = useMemo(
    () =>
      state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0),
    [state.workshopStations]
  );

  const dictCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: GAME_DICTIONARY.length };
    GAME_DICTIONARY.forEach((entry) => {
      counts[entry.category] = (counts[entry.category] ?? 0) + 1;
    });
    return counts;
  }, []);

  const filteredDict = useMemo(() => {
    const q = dictSearch.trim().toLowerCase();
    return GAME_DICTIONARY.filter((entry) => {
      if (dictCat !== 'All' && entry.category !== dictCat) return false;
      if (q) {
        return (
          entry.term.toLowerCase().includes(q) ||
          entry.shortTag.toLowerCase().includes(q) ||
          entry.definition.toLowerCase().includes(q) ||
          entry.formulaOrRule.toLowerCase().includes(q) ||
          entry.relatedTerms.some((r) => r.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [dictCat, dictSearch]);

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return MATERIALS.filter((m) => {
      if (onlyOwnedStorage && (state.materials[m.id] ?? 0) <= 0) return false;
      if (family !== 'All' && m.family !== family) return false;
      if (rarityFilter !== 'All' && m.rarityLabel !== rarityFilter) return false;
      if (forgeRoleFilter !== 'All' && m.forgeRole !== forgeRoleFilter) return false;
      if (q) {
        return (
          m.name.toLowerCase().includes(q) ||
          m.rarityLabel.toLowerCase().includes(q) ||
          m.requirements.toLowerCase().includes(q) ||
          m.sourceHint.toLowerCase().includes(q) ||
          m.specialEffects.some((s) => s.toLowerCase().includes(q)) ||
          m.buyerAppeals.some((b) => b.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [family, rarityFilter, forgeRoleFilter, matSearch, onlyOwnedStorage, state.materials]);

  const filteredEntities = useMemo(() => {
    const q = entitySearch.trim().toLowerCase();
    return WORLD_ENTITIES.filter((ent) => {
      if (entityTypeFilter !== 'All' && ent.entityType !== entityTypeFilter) return false;
      if (entityBiomeFilter !== 'All' && ent.biomeId !== entityBiomeFilter) return false;
      if (q) {
        const dropNames = ent.dropMaterialIds
          .map((id) => MATERIALS.find((m) => m.id === id)?.name ?? id)
          .join(' ')
          .toLowerCase();
        return (
          ent.name.toLowerCase().includes(q) ||
          ent.requirementText.toLowerCase().includes(q) ||
          ent.behaviors.toLowerCase().includes(q) ||
          dropNames.includes(q)
        );
      }
      return true;
    });
  }, [entityTypeFilter, entityBiomeFilter, entitySearch]);

  const refinableMaterials = useMemo(
    () =>
      MATERIALS.filter(
        (m) => m.family !== 'Forge Fuels & Fluxes' && (state.materials[m.id] ?? 0) > 0
      ),
    [state.materials]
  );

  const nextPurityFor = (from: MaterialPurityId): MaterialPurityId => {
    const idx = PURITY_ORDER.indexOf(from);
    if (idx < 0 || idx >= PURITY_ORDER.length - 1) return 'Primordial';
    return PURITY_ORDER[idx + 1];
  };

  return (
    <div className="space-y-10">
      {/* Header & Sub-Navigation */}
      <section className="rounded-xl border border-amber-500/20 bg-[#12151C] p-6 lg:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-mono text-amber-400">
              Complete Medieval RPG Reference · Terms, Silo Purities, Crucible Alloys &amp; Sets
            </div>
            <div className="flex items-center gap-3">
              <DictionaryIcon className="w-11 h-11" />
              <h1 className="font-display text-3xl font-bold text-[#F3EFE6]">
                Game Dictionary, Materials &amp; Crucible Codex
              </h1>
            </div>
            <p className="text-sm text-stone-300 leading-relaxed">
              Explore all{' '}
              <strong className="text-stone-100">{MATERIALS.length} free-mix materials</strong>{' '}
              across 3 shop scarcity tiers, refine raw ores from{' '}
              <strong className="text-amber-300">Cracked → Primordial</strong> in your workshop,
              smelt Crucible Alloys, and browse named Equipment Sets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-[#0B0D11] border border-slate-400/15 shrink-0">
            {[
              { id: 'dictionary', label: `Dictionary (${GAME_DICTIONARY.length})` },
              { id: 'materials', label: `Materials & Alloys (${MATERIALS.length})` },
              { id: 'gems', label: `Enchantment Gems (${ENCHANTMENT_GEMS.length})` },
              { id: 'entities', label: `Entities & Veins (${WORLD_ENTITIES.length})` },
              { id: 'sets', label: `Sets (${EQUIPMENT_SETS.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSection(tab.id as typeof section)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === tab.id
                    ? 'bg-amber-500 text-[#0B0D11]'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 1: EXPANDED GAME DICTIONARY */}
      {section === 'dictionary' && (
        <section className="space-y-5">
          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dictSearch}
                  onChange={(e) => setDictSearch(e.target.value)}
                  placeholder="Search any game mechanic (e.g. Slag, Expedition, Pity, Purity, Auction, Tax, Pickaxe, Ledger)..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-400 shrink-0">
                <span className="font-mono">
                  {filteredDict.length} / {GAME_DICTIONARY.length} mechanics
                </span>
                {(dictSearch || dictCat !== 'All') && (
                  <button
                    onClick={() => {
                      setDictSearch('');
                      setDictCat('All');
                    }}
                    className="px-2.5 py-1.5 rounded-md bg-[#181C24] border border-slate-400/20 text-stone-200 hover:border-amber-500/50 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DICT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setDictCat(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dictCat === cat
                      ? 'bg-amber-500 text-[#0B0D11]'
                      : 'bg-[#181C24] text-stone-300 hover:text-white'
                  }`}
                >
                  {cat} ({dictCategoryCounts[cat] ?? 0})
                </button>
              ))}
            </div>
          </div>

          {filteredDict.length === 0 ? (
            <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-8 text-center space-y-3">
              <div className="text-sm text-stone-300">
                No dictionary mechanics matched &ldquo;{dictSearch}&rdquo;.
              </div>
              <button
                onClick={() => {
                  setDictSearch('');
                  setDictCat('All');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-[#0B0D11] text-xs font-semibold cursor-pointer"
              >
                Show All {GAME_DICTIONARY.length} Mechanics
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredDict.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-amber-400">{entry.category}</span>
                      <span className="text-stone-400">{entry.shortTag}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                      <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
                        {entry.term}
                      </h2>
                    </div>
                    <p className="text-sm text-stone-300 leading-relaxed">{entry.definition}</p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-400/10 text-xs">
                    <div className="rounded-lg bg-[#181C24] px-3 py-2 font-mono text-amber-300">
                      {entry.formulaOrRule}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-stone-400">
                      <span>Related:</span>
                      {entry.relatedTerms.map((rel, i) => (
                        <button
                          key={rel}
                          onClick={() => {
                            setDictCat('All');
                            const hasExact = GAME_DICTIONARY.some((d) =>
                              d.term.toLowerCase().includes(rel.toLowerCase())
                            );
                            setDictSearch(hasExact ? rel : rel.split(' ')[0]);
                          }}
                          className="text-stone-200 hover:text-amber-300 underline decoration-amber-500/40 cursor-pointer"
                        >
                          {rel}
                          {i < entry.relatedTerms.length - 1 ? ',' : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: MATERIALS, PURITIES & ALLOYS */}
      {section === 'materials' && (
        <div className="space-y-10">
          {workshopMsg && (
            <div className="rounded-xl border border-amber-500/35 bg-[#1B160D] px-4 py-3 text-xs text-amber-200">
              {workshopMsg}
            </div>
          )}

          {/* Interactive Ore Purity Refining & Crucible Smelting Console */}
          <section className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <h2 className="font-display text-xl font-bold text-[#F3EFE6]">
                    Workshop Ore &amp; Material Refining
                  </h2>
                </div>
                <span className="text-xs font-mono text-stone-400">
                  Charcoal: {state.materials['wood_charcoal'] ?? 0} · Coal: {state.materials['deep_coal'] ?? 0}
                </span>
              </div>

              <div className="rounded-xl border border-amber-500/20 bg-[#12151C] p-5 space-y-4">
                <p className="text-xs text-stone-300 leading-relaxed">
                  Upgrade raw materials—including Metals, Gems, Cores, Hearth Fuels, Fluxes, and
                  Quench Media—one Purity tier higher in your Silo. Refining finishes at the end of
                  the day (or advance a day below).
                </p>

                <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-stone-400 mb-1">Owned Material in Silo</label>
                    <select
                      value={refineMatId}
                      onChange={(e) => setRefineMatId(e.target.value)}
                      disabled={refinableMaterials.length === 0}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-stone-100 disabled:opacity-50"
                    >
                      {refinableMaterials.length === 0 ? (
                        <option value="">No owned materials in Silo</option>
                      ) : (
                        refinableMaterials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({state.materials[m.id] ?? 0})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-stone-400 mb-1">From Grade</label>
                    <select
                      value={refineFromPurity}
                      onChange={(e) => setRefineFromPurity(e.target.value as MaterialPurityId)}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-stone-100"
                    >
                      {PURITY_ORDER.slice(0, 5).map((p) => (
                        <option key={p} value={p}>
                          {p} (Own {state.materialPurities[refineMatId]?.[p] ?? 0})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-stone-400 mb-1">Batch Qty</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={refineQty}
                      onChange={(e) => setRefineQty(Math.max(1, Number(e.target.value)))}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-stone-100 font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    onClick={() => {
                      const target = nextPurityFor(refineFromPurity);
                      const res = startRefiningJob(refineMatId, refineFromPurity, target, refineQty);
                      setWorkshopMsg(res.message);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>
                      Queue Refine {refineQty}× ({refineFromPurity} → {nextPurityFor(refineFromPurity)})
                    </span>
                  </button>

                  {state.refiningJobs.length > 0 && (
                    <button
                      onClick={() => {
                        advanceDay();
                        setWorkshopMsg(
                          `Settled Day ${state.day}: completed active refining jobs into your Material Silo.`
                        );
                      }}
                      className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                    >
                      Advance Day to Complete ({state.refiningJobs.length})
                    </button>
                  )}
                </div>

                {state.refiningJobs.length > 0 && (
                  <div className="rounded-lg bg-[#181C24] border border-slate-400/15 p-3 space-y-1 text-xs">
                    <div className="font-mono text-sky-300 uppercase tracking-wider text-[11px]">
                      Active Refining Batches
                    </div>
                    {state.refiningJobs.map((job) => {
                      const mat = MATERIALS.find((m) => m.id === job.materialId);
                      return (
                        <div key={job.id} className="flex justify-between text-stone-300">
                          <span>
                            {job.qty}× {mat?.name ?? job.materialId} ({job.fromPurity} → {job.toPurity})
                          </span>
                          <span className="font-mono text-amber-300">{job.daysLeft}d left</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="divide-y divide-slate-400/10 pt-2 border-t border-slate-400/10">
                  {PURITY_TIERS.map((p) => (
                    <div key={p.id} className="py-2 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#F3EFE6]">
                            Q{p.grade} · {p.id}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-mono ${
                              p.grade <= 2
                                ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            {p.sourceRule}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-amber-400">
                          {p.statMod} · {p.classOddsBoost} · {p.riskShift}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400">{p.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <h2 className="font-display text-xl font-bold text-[#F3EFE6]">
                    Crucible Alloy Smelting Matrix
                  </h2>
                </div>
                <span className="text-xs font-mono text-emerald-300">
                  Workshop Capacity: Tier {cruciblePower}
                </span>
              </div>
              <div className="rounded-xl border border-amber-500/15 bg-[#12151C] divide-y divide-slate-400/10">
                {ALLOY_RECIPES.map((a) => {
                  const hasInputs = a.inputRequirements.every(
                    (r) => (state.materials[r.materialId] ?? 0) >= r.qty
                  );
                  const hasFlux =
                    !a.fluxMaterialId || (state.materials[a.fluxMaterialId] ?? 0) >= 1;
                  const hasFuel = (state.materials[a.fuelMaterialId] ?? 0) >= 1;
                  const canSmelt =
                    cruciblePower >= a.minFurnaceTier && hasInputs && hasFlux && hasFuel;
                  const ownedOutput = state.materials[a.outputMaterialId] ?? 0;

                  const outputMat = MATERIALS.find((m) => m.id === a.outputMaterialId);
                  const fluxMat = a.fluxMaterialId
                    ? MATERIALS.find((m) => m.id === a.fluxMaterialId)
                    : null;
                  const fuelMat = MATERIALS.find((m) => m.id === a.fuelMaterialId);
                  const inputCostSum =
                    a.inputRequirements.reduce((sum, req) => {
                      const m = MATERIALS.find((mat) => mat.id === req.materialId);
                      return sum + (m?.baseMarketCost ?? 0) * req.qty;
                    }, 0) +
                    (fluxMat?.baseMarketCost ?? 0) +
                    (fuelMat?.baseMarketCost ?? 0);
                  const outputUnitCost = outputMat?.baseMarketCost ?? 0;
                  const outputTotalValue = outputUnitCost * a.outputQty;
                  const allReqs = [
                    ...a.inputRequirements,
                    ...(a.fluxMaterialId ? [{ materialId: a.fluxMaterialId, qty: 1 }] : []),
                    { materialId: a.fuelMaterialId, qty: 1 },
                  ];
                  const expectedPurity = estimateSmeltInheritedPurity(
                    allReqs,
                    state.materialPurities,
                    state.materials
                  );
                  const expectedPuritySpec = PURITY_GRADE_SPECS[expectedPurity];

                  return (
                    <div key={a.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-sm text-[#F3EFE6]">{a.name}</span>
                          <span className="ml-2 text-xs font-mono text-emerald-300">
                            (Own {ownedOutput})
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-xs text-stone-400">
                          Capacity {a.minFurnaceTier}+ · {a.heatBand}°
                        </span>
                      </div>
                      <div className="text-xs text-amber-300 font-mono">
                        {a.inputs.join(' + ')} · {a.fluxRequired}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0B0D11] border border-amber-500/20 px-2.5 py-1.5 text-[11px] font-mono">
                        <span className="text-stone-300">
                          Input: <strong className="text-stone-100">{inputCostSum.toLocaleString()}g</strong>
                          {' → '}
                          Output:{' '}
                          <strong className="text-emerald-300">
                            {a.outputQty}× {outputUnitCost.toLocaleString()}g ={' '}
                            {outputTotalValue.toLocaleString()}g
                          </strong>{' '}
                          <span className="text-amber-300">(1.25×)</span>
                        </span>
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] ${expectedPuritySpec.badgeClass}`}>
                          {hasInputs && hasFlux && hasFuel
                            ? `Inherits ${expectedPuritySpec.shortLabel}`
                            : 'Inherits Avg Input'}
                        </span>
                      </div>
                      <div className="text-xs text-stone-300">
                        Inherited Traits: {a.inheritedEffects.join(' · ')}
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] text-stone-400">{a.riskNote}</span>
                        <button
                          onClick={() => {
                            const res = smeltAlloy(a.id);
                            setWorkshopMsg(res.message);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                            canSmelt
                              ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11]'
                              : 'bg-[#181C24] border border-slate-400/20 text-stone-300 hover:border-amber-500/40'
                          }`}
                        >
                          Smelt +{a.outputQty}×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Material Catalog with Scarcity Tiers & Live Silo Purities */}
          <section className="space-y-5">
            <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={matSearch}
                    onChange={(e) => setMatSearch(e.target.value)}
                    placeholder="Filter by material, effect (Ignite, Lifesteal, Weight), or scarcity..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                  />
                </div>
                <button
                  onClick={() => setOnlyOwnedStorage((prev) => !prev)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors shrink-0 cursor-pointer ${
                    onlyOwnedStorage
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                      : 'bg-[#181C24] border-slate-400/20 text-stone-300 hover:border-amber-500/40'
                  }`}
                >
                  {onlyOwnedStorage ? 'Storage View: Owned Only' : 'Show Owned in Storage Only'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FAMILIES.map((fam) => (
                  <button
                    key={fam}
                    onClick={() => setFamily(fam)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      family === fam
                        ? 'bg-amber-500 text-[#0B0D11]'
                        : 'bg-[#181C24] text-stone-300 hover:text-white'
                    }`}
                  >
                    {fam}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-400/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-stone-400 mr-1">Rarity:</span>
                  {RARITY_FILTERS.map((rf) => (
                    <button
                      key={rf}
                      onClick={() => setRarityFilter(rf)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                        rarityFilter === rf
                          ? 'bg-sky-500 text-[#0B0D11]'
                          : 'bg-[#181C24] text-stone-300 hover:text-white'
                      }`}
                    >
                      {rf}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-stone-400">
                  Showing {filteredMaterials.length} / {MATERIALS.length} materials
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-400/10">
                <span className="text-[11px] text-stone-400 mr-1">Forge Role:</span>
                {(
                  [
                    { id: 'All', label: 'All Materials' },
                    { id: 'fuel', label: 'Hearth Fuels (5)' },
                    { id: 'flux', label: 'Crucible Fluxes (3)' },
                    { id: 'quench', label: 'Quench Media (4)' },
                  ] as const
                ).map((role) => (
                  <button
                    key={role.id}
                    onClick={() => setForgeRoleFilter(role.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      forgeRoleFilter === role.id
                        ? 'bg-orange-500 text-[#0B0D11] font-semibold'
                        : 'bg-[#181C24] text-stone-300 hover:text-white'
                    }`}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMaterials.map((mat) => {
                const owned = state.materials[mat.id] ?? 0;
                const purities = state.materialPurities[mat.id];
                const nonZeroPurities = purities
                  ? PURITY_ORDER.filter((p) => (purities[p] ?? 0) > 0).map(
                      (p) => `${p}: ${purities[p]}`
                    )
                  : [];

                const linkedEntities = WORLD_ENTITIES.filter((e) =>
                  mat.sourceEntityIds.includes(e.id)
                );

                const scarcityBadge =
                  mat.shopAvailable && mat.tier === 1
                    ? { label: 'Tier I · Starter Market (3.4×)', cls: 'text-emerald-300 border-emerald-500/30' }
                    : {
                        label: 'Expedition / Crucible Only',
                        cls: mat.isAlloy
                          ? 'text-amber-300 border-amber-500/35'
                          : 'text-rose-300 border-rose-500/30',
                      };

                return (
                  <div
                    key={mat.id}
                    className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <MaterialIconSvg material={mat} className="w-14 h-14 shrink-0" />
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-semibold text-[#F3EFE6] truncate">
                              {mat.name}
                            </h3>
                            <div className="text-xs text-stone-400">{mat.family}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-xs text-amber-400">
                            Own {owned}
                          </div>
                          <div className="font-mono tabular-nums text-[11px] text-stone-300">
                            Base {mat.baseMarketCost.toLocaleString()}g
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono bg-[#0B0D11] ${rarityBadgeStyle(mat.rarityLabel)}`}
                        >
                          {mat.rarityLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono ${scarcityBadge.cls} bg-[#0B0D11]`}
                        >
                          {scarcityBadge.label}
                        </span>
                        <span className="px-2 py-0.5 rounded border border-slate-400/20 bg-[#0B0D11] text-[10px] font-mono text-stone-300">
                          Diff {mat.obtainDifficulty}/100
                        </span>
                        {mat.forgeRole && (
                          <span className="px-2 py-0.5 rounded border border-orange-500/40 bg-orange-500/15 text-[10px] font-mono text-orange-200">
                            {mat.forgeRole === 'fuel'
                              ? 'Hearth Fuel · Purity Scales Heat'
                              : mat.forgeRole === 'flux'
                              ? 'Crucible Flux · Purity Scales Slag Cut'
                              : 'Quench Medium · Purity Scales Guard'}
                          </span>
                        )}
                        {nonZeroPurities.length > 0 && (
                          <span className="px-2 py-0.5 rounded bg-[#181C24] text-[10px] font-mono text-amber-300">
                            {nonZeroPurities.join(' · ')}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-stone-400 flex flex-wrap gap-x-2">
                        <span className="font-mono tabular-nums">Density {mat.density}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Heat {mat.optimalHeat}°</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Instab {mat.instability}</span>
                      </div>

                      <p className="text-xs text-stone-300 leading-relaxed">{mat.lore}</p>
                    </div>

                    <div className="space-y-1.5 pt-3 border-t border-slate-400/10 text-xs">
                      {mat.forgeRole && (
                        <div className="rounded-lg bg-[#0D1017] border border-orange-500/20 px-2.5 py-1.5 text-[11px] text-orange-200/90">
                          {mat.forgeRole === 'fuel'
                            ? 'Quality Options (Cracked → Primordial): shifts Heat Cap -6° to +16°, Slag +4% to -6%, & Forge Time 1.10×–0.82×.'
                            : mat.forgeRole === 'flux'
                            ? 'Quality Options (Cracked → Primordial): scales slag suppression & instability damping from 0.72× up to 1.85×.'
                            : 'Quality Options (Cracked → Primordial): scales crack protection, trait lock & micro-chip guard from 0.74× up to 1.75×.'}
                        </div>
                      )}
                      <div>
                        <span className="text-stone-400">Stat Bias: </span>
                        <span className="text-stone-200">{mat.statBiases.join(' · ')}</span>
                      </div>
                      <div>
                        <span className="text-amber-400">Effects: </span>
                        <span className="text-stone-200">{mat.specialEffects.join(' · ')}</span>
                      </div>
                      <div>
                        <span className="text-sky-300">Requirements: </span>
                        <span className="text-stone-300">{mat.requirements}</span>
                      </div>
                      <div>
                        <span className="text-stone-400">Source: </span>
                        <span className="text-stone-300">{mat.sourceHint}</span>
                      </div>
                      {linkedEntities.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {linkedEntities.map((ent) => (
                            <button
                              key={ent.id}
                              onClick={() => {
                                setEntityBiomeFilter(ent.biomeId);
                                setEntitySearch(ent.name);
                                setSection('entities');
                              }}
                              className="px-2 py-0.5 rounded bg-[#181C24] border border-amber-500/25 hover:border-amber-400 text-[10px] text-amber-200 cursor-pointer"
                            >
                              {ent.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2B: ENTITIES, MOBS, BOSSES & ORE VEINS */}
      {section === 'entities' && (
        <section className="space-y-5">
          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={entitySearch}
                  onChange={(e) => setEntitySearch(e.target.value)}
                  placeholder="Search ore veins, mobs, bosses, drop materials, or power requirements..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
              {(entitySearch || entityTypeFilter !== 'All' || entityBiomeFilter !== 'All') && (
                <button
                  onClick={() => {
                    setEntitySearch('');
                    setEntityTypeFilter('All');
                    setEntityBiomeFilter('All');
                  }}
                  className="px-3 py-2 rounded-lg bg-[#181C24] border border-slate-400/20 text-xs text-stone-200 hover:border-amber-500/40 cursor-pointer"
                >
                  Reset Filters ({filteredEntities.length}/{WORLD_ENTITIES.length})
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'All', label: `All Sources (${WORLD_ENTITIES.length})` },
                  { id: 'ore_vein', label: 'Ore Veins' },
                  { id: 'harvest_node', label: 'Timber & Harvest Nodes' },
                  { id: 'mob', label: 'Beasts & Mobs' },
                  { id: 'boss', label: 'Apex Bosses' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setEntityTypeFilter(t.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    entityTypeFilter === t.id
                      ? 'bg-amber-500 text-[#0B0D11]'
                      : 'bg-[#181C24] text-stone-300 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-400/10">
              <span className="text-[11px] text-stone-400 mr-1">Biome:</span>
              <button
                onClick={() => setEntityBiomeFilter('All')}
                className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  entityBiomeFilter === 'All'
                    ? 'bg-sky-500 text-[#0B0D11]'
                    : 'bg-[#181C24] text-stone-300 hover:text-white'
                }`}
              >
                All Biomes
              </button>
              {BIOMES.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setEntityBiomeFilter(b.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    entityBiomeFilter === b.id
                      ? 'bg-sky-500 text-[#0B0D11]'
                      : 'bg-[#181C24] text-stone-300 hover:text-white'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredEntities.map((ent) => {
              const biome = BIOMES.find((b) => b.id === ent.biomeId);
              const typeMeta =
                ent.entityType === 'ore_vein'
                  ? { label: 'Ore Vein', icon: Pickaxe, cls: 'text-sky-300 border-sky-500/40' }
                  : ent.entityType === 'harvest_node'
                  ? { label: 'Harvest Node', icon: Trees, cls: 'text-emerald-300 border-emerald-500/40' }
                  : ent.entityType === 'boss'
                  ? { label: 'Apex Boss', icon: Skull, cls: 'text-rose-300 border-rose-500/50' }
                  : { label: 'Monster / Mob', icon: Compass, cls: 'text-amber-300 border-amber-500/40' };
              const Icon = typeMeta.icon;

              return (
                <div
                  key={ent.id}
                  className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <EncounterIconSvg
                          name={ent.name}
                          kind={ent.entityType}
                          rarity={ent.entityType === 'boss' ? 'boss' : ent.tier >= 3 ? 'elite' : 'common'}
                          className="w-12 h-12"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono bg-[#0B0D11] ${typeMeta.cls}`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{typeMeta.label}</span>
                            </span>
                            <span className="text-[11px] font-mono text-stone-400">
                              Tier {ent.tier} · {ent.entityType === 'ore_vein' ? `Hardness ${ent.difficulty}` : `Lv ${ent.difficulty}`}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#F3EFE6] mt-1.5">
                            {ent.name}
                          </h3>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#181C24] text-[11px] font-mono text-amber-300 shrink-0">
                        <Mountain className="w-3 h-3" />
                        <span>{biome?.name.split(' ')[0] ?? ent.biomeId}</span>
                      </span>
                    </div>

                    <div className="rounded-lg bg-[#181C24] px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sky-300 font-medium">{ent.requirementText}</span>
                      <span className="font-mono text-stone-400">
                        Role: {ent.requiredRole} ({ent.requiredPower}+ Power)
                      </span>
                    </div>

                    <p className="text-xs text-stone-300 leading-relaxed">{ent.behaviors}</p>
                    <p className="text-[11px] text-stone-400 italic">{ent.lore}</p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-slate-400/10">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                      Harvestable &amp; Drop Table
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ent.dropMaterialIds.map((mId) => {
                        const mat = MATERIALS.find((m) => m.id === mId);
                        if (!mat) return null;
                        const isRareTarget = ent.rareDropMaterialId === mId;
                        return (
                          <button
                            key={mId}
                            onClick={() => {
                              setMatSearch(mat.name);
                              setFamily('All');
                              setRarityFilter('All');
                              setSection('materials');
                            }}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                              isRareTarget
                                ? 'bg-amber-500/10 border-amber-500/45 text-amber-200'
                                : 'bg-[#0B0D11] border-slate-400/20 text-stone-200 hover:border-amber-500/40'
                            }`}
                          >
                            <MaterialIconSvg material={mat} className="w-6 h-6" />
                            <div>
                              <div className="font-medium leading-tight">{mat.name}</div>
                              <div className="text-[10px] font-mono text-stone-400">
                                {isRareTarget ? `Rare · ${mat.rarityLabel}` : mat.rarityLabel}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 3: EQUIPMENT SETS */}
      {section === 'sets' && (
        <section className="space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
                Signature Equipment Sets
              </h2>
            </div>
            <p className="text-sm text-stone-400">
              Assembling complete sets unlocks devastating combat synergies or massive Set Pedestal
              &amp; Auction payouts.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {EQUIPMENT_SETS.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-3"
              >
                <div>
                  <div className="text-xs font-mono text-amber-400">
                    {s.pieceCount}-Piece Set · {s.preferredGuild}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#F3EFE6] mt-0.5">{s.name}</h3>
                  <div className="text-xs text-stone-400">{s.theme}</div>
                </div>

                <div className="space-y-1.5 text-xs text-stone-300 pt-2 border-t border-slate-400/10">
                  {s.combatBonuses.map((b) => (
                    <div key={b.threshold}>
                      <strong className="text-stone-100">{b.threshold}:</strong> {b.effect}
                    </div>
                  ))}
                </div>

                <div className="text-xs text-amber-300 pt-2 border-t border-slate-400/10">
                  Shop &amp; Auction Bonus: {s.shopPedestalEffect}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 4: ENCHANTMENT GEMS (ALL 25 RPG STATS · LEVELS I-IV · MOB-ONLY RARE DROPS) */}
      {section === 'gems' && (
        <section className="space-y-5">
          <div className="rounded-xl border border-fuchsia-500/25 bg-[#12151C] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <div className="flex items-center gap-2 text-xs font-mono text-fuchsia-300 uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Rare Mob-Only Enchantments · Never Sold in Town Shops</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
                Enchantment Gems ({ENCHANTMENT_GEMS.length} RPG Stats · Levels I–IV)
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed">
                Every RPG stat has a dedicated Enchantment Gem dropped at rare odds exclusively by
                slaying biome mobs and bosses. Buy &amp; place the{' '}
                <strong className="text-amber-300">Arcane Gemcutting &amp; Socketing Altar</strong>{' '}
                from Borin&apos;s Town Furniture Shop to merge 2 identical gems (+1 Level) and
                socket <strong className="text-sky-300">Veteran (2 slots)</strong>,{' '}
                <strong className="text-fuchsia-300">Master (4 slots)</strong>, or{' '}
                <strong className="text-amber-300">Mythic (6 slots)</strong> crafted gear.
              </p>
            </div>
            <div className="rounded-lg border border-fuchsia-500/30 bg-[#0B0D11] px-4 py-2.5 text-xs font-mono shrink-0">
              <div className="text-stone-400">Satchel Gems Owned</div>
              <div className="text-lg font-bold text-fuchsia-300">
                {Object.values(state.gemInventory).reduce((s, n) => s + n, 0)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/20 bg-[#141720] px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="text-stone-300">
              <strong className="text-fuchsia-300">Direct Drop Tier Odds:</strong> Regular Mobs:{' '}
              <span className="font-mono text-stone-100">
                Lv I {MOB_GEM_TIER_ODDS.mob.lv1}% · Lv II {MOB_GEM_TIER_ODDS.mob.lv2}% · Lv III{' '}
                {MOB_GEM_TIER_ODDS.mob.lv3}% · Lv IV {MOB_GEM_TIER_ODDS.mob.lv4}%
              </span>{' '}
              | Bosses:{' '}
              <span className="font-mono text-amber-300">
                Lv I {MOB_GEM_TIER_ODDS.boss.lv1}% · Lv II {MOB_GEM_TIER_ODDS.boss.lv2}% · Lv III{' '}
                {MOB_GEM_TIER_ODDS.boss.lv3}% · Lv IV {MOB_GEM_TIER_ODDS.boss.lv4}%
              </span>
            </span>
            <span className="text-sky-300 font-mono text-[11px]">
              Rings · Bracelets · Necklaces start at Veteran (2–6 Gem Slots)
            </span>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ENCHANTMENT_GEMS.map((gem) => {
              const sources = GEM_SOURCE_MOBS_BY_GEM_ID[gem.id] ?? [];
              const counts = ([1, 2, 3, 4] as GemLevel[]).map(
                (lv) => state.gemInventory[gemStorageKey(gem.id, lv)] ?? 0
              );
              const totalOwned = counts.reduce((s, c) => s + c, 0);

              return (
                <div
                  key={gem.id}
                  className="rounded-xl border border-fuchsia-500/20 bg-[#12151C] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <GemIconSvg gemId={gem.id} level={1} className="w-11 h-11" />
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-semibold text-[#F3EFE6] truncate">
                            {gem.name}
                          </h3>
                          <div className="text-xs font-mono text-fuchsia-300">
                            {gem.categoryGroup} · +{gem.statLabel}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-amber-300 shrink-0">
                        Own {totalOwned}
                      </span>
                    </div>

                    <p className="text-xs text-stone-300 leading-relaxed">{gem.lore}</p>

                    <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[10px]">
                      {([1, 2, 3, 4] as GemLevel[]).map((lv) => (
                        <div
                          key={lv}
                          className="rounded-lg bg-[#0B0D11] border border-slate-400/15 py-1.5 px-1"
                        >
                          <div className="text-stone-400">Lv {GEM_LEVEL_ROMAN[lv]}</div>
                          <div className="text-emerald-300 font-bold">
                            +{gem.levelValues[lv - 1]}
                            {gem.unitSuffix}
                          </div>
                          {counts[lv - 1] > 0 && (
                            <div className="text-amber-300 mt-0.5">×{counts[lv - 1]}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-400/10 text-[11px] text-stone-400">
                    <span className="font-mono uppercase text-[10px] text-rose-300 block mb-1">
                      Linked Mob Drops (Rare Only):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {sources.map((src) => (
                        <span
                          key={src.mobId}
                          className="px-1.5 py-0.5 rounded bg-[#181C24] border border-slate-400/15 text-[10px] font-mono text-stone-200"
                        >
                          {formatMobDisplayName(src.mobId)} ({src.dropChancePct}%)
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
