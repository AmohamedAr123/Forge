import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Flame,
  Gavel,
  Hammer,
  Lock,
  RotateCcw,
  Scale,
  Sparkles,
  Waves,
} from 'lucide-react';
import { EquipmentSvg } from '../components/EquipmentSvg';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import {
  checkBlueprintResearchPrereqs,
  useGameState,
  type VaultGearItem,
} from '../context/GameStateContext';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES } from '../data/blueprints';
import { getMaxGemSlotsForTier } from '../data/enchantmentGems';
import { ALLOY_RECIPES, MATERIALS } from '../data/materials';
import { PURITY_TIERS, QUALITY_CLASSES, RISK_MODIFIERS } from '../data/systemsAndLore';
import type { Blueprint, EquipmentTypeId, MaterialPurityId } from '../types/wiki';
import {
  computeForgeProjection,
  computeWorkshopLuck,
  executeSimulatedForge,
  getQualityTierOrder,
  getSlotSocketBadge,
  isGemVesselAccessory,
  isMaterialAllowedForSlot,
  isSpecializedSocket,
  type SimulatedForgeOutcome,
  type SlotSelection,
} from '../utils/forgeSimulator';
import { PURITY_GRADE_SPECS } from '../utils/materialPurity';
import {
  computeForgeRawXp,
  getBlueprintXpRequiredForNextLevel,
  getMainXpRequiredForNextLevel,
  getTypeXpRequiredForNextLevel,
  RESEARCH_POINTS_PER_LEVEL,
} from '../utils/progressionXp';

interface ForgeSandboxViewProps {
  initialBlueprint?: Blueprint | null;
}

const CRAFT_MATERIALS = MATERIALS.filter((m) => m.family !== 'Forge Fuels & Fluxes');
const HEARTH_FUELS = MATERIALS.filter((m) => m.forgeRole === 'fuel');
const CRUCIBLE_FLUXES = MATERIALS.filter((m) => m.forgeRole === 'flux');
const QUENCH_MEDIA = MATERIALS.filter((m) => m.forgeRole === 'quench');

function defaultSlotsForBlueprint(bp: Blueprint): SlotSelection[] {
  const preferredByKind: Record<string, string[]> = {
    metal: bp.isStarter ? ['bog_iron', 'bronze', 'carbon_steel'] : ['carbon_steel', 'bog_iron', 'mithril_ore'],
    wood: ['ashwood', 'ironbark', 'whisperwillow'],
    hide: ['boarhide', 'drakescale', 'astral_silk'],
    structural: ['ashwood', 'bog_iron', 'boarhide', 'bronze'],
    monster_core: ['cinder_heart', 'frost_marrow', 'storm_gland'],
    gemstone: ['sapphire', 'obsidian_shard', 'void_opal'],
    runic: ['sapphire', 'star_iron', 'lumina_sap', 'cinder_heart'],
  };

  return bp.slotQuantities.map((_, idx) => {
    const spec = bp.slotSpecs[idx];
    const allowed = CRAFT_MATERIALS.filter((m) => isMaterialAllowedForSlot(m, spec));
    const prefs = spec ? preferredByKind[spec.kind] ?? [] : [];
    const chosen =
      prefs.map((id) => allowed.find((m) => m.id === id)).find(Boolean) ??
      allowed[0] ??
      CRAFT_MATERIALS[0];
    return {
      material: chosen,
      purity: 'Standard' as MaterialPurityId,
    };
  });
}

export function ForgeSandboxView({ initialBlueprint }: ForgeSandboxViewProps) {
  const {
    state,
    synergies,
    activeMarketEventSpec,
    dispatch,
    startResearch,
    smeltAlloy,
  } = useGameState();

  const defaultBp =
    initialBlueprint ??
    ALL_BLUEPRINTS.find((b) => b.isStarter && b.typeId === 'daggers') ??
    ALL_BLUEPRINTS[0];

  const [freeTestMode, setFreeTestMode] = useState<boolean>(false);
  const [selectedType, setSelectedType] = useState<EquipmentTypeId>(defaultBp.typeId);
  const [blueprintId, setBlueprintId] = useState<string>(defaultBp.id);
  const [slots, setSlots] = useState<SlotSelection[]>(() => defaultSlotsForBlueprint(defaultBp));

  const [fuelId, setFuelId] = useState<string>('wood_charcoal');
  const [fluxId, setFluxId] = useState<string>('limestone_flux');
  const [quenchId, setQuenchId] = useState<string>('cold_brine');

  // Sandbox sliders (used when freeTestMode === true)
  const [sandboxMainXp, setSandboxMainXp] = useState<number>(48);
  const [sandboxTypeXp, setSandboxTypeXp] = useState<number>(42);
  const [sandboxBlueprintXp, setSandboxBlueprintXp] = useState<number>(20);
  const [sandboxHammerTier, setSandboxHammerTier] = useState<number>(4);

  const [executionSkill, setExecutionSkill] = useState<number>(74);
  const [sandboxLuck, setSandboxLuck] = useState<number>(35);
  const [activeRiskIds, setActiveRiskIds] = useState<string[]>([]);
  const [lastOutcome, setLastOutcome] = useState<SimulatedForgeOutcome | null>(null);
  const [forgeStatusMsg, setForgeStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialBlueprint) {
      setSelectedType(initialBlueprint.typeId);
      setBlueprintId(initialBlueprint.id);
      setSlots(defaultSlotsForBlueprint(initialBlueprint));
      setLastOutcome(null);
      setForgeStatusMsg(null);
    }
  }, [initialBlueprint]);

  const blueprintsInType = useMemo(
    () => ALL_BLUEPRINTS.filter((b) => b.typeId === selectedType),
    [selectedType]
  );

  const blueprint = useMemo(
    () => ALL_BLUEPRINTS.find((b) => b.id === blueprintId) ?? blueprintsInType[0],
    [blueprintId, blueprintsInType]
  );

  const fuel = useMemo(
    () => HEARTH_FUELS.find((f) => f.id === fuelId) ?? HEARTH_FUELS[0],
    [fuelId]
  );
  const flux = useMemo(
    () => (fluxId === 'none' ? null : CRUCIBLE_FLUXES.find((f) => f.id === fluxId) ?? null),
    [fluxId]
  );
  const quench = useMemo(
    () => (quenchId === 'none' ? null : QUENCH_MEDIA.find((q) => q.id === quenchId) ?? null),
    [quenchId]
  );

  const unlockedSet = useMemo(
    () => new Set(state.unlockedBlueprintIds),
    [state.unlockedBlueprintIds]
  );
  const isBlueprintUnlocked = unlockedSet.has(blueprint.id);
  const prereqStatus = useMemo(
    () => checkBlueprintResearchPrereqs(blueprint, state),
    [blueprint, state]
  );

  // Active XP & Hammer either comes from live player progression or Sandbox sliders
  const activeMainXp = freeTestMode ? sandboxMainXp : state.xp.mainXp;
  const activeTypeXp = freeTestMode ? sandboxTypeXp : state.xp.typeXp[blueprint.typeId] ?? 2;
  const activeBlueprintXp = freeTestMode
    ? sandboxBlueprintXp
    : state.xp.blueprintXp[blueprint.id] ?? 0;
  const activeHammerTier = freeTestMode ? sandboxHammerTier : state.xp.hammerTier;

  const consumableUnits = Math.max(1, Math.ceil(blueprint.difficulty / 28));

  // Aggregate required silo units when in Workshop Mode
  const requiredInventory = useMemo(() => {
    const req: Record<string, number> = {};
    slots.forEach((slot, idx) => {
      const qty = blueprint.slotQuantities[idx] ?? 1;
      req[slot.material.id] = (req[slot.material.id] ?? 0) + qty;
    });
    req[fuel.id] = (req[fuel.id] ?? 0) + consumableUnits;
    if (flux) req[flux.id] = (req[flux.id] ?? 0) + 1;
    if (quench) req[quench.id] = (req[quench.id] ?? 0) + 1;
    return req;
  }, [slots, blueprint, fuel.id, flux, quench, consumableUnits]);

  const missingMaterials = useMemo(() => {
    const missing: { name: string; need: number; have: number }[] = [];
    for (const [matId, need] of Object.entries(requiredInventory)) {
      const have = state.materials[matId] ?? 0;
      if (have < need) {
        const mat = MATERIALS.find((m) => m.id === matId);
        missing.push({ name: mat?.name ?? matId, need, have });
      }
    }
    return missing;
  }, [requiredInventory, state.materials]);

  const handleSelectBlueprint = (bp: Blueprint) => {
    setSelectedType(bp.typeId);
    setBlueprintId(bp.id);
    setSlots(defaultSlotsForBlueprint(bp));
    setLastOutcome(null);
    setForgeStatusMsg(null);
  };

  const handleTypeChange = (typeId: EquipmentTypeId) => {
    setSelectedType(typeId);
    const first = ALL_BLUEPRINTS.find((b) => b.typeId === typeId) ?? ALL_BLUEPRINTS[0];
    setBlueprintId(first.id);
    setSlots(defaultSlotsForBlueprint(first));
    setLastOutcome(null);
    setForgeStatusMsg(null);
  };

  const updateSlotMaterial = (idx: number, matId: string) => {
    const mat = CRAFT_MATERIALS.find((m) => m.id === matId);
    if (!mat) return;
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, material: mat } : s)));
  };

  const updateSlotPurity = (idx: number, purity: MaterialPurityId) => {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, purity } : s)));
  };

  const toggleRisk = (id: string) => {
    setActiveRiskIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const blacksmithBonus = useMemo(() => {
    const smiths = state.workers.filter((w) => w.role === 'blacksmith');
    if (smiths.length === 0) return { craftingSpeedPct: 0, qualityBonusPct: 0 };
    let craftingSpeedPct = 0;
    let qualityBonusPct = 0;
    smiths.forEach((s) => {
      const hammer = s.equippedPrimaryId
        ? state.gearVault.find((g) => g.id === s.equippedPrimaryId)
        : null;
      const hCraft = hammer && hammer.durability > 0 ? hammer.rpgStats.craftingSpeedPct ?? 0 : 0;
      const hQual = hammer && hammer.durability > 0 ? hammer.rpgStats.qualityBonusPct ?? 0 : 0;
      craftingSpeedPct += s.level * 3 + hCraft;
      qualityBonusPct += s.level * 2 + hQual;
    });
    return { craftingSpeedPct, qualityBonusPct };
  }, [state.workers, state.gearVault]);

  const workshopLuck = useMemo(() => {
    const equippedIds = [
      state.playerLoadout.weaponId,
      state.playerLoadout.armorId,
      state.playerLoadout.offhandId,
      state.playerLoadout.ringId,
      state.playerLoadout.braceletId,
      state.playerLoadout.necklaceId,
    ].filter((id): id is string => Boolean(id));
    let loadoutBonus = 0;
    equippedIds.forEach((id) => {
      const item = state.gearVault.find((g) => g.id === id);
      if (!item || item.durability <= 0) return;
      loadoutBonus += 2;
      if (
        item.typeId === 'rings' ||
        item.typeId === 'bracelets' ||
        item.typeId === 'necklaces' ||
        item.typeId === 'orbs' ||
        item.typeId === 'staves'
      ) {
        loadoutBonus += 3;
      }
      if ((item.rpgStats.critChance ?? 0) >= 12) loadoutBonus += 2;
      if (item.auctionEligible) loadoutBonus += 4;
    });

    let displayBonus = 0;
    state.shopFurniture.forEach((f) => {
      if (f.kind === 'arcane_pedestal') displayBonus += 3;
      f.displayedGearIds.forEach((gid) => {
        if (!gid) return;
        const gear = state.gearVault.find((g) => g.id === gid);
        if (gear?.auctionEligible) displayBonus += 2;
      });
    });

    const guildBonus =
      ((state.guildStandings.arcanum ?? 0) + (state.guildStandings.cartel ?? 0)) / 30;

    return computeWorkshopLuck({
      fame: state.fame,
      loadoutBonus,
      displayBonus,
      guildBonus,
      quenchId: quench?.id ?? null,
      activeRiskIds,
    });
  }, [
    state.playerLoadout,
    state.gearVault,
    state.shopFurniture,
    state.guildStandings,
    state.fame,
    quench?.id,
    activeRiskIds,
  ]);

  const activeLuck = freeTestMode ? sandboxLuck : workshopLuck.totalLuck;

  const projection = useMemo(
    () =>
      computeForgeProjection({
        blueprint,
        slots,
        fuel,
        flux,
        quench,
        workshopSynergies: {
          heatRetentionPct: synergies.heatRetentionPct,
          temperPrecisionPct: synergies.temperPrecisionPct,
          haulingSavingsPct: synergies.haulingSavingsPct,
        },
        blacksmithBonus,
        marketEvent: activeMarketEventSpec,
        mainXp: activeMainXp,
        typeXp: activeTypeXp,
        blueprintXp: activeBlueprintXp,
        hammerTier: activeHammerTier,
        activeRiskIds,
        executionSkill,
        luck: activeLuck,
      }),
    [
      blueprint,
      slots,
      fuel,
      flux,
      quench,
      synergies,
      blacksmithBonus,
      activeMarketEventSpec,
      activeMainXp,
      activeTypeXp,
      activeBlueprintXp,
      activeHammerTier,
      activeRiskIds,
      executionSkill,
      activeLuck,
    ]
  );

  const handleQuickResearch = () => {
    const res = startResearch(blueprint.id);
    setForgeStatusMsg(res.message);
  };

  const handleStrikeAnvil = () => {
    if (!freeTestMode) {
      if (!isBlueprintUnlocked) {
        setForgeStatusMsg(
          `${blueprint.name} is still locked! Start research or switch to Sandbox Free-Test Mode.`
        );
        return;
      }
      if (missingMaterials.length > 0) {
        setForgeStatusMsg(
          `Insufficient stock in Material Silo (${missingMaterials
            .map((m) => `${m.name} ${m.have}/${m.need}`)
            .join(', ')}). Run Miner/Hunter expeditions, buy outside, or toggle Sandbox Free-Test.`
        );
        return;
      }
    }

    const result = executeSimulatedForge({
      blueprint,
      slots,
      fuel,
      flux,
      quench,
      workshopSynergies: {
        heatRetentionPct: synergies.heatRetentionPct,
        temperPrecisionPct: synergies.temperPrecisionPct,
        haulingSavingsPct: synergies.haulingSavingsPct,
      },
      blacksmithBonus,
      marketEvent: activeMarketEventSpec,
      mainXp: activeMainXp,
      typeXp: activeTypeXp,
      blueprintXp: activeBlueprintXp,
      hammerTier: activeHammerTier,
      activeRiskIds,
      executionSkill,
      luck: activeLuck,
    });
    setLastOutcome(result);

    if (!freeTestMode) {
      const topOffer = Math.max(...result.buyerValuations.map((b) => b.offerGold));
      const newVaultItem: VaultGearItem = {
        id: `forged_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        blueprintId: blueprint.id,
        name: `${result.qualityClass === 'Ruined' ? 'Ruined' : result.qualityClass} ${blueprint.name}`,
        typeId: blueprint.typeId,
        silhouette: blueprint.silhouette,
        tier: blueprint.tier,
        qualityClass: result.qualityClass,
        primaryStatLabel: blueprint.primaryStatLabel,
        weightKg: result.rolledWeight,
        power: isGemVesselAccessory(blueprint.typeId)
          ? (result.rpgStats.magicPower ?? result.rolledPower)
          : result.rolledPower,
        durability: result.rolledDurability,
        maxDurability: result.maxDurability,
        rpgStats: result.rpgStats,
        emergedTraits: result.emergedTraits,
        slotColors: slots.map((s) => s.material.colorHex),
        slotMaterialIds: slots.map((s) => s.material.id),
        materialCost: result.materialCost,
        estimatedValue: topOffer,
        auctionEligible: result.auctionEligible,
        setId: blueprint.setId,
        source: 'forged',
        createdDay: state.day,
      };

      const isHammerCraft = blueprint.typeId === 'forge_hammers' && result.qualityClass !== 'Ruined';
      const forgedHammerTier = isHammerCraft
        ? Math.min(10, Math.max(state.xp.hammerTier, Math.ceil(blueprint.difficulty / 12) + (result.auctionEligible ? 1 : 0)))
        : undefined;

      const consumedSlots = slots.map((s, idx) => ({
        materialId: s.material.id,
        qty: blueprint.slotQuantities[idx] ?? 1,
        purity: s.purity,
      }));
      const consumedExtras: Record<string, number> = { [fuel.id]: consumableUnits };
      if (flux) consumedExtras[flux.id] = 1;
      if (quench) consumedExtras[quench.id] = 1;

      const rawXp = computeForgeRawXp({
        difficulty: blueprint.difficulty,
        qualityOrder: getQualityTierOrder(result.qualityClass),
        isRuined: result.qualityClass === 'Ruined',
      });

      dispatch({
        type: 'RECORD_FORGE',
        blueprintId: blueprint.id,
        typeId: blueprint.typeId,
        consumedSlots,
        consumedExtras,
        vaultItem: newVaultItem,
        fameGain: result.fameGain,
        mainXpGain: rawXp.mainRawXp,
        typeXpGain: rawXp.typeRawXp,
        blueprintXpGain: rawXp.blueprintRawXp,
        newHammerTier: forgedHammerTier,
        freeTestMode: false,
      });

      setForgeStatusMsg(
        `Stored ${newVaultItem.name} in your Finished Gear Vault! (+${result.fameGain} Fame · Vault total: ${state.gearVault.length + 1})`
      );
    } else {
      setForgeStatusMsg('Sandbox Free-Test roll complete (no materials spent, not saved to Vault).');
    }
  };

  const outcomeSpec = lastOutcome
    ? QUALITY_CLASSES.find((q) => q.id === lastOutcome.qualityClass)
    : null;

  const quickPresets = useMemo(
    () =>
      [
        ALL_BLUEPRINTS.find((b) => b.id === 'daggers_1'),
        ALL_BLUEPRINTS.find((b) => b.id === 'pickaxes_1'),
        ALL_BLUEPRINTS.find((b) => b.typeId === 'longswords' && b.tier === 'Veteran'),
        ALL_BLUEPRINTS.find((b) => b.typeId === 'orbs' && b.tier === 'Master'),
      ].filter((b): b is Blueprint => Boolean(b)),
    []
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-mono text-amber-400">
            Workshop Anvil · Fuel / Flux / Quench Partitioning &amp; Non-Deterministic Forging
          </div>
          <h1 className="font-display text-3xl font-bold text-[#F3EFE6]">
            Forge Bench &amp; Crucible
          </h1>
          <p className="text-sm text-stone-300 max-w-3xl">
            Combine <strong className="text-stone-100">any craftable materials</strong> into a
            blueprint’s fixed slot quantities, pair Hearth Fuel with Crucible Flux and Quench
            Medium, and forge real gear into your Vault or toggle Free-Test Mode to experiment.
          </p>
        </div>

        {/* Mode Toggle + Quick Presets */}
        <div className="flex flex-col sm:items-end gap-2">
          <div className="inline-flex rounded-lg border border-amber-500/30 bg-[#12151C] p-1">
            <button
              onClick={() => {
                setFreeTestMode(false);
                setForgeStatusMsg(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                !freeTestMode
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              Workshop Mode (Silo &amp; Vault)
            </button>
            <button
              onClick={() => {
                setFreeTestMode(true);
                setForgeStatusMsg(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                freeTestMode
                  ? 'bg-sky-500 text-[#0B0D11]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              Sandbox Free-Test Mode
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickPresets.map((p) => (
              <button
                key={p.id}
                onClick={() => handleSelectBlueprint(p)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  blueprint.id === p.id
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-slate-400/20 bg-[#12151C] text-stone-300 hover:text-white'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live 3D Workshop Synergy Banner */}
      <div className="rounded-xl border border-slate-400/15 bg-[#12151C] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono uppercase tracking-wider text-amber-400">
            Active 3D Layout Synergies:
          </span>
          <span className="text-orange-300 font-mono">+{synergies.heatRetentionPct}% Heat Retention</span>
          <span className="text-stone-600">·</span>
          <span className="text-sky-300 font-mono">+{synergies.temperPrecisionPct}% Temper Precision</span>
          <span className="text-stone-600">·</span>
          <span className="text-emerald-300 font-mono">-{synergies.haulingSavingsPct}% Ore Haul Time</span>
        </div>
        <div className="font-mono text-stone-300">
          Vault Gear: <strong className="text-amber-300">{state.gearVault.length}</strong> · Gold:{' '}
          <strong className="text-amber-300">{state.gold}g</strong>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Blueprint, Free-Mix Material Slots, Fuel/Flux/Quench, XP & Risk */}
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
                <select
                  value={selectedType}
                  onChange={(e) => handleTypeChange(e.target.value as EquipmentTypeId)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 focus:outline-none focus:border-amber-500/60"
                >
                  {EQUIPMENT_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-stone-400 mb-1">
                  Blueprint ({blueprintsInType.length} in Type)
                </label>
                <select
                  value={blueprint.id}
                  onChange={(e) => {
                    const found = blueprintsInType.find((b) => b.id === e.target.value);
                    if (found) handleSelectBlueprint(found);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 focus:outline-none focus:border-amber-500/60"
                >
                  {blueprintsInType.map((b) => {
                    const unl = unlockedSet.has(b.id);
                    return (
                      <option key={b.id} value={b.id}>
                        {unl ? '✓ ' : '🔒 '}
                        {b.name} ({b.tier} · Diff {b.difficulty})
                      </option>
                    );
                  })}
                </select>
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
                  slotColors={slots.map((s) => s.material.colorHex)}
                  slotMaterialIds={slots.map((s) => s.material.id)}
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
                      ? 'Starter Blueprint (Available Day 1 · 0g · 0 RP Research)'
                      : `Research Cost: ${blueprint.researchCost.gold}g · ${prereqStatus.requiredResearchXp} RP · ${blueprint.researchCost.days}d${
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
                    : `Queue Research (${Math.max(5, Math.round(blueprint.researchCost.gold * Math.max(0.65, 1 - synergies.researchBonusPct / 150)))}g + ${prereqStatus.requiredResearchXp} RP)`}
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
                const allowedMaterials = CRAFT_MATERIALS.filter((m) =>
                  isMaterialAllowedForSlot(m, spec)
                );
                const owned = state.materials[slot.material.id] ?? 0;
                const purityOwned = state.materialPurities[slot.material.id]?.[slot.purity] ?? 0;
                const enough = freeTestMode || owned >= qty;
                return (
                  <div
                    key={idx}
                    className={`grid sm:grid-cols-12 gap-2.5 items-center rounded-lg border p-3 ${
                      specialized
                        ? 'bg-[#191524] border-purple-500/30'
                        : 'bg-[#181C24] border-slate-400/10'
                    }`}
                  >
                    <div className="sm:col-span-4 flex items-center gap-2.5">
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

                    <div className="sm:col-span-4">
                      <select
                        value={slot.material.id}
                        onChange={(e) => updateSlotMaterial(idx, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 focus:outline-none focus:border-amber-500/60"
                      >
                        {allowedMaterials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.family.split(' ')[0]} · Own {state.materials[m.id] ?? 0})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <select
                        value={slot.purity}
                        onChange={(e) =>
                          updateSlotPurity(idx, e.target.value as MaterialPurityId)
                        }
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 focus:outline-none focus:border-amber-500/60"
                      >
                        {PURITY_TIERS.map((p) => {
                          const pCnt = state.materialPurities[slot.material.id]?.[p.id] ?? 0;
                          const gSpec = PURITY_GRADE_SPECS[p.id];
                          return (
                            <option key={p.id} value={p.id}>
                              Q{p.grade} {p.id} ({p.statMod} · {gSpec.classBreakthroughMult}× Odds){!freeTestMode && pCnt > 0 ? ` · Own ${pCnt}` : ''}
                            </option>
                          );
                        })}
                      </select>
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
              <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-orange-500/25 p-3">
                <div className="sm:col-span-4 flex items-center gap-2.5">
                  <MaterialIconSvg material={fuel} className="w-9 h-9 shrink-0" />
                  <div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-orange-300">
                      <Flame className="w-3.5 h-3.5" />
                      <span>Hearth Fuel</span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Needs {consumableUnits}× {!freeTestMode && `(Own ${state.materials[fuel.id] ?? 0})`}
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-8">
                  <select
                    value={fuelId}
                    onChange={(e) => setFuelId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 focus:outline-none focus:border-amber-500/60"
                  >
                    {HEARTH_FUELS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} — {f.statBiases[0]} ({f.baseMarketCost}g · Own{' '}
                        {state.materials[f.id] ?? 0})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Separate 2: Crucible Flux */}
              <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-slate-400/20 p-3">
                <div className="sm:col-span-4 flex items-center gap-2.5">
                  {flux ? (
                    <MaterialIconSvg material={flux} className="w-9 h-9 shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[#0B0D11] border border-slate-400/20 flex items-center justify-center shrink-0">
                      <FlaskConical className="w-4 h-4 text-stone-500" />
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-stone-200">
                      <FlaskConical className="w-3.5 h-3.5 text-slate-300" />
                      <span>Crucible Flux</span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Reduces slag {flux && !freeTestMode ? `(Own ${state.materials[flux.id] ?? 0})` : '(Optional)'}
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-8">
                  <select
                    value={fluxId}
                    onChange={(e) => setFluxId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 focus:outline-none focus:border-amber-500/60"
                  >
                    <option value="none">No Crucible Flux (0g · Standard Impurity Risk)</option>
                    {CRUCIBLE_FLUXES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} — {f.statBiases[0]} ({f.baseMarketCost}g · Own{' '}
                        {state.materials[f.id] ?? 0})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Separate 3: Quench Medium */}
              <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-sky-500/25 p-3">
                <div className="sm:col-span-4 flex items-center gap-2.5">
                  {quench ? (
                    <MaterialIconSvg material={quench} className="w-9 h-9 shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-[#0B0D11] border border-slate-400/20 flex items-center justify-center shrink-0">
                      <Waves className="w-4 h-4 text-stone-500" />
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-sky-300">
                      <Waves className="w-3.5 h-3.5" />
                      <span>Quench Medium</span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Traits vs. cracks{' '}
                      {quench && !freeTestMode ? `(Own ${state.materials[quench.id] ?? 0})` : '(Optional)'}
                    </div>
                  </div>
                </div>
                <div className="sm:col-span-8">
                  <select
                    value={quenchId}
                    onChange={(e) => setQuenchId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 focus:outline-none focus:border-amber-500/60"
                  >
                    <option value="none">Plain Water Trough (0g · +0% Trait Bonus)</option>
                    {QUENCH_MEDIA.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.name} — {q.statBiases.join(', ')} ({q.baseMarketCost}g · Own{' '}
                        {state.materials[q.id] ?? 0})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {/* Crucible Alloy Quick-Smelt */}
              <div className="rounded-lg bg-[#151922] border border-amber-500/25 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    Crucible Alloy Smelting (Workshop Silo)
                  </span>
                  <span className="text-[11px] text-stone-400">Creates shop-locked alloys</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {ALLOY_RECIPES.map((rec) => (
                    <button
                      key={rec.id}
                      onClick={() => {
                        const res = smeltAlloy(rec.id);
                        setForgeStatusMsg(res.message);
                      }}
                      className="text-left rounded-md bg-[#0B0D11] border border-slate-400/20 hover:border-amber-500/50 px-2.5 py-2 text-[11px] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between font-semibold text-stone-100">
                        <span>{rec.name}</span>
                        <span className="font-mono text-amber-400">+{rec.outputQty}×</span>
                      </div>
                      <div className="text-stone-400 truncate mt-0.5">{rec.inputs.join(' + ')}</div>
                    </button>
                  ))}
                </div>
              </div>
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
                        +{RESEARCH_POINTS_PER_LEVEL.main} RP/Lv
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
                        +{RESEARCH_POINTS_PER_LEVEL.type} RP/Lv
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
                        +{RESEARCH_POINTS_PER_LEVEL.blueprint} RP/Lv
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
                    <div className="text-stone-400">Hammer &amp; RP Pool</div>
                    <div className="font-mono text-base font-semibold text-sky-300">
                      Tier +{activeHammerTier} <span className="text-[11px] text-stone-500">/10</span>
                    </div>
                    <div className="font-mono text-xs font-semibold text-fuchsia-300 pt-1">
                      {state.xp.researchPoints} Research Exp (RP)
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

        {/* Right: Uncertain Pre-Forge Forecast & Forge Outcome */}
        <div className="lg:col-span-5 space-y-5 sticky top-20">
          <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
                Pre-Forge Uncertain Forecast
              </h2>
              <span className="text-xs font-mono text-amber-300">
                {projection.appraisalRank} · ±{projection.appraisalMarginPct}%
              </span>
            </div>

            {projection.heatMatchWarning && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2.5 text-xs text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{projection.heatMatchWarning}</span>
              </div>
            )}

            {(projection.difficultyGuidance.length > 0 || projection.dormantSocketWarnings.length > 0) && (
              <div className="rounded-lg border border-amber-500/35 bg-[#19150E] p-3 space-y-1.5 text-xs">
                {projection.difficultyGuidance.map((msg, i) => (
                  <div key={`dg-${i}`} className="text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{msg}</span>
                  </div>
                ))}
                {projection.dormantSocketWarnings.map((msg, i) => (
                  <div key={`dw-${i}`} className="text-purple-300 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                    <span>{msg}</span>
                  </div>
                ))}
              </div>
            )}

            {!freeTestMode && missingMaterials.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
                <div className="font-semibold">Missing Silo Materials:</div>
                <div>
                  {missingMaterials.map((m) => `${m.name} (${m.have}/${m.need})`).join(' · ')}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400">Material + Consumable Value</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-amber-400">
                  {projection.materialCost}g
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400">Overall {blueprint.primaryStatLabel}</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-stone-100">
                  {projection.projectedPowerMin} – {projection.projectedPowerMax}
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400 flex items-center gap-1">
                  <Scale className="w-3 h-3" />
                  <span>Estimated Weight</span>
                </div>
                <div className="font-mono tabular-nums text-base font-semibold text-stone-100">
                  {projection.projectedWeightMin} – {projection.projectedWeightMax} kg
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400">Slag Failure Risk</div>
                <div
                  className={`font-mono tabular-nums text-base font-semibold ${
                    projection.slagRiskPercent >= 35
                      ? 'text-rose-400'
                      : projection.slagRiskPercent >= 18
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {projection.slagRiskPercent}% Risk
                </div>
              </div>
            </div>

            {/* Smith Appraisal Skill & Class-Dependent Min-Max Forecast */}
            <div className="rounded-lg bg-[#181C24] border border-amber-500/20 p-3.5 space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-200">
                    Smith Appraisal Precision (Lv {projection.appraisalSkill}/100)
                  </span>
                  <span className="font-mono text-amber-300">
                    {projection.appraisalRank} (±{projection.appraisalMarginPct}% Error)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${projection.appraisalSkill}%` }}
                  />
                </div>
                <p className="text-[11px] text-stone-400">
                  Higher Main, Type &amp; Blueprint XP and Forge Hammers sharpen per-class min–max
                  predictions and clear high-tier haze.
                </p>
              </div>

              {/* 5 Quality Drivers Summary */}
              <div className="grid grid-cols-5 gap-1.5 text-[10px]">
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">3-Tier XP</div>
                  <div className="font-mono font-semibold text-amber-300">{projection.qualityDrivers.xpScore}/100</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">Tools</div>
                  <div className="font-mono font-semibold text-sky-300">{projection.qualityDrivers.toolsScore}/35</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">Tempering</div>
                  <div className="font-mono font-semibold text-cyan-300">{projection.qualityDrivers.temperScore}/35</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">Risks</div>
                  <div className="font-mono font-semibold text-orange-300">{projection.qualityDrivers.riskScore}/32</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-emerald-500/25 p-2 text-center">
                  <div className="text-emerald-300">Luck</div>
                  <div className="font-mono font-semibold text-emerald-400">{projection.qualityDrivers.luckScore}/100</div>
                </div>
              </div>

              <div className="rounded-md bg-[#12151C] border border-sky-500/20 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-sky-300">
                  Material Quality Avg: Grade {projection.qualityDrivers.avgPurityGrade}/6
                </span>
                <span
                  className={
                    projection.qualityDrivers.purityClassMultiplier >= 1.4
                      ? 'text-emerald-300 font-semibold'
                      : projection.qualityDrivers.purityClassMultiplier < 0.9
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }
                >
                  {projection.qualityDrivers.purityClassMultiplier}× Higher Class Odds
                </span>
              </div>

              <div className="border-t border-slate-400/10 pt-2.5 space-y-1">
                <div className="grid grid-cols-12 text-[10px] font-mono uppercase tracking-wider text-stone-400 pb-1">
                  <span className="col-span-4">If Rolled Class</span>
                  <span className="col-span-2 text-right">Odds</span>
                  <span className="col-span-3 text-right">{blueprint.primaryStatLabel}</span>
                  <span className="col-span-3 text-right">Est. Gold</span>
                </div>
                {projection.classForecasts.map((cf) => {
                  const qSpec = QUALITY_CLASSES.find((q) => q.id === cf.qualityClass);
                  const oddsLabel = cf.isCapped
                    ? 'Capped'
                    : cf.probabilityPct <= 0
                    ? 'Locked'
                    : cf.probabilityPct < 1
                    ? `${cf.probabilityPct.toFixed(2)}%`
                    : cf.probabilityPct < 10
                    ? `${cf.probabilityPct.toFixed(1)}%`
                    : `${Math.round(cf.probabilityPct)}%`;
                  return (
                    <div
                      key={cf.qualityClass}
                      className={`grid grid-cols-12 items-center text-[11px] py-1 rounded px-1.5 ${
                        cf.isCapped
                          ? 'opacity-45'
                          : cf.probabilityPct >= 15
                          ? 'bg-[#0B0D11]/80'
                          : ''
                      }`}
                    >
                      <span className={`col-span-4 font-semibold truncate ${qSpec?.colorClass ?? 'text-stone-200'}`}>
                        {cf.qualityClass === 'Ruined' ? 'Ruined / Slag' : cf.qualityClass}
                      </span>
                      <span
                        className={`col-span-2 text-right font-mono ${
                          cf.isCapped || cf.probabilityPct <= 0
                            ? 'text-stone-600'
                            : cf.qualityClass === 'Legendary' || cf.qualityClass === 'Mysterious'
                            ? 'text-cyan-300'
                            : 'text-stone-300'
                        }`}
                      >
                        {oddsLabel}
                      </span>
                      <span
                        className={`col-span-3 text-right font-mono ${
                          cf.isHazy ? 'text-stone-400 italic' : 'text-stone-100'
                        }`}
                        title={
                          cf.isCapped
                            ? `Capped at ${projection.maxQualityLabel} for ${blueprint.tier} blueprints`
                            : cf.isHazy
                            ? 'Raise Smith XP & Hammer Tier to narrow this high-tier estimate'
                            : 'Predicted stat bounds for this quality class'
                        }
                      >
                        {cf.isCapped ? '—' : `${cf.isHazy ? '~' : ''}${cf.minPower}–${cf.maxPower}`}
                      </span>
                      <span
                        className={`col-span-3 text-right font-mono ${
                          cf.isHazy ? 'text-amber-300/60 italic' : 'text-amber-300'
                        }`}
                      >
                        {cf.isCapped
                          ? '—'
                          : `${cf.isHazy ? '~' : ''}${cf.valueEstimateMin}–${cf.valueEstimateMax}g`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

              <div className="text-xs text-sky-300 bg-[#181C24] rounded-lg px-3 py-2 border border-sky-500/20 flex items-center justify-between gap-2">
                <span className="font-semibold capitalize">{projection.projectedCategory} Profile</span>
                <span className="text-stone-300 truncate">{projection.projectedSecondarySummary}</span>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-400/10">
                <span className="text-stone-400">XP Readiness vs. Difficulty</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    projection.readinessDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {projection.readinessDelta >= 0
                    ? `+${projection.readinessDelta} Ready`
                    : `${projection.readinessDelta} Under-leveled`}
                </span>
              </div>

              {blacksmithBonus.qualityBonusPct > 0 && (
                <div className="flex items-center justify-between text-xs text-emerald-300">
                  <span>Hired Blacksmith Hammer Assist</span>
                  <span className="font-mono">
                    +{blacksmithBonus.qualityBonusPct}% Quality · +{blacksmithBonus.craftingSpeedPct}% Speed
                  </span>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-slate-400/10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-stone-200">
                    Possible Material Trait Manifestations
                  </span>
                  <span className="font-mono tabular-nums text-amber-400">
                    Epic+ {projection.epicPlusOddsPercent}% · Leg {projection.legendaryOddsPercent}% · Myst {projection.mysteriousOddsPercent}%
                  </span>
                </div>
                <div className="space-y-1.5">
                  {projection.traitOdds.map((t) => (
                    <div
                      key={t.trait}
                      className={`flex items-center justify-between text-xs ${
                        t.dormant ? 'opacity-55' : ''
                      }`}
                    >
                      <span className="text-stone-300 truncate pr-2">
                        {t.trait}{' '}
                        <span className="text-stone-500">
                          ({t.source}
                          {t.dormant ? ' · Dormant: Needs Specialized Socket' : ''})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-stone-200 shrink-0">
                        {t.dormant ? 'Dormant' : `~${t.probability}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {forgeStatusMsg && (
                <div className="rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                  {forgeStatusMsg}
                </div>
              )}

              <button
                onClick={handleStrikeAnvil}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Hammer className="w-4 h-4" />
                <span>
                  {freeTestMode
                    ? lastOutcome
                      ? 'Re-Roll Sandbox Test'
                      : 'Strike the Anvil (Free Sandbox Test)'
                    : 'Forge Item & Store in Vault'}
                </span>
              </button>
          </section>

          {/* Simulated Outcome Card */}
          {lastOutcome && outcomeSpec && (
            <section
              className={`rounded-xl border ${outcomeSpec.borderClass} bg-[#12151C] p-6 space-y-4`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <EquipmentSvg
                    typeId={blueprint.typeId}
                    blueprint={blueprint}
                    name={blueprint.name}
                    silhouette={blueprint.silhouette}
                    tier={blueprint.tier}
                    slotColors={slots.map((s) => s.material.colorHex)}
                    slotMaterialIds={slots.map((s) => s.material.id)}
                    qualityClass={lastOutcome.qualityClass}
                    className="w-14 h-14 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs text-stone-400">Rolled Quality Class</div>
                    <div className={`font-display text-2xl font-bold ${outcomeSpec.colorClass}`}>
                      {lastOutcome.qualityClass === 'Ruined'
                        ? 'Ruined / Slag'
                        : lastOutcome.qualityClass}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleStrikeAnvil}
                  className="p-2 rounded-lg bg-[#181C24] text-stone-300 hover:text-white cursor-pointer"
                  title="Forge again"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-stone-300 leading-relaxed">{lastOutcome.summaryText}</p>

              {/* Classic RPG Stats Sheet */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Weight</div>
                  <div className="font-mono tabular-nums font-semibold text-stone-100">
                    {lastOutcome.rolledWeight} kg
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Durability</div>
                  <div className="font-mono tabular-nums font-semibold text-stone-100">
                    {lastOutcome.rolledDurability} / {lastOutcome.maxDurability}
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">{blueprint.primaryStatLabel}</div>
                  <div className="font-mono tabular-nums font-semibold text-amber-300">
                    {lastOutcome.rolledPower}
                  </div>
                </div>

                {lastOutcome.rpgStats.category === 'weapon' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Atk Speed</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.attackSpeed}/s
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Crit / Dmg</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.critChance}% ({lastOutcome.rpgStats.critDamage}%)
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Armor Pen / Rng</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.armorPen}% · {lastOutcome.rpgStats.range}m
                      </div>
                    </div>
                  </>
                )}

                {lastOutcome.rpgStats.category === 'magic' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Cast Speed</div>
                      <div className="font-mono font-semibold text-stone-100">
                        +{lastOutcome.rpgStats.castSpeed}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Mana Cap</div>
                      <div className="font-mono font-semibold text-stone-100">
                        +{lastOutcome.rpgStats.manaCapacity}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Mana Regen</div>
                      <div className="font-mono font-semibold text-stone-100">
                        +{lastOutcome.rpgStats.manaRegen}/s
                      </div>
                    </div>
                  </>
                )}

                {(lastOutcome.rpgStats.category === 'armor' ||
                  lastOutcome.rpgStats.category === 'shield') && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Magic Res</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.magicResist}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Max Health</div>
                      <div className="font-mono font-semibold text-emerald-300">
                        +{lastOutcome.rpgStats.maxHealth}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">
                        {lastOutcome.rpgStats.category === 'shield' ? 'Block % / Pwr' : 'Dodge / Move'}
                      </div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.category === 'shield'
                          ? `${lastOutcome.rpgStats.blockChance}% (${lastOutcome.rpgStats.blockPower})`
                          : `${(lastOutcome.rpgStats.dodgeMoveSpeed ?? 0) >= 0 ? '+' : ''}${lastOutcome.rpgStats.dodgeMoveSpeed}%`}
                      </div>
                    </div>
                  </>
                )}

                {lastOutcome.rpgStats.category === 'pickaxe' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Mining Power</div>
                      <div className="font-mono font-semibold text-amber-300">
                        {lastOutcome.rpgStats.miningPower}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Gather Yield</div>
                      <div className="font-mono font-semibold text-emerald-300">
                        +{lastOutcome.rpgStats.gatherYieldPct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Rare Drop</div>
                      <div className="font-mono font-semibold text-sky-300">
                        +{lastOutcome.rpgStats.rareDropChancePct}%
                      </div>
                    </div>
                  </>
                )}

                {lastOutcome.rpgStats.category === 'hammer' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Craft Speed</div>
                      <div className="font-mono font-semibold text-sky-300">
                        +{lastOutcome.rpgStats.craftingSpeedPct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5 col-span-2">
                      <div className="text-stone-400">Quality Bonus</div>
                      <div className="font-mono font-semibold text-amber-300">
                        +{lastOutcome.rpgStats.qualityBonusPct}% Quality / -Slag
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Elemental & Status Affixes */}
              {(lastOutcome.rpgStats.elementalDamage ||
                (lastOutcome.rpgStats.bleedDamage ?? 0) > 0 ||
                (lastOutcome.rpgStats.stunChance ?? 0) > 0 ||
                (lastOutcome.rpgStats.lifestealPct ?? 0) > 0) && (
                <div className="rounded-lg bg-[#181C24] border border-amber-500/20 px-3 py-2 flex flex-wrap gap-2 text-[11px] font-mono">
                  {lastOutcome.rpgStats.elementalDamage && (
                    <span className="text-orange-300">
                      +{lastOutcome.rpgStats.elementalDamage.amount} {lastOutcome.rpgStats.elementalDamage.type} Dmg
                    </span>
                  )}
                  {(lastOutcome.rpgStats.bleedDamage ?? 0) > 0 && (
                    <span className="text-rose-300">+{lastOutcome.rpgStats.bleedDamage} Bleed</span>
                  )}
                  {(lastOutcome.rpgStats.stunChance ?? 0) > 0 && (
                    <span className="text-amber-300">{lastOutcome.rpgStats.stunChance}% Stun</span>
                  )}
                  {(lastOutcome.rpgStats.lifestealPct ?? 0) > 0 && (
                    <span className="text-emerald-300">{lastOutcome.rpgStats.lifestealPct}% Lifesteal</span>
                  )}
                </div>
              )}

              <div className="text-xs space-y-1">
                <div className="text-stone-400">Emerged Traits:</div>
                <div className="text-amber-300">{lastOutcome.emergedTraits.join(' · ')}</div>
                {lastOutcome.flawNote && (
                  <div className="text-rose-400 pt-1">{lastOutcome.flawNote}</div>
                )}
              </div>

              {/* Buyer-Fit Dynamic Valuation */}
              <div className="space-y-2 pt-3 border-t border-slate-400/15">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-200">
                    RPG Archetype Offers ({activeMarketEventSpec.name})
                  </span>
                  {lastOutcome.fameGain > 0 && (
                    <span className="font-mono tabular-nums text-amber-400">
                      +{lastOutcome.fameGain} Fame
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {lastOutcome.buyerValuations.map((bv) => {
                    const profit = bv.offerGold - lastOutcome.materialCost;
                    return (
                      <div
                        key={bv.buyerName}
                        className="rounded-lg bg-[#181C24] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-stone-100">
                            {bv.buyerName}{' '}
                            <span className="text-stone-400 font-normal">· {bv.buyerRole}</span>
                          </span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {bv.offerGold}g ({profit >= 0 ? `+${profit}g` : `${profit}g`})
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-400">{bv.reason}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {lastOutcome.auctionEligible && lastOutcome.auctionRange && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Gavel className="w-4 h-4" />
                    <span>Epic+ Auction House Eligible</span>
                  </div>
                  <div className="text-xs text-stone-200">
                    Projected Auction Hammer:{' '}
                    <span className="font-mono tabular-nums font-semibold text-amber-300">
                      {lastOutcome.auctionRange.min}g – {lastOutcome.auctionRange.max}g
                    </span>{' '}
                    + major Total Fame surge.
                  </div>
                </div>
              )}

              {!lastOutcome.auctionEligible && lastOutcome.qualityClass !== 'Ruined' && (
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Sparkles className="w-3.5 h-3.5 text-stone-500" />
                  <span>Reach Epic or higher quality to unlock Grand Forge Auction bidding.</span>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
