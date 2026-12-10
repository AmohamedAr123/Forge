import { Hand } from 'lucide-react';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import { useGameState } from '../../context/GameStateContext';

interface GearVaultPanelProps {
  freeTestMode: boolean;
  setForgeStatusMsg: (msg: string | null) => void;
  onRequestClose?: () => void;
}

export function GearVaultPanel({
  freeTestMode,
  setForgeStatusMsg,
  onRequestClose,
}: GearVaultPanelProps) {
  const { state, collectForgedItem } = useGameState();

  if (freeTestMode || !state.completedForgePickup) {
    return null;
  }

  return (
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
  );
}
