import { CheckCircle2, Flame, FlaskConical, Lock, Sparkles, Waves } from 'lucide-react';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import { MaterialIconSvg } from '../../components/MaterialIconSvg';
import {
  computeScaledBlueprintResearchCost,
  useGameState,
  type BlueprintResearchPrereqStatus,
} from '../../context/GameStateContext';
import { EQUIPMENT_TYPES } from '../../data/blueprints';
import { getMaxGemSlotsForTier } from '../../data/enchantmentGems';
import { PURITY_TIERS, RISK_MODIFIERS } from '../../data/systemsAndLore';
import type { Blueprint, EquipmentTypeId, Material, MaterialPurityId } from '../../types/wiki';
import {
  getSlotSocketBadge,
  isSpecializedSocket,
  type ForgeProjection,
  type SlotSelection,
  type WorkshopLuckBreakdown,
} from '../../utils/forgeSimulator';
import { PURITY_GRADE_SPECS } from '../../utils/materialPurity';
import {
  getBlueprintXpRequiredForNextLevel,
  getMainLevelSpReward,
  getMainXpRequiredForNextLevel,
  getTypeXpRequiredForNextLevel,
  SKILL_POINTS_PER_LEVEL,
} from '../../utils/progressionXp';
import {
  BlueprintVisualPicker,
  EquipmentTypeVisualPicker,
  getAllowedMaterialsForSlot,
  MaterialVisualPicker,
  PurityVisualPicker,
} from './ForgeVisualPickers';

interface SlotSelectorPanelProps {
  freeTestMode: boolean;
  selectedType: EquipmentTypeId;
  blueprint: Blueprint;
  selectableBlueprints: Blueprint[];
  unlockedSet: Set<string>;
  isBlueprintUnlocked: boolean;
  prereqStatus: BlueprintResearchPrereqStatus;
  slots: SlotSelection[];
  slotColors: string[];
  slotMaterialIds: string[];
  fuel: Material;
  fuelId: string;
  fuelPurity: MaterialPurityId;
  selectableFuels: Material[];
  flux: Material | null;
  fluxId: string;
  fluxPurity: MaterialPurityId;
  selectableFluxes: Material[];
  quench: Material | null;
  quenchId: string;
  quenchPurity: MaterialPurityId;
  selectableQuenches: Material[];
  consumableUnits: number;
  activeMainXp: number;
  activeTypeXp: number;
  activeBlueprintXp: number;
  activeHammerTier: number;
  sandboxMainXp: number;
  sandboxTypeXp: number;
  sandboxBlueprintXp: number;
  sandboxHammerTier: number;
  executionSkill: number;
  sandboxLuck: number;
  activeRiskIds: string[];
  workshopLuck: WorkshopLuckBreakdown;
  projection: ForgeProjection;
  getMaterialOwnedQty: (matId: string) => number;
  handleTypeChange: (typeId: EquipmentTypeId) => void;
  handleSelectBlueprint: (bp: Blueprint) => void;
  handleQuickResearch: () => void;
  handleHoverMaterial: (material: Material | null, anchorEl?: HTMLElement | null) => void;
  updateSlotMaterial: (idx: number, matId: string) => void;
  updateSlotPurity: (idx: number, purity: MaterialPurityId) => void;
  setFuelId: (id: string) => void;
  setFuelPurity: (purity: MaterialPurityId) => void;
  setFluxId: (id: string) => void;
  setFluxPurity: (purity: MaterialPurityId) => void;
  setQuenchId: (id: string) => void;
  setQuenchPurity: (purity: MaterialPurityId) => void;
  setSandboxMainXp: (val: number) => void;
  setSandboxTypeXp: (val: number) => void;
  setSandboxBlueprintXp: (val: number) => void;
  setSandboxHammerTier: (val: number) => void;
  setExecutionSkill: (val: number) => void;
  setSandboxLuck: (val: number) => void;
  toggleRisk: (id: string) => void;
}

export function SlotSelectorPanel({
  freeTestMode,
  selectedType,
  blueprint,
  selectableBlueprints,
  unlockedSet,
  isBlueprintUnlocked,
  prereqStatus,
  slots,
  slotColors,
  slotMaterialIds,
  fuel,
  fuelId,
  fuelPurity,
  selectableFuels,
  flux,
  fluxId,
  fluxPurity,
  selectableFluxes,
  quench,
  quenchId,
  quenchPurity,
  selectableQuenches,
  consumableUnits,
  activeMainXp,
  activeTypeXp,
  activeBlueprintXp,
  activeHammerTier,
  sandboxMainXp,
  sandboxTypeXp,
  sandboxBlueprintXp,
  sandboxHammerTier,
  executionSkill,
  sandboxLuck,
  activeRiskIds,
  workshopLuck,
  projection,
  getMaterialOwnedQty,
  handleTypeChange,
  handleSelectBlueprint,
  handleQuickResearch,
  handleHoverMaterial,
  updateSlotMaterial,
  updateSlotPurity,
  setFuelId,
  setFuelPurity,
  setFluxId,
  setFluxPurity,
  setQuenchId,
  setQuenchPurity,
  setSandboxMainXp,
  setSandboxTypeXp,
  setSandboxBlueprintXp,
  setSandboxHammerTier,
  setExecutionSkill,
  setSandboxLuck,
  toggleRisk,
}: SlotSelectorPanelProps) {
  const { state, synergies, skillBonuses, dailyResearchEffortPerDay } = useGameState();
  const scaledResearch = computeScaledBlueprintResearchCost(
    blueprint,
    state,
    synergies,
    skillBonuses
  );
  const scaledSpCost = blueprint.isStarter
    ? 0
    : Math.max(
        1,
        Math.round(
          prereqStatus.requiredResearchXp *
            Math.max(0.55, 1 - skillBonuses.researchSpDiscountPct / 100)
        )
      );
  const estimatedResearchDays = blueprint.isStarter
    ? 0
    : Math.max(1, Math.ceil(scaledResearch.requiredEffort / dailyResearchEffortPerDay));

  return (
    <div className="lg:col-span-7 space-y-6">
      {/* 1. Blueprint Selector */}
      <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#F3EFE6]">
            1. Blueprint &amp; Fixed Slot Quantities
          </h2>
          <div className="flex items-center gap-2 text-xs font-mono">
            {isBlueprintUnlocked ? (
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-rose-400">
                <Lock className="w-3.5 h-3.5" /> Locked
              </span>
            )}
            <span className="text-amber-400">
              · Diff {blueprint.difficulty} · {blueprint.maxMaterialSlots} Slots
            </span>
            {getMaxGemSlotsForTier(blueprint.tier) > 0 && (
              <span className="px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-300">
                {getMaxGemSlotsForTier(blueprint.tier)} Gem Slots
              </span>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-stone-400 mb-1">
              Equipment Type ({EQUIPMENT_TYPES.length})
            </label>
            <EquipmentTypeVisualPicker
              value={selectedType}
              onChange={handleTypeChange}
              unlockedSet={unlockedSet}
              freeTestMode={freeTestMode}
            />
          </div>
          <div>
            <label className="block text-xs text-stone-400 mb-1">
              Blueprint ({selectableBlueprints.length}{' '}
              {freeTestMode ? 'in Type' : 'Unlocked'})
            </label>
            <BlueprintVisualPicker
              selectedBlueprint={blueprint}
              blueprints={selectableBlueprints}
              unlockedSet={unlockedSet}
              freeTestMode={freeTestMode}
              onSelect={handleSelectBlueprint}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-400/10">
          <div className="flex items-center gap-4 min-w-0">
            <EquipmentSvg
              typeId={blueprint.typeId}
              blueprint={blueprint}
              name={blueprint.name}
              silhouette={blueprint.silhouette}
              tier={blueprint.tier}
              slotColors={slotColors}
              slotMaterialIds={slotMaterialIds}
              className="w-16 h-16 shrink-0"
            />
            <div className="text-xs text-stone-300 space-y-1">
              <div>{blueprint.lore}</div>
              <div className="text-sky-300">{blueprint.mechanicalNotes}</div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-amber-300/90">
                <span>Band: {blueprint.archetypeDifficultyBand}</span>
                <span>·</span>
                <span>Max Quality: {projection.maxQualityLabel}</span>
                <span>·</span>
                <span>
                  {blueprint.primaryStatLabel} Cap: {projection.statCeilingValue}
                </span>
              </div>
              <div className="text-stone-400">
                {blueprint.isStarter
                  ? 'Starter Blueprint (Available Day 1 · 0g · 0 SP Research)'
                  : `Research Cost: ${scaledResearch.goldCost.toLocaleString()}g · ${scaledSpCost} SP · ${scaledResearch.requiredEffort.toLocaleString()} Effort (~${estimatedResearchDays}d)${
                      blueprint.researchCost.prerequisiteName
                        ? ` · Prereq: ${blueprint.researchCost.prerequisiteName}${
                            blueprint.requiredParentQuality
                              ? ` (${blueprint.requiredParentQuality}+)`
                              : ''
                          }`
                        : ''
                    } · Req Lv ${blueprint.requiredMainXpLevel}/${blueprint.requiredTypeXpLevel}`}
              </div>
            </div>
          </div>

          {!freeTestMode && !isBlueprintUnlocked && (
            <button
              onClick={handleQuickResearch}
              disabled={!prereqStatus.ok}
              title={prereqStatus.reason ?? undefined}
              className="px-3 py-2 rounded-lg border border-amber-500/50 bg-[#181C24] hover:bg-amber-500/15 disabled:opacity-45 text-xs font-semibold text-amber-300 shrink-0 cursor-pointer"
            >
              {state.activeResearch?.blueprintId === blueprint.id
                ? 'Researching...'
                : !prereqStatus.ok
                ? 'Prereqs Unmet'
                : `Queue Research (${scaledResearch.goldCost.toLocaleString()}g + ${scaledSpCost} SP)`}
            </button>
          )}
        </div>
      </section>

      {/* 2. Typed & Specialized Socket Material Slots + Partitioned Fuel, Flux & Quench */}
      <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#F3EFE6]">
            2. Materials, Sockets, Fuel, Flux &amp; Quench
          </h2>
          <span className="text-xs text-stone-400">
            {blueprint.slotSpecs.some((s) => isSpecializedSocket(s.kind))
              ? 'Specialized sockets awaken elemental & arcane affixes'
              : 'Starter structural slots (no core/gem sockets)'}
          </span>
        </div>

        <div className="space-y-3">
          {slots.map((slot, idx) => {
            const qty = blueprint.slotQuantities[idx] ?? 1;
            const spec = blueprint.slotSpecs[idx];
            const specialized = spec ? isSpecializedSocket(spec.kind) : false;
            const allowedMaterials = getAllowedMaterialsForSlot(spec);
            const selectableMaterials = freeTestMode
              ? allowedMaterials
              : allowedMaterials.filter((m) => getMaterialOwnedQty(m.id) > 0);
            const owned = getMaterialOwnedQty(slot.material.id);
            const purityOwned = state.materialPurities[slot.material.id]?.[slot.purity] ?? 0;
            const enough = freeTestMode || owned >= qty;
            const displaySelectedMaterial =
              freeTestMode || selectableMaterials.some((m) => m.id === slot.material.id)
                ? slot.material
                : selectableMaterials[0] ?? null;
            return (
              <div
                key={idx}
                className={`grid sm:grid-cols-12 gap-2.5 items-center rounded-lg border p-3 ${
                  specialized
                    ? 'bg-[#191524] border-purple-500/30'
                    : 'bg-[#181C24] border-slate-400/10'
                }`}
              >
                <div
                  onMouseEnter={(e) => handleHoverMaterial(slot.material, e.currentTarget)}
                  onMouseLeave={() => handleHoverMaterial(null)}
                  className="sm:col-span-3 flex items-center gap-2.5 min-w-0 rounded-md p-0.5 hover:bg-white/[0.03] transition-colors cursor-help"
                >
                  <MaterialIconSvg material={slot.material} className="w-9 h-9 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-stone-200 truncate">
                        {spec?.label ?? `Slot ${idx + 1}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono">
                      <span className={specialized ? 'text-purple-300' : 'text-stone-400'}>
                        {spec ? getSlotSocketBadge(spec.kind) : 'Slot'}
                      </span>
                      <span>·</span>
                      <span className={enough ? 'text-amber-400' : 'text-rose-400'}>
                        {qty}u {!freeTestMode && `(${owned})`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-5">
                  <MaterialVisualPicker
                    selectedMaterial={displaySelectedMaterial}
                    selectedValueId={displaySelectedMaterial?.id ?? ''}
                    materials={selectableMaterials}
                    getOwnedQty={getMaterialOwnedQty}
                    freeTestMode={freeTestMode}
                    onSelect={(matId) => updateSlotMaterial(idx, matId)}
                    onHoverMaterial={handleHoverMaterial}
                    emptyLabel={`No owned ${spec?.label ?? 'slot'} material`}
                  />
                </div>

                <div className="sm:col-span-4">
                  <PurityVisualPicker
                    selectedPurity={slot.purity}
                    materialId={slot.material.id}
                    materialPurities={state.materialPurities}
                    materialsTotal={state.materials}
                    freeTestMode={freeTestMode}
                    onSelect={(purity) => updateSlotPurity(idx, purity)}
                    ariaLabel={`${spec?.label ?? `Slot ${idx + 1}`} Quality`}
                    getSubtitle={(purity) => {
                      const tierMeta = PURITY_TIERS.find((p) => p.id === purity);
                      const gSpec = PURITY_GRADE_SPECS[purity];
                      return `${tierMeta?.statMod ?? '+0% Stats'} · ${gSpec.classBreakthroughMult}× Odds`;
                    }}
                  />
                  {!freeTestMode && enough && purityOwned < qty && (
                    <div className="text-[10px] text-amber-300/90 mt-0.5">
                      Uses available silo grades on strike
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Separate 1: Hearth Fuel */}
          {(() => {
            const fuelOwnedTotal = getMaterialOwnedQty(fuel.id);
            const fuelPurityOwned = state.materialPurities[fuel.id]?.[fuelPurity] ?? 0;
            const fuelHint: Record<MaterialPurityId, string> = {
              Cracked: '-6° Heat · +4% Slag · +10% Time',
              Impure: '-3° Heat · +2% Slag · +5% Time',
              Standard: 'Baseline Heat & Burn',
              Pure: '+5° Heat · -2% Slag · -6% Time',
              Radiant: '+10° Heat · -4% Slag · -12% Time',
              Primordial: '+16° Heat · -6% Slag · -18% Time',
            };
            return (
              <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-orange-500/25 p-3">
                <div
                  onMouseEnter={(e) => handleHoverMaterial(fuel, e.currentTarget)}
                  onMouseLeave={() => handleHoverMaterial(null)}
                  className="sm:col-span-3 flex items-center gap-2.5 rounded-md p-0.5 hover:bg-white/[0.03] transition-colors cursor-help"
                >
                  <MaterialIconSvg material={fuel} className="w-9 h-9 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-semibold text-orange-300">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Hearth Fuel</span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Needs {consumableUnits}× {!freeTestMode && `(Own ${fuelOwnedTotal})`}
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-5">
                  <MaterialVisualPicker
                    selectedMaterial={
                      freeTestMode || selectableFuels.some((f) => f.id === fuel.id)
                        ? fuel
                        : selectableFuels[0] ?? null
                    }
                    selectedValueId={fuelId}
                    materials={selectableFuels}
                    getOwnedQty={getMaterialOwnedQty}
                    freeTestMode={freeTestMode}
                    onSelect={setFuelId}
                    onHoverMaterial={handleHoverMaterial}
                    emptyLabel="No Hearth Fuel owned in Silo"
                    searchPlaceholder="Search hearth fuel..."
                  />
                </div>
                <div className="sm:col-span-4">
                  <PurityVisualPicker
                    selectedPurity={fuelPurity}
                    materialId={fuel.id}
                    materialPurities={state.materialPurities}
                    materialsTotal={state.materials}
                    freeTestMode={freeTestMode}
                    onSelect={setFuelPurity}
                    ariaLabel="Hearth Fuel Quality"
                    getSubtitle={(purity) => fuelHint[purity]}
                  />
                  {!freeTestMode && fuelOwnedTotal >= consumableUnits && fuelPurityOwned < consumableUnits && (
                    <div className="text-[10px] text-amber-300/90 mt-0.5">
                      Uses available silo grades on strike
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Separate 2: Crucible Flux */}
          {(() => {
            const fluxOwnedTotal = flux ? getMaterialOwnedQty(flux.id) : 0;
            const fluxPurityOwned = flux ? (state.materialPurities[flux.id]?.[fluxPurity] ?? 0) : 0;
            const fluxHint: Record<MaterialPurityId, string> = {
              Cracked: '0.72× Slag Mitigation',
              Impure: '0.88× Slag Mitigation',
              Standard: '1.00× Slag Mitigation',
              Pure: '1.24× Slag Mitigation',
              Radiant: '1.50× Slag Mitigation',
              Primordial: '1.85× Slag Mitigation',
            };
            return (
              <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-slate-400/20 p-3">
                <div
                  onMouseEnter={(e) => flux && handleHoverMaterial(flux, e.currentTarget)}
                  onMouseLeave={() => handleHoverMaterial(null)}
                  className={`sm:col-span-3 flex items-center gap-2.5 rounded-md p-0.5 ${
                    flux ? 'hover:bg-white/[0.03] transition-colors cursor-help' : ''
                  }`}
                >
                  {flux ? (
                    <MaterialIconSvg material={flux} className="w-9 h-9 shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[#0B0D11] border border-slate-400/20 flex items-center justify-center shrink-0">
                      <FlaskConical className="w-4 h-4 text-stone-500" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-semibold text-stone-200">
                      <FlaskConical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      <span className="truncate">Crucible Flux</span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Reduces slag {flux && !freeTestMode ? `(Own ${fluxOwnedTotal})` : '(Optional)'}
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-5">
                  <MaterialVisualPicker
                    selectedMaterial={flux}
                    selectedValueId={fluxId}
                    materials={selectableFluxes}
                    getOwnedQty={getMaterialOwnedQty}
                    freeTestMode={freeTestMode}
                    onSelect={setFluxId}
                    onHoverMaterial={handleHoverMaterial}
                    allowNone
                    noneLabel="No Crucible Flux (0g · Standard Impurity Risk)"
                    noneIcon={
                      <div className="w-7 h-7 rounded-md bg-[#181C24] border border-slate-400/20 flex items-center justify-center shrink-0">
                        <FlaskConical className="w-3.5 h-3.5 text-stone-500" />
                      </div>
                    }
                    emptyLabel="No Crucible Flux owned in Silo"
                    searchPlaceholder="Search crucible flux..."
                  />
                </div>
                <div className="sm:col-span-4">
                  <PurityVisualPicker
                    selectedPurity={fluxPurity}
                    materialId={flux?.id ?? ''}
                    materialPurities={state.materialPurities}
                    materialsTotal={state.materials}
                    freeTestMode={freeTestMode}
                    onSelect={setFluxPurity}
                    disabled={!flux}
                    disabledLabel="None (Select Flux first)"
                    ariaLabel="Crucible Flux Quality"
                    getSubtitle={(purity) => fluxHint[purity]}
                  />
                  {flux && !freeTestMode && fluxOwnedTotal >= 1 && fluxPurityOwned < 1 && (
                    <div className="text-[10px] text-amber-300/90 mt-0.5">
                      Uses available silo grades on strike
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Separate 3: Quench Medium */}
          {(() => {
            const quenchOwnedTotal = quench ? getMaterialOwnedQty(quench.id) : 0;
            const quenchPurityOwned = quench
              ? (state.materialPurities[quench.id]?.[quenchPurity] ?? 0)
              : 0;
            const quenchHint: Record<MaterialPurityId, string> = {
              Cracked: '0.74× Crack & Trait Power',
              Impure: '0.90× Crack & Trait Power',
              Standard: '1.00× Crack & Trait Power',
              Pure: '1.22× Crack & Trait Power',
              Radiant: '1.46× Crack & Trait Power',
              Primordial: '1.75× Crack & Trait Power',
            };
            return (
              <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-sky-500/25 p-3">
                <div
                  onMouseEnter={(e) => quench && handleHoverMaterial(quench, e.currentTarget)}
                  onMouseLeave={() => handleHoverMaterial(null)}
                  className={`sm:col-span-3 flex items-center gap-2.5 rounded-md p-0.5 ${
                    quench ? 'hover:bg-white/[0.03] transition-colors cursor-help' : ''
                  }`}
                >
                  {quench ? (
                    <MaterialIconSvg material={quench} className="w-9 h-9 shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[#0B0D11] border border-slate-400/20 flex items-center justify-center shrink-0">
                      <Waves className="w-4 h-4 text-stone-500" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-semibold text-sky-300">
                      <Waves className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Quench Medium</span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Traits vs. cracks{' '}
                      {quench && !freeTestMode ? `(Own ${quenchOwnedTotal})` : '(Optional)'}
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-5">
                  <MaterialVisualPicker
                    selectedMaterial={quench}
                    selectedValueId={quenchId}
                    materials={selectableQuenches}
                    getOwnedQty={getMaterialOwnedQty}
                    freeTestMode={freeTestMode}
                    onSelect={setQuenchId}
                    onHoverMaterial={handleHoverMaterial}
                    allowNone
                    noneLabel="Plain Water Trough (0g · +0% Trait Bonus)"
                    noneIcon={
                      <div className="w-7 h-7 rounded-md bg-[#181C24] border border-slate-400/20 flex items-center justify-center shrink-0">
                        <Waves className="w-3.5 h-3.5 text-stone-500" />
                      </div>
                    }
                    emptyLabel="No Quench Medium owned in Silo"
                    searchPlaceholder="Search quench medium..."
                  />
                </div>
                <div className="sm:col-span-4">
                  <PurityVisualPicker
                    selectedPurity={quenchPurity}
                    materialId={quench?.id ?? ''}
                    materialPurities={state.materialPurities}
                    materialsTotal={state.materials}
                    freeTestMode={freeTestMode}
                    onSelect={setQuenchPurity}
                    disabled={!quench}
                    disabledLabel="Plain Water (Default Standard)"
                    ariaLabel="Quench Medium Quality"
                    getSubtitle={(purity) => quenchHint[purity]}
                  />
                  {quench && !freeTestMode && quenchOwnedTotal >= 1 && quenchPurityOwned < 1 && (
                    <div className="text-[10px] text-amber-300/90 mt-0.5">
                      Uses available silo grades on strike
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 3. 3-Tier XP, Forged Hammer & Risk Modifiers */}
      <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#F3EFE6]">
            3. Three-Tier Experience, Hammer &amp; Risk Modifiers
          </h2>
          <span className="text-xs font-mono text-stone-400">
            {freeTestMode ? 'Sandbox Sliders' : 'Live Character XP'}
          </span>
        </div>

        {freeTestMode ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { label: 'Main Blacksmith XP', value: sandboxMainXp, set: setSandboxMainXp, min: 1, max: 200, unit: 'Lv' },
              { label: `${blueprint.typeName} Type XP`, value: sandboxTypeXp, set: setSandboxTypeXp, min: 1, max: 200, unit: 'Lv' },
              { label: 'Blueprint-Specific XP', value: sandboxBlueprintXp, set: setSandboxBlueprintXp, min: 0, max: 150, unit: 'Lv' },
              { label: 'Equipped Forge Hammer Tier', value: sandboxHammerTier, set: setSandboxHammerTier, min: 1, max: 10, unit: 'Tier' },
            ].map((ctrl) => (
              <div key={ctrl.label} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-stone-300">{ctrl.label}</span>
                  <span className="font-mono tabular-nums text-amber-400">
                    {ctrl.unit === 'Tier' ? `Tier +${ctrl.value} / ${ctrl.max}` : `Lv ${ctrl.value} / ${ctrl.max}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  value={ctrl.value}
                  onChange={(e) => ctrl.set(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                <div className="flex items-center justify-between text-stone-400">
                  <span>Main Level</span>
                  <span className="font-mono text-[10px] text-fuchsia-300">
                    +{getMainLevelSpReward(activeMainXp)} SP/Lv
                  </span>
                </div>
                <div className="font-mono text-base font-semibold text-amber-300">
                  Lv {activeMainXp} <span className="text-[11px] text-stone-500">/200</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                  <div
                    className="h-full bg-sky-400"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (state.xp.mainProgress /
                            Math.max(1, getMainXpRequiredForNextLevel(activeMainXp))) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[10px] font-mono text-stone-400">
                  {state.xp.mainProgress}/{getMainXpRequiredForNextLevel(activeMainXp)} XP (Hardest)
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-stone-400">
                  <span className="truncate">{blueprint.typeName}</span>
                  <span className="font-mono text-[10px] text-fuchsia-300 shrink-0">
                    +{SKILL_POINTS_PER_LEVEL.type} SP/Lv
                  </span>
                </div>
                <div className="font-mono text-base font-semibold text-amber-300">
                  Lv {activeTypeXp} <span className="text-[11px] text-stone-500">/200</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((state.xp.typeProgress[blueprint.typeId] ?? 0) /
                            Math.max(1, getTypeXpRequiredForNextLevel(activeTypeXp))) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[10px] font-mono text-stone-400">
                  {state.xp.typeProgress[blueprint.typeId] ?? 0}/
                  {getTypeXpRequiredForNextLevel(activeTypeXp)} XP
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                <div className="flex items-center justify-between text-stone-400">
                  <span>Blueprint Lv</span>
                  <span className="font-mono text-[10px] text-fuchsia-300">
                    +{SKILL_POINTS_PER_LEVEL.blueprint} SP/Lv
                  </span>
                </div>
                <div className="font-mono text-base font-semibold text-amber-300">
                  Lv {activeBlueprintXp} <span className="text-[11px] text-stone-500">/150</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                  <div
                    className="h-full bg-emerald-400"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((state.xp.blueprintProgress[blueprint.id] ?? 0) /
                            Math.max(1, getBlueprintXpRequiredForNextLevel(activeBlueprintXp))) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[10px] font-mono text-stone-400">
                  {state.xp.blueprintProgress[blueprint.id] ?? 0}/
                  {getBlueprintXpRequiredForNextLevel(activeBlueprintXp)} XP (Fastest)
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                <div className="text-stone-400">Hammer &amp; SP Pool</div>
                <div className="font-mono text-base font-semibold text-sky-300">
                  Tier +{activeHammerTier} <span className="text-[11px] text-stone-500">/10</span>
                </div>
                <div className="font-mono text-xs font-semibold text-fuchsia-300 pt-1">
                  {state.xp.researchPoints} Skill Points (SP)
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-[#181C24] border border-emerald-500/20 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-300 font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Workshop Luck: {workshopLuck.totalLuck} / 100 ({projection.qualityDrivers.luckMultiplier}× Rare Surge)
              </span>
              <span className="text-[11px] font-mono text-stone-400">
                Base {workshopLuck.baseLuck} · Gear +{workshopLuck.loadoutLuck} · Displays +{workshopLuck.displayLuck} · Fame/Guild +{workshopLuck.fameLuck} · Quench/Risks +{workshopLuck.catalystLuck}
              </span>
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-400/10">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-stone-300">
                Tempering &amp; Hammer Execution Timing
              </span>
              <span className="font-mono tabular-nums text-amber-400">{executionSkill}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={executionSkill}
              onChange={(e) => setExecutionSkill(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {freeTestMode && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-emerald-300 font-medium">
                  Sandbox Luck (Breakthrough Fortune)
                </span>
                <span className="font-mono tabular-nums text-emerald-400">
                  {sandboxLuck} / 100 ({projection.qualityDrivers.luckMultiplier}×)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sandboxLuck}
                onChange={(e) => setSandboxLuck(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-400/10">
          <div className="text-xs font-semibold text-stone-300">Optional Risk Modifiers</div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {RISK_MODIFIERS.map((r) => {
              const active = activeRiskIds.includes(r.id);
              return (
                <button
                  key={r.id}
                  onClick={() => toggleRisk(r.id)}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-500/60 bg-amber-500/10'
                      : 'border-slate-400/15 bg-[#181C24] hover:border-slate-400/30'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[#F3EFE6]">
                    <span>{r.name}</span>
                    <span className="font-mono tabular-nums text-amber-400">
                      +{r.slagRiskPenalty}% Slag
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-1">{r.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
