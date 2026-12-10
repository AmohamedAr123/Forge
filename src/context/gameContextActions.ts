import type React from 'react';
import { ALL_BLUEPRINTS } from '../data/blueprints';
import {
  ENCHANTMENT_GEM_BY_ID,
  gemStorageKey,
  getMaxGemSlotsForTier,
} from '../data/enchantmentGems';
import { ALLOY_RECIPES, MATERIALS } from '../data/materials';
import {
  getDynamicFurnitureCost,
  SHOP_EXPANSION_TIERS,
  SHOP_FURNITURE_CATALOG,
} from '../data/shopFurnitureCatalog';
import {
  getSkillResetGoldCost,
  getSkillSpentSp,
  isSkillNodeUnlocked,
  SKILL_NODE_BY_ID,
  type AggregatedSkillBonuses,
} from '../data/skillsTree';
import {
  estimateSmeltInheritedPurity,
  PURITY_GRADE_SPECS,
} from '../utils/materialPurity';
import {
  checkBlueprintResearchPrereqs,
  computeScaledBlueprintResearchCost,
} from './gameHydration';
import type {
  GameAction,
  GameState,
  GameStateContextValue,
  WorkshopSynergies,
} from './gameStateTypes';

export interface BuildContextActionsParams {
  state: GameState;
  synergies: WorkshopSynergies;
  skillBonuses: AggregatedSkillBonuses;
  maxResearchQueueSlots: number;
  dailyResearchEffortPerDay: number;
  dispatch: React.Dispatch<GameAction>;
}

export function buildGameContextActions({
  state,
  synergies,
  skillBonuses,
  maxResearchQueueSlots,
  dailyResearchEffortPerDay,
  dispatch,
}: BuildContextActionsParams): Omit<
  GameStateContextValue,
  | 'state'
  | 'synergies'
  | 'skillBonuses'
  | 'skillTreeSpentSp'
  | 'maxResearchQueueSlots'
  | 'activeMarketEventSpec'
  | 'dailyResearchEffortPerDay'
  | 'dailyWageTotal'
  | 'dailyHearthUpkeep'
  | 'guildTaxDiscountPct'
  | 'dispatch'
  | 'activeWorldId'
  | 'activeWorldMeta'
  | 'saveStatus'
  | 'saveError'
  | 'lastSavedAt'
  | 'loadWorld'
  | 'createWorld'
  | 'importWorld'
  | 'saveCurrentWorld'
  | 'unloadWorld'
  | 'updateActiveWorldMeta'
> {
  return {
    setTimeSpeed: (speed) => dispatch({ type: 'SET_TIME_SPEED', speed }),
    adjustStats: (deltaGold, deltaFame, advanceDayFlag) =>
      dispatch({ type: 'ADJUST_STATS', deltaGold, deltaFame, advanceDay: advanceDayFlag }),
    advanceDay: () => dispatch({ type: 'ADVANCE_DAY' }),
    buyMaterial: (materialId, qty, totalCost, isRareShop, purity) => {
      const mat = MATERIALS.find((m) => m.id === materialId);
      if (!mat || !mat.shopAvailable || mat.tier !== 1) return false;
      if (state.gold < totalCost) return false;
      dispatch({ type: 'BUY_MATERIAL', materialId, qty, totalCost, isRareShop, purity });
      return true;
    },
    sellMaterial: (materialId, qty, goldEarned) => {
      if ((state.materials[materialId] ?? 0) < qty) return false;
      dispatch({ type: 'SELL_MATERIAL', materialId, qty, goldEarned });
      return true;
    },
    buyGear: (item) => {
      if (state.gold < item.estimatedValue) return false;
      dispatch({ type: 'BUY_GEAR', item });
      return true;
    },
    startResearch: (blueprintId) => {
      const bp = ALL_BLUEPRINTS.find((b) => b.id === blueprintId);
      if (!bp) return { ok: false, message: 'Blueprint not found.' };
      if (state.unlockedBlueprintIds.includes(blueprintId)) {
        return { ok: false, message: `${bp.name} is already unlocked.` };
      }
      if (
        state.activeResearch?.blueprintId === blueprintId ||
        state.researchQueue.some((q) => q.blueprintId === blueprintId)
      ) {
        return { ok: false, message: `${bp.name} is already in your Research Queue.` };
      }
      if (state.activeResearch && state.researchQueue.length >= maxResearchQueueSlots) {
        return {
          ok: false,
          message: `Research Queue full (${state.researchQueue.length}/${maxResearchQueueSlots}). Unlock Research Queue Capacity in Scholar & Drafting or cancel a queued study.`,
        };
      }
      const prereqs = checkBlueprintResearchPrereqs(bp, state);
      if (!prereqs.ok && prereqs.reason) {
        return { ok: false, message: prereqs.reason };
      }
      const scaled = computeScaledBlueprintResearchCost(bp, state, synergies, skillBonuses);
      const goldCost = scaled.goldCost;
      const spCost = prereqs.requiredResearchXp;
      if (state.gold < goldCost) {
        return {
          ok: false,
          message: `Need ${goldCost.toLocaleString()}g to fund research for ${bp.name}.`,
        };
      }
      if (state.xp.researchPoints < spCost) {
        return {
          ok: false,
          message: `Need ${spCost} Skill Points (SP) to research ${bp.name} (you have ${state.xp.researchPoints} SP).`,
        };
      }
      const effRequiredEffort = bp.isStarter ? 0 : Math.max(8, scaled.requiredEffort);
      dispatch({
        type: 'START_RESEARCH',
        blueprintId: bp.id,
        name: bp.name,
        requiredEffort: effRequiredEffort,
        goldCost,
        researchXpCost: spCost,
      });
      const estDays = Math.max(1, Math.ceil(effRequiredEffort / dailyResearchEffortPerDay));
      const costNote =
        spCost > 0 ? `${goldCost.toLocaleString()}g + ${spCost} SP` : `${goldCost.toLocaleString()}g`;
      return {
        ok: true,
        message: state.activeResearch
          ? `Queued ${bp.name} (${costNote} paid · ~${estDays}d at ${dailyResearchEffortPerDay} effort/day).`
          : `Started researching ${bp.name} (${costNote} paid · ~${estDays}d at ${dailyResearchEffortPerDay} effort/day).`,
      };
    },
    cancelResearch: (blueprintId) => dispatch({ type: 'CANCEL_RESEARCH', blueprintId }),
    allocateSkillPoint: (nodeId) => {
      const node = SKILL_NODE_BY_ID[nodeId];
      if (!node) return { ok: false, message: 'Skill node not found.' };
      const currentRank = Math.max(0, Math.floor(state.playerSkillRanks[node.id] ?? 0));
      if (currentRank >= node.maxRank) {
        return { ok: false, message: `${node.name} is already at Max Rank (${node.maxRank}/${node.maxRank}).` };
      }
      if (!isSkillNodeUnlocked(node, state.playerSkillRanks)) {
        return {
          ok: false,
          message: `Unlock a connected parent skill node first before learning ${node.name}.`,
        };
      }
      if (state.xp.researchPoints < node.costPerRank) {
        return {
          ok: false,
          message: `Need ${node.costPerRank} SP for ${node.name} (you have ${state.xp.researchPoints} SP).`,
        };
      }
      dispatch({ type: 'ALLOCATE_SKILL_POINT', nodeId });
      return {
        ok: true,
        message: `Upgraded ${node.name} to Rank ${currentRank + 1}/${node.maxRank} (-${node.costPerRank} SP).`,
      };
    },
    resetPlayerSkills: (freeTestMode = false) => {
      const spent = getSkillSpentSp(state.playerSkillRanks);
      if (spent <= 0) {
        return { ok: false, message: 'No Skill Points have been allocated yet.' };
      }
      const goldCost = freeTestMode ? 0 : getSkillResetGoldCost(spent);
      if (!freeTestMode && state.gold < goldCost) {
        return {
          ok: false,
          message: `Need ${goldCost.toLocaleString()}g to reset ${spent} SP in your Skill Tree.`,
        };
      }
      dispatch({ type: 'RESET_PLAYER_SKILLS', freeTestMode });
      return {
        ok: true,
        message: freeTestMode
          ? `Sandbox Reset: Refunded ${spent} SP (0g fee). Unlocked blueprints preserved.`
          : `Skill Tree Reset (-${goldCost.toLocaleString()}g): Refunded ${spent} SP! Unlocked blueprints preserved.`,
      };
    },
    smeltAlloy: (recipeId) => {
      const recipe = ALLOY_RECIPES.find((r) => r.id === recipeId);
      if (!recipe) return { ok: false, message: 'Unknown alloy recipe.' };
      const cruciblePower = state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0);
      if (cruciblePower < recipe.minFurnaceTier) {
        return {
          ok: false,
          message: `Requires Furnace/Crucible capacity ${recipe.minFurnaceTier}+ (current: ${cruciblePower}). Add stations in 3D Floor Layout.`,
        };
      }
      for (const req of recipe.inputRequirements) {
        if ((state.materials[req.materialId] ?? 0) < req.qty) {
          const mat = MATERIALS.find((m) => m.id === req.materialId);
          return {
            ok: false,
            message: `Missing ${req.qty}× ${mat?.name ?? req.materialId} in Material Silo.`,
          };
        }
      }
      if (recipe.fluxMaterialId && (state.materials[recipe.fluxMaterialId] ?? 0) < 1) {
        const mat = MATERIALS.find((m) => m.id === recipe.fluxMaterialId);
        return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fluxMaterialId}.` };
      }
      if ((state.materials[recipe.fuelMaterialId] ?? 0) < 1) {
        const mat = MATERIALS.find((m) => m.id === recipe.fuelMaterialId);
        return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fuelMaterialId}.` };
      }
      const allReqs = [
        ...recipe.inputRequirements,
        ...(recipe.fluxMaterialId ? [{ materialId: recipe.fluxMaterialId, qty: 1 }] : []),
        { materialId: recipe.fuelMaterialId, qty: 1 },
      ];
      const inheritedPurity = estimateSmeltInheritedPurity(
        allReqs,
        state.materialPurities,
        state.materials
      );
      dispatch({ type: 'SMELT_ALLOY', recipeId });
      return {
        ok: true,
        message: `Crucible Smelt complete! Produced ${recipe.outputQty}× ${recipe.name} [${PURITY_GRADE_SPECS[inheritedPurity].shortLabel}] into Material Silo.`,
      };
    },
    startRefiningJob: (materialId, fromPurity, toPurity, qty) => {
      const owned = state.materialPurities[materialId]?.[fromPurity] ?? 0;
      if (owned < qty) {
        return { ok: false, message: `Only ${owned}× ${fromPurity} units available to refine.` };
      }
      const fuelId =
        fromPurity === 'Pure' || fromPurity === 'Radiant' ? 'deep_coal' : 'wood_charcoal';
      const fuelQty = Math.max(1, Math.ceil(qty / 2));
      if ((state.materials[fuelId] ?? 0) < fuelQty) {
        const fuelName = fuelId === 'deep_coal' ? 'Deep-Seam Coal' : 'Hardwood Charcoal';
        return { ok: false, message: `Need ${fuelQty}× ${fuelName} to refine this batch.` };
      }
      dispatch({
        type: 'START_REFINING_JOB',
        materialId,
        fromPurity,
        toPurity,
        qty,
        fuelId,
        fuelQty,
      });
      return {
        ok: true,
        message: `Refining ${qty}× ${fromPurity} → ${toPurity} scheduled (completes at end of Day ${state.day}).`,
      };
    },
    sellVaultGear: (gearId, saleGold, fameGain, advanceDayFlag) =>
      dispatch({ type: 'SELL_VAULT_GEAR', gearId, saleGold, fameGain, advanceDay: advanceDayFlag }),
    repairVaultGear: (gearId) => {
      const gear = state.gearVault.find((g) => g.id === gearId);
      if (!gear || gear.durability >= gear.maxDurability) return false;
      const missing = gear.maxDurability - gear.durability;
      const repairCost = Math.max(5, Math.round(missing * 0.45 + gear.materialCost * 0.12));
      if (state.gold < repairCost) return false;
      dispatch({ type: 'REPAIR_VAULT_GEAR', gearId, repairCost });
      return true;
    },
    setTextureQuality: (quality) => dispatch({ type: 'SET_TEXTURE_QUALITY', quality }),
    moveShopObject: (id, isCore, x, z, rotY) =>
      dispatch({ type: 'MOVE_SHOP_OBJECT', id, isCore, x, z, rotY }),
    buyShopFurniture: (catalogId) => {
      const spec = SHOP_FURNITURE_CATALOG.find((c) => c.id === catalogId);
      if (!spec) return { ok: false, message: 'Catalog item not found.' };
      const { effectiveCost } = getDynamicFurnitureCost(spec, state.shopFurniture);
      if (state.gold < effectiveCost) {
        return {
          ok: false,
          message: `Need ${effectiveCost.toLocaleString()}g to buy ${spec.name}.`,
        };
      }
      dispatch({ type: 'BUY_SHOP_FURNITURE', catalogId });
      return {
        ok: true,
        message: `Purchased ${spec.name} (-${effectiveCost.toLocaleString()}g) and placed it inside your shop! Toggle Move Mode [M] to reposition anytime.`,
      };
    },
    upgradeShopExpansion: (targetLevel) => {
      if (targetLevel <= state.shopExpansionLevel) {
        return { ok: false, message: 'This store wing is already built.' };
      }
      if (targetLevel === 2 && state.shopExpansionLevel === 0) {
        return { ok: false, message: 'Build the East Showroom Gallery Wing (Tier 1) first.' };
      }
      const tier = SHOP_EXPANSION_TIERS[targetLevel];
      if (!tier || state.gold < tier.costGold) {
        return {
          ok: false,
          message: `Need ${tier?.costGold ?? 0}g to expand into ${tier?.name ?? 'next wing'}.`,
        };
      }
      dispatch({ type: 'UPGRADE_SHOP_EXPANSION', targetLevel });
      return {
        ok: true,
        message: `Store Expanded! Built ${tier.name} (-${tier.costGold}g · +${tier.trafficBonusPct}% Show Traffic).`,
      };
    },
    assignShelfGear: (furnitureId, slotIndex, gearId) =>
      dispatch({ type: 'ASSIGN_SHELF_GEAR', furnitureId, slotIndex, gearId }),
    refreshHirePool: (costGold = 25) => {
      if (state.gold < costGold) return false;
      dispatch({ type: 'REFRESH_HIRE_POOL', costGold });
      return true;
    },
    mergeEnchantmentGems: (gemId, level) => {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar) {
        return {
          ok: false,
          message:
            'Buy and place the Arcane Gemcutting & Socketing Altar from Borin’s Town Furniture Shop first.',
        };
      }
      const gem = ENCHANTMENT_GEM_BY_ID[gemId];
      if (!gem) return { ok: false, message: 'Unknown Enchantment Gem.' };
      if (level < 1 || level > 3) {
        return { ok: false, message: 'Lv IV is already the maximum gem tier.' };
      }
      const owned = state.gemInventory[gemStorageKey(gemId, level)] ?? 0;
      if (owned < 2) {
        return {
          ok: false,
          message: `Need 2× identical Lv ${level} ${gem.name} to merge into Lv ${level + 1}.`,
        };
      }
      dispatch({ type: 'MERGE_ENCHANTMENT_GEMS', gemId, level });
      return {
        ok: true,
        message: `Merged 2× Lv ${level} ${gem.name} → 1× Lv ${level + 1}!`,
      };
    },
    socketGearGem: (gearId, slotIndex, gemId, level) => {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar) {
        return {
          ok: false,
          message:
            'Buy and place the Arcane Gemcutting & Socketing Altar from Borin’s Town Furniture Shop first.',
        };
      }
      const item = state.gearVault.find((g) => g.id === gearId);
      if (!item) return { ok: false, message: 'Gear item not found in Vault.' };
      const maxSlots = getMaxGemSlotsForTier(item.tier);
      if (maxSlots <= 0) {
        return {
          ok: false,
          message: 'Only Veteran (2), Master (4), or Mythic (6) blueprints accept Enchantment Gems.',
        };
      }
      if (slotIndex < 0 || slotIndex >= maxSlots) {
        return { ok: false, message: 'Invalid gem socket slot.' };
      }
      const gem = ENCHANTMENT_GEM_BY_ID[gemId];
      if (!gem) return { ok: false, message: 'Unknown Enchantment Gem.' };
      if ((state.gemInventory[gemStorageKey(gemId, level)] ?? 0) < 1) {
        return { ok: false, message: `You do not own a Lv ${level} ${gem.name}.` };
      }
      dispatch({ type: 'SOCKET_GEAR_GEM', gearId, slotIndex, gemId, level });
      return {
        ok: true,
        message: `Socketed Lv ${level} ${gem.name} into Slot #${slotIndex + 1} of ${item.name}!`,
      };
    },
    removeGearGem: (gearId, slotIndex) => {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar) {
        return {
          ok: false,
          message: 'Requires the Arcane Gemcutting & Socketing Altar in your shop.',
        };
      }
      const item = state.gearVault.find((g) => g.id === gearId);
      if (!item || !item.socketedGems?.[slotIndex]) {
        return { ok: false, message: 'No gem fitted in that socket.' };
      }
      const removed = item.socketedGems[slotIndex];
      const gemName = ENCHANTMENT_GEM_BY_ID[removed.gemId]?.name ?? removed.gemId;
      dispatch({ type: 'REMOVE_GEAR_GEM', gearId, slotIndex });
      return {
        ok: true,
        message: `Extracted Lv ${removed.level} ${gemName} from ${item.name} back into your gem satchel.`,
      };
    },
    startForgeJob: (job, consumedSlots, consumedExtras) => {
      if (state.activeForgeJob) {
        return {
          ok: false,
          message: `Furnace is busy forging ${state.activeForgeJob.blueprintName} (${Math.ceil(state.activeForgeJob.remainingSeconds)}s left).`,
        };
      }
      if (state.completedForgePickup) {
        return {
          ok: false,
          message: `Collect finished ${state.completedForgePickup.vaultItem.name} from the workstation first!`,
        };
      }
      dispatch({ type: 'START_FORGE_JOB', job, consumedSlots, consumedExtras });
      return {
        ok: true,
        message: `Started forging ${job.blueprintName} (${job.totalSeconds}s).`,
      };
    },
    collectForgedItem: (target, furnitureId, slotIndex) => {
      const pickup = state.completedForgePickup;
      if (!pickup) {
        return { ok: false, message: 'No finished forged item waiting on the workstation.' };
      }
      dispatch({ type: 'COLLECT_FORGED_ITEM', target, furnitureId, slotIndex });
      return {
        ok: true,
        message:
          target === 'hand'
            ? `Grabbed ${pickup.vaultItem.name} in your hand! Walk to a Display Shelf or Customer Counter to place or deliver it.`
            : target === 'shelf'
              ? `Placed ${pickup.vaultItem.name} onto your shop display shelf (+6% Shop Traffic)!`
              : `Stored ${pickup.vaultItem.name} in your Finished Gear Vault!`,
      };
    },
    setHeldGear: (gearId) => dispatch({ type: 'SET_HELD_GEAR', gearId }),
    startSmeltJob: (recipeId, totalSeconds) => {
      if (state.activeSmeltJob) {
        return {
          ok: false,
          message: `Crucible is already smelting ${state.activeSmeltJob.recipeName} (${Math.ceil(state.activeSmeltJob.remainingSeconds)}s left).`,
        };
      }
      const recipe = ALLOY_RECIPES.find((r) => r.id === recipeId);
      if (!recipe) return { ok: false, message: 'Unknown alloy recipe.' };
      const cruciblePower = state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0);
      if (cruciblePower < recipe.minFurnaceTier) {
        return {
          ok: false,
          message: `Requires Furnace/Crucible capacity ${recipe.minFurnaceTier}+ (current: ${cruciblePower}).`,
        };
      }
      for (const req of recipe.inputRequirements) {
        if ((state.materials[req.materialId] ?? 0) < req.qty) {
          const mat = MATERIALS.find((m) => m.id === req.materialId);
          return {
            ok: false,
            message: `Missing ${req.qty}× ${mat?.name ?? req.materialId} in Material Silo.`,
          };
        }
      }
      if (recipe.fluxMaterialId && (state.materials[recipe.fluxMaterialId] ?? 0) < 1) {
        const mat = MATERIALS.find((m) => m.id === recipe.fluxMaterialId);
        return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fluxMaterialId}.` };
      }
      if ((state.materials[recipe.fuelMaterialId] ?? 0) < 1) {
        const mat = MATERIALS.find((m) => m.id === recipe.fuelMaterialId);
        return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fuelMaterialId}.` };
      }
      const safeSec = Math.max(4, Math.round(totalSeconds));
      const allReqs = [
        ...recipe.inputRequirements,
        ...(recipe.fluxMaterialId ? [{ materialId: recipe.fluxMaterialId, qty: 1 }] : []),
        { materialId: recipe.fuelMaterialId, qty: 1 },
      ];
      const inheritedPurity = estimateSmeltInheritedPurity(
        allReqs,
        state.materialPurities,
        state.materials
      );
      dispatch({
        type: 'START_SMELT_JOB',
        job: {
          id: `smelt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          recipeId: recipe.id,
          recipeName: recipe.name,
          outputMaterialId: recipe.outputMaterialId,
          outputQty: recipe.outputQty,
          outputPurity: inheritedPurity,
          totalSeconds: safeSec,
          remainingSeconds: safeSec,
        },
      });
      return {
        ok: true,
        message: `Crucible started smelting +${recipe.outputQty}× ${recipe.name} [${PURITY_GRADE_SPECS[inheritedPurity].shortLabel}] (${safeSec}s).`,
      };
    },
    updateTownNpc: (npcId, patch) => dispatch({ type: 'UPDATE_TOWN_NPC', npcId, patch }),
    dismissSmeltNotice: () => dispatch({ type: 'DISMISS_SMELT_NOTICE' }),
  };
}
