import { useMemo, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Anvil,
  Award,
  BookOpen,
  Check,
  Clock,
  Coins,
  Compass,
  Crown,
  Droplets,
  Eye,
  Feather,
  Flame,
  Gavel,
  Gem,
  Hammer,
  HeartPulse,
  Layers,
  Lock,
  Maximize2,
  Package,
  Pickaxe,
  RotateCcw,
  Scale,
  ScrollText,
  Search,
  Shield,
  Sparkles,
  Star,
  Sword,
  Thermometer,
  TrendingUp,
  Wallet,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import {
  getSkillResetGoldCost,
  isSkillNodeUnlocked,
  SKILL_BRANCH_BY_ID,
  SKILL_BRANCHES,
  SKILL_NODE_BY_ID,
  SKILL_TREE_NODES,
  TOTAL_SKILL_TREE_SP,
  type SkillBranchId,
  type SkillNodeSpec,
} from '../data/skillsTree';

interface SkillsTechTreeProps {
  onClose?: () => void;
}

const CANVAS_HALF = 1120;
const CANVAS_SIZE = CANVAS_HALF * 2;
const RING_RADII = [168, 272, 386, 500, 618, 734, 850, 970];

const ICON_MAP: Record<string, LucideIcon> = {
  flame: Flame,
  hammer: Hammer,
  shield: Shield,
  sword: Sword,
  droplet: Droplets,
  thermometer: Thermometer,
  eye: Eye,
  feather: Feather,
  anvil: Anvil,
  sparkles: Sparkles,
  scale: Scale,
  gem: Gem,
  crown: Crown,
  coins: Coins,
  wallet: Wallet,
  star: Star,
  package: Package,
  award: Award,
  trending: TrendingUp,
  gavel: Gavel,
  scroll: ScrollText,
  clock: Clock,
  book: BookOpen,
  compass: Compass,
  layers: Layers,
  wind: Wind,
  heart: HeartPulse,
  pickaxe: Pickaxe,
};

function describePieSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
): string {
  const sRad = (startDeg * Math.PI) / 180;
  const eRad = (endDeg * Math.PI) / 180;
  const x1 = cx + Math.cos(sRad) * outerR;
  const y1 = cy + Math.sin(sRad) * outerR;
  const x2 = cx + Math.cos(eRad) * outerR;
  const y2 = cy + Math.sin(eRad) * outerR;
  const x3 = cx + Math.cos(eRad) * innerR;
  const y3 = cy + Math.sin(eRad) * innerR;
  const x4 = cx + Math.cos(sRad) * innerR;
  const y4 = cy + Math.sin(sRad) * innerR;
  return `M ${x1} ${y1} A ${outerR} ${outerR} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${innerR} ${innerR} 0 0 0 ${x4} ${y4} Z`;
}

export function SkillsTechTree({ onClose }: SkillsTechTreeProps) {
  const {
    state,
    skillBonuses,
    skillTreeSpentSp,
    allocateSkillPoint,
    resetPlayerSkills,
  } = useGameState();

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const [scale, setScale] = useState<number>(0.42);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string>(SKILL_TREE_NODES[0].id);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const ranks = state.playerSkillRanks;
  const availableSp = state.xp.researchPoints;
  const resetGoldCost = getSkillResetGoldCost(skillTreeSpentSp);

  const selectedNode: SkillNodeSpec =
    SKILL_NODE_BY_ID[selectedNodeId] ?? SKILL_TREE_NODES[0];
  const selectedBranch = SKILL_BRANCH_BY_ID[selectedNode.branchId];
  const selectedRank = Math.max(0, Math.floor(ranks[selectedNode.id] ?? 0));
  const selectedUnlocked = isSkillNodeUnlocked(selectedNode, ranks);
  const selectedMaxed = selectedRank >= selectedNode.maxRank;

  const branchSpent = useMemo(() => {
    const out: Record<SkillBranchId, { spent: number; total: number; nodesActive: number; nodesTotal: number }> = {
      forging: { spent: 0, total: 0, nodesActive: 0, nodesTotal: 0 },
      commerce: { spent: 0, total: 0, nodesActive: 0, nodesTotal: 0 },
      research: { spent: 0, total: 0, nodesActive: 0, nodesTotal: 0 },
      expedition: { spent: 0, total: 0, nodesActive: 0, nodesTotal: 0 },
    };
    for (const node of SKILL_TREE_NODES) {
      const r = Math.min(node.maxRank, Math.max(0, Math.floor(ranks[node.id] ?? 0)));
      out[node.branchId].spent += r * node.costPerRank;
      out[node.branchId].total += node.maxRank * node.costPerRank;
      out[node.branchId].nodesTotal += 1;
      if (r > 0) out[node.branchId].nodesActive += 1;
    }
    return out;
  }, [ranks]);

  const matchedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const set = new Set<string>();
    for (const n of SKILL_TREE_NODES) {
      const br = SKILL_BRANCH_BY_ID[n.branchId];
      if (
        n.name.toLowerCase().includes(q) ||
        n.effectSummary.toLowerCase().includes(q) ||
        n.shortTag.toLowerCase().includes(q) ||
        br.name.toLowerCase().includes(q)
      ) {
        set.add(n.id);
      }
    }
    return set;
  }, [searchQuery]);

  const edges = useMemo(() => {
    const list: Array<{
      key: string;
      from: SkillNodeSpec;
      to: SkillNodeSpec;
      branchId: SkillBranchId;
      isLit: boolean;
      isReady: boolean;
    }> = [];
    for (const node of SKILL_TREE_NODES) {
      for (const pid of node.parentIds) {
        const parent = SKILL_NODE_BY_ID[pid];
        if (!parent) continue;
        const pRank = ranks[parent.id] ?? 0;
        const cRank = ranks[node.id] ?? 0;
        list.push({
          key: `${parent.id}__${node.id}`,
          from: parent,
          to: node,
          branchId: node.branchId,
          isLit: pRank > 0 && cRank > 0,
          isReady: pRank > 0 && cRank === 0,
        });
      }
    }
    return list;
  }, [ranks]);

  const centerOnCoords = (worldX: number, worldY: number, targetScale = 0.78) => {
    setScale(targetScale);
    setPan({ x: -worldX * targetScale, y: -worldY * targetScale });
  };

  const focusBranch = (branchId: SkillBranchId) => {
    const br = SKILL_BRANCH_BY_ID[branchId];
    const dist = 540;
    const wx = Math.cos(br.baseAngleRad) * dist;
    const wy = Math.sin(br.baseAngleRad) * dist;
    centerOnCoords(wx, wy, 0.58);
    const first = SKILL_TREE_NODES.find((n) => n.branchId === branchId && n.ring === 1);
    if (first) setSelectedNodeId(first.id);
  };

  const fitAll = () => {
    const el = viewportRef.current;
    if (!el) {
      setScale(0.38);
      setPan({ x: 0, y: 0 });
      return;
    }
    const minDim = Math.min(el.clientWidth, el.clientHeight);
    const nextScale = Math.max(0.32, Math.min(0.62, (minDim - 32) / 2100));
    setScale(Number(nextScale.toFixed(2)));
    setPan({ x: 0, y: 0 });
  };

  const handleWheel: React.WheelEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setScale((prev) => {
      const next = Math.max(0.3, Math.min(1.85, Number((prev * factor).toFixed(3))));
      return next;
    });
  };

  const handlePointerDown: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    setPan({ x: dragRef.current.originX + dx, y: dragRef.current.originY + dy });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleUpgrade = (nodeId: string) => {
    const res = allocateSkillPoint(nodeId);
    setFeedback({ ok: res.ok, text: res.message });
    setConfirmReset(false);
  };

  const handleConfirmReset = () => {
    const res = resetPlayerSkills(false);
    setFeedback({ ok: res.ok, text: res.message });
    setConfirmReset(false);
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls Bar */}
      <div className="rounded-xl border border-amber-500/25 bg-[#12151C] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400">
            <span className="font-semibold text-amber-400">Blacksmith Mastery Constellation</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{SKILL_TREE_NODES.length} Skill Nodes</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-fuchsia-300 font-semibold">
              {availableSp} SP Available
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-stone-200">
              {skillTreeSpentSp} / {TOTAL_SKILL_TREE_SP} SP Invested
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F3EFE6]">
            Player Skill Tree
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find skill or bonus..."
              className="pl-8 pr-3 py-1.5 min-h-[38px] w-48 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <button
            onClick={() => setShowLabels((v) => !v)}
            className={`px-3 py-1.5 min-h-[38px] rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showLabels
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-slate-400/20 bg-[#0B0D11] text-stone-300 hover:text-white'
            }`}
          >
            {showLabels ? 'Hide Names' : 'Show Names'}
          </button>

          {!confirmReset ? (
            <button
              disabled={skillTreeSpentSp === 0}
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 text-xs font-semibold text-rose-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                Reset Skills ({skillTreeSpentSp > 0 ? `${resetGoldCost.toLocaleString()}g` : '0g'})
              </span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-[#1F1216] px-2.5 py-1 min-h-[38px]">
              <span className="text-[11px] text-rose-200 font-mono tabular-nums whitespace-nowrap">
                Refund {skillTreeSpentSp} SP for {resetGoldCost.toLocaleString()}g? (Blueprints stay unlocked)
              </span>
              <button
                disabled={state.gold < resetGoldCost}
                onClick={handleConfirmReset}
                className="px-2.5 py-1 rounded bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-[#0B0D11] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {state.gold < resetGoldCost ? 'Low Gold' : 'Confirm'}
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 rounded bg-[#181C24] text-stone-300 hover:text-white text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] rounded-lg bg-[#181C24] border border-slate-400/25 hover:border-amber-500/50 text-xs font-semibold text-stone-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Branch Focus Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {SKILL_BRANCHES.map((branch) => {
          const stat = branchSpent[branch.id];
          const active = selectedNode.branchId === branch.id;
          return (
            <button
              key={branch.id}
              onClick={() => focusBranch(branch.id)}
              className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#181C24] border-amber-500/50'
                  : 'bg-[#12151C] border-slate-400/15 hover:border-slate-400/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: branch.accentHex }}>
                  {branch.roman}. {branch.name}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-stone-300">
                  {stat.spent}/{stat.total} SP
                </span>
              </div>
              <div className="text-[11px] text-stone-400 truncate mt-0.5">{branch.subtitle}</div>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3.5 py-2 text-xs flex items-center justify-between gap-3 ${
            feedback.ok
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            onClick={() => setFeedback(null)}
            className="text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Constellation Canvas + Right Inspector / Bonuses */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Pan & Zoom Radial Canvas */}
        <div className="lg:col-span-8 relative rounded-xl border border-amber-500/20 bg-[#080A0F] overflow-hidden min-h-[600px] lg:min-h-[680px]">
          <div
            ref={viewportRef}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="w-full h-[600px] lg:h-[680px] relative overflow-hidden cursor-grab active:cursor-grabbing select-none"
          >
            {/* Floating Zoom Controls */}
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-lg border border-slate-400/20 bg-[#12151C]/95 p-1 shadow-lg">
              <button
                onClick={() => setScale((s) => Math.min(1.85, Number((s + 0.14).toFixed(2))))}
                className="p-2 rounded hover:bg-[#1E2430] text-stone-200 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setScale((s) => Math.max(0.3, Number((s - 0.14).toFixed(2))))}
                className="p-2 rounded hover:bg-[#1E2430] text-stone-200 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={fitAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded hover:bg-[#1E2430] text-xs font-medium text-amber-300 whitespace-nowrap cursor-pointer"
                title="Fit Full Constellation"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fit All</span>
              </button>
            </div>

            <div className="absolute bottom-3 left-3 z-20 rounded-lg border border-slate-400/15 bg-[#12151C]/90 px-3 py-1.5 text-[11px] text-stone-400 pointer-events-none">
              Drag to pan · Scroll to zoom · {Math.round(scale * 100)}%
            </div>

            {/* Transformed World Plane */}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: `${CANVAS_SIZE}px`,
                height: `${CANVAS_SIZE}px`,
                transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${scale})`,
                transformOrigin: 'center center',
              }}
            >
              {/* Radial Background SVG: Pie Sectors, Concentric Rings & Node Connectors */}
              <svg
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                viewBox={`-${CANVAS_HALF} -${CANVAS_HALF} ${CANVAS_SIZE} ${CANVAS_SIZE}`}
                className="absolute inset-0 pointer-events-none"
              >
                {/* 4 Radial Sector Wedges */}
                {SKILL_BRANCHES.map((branch) => (
                  <path
                    key={branch.id}
                    d={describePieSector(0, 0, 96, 1060, branch.sectorStartDeg, branch.sectorEndDeg)}
                    fill={branch.glowRgba}
                    stroke={branch.accentHex}
                    strokeOpacity={0.18}
                    strokeWidth={1.5}
                  />
                ))}

                {/* Concentric Ring Guides */}
                {RING_RADII.map((r) => (
                  <circle
                    key={r}
                    cx={0}
                    cy={0}
                    r={r}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.14)"
                    strokeWidth={1.2}
                    strokeDasharray={r === 618 || r === 970 ? '6 6' : undefined}
                  />
                ))}

                {/* Central Hub Links to Ring 1 Roots */}
                {SKILL_TREE_NODES.filter((n) => n.ring === 1).map((root) => {
                  const br = SKILL_BRANCH_BY_ID[root.branchId];
                  const invested = (ranks[root.id] ?? 0) > 0;
                  return (
                    <line
                      key={`hub_${root.id}`}
                      x1={0}
                      y1={0}
                      x2={root.x}
                      y2={root.y}
                      stroke={br.accentHex}
                      strokeWidth={invested ? 4.5 : 2.5}
                      strokeOpacity={invested ? 0.9 : 0.45}
                    />
                  );
                })}

                {/* Parent -> Child Edge Connectors */}
                {edges.map((edge) => {
                  const br = SKILL_BRANCH_BY_ID[edge.branchId];
                  const strokeColor = edge.isLit
                    ? br.accentHex
                    : edge.isReady
                    ? br.accentHex
                    : '#475569';
                  return (
                    <line
                      key={edge.key}
                      x1={edge.from.x}
                      y1={edge.from.y}
                      x2={edge.to.x}
                      y2={edge.to.y}
                      stroke={strokeColor}
                      strokeWidth={edge.isLit ? 4 : edge.isReady ? 2.6 : 1.8}
                      strokeOpacity={edge.isLit ? 0.92 : edge.isReady ? 0.55 : 0.28}
                      strokeDasharray={!edge.isLit && !edge.isReady ? '5 5' : undefined}
                    />
                  );
                })}
              </svg>

              {/* Central Ember & Anvil Hub */}
              <button
                onClick={fitAll}
                style={{
                  position: 'absolute',
                  left: `${CANVAS_HALF}px`,
                  top: `${CANVAS_HALF}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="w-36 h-36 rounded-full border-2 border-amber-400/70 bg-[#12151C] shadow-[0_0_45px_rgba(245,158,11,0.25)] flex flex-col items-center justify-center text-center p-3 cursor-pointer hover:border-amber-300 transition-colors"
              >
                <Anvil className="w-7 h-7 text-amber-400 mb-1" />
                <div className="font-mono text-sm font-bold text-fuchsia-300 tabular-nums">
                  {availableSp} SP
                </div>
                <div className="font-mono text-[11px] text-stone-300 tabular-nums">
                  {skillTreeSpentSp}/{TOTAL_SKILL_TREE_SP}
                </div>
                <div className="text-[10px] text-amber-300/80 font-mono">Lv {state.xp.mainXp}</div>
              </button>

              {/* 88 Skill Nodes */}
              {SKILL_TREE_NODES.map((node) => {
                const br = SKILL_BRANCH_BY_ID[node.branchId];
                const rank = Math.min(node.maxRank, Math.max(0, Math.floor(ranks[node.id] ?? 0)));
                const unlocked = isSkillNodeUnlocked(node, ranks);
                const maxed = rank >= node.maxRank;
                const invested = rank > 0;
                const isSelected = node.id === selectedNode.id;
                const isMatched = matchedIds ? matchedIds.has(node.id) : false;
                const isDimmed = Boolean(matchedIds && !isMatched);
                const IconComp = ICON_MAP[node.iconKey] ?? Sparkles;

                const sizeClass =
                  node.tierKind === 'keystone'
                    ? 'w-20 h-20 rounded-2xl'
                    : node.tierKind === 'major'
                    ? 'w-16 h-16 rounded-xl'
                    : 'w-13 h-13 rounded-full';

                const iconSize =
                  node.tierKind === 'keystone'
                    ? 'w-7 h-7'
                    : node.tierKind === 'major'
                    ? 'w-6 h-6'
                    : 'w-5 h-5';

                return (
                  <div
                    key={node.id}
                    style={{
                      position: 'absolute',
                      left: `${CANVAS_HALF + node.x}px`,
                      top: `${CANVAS_HALF + node.y}px`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`flex flex-col items-center ${isDimmed ? 'opacity-25' : 'opacity-100'}`}
                  >
                    <button
                      onClick={() => setSelectedNodeId(node.id)}
                      onDoubleClick={() => {
                        setSelectedNodeId(node.id);
                        handleUpgrade(node.id);
                      }}
                      style={{
                        borderColor: isSelected
                          ? '#FDE68A'
                          : invested
                          ? br.accentHex
                          : unlocked
                          ? br.accentHex
                          : '#334155',
                        boxShadow: invested
                          ? `0 0 20px ${br.glowRgba}`
                          : isMatched
                          ? '0 0 18px rgba(245, 158, 11, 0.55)'
                          : undefined,
                      }}
                      className={`${sizeClass} border-2 flex flex-col items-center justify-center relative transition-transform cursor-pointer hover:scale-105 ${
                        maxed
                          ? 'bg-[#1D241F]'
                          : invested
                          ? 'bg-[#171D28]'
                          : unlocked
                          ? 'bg-[#121620]'
                          : 'bg-[#0C0E14] opacity-75'
                      } ${isSelected ? 'ring-2 ring-amber-300/70 scale-110' : ''}`}
                    >
                      <IconComp
                        className={iconSize}
                        style={{
                          color: invested || unlocked ? br.accentHex : '#64748B',
                        }}
                      />
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums leading-none mt-0.5 ${
                          maxed
                            ? 'text-emerald-300'
                            : invested
                            ? 'text-stone-100'
                            : unlocked
                            ? 'text-stone-300'
                            : 'text-stone-500'
                        }`}
                      >
                        {rank}/{node.maxRank}
                      </span>
                    </button>

                    {showLabels && (
                      <div className="mt-1 px-1.5 py-0.5 rounded bg-[#080A0F]/90 border border-slate-500/20 text-[11px] font-medium text-stone-200 whitespace-nowrap pointer-events-none">
                        {node.name}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Selected Skill Inspector + Live Bonuses */}
        <aside className="lg:col-span-4 flex flex-col gap-4">
          {/* Selected Node Card */}
          <div className="rounded-xl border border-amber-500/25 bg-[#12151C] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-mono">
                  <span style={{ color: selectedBranch.accentHex }}>
                    {selectedBranch.roman}. {selectedBranch.name}
                  </span>
                  <span className="text-stone-500">·</span>
                  <span className="capitalize text-stone-400">{selectedNode.tierKind}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
                  {selectedNode.name}
                </h3>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-sm font-bold text-amber-300">
                  Rank {selectedRank}/{selectedNode.maxRank}
                </div>
                <div className="text-[11px] text-fuchsia-300">{selectedNode.costPerRank} SP / rank</div>
              </div>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">{selectedNode.description}</p>

            <div className="rounded-lg border border-slate-400/15 bg-[#0B0D11] p-3 space-y-1">
              <div className="text-[11px] text-stone-400">Effect</div>
              <div className="text-xs font-semibold text-emerald-300">
                {selectedNode.effectSummary}
              </div>
            </div>

            {selectedNode.parentIds.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-stone-400">
                  Connected Prerequisites (unlock any 1):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.parentIds.map((pid) => {
                    const parent = SKILL_NODE_BY_ID[pid];
                    if (!parent) return null;
                    const met = (ranks[parent.id] ?? 0) >= 1;
                    return (
                      <button
                        key={pid}
                        onClick={() => {
                          setSelectedNodeId(parent.id);
                          centerOnCoords(parent.x, parent.y, Math.max(0.65, scale));
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                          met
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-slate-500/25 bg-[#0B0D11] text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {met ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        <span>{parent.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              disabled={selectedMaxed || !selectedUnlocked || availableSp < selectedNode.costPerRank}
              onClick={() => handleUpgrade(selectedNode.id)}
              className="w-full py-2.5 px-4 min-h-[42px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-[#0B0D11] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
            >
              {selectedMaxed
                ? 'Mastered (Max Rank)'
                : !selectedUnlocked
                ? 'Unlock Connected Parent First'
                : availableSp < selectedNode.costPerRank
                ? `Need ${selectedNode.costPerRank} SP (Have ${availableSp} SP)`
                : `Upgrade Rank ${selectedRank + 1}/${selectedNode.maxRank} (-${selectedNode.costPerRank} SP)`}
            </button>
          </div>

          {/* Live Aggregated Bonuses Panel */}
          <div className="rounded-xl border border-slate-400/20 bg-[#12151C] p-5 space-y-4 flex-1 overflow-y-auto max-h-[420px]">
            <div className="flex items-center justify-between border-b border-slate-400/15 pb-2">
              <h4 className="font-display text-base font-bold text-[#F3EFE6]">
                Active Blacksmith Bonuses
              </h4>
              <span className="font-mono text-[11px] tabular-nums text-stone-400">
                {skillTreeSpentSp} SP Active
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <BonusGroup
                title="I. Anvil & Temper"
                color="#F59E0B"
                rows={[
                  ['Heat Tolerance', `+${skillBonuses.heatToleranceBonus}°`],
                  ['Slag Risk Reduction', `-${skillBonuses.slagRiskReductionPct}%`],
                  ['Craft Time Reduction', `-${skillBonuses.craftTimeReductionPct}%`],
                  ['Forge Power', `+${skillBonuses.forgePowerPct}%`],
                  ['Execution / Appraisal', `+${skillBonuses.executionBonusPct}% / +${skillBonuses.appraisalPrecisionBonus}`],
                  ['Rare / Epic+ / Leg Odds', `+${skillBonuses.rareQualityWeightPct}% / +${skillBonuses.epicPlusWeightPct}% / +${skillBonuses.legendaryChanceBoostPct}%`],
                  ['Weight / Durability', `-${skillBonuses.weightReductionPct}% / +${skillBonuses.durabilityBonusPct}%`],
                ]}
              />

              <BonusGroup
                title="II. Commerce & Guildcraft"
                color="#10B981"
                rows={[
                  ['Customer Offer Gold', `+${skillBonuses.offerGoldPct}%`],
                  ['Grand Auction Value', `+${skillBonuses.auctionValuePct}%`],
                  ['Commission Gold / XP', `+${skillBonuses.commissionBonusGoldPct}% / +${skillBonuses.commissionBonusXpPct}%`],
                  ['Wage / Upkeep Savings', `-${skillBonuses.wageSavingsPct}% / -${skillBonuses.upkeepSavingsPct}%`],
                  ['Store Material Discount', `-${skillBonuses.shopMaterialDiscountPct}%`],
                  ['Fame / Guild Rep', `+${skillBonuses.fameGainPct}% / +${skillBonuses.guildRepBonusPct}%`],
                  ['Merchant / Pedestal Luck', `+${skillBonuses.merchantPassivePct}% / +${skillBonuses.pedestalFameLuckBonus}`],
                ]}
              />

              <BonusGroup
                title="III. Scholar & Drafting"
                color="#38BDF8"
                rows={[
                  ['Research Effort', `+${skillBonuses.researchEffortPct}%`],
                  ['Research Duration', `-${skillBonuses.researchDurationReductionPct}%`],
                  ['Desk Synergy Multiplier', `+${skillBonuses.draftingSynergyMultPct}%`],
                  ['Research Gold / SP Off', `-${skillBonuses.researchGoldDiscountPct}% / -${skillBonuses.researchSpDiscountPct}%`],
                  ['Research Queue Slots', `${1 + skillBonuses.researchQueueBonus} Slots`],
                  ['All Blacksmith XP Gain', `+${skillBonuses.xpGainPct}%`],
                ]}
              />

              <BonusGroup
                title="IV. Expedition & Vanguard"
                color="#F43F5E"
                rows={[
                  ['Gather Yield / Rare Drops', `+${skillBonuses.gatherYieldPct}% / +${skillBonuses.rareDropChancePct}%`],
                  ['Travel Speed / Supply Burn', `+${skillBonuses.expeditionSpeedPct}% / -${skillBonuses.supplyBurnReductionPct}%`],
                  ['Hazard Resist / Injury Off', `+${skillBonuses.hazardResistPct}% / -${skillBonuses.injuryRiskReductionPct}%`],
                  ['Gear Durability Keep', `+${skillBonuses.gearDurabilityPreservationPct}%`],
                  ['Material Purity Shift', `+${skillBonuses.purityShiftBonus}`],
                ]}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function BonusGroup({
  title,
  color,
  rows,
}: {
  title: string;
  color: string;
  rows: Array<[string, string]>;
}) {
  return (
    <div className="space-y-1.5">
      <div className="font-semibold text-[11px]" style={{ color }}>
        {title}
      </div>
      <div className="rounded-lg border border-slate-400/10 bg-[#0B0D11] divide-y divide-slate-400/10">
        {rows.map(([label, val]) => {
          const isNonZero = !/^(?:\+0%|-\s*0%|\+0°|\+0|0%|0 \/ \+0|1 Slots|\+0% \/ \+0%|\+0% \/ \+0% \/ \+0%|-0% \/ -0%|-\s*0% \/ -\s*0%|\+0% \/ -0%)$/.test(
            val
          );
          return (
            <div key={label} className="flex items-center justify-between px-2.5 py-1.5 gap-2">
              <span className="text-stone-400">{label}</span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isNonZero ? 'text-stone-100' : 'text-stone-600'
                }`}
              >
                {val}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
