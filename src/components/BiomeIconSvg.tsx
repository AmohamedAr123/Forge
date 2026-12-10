import type { BiomeTierRoman } from '../types/wiki';

interface BiomeIconSvgProps {
  biomeId: string;
  tier?: BiomeTierRoman;
  className?: string;
}

export function BiomeIconSvg({ biomeId, tier = 'I', className = 'w-8 h-8' }: BiomeIconSvgProps) {
  switch (biomeId) {
    // TIER I — THE BORDERLANDS
    case 'whispering_timberland':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#102419" stroke="#4ADE80" strokeOpacity="0.6" strokeWidth="1.5" />
          <circle cx="23.5" cy="8.5" r="3" fill="#FDE047" fillOpacity="0.85" />
          <path d="M11 23V26M11 8L6 16H9.2L5.5 22.5H16.5L12.8 16H16L11 8Z" fill="#22C55E" fillOpacity="0.4" stroke="#86EFAC" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M20.5 23.5V26M20.5 12L17 18H19.5L16.8 23.5H24.2L21.5 18H24L20.5 12Z" fill="#16A34A" fillOpacity="0.45" stroke="#4ADE80" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );

    case 'coppervein_hills':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#241911" stroke="#F59E0B" strokeOpacity="0.65" strokeWidth="1.5" />
          <path d="M4 23.5C7 16 11.5 13 15.5 16.5C18.5 19 21 11.5 28 18.5V25.5H4V23.5Z" fill="#78350F" fillOpacity="0.65" stroke="#FBBF24" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M10.5 20.5L15 17.5L18.5 21L13.8 23.8L10.5 20.5Z" fill="#EA580C" stroke="#FDBA74" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M20 12L23.5 8.5M23.5 8.5L21 8.5M23.5 8.5L23.5 11" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'mirefen_bog':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#13221A" stroke="#84CC16" strokeOpacity="0.65" strokeWidth="1.5" />
          <ellipse cx="16" cy="22.5" rx="10" ry="3.6" fill="#3F6212" fillOpacity="0.6" stroke="#A3E635" strokeWidth="1.3" />
          <path d="M9.5 22V10.5M9.5 10.5L8.2 12.2M13.5 22.5V13.5M22.5 22V11.5" stroke="#BEF264" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="21.5" y="10.5" width="2" height="4.2" rx="1" fill="#A16207" />
          <circle cx="16" cy="14" r="1.8" fill="#A3E635" fillOpacity="0.5" stroke="#D9F99D" strokeWidth="1.1" />
          <circle cx="18.5" cy="9.5" r="1.3" fill="#BEF264" fillOpacity="0.7" />
        </svg>
      );

    case 'sunscorch_badlands':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#2A170D" stroke="#FB923C" strokeOpacity="0.7" strokeWidth="1.5" />
          <circle cx="21.5" cy="9.5" r="3.4" fill="#F97316" stroke="#FDE047" strokeWidth="1.2" />
          <path d="M21.5 4.2V5.2M26.8 9.5H25.8M16.2 9.5H17.2M25.2 5.8L24.5 6.5M17.8 13.2L18.5 12.5" stroke="#FDE047" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M4.5 24.5L7.5 16.5H15.5L17.5 20.5H23.5L26 24.5H4.5Z" fill="#9A3412" fillOpacity="0.65" stroke="#FDBA74" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9.5 24.5L11.5 22.2L13.5 24.5" stroke="#FED7AA" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    // TIER II — THE DEEP FRONTIER
    case 'ironroot_caverns':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#131C26" stroke="#60A5FA" strokeOpacity="0.65" strokeWidth="1.5" />
          <path d="M5 25V13.5C5 8.5 9.8 5.5 16 5.5C22.2 5.5 27 8.5 27 13.5V25H5Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.4" />
          <path d="M10.5 6.5L12 12L13.5 6.2M18.5 6.2L20 11.5L21.5 6.6" fill="#64748B" stroke="#CBD5E1" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M7.5 25C9.5 19.5 13 17.5 16 19.5C19 17.5 22.5 19.5 24.5 25" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="16" cy="15.5" r="2.1" fill="#38BDF8" fillOpacity="0.55" stroke="#BAE6FD" strokeWidth="1.1" />
        </svg>
      );

    case 'frostpeak_ridge':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#0D2034" stroke="#38BDF8" strokeOpacity="0.75" strokeWidth="1.5" />
          <path d="M4.5 24.5L12.5 8.5L17.5 17L21.5 10.5L27.5 24.5H4.5Z" fill="#0369A1" fillOpacity="0.45" stroke="#7DD3FC" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12.5 8.5L10.3 13.5L12.5 12.2L14.7 13.8L12.5 8.5Z" fill="#E0F2FE" />
          <path d="M21.5 10.5L19.8 14.5L21.5 13.4L23.2 14.6L21.5 10.5Z" fill="#E0F2FE" />
          <path d="M7 7.5H9.5M8.25 6.25V8.75" stroke="#BAE6FD" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'gloomspore_hollow':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#13162D" stroke="#2DD4BF" strokeOpacity="0.7" strokeWidth="1.5" />
          <path d="M13.8 16.5V24.5M8.2 16.5C8.2 11.2 11.4 8.5 15.2 8.5C19 8.5 21.8 11.2 21.8 16.5H8.2Z" fill="#0F766E" fillOpacity="0.65" stroke="#5EEAD4" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M22.2 19.5V24.5M18.8 19.5C18.8 16.5 20.6 14.8 22.8 14.8C25 14.8 26.5 16.5 26.5 19.5H18.8Z" fill="#6D28D9" fillOpacity="0.55" stroke="#C4B5FD" strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="13" cy="12" r="1.1" fill="#99F6E4" />
          <circle cx="17.2" cy="13.2" r="0.9" fill="#99F6E4" />
          <circle cx="8" cy="9" r="1.1" fill="#5EEAD4" />
          <circle cx="24" cy="9.5" r="1.2" fill="#C4B5FD" />
        </svg>
      );

    case 'shattered_basalt_gorge':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#171926" stroke="#818CF8" strokeOpacity="0.65" strokeWidth="1.5" />
          <rect x="5" y="10" width="5.5" height="15" rx="1" fill="#334155" stroke="#94A3B8" strokeWidth="1.2" />
          <rect x="10.5" y="13.5" width="4" height="11.5" rx="1" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
          <rect x="17.5" y="12.5" width="4" height="12.5" rx="1" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />
          <rect x="21.5" y="8.5" width="5.5" height="16.5" rx="1" fill="#334155" stroke="#94A3B8" strokeWidth="1.2" />
          <path d="M16 6.5L14.5 13L17 17.5L15.2 25.5" stroke="#A5B4FC" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    // TIER III — HIGH-HAZARD FRONTIERS
    case 'cinderfall_caldera':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#2A110B" stroke="#F97316" strokeOpacity="0.75" strokeWidth="1.5" />
          <path d="M5 25L11.5 12.5H20.5L27 25H5Z" fill="#7C2D12" fillOpacity="0.75" stroke="#FB923C" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M12.5 12.5L16 15L19.5 12.5" fill="#F97316" stroke="#FDE047" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 14.5C15.2 17.5 17.5 19.5 15.8 24.5" stroke="#FDBA74" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="13" cy="8.5" r="1.2" fill="#FDE047" />
          <circle cx="18.5" cy="7" r="1.4" fill="#FB923C" />
          <circle cx="15.8" cy="10" r="1" fill="#FEF08A" />
        </svg>
      );

    case 'stormspire_crags':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#131B2E" stroke="#38BDF8" strokeOpacity="0.75" strokeWidth="1.5" />
          <path d="M5.5 25L11 14L15 19L19.5 11.5L26.5 25H5.5Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M18 5L13.2 12.5H17.2L14.5 20.5L21 11.5H16.8L18 5Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="1.1" strokeLinejoin="round" />
        </svg>
      );

    case 'blighted_catacombs':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#1B1321" stroke="#A3E635" strokeOpacity="0.65" strokeWidth="1.5" />
          <path d="M7.5 25V14.5C7.5 9.8 11.2 6.2 16 6.2C20.8 6.2 24.5 9.8 24.5 14.5V25H7.5Z" fill="#1E1B2E" stroke="#9CA3AF" strokeWidth="1.4" />
          <circle cx="16" cy="14" r="3.6" fill="#E5E7EB" />
          <rect x="14.2" y="16.5" width="3.6" height="2.4" rx="0.8" fill="#E5E7EB" />
          <circle cx="14.6" cy="13.8" r="1" fill="#111827" />
          <circle cx="17.4" cy="13.8" r="1" fill="#111827" />
          <path d="M10.5 22.5C12.5 20.5 19.5 20.5 21.5 22.5" stroke="#84CC16" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'whispering_crystal_depths':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#12172E" stroke="#E879F9" strokeOpacity="0.7" strokeWidth="1.5" />
          <path d="M16 5.5L20 13.5L18.2 25H13.8L12 13.5L16 5.5Z" fill="#06B6D4" fillOpacity="0.5" stroke="#67E8F9" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9.5 11.5L12.5 17L11.5 25H7.5L6.8 18.5L9.5 11.5Z" fill="#A855F7" fillOpacity="0.5" stroke="#E9D5FF" strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M22.5 12L25.2 18.5L24.5 25H20.5L19.5 17L22.5 12Z" fill="#C026D3" fillOpacity="0.45" stroke="#F5D0FE" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );

    // TIER IV — ABYSS & WORLD-FORGE RIFT
    case 'dragonspine_graveyard':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#23131A" stroke="#FB7185" strokeOpacity="0.75" strokeWidth="1.5" />
          <path d="M6.5 24C8.5 16.5 13 11.5 21.5 10.5" stroke="#FDE68A" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M9.5 17.5L13.5 22.5M12.5 14L17 20.5M16 11.8L20.5 18" stroke="#E2E8F0" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M20.5 8.5L25.5 7L24 11.5L27 12.5L22.5 14.5L20.5 8.5Z" fill="#FECDD3" stroke="#FB7185" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );

    case 'sunken_starlight_ruin':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#0E1530" stroke="#67E8F9" strokeOpacity="0.75" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="8.5" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M9.5 24.5V16.5C9.5 12.8 12.4 10 16 10C19.6 10 22.5 12.8 22.5 16.5V24.5" stroke="#7DD3FC" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M16 11.5L17.4 15L21 16.4L17.4 17.8L16 21.4L14.6 17.8L11 16.4L14.6 15L16 11.5Z" fill="#FEF08A" stroke="#FDE047" strokeWidth="1" />
        </svg>
      );

    case 'nether_rift_chasm':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#1F0B26" stroke="#C084FC" strokeOpacity="0.8" strokeWidth="1.5" />
          <path d="M16 4.5L18.5 10.5L15 15.5L19 20.5L15.5 27.5L13 20.5L16.5 15.5L13 10.5L16 4.5Z" fill="#F43F5E" fillOpacity="0.7" stroke="#F5D0FE" strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="16" cy="16" rx="8.5" ry="4" transform="rotate(-25 16 16)" stroke="#A855F7" strokeWidth="1.3" strokeDasharray="3 2" />
          <circle cx="9" cy="10" r="1.1" fill="#E879F9" />
          <circle cx="23.5" cy="21.5" r="1.2" fill="#FB7185" />
        </svg>
      );

    case 'primordial_core':
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#1E1029" stroke="#FACC15" strokeOpacity="0.8" strokeWidth="1.5" />
          <ellipse cx="16" cy="16" rx="10.5" ry="4.2" transform="rotate(-28 16 16)" stroke="#38BDF8" strokeWidth="1.3" />
          <ellipse cx="16" cy="16" rx="10.5" ry="4.2" transform="rotate(28 16 16)" stroke="#C084FC" strokeWidth="1.3" />
          <circle cx="16" cy="16" r="5" fill="#F97316" stroke="#FEF08A" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="2.2" fill="#FEF9C3" />
        </svg>
      );

    default: {
      const stroke =
        tier === 'IV'
          ? '#C084FC'
          : tier === 'III'
          ? '#F97316'
          : tier === 'II'
          ? '#38BDF8'
          : '#4ADE80';
      return (
        <svg viewBox="0 0 32 32" className={`${className} shrink-0`} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#141822" stroke={stroke} strokeWidth="1.5" />
          <path d="M7 22L13.5 11.5L18 17.5L21 13L25.5 22H7Z" fill={stroke} fillOpacity="0.3" stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    }
  }
}
