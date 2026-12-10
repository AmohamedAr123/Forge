import { ALL_BLUEPRINTS } from "../data/blueprints";
import { ALLOY_RECIPES, MATERIALS } from "../data/materials";
import {
  applyGemsToStatsAndPower,
  ENCHANTMENT_GEM_BY_ID,
  getMaxGemSlotsForTier,
  rollMobGemDrops,
} from "../data/enchantmentGems";
import {
  DYNAMIC_MARKET_EVENTS,
  EXPEDITION_ZONES,
  GUILD_CONTRACTS,
  QUALITY_CLASSES,
} from "../data/systemsAndLore";
import {
  getShopInteriorBounds,
  SHOP_EXPANSION_TIERS,
  SHOP_FURNITURE_CATALOG,
  type CoreStationId,
  type StationTransform,
} from "../data/shopFurnitureCatalog";
import { getQualityTierOrder } from "../utils/forgeSimulator";
import {
  getMaxConcurrentExpeditions,
  getMaxPartySizeForGuildLevel,
  simulateSquadExpedition,
} from "../engine/expeditionEngine";
import { getProvisionTierById, getWorldBiomeById } from "../data/biomes";
import {
  clampShopPurity,
  computeToolQualityScore,
  rollGatheredMaterialPurity,
} from "../utils/materialPurity";
import { applyProgressionXpGain } from "../utils/progressionXp";
import {
  aggregateSkillBonuses,
  getSkillResetGoldCost,
  getSkillSpentSp,
  isSkillNodeUnlocked,
  SKILL_NODE_BY_ID,
} from "../data/skillsTree";
import { getRelationshipTierLabel } from "../data/npcParts";
import type {
  EnchantmentGemDropSummary,
  ExpeditionDispatchMode,
  GemLevel,
  SocketedGemEntry,
} from "../types/wiki";
import type {
  ActiveExpeditionSlot,
  ActiveResearchProject,
  ExpeditionResultReport,
  GameAction,
  GameState,
  HiredWorker,
  PlayerLoadout,
  PlacedShopFurniture,
  RefiningJob,
  VaultGearItem,
} from "./gameStateTypes";
import {
  addGemUnits,
  addMaterialUnits,
  advanceSingleDay,
  applyGuildXpWithSp,
  checkBlueprintResearchPrereqs,
  computeWorkshopSynergies,
  consumeGemUnits,
  consumeMaterialUnits,
  evaluateCommissionItemMatch,
  evaluateExpeditionForecast,
  generateCustomerCommission,
  generateHirePool,
  hydrateVaultItem,
} from "./gameHydration";

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'HYDRATE_WORLD':
      return action.state;

    case 'ADJUST_STATS': {
      if (action.advanceDay) {
        const salesGain = action.deltaGold > 0 ? action.deltaGold : 0;
        const goldBase = action.deltaGold < 0 ? Math.max(0, state.gold + action.deltaGold) : state.gold;
        const prep: GameState = {
          ...state,
          gold: goldBase,
          fame: Math.max(0, state.fame + action.deltaFame),
        };
        return advanceSingleDay(prep, salesGain);
      }
      return {
        ...state,
        gold: Math.max(0, state.gold + action.deltaGold),
        fame: Math.max(0, state.fame + action.deltaFame),
        dailySalesTrack:
          action.deltaGold > 0 ? state.dailySalesTrack + action.deltaGold : state.dailySalesTrack,
      };
    }

    case 'ADVANCE_DAY':
      return advanceSingleDay(state, 0);

    case 'BUY_MATERIAL': {
      if (state.gold < action.totalCost) return state;
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      // Materials shop strictly sells only Q1 (Cracked) or Q2 (Impure) grades
      const boughtPurity = clampShopPurity(action.purity);
      addMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty, boughtPurity);

      const nextMarket = { ...state.activeMarketEvent };
      if (action.isRareShop && nextMarket.rareShopStock[action.materialId] !== undefined) {
        nextMarket.rareShopStock = {
          ...nextMarket.rareShopStock,
          [action.materialId]: Math.max(0, nextMarket.rareShopStock[action.materialId] - action.qty),
        };
      }

      return {
        ...state,
        gold: Math.max(0, state.gold - action.totalCost),
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeMarketEvent: nextMarket,
      };
    }

    case 'SELL_MATERIAL': {
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      if (!consumeMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty)) {
        return state;
      }
      return {
        ...state,
        gold: state.gold + action.goldEarned,
        dailySalesTrack: state.dailySalesTrack + action.goldEarned,
        materials: nextMaterials,
        materialPurities: nextPurities,
      };
    }

    case 'BUY_GEAR': {
      if (state.gold < action.item.estimatedValue) return state;
      const newGear = hydrateVaultItem({
        ...action.item,
        source: 'purchased',
        createdDay: state.day,
      });
      return {
        ...state,
        gold: Math.max(0, state.gold - action.item.estimatedValue),
        gearVault: [newGear, ...state.gearVault],
      };
    }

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
      const rpCost = action.researchXpCost ?? prereqs.requiredResearchXp;
      if (state.gold < action.goldCost || state.xp.researchPoints < rpCost) return state;

      const project: ActiveResearchProject = {
        blueprintId: action.blueprintId,
        name: action.name,
        requiredEffort: Math.max(8, action.requiredEffort),
        accumulatedEffort: 0,
        goldPaid: action.goldCost,
        researchXpPaid: rpCost,
        startedDay: state.day,
      };

      return {
        ...state,
        gold: Math.max(0, state.gold - action.goldCost),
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

      for (const req of recipe.inputRequirements) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, req.materialId, req.qty)) {
          return state;
        }
      }
      if (recipe.fluxMaterialId) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fluxMaterialId, 1)) {
          return state;
        }
      }
      if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fuelMaterialId, 1)) {
        return state;
      }

      addMaterialUnits(
        nextMaterials,
        nextPurities,
        recipe.outputMaterialId,
        recipe.outputQty,
        'Standard'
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

      for (const req of recipe.inputRequirements) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, req.materialId, req.qty)) {
          return state;
        }
      }
      if (recipe.fluxMaterialId) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fluxMaterialId, 1)) {
          return state;
        }
      }
      if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fuelMaterialId, 1)) {
        return state;
      }

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeSmeltJob: action.job,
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
          addMaterialUnits(
            nextMaterials,
            nextPurities,
            nextSmelt.outputMaterialId,
            nextSmelt.outputQty,
            'Standard'
          );
          nextSmeltNotice = {
            id: nextSmelt.id,
            recipeName: nextSmelt.recipeName,
            outputMaterialId: nextSmelt.outputMaterialId,
            outputQty: nextSmelt.outputQty,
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

    case 'SELL_VAULT_GEAR': {
      const target = state.gearVault.find((g) => g.id === action.gearId);
      if (!target) return state;

      // Clear any worker, shelf display, or player loadout references
      const nextWorkers = state.workers.map((w) => ({
        ...w,
        equippedPrimaryId: w.equippedPrimaryId === action.gearId ? null : w.equippedPrimaryId,
        equippedArmorId: w.equippedArmorId === action.gearId ? null : w.equippedArmorId,
      }));
      const nextFurniture = state.shopFurniture.map((f) => ({
        ...f,
        displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
      }));
      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === action.gearId ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === action.gearId ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === action.gearId ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === action.gearId ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === action.gearId ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === action.gearId ? null : state.playerLoadout.necklaceId,
      };

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const effectiveFameGain = Math.round(action.fameGain * (1 + sb.fameGainPct / 100));
      const updated: GameState = {
        ...state,
        fame: Math.max(0, state.fame + effectiveFameGain),
        gearVault: state.gearVault.filter((g) => g.id !== action.gearId),
        heldGearId: state.heldGearId === action.gearId ? null : state.heldGearId,
        workers: nextWorkers,
        shopFurniture: nextFurniture,
        playerLoadout: nextLoadout,
      };

      if (action.advanceDay) {
        return advanceSingleDay(updated, action.saleGold);
      }
      return {
        ...updated,
        gold: Math.max(0, updated.gold + action.saleGold),
        dailySalesTrack: updated.dailySalesTrack + action.saleGold,
      };
    }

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

    case 'SET_WORKSHOP_STATIONS':
      return { ...state, workshopStations: action.stations };

    case 'SET_TEXTURE_QUALITY':
      return { ...state, textureQuality: action.quality, textureQualityExplicit: true };

    case 'HIRE_WORKER': {
      const cand = state.hireCandidates.find((c) => c.id === action.candidateId);
      if (!cand || state.gold < cand.hireCost) return state;
      const hired: HiredWorker = {
        id: `worker_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: cand.name,
        role: cand.role,
        level: cand.level,
        xp: 0,
        dailyWage: cand.dailyWage,
        morale: 85,
        traits: cand.traits,
        equippedPrimaryId: null,
        equippedArmorId: null,
        specialty: cand.specialty,
      };
      return {
        ...state,
        gold: Math.max(0, state.gold - cand.hireCost),
        workers: [...state.workers, hired],
        hireCandidates: state.hireCandidates.filter((c) => c.id !== cand.id),
      };
    }

    case 'FIRE_WORKER': {
      const target = state.workers.find((w) => w.id === action.workerId);
      if (!target) return state;
      return {
        ...state,
        workers: state.workers.filter((w) => w.id !== action.workerId),
        gearVault: state.gearVault.map((g) =>
          g.assignedToWorkerId === action.workerId ? { ...g, assignedToWorkerId: null } : g
        ),
      };
    }

    case 'EQUIP_WORKER_GEAR': {
      const worker = state.workers.find((w) => w.id === action.workerId);
      if (!worker) return state;

      const prevGearId =
        action.slot === 'primary' ? worker.equippedPrimaryId : worker.equippedArmorId;

      const nextWorkers = state.workers.map((w) => {
        // Detach the newly equipped gear from any other worker if needed
        let primary = w.equippedPrimaryId === action.gearId ? null : w.equippedPrimaryId;
        let armor = w.equippedArmorId === action.gearId ? null : w.equippedArmorId;
        if (w.id === action.workerId) {
          if (action.slot === 'primary') primary = action.gearId;
          else armor = action.gearId;
        }
        return { ...w, equippedPrimaryId: primary, equippedArmorId: armor };
      });

      const nextVault = state.gearVault.map((g) => {
        if (g.id === prevGearId) return { ...g, assignedToWorkerId: null };
        if (action.gearId && g.id === action.gearId) {
          return { ...g, assignedToWorkerId: action.workerId, stockedOnShelf: false };
        }
        return g;
      });

      const nextFurniture = action.gearId
        ? state.shopFurniture.map((f) => ({
            ...f,
            displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
          }))
        : state.shopFurniture;

      return {
        ...state,
        workers: nextWorkers,
        gearVault: nextVault,
        shopFurniture: nextFurniture,
        heldGearId:
          action.gearId && state.heldGearId === action.gearId ? null : state.heldGearId,
      };
    }

    case 'RUN_WORKER_EXPEDITION': {
      const worker = state.workers.find((w) => w.id === action.workerId);
      const zone = EXPEDITION_ZONES.find((z) => z.id === action.zoneId);
      if (!worker || !zone || state.gold < zone.feeGold) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const marketSpec =
        DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;
      const pityBonus = state.expeditionPity[zone.id] ?? 0;

      const forecast = evaluateExpeditionForecast(
        worker,
        zone,
        action.stance,
        state.gearVault,
        marketSpec,
        pityBonus
      );

      const effectiveSuccessChance = Math.min(98, forecast.successChance + Math.round(sb.hazardResistPct * 0.25));
      const effectiveRareChance = Math.min(95, forecast.rareDropChance + sb.rareDropChancePct);
      const rollSuccess = Math.random() * 100 <= effectiveSuccessChance;
      const rollRare = rollSuccess && Math.random() * 100 <= effectiveRareChance;

      const primaryGear = worker.equippedPrimaryId
        ? state.gearVault.find((g) => g.id === worker.equippedPrimaryId)
        : null;
      const yieldMult = 1 + ((primaryGear?.rpgStats.gatherYieldPct ?? 0) + sb.gatherYieldPct) / 100;
      const stanceYieldMult = action.stance === 'deep' ? 1.35 : 1.0;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const gainedMaterials: ExpeditionResultReport['gainedMaterials'] = [];

      const rawDurLoss = action.stance === 'deep' ? 14 : 8;
      const durabilityLost = Math.max(
        2,
        Math.round(rawDurLoss * Math.max(0.4, 1 - sb.gearDurabilityPreservationPct / 100))
      );
      const nextVault = state.gearVault.map((g) => {
        if (g.id === worker.equippedPrimaryId || g.id === worker.equippedArmorId) {
          return { ...g, durability: Math.max(0, g.durability - durabilityLost) };
        }
        return g;
      });

      const armorGear = worker.equippedArmorId
        ? state.gearVault.find((g) => g.id === worker.equippedArmorId)
        : null;
      const { toolScore: workerToolScore } = computeToolQualityScore([
        primaryGear
          ? {
              name: primaryGear.name,
              tier: primaryGear.tier,
              qualityClass: primaryGear.qualityClass,
              power: primaryGear.power,
              miningPower: primaryGear.rpgStats.miningPower,
              rareDropChancePct: primaryGear.rpgStats.rareDropChancePct,
              durability: primaryGear.durability,
            }
          : null,
        armorGear
          ? {
              name: armorGear.name,
              tier: armorGear.tier,
              qualityClass: armorGear.qualityClass,
              power: armorGear.power,
              durability: armorGear.durability,
            }
          : null,
      ]);
      const zoneBiomeTier =
        zone.difficulty >= 75
          ? 'IV'
          : zone.difficulty >= 50
          ? 'III'
          : zone.difficulty >= 28
          ? 'II'
          : 'I';
      const workerPurityParams = {
        guildLevel: state.guildLevel,
        toolScore: workerToolScore,
        rareBonusPct: effectiveRareChance + sb.purityShiftBonus * 1.4,
        biomeTier: zoneBiomeTier as 'I' | 'II' | 'III' | 'IV',
        stanceBonus: action.stance === 'deep' ? 8 : -3,
      };

      let rareItemName: string | null = null;
      if (rollSuccess) {
        const secondaryCount = Math.max(
          2,
          Math.round((2 + Math.random() * 2.5) * yieldMult * stanceYieldMult)
        );
        for (let i = 0; i < 2; i++) {
          const matId =
            zone.secondaryDropIds[(Math.floor(Math.random() * zone.secondaryDropIds.length))];
          const mat = MATERIALS.find((m) => m.id === matId);
          const qty = i === 0 ? secondaryCount : Math.max(1, Math.floor(secondaryCount / 2));
          const purity = rollGatheredMaterialPurity(workerPurityParams);
          addMaterialUnits(nextMaterials, nextPurities, matId, qty, purity);
          gainedMaterials.push({
            materialId: matId,
            name: mat?.name ?? matId,
            qty,
            purity,
          });
        }

        if (rollRare) {
          const rareMat = MATERIALS.find((m) => m.id === zone.rareDropTargetId);
          const rareQty = action.stance === 'deep' && Math.random() < 0.3 ? 2 : 1;
          const rarePurity = rollGatheredMaterialPurity({
            ...workerPurityParams,
            isBoss: true,
          });
          addMaterialUnits(nextMaterials, nextPurities, zone.rareDropTargetId, rareQty, rarePurity);
          rareItemName = rareMat?.name ?? zone.rareDropTargetId;
          gainedMaterials.unshift({
            materialId: zone.rareDropTargetId,
            name: rareItemName,
            qty: rareQty,
            purity: rarePurity,
          });
        } else {
          // Softening consolation drop on rare miss
          const bonusMatId = zone.secondaryDropIds[0];
          const bonusMat = MATERIALS.find((m) => m.id === bonusMatId);
          const consolationPurity = rollGatheredMaterialPurity(workerPurityParams);
          addMaterialUnits(nextMaterials, nextPurities, bonusMatId, 2, consolationPurity);
          gainedMaterials.push({
            materialId: bonusMatId,
            name: bonusMat?.name ?? bonusMatId,
            qty: 2,
            purity: consolationPurity,
          });
        }
      } else {
        // Failed / ambushed trip: minor salvage if cautious
        if (action.stance === 'cautious') {
          const salvageId = zone.secondaryDropIds[0];
          const salvageMat = MATERIALS.find((m) => m.id === salvageId);
          addMaterialUnits(nextMaterials, nextPurities, salvageId, 1, 'Cracked');
          gainedMaterials.push({
            materialId: salvageId,
            name: salvageMat?.name ?? salvageId,
            qty: 1,
            purity: 'Cracked',
          });
        }
      }

      const nextGemInventory = { ...state.gemInventory };
      const gainedGems: EnchantmentGemDropSummary[] = [];
      if (rollSuccess && zone.workerRole === 'hunter' && zone.entityIds.length > 0) {
        for (const entId of zone.entityIds) {
          const drops = rollMobGemDrops(entId, effectiveRareChance);
          for (const d of drops) {
            addGemUnits(nextGemInventory, d.gemId, d.level, d.qty);
            gainedGems.push({
              gemId: d.gemId,
              gemName: ENCHANTMENT_GEM_BY_ID[d.gemId]?.name ?? d.gemId,
              level: d.level,
              qty: d.qty,
            });
          }
        }
      }

      const newPityBonus = rollRare ? 0 : Math.min(60, pityBonus + 5);
      const xpGained = rollSuccess ? (action.stance === 'deep' ? 35 : 24) : 12;
      const totalXp = worker.xp + xpGained;
      const leveledUp = totalXp >= 100;

      const nextWorkers = state.workers.map((w) => {
        if (w.id !== worker.id) return w;
        return {
          ...w,
          level: leveledUp ? w.level + 1 : w.level,
          xp: totalXp % 100,
          dailyWage: leveledUp ? w.dailyWage + 4 : w.dailyWage,
          morale: rollSuccess ? Math.min(100, w.morale + 3) : Math.max(20, w.morale - 8),
        };
      });

      const summary = rollRare
        ? `${worker.name} triumphed in ${zone.name} and secured ${rareItemName}! Tracking Pity reset to 0%.`
        : rollSuccess
        ? `${worker.name} returned from ${zone.name} with secondary haul (rare miss; Tracking Pity +5% -> +${newPityBonus}%).`
        : `${worker.name} encountered heavy hazard in ${zone.name}! Gear took -${durabilityLost} Durability; Pity +5% -> +${newPityBonus}%.`;

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        rollRare ? 55 : rollSuccess ? 35 : 12,
        state.xp.researchPoints
      );
      const fameAdd = Math.round((rollRare ? 12 : rollSuccess ? 4 : 0) * (1 + sb.fameGainPct / 100));
      return {
        ...state,
        gold: Math.max(0, state.gold - zone.feeGold),
        fame: state.fame + fameAdd,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp:
          guildSp.guildSpGained > 0
            ? { ...state.xp, researchPoints: guildSp.nextResearchPoints }
            : state.xp,
        materials: nextMaterials,
        materialPurities: nextPurities,
        gemInventory: nextGemInventory,
        gearVault: nextVault,
        workers: nextWorkers,
        expeditionPity: { ...state.expeditionPity, [zone.id]: newPityBonus },
        lastExpeditionReport: {
          id: `exp_${Date.now().toString(36)}`,
          day: state.day,
          zoneName: zone.name,
          workerName: worker.name,
          stance: action.stance,
          success: rollSuccess,
          rareDropped: rollRare,
          rareItemName,
          gainedMaterials,
          gainedGems: gainedGems.length > 0 ? gainedGems : undefined,
          durabilityLost,
          xpGained,
          leveledUp,
          newPityBonus,
          summary,
        },
      };
    }

    case 'DISPATCH_SQUAD_EXPEDITION': {
      const maxSlots = getMaxConcurrentExpeditions(state.guildLevel);
      const maxParty = getMaxPartySizeForGuildLevel(state.guildLevel);
      const mode: ExpeditionDispatchMode = action.dispatchMode ?? 'own_guild';
      if (state.gold < action.totalGoldCost) return state;

      let squad: HiredWorker[] = [];
      if (mode === 'own_guild') {
        if (action.workerIds.length === 0 || action.workerIds.length > maxParty) return state;
        const busyIds = new Set(state.activeExpeditions.flatMap((e) => e.workerIds));
        squad = state.workers.filter(
          (w) => action.workerIds.includes(w.id) && !busyIds.has(w.id) && (w.injuredDaysLeft ?? 0) <= 0
        );
        if (squad.length === 0) return state;
      }

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const biome = getWorldBiomeById(action.biomeId);
      const provision = getProvisionTierById(action.provisionTierId);
      if (state.activeExpeditions.length >= maxSlots) return state;

      const slot: ActiveExpeditionSlot = {
        id: `aexp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        biomeId: biome.id,
        biomeName: biome.name,
        focus: action.focus,
        dispatchMode: mode,
        externalGuildId: mode === 'external_charter' ? action.externalGuildId : undefined,
        provisionTierId: provision.id,
        provisionName: provision.name,
        withHazardSupplies: action.withHazardSupplies,
        workerIds: mode === 'external_charter' ? [] : squad.map((w) => w.id),
        launchedDay: state.day,
        travelHoursRoundTrip: biome.travelHoursRoundTrip,
        onSiteDurationHours: provision.durationHours,
        durationHours: action.durationHours,
        hoursRemaining: action.durationHours,
        totalGoldPaid: action.totalGoldCost,
      };

      void sb;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.totalGoldCost),
        activeExpeditions: [...state.activeExpeditions, slot],
      };
    }

    case 'RESOLVE_ACTIVE_EXPEDITION':
    case 'RECALL_ACTIVE_EXPEDITION': {
      const exp = state.activeExpeditions.find((e) => e.id === action.expeditionId);
      if (!exp) return state;
      const isRecall = action.type === 'RECALL_ACTIVE_EXPEDITION';
      if (!isRecall && exp.hoursRemaining > 0) return state;

      const mode: ExpeditionDispatchMode = exp.dispatchMode ?? 'own_guild';
      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const squad =
        mode === 'external_charter'
          ? []
          : state.workers.filter((w) => exp.workerIds.includes(w.id));
      const marketSpec =
        DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;
      const charterStanding =
        mode === 'external_charter' && exp.externalGuildId
          ? state.guildStandings[exp.externalGuildId] ?? 0
          : 0;

      let recallProgressRatio: number | undefined;
      if (isRecall) {
        const biomeSpec = getWorldBiomeById(exp.biomeId);
        const travelHrs = exp.travelHoursRoundTrip ?? biomeSpec.travelHoursRoundTrip;
        const huntHrs = exp.onSiteDurationHours ?? Math.max(4, exp.durationHours - travelHrs);
        const outboundHrs = travelHrs * 0.5;
        const elapsedHrs = Math.max(0, exp.durationHours - exp.hoursRemaining);
        if (elapsedHrs <= outboundHrs) {
          recallProgressRatio = 0;
        } else {
          const onSiteProgress = Math.max(0, Math.min(1, (elapsedHrs - outboundHrs) / Math.max(1, huntHrs)));
          recallProgressRatio = Math.min(0.2, onSiteProgress * 0.2);
        }
      }

      const report = simulateSquadExpedition({
        day: state.day,
        biomeId: exp.biomeId,
        squad,
        gearVault: state.gearVault,
        focus: exp.focus,
        provisionTierId: exp.provisionTierId,
        withHazardSupplies: exp.withHazardSupplies,
        guildLevel: state.guildLevel,
        marketRiskDelta: marketSpec?.minerRiskDelta ?? 0,
        skillBonuses: sb,
        dispatchMode: mode,
        externalGuildId: exp.externalGuildId,
        guildStanding: charterStanding,
        recallProgressRatio,
      });
      report.totalGoldSpent = exp.totalGoldPaid;
      report.netProfitGold = report.estimatedLootValueGold - exp.totalGoldPaid;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      for (const drop of report.totalLoot) {
        addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
      }
      const nextGemInventory = { ...state.gemInventory };
      if (report.totalGems) {
        for (const gDrop of report.totalGems) {
          addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
        }
      }

      let nextVault = state.gearVault;
      let nextWorkers = state.workers;

      if (mode === 'own_guild' && (report.durabilityLost > 0 || report.workerXpGained > 0)) {
        if (report.durabilityLost > 0) {
          const squadGearIds = new Set<string>();
          squad.forEach((w) => {
            if (w.equippedPrimaryId) squadGearIds.add(w.equippedPrimaryId);
            if (w.equippedArmorId) squadGearIds.add(w.equippedArmorId);
          });
          nextVault = state.gearVault.map((g) =>
            squadGearIds.has(g.id)
              ? { ...g, durability: Math.max(0, g.durability - report.durabilityLost) }
              : g
          );
        }

        const injuryMap = new Map(report.injuredWorkers.map((i) => [i.workerId, i.daysLeft]));
        const leveledNames: string[] = [];
        nextWorkers = state.workers.map((w) => {
          if (!exp.workerIds.includes(w.id)) return w;
          const totalXp = w.xp + report.workerXpGained;
          const levelsGained = Math.floor(totalXp / 100);
          if (levelsGained > 0) leveledNames.push(w.name);
          return {
            ...w,
            level: w.level + levelsGained,
            xp: totalXp % 100,
            dailyWage: w.dailyWage + levelsGained * 4,
            morale:
              report.outcomeTier === 'critical_failure'
                ? Math.max(15, w.morale - 10)
                : isRecall
                ? w.morale
                : Math.min(100, w.morale + 3),
            injuredDaysLeft: Math.max(w.injuredDaysLeft ?? 0, injuryMap.get(w.id) ?? 0),
          };
        });
        report.leveledUpWorkerNames = leveledNames;
      }

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        report.guildXpGained,
        state.xp.researchPoints
      );
      const garrisonMult =
        mode === 'external_charter' && exp.externalGuildId === 'crown_garrison' ? 1.25 : 1.0;
      const fameGain = isRecall
        ? 0
        : Math.round(
            (report.outcomeTier === 'triumphant' ? 14 : report.outcomeTier === 'completed' ? 6 : 0) *
              garrisonMult *
              (1 + sb.fameGainPct / 100)
          );
      const nextStandings =
        !isRecall &&
        mode === 'external_charter' &&
        exp.externalGuildId &&
        report.outcomeTier !== 'critical_failure'
          ? {
              ...state.guildStandings,
              [exp.externalGuildId]: Math.min(
                150,
                (state.guildStandings[exp.externalGuildId] ?? 0) + 2
              ),
            }
          : state.guildStandings;

      return {
        ...state,
        fame: state.fame + fameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        guildStandings: nextStandings,
        xp:
          guildSp.guildSpGained > 0
            ? { ...state.xp, researchPoints: guildSp.nextResearchPoints }
            : state.xp,
        materials: nextMaterials,
        materialPurities: nextPurities,
        gemInventory: nextGemInventory,
        gearVault: nextVault,
        workers: nextWorkers,
        activeExpeditions: state.activeExpeditions.filter((e) => e.id !== exp.id),
        lastDetailedExpeditionReport: report,
        detailedExpeditionHistory: [report, ...state.detailedExpeditionHistory].slice(0, 10),
      };
    }

    case 'HEAL_WORKER': {
      if (state.gold < action.costGold) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.costGold),
        workers: state.workers.map((w) =>
          w.id === action.workerId ? { ...w, injuredDaysLeft: 0, morale: Math.min(100, w.morale + 6) } : w
        ),
      };
    }

    case 'FULFILL_GUILD_CONTRACT': {
      const contract = GUILD_CONTRACTS.find((c) => c.id === action.contractId);
      const gear = state.gearVault.find((g) => g.id === action.gearId);
      if (!contract || !gear) return state;

      const qSpec = QUALITY_CLASSES.find((q) => q.id === gear.qualityClass);
      const qOrder = qSpec?.tierOrder ?? 0;
      if (!contract.requiredTypeIds.includes(gear.typeId)) return state;
      if (qOrder < contract.minQualityTier) return state;
      if (contract.maxWeightKg && gear.weightKg > contract.maxWeightKg) return state;
      if (contract.minDurability && gear.durability < contract.minDurability) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const standingBonusMult = 1 + (state.guildStandings[contract.guildId] ?? 0) / 150;
      const rewardGold = Math.round(
        (contract.rewardGold + gear.estimatedValue * 0.45) *
          standingBonusMult *
          (1 + sb.commissionBonusGoldPct / 100)
      );

      const repGain = Math.round(contract.rewardReputation * (1 + sb.guildRepBonusPct / 100));
      const nextStandings = { ...state.guildStandings };
      nextStandings[contract.guildId] = Math.min(
        100,
        (nextStandings[contract.guildId] ?? 0) + repGain
      );
      if (contract.guildId === 'iron_vanguard' || contract.guildId === 'crown_garrison') {
        nextStandings['shadow_syndicate'] = Math.max(0, (nextStandings['shadow_syndicate'] ?? 0) - 4);
      } else if (contract.guildId === 'shadow_syndicate') {
        nextStandings['crown_garrison'] = Math.max(0, (nextStandings['crown_garrison'] ?? 0) - 4);
      }

      const nextWorkers = state.workers.map((w) => ({
        ...w,
        equippedPrimaryId: w.equippedPrimaryId === gear.id ? null : w.equippedPrimaryId,
        equippedArmorId: w.equippedArmorId === gear.id ? null : w.equippedArmorId,
      }));

      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === gear.id ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === gear.id ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === gear.id ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === gear.id ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === gear.id ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === gear.id ? null : state.playerLoadout.necklaceId,
      };

      const xpContract = applyProgressionXpGain(state.xp, {
        typeId: gear.typeId,
        blueprintId: gear.blueprintId,
        mainRawXp: 24,
        typeRawXp: 12,
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        90 + contract.minQualityTier * 28,
        xpContract.nextXp.researchPoints
      );
      const contractFame = Math.round(contract.rewardFame * (1 + sb.fameGainPct / 100));
      return {
        ...state,
        gold: state.gold + rewardGold,
        dailySalesTrack: state.dailySalesTrack + rewardGold,
        fame: state.fame + contractFame,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpContract.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        guildStandings: nextStandings,
        completedContractIds: state.completedContractIds.includes(contract.id)
          ? state.completedContractIds
          : [...state.completedContractIds, contract.id],
        gearVault: state.gearVault.filter((g) => g.id !== gear.id),
        heldGearId: state.heldGearId === gear.id ? null : state.heldGearId,
        workers: nextWorkers,
        shopFurniture: state.shopFurniture.map((f) => ({
          ...f,
          displayedGearIds: f.displayedGearIds.map((id) => (id === gear.id ? '' : id)),
        })),
        playerLoadout: nextLoadout,
      };
    }

    case 'EQUIP_PLAYER_LOADOUT': {
      return {
        ...state,
        playerLoadout: {
          ...state.playerLoadout,
          [action.slot]: action.gearId,
        },
      };
    }

    case 'COMPLETE_BIOME_RUN': {
      const supplyCost = action.goldCost ?? 0;
      if (supplyCost > 0 && state.gold < supplyCost) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const nextGemInventory = { ...state.gemInventory };
      if (action.victory) {
        for (const drop of action.lootMaterials) {
          addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
        }
        if (action.lootGems) {
          for (const gDrop of action.lootGems) {
            addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
          }
        }
      }

      const equippedIds = new Set(
        Object.values(state.playerLoadout).filter((id): id is string => Boolean(id))
      );
      const adjDurLoss = Math.max(
        1,
        Math.round(action.durabilityLoss * Math.max(0.4, 1 - sb.gearDurabilityPreservationPct / 100))
      );
      const nextVault = state.gearVault.map((g) =>
        equippedIds.has(g.id)
          ? { ...g, durability: Math.max(0, g.durability - adjDurLoss) }
          : g
      );
      const xpApplied = action.victory
        ? applyProgressionXpGain(state.xp, {
            mainRawXp: 22,
            xpMultiplier: 1 + sb.xpGainPct / 100,
          })
        : { nextXp: state.xp };
      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        action.guildXpGain ?? (action.victory ? 32 : 8),
        xpApplied.nextXp.researchPoints
      );
      const biomeFame = Math.round(action.fameReward * (1 + sb.fameGainPct / 100));

      return {
        ...state,
        gold: Math.max(0, state.gold - supplyCost + action.goldReward),
        fame: state.fame + biomeFame,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpApplied.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        materials: nextMaterials,
        materialPurities: nextPurities,
        gemInventory: nextGemInventory,
        gearVault: nextVault,
        endlessDepthUnlocked: action.advanceEndless
          ? state.endlessDepthUnlocked + 1
          : state.endlessDepthUnlocked,
      };
    }

    case 'SET_TIME_SPEED':
      return { ...state, timeSpeed: action.speed };

    case 'TICK_TIME': {
      if (state.timeSpeed === 0 || action.deltaMinutes <= 0) return state;
      const nextClock = state.shopClockMinutes + action.deltaMinutes;
      if (nextClock >= 22 * 60) {
        return advanceSingleDay(state, 0);
      }
      const nextActiveExpeditions =
        state.activeExpeditions.length > 0
          ? state.activeExpeditions.map((exp) => ({
              ...exp,
              hoursRemaining: Math.max(
                0,
                Number((exp.hoursRemaining - action.deltaMinutes / 60).toFixed(2))
              ),
            }))
          : state.activeExpeditions;

      const nextRemaining = state.activeCustomer.remainingMinutes - action.deltaMinutes;
      if (nextRemaining <= 0) {
        const nextSeed = state.customerSeed + 37;
        return {
          ...state,
          shopClockMinutes: nextClock,
          customerSeed: nextSeed,
          activeExpeditions: nextActiveExpeditions,
          activeCustomer: generateCustomerCommission(
            state.day,
            nextSeed,
            state.unlockedBlueprintIds,
            state.fame
          ),
        };
      }
      return {
        ...state,
        shopClockMinutes: nextClock,
        activeExpeditions: nextActiveExpeditions,
        activeCustomer: {
          ...state.activeCustomer,
          remainingMinutes: nextRemaining,
        },
      };
    }

    case 'NEXT_CUSTOMER': {
      const nextSeed = state.customerSeed + 37;
      return {
        ...state,
        customerSeed: nextSeed,
        activeCustomer: generateCustomerCommission(
          state.day,
          nextSeed,
          state.unlockedBlueprintIds,
          state.fame
        ),
      };
    }

    case 'CHAT_CUSTOMER': {
      if (state.activeCustomer.chatCount >= 2) return state;
      const nextTrust = Math.min(100, state.activeCustomer.npc.relationshipScore + 4);
      return {
        ...state,
        activeCustomer: {
          ...state.activeCustomer,
          chatCount: state.activeCustomer.chatCount + 1,
          remainingMinutes: Math.min(60, state.activeCustomer.remainingMinutes + 5),
          npc: {
            ...state.activeCustomer.npc,
            relationshipScore: nextTrust,
          },
        },
      };
    }

    case 'GIFT_CUSTOMER': {
      if (state.activeCustomer.giftGiven || state.gold < 30) return state;
      const nextTrust = Math.min(100, state.activeCustomer.npc.relationshipScore + 18);
      return {
        ...state,
        gold: state.gold - 30,
        fame: state.fame + 5,
        activeCustomer: {
          ...state.activeCustomer,
          giftGiven: true,
          remainingMinutes: Math.min(60, state.activeCustomer.remainingMinutes + 10),
          npc: {
            ...state.activeCustomer.npc,
            relationshipScore: nextTrust,
          },
        },
      };
    }

    case 'DELIVER_COMMISSION_ITEM': {
      const comm = state.activeCustomer;
      if (comm.completed) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;

      const check = evaluateCommissionItemMatch(item, comm);
      if (!check.canDeliver) return state;

      const synergies = computeWorkshopSynergies(
        state.workshopStations,
        state.shopFurniture,
        state.shopExpansionLevel,
        state.gearVault
      );
      const marketSpec =
        DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ??
        DYNAMIC_MARKET_EVENTS[0];
      const marketMult = marketSpec.sellTypeMultipliers[item.typeId] ?? 1.0;
      const trafficBonus = 1 + synergies.shopTrafficPct / 100;
      const trustBonus = 1 + Math.max(0, comm.npc.relationshipScore) / 350;
      const exactBonus = check.exactBlueprint ? 1.25 : 1.0;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const itemPayout = Math.max(
        comm.rewardGoldPerItem,
        Math.round(
          Math.max(item.estimatedValue, comm.rewardGoldPerItem) *
            trafficBonus *
            trustBonus *
            marketMult *
            exactBonus *
            (1 + sb.offerGoldPct / 100)
        )
      );

      const nextDelivered = [...comm.deliveredGearIds, item.id];
      const nowCompleted = nextDelivered.length >= comm.requiredQty;
      const commBonusGold = nowCompleted
        ? Math.round(comm.bonusGoldOnCompletion * (1 + sb.commissionBonusGoldPct / 100))
        : 0;
      const totalGoldEarned = itemPayout + commBonusGold;
      const totalFameGain = Math.round(
        ((item.auctionEligible ? 12 : 5) + (nowCompleted ? comm.bonusFame : 0)) *
          (1 + sb.fameGainPct / 100)
      );

      const commXpMult = 1 + sb.commissionBonusXpPct / 100;
      const commGuildXp = Math.round(
        (nowCompleted ? 45 + comm.minQualityTier * 15 : 16) * commXpMult
      );
      const xpDelivery = applyProgressionXpGain(state.xp, {
        typeId: item.typeId,
        blueprintId: item.blueprintId,
        mainRawXp: Math.round((nowCompleted ? 28 : 12) * commXpMult),
        typeRawXp: Math.round(14 * commXpMult),
        blueprintRawXp: Math.round(8 * commXpMult),
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });
      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        commGuildXp,
        xpDelivery.nextXp.researchPoints
      );
      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === item.id ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === item.id ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === item.id ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === item.id ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === item.id ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === item.id ? null : state.playerLoadout.necklaceId,
      };
      return {
        ...state,
        gold: state.gold + totalGoldEarned,
        dailySalesTrack: state.dailySalesTrack + totalGoldEarned,
        fame: state.fame + totalFameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpDelivery.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        gearVault: state.gearVault.filter((g) => g.id !== item.id),
        heldGearId: state.heldGearId === item.id ? null : state.heldGearId,
        shopFurniture: state.shopFurniture.map((f) => ({
          ...f,
          displayedGearIds: f.displayedGearIds.map((id) => (id === item.id ? '' : id)),
        })),
        playerLoadout: nextLoadout,
        activeCustomer: {
          ...comm,
          deliveredGearIds: nextDelivered,
          completed: nowCompleted,
          npc: {
            ...comm.npc,
            relationshipScore: Math.min(
              100,
              comm.npc.relationshipScore + (nowCompleted ? 16 : 6)
            ),
          },
        },
      };
    }

    case 'TOWN_NPC_CHAT': {
      const used = state.dailyNpcChats[action.npcKey] ?? 0;
      if (used >= 2) return state;
      const trustKey = action.npcId ?? action.npcKey;
      const baseTrust = state.townNpcTrust[trustKey] ?? action.currentScore;
      const nextScore = Math.min(100, baseTrust + 3);
      return {
        ...state,
        dailyNpcChats: {
          ...state.dailyNpcChats,
          [action.npcKey]: used + 1,
        },
        townNpcTrust: {
          ...state.townNpcTrust,
          [trustKey]: nextScore,
        },
        townNpcs: action.npcId
          ? state.townNpcs.map((npc) =>
              npc.id === action.npcId
                ? {
                    ...npc,
                    relationshipScore: nextScore,
                    relationshipTier: getRelationshipTierLabel(nextScore),
                  }
                : npc
            )
          : state.townNpcs,
      };
    }

    case 'TOWN_NPC_GIFT': {
      const used = state.dailyNpcGifts[action.npcKey] ?? 0;
      if (used >= 1 || state.gold < 30) return state;
      const trustKey = action.npcId ?? action.npcKey;
      const baseTrust = state.townNpcTrust[trustKey] ?? action.currentScore;
      const nextScore = Math.min(100, baseTrust + 18);
      return {
        ...state,
        gold: state.gold - 30,
        fame: state.fame + 5,
        dailyNpcGifts: {
          ...state.dailyNpcGifts,
          [action.npcKey]: used + 1,
        },
        townNpcTrust: {
          ...state.townNpcTrust,
          [trustKey]: nextScore,
        },
        townNpcs: action.npcId
          ? state.townNpcs.map((npc) =>
              npc.id === action.npcId
                ? {
                    ...npc,
                    relationshipScore: nextScore,
                    relationshipTier: getRelationshipTierLabel(nextScore),
                  }
                : npc
            )
          : state.townNpcs,
      };
    }

    case 'UPDATE_TOWN_NPC': {
      return {
        ...state,
        townNpcs: state.townNpcs.map((npc) => {
          if (npc.id !== action.npcId) return npc;
          const merged = { ...npc, ...action.patch };
          const score = Math.max(-100, Math.min(100, merged.relationshipScore));
          return {
            ...merged,
            relationshipScore: score,
            relationshipTier: getRelationshipTierLabel(score),
          };
        }),
      };
    }

    case 'COUNTER_HAGGLE_RESULT': {
      const comm = state.activeCustomer;
      const nextTrust = Math.max(-100, Math.min(100, comm.npc.relationshipScore + action.trustDelta));
      return {
        ...state,
        gold: state.gold + (action.accepted ? action.goldEarned : 0),
        dailySalesTrack: state.dailySalesTrack + (action.accepted ? action.goldEarned : 0),
        fame: state.fame + (action.accepted ? action.fameGain : 0),
        activeCustomer: {
          ...comm,
          completed: action.accepted ? true : comm.completed,
          npc: {
            ...comm.npc,
            relationshipScore: nextTrust,
          },
        },
      };
    }

    case 'MOVE_SHOP_OBJECT': {
      const bounds = getShopInteriorBounds(state.shopExpansionLevel);
      const clampedX = Math.max(bounds.minX + 0.35, Math.min(bounds.maxX - 0.35, action.x));
      const clampedZ = Math.max(bounds.minZ + 0.35, Math.min(bounds.maxZ - 0.35, action.z));

      if (action.isCore) {
        const key = action.id as CoreStationId;
        const prev = state.coreStationTransforms[key];
        if (!prev) return state;
        return {
          ...state,
          coreStationTransforms: {
            ...state.coreStationTransforms,
            [key]: {
              x: Number(clampedX.toFixed(2)),
              z: Number(clampedZ.toFixed(2)),
              rotY: action.rotY !== undefined ? action.rotY : prev.rotY,
            },
          },
        };
      }

      return {
        ...state,
        shopFurniture: state.shopFurniture.map((f) =>
          f.id === action.id
            ? {
                ...f,
                x: Number(clampedX.toFixed(2)),
                z: Number(clampedZ.toFixed(2)),
                rotY: action.rotY !== undefined ? action.rotY : f.rotY,
              }
            : f
        ),
      };
    }

    case 'BUY_SHOP_FURNITURE': {
      const spec = SHOP_FURNITURE_CATALOG.find((c) => c.id === action.catalogId);
      if (!spec || state.gold < spec.costGold) return state;

      const bounds = getShopInteriorBounds(state.shopExpansionLevel);
      const occupied = [
        ...Object.values(state.coreStationTransforms).map((t) => ({ x: t.x, z: t.z })),
        ...state.shopFurniture.map((f) => ({ x: f.x, z: f.z })),
      ];

      // Candidate coordinates prioritizing new wing spaces when unlocked
      const candidateSpots: Array<[number, number]> =
        state.shopExpansionLevel >= 1
          ? [
              [6.2, 1.8],
              [6.2, -1.6],
              [8.4, 1.8],
              [8.4, -1.6],
              [-6.4, -1.5],
              [-6.4, 1.5],
              [0.0, -6.8],
              [2.6, -6.8],
              [-2.6, -6.8],
              [2.2, 3.0],
              [1.4, -2.8],
              [-1.4, -1.2],
            ]
          : [
              [2.4, 2.9],
              [1.8, -3.4],
              [-2.0, -2.5],
              [-1.8, 1.4],
              [2.2, -0.6],
              [0.4, -2.6],
            ];

      let spawnX = Math.max(bounds.minX + 0.9, Math.min(bounds.maxX - 0.9, candidateSpots[0][0]));
      let spawnZ = Math.max(bounds.minZ + 0.9, Math.min(bounds.maxZ - 0.9, candidateSpots[0][1]));
      for (const [cx, cz] of candidateSpots) {
        if (cx < bounds.minX + 0.6 || cx > bounds.maxX - 0.6 || cz < bounds.minZ + 0.6 || cz > bounds.maxZ - 0.6) {
          continue;
        }
        const clear = occupied.every((o) => Math.hypot(o.x - cx, o.z - cz) > 1.25);
        if (clear) {
          spawnX = cx;
          spawnZ = cz;
          break;
        }
      }

      const newFurniture: PlacedShopFurniture = {
        id: `furn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        catalogId: spec.id,
        name: spec.name,
        kind: spec.kind,
        stationType: spec.stationType,
        x: spawnX,
        z: spawnZ,
        rotY: spawnX > 4 ? -Math.PI / 2 : spawnX < -4 ? Math.PI / 2 : 0,
        slotCapacity: spec.slotCapacity,
        displayedGearIds: [],
      };

      let nextStations = state.workshopStations;
      if (spec.kind === 'workstation' && spec.stationType) {
        // Also sync onto Isometric Workshop Planner grid
        let freeGx = 4;
        let freeGz = 3;
        outer: for (let gz = 0; gz < 8; gz++) {
          for (let gx = 0; gx < 8; gx++) {
            if (!state.workshopStations.some((s) => s.gx === gx && s.gz === gz)) {
              freeGx = gx;
              freeGz = gz;
              break outer;
            }
          }
        }
        nextStations = [
          ...state.workshopStations,
          {
            id: `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 4)}`,
            type: spec.stationType,
            gx: freeGx,
            gz: freeGz,
            rotation: 0,
          },
        ];
      }

      return {
        ...state,
        gold: state.gold - spec.costGold,
        shopFurniture: [...state.shopFurniture, newFurniture],
        workshopStations: nextStations,
      };
    }

    case 'UPGRADE_SHOP_EXPANSION': {
      if (action.targetLevel <= state.shopExpansionLevel) return state;
      const tier = SHOP_EXPANSION_TIERS[action.targetLevel];
      if (!tier || state.gold < tier.costGold) return state;

      const nextTransforms = { ...state.coreStationTransforms };
      if (action.targetLevel >= 1 && nextTransforms.layout_board.x >= 4.0) {
        nextTransforms.layout_board = { x: 10.15, z: -2.2, rotY: 0 };
      }

      return {
        ...state,
        gold: state.gold - tier.costGold,
        shopExpansionLevel: action.targetLevel,
        coreStationTransforms: nextTransforms,
      };
    }

    case 'ASSIGN_SHELF_GEAR': {
      const targetFurn = state.shopFurniture.find((f) => f.id === action.furnitureId);
      if (!targetFurn || action.slotIndex < 0 || action.slotIndex >= targetFurn.slotCapacity) {
        return state;
      }

      if (action.gearId) {
        const gear = state.gearVault.find((g) => g.id === action.gearId);
        if (!gear || gear.assignedToWorkerId) return state;
      }

      const nextFurniture = state.shopFurniture.map((f) => {
        const slots = Array.from({ length: f.slotCapacity }, (_, idx) => {
          const existing = f.displayedGearIds[idx] ?? '';
          if (action.gearId && existing === action.gearId) return '';
          return existing;
        });
        if (f.id === action.furnitureId) {
          slots[action.slotIndex] = action.gearId ?? '';
        }
        return { ...f, displayedGearIds: slots };
      });

      const displayedSet = new Set(
        nextFurniture.flatMap((f) => f.displayedGearIds).filter(Boolean)
      );
      const nextVault = state.gearVault.map((g) => ({
        ...g,
        stockedOnShelf: displayedSet.has(g.id),
      }));

      return {
        ...state,
        shopFurniture: nextFurniture,
        gearVault: nextVault,
        heldGearId:
          action.gearId && state.heldGearId === action.gearId ? null : state.heldGearId,
      };
    }

    case 'REFRESH_HIRE_POOL': {
      if (state.gold < action.costGold) return state;
      return {
        ...state,
        gold: state.gold - action.costGold,
        hireCandidates: generateHirePool(
          state.day + Math.floor(Math.random() * 500) + 1,
          state.guildLevel
        ),
      };
    }

    case 'MERGE_ENCHANTMENT_GEMS': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar || !ENCHANTMENT_GEM_BY_ID[action.gemId]) return state;
      if (action.level < 1 || action.level > 3) return state;
      const nextGemInventory = { ...state.gemInventory };
      if (!consumeGemUnits(nextGemInventory, action.gemId, action.level, 2)) {
        return state;
      }
      addGemUnits(nextGemInventory, action.gemId, (action.level + 1) as GemLevel, 1);
      return {
        ...state,
        gemInventory: nextGemInventory,
      };
    }

    case 'SOCKET_GEAR_GEM': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar || !ENCHANTMENT_GEM_BY_ID[action.gemId]) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;
      const maxSlots = getMaxGemSlotsForTier(item.tier);
      if (maxSlots <= 0 || action.slotIndex < 0 || action.slotIndex >= maxSlots) return state;

      const nextGemInventory = { ...state.gemInventory };
      if (!consumeGemUnits(nextGemInventory, action.gemId, action.level, 1)) {
        return state;
      }

      const baseRpgStats = item.baseRpgStats ?? item.rpgStats;
      const basePower = item.basePower ?? item.power;
      const baseEstimatedValue = item.baseEstimatedValue ?? item.estimatedValue;
      const currentSockets: (SocketedGemEntry | null)[] = Array.from(
        { length: maxSlots },
        (_, idx) => item.socketedGems?.[idx] ?? null
      );

      const previousGem = currentSockets[action.slotIndex];
      if (previousGem) {
        addGemUnits(nextGemInventory, previousGem.gemId, previousGem.level, 1);
      }

      currentSockets[action.slotIndex] = { gemId: action.gemId, level: action.level };
      const compactOrOrdered = currentSockets.filter((s): s is SocketedGemEntry => Boolean(s));
      // Preserve slot positions accurately when storing sparse slots by keeping array indexed up to last filled or compacting?
      // Better: keep exact slotIndex mapping if we filter only when computing stats!
      const applied = applyGemsToStatsAndPower({
        baseRpgStats,
        basePower,
        baseEstimatedValue,
        primaryStatLabel: item.primaryStatLabel,
        socketedGems: compactOrOrdered,
        typeId: item.typeId,
      });

      return {
        ...state,
        gemInventory: nextGemInventory,
        gearVault: state.gearVault.map((g) =>
          g.id === item.id
            ? {
                ...g,
                baseRpgStats,
                basePower,
                baseEstimatedValue,
                socketedGems: currentSockets.map((s) => s as SocketedGemEntry),
                rpgStats: applied.rpgStats,
                power: applied.power,
                estimatedValue: applied.estimatedValue,
              }
            : g
        ),
      };
    }

    case 'REMOVE_GEAR_GEM': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;
      const maxSlots = getMaxGemSlotsForTier(item.tier);
      if (action.slotIndex < 0 || action.slotIndex >= maxSlots) return state;

      const currentSockets: (SocketedGemEntry | null)[] = Array.from(
        { length: maxSlots },
        (_, idx) => item.socketedGems?.[idx] ?? null
      );
      const removed = currentSockets[action.slotIndex];
      if (!removed) return state;

      const nextGemInventory = { ...state.gemInventory };
      addGemUnits(nextGemInventory, removed.gemId, removed.level, 1);
      currentSockets[action.slotIndex] = null;

      const baseRpgStats = item.baseRpgStats ?? item.rpgStats;
      const basePower = item.basePower ?? item.power;
      const baseEstimatedValue = item.baseEstimatedValue ?? item.estimatedValue;
      const activeSockets = currentSockets.filter((s): s is SocketedGemEntry => Boolean(s));
      const applied = applyGemsToStatsAndPower({
        baseRpgStats,
        basePower,
        baseEstimatedValue,
        primaryStatLabel: item.primaryStatLabel,
        socketedGems: activeSockets,
        typeId: item.typeId,
      });

      return {
        ...state,
        gemInventory: nextGemInventory,
        gearVault: state.gearVault.map((g) =>
          g.id === item.id
            ? {
                ...g,
                baseRpgStats,
                basePower,
                baseEstimatedValue,
                socketedGems: currentSockets.map((s) => s as SocketedGemEntry),
                rpgStats: applied.rpgStats,
                power: applied.power,
                estimatedValue: applied.estimatedValue,
              }
            : g
        ),
      };
    }

    case 'ALLOCATE_SKILL_POINT': {
      const node = SKILL_NODE_BY_ID[action.nodeId];
      if (!node) return state;
      const currentRank = Math.max(0, Math.floor(state.playerSkillRanks[node.id] ?? 0));
      if (currentRank >= node.maxRank) return state;
      if (!isSkillNodeUnlocked(node, state.playerSkillRanks)) return state;
      if (state.xp.researchPoints < node.costPerRank) return state;

      return {
        ...state,
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints - node.costPerRank,
        },
        playerSkillRanks: {
          ...state.playerSkillRanks,
          [node.id]: currentRank + 1,
        },
      };
    }

    case 'RESET_PLAYER_SKILLS': {
      const spent = getSkillSpentSp(state.playerSkillRanks);
      if (spent <= 0) return state;
      const goldCost = action.freeTestMode ? 0 : getSkillResetGoldCost(spent);
      if (!action.freeTestMode && state.gold < goldCost) return state;

      return {
        ...state,
        gold: Math.max(0, state.gold - goldCost),
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints + spent,
        },
        playerSkillRanks: {},
      };
    }

    default:
      return state;
  }
}
