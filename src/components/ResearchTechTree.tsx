import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anvil,
  CheckCircle2,
  Clock,
  FlaskConical,
  Hammer,
  Lock,
  Maximize2,
  Search,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  checkBlueprintResearchPrereqs,
  computeScaledBlueprintResearchCost,
  type BlueprintResearchPrereqStatus,
  useGameState,
} from '../context/GameStateContext';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES } from '../data/blueprints';
import type { Blueprint, BlueprintTier, EquipmentTypeId } from '../types/wiki';
import { getSlotSocketBadge, isSpecializedSocket } from '../utils/forgeSimulator';
import { EquipmentSvg } from './EquipmentSvg';

const TECH_TIERS: BlueprintTier[] = [
  'Starter',
  'Apprentice',
  'Journeyman',
  'Veteran',
  'Master',
  'Mythic',
];

const TIER_RING_RADIUS: Record<BlueprintTier, number> = {
  Starter: 215,
  Apprentice: 395,
  Journeyman: 585,
  Veteran: 785,
  Master: 995,
  Mythic: 1215,
};

const CANVAS_HALF = 1480;
const CANVAS_SIZE = CANVAS_HALF * 2;
const MIN_SCALE = 0.24;
const MAX_SCALE = 1.85;
const INITIAL_SCALE = 0.34;
const LABEL_ZOOM_THRESHOLD = 0.6;

interface PositionedBlueprintNode {
  bp: Blueprint;
  x: number;
  y: number;
  angle: number;
  radius: number;
  parentX: number;
  parentY: number;
  parentId: string | null;
}

interface SpokeLabelInfo {
  typeId: EquipmentTypeId;
  name: string;
  x: number;
  y: number;
  angle: number;
  cos: number;
  sin: number;
}

interface ComputedNodeStatus {
  isUnlocked: boolean;
  isActive: boolean;
  isQueued: boolean;
  queueIdx: number;
  prereqName: string | null | undefined;
  prereqMet: boolean;
  prereqStatus: BlueprintResearchPrereqStatus;
  goldCost: number;
  baseGoldCost: number;
  spCost: number;
  effEffort: number;
  baseEffort: number;
  completedCount: number;
  estDays: number;
}

interface ResearchTechTreeProps {
  initialTypeId?: EquipmentTypeId;
  onSendToForge?: (blueprint: Blueprint) => void;
}

const ConstellationSvgLayer = memo(function ConstellationSvgLayer({
  spokeLabels,
  selectedType,
  positionedNodes,
  unlockedIdSet,
  activeBpId,
  queuedIdSet,
  selectedBpId,
}: {
  spokeLabels: SpokeLabelInfo[];
  selectedType: EquipmentTypeId;
  positionedNodes: PositionedBlueprintNode[];
  unlockedIdSet: Set<string>;
  activeBpId: string | null;
  queuedIdSet: Set<string>;
  selectedBpId: string;
}) {
  return (
    <svg
      width={CANVAS_SIZE}
      height={CANVAS_SIZE}
      viewBox={`-${CANVAS_HALF} -${CANVAS_HALF} ${CANVAS_SIZE} ${CANVAS_SIZE}`}
      className="absolute inset-0 pointer-events-none"
    >
      {/* Concentric Tier Rings */}
      {TECH_TIERS.map((tier) => {
        const r = TIER_RING_RADIUS[tier];
        return (
          <circle
            key={tier}
            cx={0}
            cy={0}
            r={r}
            fill="none"
            stroke="rgba(148, 163, 184, 0.14)"
            strokeWidth={1.5}
            strokeDasharray={tier === 'Mythic' ? '8 8' : undefined}
          />
        );
      })}

      {/* 23 Equipment Spoke Guide Lines */}
      {spokeLabels.map((spoke) => {
        const isFocused = spoke.typeId === selectedType;
        return (
          <line
            key={`spoke_${spoke.typeId}`}
            x1={spoke.cos * 110}
            y1={spoke.sin * 110}
            x2={spoke.cos * 1300}
            y2={spoke.sin * 1300}
            stroke={isFocused ? '#F59E0B' : 'rgba(148, 163, 184, 0.12)'}
            strokeWidth={isFocused ? 2.5 : 1}
          />
        );
      })}

      {/* Prerequisite -> Child Blueprint Edges */}
      {positionedNodes.map((pos) => {
        const isUnlocked = unlockedIdSet.has(pos.bp.id);
        const isActive = activeBpId === pos.bp.id || queuedIdSet.has(pos.bp.id);
        const parentUnlocked = !pos.parentId || unlockedIdSet.has(pos.parentId);
        const highlightSelected =
          pos.bp.id === selectedBpId || pos.parentId === selectedBpId;

        const stroke = isUnlocked
          ? '#F59E0B'
          : isActive
          ? '#38BDF8'
          : parentUnlocked
          ? '#10B981'
          : '#334155';

        return (
          <line
            key={`edge_${pos.bp.id}`}
            x1={pos.parentX}
            y1={pos.parentY}
            x2={pos.x}
            y2={pos.y}
            stroke={stroke}
            strokeWidth={highlightSelected ? 4.5 : isUnlocked ? 2.8 : 2}
            strokeOpacity={
              highlightSelected ? 0.95 : isUnlocked ? 0.72 : parentUnlocked ? 0.6 : 0.35
            }
            strokeDasharray={!isUnlocked && !parentUnlocked ? '5 5' : undefined}
          />
        );
      })}
    </svg>
  );
});

const BlueprintTechNode = memo(function BlueprintTechNode({
  bp,
  x,
  y,
  isUnlocked,
  isActiveOrQueued,
  prereqMet,
  isSelected,
  isMatched,
  isDimmed,
  onSelect,
}: {
  bp: Blueprint;
  x: number;
  y: number;
  isUnlocked: boolean;
  isActiveOrQueued: boolean;
  prereqMet: boolean;
  isSelected: boolean;
  isMatched: boolean;
  isDimmed: boolean;
  onSelect: (bp: Blueprint) => void;
}) {
  const borderClass = isSelected
    ? 'border-amber-300 ring-2 ring-amber-400/70 bg-[#261E0E]'
    : isUnlocked
    ? 'border-amber-500/80 bg-[#1E1A11]'
    : isActiveOrQueued
    ? 'border-sky-400 bg-[#122030]'
    : prereqMet
    ? 'border-emerald-400/75 bg-[#10211B]'
    : 'border-slate-600/50 bg-[#0E1117] opacity-70';

  const forceLabel = isSelected || isMatched;

  return (
    <div
      style={{
        position: 'absolute',
        left: `${CANVAS_HALF + x}px`,
        top: `${CANVAS_HALF + y}px`,
        transform: 'translate(-50%, -50%)',
      }}
      className={`group/node flex flex-col items-center ${isDimmed ? 'opacity-20' : 'opacity-100'}`}
    >
      <button
        onClick={() => onSelect(bp)}
        title={`${bp.name} (${bp.tier} · ${bp.typeName})`}
        className={`w-14 h-14 rounded-xl border-2 flex items-center justify-center relative cursor-pointer hover:border-amber-300 ${borderClass}`}
      >
        <EquipmentSvg
          typeId={bp.typeId}
          name={bp.name}
          silhouette={bp.silhouette}
          tier={bp.tier}
          className="w-10 h-10"
        />
        <span className="absolute -bottom-1.5 -right-1.5 rounded bg-[#0B0D11] border border-slate-500/40 p-0.5">
          {isUnlocked ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
          ) : isActiveOrQueued ? (
            <Clock className="w-3.5 h-3.5 text-sky-400" />
          ) : prereqMet ? (
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-stone-500" />
          )}
        </span>
      </button>

      <div
        className={`mt-1 px-1.5 py-0.5 rounded bg-[#080B10]/90 border border-slate-500/20 text-[10px] font-medium text-stone-100 whitespace-nowrap pointer-events-none ${
          forceLabel
            ? 'block'
            : 'hidden group-hover/node:block group-data-[labels-active=1]/plane:block'
        }`}
      >
        {bp.name}
      </div>
    </div>
  );
});

export function ResearchTechTree({
  initialTypeId = 'longswords',
  onSendToForge,
}: ResearchTechTreeProps) {
  const {
    state,
    synergies,
    skillBonuses,
    maxResearchQueueSlots,
    dailyResearchEffortPerDay,
    dailyWageTotal,
    dailyHearthUpkeep,
    startResearch,
    cancelResearch,
    advanceDay,
  } = useGameState();

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldPlaneRef = useRef<HTMLDivElement | null>(null);
  const zoomLabelRef = useRef<HTMLSpanElement | null>(null);

  const scaleRef = useRef<number>(INITIAL_SCALE);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const [selectedType, setSelectedType] = useState<EquipmentTypeId>(initialTypeId);
  const [selectedBpId, setSelectedBpId] = useState<string>(() => {
    const first = ALL_BLUEPRINTS.find((b) => b.typeId === initialTypeId);
    return first?.id ?? ALL_BLUEPRINTS[0].id;
  });
  const [showNames, setShowNames] = useState<boolean>(false);
  const showNamesRef = useRef<boolean>(showNames);
  showNamesRef.current = showNames;

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const applyTransformImmediate = useCallback(() => {
    const plane = worldPlaneRef.current;
    const s = scaleRef.current;
    const p = panRef.current;
    if (plane) {
      plane.style.transform = `translate3d(calc(-50% + ${p.x}px), calc(-50% + ${p.y}px), 0) scale(${s})`;
      plane.dataset.labelsActive = showNamesRef.current && s >= LABEL_ZOOM_THRESHOLD ? '1' : '0';
    }
    if (zoomLabelRef.current) {
      zoomLabelRef.current.textContent = `${Math.round(s * 100)}%`;
    }
  }, []);

  const scheduleTransform = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      applyTransformImmediate();
    });
  }, [applyTransformImmediate]);

  const setTransformImmediate = useCallback(
    (nextScale: number, nextPan: { x: number; y: number }) => {
      scaleRef.current = Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScale));
      panRef.current = nextPan;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      applyTransformImmediate();
    },
    [applyTransformImmediate]
  );

  useEffect(() => {
    applyTransformImmediate();
  }, [showNames, applyTransformImmediate]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const prevScale = scaleRef.current;
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prevScale * factor));
      if (nextScale === prevScale) return;

      const rect = el.getBoundingClientRect();
      const mx = e.clientX - (rect.left + rect.width / 2);
      const my = e.clientY - (rect.top + rect.height / 2);
      const wx = (mx - panRef.current.x) / prevScale;
      const wy = (my - panRef.current.y) / prevScale;

      scaleRef.current = nextScale;
      panRef.current = {
        x: mx - wx * nextScale,
        y: my - wy * nextScale,
      };
      scheduleTransform();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [scheduleTransform]);

  const unlockedIdSet = useMemo(
    () => new Set(state.unlockedBlueprintIds),
    [state.unlockedBlueprintIds]
  );

  const queuedIdSet = useMemo(
    () => new Set(state.researchQueue.map((q) => q.blueprintId)),
    [state.researchQueue]
  );

  // Build 360° radial coordinates for every blueprint across all 23 equipment spokes
  const { positionedNodes, nodeById, spokeLabels } = useMemo(() => {
    const totalTypes = EQUIPMENT_TYPES.length;
    const typeAngleMap = new Map<EquipmentTypeId, number>();
    const labels: SpokeLabelInfo[] = [];

    EQUIPMENT_TYPES.forEach((t, idx) => {
      const angle = (idx / totalTypes) * Math.PI * 2 - Math.PI / 2;
      typeAngleMap.set(t.id, angle);
      const labelR = 1350;
      labels.push({
        typeId: t.id,
        name: t.name,
        x: Math.round(Math.cos(angle) * labelR),
        y: Math.round(Math.sin(angle) * labelR),
        angle,
        cos: Math.cos(angle),
        sin: Math.sin(angle),
      });
    });

    // Group blueprints by (typeId + tier) so siblings fan cleanly without overlapping
    const bucketMap = new Map<string, Blueprint[]>();
    for (const bp of ALL_BLUEPRINTS) {
      const key = `${bp.typeId}__${bp.tier}`;
      const arr = bucketMap.get(key);
      if (arr) arr.push(bp);
      else bucketMap.set(key, [bp]);
    }

    const rawList: Array<{ bp: Blueprint; x: number; y: number; angle: number; radius: number }> = [];
    const rawById = new Map<string, PositionedBlueprintNode>();
    const byName = new Map<string, { bp: Blueprint; x: number; y: number }>();

    for (const bp of ALL_BLUEPRINTS) {
      const baseAngle = typeAngleMap.get(bp.typeId) ?? 0;
      const baseR = TIER_RING_RADIUS[bp.tier];
      const siblings = bucketMap.get(`${bp.typeId}__${bp.tier}`) ?? [bp];
      const idxInBucket = siblings.findIndex((s) => s.id === bp.id);
      const count = siblings.length;

      let angleOffset = 0;
      let radialOffset = 0;
      if (count > 1) {
        const centeredIdx = idxInBucket - (count - 1) / 2;
        const maxFanStep = Math.min(0.062, 0.21 / count);
        angleOffset = centeredIdx * maxFanStep;
        radialOffset = (idxInBucket % 2 === 0 ? -1 : 1) * (count > 2 ? 22 : 12);
      }

      const angle = baseAngle + angleOffset;
      const radius = baseR + radialOffset;
      const x = Math.round(Math.cos(angle) * radius);
      const y = Math.round(Math.sin(angle) * radius);
      rawList.push({ bp, x, y, angle, radius });
      byName.set(bp.name, { bp, x, y });
    }

    const list: PositionedBlueprintNode[] = rawList.map((item) => {
      const prereqName = item.bp.researchCost.prerequisiteName;
      const parent = prereqName ? byName.get(prereqName) : undefined;
      const posNode: PositionedBlueprintNode = {
        ...item,
        parentX: parent ? parent.x : 0,
        parentY: parent ? parent.y : 0,
        parentId: parent ? parent.bp.id : null,
      };
      rawById.set(item.bp.id, posNode);
      return posNode;
    });

    return {
      positionedNodes: list,
      nodeById: rawById,
      spokeLabels: labels,
    };
  }, []);

  const branchCounts = useMemo(() => {
    const map: Record<string, { total: number; unlocked: number }> = {};
    ALL_BLUEPRINTS.forEach((b) => {
      if (!map[b.typeId]) map[b.typeId] = { total: 0, unlocked: 0 };
      map[b.typeId].total += 1;
      if (unlockedIdSet.has(b.id)) map[b.typeId].unlocked += 1;
    });
    return map;
  }, [unlockedIdSet]);

  const selectedBp = useMemo(
    () => ALL_BLUEPRINTS.find((b) => b.id === selectedBpId) ?? ALL_BLUEPRINTS[0],
    [selectedBpId]
  );

  const spDiscountMult = Math.max(0.55, 1 - skillBonuses.researchSpDiscountPct / 100);

  // Precompute status map once per relevant state change (never recomputed on pan/zoom/clock ticks)
  const statusByBpId = useMemo(() => {
    const prereqState = {
      unlockedBlueprintIds: state.unlockedBlueprintIds,
      forgedBlueprintMaxQuality: state.forgedBlueprintMaxQuality,
      xp: state.xp,
      playerSkillRanks: state.playerSkillRanks,
    } as typeof state;

    const queueIndexMap = new Map<string, number>();
    state.researchQueue.forEach((q, idx) => queueIndexMap.set(q.blueprintId, idx));
    const activeId = state.activeResearch?.blueprintId ?? null;

    const map = new Map<string, ComputedNodeStatus>();
    for (const bp of ALL_BLUEPRINTS) {
      const isUnlocked = unlockedIdSet.has(bp.id);
      const isActive = activeId === bp.id;
      const queueIdx = queueIndexMap.get(bp.id) ?? -1;
      const isQueued = queueIdx >= 0;
      const prereqStatus = checkBlueprintResearchPrereqs(bp, prereqState);
      const prereqName = bp.researchCost.prerequisiteName;
      const prereqMet = prereqStatus.ok;
      const scaled = computeScaledBlueprintResearchCost(bp, prereqState, synergies, skillBonuses);
      const spCost = bp.isStarter
        ? 0
        : Math.max(1, Math.round(prereqStatus.requiredResearchXp * spDiscountMult));
      const estDays = bp.isStarter
        ? 0
        : Math.max(1, Math.ceil(scaled.requiredEffort / dailyResearchEffortPerDay));

      map.set(bp.id, {
        isUnlocked,
        isActive,
        isQueued,
        queueIdx,
        prereqName,
        prereqMet,
        prereqStatus,
        goldCost: scaled.goldCost,
        baseGoldCost: scaled.baseGoldCost,
        spCost,
        effEffort: scaled.requiredEffort,
        baseEffort: scaled.baseEffort,
        completedCount: scaled.completedCount,
        estDays,
      });
    }
    return map;
  }, [
    unlockedIdSet,
    state.unlockedBlueprintIds,
    state.forgedBlueprintMaxQuality,
    state.xp,
    state.playerSkillRanks,
    state.activeResearch?.blueprintId,
    state.researchQueue,
    synergies,
    skillBonuses,
    spDiscountMult,
    dailyResearchEffortPerDay,
  ]);

  const selectedStatus = statusByBpId.get(selectedBp.id)!;
  const prereqBlueprint = selectedStatus.prereqStatus.prereqBlueprint;
  const childBlueprints = useMemo(
    () =>
      ALL_BLUEPRINTS.filter(
        (b) => b.typeId === selectedBp.typeId && b.researchCost.prerequisiteName === selectedBp.name
      ),
    [selectedBp.typeId, selectedBp.name]
  );

  const matchedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const set = new Set<string>();
    for (const bp of ALL_BLUEPRINTS) {
      if (
        bp.name.toLowerCase().includes(q) ||
        bp.typeName.toLowerCase().includes(q) ||
        bp.tier.toLowerCase().includes(q)
      ) {
        set.add(bp.id);
      }
    }
    return set;
  }, [searchQuery]);

  const activePct = state.activeResearch
    ? Math.min(
        100,
        Math.round(
          (state.activeResearch.accumulatedEffort / Math.max(1, state.activeResearch.requiredEffort)) *
            100
        )
      )
    : 0;

  const queueFull = Boolean(
    state.activeResearch && state.researchQueue.length >= maxResearchQueueSlots
  );

  const handleSelectNode = useCallback((bp: Blueprint) => {
    setSelectedType(bp.typeId);
    setSelectedBpId(bp.id);
  }, []);

  const focusSpoke = useCallback(
    (typeId: EquipmentTypeId) => {
      setSelectedType(typeId);
      const spoke = spokeLabels.find((s) => s.typeId === typeId);
      const first =
        ALL_BLUEPRINTS.find((b) => b.typeId === typeId && !unlockedIdSet.has(b.id)) ??
        ALL_BLUEPRINTS.find((b) => b.typeId === typeId);
      if (first) setSelectedBpId(first.id);
      if (spoke) {
        const targetScale = 0.62;
        const midR = 620;
        setTransformImmediate(targetScale, {
          x: Math.round(-spoke.cos * midR * targetScale),
          y: Math.round(-spoke.sin * midR * targetScale),
        });
      }
    },
    [spokeLabels, unlockedIdSet, setTransformImmediate]
  );

  const focusNode = useCallback(
    (bp: Blueprint) => {
      setSelectedType(bp.typeId);
      setSelectedBpId(bp.id);
      const pos = nodeById.get(bp.id);
      if (pos) {
        const nextScale = Math.max(0.62, scaleRef.current);
        setTransformImmediate(nextScale, {
          x: Math.round(-pos.x * nextScale),
          y: Math.round(-pos.y * nextScale),
        });
      }
    },
    [nodeById, setTransformImmediate]
  );

  const fitAll = useCallback(() => {
    const el = viewportRef.current;
    if (!el) {
      setTransformImmediate(0.32, { x: 0, y: 0 });
      return;
    }
    const minDim = Math.min(el.clientWidth, el.clientHeight);
    const next = Math.max(MIN_SCALE, Math.min(0.55, (minDim - 24) / 2850));
    setTransformImmediate(Number(next.toFixed(2)), { x: 0, y: 0 });
  }, [setTransformImmediate]);

  const stepZoom = useCallback(
    (delta: number) => {
      const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scaleRef.current + delta));
      const ratio = next / scaleRef.current;
      setTransformImmediate(next, {
        x: panRef.current.x * ratio,
        y: panRef.current.y * ratio,
      });
    },
    [setTransformImmediate]
  );

  const handlePointerDown: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: panRef.current.x,
      originY: panRef.current.y,
    };
  };

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    panRef.current = {
      x: dragRef.current.originX + dx,
      y: dragRef.current.originY + dy,
    };
    scheduleTransform();
  };

  const handlePointerUp: React.PointerEventHandler<HTMLDivElement> = (e) => {
    dragRef.current.active = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Workstation Status & Active Research Queue */}
      <div className="rounded-xl border border-sky-500/30 bg-[#0F141D] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-bold text-[#F3EFE6]">
                360° Radial Blueprint Constellation &amp; Drafting Bench
              </h3>
              <p className="text-[11px] text-stone-400">
                Research Rate:{' '}
                <span className="font-mono tabular-nums text-sky-300 font-semibold">
                  {dailyResearchEffortPerDay} Effort / Day
                </span>{' '}
                (Desk Focus{' '}
                <span className={synergies.researchBonusPct >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                  {synergies.researchBonusPct >= 0
                    ? `+${synergies.researchBonusPct}%`
                    : `${synergies.researchBonusPct}%`}
                </span>
                ) · Upkeep:{' '}
                <span className="font-mono tabular-nums text-amber-300">
                  {dailyWageTotal + dailyHearthUpkeep.goldCost}g/d
                </span>{' '}
                · Skill Points:{' '}
                <span className="font-mono tabular-nums text-fuchsia-300 font-semibold">
                  {state.xp.researchPoints} SP
                </span>{' '}
                · Queue:{' '}
                <span className="font-mono tabular-nums text-stone-200">
                  {state.researchQueue.length}/{maxResearchQueueSlots}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find blueprint node..."
                className="pl-8 pr-3 py-1.5 min-h-[36px] w-44 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            <button
              onClick={() => setShowNames((v) => !v)}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                showNames
                  ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                  : 'border-slate-400/20 bg-[#0B0D11] text-stone-300 hover:text-white'
              }`}
            >
              {showNames ? 'Hide Node Names' : 'Show Node Names'}
            </button>

            <button
              onClick={() => {
                advanceDay();
                setFeedback(
                  `Settled Day ${state.day}: applied ${dailyResearchEffortPerDay} Effort to active research.`
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0D11] text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Advance 1 Day (+{dailyResearchEffortPerDay} Effort)</span>
            </button>
          </div>
        </div>

        {state.activeResearch ? (
          <div className="rounded-lg border border-sky-500/25 bg-[#141B26] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono text-sky-300 text-[11px] mr-2">Active Study:</span>
                <span className="font-semibold text-[#F3EFE6]">{state.activeResearch.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono tabular-nums text-amber-300">
                  {state.activeResearch.accumulatedEffort}/{state.activeResearch.requiredEffort} Effort ({activePct}%)
                </span>
                <button
                  onClick={() => {
                    cancelResearch(state.activeResearch!.blueprintId);
                    setFeedback('Cancelled active study (50% Gold & SP refunded).');
                  }}
                  className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-200 text-[11px] hover:bg-rose-500/25 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
            <div className="h-2 rounded-full bg-[#0B0D11] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-all"
                style={{ width: `${activePct}%` }}
              />
            </div>
            {state.researchQueue.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-stone-400">
                <span>
                  Queued ({state.researchQueue.length}/{maxResearchQueueSlots}):
                </span>
                {state.researchQueue.map((q, idx) => (
                  <span
                    key={q.blueprintId}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B0D11] border border-slate-400/20 text-stone-200"
                  >
                    #{idx + 1} {q.name}
                    <button
                      onClick={() => cancelResearch(q.blueprintId)}
                      className="text-rose-300 hover:text-rose-200 cursor-pointer"
                      title="Remove from queue (80% refund)"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-slate-400/15 bg-[#12151C] px-3 py-2 text-xs text-stone-400">
            No blueprint currently on the Drafting Bench. Click any node along the 23 radial spokes below to inspect or begin studying.
          </div>
        )}

        {feedback && (
          <div className="rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
            {feedback}
          </div>
        )}
      </div>

      {/* Quick-Focus Spoke Selector (23 Equipment Branches) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {EQUIPMENT_TYPES.map((t) => {
          const cnt = branchCounts[t.id] ?? { total: 8, unlocked: 0 };
          const hasActiveInBranch =
            (state.activeResearch &&
              ALL_BLUEPRINTS.find((b) => b.id === state.activeResearch?.blueprintId)?.typeId ===
                t.id) ||
            state.researchQueue.some(
              (q) => ALL_BLUEPRINTS.find((b) => b.id === q.blueprintId)?.typeId === t.id
            );
          return (
            <button
              key={t.id}
              onClick={() => focusSpoke(t.id)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedType === t.id
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                  : hasActiveInBranch
                  ? 'border-sky-500/50 bg-[#131C2A] text-sky-200'
                  : 'border-slate-400/15 bg-[#181C24] text-stone-300 hover:border-amber-500/40'
              }`}
            >
              {t.name}{' '}
              <span className="font-mono tabular-nums text-[10px] opacity-80">
                ({cnt.unlocked}/{cnt.total})
              </span>
            </button>
          );
        })}
      </div>

      {/* 360° Radial Constellation Canvas + Selected Blueprint Inspector */}
      <div className="grid lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 relative rounded-xl border border-amber-500/20 bg-[#080B10] overflow-hidden min-h-[560px] lg:min-h-[640px]">
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ contain: 'layout style paint' }}
            className="w-full h-[560px] lg:h-[640px] relative overflow-hidden cursor-grab active:cursor-grabbing select-none touch-none"
          >
            {/* Floating Zoom & Fit Controls */}
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-lg border border-slate-400/20 bg-[#12151C]/95 p-1 shadow-lg">
              <button
                onClick={() => stepZoom(0.14)}
                className="p-2 rounded hover:bg-[#1E2430] text-stone-200 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => stepZoom(-0.14)}
                className="p-2 rounded hover:bg-[#1E2430] text-stone-200 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={fitAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded hover:bg-[#1E2430] text-xs font-medium text-amber-300 whitespace-nowrap cursor-pointer"
                title="Fit Full 360° Constellation"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fit All</span>
              </button>
            </div>

            {/* Bottom Legend */}
            <div className="absolute bottom-3 left-3 z-20 rounded-lg border border-slate-400/15 bg-[#12151C]/90 px-3 py-1.5 text-[11px] text-stone-300 flex flex-wrap items-center gap-2.5 pointer-events-none">
              <span className="text-amber-300">Gold: Unlocked</span>
              <span>·</span>
              <span className="text-sky-300">Sky: Studying</span>
              <span>·</span>
              <span className="text-emerald-300">Emerald: Ready</span>
              <span>·</span>
              <span className="text-stone-400">
                Drag to pan · <span ref={zoomLabelRef}>{Math.round(INITIAL_SCALE * 100)}%</span>
              </span>
            </div>

            {/* GPU-Composited World Plane (mutated directly via rAF) */}
            <div
              ref={worldPlaneRef}
              data-labels-active="0"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: `${CANVAS_SIZE}px`,
                height: `${CANVAS_SIZE}px`,
                transform: `translate3d(calc(-50% + 0px), calc(-50% + 0px), 0) scale(${INITIAL_SCALE})`,
                transformOrigin: 'center center',
                willChange: 'transform',
              }}
              className="group/plane"
            >
              {/* Memoized SVG Rings, Spokes & Prerequisite Edges */}
              <ConstellationSvgLayer
                spokeLabels={spokeLabels}
                selectedType={selectedType}
                positionedNodes={positionedNodes}
                unlockedIdSet={unlockedIdSet}
                activeBpId={state.activeResearch?.blueprintId ?? null}
                queuedIdSet={queuedIdSet}
                selectedBpId={selectedBp.id}
              />

              {/* Central Master Anvil Hub */}
              <button
                onClick={fitAll}
                style={{
                  position: 'absolute',
                  left: `${CANVAS_HALF}px`,
                  top: `${CANVAS_HALF}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="w-40 h-40 rounded-full border-2 border-amber-400/75 bg-[#12151C] flex flex-col items-center justify-center text-center p-3 cursor-pointer hover:border-amber-300"
              >
                <Anvil className="w-7 h-7 text-amber-400 mb-1" />
                <div className="font-mono text-xs font-bold text-fuchsia-300 tabular-nums">
                  {state.xp.researchPoints} SP
                </div>
                <div className="font-mono text-[11px] text-stone-200 tabular-nums">
                  {state.unlockedBlueprintIds.length}/{ALL_BLUEPRINTS.length} Unlocked
                </div>
                <div className="text-[10px] text-sky-300 truncate max-w-[125px] mt-0.5">
                  {state.activeResearch
                    ? `${activePct}% · ${state.activeResearch.name}`
                    : `Queue ${state.researchQueue.length}/${maxResearchQueueSlots}`}
                </div>
              </button>

              {/* Outer Spoke Labels */}
              {spokeLabels.map((spoke) => {
                const isFocused = spoke.typeId === selectedType;
                return (
                  <button
                    key={`lbl_${spoke.typeId}`}
                    onClick={() => focusSpoke(spoke.typeId)}
                    style={{
                      position: 'absolute',
                      left: `${CANVAS_HALF + spoke.x}px`,
                      top: `${CANVAS_HALF + spoke.y}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`px-3 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      isFocused
                        ? 'border-amber-400 bg-amber-500 text-[#0B0D11]'
                        : 'border-slate-400/20 bg-[#12151C]/90 text-stone-200 hover:border-amber-400/60'
                    }`}
                  >
                    {spoke.name}
                  </button>
                );
              })}

              {/* All Blueprint Nodes Around 360° */}
              {positionedNodes.map(({ bp, x, y }) => {
                const st = statusByBpId.get(bp.id)!;
                const isSelected = bp.id === selectedBp.id;
                const isMatched = matchedIds ? matchedIds.has(bp.id) : false;
                const isDimmed = Boolean(matchedIds && !isMatched);

                return (
                  <BlueprintTechNode
                    key={bp.id}
                    bp={bp}
                    x={x}
                    y={y}
                    isUnlocked={st.isUnlocked}
                    isActiveOrQueued={st.isActive || st.isQueued}
                    prereqMet={st.prereqMet}
                    isSelected={isSelected}
                    isMatched={isMatched}
                    isDimmed={isDimmed}
                    onSelect={handleSelectNode}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Selected Tech Node Inspector */}
        <aside className="lg:col-span-4 rounded-xl border border-amber-500/25 bg-[#12151C] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start gap-3.5">
              <EquipmentSvg
                typeId={selectedBp.typeId}
                name={selectedBp.name}
                silhouette={selectedBp.silhouette}
                tier={selectedBp.tier}
                className="w-16 h-16 shrink-0"
              />
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-mono text-amber-400">
                  {selectedBp.tier} · {selectedBp.typeName} · {selectedBp.archetypeDifficultyBand}
                </div>
                <h4 className="font-display text-lg font-bold text-[#F3EFE6] leading-snug">
                  {selectedBp.name}
                </h4>
                <div className="text-xs text-stone-400">
                  Max Quality:{' '}
                  <span className="text-amber-200 font-semibold">
                    {selectedBp.maxQualityClass === 'Mysterious'
                      ? 'Mythic'
                      : selectedBp.exceptionalQualityClass
                      ? `${selectedBp.maxQualityClass} (${selectedBp.exceptionalQualityClass} roll)`
                      : selectedBp.maxQualityClass}
                  </span>
                  {selectedBp.setId && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="text-purple-300">Set Piece</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">{selectedBp.lore}</p>
            <div className="rounded-lg border border-sky-500/25 bg-[#161D28] px-3 py-2 text-xs text-sky-200">
              {selectedBp.mechanicalNotes}
            </div>

            <div className="rounded-lg border border-slate-400/15 bg-[#0B0D11] p-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-400">{selectedBp.primaryStatLabel} Band</span>
                <span className="font-mono tabular-nums text-stone-100">
                  {selectedBp.basePowerMin}–{selectedBp.basePowerMax}{' '}
                  <span className="text-amber-300">(Cap {selectedBp.statCeilings.primaryStatMax})</span>
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-400 shrink-0">Forge Slots</span>
                <span className="font-mono text-right text-stone-200">
                  {selectedBp.slotSpecs
                    .map((s) => `${getSlotSocketBadge(s.kind).replace(' Slot', '')} ${s.quantity}`)
                    .join(' · ')}
                </span>
              </div>
              {selectedBp.slotSpecs.some((s) => isSpecializedSocket(s.kind)) && (
                <div className="text-emerald-300 font-mono text-[11px]">
                  Specialized Monster/Gem/Runic Sockets Unlocked
                </div>
              )}
            </div>

            {!selectedBp.isStarter && (
              <div className="space-y-2 text-xs">
                <div className="text-stone-400 font-medium">Research Prerequisites &amp; Cost</div>
                <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums text-[11px]">
                  <div
                    className={`px-2 py-1.5 rounded border ${
                      selectedStatus.prereqStatus.mainXpOk
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    Main Lv {selectedStatus.prereqStatus.currentMainXp}/
                    {selectedStatus.prereqStatus.requiredMainXp}
                  </div>
                  <div
                    className={`px-2 py-1.5 rounded border ${
                      selectedStatus.prereqStatus.typeXpOk
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    Type Lv {selectedStatus.prereqStatus.currentTypeXp}/
                    {selectedStatus.prereqStatus.requiredTypeXp}
                  </div>
                  <div
                    className={`px-2 py-1.5 rounded border col-span-2 ${
                      state.xp.researchPoints >= selectedStatus.spCost
                        ? 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    Skill Points: {selectedStatus.spCost} SP (Have {state.xp.researchPoints} SP)
                  </div>
                  <div
                    className={`px-2 py-1.5 rounded border col-span-2 flex items-center justify-between gap-2 ${
                      state.gold >= selectedStatus.goldCost
                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    <span>
                      Gold: {selectedStatus.goldCost.toLocaleString()}g
                      {selectedStatus.goldCost !== selectedStatus.baseGoldCost && (
                        <span className="text-stone-500 line-through ml-1.5">
                          {selectedStatus.baseGoldCost.toLocaleString()}g
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      ×1.22^{selectedStatus.completedCount}
                    </span>
                  </div>
                  <div className="px-2 py-1.5 rounded border border-sky-500/30 bg-sky-500/10 text-sky-300 col-span-2 flex items-center justify-between gap-2">
                    <span>
                      Effort: {selectedStatus.effEffort.toLocaleString()} pts (~
                      {selectedStatus.estDays}d @ {dailyResearchEffortPerDay}/d)
                    </span>
                    {selectedStatus.completedCount > 0 && (
                      <span className="text-[10px] text-stone-400">
                        +{selectedStatus.completedCount * 18}%
                      </span>
                    )}
                  </div>
                </div>

                {prereqBlueprint && (
                  <button
                    onClick={() => focusNode(prereqBlueprint)}
                    className={`w-full text-left px-2.5 py-1.5 rounded border text-[11px] font-mono cursor-pointer ${
                      selectedStatus.prereqStatus.prereqUnlocked
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    Parent: {prereqBlueprint.name}{' '}
                    {selectedStatus.prereqStatus.prereqUnlocked ? '✓' : '(Locked — Click to jump)'}
                  </button>
                )}

                {prereqBlueprint && selectedStatus.prereqStatus.requiredParentQuality && (
                  <div
                    className={`px-2.5 py-1.5 rounded border text-[11px] font-mono ${
                      selectedStatus.prereqStatus.parentQualityMet
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    Forge Parent at {selectedStatus.prereqStatus.requiredParentQuality}+{' '}
                    {selectedStatus.prereqStatus.parentQualityMet ? '✓' : '(Pending)'}
                  </div>
                )}

                {childBlueprints.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {childBlueprints.map((ch) => (
                      <button
                        key={ch.id}
                        onClick={() => focusNode(ch)}
                        className="px-2 py-1 rounded bg-[#181C24] border border-sky-500/30 text-[11px] text-sky-300 hover:border-sky-400 cursor-pointer"
                      >
                        Unlocks: {ch.name} →
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-400/15">
            {selectedStatus.isUnlocked ? (
              onSendToForge && (
                <button
                  onClick={() => onSendToForge(selectedBp)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-bold cursor-pointer"
                >
                  <Hammer className="w-4 h-4" />
                  <span>Send to Forge</span>
                </button>
              )
            ) : selectedStatus.isActive || selectedStatus.isQueued ? (
              <button
                onClick={() => {
                  cancelResearch(selectedBp.id);
                  setFeedback(`Cancelled research on ${selectedBp.name}.`);
                }}
                className="w-full px-4 py-2.5 min-h-[42px] rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-200 text-xs font-semibold cursor-pointer"
              >
                Cancel Study
              </button>
            ) : (
              <button
                disabled={
                  !selectedStatus.prereqMet ||
                  queueFull ||
                  state.gold < selectedStatus.goldCost ||
                  state.xp.researchPoints < selectedStatus.spCost
                }
                onClick={() => {
                  const res = startResearch(selectedBp.id);
                  setFeedback(res.message);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#0B0D11] text-xs font-bold cursor-pointer"
              >
                <FlaskConical className="w-4 h-4" />
                <span>
                  {!selectedStatus.prereqMet
                    ? 'Prerequisites Unmet'
                    : queueFull
                    ? `Queue Full (${state.researchQueue.length}/${maxResearchQueueSlots})`
                    : state.activeResearch
                    ? `Queue (${selectedStatus.goldCost.toLocaleString()}g + ${selectedStatus.spCost} SP · ~${selectedStatus.estDays}d)`
                    : `Research (${selectedStatus.goldCost.toLocaleString()}g + ${selectedStatus.spCost} SP · ~${selectedStatus.estDays}d)`}
                </span>
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
