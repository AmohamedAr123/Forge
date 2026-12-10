import { getRelationshipTierLabel } from '../../data/npcParts';
import {
  getDynamicFurnitureCost,
  getShopInteriorBounds,
  SHOP_EXPANSION_TIERS,
  SHOP_FURNITURE_CATALOG,
  type CoreStationId,
} from '../../data/shopFurnitureCatalog';
import { aggregateSkillBonuses } from '../../data/skillsTree';
import { DYNAMIC_MARKET_EVENTS } from '../../data/systemsAndLore';
import { applyProgressionXpGain } from '../../utils/progressionXp';
import {
  advanceSingleDay,
  applyGuildXpWithSp,
  computeWorkshopSynergies,
  evaluateCommissionItemMatch,
  generateCustomerCommission,
} from '../gameHydration';
import type {
  GameAction,
  GameState,
  PlacedShopFurniture,
  PlayerLoadout,
} from '../gameStateTypes';

export function handleShopAction(state: GameState, action: GameAction): GameState | null {
  switch (action.type) {
    case 'SET_WORKSHOP_STATIONS':
      return { ...state, workshopStations: action.stations };

    case 'SET_TEXTURE_QUALITY':
      return { ...state, textureQuality: action.quality, textureQualityExplicit: true };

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
      if (!spec) return state;
      const { effectiveCost } = getDynamicFurnitureCost(spec, state.shopFurniture);
      if (state.gold < effectiveCost) return state;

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
        gold: state.gold - effectiveCost,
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

    default:
      return null;
  }
}
