import { ALL_BLUEPRINTS } from '../../data/blueprints';
import { ALLOY_RECIPES } from '../../data/materials';
import { aggregateSkillBonuses } from '../../data/skillsTree';
import { getQualityTierOrder } from '../../utils/forgeSimulator';
import {
  ALL_PURITY_IDS,
  computeWeightedAveragePurity,
} from '../../utils/materialPurity';
import { applyProgressionXpGain } from '../../utils/progressionXp';
import type { MaterialPurityId } from '../../types/wiki';
import {
  addMaterialUnits,
  applyGuildXpWithSp,
  checkBlueprintResearchPrereqs,
  computeScaledBlueprintResearchCost,
  computeWorkshopSynergies,
  consumeMaterialUnits,
  emptyPurityBuckets,
} from '../gameHydration';
import type {
  ActiveResearchProject,
  GameAction,
  GameState,
  PurityBuckets,
  RefiningJob,
  VaultGearItem,
} from '../gameStateTypes';

function consumeTrackedPurityUnits(
  materials: Record<string, number>,
  purities: Record<string, PurityBuckets>,
  consumedCounts: Partial<Record<MaterialPurityId, number>>,
  materialId: string,
  qty: number
): boolean {
  const prevTotal = materials[materialId] ?? 0;
  const before: PurityBuckets = purities[materialId]
    ? { ...purities[materialId] }
    : { ...emptyPurityBuckets(), Standard: prevTotal };

  if (!consumeMaterialUnits(materials, purities, materialId, qty)) {
    return false;
  }

  const after = purities[materialId] ?? emptyPurityBuckets();
  for (const pId of ALL_PURITY_IDS) {
    const used = Math.max(0, (before[pId] ?? 0) - (after[pId] ?? 0));
    if (used > 0) {
      consumedCounts[pId] = (consumedCounts[pId] ?? 0) + used;
    }
  }
  return true;
}

export function handleCraftAction(state: GameState, action: GameAction): GameState | null {
  switch (action.type) {
    case 'START_RESEARCH': {
      const bp = ALL_BLUEPRINTS.find((b) => b.id === action.blueprintId);
      if (!bp) return state;
      if (state.unlockedBlueprintIds.includes(action.blueprintId)) return state;
      if (
        state.activeResearch?.blueprintId === action.blueprintId ||
        state.researchQueue.some((q) => q.blueprintId === action.blueprintId)
      ) {
        return state;
      }
      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const maxQueueSlots = 1 + sb.researchQueueBonus;
      if (state.activeResearch && state.researchQueue.length >= maxQueueSlots) {
        return state;
      }
      const prereqs = checkBlueprintResearchPrereqs(bp, state);
      if (!prereqs.ok) return state;
      const synergies = computeWorkshopSynergies(
        state.workshopStations,
        state.shopFurniture,
        state.shopExpansionLevel,
        state.gearVault
      );
      const scaled = computeScaledBlueprintResearchCost(bp, state, synergies, sb);
      const effectiveGoldCost = scaled.goldCost;
      const effectiveRequiredEffort = Math.max(8, scaled.requiredEffort);
      const rpCost = action.researchXpCost ?? prereqs.requiredResearchXp;
      if (state.gold < effectiveGoldCost || state.xp.researchPoints < rpCost) return state;

      const project: ActiveResearchProject = {
        blueprintId: action.blueprintId,
        name: action.name,
        requiredEffort: effectiveRequiredEffort,
        accumulatedEffort: 0,
        goldPaid: effectiveGoldCost,
        researchXpPaid: rpCost,
        startedDay: state.day,
      };

      return {
        ...state,
        gold: Math.max(0, state.gold - effectiveGoldCost),
        xp: {
          ...state.xp,
          researchPoints: Math.max(0, state.xp.researchPoints - rpCost),
        },
        activeResearch: state.activeResearch ? state.activeResearch : project,
        researchQueue: state.activeResearch
          ? [...state.researchQueue, project]
          : state.researchQueue,
      };
    }

    case 'CANCEL_RESEARCH': {
      if (state.activeResearch?.blueprintId === action.blueprintId) {
        const refund = Math.round(state.activeResearch.goldPaid * 0.5);
        const rpRefund = Math.round((state.activeResearch.researchXpPaid ?? 0) * 0.5);
        const [nextActive, ...restQueue] = state.researchQueue;
        return {
          ...state,
          gold: state.gold + refund,
          xp: {
            ...state.xp,
            researchPoints: state.xp.researchPoints + rpRefund,
          },
          activeResearch: nextActive ?? null,
          researchQueue: restQueue,
        };
      }
      const queued = state.researchQueue.find((q) => q.blueprintId === action.blueprintId);
      if (!queued) return state;
      const rpRefund = Math.round((queued.researchXpPaid ?? 0) * 0.8);
      return {
        ...state,
        gold: state.gold + Math.round(queued.goldPaid * 0.8),
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints + rpRefund,
        },
        researchQueue: state.researchQueue.filter((q) => q.blueprintId !== action.blueprintId),
      };
    }

    case 'START_REFINING_JOB': {
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const ownedPurity = nextPurities[action.materialId]?.[action.fromPurity] ?? 0;
      if (ownedPurity < action.qty) return state;
      if ((nextMaterials[action.fuelId] ?? 0) < action.fuelQty) return state;

      if (!consumeMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty, action.fromPurity)) {
        return state;
      }
      if (!consumeMaterialUnits(nextMaterials, nextPurities, action.fuelId, action.fuelQty)) {
        return state;
      }

      const job: RefiningJob = {
        id: `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        materialId: action.materialId,
        fromPurity: action.fromPurity,
        toPurity: action.toPurity,
        qty: action.qty,
        daysLeft: 1,
      };

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        refiningJobs: [...state.refiningJobs, job],
      };
    }

    case 'SMELT_ALLOY': {
      const recipe = ALLOY_RECIPES.find((r) => r.id === action.recipeId);
      if (!recipe) return state;

      const cruciblePower = state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0);
      if (cruciblePower < recipe.minFurnaceTier) return state;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const consumedPurityCounts: Partial<Record<MaterialPurityId, number>> = {};

      for (const req of recipe.inputRequirements) {
        if (
          !consumeTrackedPurityUnits(
            nextMaterials,
            nextPurities,
            consumedPurityCounts,
            req.materialId,
            req.qty
          )
        ) {
          return state;
        }
      }
      if (recipe.fluxMaterialId) {
        if (
          !consumeTrackedPurityUnits(
            nextMaterials,
            nextPurities,
            consumedPurityCounts,
            recipe.fluxMaterialId,
            1
          )
        ) {
          return state;
        }
      }
      if (
        !consumeTrackedPurityUnits(
          nextMaterials,
          nextPurities,
          consumedPurityCounts,
          recipe.fuelMaterialId,
          1
        )
      ) {
        return state;
      }

      const inheritedPurity = computeWeightedAveragePurity(consumedPurityCounts);

      addMaterialUnits(
        nextMaterials,
        nextPurities,
        recipe.outputMaterialId,
        recipe.outputQty,
        inheritedPurity
      );

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
      };
    }

    case 'RECORD_FORGE': {
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };

      if (!action.freeTestMode) {
        for (const slot of action.consumedSlots) {
          if (
            !consumeMaterialUnits(
              nextMaterials,
              nextPurities,
              slot.materialId,
              slot.qty,
              slot.purity
            )
          ) {
            return state;
          }
        }
        for (const [matId, entry] of Object.entries(action.consumedExtras)) {
          const qty = typeof entry === 'number' ? entry : entry.qty;
          const purity = typeof entry === 'number' ? undefined : entry.purity;
          if (!consumeMaterialUnits(nextMaterials, nextPurities, matId, qty, purity)) {
            return state;
          }
        }
      }

      // Apply light durability wear to hired Blacksmith hammers
      const nextVaultBase = state.gearVault.map((g) => {
        if (!action.freeTestMode && g.typeId === 'forge_hammers' && g.assignedToWorkerId) {
          return { ...g, durability: Math.max(0, g.durability - 4) };
        }
        return g;
      });

      const forgedOrder =
        !action.freeTestMode && action.vaultItem.qualityClass !== 'Ruined'
          ? getQualityTierOrder(action.vaultItem.qualityClass)
          : 0;
      const nextForgedMax =
        forgedOrder > 0
          ? {
              ...state.forgedBlueprintMaxQuality,
              [action.blueprintId]: Math.max(
                state.forgedBlueprintMaxQuality[action.blueprintId] ?? 0,
                forgedOrder
              ),
            }
          : state.forgedBlueprintMaxQuality;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const xpApplied = applyProgressionXpGain(state.xp, {
        typeId: action.typeId,
        blueprintId: action.blueprintId,
        mainRawXp: action.mainXpGain,
        typeRawXp: action.typeXpGain,
        blueprintRawXp: action.blueprintXpGain,
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        action.freeTestMode ? 0 : 14,
        xpApplied.nextXp.researchPoints
      );
      return {
        ...state,
        fame: state.fame + action.fameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        materials: nextMaterials,
        materialPurities: nextPurities,
        forgedBlueprintMaxQuality: nextForgedMax,
        gearVault: [action.vaultItem, ...nextVaultBase],
        xp: {
          ...xpApplied.nextXp,
          researchPoints: guildSp.nextResearchPoints,
          hammerTier: Math.max(
            state.xp.hammerTier,
            action.newHammerTier ? Math.min(10, action.newHammerTier) : state.xp.hammerTier
          ),
        },
      };
    }

    case 'START_FORGE_JOB': {
      if (state.activeForgeJob || state.completedForgePickup) return state;
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };

      for (const slot of action.consumedSlots) {
        if (
          !consumeMaterialUnits(
            nextMaterials,
            nextPurities,
            slot.materialId,
            slot.qty,
            slot.purity
          )
        ) {
          return state;
        }
      }
      for (const [matId, entry] of Object.entries(action.consumedExtras)) {
        const qty = typeof entry === 'number' ? entry : entry.qty;
        const purity = typeof entry === 'number' ? undefined : entry.purity;
        if (!consumeMaterialUnits(nextMaterials, nextPurities, matId, qty, purity)) {
          return state;
        }
      }

      const nextVaultBase = state.gearVault.map((g) => {
        if (g.typeId === 'forge_hammers' && g.assignedToWorkerId) {
          return { ...g, durability: Math.max(0, g.durability - 4) };
        }
        return g;
      });

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        gearVault: nextVaultBase,
        activeForgeJob: action.job,
      };
    }

    case 'COLLECT_FORGED_ITEM': {
      const pickup = state.completedForgePickup;
      if (!pickup) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const xpApplied = applyProgressionXpGain(state.xp, {
        typeId: pickup.typeId,
        blueprintId: pickup.blueprintId,
        mainRawXp: pickup.mainXpGain,
        typeRawXp: pickup.typeXpGain,
        blueprintRawXp: pickup.blueprintXpGain,
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });

      const forgedOrder =
        pickup.vaultItem.qualityClass !== 'Ruined'
          ? getQualityTierOrder(pickup.vaultItem.qualityClass)
          : 0;
      const nextForgedMax =
        forgedOrder > 0
          ? {
              ...state.forgedBlueprintMaxQuality,
              [pickup.blueprintId]: Math.max(
                state.forgedBlueprintMaxQuality[pickup.blueprintId] ?? 0,
                forgedOrder
              ),
            }
          : state.forgedBlueprintMaxQuality;

      const guildSp = applyGuildXpWithSp(state.guildXp, 14, xpApplied.nextXp.researchPoints);
      let nextFurniture = state.shopFurniture;
      let stockedOnShelf = false;

      if (action.target === 'shelf') {
        let targetFurnId = action.furnitureId;
        let targetSlotIdx = action.slotIndex;

        if (!targetFurnId || targetSlotIdx === undefined) {
          for (const f of state.shopFurniture) {
            if (f.slotCapacity <= 0) continue;
            const emptyIdx = Array.from({ length: f.slotCapacity }, (_, i) => i).find(
              (i) => !(f.displayedGearIds[i] ?? '')
            );
            if (emptyIdx !== undefined) {
              targetFurnId = f.id;
              targetSlotIdx = emptyIdx;
              break;
            }
          }
        }

        if (targetFurnId && targetSlotIdx !== undefined) {
          nextFurniture = state.shopFurniture.map((f) => {
            if (f.id !== targetFurnId) return f;
            const slots = Array.from(
              { length: f.slotCapacity },
              (_, idx) => f.displayedGearIds[idx] ?? ''
            );
            if (targetSlotIdx! >= 0 && targetSlotIdx! < f.slotCapacity) {
              slots[targetSlotIdx!] = pickup.vaultItem.id;
              stockedOnShelf = true;
            }
            return { ...f, displayedGearIds: slots };
          });
        }
      }

      const displayedSet = new Set(
        nextFurniture.flatMap((f) => f.displayedGearIds).filter(Boolean)
      );
      const insertedItem: VaultGearItem = {
        ...pickup.vaultItem,
        stockedOnShelf: stockedOnShelf || displayedSet.has(pickup.vaultItem.id),
      };
      const nextVault = [insertedItem, ...state.gearVault].map((g) => ({
        ...g,
        stockedOnShelf: displayedSet.has(g.id),
      }));

      return {
        ...state,
        fame: state.fame + pickup.fameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        forgedBlueprintMaxQuality: nextForgedMax,
        gearVault: nextVault,
        shopFurniture: nextFurniture,
        completedForgePickup: null,
        heldGearId: action.target === 'hand' ? insertedItem.id : state.heldGearId,
        xp: {
          ...xpApplied.nextXp,
          researchPoints: guildSp.nextResearchPoints,
          hammerTier: Math.max(
            state.xp.hammerTier,
            pickup.newHammerTier ? Math.min(10, pickup.newHammerTier) : state.xp.hammerTier
          ),
        },
      };
    }

    case 'SET_HELD_GEAR': {
      if (!action.gearId) {
        return state.heldGearId ? { ...state, heldGearId: null } : state;
      }
      const target = state.gearVault.find((g) => g.id === action.gearId);
      if (!target || target.assignedToWorkerId) return state;
      const nextFurniture = state.shopFurniture.map((f) => ({
        ...f,
        displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
      }));
      const displayedSet = new Set(
        nextFurniture.flatMap((f) => f.displayedGearIds).filter(Boolean)
      );
      return {
        ...state,
        heldGearId: target.id,
        shopFurniture: nextFurniture,
        gearVault: state.gearVault.map((g) => ({
          ...g,
          stockedOnShelf: displayedSet.has(g.id),
        })),
      };
    }

    case 'START_SMELT_JOB': {
      if (state.activeSmeltJob) return state;
      const recipe = ALLOY_RECIPES.find((r) => r.id === action.job.recipeId);
      if (!recipe) return state;

      const cruciblePower = state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0);
      if (cruciblePower < recipe.minFurnaceTier) return state;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const consumedPurityCounts: Partial<Record<MaterialPurityId, number>> = {};

      for (const req of recipe.inputRequirements) {
        if (
          !consumeTrackedPurityUnits(
            nextMaterials,
            nextPurities,
            consumedPurityCounts,
            req.materialId,
            req.qty
          )
        ) {
          return state;
        }
      }
      if (recipe.fluxMaterialId) {
        if (
          !consumeTrackedPurityUnits(
            nextMaterials,
            nextPurities,
            consumedPurityCounts,
            recipe.fluxMaterialId,
            1
          )
        ) {
          return state;
        }
      }
      if (
        !consumeTrackedPurityUnits(
          nextMaterials,
          nextPurities,
          consumedPurityCounts,
          recipe.fuelMaterialId,
          1
        )
      ) {
        return state;
      }

      const inheritedPurity = computeWeightedAveragePurity(consumedPurityCounts);

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeSmeltJob: {
          ...action.job,
          outputPurity: inheritedPurity,
        },
        completedSmeltNotice: null,
      };
    }

    case 'TICK_CRAFT_JOBS': {
      const hasAny =
        Boolean(state.activeForgeJob) ||
        Boolean(state.activeSmeltJob) ||
        Boolean(state.completedSmeltNotice);
      if (!hasAny) return state;

      const dt = Math.max(1, action.deltaSeconds);
      let nextForge = state.activeForgeJob;
      let nextPickup = state.completedForgePickup;
      let nextSmelt = state.activeSmeltJob;
      let nextSmeltNotice = state.completedSmeltNotice;
      let nextMaterials = state.materials;
      let nextPurities = state.materialPurities;

      if (nextForge) {
        const rem = nextForge.remainingSeconds - dt;
        if (rem <= 0) {
          nextPickup = {
            id: nextForge.id,
            blueprintId: nextForge.blueprintId,
            blueprintName: nextForge.blueprintName,
            typeId: nextForge.typeId,
            vaultItem: nextForge.vaultItem,
            fameGain: nextForge.fameGain,
            mainXpGain: nextForge.mainXpGain,
            typeXpGain: nextForge.typeXpGain,
            blueprintXpGain: nextForge.blueprintXpGain,
            newHammerTier: nextForge.newHammerTier,
            completedAtMs: Date.now(),
          };
          nextForge = null;
        } else {
          nextForge = { ...nextForge, remainingSeconds: rem };
        }
      }

      if (nextSmeltNotice) {
        const remNotice = nextSmeltNotice.remainingNoticeSec - 1;
        nextSmeltNotice =
          remNotice <= 0 ? null : { ...nextSmeltNotice, remainingNoticeSec: remNotice };
      }

      if (nextSmelt) {
        const rem = nextSmelt.remainingSeconds - dt;
        if (rem <= 0) {
          nextMaterials = { ...state.materials };
          nextPurities = { ...state.materialPurities };
          const outputPurity = nextSmelt.outputPurity ?? 'Standard';
          addMaterialUnits(
            nextMaterials,
            nextPurities,
            nextSmelt.outputMaterialId,
            nextSmelt.outputQty,
            outputPurity
          );
          nextSmeltNotice = {
            id: nextSmelt.id,
            recipeName: nextSmelt.recipeName,
            outputMaterialId: nextSmelt.outputMaterialId,
            outputQty: nextSmelt.outputQty,
            outputPurity,
            remainingNoticeSec: 14,
          };
          nextSmelt = null;
        } else {
          nextSmelt = { ...nextSmelt, remainingSeconds: rem };
        }
      }

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeForgeJob: nextForge,
        completedForgePickup: nextPickup,
        activeSmeltJob: nextSmelt,
        completedSmeltNotice: nextSmeltNotice,
      };
    }

    case 'DISMISS_SMELT_NOTICE':
      return state.completedSmeltNotice ? { ...state, completedSmeltNotice: null } : state;

    case 'REPAIR_VAULT_GEAR': {
      if (state.gold < action.repairCost) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.repairCost),
        gearVault: state.gearVault.map((g) =>
          g.id === action.gearId ? { ...g, durability: g.maxDurability } : g
        ),
      };
    }

    case 'TOGGLE_SHELF_STOCK':
      return {
        ...state,
        gearVault: state.gearVault.map((g) =>
          g.id === action.gearId ? { ...g, stockedOnShelf: !g.stockedOnShelf } : g
        ),
      };

    default:
      return null;
  }
}
