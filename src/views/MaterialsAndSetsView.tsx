import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, Flame, Layers, Search, Sparkles } from 'lucide-react';
import { DictionaryIcon } from '../components/DictionaryIcon';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import { PURITY_ORDER, useGameState } from '../context/GameStateContext';
import { GAME_DICTIONARY, type DictionaryCategory } from '../data/dictionary';
import { ALLOY_RECIPES, EQUIPMENT_SETS, MATERIALS } from '../data/materials';
import { PURITY_TIERS } from '../data/systemsAndLore';
import type { MaterialFamily, MaterialPurityId } from '../types/wiki';

const FAMILIES: ('All' | MaterialFamily)[] = [
  'All',
  'Metals & Alloys',
  'Hardwoods & Shafts',
  'Hides & Scales',
  'Monster Cores',
  'Gemstones & Runes',
  'Forge Fuels & Fluxes',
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

interface MaterialsAndSetsViewProps {
  initialSection?: 'dictionary' | 'materials' | 'sets';
}

export function MaterialsAndSetsView({ initialSection = 'dictionary' }: MaterialsAndSetsViewProps) {
  const { state, smeltAlloy, startRefiningJob, advanceDay } = useGameState();
  const [section, setSection] = useState<'dictionary' | 'materials' | 'sets'>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [dictCat, setDictCat] = useState<'All' | DictionaryCategory>('All');
  const [dictSearch, setDictSearch] = useState('');
  const [family, setFamily] = useState<'All' | MaterialFamily>('All');
  const [matSearch, setMatSearch] = useState('');
  const [onlyOwnedStorage, setOnlyOwnedStorage] = useState(false);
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
      if (q) {
        return (
          m.name.toLowerCase().includes(q) ||
          m.specialEffects.some((s) => s.toLowerCase().includes(q)) ||
          m.buyerAppeals.some((b) => b.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [family, matSearch, onlyOwnedStorage, state.materials]);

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

          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#0B0D11] border border-slate-400/15 shrink-0">
            {[
              { id: 'dictionary', label: `Game Dictionary (${GAME_DICTIONARY.length})` },
              { id: 'materials', label: `Materials & Crucible (${MATERIALS.length})` },
              { id: 'sets', label: `Equipment Sets (${EQUIPMENT_SETS.length})` },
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
                  Upgrade raw materials in your Material Silo one Purity tier at a time using hearth
                  fuel. Jobs finish at the end of the day (or advance a day below).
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
                    <div key={p.id} className="py-2 space-y-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#F3EFE6]">{p.id}</span>
                        <span className="font-mono tabular-nums text-amber-400">
                          {p.statMod} · {p.riskShift} · {p.traitBonus}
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

                const scarcityBadge =
                  mat.shopTier === 1
                    ? { label: 'Tier 1 · Shop 3-4× Markup', cls: 'text-emerald-300 border-emerald-500/30' }
                    : mat.shopTier === 2
                    ? { label: 'Tier 2 · Rare Shop / Expeditions', cls: 'text-sky-300 border-sky-500/30' }
                    : {
                        label: mat.isAlloy ? 'Tier 3 · Crucible Alloy Only' : 'Tier 3 · Expedition / Boss Only',
                        cls: 'text-rose-300 border-rose-500/30',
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
                          <div className="font-mono tabular-nums text-[11px] text-stone-400">
                            Base {mat.baseMarketCost}g
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono ${scarcityBadge.cls} bg-[#0B0D11]`}
                        >
                          {scarcityBadge.label}
                        </span>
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
                      <div>
                        <span className="text-stone-400">Stat Bias: </span>
                        <span className="text-stone-200">{mat.statBiases.join(' · ')}</span>
                      </div>
                      <div>
                        <span className="text-amber-400">Effects: </span>
                        <span className="text-stone-200">{mat.specialEffects.join(' · ')}</span>
                      </div>
                      <div>
                        <span className="text-stone-400">Source: </span>
                        <span className="text-stone-300">{mat.sourceHint}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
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
    </div>
  );
}
