import type { BlueprintTier, EquipmentTypeId } from '../types/wiki';

export const XP_CAPS = {
  main: 200,
  type: 200,
  blueprint: 150,
} as const;

/**
 * Research Experience Points (RP) granted each time a level increases:
 * Main Level-Up (+12 RP) > Type Level-Up (+5 RP) > Blueprint Level-Up (+2 RP)
 */
export const RESEARCH_POINTS_PER_LEVEL = {
  main: 12,
  type: 5,
  blueprint: 2,
} as const;

/**
 * Strict progression difficulty invariant for any level >= 0:
 * getMainXpRequiredForNextLevel(level) > getTypeXpRequiredForNextLevel(level) > getBlueprintXpRequiredForNextLevel(level)
 */
export function getMainXpRequiredForNextLevel(level: number): number {
  return Math.round(120 + Math.max(0, level) * 24);
}

export function getTypeXpRequiredForNextLevel(level: number): number {
  return Math.round(45 + Math.max(0, level) * 11);
}

export function getBlueprintXpRequiredForNextLevel(level: number): number {
  return Math.round(16 + Math.max(0, level) * 5);
}

export function getBlueprintResearchXpCost(tier: BlueprintTier, isStarter = false): number {
  if (isStarter) return 0;
  switch (tier) {
    case 'Starter':
      return 0;
    case 'Apprentice':
      return 4;
    case 'Journeyman':
      return 8;
    case 'Veteran':
      return 15;
    case 'Master':
      return 26;
    case 'Mythic':
      return 42;
  }
}

export function computeForgeRawXp(params: {
  difficulty: number;
  qualityOrder: number;
  isRuined: boolean;
}): { mainRawXp: number; typeRawXp: number; blueprintRawXp: number } {
  if (params.isRuined) {
    return { mainRawXp: 8, typeRawXp: 8, blueprintRawXp: 6 };
  }
  const base = 18 + Math.round(params.difficulty * 0.42) + params.qualityOrder * 6;
  return {
    mainRawXp: base,
    typeRawXp: base,
    blueprintRawXp: base,
  };
}

export interface ProgressXpInput {
  mainXp: number;
  typeXp: Partial<Record<EquipmentTypeId, number>>;
  blueprintXp: Record<string, number>;
  hammerTier: number;
  mainProgress: number;
  typeProgress: Partial<Record<EquipmentTypeId, number>>;
  blueprintProgress: Record<string, number>;
  researchPoints: number;
}

export interface AppliedXpResult<T extends ProgressXpInput> {
  nextXp: T;
  mainLevelUps: number;
  typeLevelUps: number;
  blueprintLevelUps: number;
  researchPointsGained: number;
}

export function applyProgressionXpGain<T extends ProgressXpInput>(
  prev: T,
  params: {
    typeId?: EquipmentTypeId;
    blueprintId?: string;
    mainRawXp?: number;
    typeRawXp?: number;
    blueprintRawXp?: number;
  }
): AppliedXpResult<T> {
  let mainLevel = Math.min(XP_CAPS.main, Math.max(1, prev.mainXp));
  let mainProg = Math.max(0, prev.mainProgress + Math.max(0, params.mainRawXp ?? 0));
  let mainLevelUps = 0;

  while (mainLevel < XP_CAPS.main) {
    const req = getMainXpRequiredForNextLevel(mainLevel);
    if (mainProg < req) break;
    mainProg -= req;
    mainLevel += 1;
    mainLevelUps += 1;
  }
  if (mainLevel >= XP_CAPS.main) {
    mainProg = 0;
  }

  let nextTypeXp = prev.typeXp;
  let nextTypeProgress = prev.typeProgress;
  let typeLevelUps = 0;
  if (params.typeId && (params.typeRawXp ?? 0) > 0) {
    let typeLevel = Math.min(XP_CAPS.type, Math.max(0, prev.typeXp[params.typeId] ?? 0));
    let typeProg = Math.max(0, (prev.typeProgress[params.typeId] ?? 0) + (params.typeRawXp ?? 0));
    while (typeLevel < XP_CAPS.type) {
      const req = getTypeXpRequiredForNextLevel(typeLevel);
      if (typeProg < req) break;
      typeProg -= req;
      typeLevel += 1;
      typeLevelUps += 1;
    }
    if (typeLevel >= XP_CAPS.type) {
      typeProg = 0;
    }
    nextTypeXp = { ...prev.typeXp, [params.typeId]: typeLevel };
    nextTypeProgress = { ...prev.typeProgress, [params.typeId]: typeProg };
  }

  let nextBlueprintXp = prev.blueprintXp;
  let nextBlueprintProgress = prev.blueprintProgress;
  let blueprintLevelUps = 0;
  if (params.blueprintId && (params.blueprintRawXp ?? 0) > 0) {
    let bpLevel = Math.min(XP_CAPS.blueprint, Math.max(0, prev.blueprintXp[params.blueprintId] ?? 0));
    let bpProg = Math.max(
      0,
      (prev.blueprintProgress[params.blueprintId] ?? 0) + (params.blueprintRawXp ?? 0)
    );
    while (bpLevel < XP_CAPS.blueprint) {
      const req = getBlueprintXpRequiredForNextLevel(bpLevel);
      if (bpProg < req) break;
      bpProg -= req;
      bpLevel += 1;
      blueprintLevelUps += 1;
    }
    if (bpLevel >= XP_CAPS.blueprint) {
      bpProg = 0;
    }
    nextBlueprintXp = { ...prev.blueprintXp, [params.blueprintId]: bpLevel };
    nextBlueprintProgress = { ...prev.blueprintProgress, [params.blueprintId]: bpProg };
  }

  const researchPointsGained =
    mainLevelUps * RESEARCH_POINTS_PER_LEVEL.main +
    typeLevelUps * RESEARCH_POINTS_PER_LEVEL.type +
    blueprintLevelUps * RESEARCH_POINTS_PER_LEVEL.blueprint;

  return {
    nextXp: {
      ...prev,
      mainXp: mainLevel,
      typeXp: nextTypeXp,
      blueprintXp: nextBlueprintXp,
      mainProgress: mainProg,
      typeProgress: nextTypeProgress,
      blueprintProgress: nextBlueprintProgress,
      researchPoints: Math.max(0, prev.researchPoints + researchPointsGained),
    },
    mainLevelUps,
    typeLevelUps,
    blueprintLevelUps,
    researchPointsGained,
  };
}
