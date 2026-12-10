import { useEffect, useMemo } from 'react';
import { Compass, Users, X } from 'lucide-react';
import { ExpeditionCommandCenter } from '../../components/ExpeditionCommandCenter';
import { useGameState } from '../../context/GameStateContext';
import { getGuildXpProgress } from '../../engine/expeditionEngine';

interface BiomeTravelModalProps {
  gold: number;
  travelFeedback?: string | null;
  setTravelFeedback?: (msg: string | null) => void;
  onNavigateNpcs?: () => void;
  onClose: () => void;
}

export function BiomeTravelModal({
  gold,
  onNavigateNpcs,
  onClose,
}: BiomeTravelModalProps) {
  const { state } = useGameState();
  const guildProgress = useMemo(() => getGuildXpProgress(state.guildXp), [state.guildXp]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-30 bg-[#07090D]/90 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0 bg-[#0E1117]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                Guild Raid &amp; Charter Portal · 16 Realms
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                Guild Lv {guildProgress.level} ({guildProgress.rankTitle}) · Treasury{' '}
                <span className="font-mono text-amber-300 font-semibold">
                  {gold.toLocaleString()}g
                </span>{' '}
                · Active Raids{' '}
                <span className="font-mono text-sky-300">
                  {state.activeExpeditions.length}/{guildProgress.maxConcurrentExpeditions}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onNavigateNpcs && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateNpcs();
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-amber-500/35 bg-[#181C24] hover:border-amber-400 text-xs font-medium text-amber-200 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Staff &amp; Guilds</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close Raid Portal"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
          <ExpeditionCommandCenter />
        </div>
      </div>
    </div>
  );
}
