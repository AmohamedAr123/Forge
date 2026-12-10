import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FlaskConical,
  Flame,
  Gavel,
  Hammer,
  Hand,
  Lock,
  Package,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  Timer,
  Waves,
} from 'lucide-react';
import { EquipmentSvg } from '../components/EquipmentSvg';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import {
  checkBlueprintResearchPrereqs,
  useGameState,
  type ActiveForgeJob,
  type VaultGearItem,
} from '../context/GameStateContext';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES } from '../data/blueprints';
import { getMaxGemSlotsForTier } from '../data/enchantmentGems';
import { ALLOY_RECIPES, MATERIALS } from '../data/materials';
import { PURITY_TIERS, QUALITY_CLASSES, RISK_MODIFIERS } from '../data/systemsAndLore';
import type {
  Blueprint,
  EquipmentTypeId,
  Material,
  MaterialFamily,
  MaterialPurityId,
} from '../types/wiki';
import {
  computeForgeDurationEstimate,
  computeForgeProjection,
  computeSmeltDurationEstimate,
  computeWorkshopLuck,
  executeSimulatedForge,
  formatCraftDuration,
  getQualityTierOrder,
  getSlotSocketBadge,
  isGemVesselAccessory,
  isMaterialAllowedForSlot,
  isSpecializedSocket,
  type ProjectedStatRange,
  type SimulatedForgeOutcome,
  type SlotSelection,
} from '../utils/forgeSimulator';
import { ALL_PURITY_IDS, PURITY_GRADE_SPECS } from '../utils/materialPurity';
import {
  computeForgeRawXp,
  getBlueprintXpRequiredForNextLevel,
  getMainLevelSpReward,
  getMainXpRequiredForNextLevel,
  getTypeXpRequiredForNextLevel,
  SKILL_POINTS_PER_LEVEL,
} from '../utils/progressionXp';

interface ForgeSandboxViewProps {
  initialBlueprint?: Blueprint | null;
  initialTab?: 'bench' | 'crucible';
  onRequestClose?: () => void;
}

const CRAFT_MATERIALS = MATERIALS.filter((m) => m.family !== 'Forge Fuels & Fluxes');
const HEARTH_FUELS = MATERIALS.filter((m) => m.forgeRole === 'fuel');
const CRUCIBLE_FLUXES = MATERIALS.filter((m) => m.forgeRole === 'flux');
const QUENCH_MEDIA = MATERIALS.filter((m) => m.forgeRole === 'quench');

const SLOT_KINDS = [
  'metal',
  'wood',
  'hide',
  'structural',
  'monster_core',
  'gemstone',
  'runic',
] as const;

const CRAFT_MATERIALS_BY_SLOT_KIND: Record<string, Material[]> = Object.fromEntries(
  SLOT_KINDS.map((kind) => [
    kind,
    CRAFT_MATERIALS.filter((m) =>
      isMaterialAllowedForSlot(m, { slotIndex: 0, kind, label: kind, description: '', quantity: 1 })
    ),
  ])
);

function getAllowedMaterialsForSlot(spec?: Blueprint['slotSpecs'][number]): Material[] {
  if (!spec) return CRAFT_MATERIALS;
  return (
    CRAFT_MATERIALS_BY_SLOT_KIND[spec.kind] ??
    CRAFT_MATERIALS.filter((m) => isMaterialAllowedForSlot(m, spec))
  );
}

function getMaterialQtyFromState(
  materials: Record<string, number>,
  materialPurities: Record<string, Partial<Record<MaterialPurityId, number>>>,
  matId: string
): number {
  const buckets = materialPurities[matId];
  const puritySum = buckets
    ? ALL_PURITY_IDS.reduce((sum, pid) => sum + (buckets[pid] ?? 0), 0)
    : 0;
  return Math.max(puritySum, materials[matId] ?? 0);
}

function pickBestOwnedPurityFromBuckets(
  buckets?: Partial<Record<MaterialPurityId, number>>,
  fallback: MaterialPurityId = 'Standard'
): MaterialPurityId {
  if (!buckets) return fallback;
  const order: MaterialPurityId[] = [
    'Standard',
    'Impure',
    'Cracked',
    'Pure',
    'Radiant',
    'Primordial',
  ];
  return order.find((pid) => (buckets[pid] ?? 0) > 0) ?? fallback;
}

function defaultSlotsForBlueprint(
  bp: Blueprint,
  ownedMaterials?: Record<string, number>,
  ownedPurities?: Record<string, Partial<Record<MaterialPurityId, number>>>
): SlotSelection[] {
  const preferredByKind: Record<string, string[]> = {
    metal: bp.isStarter ? ['bog_iron', 'bronze', 'carbon_steel'] : ['carbon_steel', 'bog_iron', 'mithril_ore'],
    wood: ['ashwood', 'ironbark', 'whisperwillow'],
    hide: ['boarhide', 'drakescale', 'astral_silk'],
    structural: ['ashwood', 'bog_iron', 'boarhide', 'bronze'],
    monster_core: ['cinder_heart', 'frost_marrow', 'storm_gland'],
    gemstone: ['sapphire', 'obsidian_shard', 'void_opal'],
    runic: ['sapphire', 'star_iron', 'lumina_sap', 'cinder_heart'],
  };

  return bp.slotQuantities.map((_, idx) => {
    const spec = bp.slotSpecs[idx];
    const allowed = getAllowedMaterialsForSlot(spec);
    const prefs = spec ? preferredByKind[spec.kind] ?? [] : [];
    const ownedPick =
      ownedMaterials && ownedPurities
        ? prefs.map((id) => allowed.find((m) => m.id === id && getMaterialQtyFromState(ownedMaterials, ownedPurities, m.id) > 0)).find(Boolean) ??
          allowed.find((m) => getMaterialQtyFromState(ownedMaterials, ownedPurities, m.id) > 0)
        : undefined;
    const chosen =
      ownedPick ??
      prefs.map((id) => allowed.find((m) => m.id === id)).find(Boolean) ??
      allowed[0] ??
      CRAFT_MATERIALS[0];
    const purity = ownedPurities
      ? pickBestOwnedPurityFromBuckets(ownedPurities[chosen.id], 'Standard')
      : ('Standard' as MaterialPurityId);
    return {
      material: chosen,
      purity,
    };
  });
}

const SILO_FAMILIES: ('All' | MaterialFamily)[] = [
  'All',
  'Metals & Alloys',
  'Hardwoods & Shafts',
  'Hides & Scales',
  'Monster Cores',
  'Gemstones & Runes',
  'Forge Fuels & Fluxes',
];

function formatRange(r: ProjectedStatRange, suffix = '', prefix = ''): string {
  if (r.min === r.max) {
    const sign = prefix && r.min > 0 ? prefix : '';
    return `${sign}${r.min}${suffix}`;
  }
  const signMin = prefix && r.min > 0 ? prefix : '';
  const signMax = prefix && r.max > 0 ? prefix : '';
  return `${signMin}${r.min}${suffix} – ${signMax}${r.max}${suffix}`;
}

function useDropdownDismiss(onClose: () => void, isOpen: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return containerRef;
}

function EquipmentTypeVisualPicker({
  value,
  onChange,
  unlockedSet,
  freeTestMode,
}: {
  value: EquipmentTypeId;
  onChange: (typeId: EquipmentTypeId) => void;
  unlockedSet: Set<string>;
  freeTestMode: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const handleClose = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);

  const ref = useDropdownDismiss(handleClose, open);

  const countsByType = useMemo(() => {
    const map: Record<string, { total: number; unlocked: number }> = {};
    for (const b of ALL_BLUEPRINTS) {
      if (!map[b.typeId]) map[b.typeId] = { total: 0, unlocked: 0 };
      map[b.typeId].total += 1;
      if (unlockedSet.has(b.id)) map[b.typeId].unlocked += 1;
    }
    return map;
  }, [unlockedSet]);

  const selectedSpec = EQUIPMENT_TYPES.find((t) => t.id === value) ?? EQUIPMENT_TYPES[0];
  const selectedCounts = countsByType[selectedSpec.id] ?? { total: 0, unlocked: 0 };

  const filteredTypes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return EQUIPMENT_TYPES;
    return EQUIPMENT_TYPES.filter(
      (t) => t.name.toLowerCase().includes(q) || t.group.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className="w-full px-2.5 py-1.5 min-h-[42px] rounded-lg bg-[#0B0D11] border border-slate-400/20 hover:border-amber-500/50 focus:outline-none focus:border-amber-500/60 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <EquipmentSvg typeId={selectedSpec.id} className="w-7 h-7 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-stone-100 truncate">
              {selectedSpec.name}
            </div>
            <div className="text-[10px] text-stone-400 truncate">
              {selectedSpec.group} ·{' '}
              {freeTestMode
                ? `${selectedCounts.total}`
                : `${selectedCounts.unlocked}/${selectedCounts.total} unlocked`}
            </div>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-stone-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-amber-400' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-[#12151C] border border-amber-500/30 shadow-2xl rounded-xl max-h-72 overflow-y-auto overscroll-contain [transform:translateZ(0)] z-50">
          {EQUIPMENT_TYPES.length > 6 && (
            <div className="sticky top-0 bg-[#12151C] p-2 border-b border-slate-400/15 z-10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search equipment type..."
                  autoFocus
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
            </div>
          )}

          <div className="p-1.5 space-y-1">
            {filteredTypes.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-stone-400">
                No matching equipment types.
              </div>
            ) : (
              filteredTypes.map((t) => {
                const counts = countsByType[t.id] ?? { total: 0, unlocked: 0 };
                const active = t.id === value;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onChange(t.id);
                      handleClose();
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border border-amber-500/45'
                        : 'hover:bg-[#181C24] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EquipmentSvg typeId={t.id} className="w-7 h-7 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-stone-100 truncate">
                          {t.name}
                        </div>
                        <div className="text-[10px] text-stone-400 truncate">
                          {t.group} · {counts.total}
                        </div>
                      </div>
                    </div>
                    {!freeTestMode && (
                      <span
                        className={`font-mono tabular-nums text-[10px] shrink-0 ${
                          counts.unlocked > 0 ? 'text-emerald-400' : 'text-stone-500'
                        }`}
                      >
                        {counts.unlocked}/{counts.total}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function BlueprintVisualPicker({
  selectedBlueprint,
  blueprints,
  unlockedSet,
  freeTestMode,
  onSelect,
}: {
  selectedBlueprint: Blueprint;
  blueprints: Blueprint[];
  unlockedSet: Set<string>;
  freeTestMode: boolean;
  onSelect: (bp: Blueprint) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const handleClose = useCallback(() => {
    setOpen(false);
    setQuery('');
  }, []);

  const ref = useDropdownDismiss(handleClose, open);

  const filteredBlueprints = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return blueprints;
    return blueprints.filter(
      (b) => b.name.toLowerCase().includes(q) || b.tier.toLowerCase().includes(q)
    );
  }, [blueprints, query]);

  if (!freeTestMode && blueprints.length === 0) {
    return (
      <div className="w-full px-3 py-2 min-h-[42px] rounded-lg bg-[#0B0D11] border border-slate-400/15 flex items-center gap-2 text-xs text-stone-400 opacity-85">
        <Lock className="w-4 h-4 text-stone-500 shrink-0" />
        <span className="truncate">
          No unlocked blueprints — unlock one in Research
        </span>
      </div>
    );
  }

  const isSelectedUnlocked = unlockedSet.has(selectedBlueprint.id);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className="w-full px-2.5 py-1.5 min-h-[42px] rounded-lg bg-[#0B0D11] border border-slate-400/20 hover:border-amber-500/50 focus:outline-none focus:border-amber-500/60 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <EquipmentSvg
            typeId={selectedBlueprint.typeId}
            blueprint={selectedBlueprint}
            name={selectedBlueprint.name}
            silhouette={selectedBlueprint.silhouette}
            tier={selectedBlueprint.tier}
            className="w-8 h-8 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              {freeTestMode && !isSelectedUnlocked && (
                <Lock className="w-3 h-3 text-stone-500 shrink-0" />
              )}
              <span className="text-xs font-semibold text-stone-100 truncate">
                {selectedBlueprint.name}
              </span>
            </div>
            <div className="text-[10px] font-mono text-stone-400 truncate tabular-nums">
              {selectedBlueprint.tier} · Diff {selectedBlueprint.difficulty} ·{' '}
              {selectedBlueprint.maxMaterialSlots} Slots
            </div>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-stone-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-amber-400' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-[#12151C] border border-amber-500/30 shadow-2xl rounded-xl max-h-72 overflow-y-auto overscroll-contain [transform:translateZ(0)] z-50">
          {blueprints.length > 6 && (
            <div className="sticky top-0 bg-[#12151C] p-2 border-b border-slate-400/15 z-10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search blueprint..."
                  autoFocus
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
            </div>
          )}

          <div className="p-1.5 space-y-1">
            {filteredBlueprints.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-stone-400">
                No matching blueprints.
              </div>
            ) : (
              filteredBlueprints.map((b) => {
                const active = b.id === selectedBlueprint.id;
                const unlocked = unlockedSet.has(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSelect(b);
                      handleClose();
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border border-amber-500/45'
                        : 'hover:bg-[#181C24] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EquipmentSvg
                        typeId={b.typeId}
                        blueprint={b}
                        name={b.name}
                        silhouette={b.silhouette}
                        tier={b.tier}
                        className="w-8 h-8 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!unlocked && (
                            <Lock className="w-3 h-3 text-stone-500 shrink-0" />
                          )}
                          <span className="text-xs font-semibold text-stone-100 truncate">
                            {b.name}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-stone-400 truncate tabular-nums">
                          {b.tier} · Diff {b.difficulty} · {b.maxMaterialSlots} Slots
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-amber-300 shrink-0 tabular-nums">
                      {b.tier}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MaterialVisualPicker({
  selectedMaterial,
  selectedValueId,
  materials,
  getOwnedQty,
  freeTestMode,
  onSelect,
  onHoverMaterial,
  allowNone = false,
  noneLabel = 'None',
  noneIcon,
  emptyLabel = 'None owned in Silo',
  searchPlaceholder = 'Search material, tier, or stat...',
}: {
  selectedMaterial: Material | null;
  selectedValueId: string;
  materials: Material[];
  getOwnedQty: (id: string) => number;
  freeTestMode: boolean;
  onSelect: (id: string) => void;
  onHoverMaterial?: (material: Material | null, anchorEl?: HTMLElement | null) => void;
  allowNone?: boolean;
  noneLabel?: string;
  noneIcon?: ReactNode;
  emptyLabel?: string;
  searchPlaceholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const handleClose = useCallback(() => {
    setOpen(false);
    setQuery('');
    onHoverMaterial?.(null);
  }, [onHoverMaterial]);

  useEffect(() => {
    if (!open) onHoverMaterial?.(null);
    return () => onHoverMaterial?.(null);
  }, [open, onHoverMaterial]);

  const ref = useDropdownDismiss(handleClose, open);

  const filteredMaterials = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.family.toLowerCase().includes(q) ||
        `tier ${m.tier}`.includes(q) ||
        m.statBiases.some((sb) => sb.toLowerCase().includes(q))
    );
  }, [materials, query]);

  const noOwnedChoices = !freeTestMode && !allowNone && materials.length === 0;
  const selectedOwned = selectedMaterial ? getOwnedQty(selectedMaterial.id) : 0;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={`w-full px-2.5 py-1.5 min-h-[40px] rounded-md bg-[#0B0D11] border focus:outline-none flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
          noOwnedChoices
            ? 'border-rose-500/35 text-rose-300'
            : 'border-slate-400/20 hover:border-amber-500/50 focus:border-amber-500/60'
        }`}
      >
        {noOwnedChoices ? (
          <div className="flex items-center gap-2 min-w-0">
            <Package className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-xs text-rose-300 truncate">{emptyLabel}</span>
          </div>
        ) : selectedMaterial ? (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <MaterialIconSvg material={selectedMaterial} className="w-7 h-7 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-stone-100 truncate">
                {selectedMaterial.name}
              </div>
              <div className="text-[10px] font-mono text-stone-400 truncate tabular-nums">
                T{selectedMaterial.tier} · {selectedMaterial.family.split(' ')[0]} ·{' '}
                <span className={selectedOwned > 0 || freeTestMode ? 'text-emerald-300' : 'text-rose-400'}>
                  {freeTestMode ? 'Free-Test' : `Own ${selectedOwned}`}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {noneIcon}
            <span className="text-xs text-stone-300 truncate">{noneLabel}</span>
          </div>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-amber-400' : ''
          }`}
        />
      </button>

      {open && (
        <div
          onScroll={() => onHoverMaterial?.(null)}
          className="absolute left-0 right-0 mt-1.5 bg-[#12151C] border border-amber-500/30 shadow-2xl rounded-xl max-h-72 overflow-y-auto overscroll-contain [transform:translateZ(0)] z-50 min-w-[260px]"
        >
          {materials.length > 6 && (
            <div className="sticky top-0 bg-[#12151C] p-2 border-b border-slate-400/15 z-10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  autoFocus
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>
            </div>
          )}

          <div className="p-1.5 space-y-1">
            {allowNone && (
              <button
                type="button"
                onMouseEnter={() => onHoverMaterial?.(null)}
                onClick={() => {
                  onSelect('none');
                  handleClose();
                }}
                className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                  selectedValueId === 'none'
                    ? 'bg-amber-500/15 border border-amber-500/45'
                    : 'hover:bg-[#181C24] border border-transparent'
                }`}
              >
                {noneIcon}
                <span className="text-xs text-stone-200 truncate">{noneLabel}</span>
              </button>
            )}

            {filteredMaterials.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-stone-400">
                {materials.length === 0
                  ? `${emptyLabel}. Gather on expeditions or smelt in the Crucible.`
                  : 'No materials match your search.'}
              </div>
            ) : (
              filteredMaterials.map((m) => {
                const qty = getOwnedQty(m.id);
                const active = m.id === selectedValueId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onMouseEnter={(e) => onHoverMaterial?.(m, e.currentTarget)}
                    onFocus={(e) => onHoverMaterial?.(m, e.currentTarget)}
                    onMouseLeave={() => onHoverMaterial?.(null)}
                    onClick={() => {
                      onSelect(m.id);
                      handleClose();
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border border-amber-500/45'
                        : 'hover:bg-[#181C24] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MaterialIconSvg material={m} className="w-8 h-8 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-stone-100 truncate">
                          {m.name}
                        </div>
                        <div className="text-[10px] text-stone-400 truncate">
                          Tier {m.tier} · {m.statBiases[0]}
                          {m.optimalHeat > 0 ? ` · ${m.optimalHeat}°` : ''}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                        qty > 0 ? 'text-emerald-300' : 'text-stone-500'
                      }`}
                    >
                      Own {qty}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MaterialHoverCard({
  material,
  anchorRect,
  ownedQty,
  freeTestMode,
}: {
  material: Material;
  anchorRect: { left: number; right: number; top: number; bottom: number };
  ownedQty: number;
  freeTestMode: boolean;
}) {
  if (typeof window === 'undefined') return null;

  const cardWidth = 336;
  const estHeight = 320;
  const margin = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const fitsRight = anchorRect.right + margin + cardWidth <= vw - margin;
  const left = fitsRight
    ? anchorRect.right + margin
    : Math.max(margin, anchorRect.left - margin - cardWidth);
  const top = Math.max(
    margin,
    Math.min(anchorRect.top - 8, vh - estHeight - margin)
  );

  const roleBadge =
    material.forgeRole === 'fuel'
      ? 'Hearth Fuel'
      : material.forgeRole === 'flux'
      ? 'Crucible Flux'
      : material.forgeRole === 'quench'
      ? 'Quench Medium'
      : material.family;

  const needsSocket =
    material.family === 'Monster Cores' || material.family === 'Gemstones & Runes';

  return (
    <div
      style={{ left, top, width: cardWidth }}
      className="fixed z-[95] pointer-events-none rounded-xl border border-amber-500/45 bg-[#0F131B] shadow-2xl p-3.5 space-y-2.5 text-xs"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <MaterialIconSvg material={material} className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-[#F3EFE6] truncate">
              {material.name}
            </div>
            <div className="text-[11px] font-mono text-stone-400">
              Tier {material.tier} · {material.rarityLabel} ·{' '}
              <span className="text-sky-300">{roleBadge}</span>
            </div>
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold shrink-0 ${
            freeTestMode || ownedQty > 0
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
          }`}
        >
          {freeTestMode ? 'Free-Test' : `Own ${ownedQty}`}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5 text-[10.5px] font-mono">
        <div className="rounded-md bg-[#181C24] border border-slate-400/15 px-2 py-1.5">
          <div className="text-[9px] text-stone-400 uppercase">Heat</div>
          <div className="font-semibold text-orange-300 tabular-nums">
            {material.optimalHeat > 0 ? `${material.optimalHeat}°` : 'Ambient'}
          </div>
        </div>
        <div className="rounded-md bg-[#181C24] border border-slate-400/15 px-2 py-1.5">
          <div className="text-[9px] text-stone-400 uppercase">Instability</div>
          <div
            className={`font-semibold tabular-nums ${
              material.instability >= 18
                ? 'text-rose-300'
                : material.instability > 0
                ? 'text-amber-300'
                : 'text-emerald-300'
            }`}
          >
            {material.instability > 0 ? `+${material.instability}%` : '0% Safe'}
          </div>
        </div>
        <div className="rounded-md bg-[#181C24] border border-slate-400/15 px-2 py-1.5">
          <div className="text-[9px] text-stone-400 uppercase">Density</div>
          <div className="font-semibold text-stone-100 tabular-nums">{material.density} kg</div>
        </div>
        <div className="rounded-md bg-[#181C24] border border-slate-400/15 px-2 py-1.5">
          <div className="text-[9px] text-stone-400 uppercase">Value</div>
          <div className="font-semibold text-amber-300 tabular-nums">
            {material.baseMarketCost}g
          </div>
        </div>
      </div>

      {material.statBiases.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
            Equipment Stat Effects
          </div>
          <div className="flex flex-wrap gap-1">
            {material.statBiases.map((sb) => (
              <span
                key={sb}
                className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10.5px] font-medium text-sky-200"
              >
                {sb}
              </span>
            ))}
          </div>
        </div>
      )}

      {material.specialEffects.length > 0 && (
        <div className="rounded-lg bg-[#181C24] border border-amber-500/25 p-2 space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Special Forge &amp; Combat Effects</span>
          </div>
          <ul className="space-y-0.5 text-[11px] text-stone-200 leading-snug">
            {material.specialEffects.map((eff) => (
              <li key={eff} className="flex items-start gap-1.5">
                <span className="text-amber-400 shrink-0">•</span>
                <span>{eff}</span>
              </li>
            ))}
          </ul>
          {needsSocket && (
            <div className="text-[10px] text-purple-300 pt-0.5">
              Slot into a Monster Core / Gemstone / Runic socket to awaken full affixes.
            </div>
          )}
        </div>
      )}

      <div className="border-t border-slate-400/15 pt-1.5 space-y-0.5 text-[10.5px]">
        {material.buyerAppeals.length > 0 && (
          <div className="text-stone-300 truncate">
            <span className="text-stone-500">Appeals to: </span>
            {material.buyerAppeals.join(', ')}
          </div>
        )}
        <div className="text-stone-400 italic leading-snug line-clamp-2">{material.lore}</div>
      </div>
    </div>
  );
}

function getOwnedPurityCount(
  materialId: string,
  purity: MaterialPurityId,
  materialPurities: Record<string, Partial<Record<MaterialPurityId, number>>>,
  materialsTotal: Record<string, number>
): number {
  const buckets = materialPurities[materialId];
  const direct = buckets?.[purity] ?? 0;
  if (direct > 0) return direct;
  if (purity === 'Standard') {
    const bucketSum = buckets
      ? ALL_PURITY_IDS.reduce((s, id) => s + (buckets[id] ?? 0), 0)
      : 0;
    const total = materialsTotal[materialId] ?? 0;
    if (bucketSum === 0 && total > 0) return total;
  }
  return 0;
}

function PurityVisualPicker({
  selectedPurity,
  materialId,
  materialPurities,
  materialsTotal,
  freeTestMode,
  onSelect,
  disabled = false,
  disabledLabel = 'None selected',
  getSubtitle,
  ariaLabel,
}: {
  selectedPurity: MaterialPurityId;
  materialId: string;
  materialPurities: Record<string, Partial<Record<MaterialPurityId, number>>>;
  materialsTotal: Record<string, number>;
  freeTestMode: boolean;
  onSelect: (purity: MaterialPurityId) => void;
  disabled?: boolean;
  disabledLabel?: string;
  getSubtitle: (purity: MaterialPurityId) => string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const handleClose = useCallback(() => setOpen(false), []);
  const ref = useDropdownDismiss(handleClose, open);

  const visibleTiers = useMemo(() => {
    if (freeTestMode) {
      return PURITY_TIERS.map((tier) => ({
        tier,
        owned: getOwnedPurityCount(materialId, tier.id, materialPurities, materialsTotal),
      }));
    }
    return PURITY_TIERS.map((tier) => ({
      tier,
      owned: getOwnedPurityCount(materialId, tier.id, materialPurities, materialsTotal),
    })).filter((entry) => entry.owned > 0);
  }, [freeTestMode, materialId, materialPurities, materialsTotal]);

  const activeEntry =
    visibleTiers.find((entry) => entry.tier.id === selectedPurity) ?? visibleTiers[0] ?? null;
  const displayTier = activeEntry?.tier ?? PURITY_TIERS.find((p) => p.id === selectedPurity) ?? PURITY_TIERS[2];
  const displaySpec = PURITY_GRADE_SPECS[displayTier.id];
  const displayOwned = activeEntry?.owned ?? 0;
  const noOwnedPurities = !freeTestMode && !disabled && visibleTiers.length === 0;

  if (disabled) {
    return (
      <div
        aria-label={ariaLabel}
        className="w-full px-2.5 py-1.5 min-h-[40px] rounded-md bg-[#0B0D11]/60 border border-slate-400/10 flex items-center gap-2 text-xs text-stone-500 cursor-not-allowed"
      >
        <span className="w-6 h-6 rounded bg-[#181C24] border border-slate-400/15 flex items-center justify-center text-[10px] font-mono shrink-0">
          —
        </span>
        <span className="truncate">{disabledLabel}</span>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full px-2.5 py-1.5 min-h-[40px] rounded-md bg-[#0B0D11] border focus:outline-none flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
          noOwnedPurities
            ? 'border-rose-500/35 text-rose-300'
            : 'border-slate-400/20 hover:border-amber-500/50 focus:border-amber-500/60'
        }`}
      >
        {noOwnedPurities ? (
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-md border border-rose-500/35 bg-rose-950/30 flex items-center justify-center text-[10px] font-mono font-bold text-rose-300 shrink-0">
              0
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-rose-300 truncate">No grades in Silo</div>
              <div className="text-[10px] text-rose-400/80 truncate">Gather or buy this material</div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className={`w-7 h-7 rounded-md border flex items-center justify-center text-[10px] font-mono font-bold tabular-nums shrink-0 ${displaySpec.badgeClass}`}
            >
              Q{displayTier.grade}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`text-xs font-semibold truncate ${displaySpec.textClass}`}>
                  {displayTier.id}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-stone-400 shrink-0">
                  · {freeTestMode ? 'Sandbox' : `Own ${displayOwned}`}
                </span>
              </div>
              <div className="text-[10px] text-stone-400 truncate">
                {getSubtitle(displayTier.id)}
              </div>
            </div>
          </div>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-amber-400' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-[#12151C] border border-amber-500/30 shadow-2xl rounded-xl overflow-hidden z-50 min-w-[250px]">
          <div className="px-3 py-1.5 border-b border-slate-400/15 bg-[#0E1117] flex items-center justify-between text-[10px] uppercase tracking-wider text-stone-400">
            <span>{freeTestMode ? 'All Material Grades' : 'Available Owned Grades'}</span>
            <span className="font-mono tabular-nums">{visibleTiers.length}</span>
          </div>
          <div className="p-1.5 space-y-1 max-h-64 overflow-y-auto overscroll-contain [transform:translateZ(0)]">
            {visibleTiers.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-stone-400">
                No purity grades owned for this material in your Silo.
              </div>
            ) : (
              visibleTiers.map(({ tier, owned }) => {
                const spec = PURITY_GRADE_SPECS[tier.id];
                const active = tier.id === displayTier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      onSelect(tier.id);
                      handleClose();
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border border-amber-500/45'
                        : 'hover:bg-[#181C24] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-md border flex items-center justify-center text-[10px] font-mono font-bold tabular-nums shrink-0 ${spec.badgeClass}`}
                      >
                        Q{tier.grade}
                      </span>
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold truncate ${spec.textClass}`}>
                          {tier.id}
                        </div>
                        <div className="text-[10px] text-stone-400 truncate">
                          {getSubtitle(tier.id)}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                        freeTestMode
                          ? 'text-stone-400'
                          : owned > 0
                            ? 'text-emerald-300'
                            : 'text-stone-500'
                      }`}
                    >
                      {freeTestMode ? `Q${tier.grade}` : `Own ${owned}`}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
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
    collectForgedItem,
    startSmeltJob,
    dismissSmeltNotice,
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
  const [siloSearch, setSiloSearch] = useState<string>('');
  const [siloFamily, setSiloFamily] = useState<'All' | MaterialFamily>('All');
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
    (buckets?: Partial<Record<MaterialPurityId, number>>, fallback: MaterialPurityId = 'Standard'): MaterialPurityId =>
      pickBestOwnedPurityFromBuckets(buckets, fallback),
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

  const outcomeSpec = lastOutcome
    ? QUALITY_CLASSES.find((q) => q.id === lastOutcome.qualityClass)
    : null;

  const cruciblePower = useMemo(
    () =>
      state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0),
    [state.workshopStations]
  );

  const siloInventoryEntries = useMemo(() => {
    if (activeTab !== 'crucible') return [];
    const q = siloSearch.trim().toLowerCase();
    return MATERIALS.map((mat) => {
      const buckets = state.materialPurities[mat.id];
      const puritySum = buckets
        ? ALL_PURITY_IDS.reduce((sum, pid) => sum + (buckets[pid] ?? 0), 0)
        : 0;
      const totalOwned = Math.max(puritySum, state.materials[mat.id] ?? 0);
      return { mat, buckets, totalOwned };
    })
      .filter(({ totalOwned }) => totalOwned > 0)
      .filter(({ mat }) => siloFamily === 'All' || mat.family === siloFamily)
      .filter(({ mat }) => {
        if (!q) return true;
        return (
          mat.name.toLowerCase().includes(q) ||
          mat.family.toLowerCase().includes(q) ||
          mat.rarityLabel.toLowerCase().includes(q) ||
          mat.statBiases.some((sb) => sb.toLowerCase().includes(q))
        );
      });
  }, [activeTab, state.materialPurities, state.materials, siloSearch, siloFamily]);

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
        <div className="space-y-6">
          {forgeStatusMsg && (
            <div className="rounded-xl border border-amber-500/35 bg-[#1B160D] px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3">
              <span>{forgeStatusMsg}</span>
              <button
                onClick={() => setForgeStatusMsg(null)}
                className="text-stone-400 hover:text-white text-[11px] font-mono shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Panel 1: Crucible Alloy Smelting */}
          <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F3EFE6] flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>Crucible Alloy Smelting</span>
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Refine expedition ores and reagents into shop-locked alloys stored directly in your Workshop Silo.
                </p>
              </div>
              <div className="text-xs font-mono text-emerald-300">
                Workshop Furnace/Crucible Tier: {cruciblePower}
              </div>
            </div>

            {state.activeSmeltJob && (
              <div className="rounded-xl border border-amber-400/45 bg-[#1C160C] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-amber-300">
                    <Timer className="w-4 h-4 animate-pulse" />
                    <span>
                      Crucible Smelting +{state.activeSmeltJob.outputQty}× {state.activeSmeltJob.recipeName}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-amber-200">
                    {formatCraftDuration(state.activeSmeltJob.remainingSeconds)} left
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((state.activeSmeltJob.totalSeconds - state.activeSmeltJob.remainingSeconds) /
                            Math.max(1, state.activeSmeltJob.totalSeconds)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[11px] text-stone-400">
                  Crucible is busy on the furnace workstation — you can inspect recipes, but cannot start another alloy smelt until finished.
                </div>
              </div>
            )}

            {state.completedSmeltNotice && (
              <div className="rounded-xl border border-emerald-500/45 bg-[#102119] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-200">
                <span>
                  Finished smelting <strong>+{state.completedSmeltNotice.outputQty}× {state.completedSmeltNotice.recipeName}</strong> — deposited into your Workshop Silo!
                </span>
                <button
                  onClick={dismissSmeltNotice}
                  className="text-[11px] font-mono text-emerald-300 hover:text-white cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
              {ALLOY_RECIPES.map((rec) => {
                const outputMat = MATERIALS.find((m) => m.id === rec.outputMaterialId);
                const outputOwned = state.materials[rec.outputMaterialId] ?? 0;
                const fuelMat = MATERIALS.find((m) => m.id === rec.fuelMaterialId);
                const fuelOwned = state.materials[rec.fuelMaterialId] ?? 0;
                const fluxMat = rec.fluxMaterialId
                  ? MATERIALS.find((m) => m.id === rec.fluxMaterialId)
                  : null;
                const fluxOwned = rec.fluxMaterialId
                  ? state.materials[rec.fluxMaterialId] ?? 0
                  : 1;

                const hasInputs = rec.inputRequirements.every((req) => {
                  const buckets = state.materialPurities[req.materialId];
                  const pSum = buckets
                    ? ALL_PURITY_IDS.reduce((s, pid) => s + (buckets[pid] ?? 0), 0)
                    : 0;
                  const own = Math.max(pSum, state.materials[req.materialId] ?? 0);
                  return own >= req.qty;
                });
                const hasFuel = fuelOwned >= 1;
                const hasFlux = !rec.fluxMaterialId || fluxOwned >= 1;
                const hasCapacity = cruciblePower >= rec.minFurnaceTier;
                const canSmelt =
                  !state.activeSmeltJob && hasInputs && hasFuel && hasFlux && hasCapacity;
                const smeltEst = computeSmeltDurationEstimate({
                  recipe: rec,
                  fuel: fuelMat ?? null,
                  mainXp: state.xp.mainXp,
                  cruciblePower,
                });

                return (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-400/15 bg-[#181C24] p-4 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-3">
                      {/* Output Alloy Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {outputMat && (
                            <MaterialIconSvg material={outputMat} className="w-11 h-11 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#F3EFE6] truncate">
                              {rec.name}
                            </div>
                            <div className="text-[11px] font-mono text-stone-400">
                              {outputMat ? `Tier ${outputMat.tier} · ${outputMat.rarityLabel}` : 'Alloy'} · Own{' '}
                              <span className="text-emerald-300 font-semibold">{outputOwned}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                            +{rec.outputQty}×
                          </div>
                          <div className="font-mono text-[10px] text-sky-300 tabular-nums inline-flex items-center gap-1">
                            <Timer className="w-3 h-3" />
                            <span>~{formatCraftDuration(smeltEst.totalSeconds)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Input Ingredients */}
                      <div className="space-y-1.5 border-t border-slate-400/10 pt-2.5">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                          Required Ingredients
                        </div>
                        {rec.inputRequirements.map((req) => {
                          const reqMat = MATERIALS.find((m) => m.id === req.materialId);
                          const buckets = state.materialPurities[req.materialId];
                          const pSum = buckets
                            ? ALL_PURITY_IDS.reduce((s, pid) => s + (buckets[pid] ?? 0), 0)
                            : 0;
                          const owned = Math.max(pSum, state.materials[req.materialId] ?? 0);
                          const enough = owned >= req.qty;
                          return (
                            <div
                              key={req.materialId}
                              className="flex items-center justify-between gap-2 rounded-md bg-[#12151C] px-2.5 py-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {reqMat && (
                                  <MaterialIconSvg material={reqMat} className="w-6 h-6 shrink-0" />
                                )}
                                <span className="text-stone-200 truncate">
                                  {reqMat?.name ?? req.materialId}
                                </span>
                              </div>
                              <span
                                className={`font-mono tabular-nums shrink-0 font-semibold ${
                                  enough ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {owned} / {req.qty}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Fuel, Flux & Furnace Tier */}
                      <div className="space-y-1 text-[11px] font-mono border-t border-slate-400/10 pt-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-stone-400 truncate">
                            Fuel: {fuelMat?.name ?? rec.fuelMaterialId}
                          </span>
                          <span className={hasFuel ? 'text-emerald-400' : 'text-rose-400'}>
                            {fuelOwned}/1
                          </span>
                        </div>
                        {fluxMat && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-stone-400 truncate">Flux/Quench: {fluxMat.name}</span>
                            <span className={hasFlux ? 'text-emerald-400' : 'text-rose-400'}>
                              {fluxOwned}/1
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-stone-400">
                            Furnace Tier {rec.minFurnaceTier}+ · {rec.heatBand}°
                          </span>
                          <span className={hasCapacity ? 'text-emerald-400' : 'text-rose-400'}>
                            {hasCapacity ? `Tier ${cruciblePower} Ready` : `Need Tier ${rec.minFurnaceTier}`}
                          </span>
                        </div>
                      </div>

                      <div className="text-[11px] text-stone-400 leading-relaxed">
                        {rec.inheritedEffects.join(' · ')}
                      </div>
                    </div>

                    <button
                      disabled={Boolean(state.activeSmeltJob)}
                      onClick={() => {
                        const res = startSmeltJob(rec.id, smeltEst.totalSeconds);
                        setForgeStatusMsg(res.message);
                        if (res.ok) {
                          onRequestClose?.();
                        }
                      }}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        state.activeSmeltJob
                          ? 'bg-[#12151C] border border-slate-400/20 text-stone-500 cursor-not-allowed'
                          : canSmelt
                          ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer'
                          : 'bg-[#12151C] border border-slate-400/20 text-stone-300 hover:border-amber-500/40 cursor-pointer'
                      }`}
                    >
                      {state.activeSmeltJob
                        ? `Crucible Busy (${formatCraftDuration(state.activeSmeltJob.remainingSeconds)})`
                        : `Smelt +${rec.outputQty}× ${rec.name} (${formatCraftDuration(smeltEst.totalSeconds)})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Panel 2: Workshop Silo Inventory */}
          <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F3EFE6] flex items-center gap-2">
                  <Package className="w-4 h-4 text-sky-300" />
                  <span>Workshop Silo Inventory</span>
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  All owned ores, hardwoods, hides, monster cores, gemstones, and hearth consumables sorted with 6-grade purity counts.
                </p>
              </div>
              <div className="text-xs font-mono text-amber-300 tabular-nums">
                {siloInventoryEntries.length} Shown · {totalSiloSummary.totalUnits} Total Units
              </div>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={siloSearch}
                  onChange={(e) => setSiloSearch(e.target.value)}
                  placeholder="Search owned silo materials by name, family, rarity, or stat bias..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/60"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SILO_FAMILIES.map((fam) => (
                  <button
                    key={fam}
                    onClick={() => setSiloFamily(fam)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      siloFamily === fam
                        ? 'bg-amber-500 text-[#0B0D11]'
                        : 'bg-[#181C24] text-stone-300 hover:text-white'
                    }`}
                  >
                    {fam}
                  </button>
                ))}
              </div>
            </div>

            {siloInventoryEntries.length === 0 ? (
              <div className="rounded-lg border border-slate-400/15 bg-[#181C24] p-6 text-center text-xs text-stone-400">
                No owned materials match this filter in your Workshop Silo. Run expeditions or visit the Town Market to restock.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {siloInventoryEntries.map(({ mat, buckets, totalOwned }) => {
                  const nonZeroPurities = ALL_PURITY_IDS.filter(
                    (pid) => (buckets?.[pid] ?? 0) > 0
                  ).map((pid) => ({
                    pid,
                    count: buckets?.[pid] ?? 0,
                    spec: PURITY_GRADE_SPECS[pid],
                  }));

                  return (
                    <div
                      key={mat.id}
                      className="rounded-xl border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MaterialIconSvg material={mat} className="w-11 h-11 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-xs text-[#F3EFE6] truncate">
                              {mat.name}
                            </div>
                            <div className="text-[11px] font-mono text-stone-400 truncate">
                              Tier {mat.tier} · {mat.rarityLabel}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-sm font-bold text-amber-300 shrink-0">
                          {totalOwned}×
                        </span>
                      </div>

                      <div className="border-t border-slate-400/10 pt-2 flex flex-wrap gap-1.5 text-[10px] font-mono">
                        {nonZeroPurities.length > 0 ? (
                          nonZeroPurities.map(({ pid, count, spec }) => (
                            <span
                              key={pid}
                              className={`px-1.5 py-0.5 rounded border ${spec.badgeClass} tabular-nums`}
                            >
                              {pid}: {count}
                            </span>
                          ))
                        ) : (
                          <span className="text-stone-400 tabular-nums">
                            Stock: {totalOwned}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Blueprint, Free-Mix Material Slots, Fuel/Flux/Quench, XP & Risk */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Blueprint Selector */}
          <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F3EFE6]">
                1. Blueprint &amp; Fixed Slot Quantities
              </h2>
              <div className="flex items-center gap-2 text-xs font-mono">
                {isBlueprintUnlocked ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-400">
                    <Lock className="w-3.5 h-3.5" /> Locked
                  </span>
                )}
                <span className="text-amber-400">
                  · Diff {blueprint.difficulty} · {blueprint.maxMaterialSlots} Slots
                </span>
                {getMaxGemSlotsForTier(blueprint.tier) > 0 && (
                  <span className="px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/35 text-fuchsia-300">
                    {getMaxGemSlotsForTier(blueprint.tier)} Gem Slots
                  </span>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-stone-400 mb-1">
                  Equipment Type ({EQUIPMENT_TYPES.length})
                </label>
                <EquipmentTypeVisualPicker
                  value={selectedType}
                  onChange={handleTypeChange}
                  unlockedSet={unlockedSet}
                  freeTestMode={freeTestMode}
                />
              </div>
              <div>
                <label className="block text-xs text-stone-400 mb-1">
                  Blueprint ({selectableBlueprints.length}{' '}
                  {freeTestMode ? 'in Type' : 'Unlocked'})
                </label>
                <BlueprintVisualPicker
                  selectedBlueprint={blueprint}
                  blueprints={selectableBlueprints}
                  unlockedSet={unlockedSet}
                  freeTestMode={freeTestMode}
                  onSelect={handleSelectBlueprint}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-400/10">
              <div className="flex items-center gap-4 min-w-0">
                <EquipmentSvg
                  typeId={blueprint.typeId}
                  blueprint={blueprint}
                  name={blueprint.name}
                  silhouette={blueprint.silhouette}
                  tier={blueprint.tier}
                  slotColors={slotColors}
                  slotMaterialIds={slotMaterialIds}
                  className="w-16 h-16 shrink-0"
                />
                <div className="text-xs text-stone-300 space-y-1">
                  <div>{blueprint.lore}</div>
                  <div className="text-sky-300">{blueprint.mechanicalNotes}</div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-amber-300/90">
                    <span>Band: {blueprint.archetypeDifficultyBand}</span>
                    <span>·</span>
                    <span>Max Quality: {projection.maxQualityLabel}</span>
                    <span>·</span>
                    <span>
                      {blueprint.primaryStatLabel} Cap: {projection.statCeilingValue}
                    </span>
                  </div>
                  <div className="text-stone-400">
                    {blueprint.isStarter
                      ? 'Starter Blueprint (Available Day 1 · 0g · 0 SP Research)'
                      : `Research Cost: ${Math.max(5, Math.round(blueprint.researchCost.gold * Math.max(0.65, Math.min(1.25, 1 - synergies.researchBonusPct / 150)) * Math.max(0.55, 1 - skillBonuses.researchGoldDiscountPct / 100)))}g · ${Math.max(1, Math.round(prereqStatus.requiredResearchXp * Math.max(0.55, 1 - skillBonuses.researchSpDiscountPct / 100)))} SP · ${blueprint.researchCost.days}d${
                          blueprint.researchCost.prerequisiteName
                            ? ` · Prereq: ${blueprint.researchCost.prerequisiteName}${
                                blueprint.requiredParentQuality
                                  ? ` (${blueprint.requiredParentQuality}+)`
                                  : ''
                              }`
                            : ''
                        } · Req Lv ${blueprint.requiredMainXpLevel}/${blueprint.requiredTypeXpLevel}`}
                  </div>
                </div>
              </div>

              {!freeTestMode && !isBlueprintUnlocked && (
                <button
                  onClick={handleQuickResearch}
                  disabled={!prereqStatus.ok}
                  title={prereqStatus.reason ?? undefined}
                  className="px-3 py-2 rounded-lg border border-amber-500/50 bg-[#181C24] hover:bg-amber-500/15 disabled:opacity-45 text-xs font-semibold text-amber-300 shrink-0 cursor-pointer"
                >
                  {state.activeResearch?.blueprintId === blueprint.id
                    ? 'Researching...'
                    : !prereqStatus.ok
                    ? 'Prereqs Unmet'
                    : `Queue Research (${Math.max(5, Math.round(blueprint.researchCost.gold * Math.max(0.65, 1 - synergies.researchBonusPct / 150) * Math.max(0.55, 1 - skillBonuses.researchGoldDiscountPct / 100)))}g + ${Math.max(1, Math.round(prereqStatus.requiredResearchXp * Math.max(0.55, 1 - skillBonuses.researchSpDiscountPct / 100)))} SP)`}
                </button>
              )}
            </div>
          </section>

          {/* 2. Typed & Specialized Socket Material Slots + Partitioned Fuel, Flux & Quench */}
          <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F3EFE6]">
                2. Materials, Sockets, Fuel, Flux &amp; Quench
              </h2>
              <span className="text-xs text-stone-400">
                {blueprint.slotSpecs.some((s) => isSpecializedSocket(s.kind))
                  ? 'Specialized sockets awaken elemental & arcane affixes'
                  : 'Starter structural slots (no core/gem sockets)'}
              </span>
            </div>

            <div className="space-y-3">
              {slots.map((slot, idx) => {
                const qty = blueprint.slotQuantities[idx] ?? 1;
                const spec = blueprint.slotSpecs[idx];
                const specialized = spec ? isSpecializedSocket(spec.kind) : false;
                const allowedMaterials = getAllowedMaterialsForSlot(spec);
                const selectableMaterials = freeTestMode
                  ? allowedMaterials
                  : allowedMaterials.filter((m) => getMaterialOwnedQty(m.id) > 0);
                const owned = getMaterialOwnedQty(slot.material.id);
                const purityOwned = state.materialPurities[slot.material.id]?.[slot.purity] ?? 0;
                const enough = freeTestMode || owned >= qty;
                const displaySelectedMaterial =
                  freeTestMode || selectableMaterials.some((m) => m.id === slot.material.id)
                    ? slot.material
                    : selectableMaterials[0] ?? null;
                return (
                  <div
                    key={idx}
                    className={`grid sm:grid-cols-12 gap-2.5 items-center rounded-lg border p-3 ${
                      specialized
                        ? 'bg-[#191524] border-purple-500/30'
                        : 'bg-[#181C24] border-slate-400/10'
                    }`}
                  >
                    <div
                      onMouseEnter={(e) => handleHoverMaterial(slot.material, e.currentTarget)}
                      onMouseLeave={() => handleHoverMaterial(null)}
                      className="sm:col-span-3 flex items-center gap-2.5 min-w-0 rounded-md p-0.5 hover:bg-white/[0.03] transition-colors cursor-help"
                    >
                      <MaterialIconSvg material={slot.material} className="w-9 h-9 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-stone-200 truncate">
                            {spec?.label ?? `Slot ${idx + 1}`}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono">
                          <span className={specialized ? 'text-purple-300' : 'text-stone-400'}>
                            {spec ? getSlotSocketBadge(spec.kind) : 'Slot'}
                          </span>
                          <span>·</span>
                          <span className={enough ? 'text-amber-400' : 'text-rose-400'}>
                            {qty}u {!freeTestMode && `(${owned})`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-5">
                      <MaterialVisualPicker
                        selectedMaterial={displaySelectedMaterial}
                        selectedValueId={displaySelectedMaterial?.id ?? ''}
                        materials={selectableMaterials}
                        getOwnedQty={getMaterialOwnedQty}
                        freeTestMode={freeTestMode}
                        onSelect={(matId) => updateSlotMaterial(idx, matId)}
                        onHoverMaterial={handleHoverMaterial}
                        emptyLabel={`No owned ${spec?.label ?? 'slot'} material`}
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <PurityVisualPicker
                        selectedPurity={slot.purity}
                        materialId={slot.material.id}
                        materialPurities={state.materialPurities}
                        materialsTotal={state.materials}
                        freeTestMode={freeTestMode}
                        onSelect={(purity) => updateSlotPurity(idx, purity)}
                        ariaLabel={`${spec?.label ?? `Slot ${idx + 1}`} Quality`}
                        getSubtitle={(purity) => {
                          const tierMeta = PURITY_TIERS.find((p) => p.id === purity);
                          const gSpec = PURITY_GRADE_SPECS[purity];
                          return `${tierMeta?.statMod ?? '+0% Stats'} · ${gSpec.classBreakthroughMult}× Odds`;
                        }}
                      />
                      {!freeTestMode && enough && purityOwned < qty && (
                        <div className="text-[10px] text-amber-300/90 mt-0.5">
                          Uses available silo grades on strike
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Separate 1: Hearth Fuel */}
              {(() => {
                const fuelOwnedTotal = getMaterialOwnedQty(fuel.id);
                const fuelPurityOwned = state.materialPurities[fuel.id]?.[fuelPurity] ?? 0;
                const fuelHint: Record<MaterialPurityId, string> = {
                  Cracked: '-6° Heat · +4% Slag · +10% Time',
                  Impure: '-3° Heat · +2% Slag · +5% Time',
                  Standard: 'Baseline Heat & Burn',
                  Pure: '+5° Heat · -2% Slag · -6% Time',
                  Radiant: '+10° Heat · -4% Slag · -12% Time',
                  Primordial: '+16° Heat · -6% Slag · -18% Time',
                };
                return (
                  <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-orange-500/25 p-3">
                    <div
                      onMouseEnter={(e) => handleHoverMaterial(fuel, e.currentTarget)}
                      onMouseLeave={() => handleHoverMaterial(null)}
                      className="sm:col-span-3 flex items-center gap-2.5 rounded-md p-0.5 hover:bg-white/[0.03] transition-colors cursor-help"
                    >
                      <MaterialIconSvg material={fuel} className="w-9 h-9 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-semibold text-orange-300">
                          <Flame className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Hearth Fuel</span>
                        </div>
                        <div className="text-[11px] text-stone-400">
                          Needs {consumableUnits}× {!freeTestMode && `(Own ${fuelOwnedTotal})`}
                        </div>
                      </div>
                    </div>
                    <div className="sm:col-span-5">
                      <MaterialVisualPicker
                        selectedMaterial={
                          freeTestMode || selectableFuels.some((f) => f.id === fuel.id)
                            ? fuel
                            : selectableFuels[0] ?? null
                        }
                        selectedValueId={fuelId}
                        materials={selectableFuels}
                        getOwnedQty={getMaterialOwnedQty}
                        freeTestMode={freeTestMode}
                        onSelect={setFuelId}
                        onHoverMaterial={handleHoverMaterial}
                        emptyLabel="No Hearth Fuel owned in Silo"
                        searchPlaceholder="Search hearth fuel..."
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <PurityVisualPicker
                        selectedPurity={fuelPurity}
                        materialId={fuel.id}
                        materialPurities={state.materialPurities}
                        materialsTotal={state.materials}
                        freeTestMode={freeTestMode}
                        onSelect={setFuelPurity}
                        ariaLabel="Hearth Fuel Quality"
                        getSubtitle={(purity) => fuelHint[purity]}
                      />
                      {!freeTestMode && fuelOwnedTotal >= consumableUnits && fuelPurityOwned < consumableUnits && (
                        <div className="text-[10px] text-amber-300/90 mt-0.5">
                          Uses available silo grades on strike
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Separate 2: Crucible Flux */}
              {(() => {
                const fluxOwnedTotal = flux ? getMaterialOwnedQty(flux.id) : 0;
                const fluxPurityOwned = flux ? (state.materialPurities[flux.id]?.[fluxPurity] ?? 0) : 0;
                const fluxHint: Record<MaterialPurityId, string> = {
                  Cracked: '0.72× Slag Mitigation',
                  Impure: '0.88× Slag Mitigation',
                  Standard: '1.00× Slag Mitigation',
                  Pure: '1.24× Slag Mitigation',
                  Radiant: '1.50× Slag Mitigation',
                  Primordial: '1.85× Slag Mitigation',
                };
                return (
                  <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-slate-400/20 p-3">
                    <div
                      onMouseEnter={(e) => flux && handleHoverMaterial(flux, e.currentTarget)}
                      onMouseLeave={() => handleHoverMaterial(null)}
                      className={`sm:col-span-3 flex items-center gap-2.5 rounded-md p-0.5 ${
                        flux ? 'hover:bg-white/[0.03] transition-colors cursor-help' : ''
                      }`}
                    >
                      {flux ? (
                        <MaterialIconSvg material={flux} className="w-9 h-9 shrink-0" />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[#0B0D11] border border-slate-400/20 flex items-center justify-center shrink-0">
                          <FlaskConical className="w-4 h-4 text-stone-500" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-semibold text-stone-200">
                          <FlaskConical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                          <span className="truncate">Crucible Flux</span>
                        </div>
                        <div className="text-[11px] text-stone-400">
                          Reduces slag {flux && !freeTestMode ? `(Own ${fluxOwnedTotal})` : '(Optional)'}
                        </div>
                      </div>
                    </div>
                    <div className="sm:col-span-5">
                      <MaterialVisualPicker
                        selectedMaterial={flux}
                        selectedValueId={fluxId}
                        materials={selectableFluxes}
                        getOwnedQty={getMaterialOwnedQty}
                        freeTestMode={freeTestMode}
                        onSelect={setFluxId}
                        onHoverMaterial={handleHoverMaterial}
                        allowNone
                        noneLabel="No Crucible Flux (0g · Standard Impurity Risk)"
                        noneIcon={
                          <div className="w-7 h-7 rounded-md bg-[#181C24] border border-slate-400/20 flex items-center justify-center shrink-0">
                            <FlaskConical className="w-3.5 h-3.5 text-stone-500" />
                          </div>
                        }
                        emptyLabel="No Crucible Flux owned in Silo"
                        searchPlaceholder="Search crucible flux..."
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <PurityVisualPicker
                        selectedPurity={fluxPurity}
                        materialId={flux?.id ?? ''}
                        materialPurities={state.materialPurities}
                        materialsTotal={state.materials}
                        freeTestMode={freeTestMode}
                        onSelect={setFluxPurity}
                        disabled={!flux}
                        disabledLabel="None (Select Flux first)"
                        ariaLabel="Crucible Flux Quality"
                        getSubtitle={(purity) => fluxHint[purity]}
                      />
                      {flux && !freeTestMode && fluxOwnedTotal >= 1 && fluxPurityOwned < 1 && (
                        <div className="text-[10px] text-amber-300/90 mt-0.5">
                          Uses available silo grades on strike
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Separate 3: Quench Medium */}
              {(() => {
                const quenchOwnedTotal = quench ? getMaterialOwnedQty(quench.id) : 0;
                const quenchPurityOwned = quench
                  ? (state.materialPurities[quench.id]?.[quenchPurity] ?? 0)
                  : 0;
                const quenchHint: Record<MaterialPurityId, string> = {
                  Cracked: '0.74× Crack & Trait Power',
                  Impure: '0.90× Crack & Trait Power',
                  Standard: '1.00× Crack & Trait Power',
                  Pure: '1.22× Crack & Trait Power',
                  Radiant: '1.46× Crack & Trait Power',
                  Primordial: '1.75× Crack & Trait Power',
                };
                return (
                  <div className="grid sm:grid-cols-12 gap-2.5 items-center rounded-lg bg-[#181C24] border border-sky-500/25 p-3">
                    <div
                      onMouseEnter={(e) => quench && handleHoverMaterial(quench, e.currentTarget)}
                      onMouseLeave={() => handleHoverMaterial(null)}
                      className={`sm:col-span-3 flex items-center gap-2.5 rounded-md p-0.5 ${
                        quench ? 'hover:bg-white/[0.03] transition-colors cursor-help' : ''
                      }`}
                    >
                      {quench ? (
                        <MaterialIconSvg material={quench} className="w-9 h-9 shrink-0" />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[#0B0D11] border border-slate-400/20 flex items-center justify-center shrink-0">
                          <Waves className="w-4 h-4 text-stone-500" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-semibold text-sky-300">
                          <Waves className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Quench Medium</span>
                        </div>
                        <div className="text-[11px] text-stone-400">
                          Traits vs. cracks{' '}
                          {quench && !freeTestMode ? `(Own ${quenchOwnedTotal})` : '(Optional)'}
                        </div>
                      </div>
                    </div>
                    <div className="sm:col-span-5">
                      <MaterialVisualPicker
                        selectedMaterial={quench}
                        selectedValueId={quenchId}
                        materials={selectableQuenches}
                        getOwnedQty={getMaterialOwnedQty}
                        freeTestMode={freeTestMode}
                        onSelect={setQuenchId}
                        onHoverMaterial={handleHoverMaterial}
                        allowNone
                        noneLabel="Plain Water Trough (0g · +0% Trait Bonus)"
                        noneIcon={
                          <div className="w-7 h-7 rounded-md bg-[#181C24] border border-slate-400/20 flex items-center justify-center shrink-0">
                            <Waves className="w-3.5 h-3.5 text-stone-500" />
                          </div>
                        }
                        emptyLabel="No Quench Medium owned in Silo"
                        searchPlaceholder="Search quench medium..."
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <PurityVisualPicker
                        selectedPurity={quenchPurity}
                        materialId={quench?.id ?? ''}
                        materialPurities={state.materialPurities}
                        materialsTotal={state.materials}
                        freeTestMode={freeTestMode}
                        onSelect={setQuenchPurity}
                        disabled={!quench}
                        disabledLabel="Plain Water (Default Standard)"
                        ariaLabel="Quench Medium Quality"
                        getSubtitle={(purity) => quenchHint[purity]}
                      />
                      {quench && !freeTestMode && quenchOwnedTotal >= 1 && quenchPurityOwned < 1 && (
                        <div className="text-[10px] text-amber-300/90 mt-0.5">
                          Uses available silo grades on strike
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>

          {/* 3. 3-Tier XP, Forged Hammer & Risk Modifiers */}
          <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#F3EFE6]">
                3. Three-Tier Experience, Hammer &amp; Risk Modifiers
              </h2>
              <span className="text-xs font-mono text-stone-400">
                {freeTestMode ? 'Sandbox Sliders' : 'Live Character XP'}
              </span>
            </div>

            {freeTestMode ? (
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { label: 'Main Blacksmith XP', value: sandboxMainXp, set: setSandboxMainXp, min: 1, max: 200, unit: 'Lv' },
                  { label: `${blueprint.typeName} Type XP`, value: sandboxTypeXp, set: setSandboxTypeXp, min: 1, max: 200, unit: 'Lv' },
                  { label: 'Blueprint-Specific XP', value: sandboxBlueprintXp, set: setSandboxBlueprintXp, min: 0, max: 150, unit: 'Lv' },
                  { label: 'Equipped Forge Hammer Tier', value: sandboxHammerTier, set: setSandboxHammerTier, min: 1, max: 10, unit: 'Tier' },
                ].map((ctrl) => (
                  <div key={ctrl.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-stone-300">{ctrl.label}</span>
                      <span className="font-mono tabular-nums text-amber-400">
                        {ctrl.unit === 'Tier' ? `Tier +${ctrl.value} / ${ctrl.max}` : `Lv ${ctrl.value} / ${ctrl.max}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={ctrl.value}
                      onChange={(e) => ctrl.set(Number(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-stone-400">
                      <span>Main Level</span>
                      <span className="font-mono text-[10px] text-fuchsia-300">
                        +{getMainLevelSpReward(activeMainXp)} SP/Lv
                      </span>
                    </div>
                    <div className="font-mono text-base font-semibold text-amber-300">
                      Lv {activeMainXp} <span className="text-[11px] text-stone-500">/200</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                      <div
                        className="h-full bg-sky-400"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (state.xp.mainProgress /
                                Math.max(1, getMainXpRequiredForNextLevel(activeMainXp))) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-stone-400">
                      {state.xp.mainProgress}/{getMainXpRequiredForNextLevel(activeMainXp)} XP (Hardest)
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-stone-400">
                      <span className="truncate">{blueprint.typeName}</span>
                      <span className="font-mono text-[10px] text-fuchsia-300 shrink-0">
                        +{SKILL_POINTS_PER_LEVEL.type} SP/Lv
                      </span>
                    </div>
                    <div className="font-mono text-base font-semibold text-amber-300">
                      Lv {activeTypeXp} <span className="text-[11px] text-stone-500">/200</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                      <div
                        className="h-full bg-amber-400"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              ((state.xp.typeProgress[blueprint.typeId] ?? 0) /
                                Math.max(1, getTypeXpRequiredForNextLevel(activeTypeXp))) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-stone-400">
                      {state.xp.typeProgress[blueprint.typeId] ?? 0}/
                      {getTypeXpRequiredForNextLevel(activeTypeXp)} XP
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-stone-400">
                      <span>Blueprint Lv</span>
                      <span className="font-mono text-[10px] text-fuchsia-300">
                        +{SKILL_POINTS_PER_LEVEL.blueprint} SP/Lv
                      </span>
                    </div>
                    <div className="font-mono text-base font-semibold text-amber-300">
                      Lv {activeBlueprintXp} <span className="text-[11px] text-stone-500">/150</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                      <div
                        className="h-full bg-emerald-400"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              ((state.xp.blueprintProgress[blueprint.id] ?? 0) /
                                Math.max(1, getBlueprintXpRequiredForNextLevel(activeBlueprintXp))) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-stone-400">
                      {state.xp.blueprintProgress[blueprint.id] ?? 0}/
                      {getBlueprintXpRequiredForNextLevel(activeBlueprintXp)} XP (Fastest)
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#181C24] p-3 space-y-1.5">
                    <div className="text-stone-400">Hammer &amp; SP Pool</div>
                    <div className="font-mono text-base font-semibold text-sky-300">
                      Tier +{activeHammerTier} <span className="text-[11px] text-stone-500">/10</span>
                    </div>
                    <div className="font-mono text-xs font-semibold text-fuchsia-300 pt-1">
                      {state.xp.researchPoints} Skill Points (SP)
                    </div>
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] border border-emerald-500/20 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-emerald-300 font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Workshop Luck: {workshopLuck.totalLuck} / 100 ({projection.qualityDrivers.luckMultiplier}× Rare Surge)
                  </span>
                  <span className="text-[11px] font-mono text-stone-400">
                    Base {workshopLuck.baseLuck} · Gear +{workshopLuck.loadoutLuck} · Displays +{workshopLuck.displayLuck} · Fame/Guild +{workshopLuck.fameLuck} · Quench/Risks +{workshopLuck.catalystLuck}
                  </span>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-400/10">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-stone-300">
                    Tempering &amp; Hammer Execution Timing
                  </span>
                  <span className="font-mono tabular-nums text-amber-400">{executionSkill}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={executionSkill}
                  onChange={(e) => setExecutionSkill(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              {freeTestMode && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-emerald-300 font-medium">
                      Sandbox Luck (Breakthrough Fortune)
                    </span>
                    <span className="font-mono tabular-nums text-emerald-400">
                      {sandboxLuck} / 100 ({projection.qualityDrivers.luckMultiplier}×)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sandboxLuck}
                    onChange={(e) => setSandboxLuck(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-400/10">
              <div className="text-xs font-semibold text-stone-300">Optional Risk Modifiers</div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {RISK_MODIFIERS.map((r) => {
                  const active = activeRiskIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      onClick={() => toggleRisk(r.id)}
                      className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-500/60 bg-amber-500/10'
                          : 'border-slate-400/15 bg-[#181C24] hover:border-slate-400/30'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[#F3EFE6]">
                        <span>{r.name}</span>
                        <span className="font-mono tabular-nums text-amber-400">
                          +{r.slagRiskPenalty}% Slag
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 mt-1">{r.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Right: Uncertain Pre-Forge Forecast & Forge Outcome */}
        <div className="lg:col-span-5 space-y-5 sticky top-20">
          <section className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#F3EFE6]">
                Pre-Forge Uncertain Forecast
              </h2>
              <span className="text-xs font-mono text-amber-300">
                {projection.appraisalRank} · ±{projection.appraisalMarginPct}%
              </span>
            </div>

            {projection.heatMatchWarning && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2.5 text-xs text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{projection.heatMatchWarning}</span>
              </div>
            )}

            {(projection.difficultyGuidance.length > 0 || projection.dormantSocketWarnings.length > 0) && (
              <div className="rounded-lg border border-amber-500/35 bg-[#19150E] p-3 space-y-1.5 text-xs">
                {projection.difficultyGuidance.map((msg, i) => (
                  <div key={`dg-${i}`} className="text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{msg}</span>
                  </div>
                ))}
                {projection.dormantSocketWarnings.map((msg, i) => (
                  <div key={`dw-${i}`} className="text-purple-300 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                    <span>{msg}</span>
                  </div>
                ))}
              </div>
            )}

            {!freeTestMode && missingMaterials.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
                <div className="font-semibold">Missing Silo Materials:</div>
                <div>
                  {missingMaterials.map((m) => `${m.name} (${m.have}/${m.need})`).join(' · ')}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400">Material + Consumable Value</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-amber-400">
                  {projection.materialCost}g
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400">Overall {blueprint.primaryStatLabel}</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-stone-100">
                  {projection.projectedPowerMin} – {projection.projectedPowerMax}
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400 flex items-center gap-1">
                  <Scale className="w-3 h-3" />
                  <span>Estimated Weight</span>
                </div>
                <div className="font-mono tabular-nums text-base font-semibold text-stone-100">
                  {projection.projectedWeightMin} – {projection.projectedWeightMax} kg
                </div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3.5">
                <div className="text-xs text-stone-400">Slag Failure Risk</div>
                <div
                  className={`font-mono tabular-nums text-base font-semibold ${
                    projection.slagRiskPercent >= 35
                      ? 'text-rose-400'
                      : projection.slagRiskPercent >= 18
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {projection.slagRiskPercent}% Risk
                </div>
              </div>
            </div>

            {/* 5-Factor Forge Duration Forecast */}
            <div className="rounded-lg bg-[#181C24] border border-amber-500/25 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F3EFE6] flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-amber-400" />
                  <span>Est. Furnace Forge Time</span>
                </span>
                <span className="font-mono tabular-nums text-sm font-bold text-amber-300">
                  {formatCraftDuration(forgeDuration.totalSeconds)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10.5px] font-mono">
                <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
                  <span className="text-stone-400">3-Way XP</span>
                  <span className="text-emerald-300">-{forgeDuration.breakdown.xpSpeedReductionPct}%</span>
                </div>
                <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
                  <span className="text-stone-400">Blueprint</span>
                  <span className="text-stone-200">{forgeDuration.breakdown.blueprintSec}s</span>
                </div>
                <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
                  <span className="text-stone-400">Materials</span>
                  <span className="text-stone-200">+{forgeDuration.breakdown.materialsSec}s</span>
                </div>
                <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1">
                  <span className="text-stone-400">Fuel Rate</span>
                  <span className="text-amber-300">{forgeDuration.breakdown.fuelMultiplier}×</span>
                </div>
                <div className="rounded bg-[#12151C] px-2 py-1 flex justify-between gap-1 col-span-2 sm:col-span-2">
                  <span className="text-stone-400">Selected Options ({forgeDuration.breakdown.selectedOptionsCount})</span>
                  <span className="text-sky-300">+{forgeDuration.breakdown.optionsSec}s</span>
                </div>
              </div>
            </div>

            {/* Smith Appraisal Skill & Class-Dependent Min-Max Forecast */}
            <div className="rounded-lg bg-[#181C24] border border-amber-500/20 p-3.5 space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-200">
                    Smith Appraisal Precision (Lv {projection.appraisalSkill}/100)
                  </span>
                  <span className="font-mono text-amber-300">
                    {projection.appraisalRank} (±{projection.appraisalMarginPct}% Error)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${projection.appraisalSkill}%` }}
                  />
                </div>
                <p className="text-[11px] text-stone-400">
                  Higher Main, Type &amp; Blueprint XP and Forge Hammers sharpen per-class min–max
                  predictions and clear high-tier haze.
                </p>
              </div>

              {/* 5 Quality Drivers Summary */}
              <div className="grid grid-cols-5 gap-1.5 text-[10px]">
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">3-Tier XP</div>
                  <div className="font-mono font-semibold text-amber-300">{projection.qualityDrivers.xpScore}/100</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">Tools</div>
                  <div className="font-mono font-semibold text-sky-300">{projection.qualityDrivers.toolsScore}/35</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">Tempering</div>
                  <div className="font-mono font-semibold text-cyan-300">{projection.qualityDrivers.temperScore}/35</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-slate-400/15 p-2 text-center">
                  <div className="text-stone-400">Risks</div>
                  <div className="font-mono font-semibold text-orange-300">{projection.qualityDrivers.riskScore}/32</div>
                </div>
                <div className="rounded-md bg-[#181C24] border border-emerald-500/25 p-2 text-center">
                  <div className="text-emerald-300">Luck</div>
                  <div className="font-mono font-semibold text-emerald-400">{projection.qualityDrivers.luckScore}/100</div>
                </div>
              </div>

              <div className="rounded-md bg-[#12151C] border border-sky-500/20 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-sky-300">
                  Material Quality Avg: Grade {projection.qualityDrivers.avgPurityGrade}/6
                </span>
                <span
                  className={
                    projection.qualityDrivers.purityClassMultiplier >= 1.4
                      ? 'text-emerald-300 font-semibold'
                      : projection.qualityDrivers.purityClassMultiplier < 0.9
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }
                >
                  {projection.qualityDrivers.purityClassMultiplier}× Higher Class Odds
                </span>
              </div>

              <div className="border-t border-slate-400/10 pt-2.5 space-y-1">
                <div className="grid grid-cols-12 text-[10px] font-mono uppercase tracking-wider text-stone-400 pb-1">
                  <span className="col-span-4">If Rolled Class</span>
                  <span className="col-span-2 text-right">Odds</span>
                  <span className="col-span-3 text-right">{blueprint.primaryStatLabel}</span>
                  <span className="col-span-3 text-right">Est. Gold</span>
                </div>
                {projection.classForecasts.map((cf) => {
                  const qSpec = QUALITY_CLASSES.find((q) => q.id === cf.qualityClass);
                  const isMuted = cf.isCapped || cf.probabilityPct <= 0;
                  const oddsLabel = cf.isCapped
                    ? 'Capped'
                    : cf.probabilityPct <= 0
                    ? '0%'
                    : cf.probabilityPct < 1
                    ? `${cf.probabilityPct.toFixed(2)}%`
                    : cf.probabilityPct < 10
                    ? `${cf.probabilityPct.toFixed(1)}%`
                    : `${Math.round(cf.probabilityPct)}%`;
                  return (
                    <div
                      key={cf.qualityClass}
                      className={`grid grid-cols-12 items-center text-[11px] py-1 rounded px-1.5 ${
                        isMuted
                          ? 'opacity-50'
                          : cf.probabilityPct >= 15
                          ? 'bg-[#0B0D11]/80'
                          : ''
                      }`}
                    >
                      <span className={`col-span-4 font-semibold truncate ${qSpec?.colorClass ?? 'text-stone-200'}`}>
                        {cf.qualityClass === 'Ruined' ? 'Ruined / Slag' : cf.qualityClass}
                      </span>
                      <span
                        className={`col-span-2 text-right font-mono tabular-nums ${
                          isMuted
                            ? 'text-stone-500'
                            : cf.qualityClass === 'Legendary' || cf.qualityClass === 'Mysterious'
                            ? 'text-cyan-300'
                            : 'text-stone-300'
                        }`}
                      >
                        {oddsLabel}
                      </span>
                      <span
                        className={`col-span-3 text-right font-mono tabular-nums ${
                          isMuted
                            ? 'text-stone-400'
                            : cf.isHazy
                            ? 'text-stone-400 italic'
                            : 'text-stone-100'
                        }`}
                        title={
                          cf.isCapped
                            ? `Capped at ${projection.maxQualityLabel} for ${blueprint.tier} blueprints (theoretical stat range)`
                            : cf.isHazy
                            ? 'Raise Smith XP & Hammer Tier to narrow this high-tier estimate'
                            : 'Predicted stat bounds for this quality class'
                        }
                      >
                        {`${cf.isHazy ? '~' : ''}${cf.minPower}–${cf.maxPower}`}
                      </span>
                      <span
                        className={`col-span-3 text-right font-mono tabular-nums ${
                          isMuted
                            ? 'text-amber-300/60'
                            : cf.isHazy
                            ? 'text-amber-300/60 italic'
                            : 'text-amber-300'
                        }`}
                      >
                        {`${cf.isHazy ? '~' : ''}${cf.valueEstimateMin}–${cf.valueEstimateMax}g`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

              {/* Estimated Item Stats Grid */}
              <div className="rounded-lg bg-[#181C24] border border-sky-500/20 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-300">
                    Estimated Item Stats
                  </span>
                  <span className="text-[11px] font-mono text-stone-400 capitalize">
                    {projection.projectedStats.isGemVessel
                      ? 'Gem Vessel Accessory'
                      : `${projection.projectedStats.category} · Active Non-Capped Range`}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {projection.projectedStats.category === 'weapon' && (
                    <>
                      {projection.projectedStats.attackPower && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Attack Power</div>
                          <div className="font-mono tabular-nums font-semibold text-amber-300">
                            {formatRange(projection.projectedStats.attackPower)}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.attackSpeed && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Attack Speed</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.attackSpeed, '/s')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.reach !== undefined && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Reach</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {projection.projectedStats.reach}m
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.critChance && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Crit Chance</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.critChance, '%')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.critDamage && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Crit Damage</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.critDamage, '%')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.armorPen && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Armor Pen</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.armorPen, '%')}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {projection.projectedStats.category === 'magic' && (
                    <>
                      {projection.projectedStats.magicPower && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Magic Power</div>
                          <div className="font-mono tabular-nums font-semibold text-sky-300">
                            {formatRange(projection.projectedStats.magicPower)}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.castSpeed && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Cast Speed</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.castSpeed, '%', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.manaCapacity && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Mana Capacity</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.manaCapacity, '', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.manaRegen && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Mana Regen</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.manaRegen, '/s', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.rareDropChancePct && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Rare Drop</div>
                          <div className="font-mono tabular-nums font-semibold text-emerald-300">
                            {formatRange(projection.projectedStats.rareDropChancePct, '%', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.qualityBonusPct && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Quality Bonus</div>
                          <div className="font-mono tabular-nums font-semibold text-amber-300">
                            {formatRange(projection.projectedStats.qualityBonusPct, '%', '+')}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {(projection.projectedStats.category === 'armor' ||
                    projection.projectedStats.category === 'shield') && (
                    <>
                      {projection.projectedStats.defense && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Defense</div>
                          <div className="font-mono tabular-nums font-semibold text-amber-300">
                            {formatRange(projection.projectedStats.defense)}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.magicResist && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Magic Resist</div>
                          <div className="font-mono tabular-nums font-semibold text-sky-300">
                            {formatRange(projection.projectedStats.magicResist)}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.maxHealth && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Max Health</div>
                          <div className="font-mono tabular-nums font-semibold text-emerald-300">
                            {formatRange(projection.projectedStats.maxHealth, '', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.dodgeMoveSpeed && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Dodge / Move</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.dodgeMoveSpeed, '%', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.blockChance && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Block Chance</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.blockChance, '%')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.blockPower && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Block Power</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.blockPower)}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.castSpeed && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Cast Speed</div>
                          <div className="font-mono tabular-nums font-semibold text-stone-100">
                            {formatRange(projection.projectedStats.castSpeed, '%', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.craftingSpeedPct && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Craft Speed</div>
                          <div className="font-mono tabular-nums font-semibold text-sky-300">
                            {formatRange(projection.projectedStats.craftingSpeedPct, '%', '+')}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {projection.projectedStats.category === 'pickaxe' && (
                    <>
                      {projection.projectedStats.miningPower && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Mining Power</div>
                          <div className="font-mono tabular-nums font-semibold text-amber-300">
                            {formatRange(projection.projectedStats.miningPower)}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.gatherYieldPct && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Gather Yield</div>
                          <div className="font-mono tabular-nums font-semibold text-emerald-300">
                            {formatRange(projection.projectedStats.gatherYieldPct, '%', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.rareDropChancePct && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Rare Drop</div>
                          <div className="font-mono tabular-nums font-semibold text-sky-300">
                            {formatRange(projection.projectedStats.rareDropChancePct, '%', '+')}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {projection.projectedStats.category === 'hammer' && (
                    <>
                      {projection.projectedStats.craftingSpeedPct && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Crafting Speed</div>
                          <div className="font-mono tabular-nums font-semibold text-sky-300">
                            {formatRange(projection.projectedStats.craftingSpeedPct, '%', '+')}
                          </div>
                        </div>
                      )}
                      {projection.projectedStats.qualityBonusPct && (
                        <div className="rounded-md bg-[#12151C] p-2">
                          <div className="text-[10px] text-stone-400">Quality Bonus</div>
                          <div className="font-mono tabular-nums font-semibold text-amber-300">
                            {formatRange(projection.projectedStats.qualityBonusPct, '%', '+')}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Est. Durability</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.durability)}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#12151C] p-2">
                    <div className="text-[10px] text-stone-400">Est. Weight</div>
                    <div className="font-mono tabular-nums font-semibold text-stone-100">
                      {formatRange(projection.projectedStats.weight, ' kg')}
                    </div>
                  </div>
                </div>

                {(projection.projectedStats.elementalDamage ||
                  projection.projectedStats.bleedDamage ||
                  projection.projectedStats.stunChance ||
                  projection.projectedStats.lifestealPct) && (
                  <div className="rounded-md bg-[#12151C] border border-amber-500/20 px-2.5 py-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono">
                    {projection.projectedStats.elementalDamage && (
                      <span className="text-orange-300">
                        +{projection.projectedStats.elementalDamage.min === projection.projectedStats.elementalDamage.max
                          ? projection.projectedStats.elementalDamage.min
                          : `${projection.projectedStats.elementalDamage.min}–${projection.projectedStats.elementalDamage.max}`}{' '}
                        {projection.projectedStats.elementalDamage.type} Dmg
                      </span>
                    )}
                    {projection.projectedStats.bleedDamage && (
                      <span className="text-rose-300">
                        {formatRange(projection.projectedStats.bleedDamage, ' Bleed', '+')}
                      </span>
                    )}
                    {projection.projectedStats.stunChance && (
                      <span className="text-amber-300">
                        {formatRange(projection.projectedStats.stunChance, '% Stun')}
                      </span>
                    )}
                    {projection.projectedStats.lifestealPct && (
                      <span className="text-emerald-300">
                        {formatRange(projection.projectedStats.lifestealPct, '% Lifesteal')}
                      </span>
                    )}
                  </div>
                )}

                <div className="text-[11px] space-y-1 pt-1 border-t border-slate-400/10">
                  {projection.projectedStats.activeSocketSources.length > 0 && (
                    <div className="flex items-start gap-1.5 text-emerald-300">
                      <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Active Socket Affixes: {projection.projectedStats.activeSocketSources.join(' · ')}
                      </span>
                    </div>
                  )}
                  {projection.dormantSocketWarnings.length > 0 && (
                    <div className="flex items-start gap-1.5 text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Dormant Affix ({projection.dormantSocketWarnings.length}): Slotted into structural slot; move to a Monster Core / Gemstone / Runic socket to awaken.
                      </span>
                    </div>
                  )}
                  {projection.projectedStats.activeSocketSources.length === 0 &&
                    projection.dormantSocketWarnings.length === 0 && (
                      <div className="text-stone-400">
                        {projection.projectedStats.activeSocketCount > 0
                          ? `${projection.projectedStats.activeSocketCount} specialized socket(s) active`
                          : 'Structural frame only (no specialized core/gem sockets on this blueprint)'}
                      </div>
                    )}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-400/10">
                <span className="text-stone-400">XP Readiness vs. Difficulty</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    projection.readinessDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {projection.readinessDelta >= 0
                    ? `+${projection.readinessDelta} Ready`
                    : `${projection.readinessDelta} Under-leveled`}
                </span>
              </div>

              {blacksmithBonus.qualityBonusPct > 0 && (
                <div className="flex items-center justify-between text-xs text-emerald-300">
                  <span>Hired Blacksmith Hammer Assist</span>
                  <span className="font-mono">
                    +{blacksmithBonus.qualityBonusPct}% Quality · +{blacksmithBonus.craftingSpeedPct}% Speed
                  </span>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-slate-400/10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-stone-200">
                    Possible Material Trait Manifestations
                  </span>
                  <span className="font-mono tabular-nums text-amber-400">
                    Epic+ {projection.epicPlusOddsPercent}% · Leg {projection.legendaryOddsPercent}% · Myst {projection.mysteriousOddsPercent}%
                  </span>
                </div>
                <div className="space-y-1.5">
                  {projection.traitOdds.map((t) => (
                    <div
                      key={t.trait}
                      className={`flex items-center justify-between text-xs ${
                        t.dormant ? 'opacity-55' : ''
                      }`}
                    >
                      <span className="text-stone-300 truncate pr-2">
                        {t.trait}{' '}
                        <span className="text-stone-500">
                          ({t.source}
                          {t.dormant ? ' · Dormant: Needs Specialized Socket' : ''})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-stone-200 shrink-0">
                        {t.dormant ? 'Dormant' : `~${t.probability}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {!freeTestMode && state.activeForgeJob && (
                <div className="rounded-lg border border-amber-400/45 bg-[#1B160D] p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 animate-pulse" />
                      <span>Forging {state.activeForgeJob.blueprintName}</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-amber-200">
                      {formatCraftDuration(state.activeForgeJob.remainingSeconds)} left
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            ((state.activeForgeJob.totalSeconds -
                              state.activeForgeJob.remainingSeconds) /
                              Math.max(1, state.activeForgeJob.totalSeconds)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="text-[11px] text-stone-400">
                    You can inspect blueprints &amp; recipes, but cannot forge another item until the furnace finishes.
                  </div>
                </div>
              )}

              {!freeTestMode && state.completedForgePickup && (
                <div className="rounded-lg border border-emerald-500/45 bg-[#102119] p-3 space-y-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <EquipmentSvg
                      typeId={state.completedForgePickup.vaultItem.typeId}
                      blueprintId={state.completedForgePickup.vaultItem.blueprintId}
                      name={state.completedForgePickup.vaultItem.name}
                      silhouette={state.completedForgePickup.vaultItem.silhouette}
                      tier={state.completedForgePickup.vaultItem.tier}
                      slotColors={state.completedForgePickup.vaultItem.slotColors}
                      slotMaterialIds={state.completedForgePickup.vaultItem.slotMaterialIds}
                      qualityClass={state.completedForgePickup.vaultItem.qualityClass}
                      className="w-10 h-10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-emerald-300 truncate">
                        Ready at Anvil: {state.completedForgePickup.vaultItem.name}
                      </div>
                      <div className="text-[11px] text-stone-300">
                        Grab it in your hand to carry into the shop, display on a shelf, or deliver to a customer.
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        const res = collectForgedItem('hand');
                        setForgeStatusMsg(res.message);
                        if (res.ok && onRequestClose) {
                          onRequestClose();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Hand className="w-3.5 h-3.5" />
                      Grab in Hand
                    </button>
                    <button
                      onClick={() => {
                        const res = collectForgedItem('storage');
                        setForgeStatusMsg(res.message);
                      }}
                      className="px-3 py-1.5 rounded-md border border-slate-400/30 text-stone-200 hover:bg-white/5 cursor-pointer whitespace-nowrap"
                    >
                      Put in Storage
                    </button>
                    {onRequestClose && (
                      <button
                        onClick={onRequestClose}
                        className="px-3 py-1.5 rounded-md border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/15 cursor-pointer whitespace-nowrap"
                      >
                        Choose 3D Shelf
                      </button>
                    )}
                  </div>
                </div>
              )}

              {forgeStatusMsg && (
                <div className="rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                  {forgeStatusMsg}
                </div>
              )}

              <button
                onClick={handleStrikeAnvil}
                disabled={isWorkshopForgeBusy}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-semibold text-sm transition-colors ${
                  isWorkshopForgeBusy
                    ? 'bg-[#181C24] border border-slate-400/20 text-stone-400 cursor-not-allowed'
                    : 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer'
                }`}
              >
                <Hammer className="w-4 h-4" />
                <span>
                  {freeTestMode
                    ? lastOutcome
                      ? 'Re-Roll Sandbox Test'
                      : 'Strike the Anvil (Free Sandbox Test)'
                    : state.activeForgeJob
                    ? `Forging on Furnace (${formatCraftDuration(state.activeForgeJob.remainingSeconds)} left)`
                    : state.completedForgePickup
                    ? 'Collect Finished Item First'
                    : `Forge Item (${formatCraftDuration(forgeDuration.totalSeconds)})`}
                </span>
              </button>
          </section>

          {/* Simulated Outcome Card */}
          {lastOutcome && outcomeSpec && (
            <section
              className={`rounded-xl border ${outcomeSpec.borderClass} bg-[#12151C] p-6 space-y-4`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <EquipmentSvg
                    typeId={blueprint.typeId}
                    blueprint={blueprint}
                    name={blueprint.name}
                    silhouette={blueprint.silhouette}
                    tier={blueprint.tier}
                    slotColors={slotColors}
                    slotMaterialIds={slotMaterialIds}
                    qualityClass={lastOutcome.qualityClass}
                    className="w-14 h-14 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs text-stone-400">Rolled Quality Class</div>
                    <div className={`font-display text-2xl font-bold ${outcomeSpec.colorClass}`}>
                      {lastOutcome.qualityClass === 'Ruined'
                        ? 'Ruined / Slag'
                        : lastOutcome.qualityClass}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleStrikeAnvil}
                  className="p-2 rounded-lg bg-[#181C24] text-stone-300 hover:text-white cursor-pointer"
                  title="Forge again"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-stone-300 leading-relaxed">{lastOutcome.summaryText}</p>

              {/* Classic RPG Stats Sheet */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Weight</div>
                  <div className="font-mono tabular-nums font-semibold text-stone-100">
                    {lastOutcome.rolledWeight} kg
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">Durability</div>
                  <div className="font-mono tabular-nums font-semibold text-stone-100">
                    {lastOutcome.rolledDurability} / {lastOutcome.maxDurability}
                  </div>
                </div>
                <div className="rounded-lg bg-[#181C24] p-2.5">
                  <div className="text-stone-400">{blueprint.primaryStatLabel}</div>
                  <div className="font-mono tabular-nums font-semibold text-amber-300">
                    {lastOutcome.rolledPower}
                  </div>
                </div>

                {lastOutcome.rpgStats.category === 'weapon' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Atk Speed</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.attackSpeed}/s
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Crit / Dmg</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.critChance}% ({lastOutcome.rpgStats.critDamage}%)
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Armor Pen / Rng</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.armorPen}% · {lastOutcome.rpgStats.range}m
                      </div>
                    </div>
                  </>
                )}

                {lastOutcome.rpgStats.category === 'magic' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Cast Speed</div>
                      <div className="font-mono font-semibold text-stone-100">
                        +{lastOutcome.rpgStats.castSpeed}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Mana Cap</div>
                      <div className="font-mono font-semibold text-stone-100">
                        +{lastOutcome.rpgStats.manaCapacity}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Mana Regen</div>
                      <div className="font-mono font-semibold text-stone-100">
                        +{lastOutcome.rpgStats.manaRegen}/s
                      </div>
                    </div>
                  </>
                )}

                {(lastOutcome.rpgStats.category === 'armor' ||
                  lastOutcome.rpgStats.category === 'shield') && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Magic Res</div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.magicResist}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Max Health</div>
                      <div className="font-mono font-semibold text-emerald-300">
                        +{lastOutcome.rpgStats.maxHealth}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">
                        {lastOutcome.rpgStats.category === 'shield' ? 'Block % / Pwr' : 'Dodge / Move'}
                      </div>
                      <div className="font-mono font-semibold text-stone-100">
                        {lastOutcome.rpgStats.category === 'shield'
                          ? `${lastOutcome.rpgStats.blockChance}% (${lastOutcome.rpgStats.blockPower})`
                          : `${(lastOutcome.rpgStats.dodgeMoveSpeed ?? 0) >= 0 ? '+' : ''}${lastOutcome.rpgStats.dodgeMoveSpeed}%`}
                      </div>
                    </div>
                  </>
                )}

                {lastOutcome.rpgStats.category === 'pickaxe' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Mining Power</div>
                      <div className="font-mono font-semibold text-amber-300">
                        {lastOutcome.rpgStats.miningPower}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Gather Yield</div>
                      <div className="font-mono font-semibold text-emerald-300">
                        +{lastOutcome.rpgStats.gatherYieldPct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Rare Drop</div>
                      <div className="font-mono font-semibold text-sky-300">
                        +{lastOutcome.rpgStats.rareDropChancePct}%
                      </div>
                    </div>
                  </>
                )}

                {lastOutcome.rpgStats.category === 'hammer' && (
                  <>
                    <div className="rounded-lg bg-[#181C24] p-2.5">
                      <div className="text-stone-400">Craft Speed</div>
                      <div className="font-mono font-semibold text-sky-300">
                        +{lastOutcome.rpgStats.craftingSpeedPct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#181C24] p-2.5 col-span-2">
                      <div className="text-stone-400">Quality Bonus</div>
                      <div className="font-mono font-semibold text-amber-300">
                        +{lastOutcome.rpgStats.qualityBonusPct}% Quality / -Slag
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Elemental & Status Affixes */}
              {(lastOutcome.rpgStats.elementalDamage ||
                (lastOutcome.rpgStats.bleedDamage ?? 0) > 0 ||
                (lastOutcome.rpgStats.stunChance ?? 0) > 0 ||
                (lastOutcome.rpgStats.lifestealPct ?? 0) > 0) && (
                <div className="rounded-lg bg-[#181C24] border border-amber-500/20 px-3 py-2 flex flex-wrap gap-2 text-[11px] font-mono">
                  {lastOutcome.rpgStats.elementalDamage && (
                    <span className="text-orange-300">
                      +{lastOutcome.rpgStats.elementalDamage.amount} {lastOutcome.rpgStats.elementalDamage.type} Dmg
                    </span>
                  )}
                  {(lastOutcome.rpgStats.bleedDamage ?? 0) > 0 && (
                    <span className="text-rose-300">+{lastOutcome.rpgStats.bleedDamage} Bleed</span>
                  )}
                  {(lastOutcome.rpgStats.stunChance ?? 0) > 0 && (
                    <span className="text-amber-300">{lastOutcome.rpgStats.stunChance}% Stun</span>
                  )}
                  {(lastOutcome.rpgStats.lifestealPct ?? 0) > 0 && (
                    <span className="text-emerald-300">{lastOutcome.rpgStats.lifestealPct}% Lifesteal</span>
                  )}
                </div>
              )}

              <div className="text-xs space-y-1">
                <div className="text-stone-400">Emerged Traits:</div>
                <div className="text-amber-300">{lastOutcome.emergedTraits.join(' · ')}</div>
                {lastOutcome.flawNote && (
                  <div className="text-rose-400 pt-1">{lastOutcome.flawNote}</div>
                )}
              </div>

              {/* Buyer-Fit Dynamic Valuation */}
              <div className="space-y-2 pt-3 border-t border-slate-400/15">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-stone-200">
                    RPG Archetype Offers ({activeMarketEventSpec.name})
                  </span>
                  {lastOutcome.fameGain > 0 && (
                    <span className="font-mono tabular-nums text-amber-400">
                      +{lastOutcome.fameGain} Fame
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {lastOutcome.buyerValuations.map((bv) => {
                    const profit = bv.offerGold - lastOutcome.materialCost;
                    return (
                      <div
                        key={bv.buyerName}
                        className="rounded-lg bg-[#181C24] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-stone-100">
                            {bv.buyerName}{' '}
                            <span className="text-stone-400 font-normal">· {bv.buyerRole}</span>
                          </span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {bv.offerGold}g ({profit >= 0 ? `+${profit}g` : `${profit}g`})
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-400">{bv.reason}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {lastOutcome.auctionEligible && lastOutcome.auctionRange && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Gavel className="w-4 h-4" />
                    <span>Epic+ Auction House Eligible</span>
                  </div>
                  <div className="text-xs text-stone-200">
                    Projected Auction Hammer:{' '}
                    <span className="font-mono tabular-nums font-semibold text-amber-300">
                      {lastOutcome.auctionRange.min}g – {lastOutcome.auctionRange.max}g
                    </span>{' '}
                    + major Total Fame surge.
                  </div>
                </div>
              )}

              {!lastOutcome.auctionEligible && lastOutcome.qualityClass !== 'Ruined' && (
                <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                  <Sparkles className="w-3.5 h-3.5 text-stone-500" />
                  <span>Reach Epic or higher quality to unlock Grand Forge Auction bidding.</span>
                </div>
              )}
            </section>
          )}
        </div>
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

