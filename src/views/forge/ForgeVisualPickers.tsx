import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Lock, Package, Search, Sparkles } from 'lucide-react';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import { MaterialIconSvg } from '../../components/MaterialIconSvg';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES } from '../../data/blueprints';
import { MATERIALS } from '../../data/materials';
import { PURITY_TIERS } from '../../data/systemsAndLore';
import type {
  Blueprint,
  EquipmentTypeId,
  Material,
  MaterialFamily,
  MaterialPurityId,
} from '../../types/wiki';
import {
  isMaterialAllowedForSlot,
  type ProjectedStatRange,
  type SlotSelection,
} from '../../utils/forgeSimulator';
import { ALL_PURITY_IDS, PURITY_GRADE_SPECS } from '../../utils/materialPurity';

export const CRAFT_MATERIALS = MATERIALS.filter((m) => m.family !== 'Forge Fuels & Fluxes');
export const HEARTH_FUELS = MATERIALS.filter((m) => m.forgeRole === 'fuel');
export const CRUCIBLE_FLUXES = MATERIALS.filter((m) => m.forgeRole === 'flux');
export const QUENCH_MEDIA = MATERIALS.filter((m) => m.forgeRole === 'quench');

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

export function getAllowedMaterialsForSlot(spec?: Blueprint['slotSpecs'][number]): Material[] {
  if (!spec) return CRAFT_MATERIALS;
  return (
    CRAFT_MATERIALS_BY_SLOT_KIND[spec.kind] ??
    CRAFT_MATERIALS.filter((m) => isMaterialAllowedForSlot(m, spec))
  );
}

export function getMaterialQtyFromState(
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

export function pickBestOwnedPurityFromBuckets(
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

export function defaultSlotsForBlueprint(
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

export const SILO_FAMILIES: ('All' | MaterialFamily)[] = [
  'All',
  'Metals & Alloys',
  'Hardwoods & Shafts',
  'Hides & Scales',
  'Monster Cores',
  'Gemstones & Runes',
  'Forge Fuels & Fluxes',
];

export function formatRange(r: ProjectedStatRange, suffix = '', prefix = ''): string {
  if (r.min === r.max) {
    const sign = prefix && r.min > 0 ? prefix : '';
    return `${sign}${r.min}${suffix}`;
  }
  const signMin = prefix && r.min > 0 ? prefix : '';
  const signMax = prefix && r.max > 0 ? prefix : '';
  return `${signMin}${r.min}${suffix} – ${signMax}${r.max}${suffix}`;
}

export function getOwnedPurityCount(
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

export function EquipmentTypeVisualPicker({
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

export function BlueprintVisualPicker({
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

export function MaterialVisualPicker({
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

export function MaterialHoverCard({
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

export function PurityVisualPicker({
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
