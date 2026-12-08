import { ENCHANTMENT_GEM_BY_ID, GEM_LEVEL_ROMAN } from '../data/enchantmentGems';
import type { GemLevel } from '../types/wiki';

interface GemIconSvgProps {
  gemId: string;
  level?: GemLevel;
  className?: string;
}

export function GemIconSvg({ gemId, level = 1, className = 'w-8 h-8' }: GemIconSvgProps) {
  const gem = ENCHANTMENT_GEM_BY_ID[gemId];
  const color = gem?.colorHex ?? '#38BDF8';
  const accent = gem?.accentHex ?? '#BAE6FD';
  const roman = GEM_LEVEL_ROMAN[level];

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <svg viewBox="0 0 40 40" className="w-full h-full drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
        <defs>
          <linearGradient id={`gem-grad-${gemId}-${level}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={accent} />
            <stop offset="52%" stopColor={color} />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        {/* Outer octagonal bezel / aura for higher levels */}
        {level >= 2 && (
          <polygon
            points="20,2 34,11 34,29 20,38 6,29 6,11"
            fill="none"
            stroke={level === 4 ? '#FDE047' : level === 3 ? '#E879F9' : '#38BDF8'}
            strokeWidth={level === 4 ? 1.8 : 1.2}
            strokeOpacity={0.8}
          />
        )}
        {/* Main faceted crystal silhouette */}
        <polygon
          points="20,5 31,13 31,27 20,35 9,27 9,13"
          fill={`url(#gem-grad-${gemId}-${level})`}
          stroke="#F8FAFC"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        {/* Inner crown facet */}
        <polygon
          points="20,10 26,15 26,25 20,30 14,25 14,15"
          fill={accent}
          fillOpacity="0.28"
          stroke={accent}
          strokeOpacity="0.65"
          strokeWidth="0.7"
        />
        {/* Specular highlight */}
        <polygon points="15,13 20,10 17,18 12,16" fill="#FFFFFF" fillOpacity="0.55" />
      </svg>
      <span
        className={`absolute -bottom-0.5 -right-0.5 px-1 rounded text-[9px] font-mono font-bold leading-tight border ${
          level === 4
            ? 'bg-amber-400 text-[#0B0D11] border-amber-200'
            : level === 3
            ? 'bg-fuchsia-500 text-white border-fuchsia-300'
            : level === 2
            ? 'bg-sky-500 text-[#0B0D11] border-sky-300'
            : 'bg-[#0B0D11] text-stone-200 border-slate-400/40'
        }`}
      >
        {roman}
      </span>
    </div>
  );
}
