import { Building2, Hammer, Hand, Package, X } from 'lucide-react';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import {
  useGameState,
  type PlacedShopFurniture,
  type VaultGearItem,
} from '../../context/GameStateContext';
import {
  getDynamicFurnitureCost,
  SHOP_EXPANSION_TIERS,
  SHOP_FURNITURE_CATALOG,
} from '../../data/shopFurnitureCatalog';

interface FurnitureCatalogModalProps {
  gold: number;
  heldGear: VaultGearItem | null;
  furnitureShopOpen: boolean;
  furnitureShopTab: 'display' | 'workstations' | 'expand';
  furnitureFeedback: string | null;
  activeShelf: PlacedShopFurniture | null;
  setFurnitureShopOpen: (open: boolean) => void;
  setFurnitureShopTab: (tab: 'display' | 'workstations' | 'expand') => void;
  setFurnitureFeedback: (msg: string | null) => void;
  setGemAltarOpen: (open: boolean) => void;
  setActiveShelfId: (id: string | null) => void;
  setInspectedGearId: (id: string | null) => void;
  setForgeInitialTab: (tab: 'bench' | 'crucible') => void;
  setForgeOpen: (open: boolean) => void;
  onClose: () => void;
}

export function FurnitureCatalogModal({
  gold,
  heldGear,
  furnitureShopOpen,
  furnitureShopTab,
  furnitureFeedback,
  activeShelf,
  setFurnitureShopOpen,
  setFurnitureShopTab,
  setFurnitureFeedback,
  setGemAltarOpen,
  setActiveShelfId,
  setInspectedGearId,
  setForgeInitialTab,
  setForgeOpen,
  onClose,
}: FurnitureCatalogModalProps) {
  const { state, buyShopFurniture, upgradeShopExpansion, assignShelfGear } = useGameState();
  const vaultGear = state.gearVault;

  return (
    <>
      {/* IN-WORLD MODAL: BORIN'S JOINERY & WORKSHOP OUTFITTER [B] */}
      {furnitureShopOpen && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92dvh] rounded-xl border border-emerald-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    Borin&apos;s Joinery &amp; Workshop Outfitter
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Buy 3D Display Shelves, Weapon Racks, Workstations &amp; Store Expansions · Gold:{' '}
                    <span className="font-mono text-amber-300 font-semibold">
                      {gold.toLocaleString()}g
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-400/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'display' as const, label: 'Display Shelves & Racks' },
                  { id: 'workstations' as const, label: 'Forging Workstations' },
                  {
                    id: 'expand' as const,
                    label: `Expand Store (Lv ${state.shopExpansionLevel}/2)`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setFurnitureShopTab(tab.id);
                      setFurnitureFeedback(null);
                    }}
                    className={`px-3 min-h-[34px] rounded-md text-xs font-medium cursor-pointer ${
                      furnitureShopTab === tab.id
                        ? 'bg-emerald-500 text-[#0B0D11] font-semibold'
                        : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-stone-400">
                Placed Items: {state.shopFurniture.length} · Press [M] to move in 3D
              </span>
            </div>

            {furnitureFeedback && (
              <div className="mx-4 mt-3 rounded-lg border border-emerald-500/35 bg-[#102119] px-3 py-2 text-xs text-emerald-200 shrink-0">
                {furnitureFeedback}
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
              {furnitureShopTab !== 'expand' ? (
                <div className="grid sm:grid-cols-2 gap-3">
                  {SHOP_FURNITURE_CATALOG.filter((c) =>
                    furnitureShopTab === 'display'
                      ? c.category === 'Display & Showcase'
                      : c.category === 'Workstations'
                  ).map((item) => {
                    const { effectiveCost, ownedCount } = getDynamicFurnitureCost(
                      item,
                      state.shopFurniture
                    );
                    return (
                      <div
                        key={item.id}
                        className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#F3EFE6]">{item.name}</span>
                            <span className="font-mono text-xs text-amber-300 font-semibold tabular-nums">
                              {effectiveCost.toLocaleString()}g
                              {ownedCount > 0 && (
                                <span className="text-stone-500 line-through ml-1.5">
                                  {item.costGold.toLocaleString()}g
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-emerald-300">
                            {item.slotCapacity > 0
                              ? `${item.slotCapacity} 3D Display Slot(s) · +${item.trafficBonusPct}% Traffic`
                              : 'Live 3D Workstation · Synced with Isometric Layout'}
                            {ownedCount > 0 ? ` · Owned: ${ownedCount} (×1.85^${ownedCount})` : ''}
                          </div>
                          <p className="text-xs text-stone-300 leading-relaxed">{item.description}</p>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <button
                            onClick={() => {
                              const res = buyShopFurniture(item.id);
                              setFurnitureFeedback(res.message);
                            }}
                            disabled={gold < effectiveCost}
                            className="w-full min-h-[36px] rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                          >
                            Buy &amp; Place in Shop ({effectiveCost.toLocaleString()}g)
                          </button>
                          {item.stationType === 'gem_altar' && ownedCount > 0 && (
                            <button
                              onClick={() => {
                                setFurnitureShopOpen(false);
                                setGemAltarOpen(true);
                              }}
                              className="w-full min-h-[32px] rounded-md bg-fuchsia-500/20 border border-fuchsia-500/45 hover:bg-fuchsia-500/30 text-fuchsia-200 text-xs font-semibold cursor-pointer"
                            >
                              Open Placed Gem Altar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  {SHOP_EXPANSION_TIERS.map((tier) => {
                    const built = state.shopExpansionLevel >= tier.level;
                    const lockedPrev = tier.level === 2 && state.shopExpansionLevel < 1;
                    return (
                      <div
                        key={tier.level}
                        className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          built
                            ? 'border-emerald-500/45 bg-[#101F18]'
                            : 'border-slate-400/20 bg-[#181C24]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#0B0D11] text-amber-300">
                              Tier {tier.level}
                            </span>
                            <span className="text-sm font-bold text-[#F3EFE6]">{tier.name}</span>
                            <span className="text-[11px] font-mono text-sky-300">
                              {tier.dimensionsLabel}
                            </span>
                          </div>
                          <p className="text-xs text-stone-300">{tier.description}</p>
                          <div className="text-[11px] font-mono text-emerald-300">
                            Bonuses: +{tier.trafficBonusPct}% Shop Traffic · +{tier.researchBonus} Research Effort/Day
                          </div>
                        </div>

                        {built ? (
                          <span className="px-3 py-1.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold shrink-0 text-center">
                            Built &amp; Open
                          </span>
                        ) : (
                          <button
                            disabled={lockedPrev || gold < tier.costGold}
                            onClick={() => {
                              if (tier.level === 1 || tier.level === 2) {
                                const res = upgradeShopExpansion(tier.level);
                                setFurnitureFeedback(res.message);
                              }
                            }}
                            className="px-4 min-h-[40px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
                          >
                            {lockedPrev
                              ? 'Requires Tier 1'
                              : `Construct Wing (${tier.costGold.toLocaleString()}g)`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* IN-SHOP MODAL: 3D SHELF / RACK / PEDESTAL GEAR SHOWCASE */}
      {activeShelf && (
        <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-3xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <Package className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                    {activeShelf.name} · 3D Item Showcase
                  </h2>
                  <p className="text-[11px] text-stone-400 truncate">
                    Assign crafted items from your Gear Vault to physically display them on this fixture (+6% Shop Traffic each).
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-4 space-y-4">
              {Array.from({ length: activeShelf.slotCapacity }, (_, slotIdx) => {
                const currentId = activeShelf.displayedGearIds[slotIdx] ?? '';
                const currentGear = currentId
                  ? vaultGear.find((g) => g.id === currentId) ?? null
                  : null;
                const availableGear = vaultGear.filter((g) => !g.assignedToWorkerId);

                return (
                  <div
                    key={slotIdx}
                    className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-amber-400">
                        Display Slot #{slotIdx + 1}
                      </span>
                      {currentGear && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setInspectedGearId(currentGear.id)}
                            className="px-2.5 py-1 rounded border border-sky-500/40 text-[11px] text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            onClick={() => assignShelfGear(activeShelf.id, slotIdx, null)}
                            className="px-2.5 py-1 rounded border border-rose-500/40 text-[11px] text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                          >
                            Remove From Shelf
                          </button>
                        </div>
                      )}
                    </div>

                    {currentGear ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setInspectedGearId(currentGear.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedGearId(currentGear.id);
                          }
                        }}
                        className="flex items-center gap-3 rounded bg-[#0D1017] hover:bg-[#131823] p-2.5 cursor-pointer transition-colors"
                      >
                        <EquipmentSvg
                          typeId={currentGear.typeId}
                          blueprintId={currentGear.blueprintId}
                          name={currentGear.name}
                          silhouette={currentGear.silhouette}
                          tier={currentGear.tier}
                          slotColors={currentGear.slotColors}
                          slotMaterialIds={currentGear.slotMaterialIds}
                          qualityClass={currentGear.qualityClass}
                          socketedGems={currentGear.socketedGems}
                          className="w-11 h-11 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                            {currentGear.name}
                          </div>
                          <div className="text-[11px] text-stone-400 tabular-nums">
                            {currentGear.qualityClass} · {currentGear.primaryStatLabel}{' '}
                            {currentGear.power} · Value {currentGear.estimatedValue}g
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-stone-400">
                          Slot empty — pick an item below:
                        </span>
                        {heldGear && (
                          <button
                            onClick={() => assignShelfGear(activeShelf.id, slotIdx, heldGear.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Hand className="w-3 h-3" />
                            <span>Place Held ({heldGear.name})</span>
                          </button>
                        )}
                      </div>
                    )}

                    {availableGear.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {availableGear.slice(0, 10).map((g) => {
                          const isSelected = g.id === currentId;
                          return (
                            <button
                              key={g.id}
                              onClick={() => assignShelfGear(activeShelf.id, slotIdx, g.id)}
                              className={`px-2.5 py-1.5 rounded border text-[11px] cursor-pointer ${
                                isSelected
                                  ? 'border-amber-400 bg-amber-500 text-[#0B0D11] font-semibold'
                                  : 'border-slate-400/20 bg-[#12151C] text-stone-200 hover:border-amber-500/50'
                              }`}
                            >
                              {g.name} ({g.qualityClass})
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setActiveShelfId(null);
                          setForgeInitialTab('bench');
                          setForgeOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded bg-amber-500 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        <span>Forge Gear to Display</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
