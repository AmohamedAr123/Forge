import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { EquipmentSvg } from './EquipmentSvg';
import { MaterialIconSvg } from './MaterialIconSvg';
import { ALL_BLUEPRINTS } from '../data/blueprints';
import { GAME_DICTIONARY } from '../data/dictionary';
import { EQUIPMENT_SETS, MATERIALS } from '../data/materials';
import { GUILDS } from '../data/systemsAndLore';
import type { Blueprint } from '../types/wiki';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectBlueprint: (bp: Blueprint) => void;
  onNavigateTab: (tab: 'systems' | 'planner' | 'blueprints' | 'dictionary' | 'sandbox' | 'world') => void;
}

export function SearchModal({
  open,
  onClose,
  onSelectBlueprint,
  onNavigateTab,
}: SearchModalProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        blueprints: ALL_BLUEPRINTS.slice(0, 6),
        materials: MATERIALS.slice(0, 4),
        dictionary: GAME_DICTIONARY.slice(0, 4),
        sets: EQUIPMENT_SETS.slice(0, 3),
        guilds: GUILDS.slice(0, 2),
      };
    }

    return {
      blueprints: ALL_BLUEPRINTS.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.typeName.toLowerCase().includes(q) ||
          b.silhouette.toLowerCase().includes(q)
      ).slice(0, 8),
      materials: MATERIALS.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.specialEffects.some((s) => s.toLowerCase().includes(q))
      ).slice(0, 6),
      dictionary: GAME_DICTIONARY.filter(
        (d) =>
          d.term.toLowerCase().includes(q) ||
          d.definition.toLowerCase().includes(q)
      ).slice(0, 5),
      sets: EQUIPMENT_SETS.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 4),
      guilds: GUILDS.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 3),
    };
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-16 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-amber-500/25 bg-[#12151C] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-amber-500/15">
          <Search className="w-4 h-4 text-amber-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${ALL_BLUEPRINTS.length.toLocaleString()} blueprints, materials, dictionary terms, sets, guilds...`}
            className="flex-1 bg-transparent text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-stone-400 hover:text-white cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-400/10 p-4 space-y-4">
          {results.blueprints.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-stone-400">Blueprints</div>
              {results.blueprints.map((bp) => (
                <button
                  key={bp.id}
                  onClick={() => {
                    onSelectBlueprint(bp);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#181C24] flex items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EquipmentSvg
                      typeId={bp.typeId}
                      name={bp.name}
                      silhouette={bp.silhouette}
                      tier={bp.tier}
                      className="w-9 h-9 shrink-0"
                    />
                    <span className="text-stone-100 font-medium truncate">
                      {bp.name}{' '}
                      <span className="text-stone-400 font-normal">· {bp.typeName}</span>
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-amber-400 shrink-0">
                    {bp.maxMaterialSlots} slots ({bp.slotQuantities.join('/')})
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.materials.length > 0 && (
            <div className="pt-3 space-y-1.5">
              <div className="text-xs font-semibold text-stone-400">Materials</div>
              {results.materials.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    onNavigateTab('dictionary');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#181C24] flex items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <MaterialIconSvg material={m} className="w-7 h-7 shrink-0" />
                    <span className="text-stone-100 font-medium">{m.name}</span>
                  </div>
                  <span className="text-stone-400">{m.specialEffects[0]}</span>
                </button>
              ))}
            </div>
          )}

          {results.dictionary.length > 0 && (
            <div className="pt-3 space-y-1.5">
              <div className="text-xs font-semibold text-stone-400">Game Dictionary</div>
              {results.dictionary.map((d) => (
                <button
                  key={d.id}
                  onClick={() => {
                    onNavigateTab('dictionary');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#181C24] flex items-center justify-between gap-3 text-xs cursor-pointer"
                >
                  <span className="text-amber-300 font-medium">{d.term}</span>
                  <span className="text-stone-400 truncate max-w-xs">{d.shortTag}</span>
                </button>
              ))}
            </div>
          )}

          {(results.sets.length > 0 || results.guilds.length > 0) && (
            <div className="pt-3 space-y-1.5">
              <div className="text-xs font-semibold text-stone-400">Sets &amp; Guilds</div>
              {results.sets.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    onNavigateTab('dictionary');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#181C24] flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="text-amber-300 font-medium">{s.name}</span>
                  <span className="text-stone-400">{s.pieceCount}-Piece Set</span>
                </button>
              ))}
              {results.guilds.map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    onNavigateTab('world');
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#181C24] flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="text-stone-100 font-medium">{g.name}</span>
                  <span className="text-stone-400">Guild Calibration</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
