import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Hammer } from 'lucide-react';
import {
  checkBlueprintResearchPrereqs,
  useGameState,
  type ActiveForgeJob,
  type VaultGearItem,
} from '../context/GameStateContext';
import { ALL_BLUEPRINTS } from '../data/blueprints';
import { MATERIALS } from '../data/materials';
import type {
  Blueprint,
  EquipmentTypeId,
  Material,
  MaterialPurityId,
} from '../types/wiki';
import {
  computeForgeDurationEstimate,
  computeForgeProjection,
  computeWorkshopLuck,
  executeSimulatedForge,
  formatCraftDuration,
  getQualityTierOrder,
  isGemVesselAccessory,
  isMaterialAllowedForSlot,
  type SimulatedForgeOutcome,
  type SlotSelection,
} from '../utils/forgeSimulator';
import { ALL_PURITY_IDS } from '../utils/materialPurity';
import { computeForgeRawXp } from '../utils/progressionXp';
import { CrucibleSmeltingPanel } from './forge/CrucibleSmeltingPanel';
import { ForgeProjectionPanel } from './forge/ForgeProjectionPanel';
import {
  CRAFT_MATERIALS,
  CRUCIBLE_FLUXES,
  defaultSlotsForBlueprint,
  getMaterialQtyFromState,
  getOwnedPurityCount,
  HEARTH_FUELS,
  MaterialHoverCard,
  pickBestOwnedPurityFromBuckets,
  QUENCH_MEDIA,
} from './forge/ForgeVisualPickers';
import { SlotSelectorPanel } from './forge/SlotSelectorPanel';

interface ForgeSandboxViewProps {
  initialBlueprint?: Blueprint | null;
  initialTab?: 'bench' | 'crucible';
  onRequestClose?: () => void;
}

export const ForgeSandboxView = memo(function ForgeSandboxView({
  initialBlueprint,
  initialTab,
  onRequestClose,
}: ForgeSandboxViewProps) {
  const {
    state,
    synergies,
    skillBonuses,
    activeMarketEventSpec,
    startResearch,
    startForgeJob,
  } = useGameState();

  const [initialResolvedBp] = useState<Blueprint>(() => {
    if (initialBlueprint) return initialBlueprint;
    const starterOrOwned =
      ALL_BLUEPRINTS.find(
        (b) => state.unlockedBlueprintIds.includes(b.id) && b.typeId === 'daggers'
      ) ??
      ALL_BLUEPRINTS.find((b) => state.unlockedBlueprintIds.includes(b.id)) ??
      ALL_BLUEPRINTS.find((b) => b.isStarter && b.typeId === 'daggers') ??
      ALL_BLUEPRINTS[0];
    return starterOrOwned;
  });

  const [activeTab, setActiveTab] = useState<'bench' | 'crucible'>(initialTab ?? 'bench');
  const [freeTestMode, setFreeTestMode] = useState<boolean>(false);
  const [selectedType, setSelectedType] = useState<EquipmentTypeId>(initialResolvedBp.typeId);
  const [blueprintId, setBlueprintId] = useState<string>(initialResolvedBp.id);
  const [slots, setSlots] = useState<SlotSelection[]>(() =>
    defaultSlotsForBlueprint(initialResolvedBp, state.materials, state.materialPurities)
  );

  const [fuelId, setFuelId] = useState<string>(() => {
    const owned = HEARTH_FUELS.find(
      (f) => getMaterialQtyFromState(state.materials, state.materialPurities, f.id) > 0
    );
    return owned?.id ?? 'wood_charcoal';
  });
  const [fuelPurity, setFuelPurity] = useState<MaterialPurityId>(() =>
    pickBestOwnedPurityFromBuckets(
      state.materialPurities[
        HEARTH_FUELS.find(
          (f) => getMaterialQtyFromState(state.materials, state.materialPurities, f.id) > 0
        )?.id ?? 'wood_charcoal'
      ],
      'Standard'
    )
  );
  const [fluxId, setFluxId] = useState<string>(() => {
    const owned = CRUCIBLE_FLUXES.find(
      (f) => getMaterialQtyFromState(state.materials, state.materialPurities, f.id) > 0
    );
    return owned?.id ?? 'none';
  });
  const [fluxPurity, setFluxPurity] = useState<MaterialPurityId>(() => {
    const owned = CRUCIBLE_FLUXES.find(
      (f) => getMaterialQtyFromState(state.materials, state.materialPurities, f.id) > 0
    );
    return owned
      ? pickBestOwnedPurityFromBuckets(state.materialPurities[owned.id], 'Standard')
      : 'Standard';
  });
  const [quenchId, setQuenchId] = useState<string>(() => {
    const owned = QUENCH_MEDIA.find(
      (q) => getMaterialQtyFromState(state.materials, state.materialPurities, q.id) > 0
    );
    return owned?.id ?? 'none';
  });
  const [quenchPurity, setQuenchPurity] = useState<MaterialPurityId>(() => {
    const owned = QUENCH_MEDIA.find(
      (q) => getMaterialQtyFromState(state.materials, state.materialPurities, q.id) > 0
    );
    return owned
      ? pickBestOwnedPurityFromBuckets(state.materialPurities[owned.id], 'Standard')
      : 'Standard';
  });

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
  const [hoveredMatInfo, setHoveredMatInfo] = useState<{
    material: Material;
    rect: { left: number; right: number; top: number; bottom: number };
  } | null>(null);

  const handleHoverMaterial = useCallback(
    (material: Material | null, anchorEl?: HTMLElement | null) => {
      if (!material || !anchorEl) {
        setHoveredMatInfo(null);
        return;
      }
      const r = anchorEl.getBoundingClientRect();
      setHoveredMatInfo({
        material,
        rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
      });
    },
    []
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const firstBpEffectRef = useRef(true);
  useEffect(() => {
    if (firstBpEffectRef.current) {
      firstBpEffectRef.current = false;
      return;
    }
    if (initialBlueprint) {
      setSelectedType(initialBlueprint.typeId);
      setBlueprintId(initialBlueprint.id);
      setSlots(
        defaultSlotsForBlueprint(
          initialBlueprint,
          freeTestMode ? undefined : state.materials,
          freeTestMode ? undefined : state.materialPurities
        )
      );
      setLastOutcome(null);
      setForgeStatusMsg(null);
    }
  }, [initialBlueprint]);

  const blueprintsInType = useMemo(
    () => ALL_BLUEPRINTS.filter((b) => b.typeId === selectedType),
    [selectedType]
  );

  const unlockedSet = useMemo(
    () => new Set(state.unlockedBlueprintIds),
    [state.unlockedBlueprintIds]
  );

  const selectableBlueprints = useMemo(
    () =>
      freeTestMode
        ? blueprintsInType
        : blueprintsInType.filter((b) => unlockedSet.has(b.id)),
    [freeTestMode, blueprintsInType, unlockedSet]
  );

  const blueprint = useMemo(
    () =>
      ALL_BLUEPRINTS.find((b) => b.id === blueprintId) ??
      selectableBlueprints[0] ??
      blueprintsInType[0],
    [blueprintId, selectableBlueprints, blueprintsInType]
  );

  const getMaterialOwnedQty = useCallback(
    (matId: string): number =>
      getMaterialQtyFromState(state.materials, state.materialPurities, matId),
    [state.materialPurities, state.materials]
  );

  const selectableFuels = useMemo(
    () =>
      freeTestMode
        ? HEARTH_FUELS
        : HEARTH_FUELS.filter((f) => getMaterialOwnedQty(f.id) > 0),
    [freeTestMode, getMaterialOwnedQty]
  );
  const selectableFluxes = useMemo(
    () =>
      freeTestMode
        ? CRUCIBLE_FLUXES
        : CRUCIBLE_FLUXES.filter((f) => getMaterialOwnedQty(f.id) > 0),
    [freeTestMode, getMaterialOwnedQty]
  );
  const selectableQuenches = useMemo(
    () =>
      freeTestMode
        ? QUENCH_MEDIA
        : QUENCH_MEDIA.filter((q) => getMaterialOwnedQty(q.id) > 0),
    [freeTestMode, getMaterialOwnedQty]
  );

  // Auto-select owned materials/consumables and unlocked blueprint when in Workshop Mode
  useEffect(() => {
    if (freeTestMode) return;
    if (selectableBlueprints.length > 0 && !unlockedSet.has(blueprint.id)) {
      const firstUnlocked = selectableBlueprints[0];
      setBlueprintId(firstUnlocked.id);
      setSlots(defaultSlotsForBlueprint(firstUnlocked));
    }
  }, [freeTestMode, selectableBlueprints, unlockedSet, blueprint.id]);

  const pickBestOwnedPurity = useCallback(
    (
      buckets?: Partial<Record<MaterialPurityId, number>>,
      fallback: MaterialPurityId = 'Standard'
    ): MaterialPurityId => pickBestOwnedPurityFromBuckets(buckets, fallback),
    []
  );

  useEffect(() => {
    if (freeTestMode) return;
    let changed = false;
    const nextSlots = slots.map((slot, idx) => {
      let nextMat = slot.material;
      let nextPur = slot.purity;
      if (getMaterialOwnedQty(nextMat.id) <= 0) {
        const spec = blueprint.slotSpecs[idx];
        const firstOwned = CRAFT_MATERIALS.find(
          (m) => isMaterialAllowedForSlot(m, spec) && getMaterialOwnedQty(m.id) > 0
        );
        if (firstOwned && firstOwned.id !== nextMat.id) {
          nextMat = firstOwned;
          changed = true;
        }
      }
      if (getMaterialOwnedQty(nextMat.id) > 0) {
        const ownedCur = getOwnedPurityCount(
          nextMat.id,
          nextPur,
          state.materialPurities,
          state.materials
        );
        if (ownedCur <= 0) {
          const best = pickBestOwnedPurity(state.materialPurities[nextMat.id], nextPur);
          if (best !== nextPur) {
            nextPur = best;
            changed = true;
          }
        }
      }
      return nextMat !== slot.material || nextPur !== slot.purity
        ? { ...slot, material: nextMat, purity: nextPur }
        : slot;
    });
    if (changed) {
      setSlots(nextSlots);
    }
  }, [
    freeTestMode,
    slots,
    blueprint.slotSpecs,
    getMaterialOwnedQty,
    state.materialPurities,
    state.materials,
    pickBestOwnedPurity,
  ]);

  useEffect(() => {
    if (freeTestMode) return;
    if (getMaterialOwnedQty(fuelId) <= 0 && selectableFuels.length > 0) {
      setFuelId(selectableFuels[0].id);
    }
  }, [freeTestMode, fuelId, selectableFuels, getMaterialOwnedQty]);

  useEffect(() => {
    if (freeTestMode) return;
    const buckets = state.materialPurities[fuelId];
    if (getMaterialOwnedQty(fuelId) > 0 && (buckets?.[fuelPurity] ?? 0) <= 0) {
      const next = pickBestOwnedPurity(buckets, fuelPurity);
      if (next !== fuelPurity) setFuelPurity(next);
    }
  }, [freeTestMode, fuelId, fuelPurity, state.materialPurities, getMaterialOwnedQty, pickBestOwnedPurity]);

  useEffect(() => {
    if (freeTestMode) return;
    if (fluxId !== 'none' && getMaterialOwnedQty(fluxId) <= 0) {
      setFluxId(selectableFluxes[0]?.id ?? 'none');
    }
  }, [freeTestMode, fluxId, selectableFluxes, getMaterialOwnedQty]);

  useEffect(() => {
    if (freeTestMode || fluxId === 'none') return;
    const buckets = state.materialPurities[fluxId];
    if (getMaterialOwnedQty(fluxId) > 0 && (buckets?.[fluxPurity] ?? 0) <= 0) {
      const next = pickBestOwnedPurity(buckets, fluxPurity);
      if (next !== fluxPurity) setFluxPurity(next);
    }
  }, [freeTestMode, fluxId, fluxPurity, state.materialPurities, getMaterialOwnedQty, pickBestOwnedPurity]);

  useEffect(() => {
    if (freeTestMode) return;
    if (quenchId !== 'none' && getMaterialOwnedQty(quenchId) <= 0) {
      setQuenchId(selectableQuenches[0]?.id ?? 'none');
    }
  }, [freeTestMode, quenchId, selectableQuenches, getMaterialOwnedQty]);

  useEffect(() => {
    if (freeTestMode || quenchId === 'none') return;
    const buckets = state.materialPurities[quenchId];
    if (getMaterialOwnedQty(quenchId) > 0 && (buckets?.[quenchPurity] ?? 0) <= 0) {
      const next = pickBestOwnedPurity(buckets, quenchPurity);
      if (next !== quenchPurity) setQuenchPurity(next);
    }
  }, [freeTestMode, quenchId, quenchPurity, state.materialPurities, getMaterialOwnedQty, pickBestOwnedPurity]);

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

  const isBlueprintUnlocked = unlockedSet.has(blueprint.id);
  const stateRef = useRef(state);
  stateRef.current = state;
  const prereqStatus = useMemo(
    () => checkBlueprintResearchPrereqs(blueprint, stateRef.current),
    [
      blueprint,
      state.unlockedBlueprintIds,
      state.forgedBlueprintMaxQuality,
      state.xp.mainXp,
      state.xp.typeXp,
      state.xp.researchPoints,
      state.playerSkillRanks,
    ]
  );

  // Active XP & Hammer either comes from live player progression or Sandbox sliders
  const activeMainXp = freeTestMode ? sandboxMainXp : state.xp.mainXp;
  const activeTypeXp = freeTestMode ? sandboxTypeXp : state.xp.typeXp[blueprint.typeId] ?? 1;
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
      const have = getMaterialOwnedQty(matId);
      if (have < need) {
        const mat = MATERIALS.find((m) => m.id === matId);
        missing.push({ name: mat?.name ?? matId, need, have });
      }
    }
    return missing;
  }, [requiredInventory, getMaterialOwnedQty]);

  const slotColors = useMemo(() => slots.map((s) => s.material.colorHex), [slots]);
  const slotMaterialIds = useMemo(() => slots.map((s) => s.material.id), [slots]);

  const handleSelectBlueprint = (bp: Blueprint) => {
    setSelectedType(bp.typeId);
    setBlueprintId(bp.id);
    setSlots(
      defaultSlotsForBlueprint(
        bp,
        freeTestMode ? undefined : state.materials,
        freeTestMode ? undefined : state.materialPurities
      )
    );
    setLastOutcome(null);
    setForgeStatusMsg(null);
  };

  const handleTypeChange = (typeId: EquipmentTypeId) => {
    setSelectedType(typeId);
    const inType = ALL_BLUEPRINTS.filter((b) => b.typeId === typeId);
    const first =
      (!freeTestMode ? inType.find((b) => unlockedSet.has(b.id)) : undefined) ??
      inType[0] ??
      ALL_BLUEPRINTS[0];
    setBlueprintId(first.id);
    setSlots(
      defaultSlotsForBlueprint(
        first,
        freeTestMode ? undefined : state.materials,
        freeTestMode ? undefined : state.materialPurities
      )
    );
    setLastOutcome(null);
    setForgeStatusMsg(null);
  };

  const updateSlotMaterial = (idx: number, matId: string) => {
    const mat = CRAFT_MATERIALS.find((m) => m.id === matId);
    if (!mat) return;
    setSlots((prev) =>
      prev.map((s, i) => {
        if (i !== idx) return s;
        if (freeTestMode) return { ...s, material: mat };
        const ownedCur = getOwnedPurityCount(
          mat.id,
          s.purity,
          state.materialPurities,
          state.materials
        );
        const nextPurity =
          ownedCur > 0
            ? s.purity
            : pickBestOwnedPurity(state.materialPurities[mat.id], s.purity);
        return { ...s, material: mat, purity: nextPurity };
      })
    );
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

    let displayBonus = skillBonuses.pedestalFameLuckBonus;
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
      fuelPurity,
      fluxPurity: flux ? fluxPurity : undefined,
      quenchPurity: quench ? quenchPurity : undefined,
      activeRiskIds,
    });
  }, [
    state.playerLoadout,
    state.gearVault,
    state.shopFurniture,
    state.guildStandings,
    state.fame,
    skillBonuses.pedestalFameLuckBonus,
    quench?.id,
    flux,
    fuelPurity,
    fluxPurity,
    quenchPurity,
    activeRiskIds,
  ]);

  const activeLuck = freeTestMode ? sandboxLuck : workshopLuck.totalLuck;

  const projection = useMemo(
    () =>
      computeForgeProjection({
        blueprint,
        slots,
        fuel,
        fuelPurity,
        flux,
        fluxPurity: flux ? fluxPurity : undefined,
        quench,
        quenchPurity: quench ? quenchPurity : undefined,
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
        skillBonuses: freeTestMode ? undefined : skillBonuses,
      }),
    [
      blueprint,
      slots,
      fuel,
      fuelPurity,
      flux,
      fluxPurity,
      quench,
      quenchPurity,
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
      freeTestMode,
      skillBonuses,
    ]
  );

  const forgeDuration = useMemo(
    () =>
      computeForgeDurationEstimate({
        blueprint,
        slots,
        fuel,
        fuelPurity,
        flux,
        fluxPurity: flux ? fluxPurity : undefined,
        quench,
        quenchPurity: quench ? quenchPurity : undefined,
        activeRiskIds,
        mainXp: activeMainXp,
        typeXp: activeTypeXp,
        blueprintXp: activeBlueprintXp,
        blacksmithCraftingSpeedPct: blacksmithBonus.craftingSpeedPct,
        skillCraftTimeReductionPct: freeTestMode ? 0 : skillBonuses.craftTimeReductionPct,
      }),
    [
      blueprint,
      slots,
      fuel,
      fuelPurity,
      flux,
      fluxPurity,
      quench,
      quenchPurity,
      activeRiskIds,
      activeMainXp,
      activeTypeXp,
      activeBlueprintXp,
      blacksmithBonus.craftingSpeedPct,
      freeTestMode,
      skillBonuses.craftTimeReductionPct,
    ]
  );

  const handleQuickResearch = () => {
    const res = startResearch(blueprint.id);
    setForgeStatusMsg(res.message);
  };

  const isWorkshopForgeBusy =
    !freeTestMode && Boolean(state.activeForgeJob || state.completedForgePickup);

  const handleStrikeAnvil = () => {
    if (!freeTestMode) {
      if (state.activeForgeJob) {
        setForgeStatusMsg(
          `Furnace is busy forging ${state.activeForgeJob.blueprintName} (${formatCraftDuration(
            state.activeForgeJob.remainingSeconds
          )} left). You can browse blueprints, but cannot start another forge yet.`
        );
        return;
      }
      if (state.completedForgePickup) {
        setForgeStatusMsg(
          `Finished ${state.completedForgePickup.vaultItem.name} is waiting at the furnace workstation — store it or place it on a shelf first.`
        );
        return;
      }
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
      fuelPurity,
      flux,
      fluxPurity: flux ? fluxPurity : undefined,
      quench,
      quenchPurity: quench ? quenchPurity : undefined,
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
      skillBonuses: freeTestMode ? undefined : skillBonuses,
    });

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
        slotColors,
        slotMaterialIds,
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
      const consumedExtras: Record<string, { qty: number; purity?: MaterialPurityId }> = {
        [fuel.id]: { qty: consumableUnits, purity: fuelPurity },
      };
      if (flux) consumedExtras[flux.id] = { qty: 1, purity: fluxPurity };
      if (quench) consumedExtras[quench.id] = { qty: 1, purity: quenchPurity };

      const rawXp = computeForgeRawXp({
        difficulty: blueprint.difficulty,
        qualityOrder: getQualityTierOrder(result.qualityClass),
        isRuined: result.qualityClass === 'Ruined',
      });

      const job: ActiveForgeJob = {
        id: `fjob_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        blueprintId: blueprint.id,
        blueprintName: blueprint.name,
        typeId: blueprint.typeId,
        silhouette: blueprint.silhouette,
        tier: blueprint.tier,
        totalSeconds: forgeDuration.totalSeconds,
        remainingSeconds: forgeDuration.totalSeconds,
        vaultItem: newVaultItem,
        fameGain: result.fameGain,
        mainXpGain: rawXp.mainRawXp,
        typeXpGain: rawXp.typeRawXp,
        blueprintXpGain: rawXp.blueprintRawXp,
        newHammerTier: forgedHammerTier,
        slotColors,
        slotMaterialIds,
      };

      const res = startForgeJob(job, consumedSlots, consumedExtras);
      setForgeStatusMsg(res.message);
      if (res.ok) {
        onRequestClose?.();
      }
    } else {
      setLastOutcome(result);
      setForgeStatusMsg('Sandbox Free-Test roll complete (no materials spent, not saved to Vault).');
    }
  };

  const cruciblePower = useMemo(
    () =>
      state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0),
    [state.workshopStations]
  );

  const totalSiloSummary = useMemo(() => {
    let uniqueCount = 0;
    let totalUnits = 0;
    MATERIALS.forEach((mat) => {
      const buckets = state.materialPurities[mat.id];
      const puritySum = buckets
        ? ALL_PURITY_IDS.reduce((sum, pid) => sum + (buckets[pid] ?? 0), 0)
        : 0;
      const owned = Math.max(puritySum, state.materials[mat.id] ?? 0);
      if (owned > 0) {
        uniqueCount += 1;
        totalUnits += owned;
      }
    });
    return { uniqueCount, totalUnits };
  }, [state.materialPurities, state.materials]);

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

        {/* Mode Toggle */}
        <div className="flex flex-col sm:items-end gap-2">
          <div className="inline-flex rounded-lg border border-amber-500/30 bg-[#12151C] p-1">
            <button
              onClick={() => {
                setFreeTestMode(false);
                setForgeStatusMsg(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                freeTestMode
                  ? 'bg-sky-500 text-[#0B0D11]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              Sandbox Free-Test Mode
            </button>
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

      {/* Top-Level Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-400/15 pb-3">
        <div className="inline-flex rounded-lg border border-slate-400/20 bg-[#12151C] p-1 gap-1">
          <button
            onClick={() => setActiveTab('bench')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'bench'
                ? 'bg-amber-500 text-[#0B0D11]'
                : 'text-stone-300 hover:text-white hover:bg-[#181C24]'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Forge Bench</span>
          </button>
          <button
            onClick={() => setActiveTab('crucible')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'crucible'
                ? 'bg-amber-500 text-[#0B0D11]'
                : 'text-stone-300 hover:text-white hover:bg-[#181C24]'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Crucible &amp; Silo Inventory</span>
            <span
              className={`font-mono text-[11px] ${
                activeTab === 'crucible' ? 'text-[#0B0D11]/80' : 'text-amber-300'
              }`}
            >
              ({totalSiloSummary.totalUnits})
            </span>
          </button>
        </div>

        <div className="text-xs font-mono text-stone-400">
          {activeTab === 'bench'
            ? `Active Blueprint: ${blueprint.name} (${blueprint.tier})`
            : `Crucible Capacity Tier ${cruciblePower} · ${totalSiloSummary.uniqueCount} Material Types Stored`}
        </div>
      </div>

      {activeTab === 'crucible' ? (
        <CrucibleSmeltingPanel
          cruciblePower={cruciblePower}
          totalSiloUnits={totalSiloSummary.totalUnits}
          forgeStatusMsg={forgeStatusMsg}
          setForgeStatusMsg={setForgeStatusMsg}
          onRequestClose={onRequestClose}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <SlotSelectorPanel
            freeTestMode={freeTestMode}
            selectedType={selectedType}
            blueprint={blueprint}
            selectableBlueprints={selectableBlueprints}
            unlockedSet={unlockedSet}
            isBlueprintUnlocked={isBlueprintUnlocked}
            prereqStatus={prereqStatus}
            slots={slots}
            slotColors={slotColors}
            slotMaterialIds={slotMaterialIds}
            fuel={fuel}
            fuelId={fuelId}
            fuelPurity={fuelPurity}
            selectableFuels={selectableFuels}
            flux={flux}
            fluxId={fluxId}
            fluxPurity={fluxPurity}
            selectableFluxes={selectableFluxes}
            quench={quench}
            quenchId={quenchId}
            quenchPurity={quenchPurity}
            selectableQuenches={selectableQuenches}
            consumableUnits={consumableUnits}
            activeMainXp={activeMainXp}
            activeTypeXp={activeTypeXp}
            activeBlueprintXp={activeBlueprintXp}
            activeHammerTier={activeHammerTier}
            sandboxMainXp={sandboxMainXp}
            sandboxTypeXp={sandboxTypeXp}
            sandboxBlueprintXp={sandboxBlueprintXp}
            sandboxHammerTier={sandboxHammerTier}
            executionSkill={executionSkill}
            sandboxLuck={sandboxLuck}
            activeRiskIds={activeRiskIds}
            workshopLuck={workshopLuck}
            projection={projection}
            getMaterialOwnedQty={getMaterialOwnedQty}
            handleTypeChange={handleTypeChange}
            handleSelectBlueprint={handleSelectBlueprint}
            handleQuickResearch={handleQuickResearch}
            handleHoverMaterial={handleHoverMaterial}
            updateSlotMaterial={updateSlotMaterial}
            updateSlotPurity={updateSlotPurity}
            setFuelId={setFuelId}
            setFuelPurity={setFuelPurity}
            setFluxId={setFluxId}
            setFluxPurity={setFluxPurity}
            setQuenchId={setQuenchId}
            setQuenchPurity={setQuenchPurity}
            setSandboxMainXp={setSandboxMainXp}
            setSandboxTypeXp={setSandboxTypeXp}
            setSandboxBlueprintXp={setSandboxBlueprintXp}
            setSandboxHammerTier={setSandboxHammerTier}
            setExecutionSkill={setExecutionSkill}
            setSandboxLuck={setSandboxLuck}
            toggleRisk={toggleRisk}
          />

          <ForgeProjectionPanel
            blueprint={blueprint}
            freeTestMode={freeTestMode}
            isWorkshopForgeBusy={isWorkshopForgeBusy}
            missingMaterials={missingMaterials}
            slotColors={slotColors}
            slotMaterialIds={slotMaterialIds}
            blacksmithBonus={blacksmithBonus}
            projection={projection}
            forgeDuration={forgeDuration}
            forgeStatusMsg={forgeStatusMsg}
            setForgeStatusMsg={setForgeStatusMsg}
            lastOutcome={lastOutcome}
            handleStrikeAnvil={handleStrikeAnvil}
            onRequestClose={onRequestClose}
          />
        </div>
      )}

      {hoveredMatInfo && (
        <MaterialHoverCard
          material={hoveredMatInfo.material}
          anchorRect={hoveredMatInfo.rect}
          ownedQty={getMaterialOwnedQty(hoveredMatInfo.material.id)}
          freeTestMode={freeTestMode}
        />
      )}
    </div>
  );
});
