import type { MutableRefObject, PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  Backpack,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  FastForward,
  Flame,
  FlaskConical,
  Gamepad2,
  Hand,
  Layers,
  Loader2,
  MousePointerClick,
  Move,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { DictionaryIcon } from '../../components/DictionaryIcon';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import type {
  RenderPerfStats,
  ShopInteractableId,
  ShopInteractableInfo,
} from '../../components/FirstPersonShop3D';
import {
  formatShopClock,
  useGameState,
  type VaultGearItem,
} from '../../context/GameStateContext';
import { useGlobalSettings } from '../../context/SettingsContext';
import type { GeneratedNpc } from '../../data/npcParts';
import type { EquipmentTypeId } from '../../types/wiki';
import { formatCraftDuration } from '../../utils/forgeSimulator';
import { getMainXpRequiredForNextLevel } from '../../utils/progressionXp';

interface ShopHudOverlayProps {
  gold: number;
  fame: number;
  day: number;
  totalOwnedMaterialCount: number;
  anyModalOpen: boolean;
  hoveredInfo: ShopInteractableInfo | null;
  heldGear: VaultGearItem | null;
  moveMode: boolean;
  selectedMoveTarget: { id: string; isCore: boolean } | null;
  hasFurnaceStatus: boolean;
  settingsOpen: boolean;
  telemetryOpen: boolean;
  perfStats: RenderPerfStats | null;
  liveFps: number;
  showTouchPad: boolean;
  sprintLocked: boolean;
  pointerLockWanted: boolean;
  pointerLocked: boolean;
  knobOffset: { x: number; y: number };
  relockRef: MutableRefObject<(() => void) | null>;
  jumpRequestRef: MutableRefObject<boolean>;
  furnaceOverlayRef: MutableRefObject<HTMLDivElement | null>;
  furnaceFallbackRef: MutableRefObject<HTMLDivElement | null>;
  setCounterOpen: (open: boolean) => void;
  setLedgerOpen: (open: boolean) => void;
  setStoreTab: (tab: 'materials' | 'gear' | 'satchel') => void;
  setOutsideStoreOpen: (open: boolean) => void;
  setResearchFocusTypeId: (typeId: EquipmentTypeId) => void;
  setResearchModalOpen: (open: boolean) => void;
  setSkillTreeOpen: (open: boolean) => void;
  setMoveMode: (fn: (prev: boolean) => boolean) => void;
  setSelectedMoveTarget: (target: { id: string; isCore: boolean } | null) => void;
  setFurnitureFeedback: (msg: string | null) => void;
  setFurnitureShopOpen: (open: boolean) => void;
  setRecruitFeedback: (msg: string | null) => void;
  setRecruitShopOpen: (open: boolean) => void;
  setTravelFeedback: (msg: string | null) => void;
  setBiomeTravelOpen: (open: boolean) => void;
  setTelemetryOpen: (fn: (prev: boolean) => boolean) => void;
  setDictionaryOpen: (open: boolean) => void;
  setSettingsOpen: (fn: (prev: boolean) => boolean) => void;
  setShowTouchPad: (fn: (prev: boolean) => boolean) => void;
  setPointerLockWanted: (fn: (prev: boolean) => boolean) => void;
  setSprintLocked: (fn: (prev: boolean) => boolean) => void;
  setResetNonce: (fn: (prev: number) => number) => void;
  setPickupFeedback: (msg: string | null) => void;
  setPickupModalOpen: (open: boolean) => void;
  setForgeInitialTab: (tab: 'bench' | 'crucible') => void;
  setForgeOpen: (open: boolean) => void;
  setInspectedGearId: (id: string | null) => void;
  handleRotateMoveTarget: () => void;
  handleHoldStandGear: (gearId: string) => void;
  handleStationInteract: (id: ShopInteractableId, townNpc?: GeneratedNpc) => void;
  closeAllModalsAndRelock: () => void;
  handleStickDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  handleStickMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  handleStickUp: (e: ReactPointerEvent<HTMLDivElement>) => void;
}

export function ShopHudOverlay({
  gold,
  fame,
  day,
  totalOwnedMaterialCount,
  anyModalOpen,
  hoveredInfo,
  heldGear,
  moveMode,
  selectedMoveTarget,
  hasFurnaceStatus,
  settingsOpen,
  telemetryOpen,
  perfStats,
  liveFps,
  showTouchPad,
  sprintLocked,
  pointerLockWanted,
  pointerLocked,
  knobOffset,
  relockRef,
  jumpRequestRef,
  furnaceOverlayRef,
  furnaceFallbackRef,
  setCounterOpen,
  setLedgerOpen,
  setStoreTab,
  setOutsideStoreOpen,
  setResearchFocusTypeId,
  setResearchModalOpen,
  setSkillTreeOpen,
  setMoveMode,
  setSelectedMoveTarget,
  setFurnitureFeedback,
  setFurnitureShopOpen,
  setRecruitFeedback,
  setRecruitShopOpen,
  setTravelFeedback,
  setBiomeTravelOpen,
  setTelemetryOpen,
  setDictionaryOpen,
  setSettingsOpen,
  setShowTouchPad,
  setPointerLockWanted,
  setSprintLocked,
  setResetNonce,
  setPickupFeedback,
  setPickupModalOpen,
  setForgeInitialTab,
  setForgeOpen,
  setInspectedGearId,
  handleRotateMoveTarget,
  handleHoldStandGear,
  handleStationInteract,
  closeAllModalsAndRelock,
  handleStickDown,
  handleStickMove,
  handleStickUp,
}: ShopHudOverlayProps) {
  const {
    state,
    dailyWageTotal,
    dailyHearthUpkeep,
    setTimeSpeed,
    setTextureQuality,
    collectForgedItem,
    setHeldGear,
    dismissSmeltNotice,
    saveStatus,
    saveError,
    saveCurrentWorld,
  } = useGameState();
  const { settings, updateSettings } = useGlobalSettings();

  const activeCustomer = state.activeCustomer;
  const vaultGear = state.gearVault;
  const textureQuality = settings.npcTextureQuality;
  const lookSensitivity = settings.lookSensitivity;
  const invertY = settings.invertY;
  const castShadows = settings.castShadows;
  const showWanderingNpcs = settings.showWanderingNpcs;
  const showParticles = settings.showParticles;
  const enableBloom = settings.enableBloom;

  return (
    <>
      {/* Center Reticle Crosshair */}
      {!anyModalOpen && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div
            className={`w-3.5 h-3.5 rounded-full border-2 transition-transform ${
              hoveredInfo
                ? 'border-amber-400 scale-125 bg-amber-400/30'
                : 'border-stone-200/45 scale-100'
            }`}
          />
        </div>
      )}

      {/* Unified Non-Overlapping Top HUD Row */}
      {!anyModalOpen && (
        <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-start justify-between gap-1.5 pointer-events-none">
          {/* Left Group: Gold/Time/Customer/Ledger/Vault/TechTree/Move/Shops */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <div className="rounded-lg border border-slate-400/20 bg-[#12151C] px-2.5 min-h-[34px] flex items-center gap-2 text-[11px] shadow-lg">
              <div
                className="flex items-center gap-1.5 pr-1 border-r border-slate-400/15"
                title={`Main Level ${state.xp.mainXp} (${state.xp.mainProgress}/${getMainXpRequiredForNextLevel(state.xp.mainXp)} XP) · Skill Points Pool: ${state.xp.researchPoints} SP`}
              >
                <span className="font-mono font-bold text-sky-300 tabular-nums">
                  Lv {state.xp.mainXp}
                </span>
                <span className="hidden sm:inline-block w-10 h-1.5 rounded-full bg-[#0B0D11] overflow-hidden border border-slate-500/30">
                  <span
                    className="block h-full bg-gradient-to-r from-sky-400 to-amber-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (state.xp.mainProgress /
                            Math.max(1, getMainXpRequiredForNextLevel(state.xp.mainXp))) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </span>
                <span className="font-mono font-semibold text-fuchsia-300 tabular-nums">
                  {state.xp.researchPoints} SP
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-mono font-bold text-amber-300 tabular-nums">{gold}g</span>
              </div>
              <span className="text-stone-600">·</span>
              <div className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span className="font-mono font-semibold text-[#F3EFE6] tabular-nums">{fame}</span>
              </div>
              <span className="text-stone-600">·</span>
              <div className="font-mono text-[#F3EFE6] tabular-nums whitespace-nowrap">
                D{day} · <span className="text-amber-300">{formatShopClock(state.shopClockMinutes)}</span>
              </div>
            </div>

            {/* Time Speed Controls */}
            <div
              className="inline-flex items-center gap-0.5 rounded-lg border border-slate-400/20 bg-[#12151C] p-0.5 shadow-lg"
              title="Workshop Time Speed: Pause [P], 1× [1], 2× [2]"
            >
              {[
                { speed: 0 as const, label: 'Pause', key: 'P', icon: Pause },
                { speed: 1 as const, label: '1×', key: '1', icon: Play },
                { speed: 2 as const, label: '2×', key: '2', icon: FastForward },
              ].map((ctrl) => {
                const Icon = ctrl.icon;
                const active = state.timeSpeed === ctrl.speed;
                return (
                  <button
                    key={ctrl.speed}
                    onClick={() => setTimeSpeed(ctrl.speed)}
                    className={`inline-flex items-center gap-1 px-2 min-h-[30px] rounded text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                      active
                        ? ctrl.speed === 0
                          ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                          : 'bg-amber-500 text-[#0B0D11]'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{ctrl.label}</span>
                    <span className={`text-[9px] ${active ? 'opacity-75' : 'text-stone-500'}`}>
                      [{ctrl.key}]
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setCounterOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-[#12151C] hover:border-emerald-400 px-2 min-h-[34px] text-[11px] shadow-lg cursor-pointer"
              title="Active Customer Order [C]"
            >
              <Timer className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="font-medium text-[#F3EFE6] hidden xl:inline truncate max-w-[100px]">
                {activeCustomer.npc.name}
              </span>
              <span className="font-mono text-amber-300 truncate max-w-[130px]">
                {activeCustomer.requiredQty}× {activeCustomer.blueprintName}
              </span>
              <span
                className={`font-mono tabular-nums ${
                  activeCustomer.remainingMinutes <= 12 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                ({Math.max(1, Math.ceil(activeCustomer.remainingMinutes))}m)
              </span>
              <span className="font-mono text-[9px] text-stone-400">[C]</span>
            </button>

            <button
              onClick={() => setLedgerOpen(true)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium shadow-lg cursor-pointer ${
                gold < dailyWageTotal + dailyHearthUpkeep.goldCost
                  ? 'border-rose-500/60 bg-[#231215] text-rose-200'
                  : 'border-amber-500/35 bg-[#12151C] hover:border-amber-400 text-amber-200'
              }`}
              title="Daily Upkeep Ledger & Market Event [L]"
            >
              {gold < dailyWageTotal + dailyHearthUpkeep.goldCost ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span className="font-mono">-{dailyWageTotal + dailyHearthUpkeep.goldCost}g/d</span>
              <span className="font-mono text-[9px] text-stone-400">[L]</span>
            </button>

            <button
              onClick={() => {
                setStoreTab('satchel');
                setOutsideStoreOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 px-2 min-h-[34px] text-[11px] font-medium text-stone-200 shadow-lg cursor-pointer"
              title="Material Storage & Gear Vault [V]"
            >
              <Backpack className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono tabular-nums">
                {totalOwnedMaterialCount}m · {vaultGear.length}v
              </span>
              <span className="font-mono text-[9px] text-stone-400">[V]</span>
            </button>

            <button
              onClick={() => {
                setResearchFocusTypeId(activeCustomer.typeId);
                setResearchModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-[#12151C] hover:border-sky-400 px-2 min-h-[34px] text-[11px] font-medium text-sky-200 shadow-lg cursor-pointer"
              title="Blueprint Tech Tree [T]"
            >
              <FlaskConical className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden lg:inline">Tech</span>
              <span className="font-mono text-[9px] text-sky-300/75">[T]</span>
            </button>

            <button
              onClick={() => setSkillTreeOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/40 bg-[#12151C] hover:border-fuchsia-400 px-2 min-h-[34px] text-[11px] font-medium text-fuchsia-200 shadow-lg cursor-pointer"
              title="Blacksmith 88-Node Skill Tree [K]"
            >
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
              <span className="hidden lg:inline">Skills</span>
              <span className="font-mono text-[9px] text-fuchsia-300/80">[K]</span>
            </button>

            <button
              onClick={() => {
                setMoveMode((prev) => {
                  const next = !prev;
                  if (!next) setSelectedMoveTarget(null);
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium shadow-lg cursor-pointer ${
                moveMode
                  ? 'border-amber-400 bg-amber-500 text-[#0B0D11] font-semibold'
                  : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-stone-200'
              }`}
              title="Move Furniture & Stations inside 3D Shop [M]"
            >
              <Move className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{moveMode ? 'Moving' : 'Move'}</span>
              <span className={`font-mono text-[9px] ${moveMode ? 'text-[#0B0D11]' : 'text-stone-400'}`}>
                [M]
              </span>
            </button>

            <button
              onClick={() => {
                setFurnitureFeedback(null);
                setFurnitureShopOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-[#12151C] hover:border-emerald-400 px-2 min-h-[34px] text-[11px] font-medium text-emerald-200 shadow-lg cursor-pointer"
              title="Buy Furniture, Display Shelves, Workstations & Store Expansions [B]"
            >
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden lg:inline">Outfitter</span>
              <span className="font-mono text-[9px] text-emerald-300/75">[B]</span>
            </button>

            <button
              onClick={() => {
                setRecruitFeedback(null);
                setRecruitShopOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-[#12151C] hover:border-rose-400 px-2 min-h-[34px] text-[11px] font-medium text-rose-200 shadow-lg cursor-pointer"
              title="Recruit Blacksmiths, Merchants, Miners & Hunters [H]"
            >
              <Users className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden lg:inline">Recruit</span>
              <span className="font-mono text-[9px] text-rose-300/75">[H]</span>
            </button>

            <button
              onClick={() => {
                setTravelFeedback(null);
                setBiomeTravelOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-[#12151C] hover:border-sky-400 px-2 min-h-[34px] text-[11px] font-medium text-sky-200 shadow-lg cursor-pointer"
              title="Wayfarer's Biome Travel Store (16 Realms) [J]"
            >
              <Compass className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden lg:inline">Biomes</span>
              <span className="font-mono text-[9px] text-sky-300/75">[J]</span>
            </button>
          </div>

          {/* Right Group: Save Now, Tex Quality, Live FPS, Dictionary [G], Sensitivity [O], Touch Pad [U], FPS Lock [X] */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => void saveCurrentWorld()}
              disabled={saveStatus === 'saving'}
              title={
                saveError
                  ? `Save error: ${saveError} — click to retry`
                  : 'Save world progress now'
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
                saveStatus === 'error'
                  ? 'border-rose-500/50 bg-rose-950/80 text-rose-200'
                  : saveStatus === 'saving'
                    ? 'border-amber-500/50 bg-[#1B160C] text-amber-200'
                    : 'border-emerald-500/35 bg-[#12151C] hover:border-amber-400 text-stone-200'
              }`}
            >
              {saveStatus === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
              ) : saveStatus === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
              ) : saveStatus === 'saved' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Save className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span className="hidden sm:inline">
                {saveStatus === 'saving'
                  ? 'Saving...'
                  : saveStatus === 'error'
                    ? 'Save Err'
                    : 'Save Now'}
              </span>
            </button>

            <div
              className="inline-flex items-center gap-0.5 rounded-lg border border-slate-400/20 bg-[#12151C] p-0.5 shadow-lg whitespace-nowrap shrink-0"
              title="All 3D Texture Resolutions (256 / 512 Default / 1024)"
            >
              <span className="px-1.5 text-[10px] font-mono text-stone-400">Tex:</span>
              {([256, 512, 1024] as const).map((q) => {
                const active = textureQuality === q;
                return (
                  <button
                    key={q}
                    onClick={() => {
                      setTextureQuality(q);
                      void updateSettings({ npcTextureQuality: q });
                    }}
                    className={`px-1.5 min-h-[28px] rounded text-[10px] font-mono font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-[#0B0D11]'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    {q}
                  </button>
                );
              })}
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setTelemetryOpen((prev) => !prev)}
                className={`rounded-lg border px-2 min-h-[34px] flex items-center gap-1.5 text-[11px] font-mono shadow-lg whitespace-nowrap tabular-nums cursor-pointer transition-colors ${
                  telemetryOpen
                    ? 'border-amber-500 bg-[#1B160C]'
                    : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45'
                }`}
                title="Toggle Live 3D Render Telemetry"
              >
                <span
                  className={
                    liveFps >= 50
                      ? 'text-emerald-400 font-semibold'
                      : liveFps >= 30
                      ? 'text-amber-300 font-semibold'
                      : 'text-rose-400 font-semibold'
                  }
                >
                  {liveFps} FPS
                </span>
              </button>

              {telemetryOpen && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute top-full right-0 mt-1.5 z-30 w-72 rounded-xl border border-slate-400/25 bg-[#12151C] p-3 shadow-2xl text-[11px] font-mono tabular-nums space-y-2"
                >
                  <div className="flex items-center justify-between border-b border-slate-400/15 pb-1.5">
                    <span className="font-sans font-semibold text-[#F3EFE6]">3D Render Telemetry</span>
                    <div className="flex items-center gap-1.5">
                      {perfStats && (
                        <span className="px-1.5 py-0.5 rounded bg-[#1B2230] text-[10px] uppercase text-sky-300">
                          {perfStats.zone}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setTelemetryOpen(() => false)}
                        className="w-6 h-6 flex items-center justify-center rounded border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer"
                        aria-label="Close Telemetry"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {perfStats ? (
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10.5px]">
                      <span className="text-stone-400">Frame Rate</span>
                      <span className="text-right text-emerald-300">
                        {perfStats.fps} FPS ({perfStats.frameMs}ms)
                      </span>

                      <span className="text-stone-400">Draw Calls</span>
                      <span className="text-right text-amber-300">{perfStats.drawCalls}</span>

                      <span className="text-stone-400">Triangles</span>
                      <span className="text-right text-stone-100">
                        {perfStats.triangles.toLocaleString()}
                      </span>

                      <span className="text-stone-400">Shaders / Geo / Tex</span>
                      <span className="text-right text-stone-200">
                        {perfStats.programs} / {perfStats.geometries} / {perfStats.textures}
                      </span>

                      <span className="text-stone-400">Meshes (Vis/Tot)</span>
                      <span className="text-right text-stone-200">
                        {perfStats.visibleMeshes} / {perfStats.totalMeshes}
                      </span>

                      <span className="text-stone-400">Skinned Meshes</span>
                      <span className="text-right text-sky-300">{perfStats.visibleSkinnedMeshes}</span>

                      <span className="text-stone-400">Bones (Render)</span>
                      <span className="text-right text-stone-200">{perfStats.renderedBones}</span>

                      <span className="text-stone-400">Skeletons / Bones</span>
                      <span className="text-right text-stone-200">
                        {perfStats.uniqueVisibleSkeletons} ({perfStats.totalSkeletonBones})
                      </span>

                      <span className="text-stone-400">Visible NPCs</span>
                      <span className="text-right text-emerald-300">{perfStats.visibleNpcs}</span>

                      <span className="text-stone-400">Active Lights</span>
                      <span className="text-right text-amber-200">{perfStats.activeLights}</span>
                    </div>
                  ) : (
                    <div className="text-center py-2 text-stone-400">Sampling frame stats...</div>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => setDictionaryOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/45 bg-[#12151C] hover:border-amber-400 px-2 min-h-[34px] text-[11px] font-semibold text-amber-200 transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0"
              title="Open Game Dictionary [G]"
            >
              <DictionaryIcon className="w-5 h-5" />
              <span className="hidden sm:inline">Dictionary</span>
              <span className="font-mono text-[9px] text-amber-300/75">[G]</span>
            </button>

            <button
              onClick={() => setSettingsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
                settingsOpen
                  ? 'border-amber-500 bg-[#1B160C] text-amber-300'
                  : 'border-slate-400/20 bg-[#12151C] text-stone-200 hover:border-amber-500/45'
              }`}
              title="Camera Sensitivity & Texture Resolution [O]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Options</span>
              <span className="font-mono text-[9px] text-stone-400">[O]</span>
            </button>

            <button
              onClick={() => setShowTouchPad((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
                showTouchPad
                  ? 'border-amber-500/60 bg-[#1B160C] text-amber-300'
                  : 'border-slate-400/20 bg-[#12151C] text-stone-300 hover:border-amber-500/45'
              }`}
              title="Toggle Virtual Touch Pad [U]"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Pad</span>
              <span className="font-mono text-[9px] text-stone-400">[U]</span>
            </button>

            <button
              onClick={() => setPointerLockWanted((prev) => !prev)}
              className={`hidden md:inline-flex items-center gap-1 rounded-lg border px-2.5 min-h-[34px] text-[11px] font-medium transition-colors cursor-pointer shadow-lg whitespace-nowrap shrink-0 ${
                pointerLockWanted
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                  : 'border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-stone-200'
              }`}
              title="Toggle Persistent FPS Mouse Lock [X]"
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              <span>
                {pointerLockWanted
                  ? pointerLocked
                    ? 'FPS Locked'
                    : 'FPS: ON'
                  : 'FPS: OFF'}
              </span>
              <span className={`font-mono text-[9px] ${pointerLockWanted ? 'text-[#0B0D11]/80' : 'text-stone-400'}`}>
                [X]
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Top-Center Live Notifications (Furnace Completion + Move Mode) */}
      {!anyModalOpen && (moveMode || state.completedForgePickup) && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none max-w-[95%]">
          {moveMode && (
            <div className="pointer-events-auto rounded-xl border border-amber-400 bg-[#14110B] px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-semibold text-amber-300">
                {selectedMoveTarget
                  ? 'Click Shop Floor to place · Click object again or [R] to Rotate'
                  : 'Move Mode: Click any Station, Shelf, or Furniture in your shop'}
              </span>
              {selectedMoveTarget && (
                <button
                  onClick={handleRotateMoveTarget}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Rotate [R]</span>
                </button>
              )}
              <button
                onClick={() => {
                  setMoveMode(() => false);
                  setSelectedMoveTarget(null);
                }}
                className="px-2.5 py-1 rounded bg-amber-500 text-[#0B0D11] font-semibold cursor-pointer"
              >
                Done [M]
              </button>
            </div>
          )}

          {state.completedForgePickup && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto rounded-xl border border-emerald-400/60 bg-[#0E1914]/95 px-3.5 py-2 shadow-2xl flex flex-wrap items-center gap-3 text-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold text-emerald-300">Finished Forging: </span>
                <span className="font-semibold text-[#F3EFE6]">
                  {state.completedForgePickup.vaultItem.name}
                </span>
                <span className="text-amber-300 font-mono ml-1.5">
                  ({state.completedForgePickup.vaultItem.qualityClass})
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    collectForgedItem('hand');
                    relockRef.current?.();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Hand className="w-3 h-3" />
                  <span>Grab in Hand</span>
                </button>
                <button
                  onClick={() => {
                    setPickupFeedback(null);
                    setPickupModalOpen(true);
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-400/30 bg-[#181C24] hover:border-amber-400 text-stone-200 font-medium cursor-pointer whitespace-nowrap"
                >
                  Shelf / Storage
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Camera Sensitivity & Controls Popover */}
      {settingsOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-14 right-2.5 z-30 w-64 sm:w-72 rounded-xl border border-amber-500/35 bg-[#12151C] p-3.5 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-400/15 pb-2">
            <span className="text-xs font-semibold text-[#F3EFE6]">Camera &amp; Movement</span>
            <button
              onClick={closeAllModalsAndRelock}
              className="w-8 h-8 flex items-center justify-center rounded border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-300">Look Sensitivity</span>
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                {lookSensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.05}
              value={lookSensitivity}
              onChange={(e) => void updateSettings({ lookSensitivity: Number(e.target.value) })}
              className="w-full h-7 accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Invert Vertical Look</span>
            <button
              onClick={() => void updateSettings({ invertY: !invertY })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                invertY
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {invertY ? 'Inverted' : 'Standard'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Dynamic Shadows</span>
            <button
              onClick={() => void updateSettings({ castShadows: !castShadows })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                castShadows
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {castShadows ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Wandering NPCs</span>
            <button
              onClick={() => void updateSettings({ showWanderingNpcs: !showWanderingNpcs })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                showWanderingNpcs
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {showWanderingNpcs ? 'Visible' : 'Hidden'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Particles (Sparks &amp; Smoke)</span>
            <button
              onClick={() => void updateSettings({ showParticles: !showParticles })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                showParticles
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {showParticles ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-300">Bloom Glow Effects</span>
            <button
              onClick={() => void updateSettings({ enableBloom: !enableBloom })}
              className={`px-3 min-h-[34px] rounded-md border font-medium cursor-pointer ${
                enableBloom
                  ? 'border-amber-500 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              {enableBloom ? 'On' : 'Off'}
            </button>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-400/15">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 text-stone-300">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>3D Texture Resolution</span>
              </span>
              <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                {textureQuality}×{textureQuality}
                {textureQuality === 512 ? ' (Default)' : ''}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([256, 512, 1024] as const).map((res) => {
                const active = textureQuality === res;
                return (
                  <button
                    key={res}
                    onClick={() => {
                      setTextureQuality(res);
                      void updateSettings({ npcTextureQuality: res });
                    }}
                    className={`min-h-[32px] rounded-md border text-[11px] font-mono cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                        : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:text-stone-100'
                    }`}
                  >
                    {res === 512 ? '512 (Def)' : `${res}p`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-400/15">
            <button
              onClick={() => setSprintLocked((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-md border text-xs cursor-pointer ${
                sprintLocked
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300 font-semibold'
                  : 'border-slate-400/20 bg-[#181C24] text-stone-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{sprintLocked ? 'Sprint: On' : 'Sprint: Off'}</span>
            </button>

            <button
              onClick={() => {
                setResetNonce((n) => n + 1);
                closeAllModalsAndRelock();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] rounded-md border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-xs text-stone-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span>Return Inside</span>
            </button>
          </div>
        </div>
      )}

      {/* Virtual Touch Thumbstick (Bottom-Left) + Sprint / Jump Buttons (Bottom-Right) */}
      {showTouchPad && !anyModalOpen && (
        <>
          <div className="absolute left-3 bottom-3 z-20">
            <div
              onPointerDown={handleStickDown}
              onPointerMove={handleStickMove}
              onPointerUp={handleStickUp}
              onPointerCancel={handleStickUp}
              className="w-24 h-24 rounded-full border-2 border-amber-500/40 bg-[#12151C]/85 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-xl"
              aria-label="Walk Joystick"
            >
              <div
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
                className="w-10 h-10 rounded-full bg-amber-500 border-2 border-amber-200 shadow-lg pointer-events-none"
              />
            </div>
          </div>

          <div className="absolute right-3 bottom-3 z-20 flex items-end gap-2">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                setSprintLocked((prev) => !prev);
              }}
              className={`inline-flex flex-col items-center justify-center w-12 h-12 rounded-xl border-2 text-[10px] font-semibold shadow-xl cursor-pointer touch-none ${
                sprintLocked
                  ? 'border-amber-400 bg-amber-500 text-[#0B0D11]'
                  : 'border-slate-400/30 bg-[#12151C]/90 text-stone-200'
              }`}
              aria-label="Toggle Sprint"
            >
              <Zap className="w-4 h-4" />
              <span>Sprint</span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                jumpRequestRef.current = true;
              }}
              className="inline-flex flex-col items-center justify-center w-14 h-14 rounded-full border-2 border-amber-400/70 bg-[#181C24]/95 active:bg-amber-500 active:text-[#0B0D11] text-amber-300 text-[10px] font-bold shadow-xl cursor-pointer touch-none"
              aria-label="Jump"
            >
              <ArrowUp className="w-5 h-5" />
              <span>Jump</span>
            </button>
          </div>
        </>
      )}

      {/* 3D Projected Furnace Workstation Timer & Finished Pickup Overlay */}
      {hasFurnaceStatus && !anyModalOpen && (
        <>
          <div
            ref={furnaceOverlayRef}
            onPointerDown={(e) => e.stopPropagation()}
            style={{ opacity: 0, pointerEvents: 'none' }}
            className="absolute top-0 left-0 z-20 w-[264px] transition-opacity duration-150"
          >
            <div className="rounded-xl border border-amber-500/45 bg-[#12151C]/95 p-2.5 shadow-2xl space-y-2">
              {state.completedForgePickup && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Finished Forging!</span>
                    </span>
                    <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                      {state.completedForgePickup.vaultItem.qualityClass}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg bg-[#0B0D11]/90 border border-emerald-500/25 p-1.5">
                    <EquipmentSvg
                      typeId={state.completedForgePickup.vaultItem.typeId}
                      silhouette={state.completedForgePickup.vaultItem.silhouette}
                      slotColors={state.completedForgePickup.vaultItem.slotColors}
                      slotMaterialIds={state.completedForgePickup.vaultItem.slotMaterialIds}
                      qualityClass={state.completedForgePickup.vaultItem.qualityClass}
                      className="w-10 h-10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[#F3EFE6] truncate">
                        {state.completedForgePickup.vaultItem.name}
                      </div>
                      <div className="text-[10px] font-mono text-stone-400 tabular-nums">
                        {state.completedForgePickup.vaultItem.primaryStatLabel}{' '}
                        {state.completedForgePickup.vaultItem.power} ·{' '}
                        {state.completedForgePickup.vaultItem.estimatedValue}g
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => {
                        collectForgedItem('hand');
                        relockRef.current?.();
                      }}
                      className="min-h-[30px] px-2 rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Hand className="w-3 h-3" />
                      <span>Grab in Hand</span>
                    </button>
                    <button
                      onClick={() => {
                        setPickupFeedback(null);
                        setPickupModalOpen(true);
                      }}
                      className="min-h-[30px] px-2 rounded-md border border-slate-400/25 bg-[#181C24] hover:border-amber-500/50 text-stone-200 text-[11px] font-medium cursor-pointer"
                    >
                      Shelf / Options
                    </button>
                  </div>
                </div>
              )}

              {state.activeForgeJob && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span>Forging Item</span>
                    </span>
                    <span className="font-mono font-bold text-[#F3EFE6] tabular-nums">
                      {formatCraftDuration(state.activeForgeJob.remainingSeconds)}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-300 truncate">
                    {state.activeForgeJob.blueprintName}
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden border border-slate-400/15">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            3,
                            Math.round(
                              ((state.activeForgeJob.totalSeconds -
                                state.activeForgeJob.remainingSeconds) /
                                Math.max(1, state.activeForgeJob.totalSeconds)) *
                                100
                            )
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <button
                    onClick={() => {
                      setForgeInitialTab('bench');
                      setForgeOpen(true);
                    }}
                    className="w-full min-h-[26px] rounded bg-[#181C24] hover:bg-[#1E232D] border border-slate-400/20 text-[10px] font-medium text-stone-300 cursor-pointer"
                  >
                    Open Forge Bench
                  </button>
                </div>
              )}

              {state.activeSmeltJob && (
                <div className="space-y-1.5 pt-1 border-t border-slate-400/15 first:pt-0 first:border-t-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-orange-300">
                      <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                      <span>Crucible Smelt</span>
                    </span>
                    <span className="font-mono font-bold text-[#F3EFE6] tabular-nums">
                      {formatCraftDuration(state.activeSmeltJob.remainingSeconds)}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-300 truncate">
                    {state.activeSmeltJob.outputQty}× {state.activeSmeltJob.recipeName}
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden border border-slate-400/15">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-orange-300 transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            3,
                            Math.round(
                              ((state.activeSmeltJob.totalSeconds -
                                state.activeSmeltJob.remainingSeconds) /
                                Math.max(1, state.activeSmeltJob.totalSeconds)) *
                                100
                            )
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <button
                    onClick={() => {
                      setForgeInitialTab('crucible');
                      setForgeOpen(true);
                    }}
                    className="w-full min-h-[26px] rounded bg-[#181C24] hover:bg-[#1E232D] border border-slate-400/20 text-[10px] font-medium text-stone-300 cursor-pointer"
                  >
                    Inspect Crucible
                  </button>
                </div>
              )}

              {state.completedSmeltNotice && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-400/15 first:pt-0 first:border-t-0 text-[11px]">
                  <span className="text-emerald-300 truncate">
                    Smelted {state.completedSmeltNotice.outputQty}×{' '}
                    {state.completedSmeltNotice.recipeName}
                  </span>
                  <button
                    onClick={() => dismissSmeltNotice()}
                    className="px-1.5 py-0.5 rounded bg-[#181C24] border border-slate-400/20 text-[10px] text-stone-300 hover:text-stone-100 cursor-pointer shrink-0"
                  >
                    Ok
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Off-Screen Compact Furnace Status Fallback (Bottom-Right) */}
          <div
            ref={furnaceFallbackRef}
            onPointerDown={(e) => e.stopPropagation()}
            style={{ opacity: 0, pointerEvents: 'none' }}
            className="absolute right-3 bottom-20 z-20 w-60 rounded-xl border border-amber-500/40 bg-[#12151C]/95 p-2.5 shadow-2xl transition-opacity duration-150 space-y-1.5"
          >
            {state.completedForgePickup ? (
              <>
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-300">
                  <span>Furnace Ready!</span>
                  <span className="font-mono text-amber-300">
                    {state.completedForgePickup.vaultItem.qualityClass}
                  </span>
                </div>
                <div className="text-xs font-medium text-[#F3EFE6] truncate">
                  {state.completedForgePickup.vaultItem.name}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      collectForgedItem('hand');
                      relockRef.current?.();
                    }}
                    className="min-h-[28px] rounded bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Hand className="w-3 h-3" />
                    <span>Grab</span>
                  </button>
                  <button
                    onClick={() => {
                      setPickupFeedback(null);
                      setPickupModalOpen(true);
                    }}
                    className="min-h-[28px] rounded border border-slate-400/25 bg-[#181C24] text-stone-200 text-[10px] cursor-pointer"
                  >
                    Shelf
                  </button>
                </div>
              </>
            ) : state.activeForgeJob ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-300 truncate">
                  Forging {state.activeForgeJob.blueprintName}
                </span>
                <span className="font-mono font-bold text-[#F3EFE6] tabular-nums shrink-0">
                  {formatCraftDuration(state.activeForgeJob.remainingSeconds)}
                </span>
              </div>
            ) : state.activeSmeltJob ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-orange-300 truncate">
                  Smelting {state.activeSmeltJob.recipeName}
                </span>
                <span className="font-mono font-bold text-[#F3EFE6] tabular-nums shrink-0">
                  {formatCraftDuration(state.activeSmeltJob.remainingSeconds)}
                </span>
              </div>
            ) : state.completedSmeltNotice ? (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-300 truncate">
                  Smelted {state.completedSmeltNotice.outputQty}×{' '}
                  {state.completedSmeltNotice.recipeName}
                </span>
                <button
                  onClick={() => dismissSmeltNotice()}
                  className="px-1.5 py-0.5 rounded bg-[#181C24] border border-slate-400/20 text-[10px] text-stone-200 cursor-pointer"
                >
                  Ok
                </button>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* Held Crafted Item HUD (Bottom-Left) */}
      {heldGear && !anyModalOpen && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute left-3 z-20 w-64 sm:w-72 rounded-xl border border-amber-500/45 bg-[#12151C]/95 p-2.5 shadow-2xl space-y-2 ${
            showTouchPad ? 'bottom-32' : 'bottom-3'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <EquipmentSvg
              typeId={heldGear.typeId}
              blueprintId={heldGear.blueprintId}
              name={heldGear.name}
              silhouette={heldGear.silhouette}
              tier={heldGear.tier}
              slotColors={heldGear.slotColors}
              slotMaterialIds={heldGear.slotMaterialIds}
              qualityClass={heldGear.qualityClass}
              socketedGems={heldGear.socketedGems}
              className="w-11 h-11 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-amber-400">
                <Hand className="w-3 h-3 shrink-0" />
                <span>Holding in Hand</span>
              </div>
              <div className="text-xs font-semibold text-[#F3EFE6] truncate">{heldGear.name}</div>
              <div className="text-[10px] font-mono text-stone-400 truncate tabular-nums">
                {heldGear.qualityClass} · {heldGear.primaryStatLabel} {heldGear.power}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-400/15">
            <span className="text-[10px] text-stone-400 truncate">
              [F] Stand · Click Swing · [Q] Put Away
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setInspectedGearId(heldGear.id)}
                className="px-2 min-h-[28px] rounded-md border border-amber-500/35 bg-[#181C24] hover:border-amber-400 text-[10px] font-medium text-amber-200 cursor-pointer whitespace-nowrap"
              >
                Inspect
              </button>
              <button
                onClick={() => {
                  setHeldGear(null);
                  relockRef.current?.();
                }}
                className="px-2.5 min-h-[28px] rounded-md border border-slate-400/25 bg-[#181C24] hover:border-amber-500/50 text-[10px] font-medium text-stone-200 cursor-pointer whitespace-nowrap"
              >
                Put Away [Q]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tappable Gaze Interaction Prompt */}
      {hoveredInfo && !anyModalOpen && (() => {
        const hoveredFurn =
          hoveredInfo.id.startsWith('furn_')
            ? state.shopFurniture.find((f) => f.id === hoveredInfo.id) ?? null
            : null;
        const hoveredEmptySlot =
          hoveredFurn && hoveredFurn.slotCapacity > 0
            ? Array.from({ length: hoveredFurn.slotCapacity }, (_, i) => i).find(
                (i) => !(hoveredFurn.displayedGearIds[i] ?? '')
              )
            : undefined;
        let promptTitle = hoveredInfo.title;
        let promptAction = hoveredInfo.actionLabel;
        if (hoveredInfo.standGearId) {
          promptTitle = hoveredInfo.title;
          promptAction = `${hoveredInfo.actionLabel} (${hoveredInfo.subtitle})`;
        } else if (hoveredInfo.id === 'forge_anvil' && state.completedForgePickup) {
          promptTitle = `Ready at Anvil: ${state.completedForgePickup.vaultItem.name}`;
          promptAction = 'Grab in Hand';
        } else if (hoveredInfo.id === 'forge_anvil' && state.activeForgeJob) {
          promptTitle = `Forging ${state.activeForgeJob.blueprintName}`;
          promptAction = `Inspect Bench (${formatCraftDuration(state.activeForgeJob.remainingSeconds)} left)`;
        } else if (heldGear && hoveredFurn && hoveredFurn.slotCapacity > 0) {
          promptTitle = `Place ${heldGear.name} on ${hoveredInfo.title}`;
          promptAction =
            hoveredEmptySlot !== undefined
              ? `Display in Slot #${hoveredEmptySlot + 1}`
              : 'Open Shelf Slots';
        } else if (heldGear && hoveredInfo.id === 'shop_counter') {
          promptAction = `Deliver ${heldGear.name} / Talk`;
        }
        return (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-20">
            <button
              onClick={() => {
                if (hoveredInfo.standGearId) {
                  handleHoldStandGear(hoveredInfo.standGearId);
                } else {
                  handleStationInteract(hoveredInfo.id, hoveredInfo.townNpc);
                }
              }}
              className="rounded-lg border border-amber-400 bg-[#12151C] hover:bg-[#1B1E29] px-4 min-h-[44px] py-1.5 text-center shadow-2xl cursor-pointer whitespace-nowrap"
            >
              <div className="text-xs font-semibold text-amber-300">{promptTitle}</div>
              <div className="text-[11px] font-mono text-stone-200">
                Click or Press [F] · {promptAction}
              </div>
            </button>
          </div>
        );
      })()}
    </>
  );
}
