import { useMemo } from 'react';
import type { BlueprintTier, EquipmentTypeId } from '../types/wiki';
import { paintGearIcon } from './gearPainter';
import { paintSwordIcon, type SwordCategory } from './swordPainter';

interface EquipmentSvgProps {
  typeId: EquipmentTypeId;
  name?: string;
  silhouette?: string;
  tier?: BlueprintTier;
  primaryColor?: string;
  secondaryColor?: string;
  slotColors?: string[];
  className?: string;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const cleanA = hexA.replace('#', '');
  const cleanB = hexB.replace('#', '');
  if (cleanA.length !== 6 || cleanB.length !== 6) return hexA;
  const rA = parseInt(cleanA.slice(0, 2), 16);
  const gA = parseInt(cleanA.slice(2, 4), 16);
  const bA = parseInt(cleanA.slice(4, 6), 16);
  const rB = parseInt(cleanB.slice(0, 2), 16);
  const gB = parseInt(cleanB.slice(2, 4), 16);
  const bB = parseInt(cleanB.slice(4, 6), 16);
  const r = Math.round(rA + (rB - rA) * t);
  const g = Math.round(gA + (gB - gA) * t);
  const b = Math.round(bA + (bB - bA) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const TIER_FRAME_COLORS: Record<BlueprintTier, string> = {
  Starter: 'rgba(148,163,184,0.28)',
  Apprentice: 'rgba(168,130,90,0.45)',
  Journeyman: 'rgba(96,165,250,0.5)',
  Veteran: 'rgba(167,139,250,0.58)',
  Master: 'rgba(245,158,11,0.68)',
  Mythic: 'rgba(34,211,238,0.75)',
};

const DAGGER_ICON_CACHE = new Map<string, string>();

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface DaggerTheme {
  aura: string;
  bladeLight: string;
  bladeMid: string;
  bladeDark: string;
  guardMain: string;
  guardLight: string;
  gripMain: string;
  gripAccent: string;
  gemColor: string;
  fullerGlow: string | null;
  styleTag: 'fire' | 'frost' | 'venom' | 'void' | 'blood' | 'gale' | 'spectral' | 'steel';
}

function getDaggerTheme(name: string, tier: BlueprintTier): DaggerTheme {
  const n = name.toLowerCase();

  if (n.includes('abyssal') || n.includes('phantom') || n.includes('nightwatch')) {
    return {
      aura: '#A855F7',
      bladeLight: '#C4B5FD',
      bladeMid: '#312E81',
      bladeDark: '#0F0A1E',
      guardMain: '#4C1D95',
      guardLight: '#DDD6FE',
      gripMain: '#1E1B4B',
      gripAccent: '#A855F7',
      gemColor: '#E879F9',
      fullerGlow: '#C084FC',
      styleTag: 'void',
    };
  }
  if (n.includes('crimson') || n.includes('merciless')) {
    return {
      aura: '#EF4444',
      bladeLight: '#FECACA',
      bladeMid: '#7F1D1D',
      bladeDark: '#1F0709',
      guardMain: '#D97706',
      guardLight: '#FDE68A',
      gripMain: '#450A0A',
      gripAccent: '#B45309',
      gemColor: '#FF2A55',
      fullerGlow: '#FB7185',
      styleTag: 'blood',
    };
  }
  if (n.includes('frost')) {
    return {
      aura: '#38BDF8',
      bladeLight: '#F0F9FF',
      bladeMid: '#0284C7',
      bladeDark: '#0C2D48',
      guardMain: '#94A3B8',
      guardLight: '#E0F2FE',
      gripMain: '#1E3A5F',
      gripAccent: '#7DD3FC',
      gemColor: '#22D3EE',
      fullerGlow: '#BAE6FD',
      styleTag: 'frost',
    };
  }
  if (n.includes('viper') || n.includes('gutter')) {
    return {
      aura: '#22C55E',
      bladeLight: '#BBF7D0',
      bladeMid: '#15803D',
      bladeDark: '#062614',
      guardMain: '#78716C',
      guardLight: '#D6D3D1',
      gripMain: '#1C1917',
      gripAccent: '#4ADE80',
      gemColor: '#4ADE80',
      fullerGlow: '#86EFAC',
      styleTag: 'venom',
    };
  }
  if (n.includes('hollow')) {
    return {
      aura: '#2DD4BF',
      bladeLight: '#CCFBF1',
      bladeMid: '#0F766E',
      bladeDark: '#042F2E',
      guardMain: '#94A3B8',
      guardLight: '#F1F5F9',
      gripMain: '#1E293B',
      gripAccent: '#5EEAD4',
      gemColor: '#5EEAD4',
      fullerGlow: '#99F6E4',
      styleTag: 'spectral',
    };
  }
  if (n.includes('gale') || n.includes('silent')) {
    return {
      aura: '#93C5FD',
      bladeLight: '#FFFFFF',
      bladeMid: '#94A3B8',
      bladeDark: '#334155',
      guardMain: '#E2E8F0',
      guardLight: '#FFFFFF',
      gripMain: '#312E81',
      gripAccent: '#BAE6FD',
      gemColor: '#60A5FA',
      fullerGlow: '#E0F2FE',
      styleTag: 'gale',
    };
  }
  if (tier === 'Master' || tier === 'Mythic') {
    return {
      aura: '#F59E0B',
      bladeLight: '#FEF9C3',
      bladeMid: '#D97706',
      bladeDark: '#451A03',
      guardMain: '#F59E0B',
      guardLight: '#FEF08A',
      gripMain: '#7C2D12',
      gripAccent: '#FBBF24',
      gemColor: '#F97316',
      fullerGlow: '#FDE047',
      styleTag: 'fire',
    };
  }
  if (tier === 'Starter') {
    return {
      aura: '#94A3B8',
      bladeLight: '#CBD5E1',
      bladeMid: '#64748B',
      bladeDark: '#1E293B',
      guardMain: '#78716C',
      guardLight: '#A8A29E',
      gripMain: '#452B18',
      gripAccent: '#78716C',
      gemColor: '#94A3B8',
      fullerGlow: null,
      styleTag: 'steel',
    };
  }
  return {
    aura: tier === 'Veteran' ? '#A78BFA' : tier === 'Journeyman' ? '#60A5FA' : '#D97706',
    bladeLight: '#F8FAFC',
    bladeMid: '#94A3B8',
    bladeDark: '#1E293B',
    guardMain: '#D97706',
    guardLight: '#FDE68A',
    gripMain: '#5C3419',
    gripAccent: '#F59E0B',
    gemColor: tier === 'Veteran' ? '#C084FC' : '#38BDF8',
    fullerGlow: tier === 'Veteran' ? '#DDD6FE' : null,
    styleTag: 'steel',
  };
}

function paintDaggerIcon(
  name: string,
  silhouette: string,
  tier: BlueprintTier,
  slotColors?: string[]
): string {
  const colorSig = slotColors?.filter(Boolean).join('|') ?? '';
  const key = `${name}_${silhouette}_${tier}_${colorSig}_v2`;
  const existing = DAGGER_ICON_CACHE.get(key);
  if (existing) return existing;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const baseTheme = getDaggerTheme(name, tier);
  const c0 = slotColors?.[0];
  const c1 = slotColors?.[1];
  const c2 = slotColors?.[2] ?? slotColors?.[3];
  const theme: DaggerTheme = {
    ...baseTheme,
    ...(c0
      ? {
          bladeMid: c0,
          bladeLight: mixHex(c0, '#FFFFFF', 0.6),
          bladeDark: mixHex(c0, '#090D16', 0.7),
          aura: c0,
        }
      : {}),
    ...(c1
      ? {
          guardMain: c1,
          guardLight: mixHex(c1, '#FFFFFF', 0.45),
          gripMain: mixHex(c1, '#090D16', 0.35),
          gripAccent: mixHex(c1, '#FFFFFF', 0.25),
        }
      : {}),
    ...(c2
      ? {
          gemColor: c2,
          fullerGlow: mixHex(c2, '#FFFFFF', 0.28),
        }
      : {}),
  };
  const seed = hashString(key);
  const sil = silhouette.toLowerCase();

  // 1. Rich RPG Card Backdrop + Diagonal Volumetric Light Shaft
  roundRectPath(ctx, 4, 4, size - 8, size - 8, 22);
  const bg = ctx.createRadialGradient(80, 74, 8, 80, 80, 96);
  bg.addColorStop(0, theme.bladeDark);
  bg.addColorStop(0.55, '#0E1422');
  bg.addColorStop(1, '#06080E');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.save();
  ctx.clip();

  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(148, 12, 16, 148);
  beam.addColorStop(0, 'rgba(255,255,255,0.03)');
  beam.addColorStop(0.45, `${theme.aura}44`);
  beam.addColorStop(0.65, `${theme.aura}22`);
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(92, 0);
  ctx.lineTo(160, 0);
  ctx.lineTo(68, 160);
  ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();

  // Center luminous aura behind the blade
  const halo = ctx.createRadialGradient(84, 76, 6, 84, 76, 56);
  halo.addColorStop(0, `${theme.aura}66`);
  halo.addColorStop(0.55, `${theme.aura}1F`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // 2. Transform into diagonal dagger axis (pointing Top-Right, handle Bottom-Left)
  ctx.save();
  ctx.translate(80, 80);
  ctx.rotate(-Math.PI / 4); // +X becomes blade tip (+58), -X becomes pommel (-58)

  // Drop Shadow underneath dagger
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.beginPath();
  ctx.ellipse(2, 14, 52, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- A. BLADE BODY (Two-tone beveled halves for crisp 3D edge!) ---
  const drawBeveledBlade = (
    topPts: [number, number][],
    botPts: [number, number][]
  ) => {
    // Upper Lit Bevel Face
    ctx.beginPath();
    topPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    const upperGrad = ctx.createLinearGradient(-12, -16, 56, 2);
    upperGrad.addColorStop(0, theme.bladeMid);
    upperGrad.addColorStop(0.45, theme.bladeLight);
    upperGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = upperGrad;
    ctx.fill();

    // Lower Shaded Bevel Face
    ctx.beginPath();
    botPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    const lowerGrad = ctx.createLinearGradient(-12, 0, 56, 16);
    lowerGrad.addColorStop(0, theme.bladeDark);
    lowerGrad.addColorStop(0.55, theme.bladeMid);
    lowerGrad.addColorStop(1, theme.bladeLight);
    ctx.fillStyle = lowerGrad;
    ctx.fill();

    // Central Ridge Highlight Line
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(topPts[0][0], topPts[0][1]);
    ctx.lineTo(topPts[topPts.length - 1][0], topPts[topPts.length - 1][1]);
    ctx.stroke();

    // Dark Crisp Ink Contour
    ctx.strokeStyle = 'rgba(6,8,14,0.92)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    topPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    for (let i = botPts.length - 1; i >= 0; i--) {
      ctx.lineTo(botPts[i][0], botPts[i][1]);
    }
    ctx.closePath();
    ctx.stroke();
  };

  if (sil.includes('kris')) {
    // Serpentine flame-waved Kris blade
    drawBeveledBlade(
      [
        [-12, 0],
        [4, -8],
        [18, -3],
        [32, -10],
        [46, -4],
        [60, 0],
      ],
      [
        [-12, 0],
        [4, 4],
        [18, 9],
        [32, 2],
        [46, 7],
        [60, 0],
      ]
    );
  } else if (sil.includes('kukri')) {
    // Recurved heavy-belly Kukri
    drawBeveledBlade(
      [
        [-12, -2],
        [8, -7],
        [34, -14],
        [58, -4],
      ],
      [
        [-12, 5],
        [6, 3],
        [24, 15],
        [44, 11],
        [58, -4],
      ]
    );
    // Iconic Gurkha notch
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.arc(-5, 5, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (sil.includes('stiletto') || sil.includes('misericorde')) {
    // Needle-thin armor-piercing Stiletto / Misericorde
    drawBeveledBlade(
      [
        [-12, 0],
        [-8, -5.5],
        [34, -3],
        [63, 0],
      ],
      [
        [-12, 0],
        [-8, 5.5],
        [34, 3],
        [63, 0],
      ]
    );
  } else if (sil.includes('shadowfang')) {
    // Jagged reverse-fang obsidian blade
    drawBeveledBlade(
      [
        [-12, -1],
        [4, -11],
        [12, -6],
        [24, -13],
        [32, -7],
        [46, -12],
        [61, -2],
      ],
      [
        [-12, 6],
        [14, 9],
        [38, 6],
        [61, -2],
      ]
    );
  } else if (sil.includes('skinning')) {
    // Curved sweeping hunter skinning knife
    drawBeveledBlade(
      [
        [-12, -4],
        [28, -5],
        [52, -11],
        [59, -5],
      ],
      [
        [-12, 6],
        [18, 12],
        [42, 8],
        [59, -5],
      ]
    );
  } else if (sil.includes('parrying')) {
    // Serrated sword-breaker Parrying Dagger
    drawBeveledBlade(
      [
        [-12, 0],
        [-6, -8],
        [8, -7],
        [12, -4],
        [18, -7],
        [22, -4],
        [28, -7],
        [60, 0],
      ],
      [
        [-12, 0],
        [-6, 8],
        [42, 5.5],
        [60, 0],
      ]
    );
  } else {
    // Dirk, Rondel, Crude Iron Dagger (broad double-edged diamond taper)
    const width = sil.includes('dirk') ? 10 : 8.5;
    drawBeveledBlade(
      [
        [-12, 0],
        [-8, -width],
        [36, -width * 0.68],
        [60, 0],
      ],
      [
        [-12, 0],
        [-8, width],
        [36, width * 0.68],
        [60, 0],
      ]
    );
  }

  // --- B. FULLER RUNES / DAMASCUS / GLOWING VEINS ON BLADE ---
  if (theme.fullerGlow) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = theme.fullerGlow;
    ctx.shadowColor = theme.aura;
    ctx.shadowBlur = 8;
    ctx.lineWidth = tier === 'Mythic' ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(36, 0);
    ctx.stroke();

    // Etched glowing rune ticks for higher tiers or unique seed variations
    if (tier === 'Veteran' || tier === 'Master' || tier === 'Mythic' || seed % 2 === 0) {
      ctx.lineWidth = 1.2;
      for (let rx = 4; rx <= 28; rx += 8) {
        ctx.beginPath();
        ctx.moveTo(rx, -3);
        ctx.lineTo(rx + 3, 0);
        ctx.lineTo(rx, 3);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // --- C. FANCY CROSSGUARD / RONDEL DISC / PARRYING BASKET ---
  ctx.save();
  const guardG = ctx.createLinearGradient(-16, -24, -10, 24);
  guardG.addColorStop(0, theme.guardLight);
  guardG.addColorStop(0.5, theme.guardMain);
  guardG.addColorStop(1, '#1C1917');
  ctx.fillStyle = guardG;
  ctx.strokeStyle = 'rgba(6,8,14,0.92)';
  ctx.lineWidth = 1.8;

  if (sil.includes('rondel')) {
    // Classic Circular Disc Guard
    ctx.beginPath();
    ctx.ellipse(-13, 0, 5.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('parrying')) {
    // Swept S-curve Parrying Guard + Knuckle Ring
    ctx.beginPath();
    ctx.moveTo(-16, -22);
    ctx.quadraticCurveTo(-5, -18, -10, 0);
    ctx.quadraticCurveTo(-18, 18, -8, 22);
    ctx.lineTo(-14, 24);
    ctx.quadraticCurveTo(-24, 15, -16, 0);
    ctx.quadraticCurveTo(-11, -14, -21, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = theme.guardLight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-13, 8, 7, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (sil.includes('kris') || sil.includes('shadowfang')) {
    // Winged Serpent / Fang Crossguard
    ctx.beginPath();
    ctx.moveTo(-11, -18);
    ctx.quadraticCurveTo(-4, -8, -10, 0);
    ctx.quadraticCurveTo(-4, 8, -11, 18);
    ctx.lineTo(-18, 14);
    ctx.lineTo(-16, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Ornate Tapered Quillons
    ctx.beginPath();
    ctx.moveTo(-10, -19);
    ctx.quadraticCurveTo(-7, 0, -10, 19);
    ctx.lineTo(-16, 17);
    ctx.quadraticCurveTo(-14, 0, -16, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // --- D. WRAPPED LEATHER/WIRE GRIP ---
  const gripG = ctx.createLinearGradient(-44, -6, -16, 6);
  gripG.addColorStop(0, theme.gripMain);
  gripG.addColorStop(0.45, theme.gripAccent);
  gripG.addColorStop(1, '#0B0D11');
  ctx.fillStyle = gripG;
  roundRectPath(ctx, -45, -5.5, 30, 11, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,8,14,0.9)';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Diagonal grip spiral bands
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.3;
  for (let gx = -40; gx <= -20; gx += 5) {
    ctx.beginPath();
    ctx.moveTo(gx, -5);
    ctx.lineTo(gx + 3, 5);
    ctx.stroke();
  }

  // --- E. ORNATE GEMSTONE POMMEL ---
  const pomG = ctx.createRadialGradient(-49, -2, 1, -48, 0, 9);
  pomG.addColorStop(0, theme.guardLight);
  pomG.addColorStop(0.6, theme.guardMain);
  pomG.addColorStop(1, '#1C1917');
  ctx.fillStyle = pomG;
  ctx.beginPath();
  if (sil.includes('rondel')) {
    ctx.ellipse(-47, 0, 4.5, 11, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(-49, 0, 7.5, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,8,14,0.9)';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Inset faceted Pommel Gem
  ctx.fillStyle = theme.gemColor;
  ctx.beginPath();
  ctx.arc(-49, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-50.2, -1.2, 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // exit rotated dagger frame

  // 3. Magical Sparks / Frost Crystals / Specular Glints (especially Veteran–Mythic)
  if (tier !== 'Starter') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sparkCount = tier === 'Mythic' ? 16 : tier === 'Master' ? 12 : tier === 'Veteran' ? 8 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (((seed + i * 79) % 360) * Math.PI) / 180;
      const dist = 24 + ((seed + i * 29) % 44);
      const sx = 80 + Math.cos(angle) * dist;
      const sy = 80 + Math.sin(angle) * dist;
      const r = 1.2 + (i % 3) * 0.6;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.2);
      sg.addColorStop(0, '#FFFFFF');
      sg.addColorStop(0.45, theme.aura);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Sculpted Tier-Colored Metallic Frame
  roundRectPath(ctx, 4, 4, size - 8, size - 8, 22);
  ctx.strokeStyle = TIER_FRAME_COLORS[tier] ?? 'rgba(245,158,11,0.55)';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  roundRectPath(ctx, 7, 7, size - 14, size - 14, 19);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const dataUrl = canvas.toDataURL('image/png');
  DAGGER_ICON_CACHE.set(key, dataUrl);
  return dataUrl;
}

const DEFAULT_GEAR_SHOWCASE: Record<string, { name: string; silhouette: string }> = {
  daggers: { name: 'Abyssal Shadowfang', silhouette: 'Shadowfang' },
  shortswords: { name: 'Sovereign Gladius', silhouette: 'Gladius' },
  longswords: { name: 'Celestial Flamberge', silhouette: 'Flamberge' },
  greatswords: { name: 'Cataclysm Zweihander', silhouette: 'Zweihander' },
  axes: { name: 'Molten Labrys', silhouette: 'Labrys' },
  warhammers: { name: 'Sovereign Maul', silhouette: 'War Maul' },
  forge_hammers: { name: 'Master Cross-Peen', silhouette: 'Cross-Peen' },
  pickaxes: { name: 'Deep-Seam Pickaxe', silhouette: 'Miner Pick' },
  spears: { name: 'Valkyrie Halberd', silhouette: 'Halberd' },
  bows: { name: 'Emberwing Recurve', silhouette: 'Recurve Bow' },
  crossbows: { name: 'Siege Arbalest', silhouette: 'Heavy Arbalest' },
  staves: { name: 'Astral Spire Staff', silhouette: 'Crystal Spire' },
  orbs: { name: 'Celestial Astrolabe', silhouette: 'Astrolabe Orb' },
  shields: { name: 'Imperial Heater Shield', silhouette: 'Heater Shield' },
  helmets: { name: 'Drakemane Horned Helm', silhouette: 'Horned Helm' },
  chestplates: { name: 'Sovereign Cuirass', silhouette: 'Plate Cuirass' },
  light_armor: { name: 'Ranger Brigandine', silhouette: 'Leather Brigandine' },
  gauntlets: { name: 'Titan Plate Gauntlets', silhouette: 'Plate Gauntlet' },
  greaves: { name: 'Vanguard Greaves', silhouette: 'Sabaton Greaves' },
  cloaks: { name: 'Crimson Royal Cloak', silhouette: 'Noble Mantle' },
  jewelry: { name: 'Sunstone Signet Amulet', silhouette: 'Amulet Pendant' },
};

export function EquipmentSvg({
  typeId,
  name = '',
  silhouette = '',
  tier = 'Journeyman',
  primaryColor,
  secondaryColor,
  slotColors,
  className = 'w-14 h-14',
}: EquipmentSvgProps) {
  const colorKey = slotColors?.join('|') || [primaryColor, secondaryColor].filter(Boolean).join('|');

  const paintedSrc = useMemo(() => {
    const effectiveColors =
      slotColors && slotColors.length > 0
        ? slotColors
        : [primaryColor, secondaryColor].filter((c): c is string => Boolean(c));

    if (typeId === 'daggers') {
      return paintDaggerIcon(
        name || silhouette || 'Abyssal Shadowfang',
        silhouette || 'Shadowfang',
        tier,
        effectiveColors
      );
    }
    if (typeId === 'shortswords' || typeId === 'longswords' || typeId === 'greatswords') {
      const defaultName =
        typeId === 'shortswords'
          ? 'Sovereign Gladius'
          : typeId === 'longswords'
          ? 'Celestial Flamberge'
          : 'Cataclysm Zweihander';
      const defaultSil =
        typeId === 'shortswords'
          ? 'Gladius'
          : typeId === 'longswords'
          ? 'Flamberge'
          : 'Zweihander';
      return paintSwordIcon(
        typeId as SwordCategory,
        name || silhouette || defaultName,
        silhouette || defaultSil,
        tier,
        effectiveColors
      );
    }
    const showcase = DEFAULT_GEAR_SHOWCASE[typeId] ?? {
      name: 'Royal Forged Relic',
      silhouette: 'Standard',
    };
    return paintGearIcon(
      typeId,
      name || silhouette || showcase.name,
      silhouette || showcase.silhouette,
      tier,
      effectiveColors
    );
  }, [typeId, name, silhouette, tier, colorKey]);

  return (
    <img
      src={paintedSrc}
      alt={name || silhouette || `${typeId} Blueprint`}
      className={`rounded-lg object-contain select-none shrink-0 ${className}`}
      draggable={false}
    />
  );
}
