import { useMemo, useState } from 'react';
import { Flame, Package, Search, Timer } from 'lucide-react';
import { MaterialIconSvg } from '../../components/MaterialIconSvg';
import { useGameState } from '../../context/GameStateContext';
import { ALLOY_RECIPES, MATERIALS } from '../../data/materials';
import type { MaterialFamily } from '../../types/wiki';
import { computeSmeltDurationEstimate, formatCraftDuration } from '../../utils/forgeSimulator';
import {
  ALL_PURITY_IDS,
  estimateSmeltInheritedPurity,
  PURITY_GRADE_SPECS,
} from '../../utils/materialPurity';
import { SILO_FAMILIES } from './ForgeVisualPickers';

interface CrucibleSmeltingPanelProps {
  cruciblePower: number;
  totalSiloUnits: number;
  forgeStatusMsg: string | null;
  setForgeStatusMsg: (msg: string | null) => void;
  onRequestClose?: () => void;
}

export function CrucibleSmeltingPanel({
  cruciblePower,
  totalSiloUnits,
  forgeStatusMsg,
  setForgeStatusMsg,
  onRequestClose,
}: CrucibleSmeltingPanelProps) {
  const { state, startSmeltJob, dismissSmeltNotice } = useGameState();
  const [siloSearch, setSiloSearch] = useState<string>('');
  const [siloFamily, setSiloFamily] = useState<'All' | MaterialFamily>('All');

  const siloInventoryEntries = useMemo(() => {
    const q = siloSearch.trim().toLowerCase();
    return MATERIALS.map((mat) => {
      const buckets = state.materialPurities[mat.id];
      const puritySum = buckets
        ? ALL_PURITY_IDS.reduce((sum, pid) => sum + (buckets[pid] ?? 0), 0)
        : 0;
      const totalOwned = Math.max(puritySum, state.materials[mat.id] ?? 0);
      return { mat, buckets, totalOwned };
    })
      .filter(({ totalOwned }) => totalOwned > 0)
      .filter(({ mat }) => siloFamily === 'All' || mat.family === siloFamily)
      .filter(({ mat }) => {
        if (!q) return true;
        return (
          mat.name.toLowerCase().includes(q) ||
          mat.family.toLowerCase().includes(q) ||
          mat.rarityLabel.toLowerCase().includes(q) ||
          mat.statBiases.some((sb) => sb.toLowerCase().includes(q))
        );
      });
  }, [state.materialPurities, state.materials, siloSearch, siloFamily]);

  return (
    <div className="space-y-6">
      {forgeStatusMsg && (
        <div className="rounded-xl border border-amber-500/35 bg-[#1B160D] px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>{forgeStatusMsg}</span>
          <button
            onClick={() => setForgeStatusMsg(null)}
            className="text-stone-400 hover:text-white text-[11px] font-mono shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Panel 1: Crucible Alloy Smelting */}
      <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F3EFE6] flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>Crucible Alloy Smelting</span>
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Refine expedition ores and reagents into shop-locked alloys stored directly in your Workshop Silo.
            </p>
          </div>
          <div className="text-xs font-mono text-emerald-300">
            Workshop Furnace/Crucible Tier: {cruciblePower}
          </div>
        </div>

        {state.activeSmeltJob && (
          <div className="rounded-xl border border-amber-400/45 bg-[#1C160C] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <Timer className="w-4 h-4 animate-pulse" />
                <span>
                  Crucible Smelting +{state.activeSmeltJob.outputQty}× {state.activeSmeltJob.recipeName}
                </span>
              </div>
              <span className="font-mono tabular-nums font-bold text-amber-200">
                {formatCraftDuration(state.activeSmeltJob.remainingSeconds)} left
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      ((state.activeSmeltJob.totalSeconds - state.activeSmeltJob.remainingSeconds) /
                        Math.max(1, state.activeSmeltJob.totalSeconds)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
            <div className="text-[11px] text-stone-400">
              Crucible is busy on the furnace workstation — you can inspect recipes, but cannot start another alloy smelt until finished.
            </div>
          </div>
        )}

        {state.completedSmeltNotice && (
          <div className="rounded-xl border border-emerald-500/45 bg-[#102119] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-200">
            <span>
              Finished smelting{' '}
              <strong>
                +{state.completedSmeltNotice.outputQty}× {state.completedSmeltNotice.recipeName}
              </strong>
              {state.completedSmeltNotice.outputPurity && (
                <span className="ml-1.5 font-mono text-emerald-300">
                  [{PURITY_GRADE_SPECS[state.completedSmeltNotice.outputPurity].shortLabel}]
                </span>
              )}{' '}
              — deposited into your Workshop Silo!
            </span>
            <button
              onClick={dismissSmeltNotice}
              className="text-[11px] font-mono text-emerald-300 hover:text-white cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {ALLOY_RECIPES.map((rec) => {
            const outputMat = MATERIALS.find((m) => m.id === rec.outputMaterialId);
            const outputOwned = state.materials[rec.outputMaterialId] ?? 0;
            const fuelMat = MATERIALS.find((m) => m.id === rec.fuelMaterialId);
            const fuelOwned = state.materials[rec.fuelMaterialId] ?? 0;
            const fluxMat = rec.fluxMaterialId
              ? MATERIALS.find((m) => m.id === rec.fluxMaterialId)
              : null;
            const fluxOwned = rec.fluxMaterialId
              ? state.materials[rec.fluxMaterialId] ?? 0
              : 1;

            const hasInputs = rec.inputRequirements.every((req) => {
              const buckets = state.materialPurities[req.materialId];
              const pSum = buckets
                ? ALL_PURITY_IDS.reduce((s, pid) => s + (buckets[pid] ?? 0), 0)
                : 0;
              const own = Math.max(pSum, state.materials[req.materialId] ?? 0);
              return own >= req.qty;
            });
            const hasFuel = fuelOwned >= 1;
            const hasFlux = !rec.fluxMaterialId || fluxOwned >= 1;
            const hasCapacity = cruciblePower >= rec.minFurnaceTier;
            const canSmelt =
              !state.activeSmeltJob && hasInputs && hasFuel && hasFlux && hasCapacity;
            const smeltEst = computeSmeltDurationEstimate({
              recipe: rec,
              fuel: fuelMat ?? null,
              mainXp: state.xp.mainXp,
              cruciblePower,
            });
            const inputCostSum =
              rec.inputRequirements.reduce((sum, req) => {
                const m = MATERIALS.find((mat) => mat.id === req.materialId);
                return sum + (m?.baseMarketCost ?? 0) * req.qty;
              }, 0) +
              (fluxMat?.baseMarketCost ?? 0) +
              (fuelMat?.baseMarketCost ?? 0);
            const outputUnitCost = outputMat?.baseMarketCost ?? 0;
            const outputTotalValue = outputUnitCost * rec.outputQty;
            const allReqs = [
              ...rec.inputRequirements,
              ...(rec.fluxMaterialId ? [{ materialId: rec.fluxMaterialId, qty: 1 }] : []),
              { materialId: rec.fuelMaterialId, qty: 1 },
            ];
            const expectedPurity = estimateSmeltInheritedPurity(
              allReqs,
              state.materialPurities,
              state.materials
            );
            const expectedPuritySpec = PURITY_GRADE_SPECS[expectedPurity];

            return (
              <div
                key={rec.id}
                className="rounded-xl border border-slate-400/15 bg-[#181C24] p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-3">
                  {/* Output Alloy Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {outputMat && (
                        <MaterialIconSvg material={outputMat} className="w-11 h-11 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                          {rec.name}
                        </div>
                        <div className="text-[11px] font-mono text-stone-400">
                          {outputMat ? `Tier ${outputMat.tier} · ${outputMat.rarityLabel}` : 'Alloy'} · Own{' '}
                          <span className="text-emerald-300 font-semibold">{outputOwned}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                        +{rec.outputQty}×
                      </div>
                      <div className="font-mono text-[10px] text-sky-300 tabular-nums inline-flex items-center gap-1">
                        <Timer className="w-3 h-3" />
                        <span>~{formatCraftDuration(smeltEst.totalSeconds)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Input Ingredients */}
                  <div className="space-y-1.5 border-t border-slate-400/10 pt-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                      Required Ingredients
                    </div>
                    {rec.inputRequirements.map((req) => {
                      const reqMat = MATERIALS.find((m) => m.id === req.materialId);
                      const buckets = state.materialPurities[req.materialId];
                      const pSum = buckets
                        ? ALL_PURITY_IDS.reduce((s, pid) => s + (buckets[pid] ?? 0), 0)
                        : 0;
                      const owned = Math.max(pSum, state.materials[req.materialId] ?? 0);
                      const enough = owned >= req.qty;
                      return (
                        <div
                          key={req.materialId}
                          className="flex items-center justify-between gap-2 rounded-md bg-[#12151C] px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {reqMat && (
                              <MaterialIconSvg material={reqMat} className="w-6 h-6 shrink-0" />
                            )}
                            <span className="text-stone-200 truncate">
                              {reqMat?.name ?? req.materialId}
                            </span>
                          </div>
                          <span
                            className={`font-mono tabular-nums shrink-0 font-semibold ${
                              enough ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {owned} / {req.qty}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Fuel, Flux & Furnace Tier */}
                  <div className="space-y-1 text-[11px] font-mono border-t border-slate-400/10 pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400 truncate">
                        Fuel: {fuelMat?.name ?? rec.fuelMaterialId}
                      </span>
                      <span className={hasFuel ? 'text-emerald-400' : 'text-rose-400'}>
                        {fuelOwned}/1
                      </span>
                    </div>
                    {fluxMat && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-stone-400 truncate">Flux/Quench: {fluxMat.name}</span>
                        <span className={hasFlux ? 'text-emerald-400' : 'text-rose-400'}>
                          {fluxOwned}/1
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">
                        Furnace Tier {rec.minFurnaceTier}+ · {rec.heatBand}°
                      </span>
                      <span className={hasCapacity ? 'text-emerald-400' : 'text-rose-400'}>
                        {hasCapacity ? `Tier ${cruciblePower} Ready` : `Need Tier ${rec.minFurnaceTier}`}
                      </span>
                    </div>
                  </div>

                  {/* Economics: Total Input Cost vs 1.25x Smelted Output + Inherited Purity */}
                  <div className="rounded-lg bg-[#12151C] border border-amber-500/20 p-2.5 space-y-1 text-[11px] font-mono">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-400">Total Input Value</span>
                      <span className="text-stone-200 tabular-nums">
                        {inputCostSum.toLocaleString()}g
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-amber-300">Smelt Output (1.25×)</span>
                      <span className="text-emerald-300 font-semibold tabular-nums">
                        {rec.outputQty}× {outputUnitCost.toLocaleString()}g ={' '}
                        {outputTotalValue.toLocaleString()}g
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-400/10">
                      <span className="text-stone-400">Output Purity</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] ${expectedPuritySpec.badgeClass}`}>
                        {hasInputs && hasFuel && hasFlux
                          ? `Inherits ${expectedPuritySpec.shortLabel}`
                          : 'Inherits Avg Input'}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-stone-400 leading-relaxed">
                    {rec.inheritedEffects.join(' · ')}
                  </div>
                </div>

                <button
                  disabled={Boolean(state.activeSmeltJob)}
                  onClick={() => {
                    const res = startSmeltJob(rec.id, smeltEst.totalSeconds);
                    setForgeStatusMsg(res.message);
                    if (res.ok) {
                      onRequestClose?.();
                    }
                  }}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    state.activeSmeltJob
                      ? 'bg-[#12151C] border border-slate-400/20 text-stone-500 cursor-not-allowed'
                      : canSmelt
                      ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer'
                      : 'bg-[#12151C] border border-slate-400/20 text-stone-300 hover:border-amber-500/40 cursor-pointer'
                  }`}
                >
                  {state.activeSmeltJob
                    ? `Crucible Busy (${formatCraftDuration(state.activeSmeltJob.remainingSeconds)})`
                    : `Smelt +${rec.outputQty}× ${rec.name} (${formatCraftDuration(smeltEst.totalSeconds)})`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Panel 2: Workshop Silo Inventory */}
      <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F3EFE6] flex items-center gap-2">
              <Package className="w-4 h-4 text-sky-300" />
              <span>Workshop Silo Inventory</span>
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              All owned ores, hardwoods, hides, monster cores, gemstones, and hearth consumables sorted with 6-grade purity counts.
            </p>
          </div>
          <div className="text-xs font-mono text-amber-300 tabular-nums">
            {siloInventoryEntries.length} Shown · {totalSiloUnits} Total Units
          </div>
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={siloSearch}
              onChange={(e) => setSiloSearch(e.target.value)}
              placeholder="Search owned silo materials by name, family, rarity, or stat bias..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SILO_FAMILIES.map((fam) => (
              <button
                key={fam}
                onClick={() => setSiloFamily(fam)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  siloFamily === fam
                    ? 'bg-amber-500 text-[#0B0D11]'
                    : 'bg-[#181C24] text-stone-300 hover:text-white'
                }`}
              >
                {fam}
              </button>
            ))}
          </div>
        </div>

        {siloInventoryEntries.length === 0 ? (
          <div className="rounded-lg border border-slate-400/15 bg-[#181C24] p-6 text-center text-xs text-stone-400">
            No owned materials match this filter in your Workshop Silo. Run expeditions or visit the Town Market to restock.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {siloInventoryEntries.map(({ mat, buckets, totalOwned }) => {
              const nonZeroPurities = ALL_PURITY_IDS.filter(
                (pid) => (buckets?.[pid] ?? 0) > 0
              ).map((pid) => ({
                pid,
                count: buckets?.[pid] ?? 0,
                spec: PURITY_GRADE_SPECS[pid],
              }));

              return (
                <div
                  key={mat.id}
                  className="rounded-xl border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MaterialIconSvg material={mat} className="w-11 h-11 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-[#F3EFE6] truncate">
                          {mat.name}
                        </div>
                        <div className="text-[11px] font-mono text-stone-400 truncate">
                          Tier {mat.tier} · {mat.rarityLabel}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-bold text-amber-300 shrink-0">
                      {totalOwned}×
                    </span>
                  </div>

                  <div className="border-t border-slate-400/10 pt-2 flex flex-wrap gap-1.5 text-[10px] font-mono">
                    {nonZeroPurities.length > 0 ? (
                      nonZeroPurities.map(({ pid, count, spec }) => (
                        <span
                          key={pid}
                          className={`px-1.5 py-0.5 rounded border ${spec.badgeClass} tabular-nums`}
                        >
                          {pid}: {count}
                        </span>
                      ))
                    ) : (
                      <span className="text-stone-400 tabular-nums">
                        Stock: {totalOwned}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
