import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Move,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  IsometricWorkshop3D,
  STATION_CATALOG,
  type PlacedStation,
  type StationType,
} from '../components/IsometricWorkshop3D';
import { DEFAULT_WORKSHOP_STATIONS, useGameState } from '../context/GameStateContext';
import { getDynamicFurnitureCost, SHOP_FURNITURE_CATALOG } from '../data/shopFurnitureCatalog';

const STATION_TYPE_TO_CATALOG_ID: Partial<Record<StationType, string>> = {
  shelf: 'oak_display_shelf',
  pedestal: 'arcane_pedestal',
};

const CAMERA_LABELS = ['South-East', 'North-East', 'North-West', 'South-West'];

const PRESETS: Record<string, { label: string; stations: PlacedStation[] }> = {
  starter: {
    label: 'Starter Hearth',
    stations: [
      { id: 'st-1', type: 'furnace', gx: 1, gz: 1, rotation: 0 },
      { id: 'st-2', type: 'anvil', gx: 2, gz: 1, rotation: 0 },
      { id: 'st-3', type: 'quench', gx: 2, gz: 2, rotation: 0 },
      { id: 'st-4', type: 'silo', gx: 0, gz: 2, rotation: 1 },
      { id: 'st-5', type: 'shelf', gx: 3, gz: 6, rotation: 0 },
    ],
  },
  guild: {
    label: 'Balanced Guild Forge',
    stations: DEFAULT_WORKSHOP_STATIONS.map((s) => ({ ...s })),
  },
  grand: {
    label: 'Grand Masterwork Hall',
    stations: [
      { id: 'gm-1', type: 'furnace', gx: 1, gz: 0, rotation: 0 },
      { id: 'gm-2', type: 'furnace', gx: 3, gz: 0, rotation: 0 },
      { id: 'gm-3', type: 'anvil', gx: 1, gz: 1, rotation: 0 },
      { id: 'gm-4', type: 'anvil', gx: 3, gz: 1, rotation: 0 },
      { id: 'gm-5', type: 'quench', gx: 2, gz: 1, rotation: 0 },
      { id: 'gm-6', type: 'crucible', gx: 1, gz: 2, rotation: 0 },
      { id: 'gm-7', type: 'silo', gx: 0, gz: 1, rotation: 1 },
      { id: 'gm-8', type: 'silo', gx: 0, gz: 2, rotation: 1 },
      { id: 'gm-9', type: 'desk', gx: 6, gz: 0, rotation: 3 },
      { id: 'gm-10', type: 'desk', gx: 7, gz: 2, rotation: 3 },
      { id: 'gm-11', type: 'shelf', gx: 1, gz: 6, rotation: 0 },
      { id: 'gm-12', type: 'pedestal', gx: 3, gz: 5, rotation: 0 },
      { id: 'gm-13', type: 'pedestal', gx: 5, gz: 5, rotation: 0 },
      { id: 'gm-14', type: 'shelf', gx: 6, gz: 6, rotation: 0 },
    ],
  },
};

export function WorkshopPlannerView() {
  const { state, synergies, dailyResearchEffortPerDay, dailyHearthUpkeep, dispatch } = useGameState();
  const stations = state.workshopStations;

  const setStations = useCallback(
    (updater: PlacedStation[] | ((prev: PlacedStation[]) => PlacedStation[])) => {
      const next = typeof updater === 'function' ? updater(stations) : updater;
      dispatch({ type: 'SET_WORKSHOP_STATIONS', stations: next });
    },
    [stations, dispatch]
  );

  const [selectedTool, setSelectedTool] = useState<StationType | 'select'>('select');
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [movingStationId, setMovingStationId] = useState<string | null>(null);
  const [cameraAngleIndex, setCameraAngleIndex] = useState(0);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'h') {
        setControlsCollapsed((prev) => !prev);
      } else if (k === 'c') {
        setCameraAngleIndex((prev) => (prev + 1) % 4);
      } else if (k === 'm' && selectedStationId) {
        setMovingStationId((prev) => (prev === selectedStationId ? null : selectedStationId));
      } else if (k === 'r' && selectedStationId) {
        setStations((prev) =>
          prev.map((s) =>
            s.id === selectedStationId ? { ...s, rotation: (s.rotation + 1) % 4 } : s
          )
        );
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedStationId) {
        setStations((prev) => prev.filter((s) => s.id !== selectedStationId));
        setMovingStationId(null);
        setSelectedStationId(null);
      } else if (k === '0' || e.key === 'Escape') {
        setSelectedTool('select');
        setMovingStationId(null);
      } else if (k >= '1' && k <= '9') {
        const idx = Number(k) - 1;
        const spec = STATION_CATALOG[idx];
        if (spec) {
          setSelectedTool(spec.type);
          setMovingStationId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedStationId, setStations]);

  const selectedStation = useMemo(
    () => stations.find((s) => s.id === selectedStationId) ?? null,
    [stations, selectedStationId]
  );

  const selectedStationSpec = useMemo(
    () => (selectedStation ? STATION_CATALOG.find((c) => c.type === selectedStation.type) : null),
    [selectedStation]
  );

  const handleTileClick = (gx: number, gz: number) => {
    const occupant = stations.find((s) => s.gx === gx && s.gz === gz);

    if (movingStationId) {
      if (occupant) return;
      setStations((prev) =>
        prev.map((s) => (s.id === movingStationId ? { ...s, gx, gz } : s))
      );
      setMovingStationId(null);
      return;
    }

    if (selectedTool === 'select') {
      if (occupant) {
        setSelectedStationId(occupant.id);
      } else {
        setSelectedStationId(null);
      }
      return;
    }

    if (occupant) {
      setSelectedStationId(occupant.id);
      return;
    }

    const newId = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const next: PlacedStation = {
      id: newId,
      type: selectedTool,
      gx,
      gz,
      rotation: 0,
    };
    setStations((prev) => [...prev, next]);
    setSelectedStationId(newId);
  };

  const handleStationClick = (id: string) => {
    setMovingStationId(null);
    setSelectedStationId(id);
  };

  const handleRotateSelected = () => {
    if (!selectedStationId) return;
    setStations((prev) =>
      prev.map((s) =>
        s.id === selectedStationId ? { ...s, rotation: (s.rotation + 1) % 4 } : s
      )
    );
  };

  const handleRemoveSelected = () => {
    if (!selectedStationId) return;
    setStations((prev) => prev.filter((s) => s.id !== selectedStationId));
    if (movingStationId === selectedStationId) setMovingStationId(null);
    setSelectedStationId(null);
  };

  const applyPreset = (key: keyof typeof PRESETS) => {
    setStations(PRESETS[key].stations.map((s) => ({ ...s })));
    setSelectedStationId(null);
    setMovingStationId(null);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-400/15 pb-6">
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-amber-400">
            Isometric 3D Workshop Planner · 8×8 Flagstone Guild Hall
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F3EFE6]">
            Forge Floor &amp; Spatial Synergy Studio
          </h1>
          <p className="text-sm text-stone-400 max-w-2xl">
            Plan your medieval smithy in isometric 3D. Drag to orbit, scroll to zoom, select a
            station from the dock below to place on flagstones, and optimize adjacency synergies
            between hearths, anvils, silos, quiet research desks, and your south shopfront.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(PRESETS).map(([key, preset]) => (
            <button
              key={key}
              onClick={() => applyPreset(key)}
              className="px-3 py-1.5 rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/45 text-xs font-medium text-stone-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
          <button
            onClick={() => {
              setStations([]);
              setSelectedStationId(null);
              setMovingStationId(null);
            }}
            className="px-3 py-1.5 rounded-lg border border-red-500/30 bg-[#12151C] hover:bg-red-500/10 text-xs font-medium text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear Floor
          </button>
        </div>
      </div>

      {/* 3D Viewport Container (Unobstructed center, zero backdrop-blur over WebGL) */}
      <section className="relative h-[calc(100dvh-140px)] min-h-[300px] sm:h-[580px] w-full rounded-xl border border-amber-500/25 bg-[#0B0D11] overflow-hidden">
        <IsometricWorkshop3D
          stations={stations}
          selectedTool={selectedTool}
          selectedStationId={selectedStationId}
          cameraAngleIndex={cameraAngleIndex}
          onTileClick={handleTileClick}
          onStationClick={handleStationClick}
        />

        {/* Quiet Top-Left Metrics Overlay (Solid dark fill, no backdrop-blur) */}
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 pointer-events-none flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="pointer-events-auto rounded-lg border border-slate-400/20 bg-[#12151C] px-3 py-1.5 sm:px-3.5 sm:py-2 flex items-center gap-2.5 sm:gap-4 text-[11px] sm:text-xs">
            <div>
              <span className="text-stone-400">Stations:</span>{' '}
              <span className="font-mono font-semibold text-[#F3EFE6] tabular-nums">
                {stations.length}
              </span>
            </div>
            <span className="text-stone-600">·</span>
            <div>
              <span className="text-stone-400">Research:</span>{' '}
              <span className="font-mono font-semibold text-sky-300 tabular-nums">
                +{dailyResearchEffortPerDay}/d
              </span>
            </div>
            <span className="hidden sm:inline text-stone-600">·</span>
            <div className="hidden sm:block">
              <span className="text-stone-400">Hearth:</span>{' '}
              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                ~{dailyHearthUpkeep.goldCost.toLocaleString()}g/d
              </span>
            </div>
            <span className="hidden md:inline text-stone-600">·</span>
            <div className="hidden md:block">
              <span className="text-stone-400">View:</span>{' '}
              <span className="font-mono text-stone-200">{CAMERA_LABELS[cameraAngleIndex]}</span>
            </div>
          </div>

          {movingStationId && (
            <div className="rounded-lg border border-amber-500/50 bg-[#1C160C] px-3 py-1.5 text-xs text-amber-300 font-medium">
              Tap any empty flagstone tile to relocate
            </div>
          )}
        </div>

        {/* Top-Right Quick Camera Cycle */}
        <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10">
          <button
            onClick={() => setCameraAngleIndex((prev) => (prev + 1) % 4)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-400/20 bg-[#12151C] hover:border-amber-500/50 px-3 py-2 min-h-[40px] text-xs font-medium text-stone-200 transition-colors cursor-pointer"
            title="Cycle Isometric Camera [C]"
          >
            <Camera className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Rotate Camera</span>
            <span className="sm:hidden">View</span>
            <span className="font-mono text-[10px] text-stone-400">[C]</span>
          </button>
        </div>

        {/* Collapsible Bottom Control Dock */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3 z-10 flex flex-col items-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-[1060px] rounded-xl border border-slate-400/20 bg-[#12151C] shadow-2xl">
            {/* Dock Top Bar */}
            <div className="px-3 sm:px-4 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/10">
              <div className="flex items-center gap-2 sm:gap-3 text-xs">
                <span className="font-mono uppercase tracking-wider text-amber-400">
                  {selectedTool === 'select'
                    ? 'Mode: Inspect'
                    : `Placing: ${STATION_CATALOG.find((c) => c.type === selectedTool)?.name}`}
                </span>
                {selectedStation && selectedStationSpec && (
                  <>
                    <span className="text-stone-600">|</span>
                    <span className="text-stone-200 font-medium">
                      {selectedStationSpec.name} ({selectedStation.gx}, {selectedStation.gz})
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto max-w-full">
                {selectedStation && (
                  <>
                    <button
                      onClick={handleRotateSelected}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-xs text-stone-200 cursor-pointer whitespace-nowrap shrink-0"
                      title="Rotate 90 degrees [R]"
                    >
                      <RotateCw className="w-3 h-3 text-amber-400" />
                      <span>Rotate [R]</span>
                    </button>
                    <button
                      onClick={() =>
                        setMovingStationId((prev) =>
                          prev === selectedStation.id ? null : selectedStation.id
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded border text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                        movingStationId === selectedStation.id
                          ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                          : 'border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-stone-200'
                      }`}
                      title="Move Selected Station [M]"
                    >
                      <Move className="w-3 h-3" />
                      <span>{movingStationId === selectedStation.id ? 'Moving... [M]' : 'Move [M]'}</span>
                    </button>
                    <button
                      onClick={handleRemoveSelected}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded border border-red-500/30 bg-[#181C24] hover:bg-red-500/15 text-xs text-red-300 cursor-pointer whitespace-nowrap shrink-0"
                      title="Remove Station [Del]"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove [Del]</span>
                    </button>
                  </>
                )}

                <button
                  onClick={() => setControlsCollapsed((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded border border-slate-400/20 bg-[#181C24] hover:border-amber-500/45 text-xs text-stone-300 cursor-pointer whitespace-nowrap shrink-0"
                  title="Collapse/Expand Tool Belt [H]"
                >
                  {controlsCollapsed ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Show [H]</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Hide [H]</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Expandable Tool Belt (Single scrollable row on mobile width mode) */}
            {!controlsCollapsed && (
              <div className="p-2 sm:p-3 flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto">
                <button
                  onClick={() => {
                    setSelectedTool('select');
                    setMovingStationId(null);
                  }}
                  className={`px-3 py-1.5 min-h-[40px] rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedTool === 'select'
                      ? 'border-amber-500 bg-amber-500 text-[#0B0D11] font-semibold'
                      : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:border-amber-500/40'
                  }`}
                >
                  Inspect [0]
                </button>

                {STATION_CATALOG.map((item, idx) => {
                  const active = selectedTool === item.type;
                  const preferredId = STATION_TYPE_TO_CATALOG_ID[item.type];
                  const catalogSpec =
                    (preferredId
                      ? SHOP_FURNITURE_CATALOG.find((c) => c.id === preferredId)
                      : undefined) ??
                    SHOP_FURNITURE_CATALOG.find((c) => c.stationType === item.type);
                  const dynamicCost = catalogSpec
                    ? getDynamicFurnitureCost(catalogSpec, state.shopFurniture)
                    : {
                        effectiveCost: Math.round(
                          item.costGold *
                            Math.pow(1.85, stations.filter((s) => s.type === item.type).length)
                        ),
                        ownedCount: stations.filter((s) => s.type === item.type).length,
                      };
                  return (
                    <button
                      key={item.type}
                      onClick={() => {
                        setSelectedTool(item.type);
                        setMovingStationId(null);
                      }}
                      title={`${item.synergyHint}${dynamicCost.ownedCount > 0 ? ` (Owned: ${dynamicCost.ownedCount})` : ''}`}
                      className={`px-3 py-1.5 min-h-[40px] rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                        active
                          ? 'border-amber-500 bg-amber-500/15 text-amber-300 font-semibold'
                          : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:border-amber-500/40'
                      }`}
                    >
                      <span className="font-mono text-[10px] text-stone-400">[{idx + 1}]</span>
                      <span>{item.name}</span>
                      {dynamicCost.ownedCount > 0 && (
                        <span className="font-mono text-[10px] text-emerald-300">
                          ×{dynamicCost.ownedCount}
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-amber-400 tabular-nums">
                        {dynamicCost.effectiveCost.toLocaleString()}g
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Spatial Synergy Analyzer */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-[#F3EFE6]">
            Live Layout Synergy Report
          </h2>
          <span className="text-xs font-mono text-stone-400">
            South Gold Threshold = Shopfront Entrance (Rows 5–7)
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-4 space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-orange-400">
              Heat Retention
            </div>
            <div className="text-2xl font-mono font-bold text-[#F3EFE6] tabular-nums">
              +{synergies.heatRetentionPct}%
            </div>
            <p className="text-xs text-stone-400">
              {synergies.hotAnvils} anvil(s) positioned right beside a Stone Hearth Furnace.
            </p>
          </div>

          <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-4 space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-sky-400">
              Temper Precision
            </div>
            <div className="text-2xl font-mono font-bold text-[#F3EFE6] tabular-nums">
              +{synergies.temperPrecisionPct}%
            </div>
            <p className="text-xs text-stone-400">
              {synergies.quenchedAnvils} anvil(s) paired with an adjacent Quench Tank.
            </p>
          </div>

          <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-4 space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-amber-400">
              Ore Haul Savings
            </div>
            <div className="text-2xl font-mono font-bold text-[#F3EFE6] tabular-nums">
              -{synergies.haulingSavingsPct}% Time
            </div>
            <p className="text-xs text-stone-400">
              {synergies.fedFurnaces} hearth/crucible fed by nearby Material Silos.
            </p>
          </div>

          <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-4 space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              Shopfront Draw
            </div>
            <div className="text-2xl font-mono font-bold text-[#F3EFE6] tabular-nums">
              +{synergies.shopTrafficPct}% Visits
            </div>
            <p className="text-xs text-stone-400">
              {synergies.southDisplays} display rack(s)/pedestal(s) greeting customers on south rows.
            </p>
          </div>

          <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-4 space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-purple-400">
              Research Focus
            </div>
            <div
              className={`text-2xl font-mono font-bold tabular-nums ${
                synergies.researchBonusPct < 0 ? 'text-red-400' : 'text-[#F3EFE6]'
              }`}
            >
              {synergies.researchBonusPct >= 0
                ? `+${synergies.researchBonusPct}%`
                : `${synergies.researchBonusPct}%`}
            </div>
            <p className="text-xs text-stone-400">
              {synergies.noisyDesks > 0
                ? `${synergies.noisyDesks} desk(s) disrupted by nearby anvil clang!`
                : `${synergies.quietDesks} quiet desk(s) far from anvil noise.`}
            </p>
          </div>
        </div>
      </section>

      {/* Medieval Spatial Design Guide */}
      <section className="grid md:grid-cols-3 gap-5">
        <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-5 space-y-2">
          <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>The Hot Work Triangle</span>
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">
            In the RPG loop, glowing steel cools by the second as you carry it from Hearth to Anvil.
            Clustering Furnace, Anvil, and Quench Tank tightly preserves heat windows and lowers
            Slag risk on high-tier blueprints.
          </p>
        </div>

        <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-5 space-y-2">
          <div className="flex items-center gap-2 text-sky-400 font-semibold text-sm">
            <Compass className="w-4 h-4" />
            <span>South Shopfront &amp; Set Pedestals</span>
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">
            Customers enter through the brass-trimmed South Archway (amber-tinted flagstones).
            Placing Grand Set Pedestals and Display Racks up front draws Guild Quartermasters and
            boosts opening bid confidence before negotiations begin.
          </p>
        </div>

        <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-5 space-y-2">
          <div className="flex items-center gap-2 text-purple-400 font-semibold text-sm">
            <Move className="w-4 h-4" />
            <span>Quiet Wings for Blueprint Study</span>
          </div>
          <p className="text-xs text-stone-300 leading-relaxed">
            Drafting complex 5-slot and 6-slot blueprints takes intense focus. Keep your Drafting
            Desk at least 2.5 tiles away from active Anvils so hammer strikes do not slow down
            blueprint research speed.
          </p>
        </div>
      </section>
    </div>
  );
}
