import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Flame, Layers, Search, Sparkles } from 'lucide-react';
import { DictionaryIcon } from '../components/DictionaryIcon';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import { GAME_DICTIONARY, type DictionaryCategory } from '../data/dictionary';
import { ALLOY_RECIPES, EQUIPMENT_SETS, MATERIALS } from '../data/materials';
import { PURITY_TIERS } from '../data/systemsAndLore';
import type { MaterialFamily } from '../types/wiki';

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
  const [section, setSection] = useState<'dictionary' | 'materials' | 'sets'>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [dictCat, setDictCat] = useState<'All' | DictionaryCategory>('All');
  const [dictSearch, setDictSearch] = useState('');
  const [family, setFamily] = useState<'All' | MaterialFamily>('All');
  const [matSearch, setMatSearch] = useState('');

  const filteredDict = useMemo(() => {
    const q = dictSearch.trim().toLowerCase();
    return GAME_DICTIONARY.filter((entry) => {
      if (dictCat !== 'All' && entry.category !== dictCat) return false;
      if (q) {
        return (
          entry.term.toLowerCase().includes(q) ||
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
  }, [family, matSearch]);

  return (
    <div className="space-y-10">
      {/* Header & Sub-Navigation */}
      <section className="rounded-xl border border-amber-500/20 bg-[#12151C] p-6 lg:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-mono text-amber-400">
              Complete Medieval RPG Reference · Terms, Formulas, Painted Materials &amp; Sets
            </div>
            <div className="flex items-center gap-3">
              <DictionaryIcon className="w-11 h-11" />
              <h1 className="font-display text-3xl font-bold text-[#F3EFE6]">
                Game Dictionary, Materials &amp; Sets Codex
              </h1>
            </div>
            <p className="text-sm text-stone-300 leading-relaxed">
              Explore every mechanical term, combat/forging formula, all{' '}
              <strong className="text-stone-100">{MATERIALS.length} free-mix materials</strong>{' '}
              with painted RPG icons, 6 material purities, Crucible alloys, and named Equipment Sets.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#0B0D11] border border-slate-400/15 shrink-0">
            {[
              { id: 'dictionary', label: `Game Dictionary (${GAME_DICTIONARY.length})` },
              { id: 'materials', label: `Materials & Alloys (${MATERIALS.length})` },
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
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dictSearch}
                onChange={(e) => setDictSearch(e.target.value)}
                placeholder="Search dictionary terms (e.g. Slag, Readiness, Ignite, Weight, Auction, Guild, Weight)..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
              />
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
                  {cat}
                </button>
              ))}
            </div>
          </div>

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
                          setDictSearch(rel.split(' ')[0]);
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
        </section>
      )}

      {/* SECTION 2: MATERIALS, PURITIES & ALLOYS */}
      {section === 'materials' && (
        <div className="space-y-10">
          <section className="space-y-5">
            <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={matSearch}
                  onChange={(e) => setMatSearch(e.target.value)}
                  placeholder="Filter by material, effect (Ignite, Lifesteal, Weight), or buyer..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                />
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
              {filteredMaterials.map((mat) => (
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
                      <span className="font-mono tabular-nums text-xs text-amber-400 shrink-0">
                        T{mat.tier} · {mat.baseMarketCost}g
                      </span>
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
              ))}
            </div>
          </section>

          <section className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-xl font-bold text-[#F3EFE6]">
                  Material Purity Tiers (Ore Refining)
                </h2>
              </div>
              <div className="rounded-xl border border-amber-500/15 bg-[#12151C] divide-y divide-slate-400/10">
                {PURITY_TIERS.map((p) => (
                  <div key={p.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-[#F3EFE6]">{p.id}</span>
                      <span className="font-mono tabular-nums text-xs text-amber-400">
                        {p.statMod} · {p.riskShift} · {p.traitBonus}
                      </span>
                    </div>
                    <p className="text-xs text-stone-400">{p.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-xl font-bold text-[#F3EFE6]">
                  Crucible Alloy Smelting Matrix
                </h2>
              </div>
              <div className="rounded-xl border border-amber-500/15 bg-[#12151C] divide-y divide-slate-400/10">
                {ALLOY_RECIPES.map((a) => (
                  <div key={a.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#F3EFE6]">{a.name}</span>
                      <span className="font-mono tabular-nums text-xs text-stone-400">
                        Furnace Tier {a.minFurnaceTier}+ · {a.heatBand}°
                      </span>
                    </div>
                    <div className="text-xs text-amber-300 font-mono">
                      {a.inputs.join(' + ')} ({a.fluxRequired})
                    </div>
                    <div className="text-xs text-stone-300">
                      Inherited Traits: {a.inheritedEffects.join(' · ')}
                    </div>
                    <div className="text-xs text-stone-400">{a.riskNote}</div>
                  </div>
                ))}
              </div>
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
              Not every blueprint belongs to a set. Assembling complete sets unlocks devastating
              combat synergies or massive Set Pedestal &amp; Auction payouts.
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
