import type { BlueprintTier } from '../types/wiki';

export type SwordCategory = 'shortswords' | 'longswords' | 'greatswords';

const SWORD_ICON_CACHE = new Map<string, string>();

const TIER_FRAME_COLORS: Record<BlueprintTier, string> = {
  Starter: 'rgba(148,163,184,0.32)',
  Apprentice: 'rgba(180,136,88,0.52)',
  Journeyman: 'rgba(96,165,250,0.58)',
  Veteran: 'rgba(167,139,250,0.68)',
  Master: 'rgba(245,158,11,0.82)',
  Mythic: 'rgba(34,211,238,0.88)',
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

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

interface SwordTheme {
  bgCore: string;
  aura: string;
  edgeGlow: string | null;
  bladeLight: string;
  bladeMid: string;
  bladeDark: string;
  guardLight: string;
  guardMain: string;
  guardDark: string;
  gripMain: string;
  gripAccent: string;
  gemColor: string;
  runicColor: string | null;
  damascus: boolean;
  cracks: boolean;
}

function getSwordTheme(
  name: string,
  category: SwordCategory,
  tier: BlueprintTier,
  seed: number
): SwordTheme {
  const n = name.toLowerCase();

  if (n.includes('cataclysm')) {
    return {
      bgCore: '#280716',
      aura: '#F97316',
      edgeGlow: '#FB7185',
      bladeLight: '#FEF08A',
      bladeMid: '#991B1B',
      bladeDark: '#1E0818',
      guardLight: '#FDE047',
      guardMain: '#B91C1C',
      guardDark: '#2A080C',
      gripMain: '#270A16',
      gripAccent: '#F97316',
      gemColor: '#FF2A55',
      runicColor: '#FDE047',
      damascus: true,
      cracks: true,
    };
  }
  if (n.includes('abyss') || n.includes('rift-cleaver') || n.includes('doom')) {
    return {
      bgCore: '#170B2B',
      aura: '#A855F7',
      edgeGlow: '#C084FC',
      bladeLight: '#DDD6FE',
      bladeMid: '#3B0764',
      bladeDark: '#0C0618',
      guardLight: '#E9D5FF',
      guardMain: '#581C87',
      guardDark: '#160726',
      gripMain: '#1E1B4B',
      gripAccent: '#C084FC',
      gemColor: '#E879F9',
      runicColor: '#D8B4FE',
      damascus: true,
      cracks: true,
    };
  }
  if (n.includes('obsidian')) {
    return {
      bgCore: '#181020',
      aura: '#F43F5E',
      edgeGlow: '#FB7185',
      bladeLight: '#94A3B8',
      bladeMid: '#1E1B2E',
      bladeDark: '#05060A',
      guardLight: '#CBD5E1',
      guardMain: '#334155',
      guardDark: '#0F172A',
      gripMain: '#18181B',
      gripAccent: '#F43F5E',
      gemColor: '#FB7185',
      runicColor: '#FDA4AF',
      damascus: false,
      cracks: true,
    };
  }
  if (n.includes('searing') || n.includes('cinder') || n.includes('ash-fall') || n.includes('drake')) {
    return {
      bgCore: '#2B1006',
      aura: '#FB923C',
      edgeGlow: '#F97316',
      bladeLight: '#FEF08A',
      bladeMid: '#B45309',
      bladeDark: '#271005',
      guardLight: '#FDE68A',
      guardMain: '#D97706',
      guardDark: '#451A03',
      gripMain: '#450A0A',
      gripAccent: '#F59E0B',
      gemColor: '#FF4500',
      runicColor: '#FDBA74',
      damascus: true,
      cracks: n.includes('ash') || n.includes('drake'),
    };
  }
  if (n.includes('frost')) {
    return {
      bgCore: '#09223B',
      aura: '#38BDF8',
      edgeGlow: '#7DD3FC',
      bladeLight: '#F0F9FF',
      bladeMid: '#0284C7',
      bladeDark: '#082038',
      guardLight: '#E0F2FE',
      guardMain: '#64748B',
      guardDark: '#1E293B',
      gripMain: '#0F2942',
      gripAccent: '#38BDF8',
      gemColor: '#22D3EE',
      runicColor: '#BAE6FD',
      damascus: true,
      cracks: false,
    };
  }
  if (n.includes('celestial') || n.includes('eternal')) {
    return {
      bgCore: '#0D1C36',
      aura: '#38BDF8',
      edgeGlow: '#FDE047',
      bladeLight: '#FFFFFF',
      bladeMid: '#7DD3FC',
      bladeDark: '#1E3A8A',
      guardLight: '#FEF9C3',
      guardMain: '#F59E0B',
      guardDark: '#78350F',
      gripMain: '#1E3A8A',
      gripAccent: '#FDE047',
      gemColor: '#38BDF8',
      runicColor: '#FEF08A',
      damascus: true,
      cracks: false,
    };
  }
  if (n.includes('sovereign') || n.includes('crown') || n.includes('oathkeeper') || n.includes('valor')) {
    return {
      bgCore: '#221709',
      aura: '#F59E0B',
      edgeGlow: '#FBBF24',
      bladeLight: '#FFFFFF',
      bladeMid: '#CBD5E1',
      bladeDark: '#334155',
      guardLight: '#FEF08A',
      guardMain: '#D97706',
      guardDark: '#451A03',
      gripMain: '#7F1D1D',
      gripAccent: '#FBBF24',
      gemColor: '#EF4444',
      runicColor: '#FDE047',
      damascus: seed % 2 === 0,
      cracks: false,
    };
  }
  if (n.includes('moonlit') || n.includes('silvered')) {
    return {
      bgCore: '#101930',
      aura: '#93C5FD',
      edgeGlow: '#DBEAFE',
      bladeLight: '#FFFFFF',
      bladeMid: '#94A3B8',
      bladeDark: '#1E293B',
      guardLight: '#F8FAFC',
      guardMain: '#64748B',
      guardDark: '#1E293B',
      gripMain: '#1E1B4B',
      gripAccent: '#93C5FD',
      gemColor: '#60A5FA',
      runicColor: '#E0F2FE',
      damascus: true,
      cracks: false,
    };
  }
  if (n.includes('runic')) {
    return {
      bgCore: '#0C1E2C',
      aura: '#2DD4BF',
      edgeGlow: '#5EEAD4',
      bladeLight: '#E2E8F0',
      bladeMid: '#475569',
      bladeDark: '#0F172A',
      guardLight: '#D6D3D1',
      guardMain: '#78716C',
      guardDark: '#292524',
      gripMain: '#292524',
      gripAccent: '#2DD4BF',
      gemColor: '#2DD4BF',
      runicColor: '#5EEAD4',
      damascus: true,
      cracks: false,
    };
  }
  if (n.includes('copper')) {
    return {
      bgCore: '#24140D',
      aura: '#EA580C',
      edgeGlow: null,
      bladeLight: '#F1F5F9',
      bladeMid: '#64748B',
      bladeDark: '#1E293B',
      guardLight: '#FDBA74',
      guardMain: '#C2410C',
      guardDark: '#431407',
      gripMain: '#452512',
      gripAccent: '#EA580C',
      gemColor: '#F59E0B',
      runicColor: null,
      damascus: false,
      cracks: false,
    };
  }

  // Diverse high-craft metallurgy palettes for Frontier / Siege / Titan / Vanguard / Duellist / Garrison / Simple
  const paletteIndex = seed % 5;
  if (tier === 'Starter') {
    return {
      bgCore: '#14171F',
      aura: '#94A3B8',
      edgeGlow: null,
      bladeLight: '#CBD5E1',
      bladeMid: '#64748B',
      bladeDark: '#1E293B',
      guardLight: '#A8A29E',
      guardMain: '#57534E',
      guardDark: '#1C1917',
      gripMain: '#4A2E1B',
      gripAccent: '#78716C',
      gemColor: '#94A3B8',
      runicColor: null,
      damascus: false,
      cracks: false,
    };
  }
  if (tier === 'Mythic' || tier === 'Master') {
    return {
      bgCore: category === 'greatswords' ? '#241309' : '#1B1528',
      aura: tier === 'Mythic' ? '#22D3EE' : '#F59E0B',
      edgeGlow: tier === 'Mythic' ? '#67E8F9' : '#FBBF24',
      bladeLight: '#FFFFFF',
      bladeMid: tier === 'Mythic' ? '#7DD3FC' : '#D97706',
      bladeDark: '#1E293B',
      guardLight: '#FEF08A',
      guardMain: '#D97706',
      guardDark: '#451A03',
      gripMain: '#451A03',
      gripAccent: '#FBBF24',
      gemColor: tier === 'Mythic' ? '#22D3EE' : '#F59E0B',
      runicColor: tier === 'Mythic' ? '#A5F3FC' : '#FDE047',
      damascus: true,
      cracks: false,
    };
  }

  const steelAccents = ['#D97706', '#38BDF8', '#C084FC', '#10B981', '#EF4444'];
  const gemSet = ['#F59E0B', '#38BDF8', '#A855F7', '#34D399', '#F87171'];
  const gripSet = ['#5C2D16', '#1E293B', '#3F1D2B', '#1C2E24', '#3E2723'];

  return {
    bgCore: paletteIndex === 1 ? '#0E1929' : paletteIndex === 2 ? '#181226' : '#191412',
    aura: steelAccents[paletteIndex],
    edgeGlow: tier === 'Veteran' ? steelAccents[paletteIndex] : null,
    bladeLight: '#F8FAFC',
    bladeMid: paletteIndex === 2 ? '#8B9BB4' : '#7E8E9F',
    bladeDark: '#1A2230',
    guardLight: paletteIndex % 2 === 0 ? '#FDE68A' : '#E2E8F0',
    guardMain: paletteIndex % 2 === 0 ? '#B45309' : '#64748B',
    guardDark: '#1E293B',
    gripMain: gripSet[paletteIndex],
    gripAccent: steelAccents[paletteIndex],
    gemColor: gemSet[paletteIndex],
    runicColor: tier === 'Veteran' ? steelAccents[paletteIndex] : null,
    damascus: seed % 2 === 0,
    cracks: false,
  };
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

export function paintSwordIcon(
  category: SwordCategory,
  name: string,
  silhouette: string,
  tier: BlueprintTier,
  slotColors?: string[]
): string {
  const colorSig = slotColors?.filter(Boolean).join('|') ?? '';
  const key = `${category}_${name}_${silhouette}_${tier}_${colorSig}_v2`;
  const cached = SWORD_ICON_CACHE.get(key);
  if (cached) return cached;

  const size = 200;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const seed = hashString(key);
  const sil = silhouette.toLowerCase();
  const baseTheme = getSwordTheme(name, category, tier, seed);
  const c0 = slotColors?.[0];
  const c1 = slotColors?.[1];
  const c2 = slotColors?.[2] ?? slotColors?.[3];
  const theme: SwordTheme = {
    ...baseTheme,
    ...(c0
      ? {
          bladeMid: c0,
          bladeLight: mixHex(c0, '#FFFFFF', 0.62),
          bladeDark: mixHex(c0, '#090D16', 0.72),
          aura: c0,
        }
      : {}),
    ...(c1
      ? {
          guardMain: c1,
          guardLight: mixHex(c1, '#FFFFFF', 0.45),
          guardDark: mixHex(c1, '#090D16', 0.65),
          gripMain: mixHex(c1, '#0B0D11', 0.38),
          gripAccent: mixHex(c1, '#FFFFFF', 0.25),
        }
      : {}),
    ...(c2
      ? {
          gemColor: c2,
          runicColor: mixHex(c2, '#FFFFFF', 0.3),
        }
      : {}),
  };

  // 1. Deep Atmospheric RPG Backdrop + Volumetric Slash Light
  roundRectPath(ctx, 5, 5, size - 10, size - 10, 26);
  const bg = ctx.createRadialGradient(100, 92, 10, 100, 100, 120);
  bg.addColorStop(0, theme.bgCore);
  bg.addColorStop(0.58, '#0C111C');
  bg.addColorStop(1, '#05070C');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Subtle background aura & diagonal beam
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(180, 15, 20, 185);
  beam.addColorStop(0, 'rgba(255,255,255,0.04)');
  beam.addColorStop(0.42, `${theme.aura}38`);
  beam.addColorStop(0.64, `${theme.aura}18`);
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(116, 0);
  ctx.lineTo(200, 0);
  ctx.lineTo(84, 200);
  ctx.lineTo(0, 200);
  ctx.closePath();
  ctx.fill();

  const halo = ctx.createRadialGradient(106, 94, 6, 106, 94, 72);
  halo.addColorStop(0, `${theme.aura}58`);
  halo.addColorStop(0.55, `${theme.aura}1A`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Arcane rune ring behind Runic / Celestial / Abyssal / Mythic swords
  if (theme.runicColor && (tier === 'Veteran' || tier === 'Master' || tier === 'Mythic' || seed % 3 === 0)) {
    ctx.strokeStyle = `${theme.aura}44`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(100, 100, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Sweeping metallic slash trail for Journeyman+
  if (tier !== 'Starter' && tier !== 'Apprentice') {
    ctx.strokeStyle = `${theme.aura}4A`;
    ctx.lineWidth = category === 'greatswords' ? 4.5 : 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(92, 110, 68, -1.25, -0.2);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Transform into sword local frame (Tip -> +X, Pommel -> -X)
  ctx.save();
  const centerX = category === 'greatswords' ? 98 : 100;
  const centerY = category === 'greatswords' ? 102 : 100;
  ctx.translate(centerX, centerY);

  // Slight per-silhouette angle tweak for dynamic RPG personality
  const angleOffset = ((seed % 7) - 3) * 0.015;
  ctx.rotate(-Math.PI / 4 + angleOffset);

  // Dimensions vary sharply by Shortsword vs Longsword vs Greatsword!
  const bladeStart = category === 'greatswords' ? -14 : category === 'longswords' ? -16 : -14;
  const bladeTip = category === 'greatswords' ? 84 : category === 'longswords' ? 76 : 62;
  const gripStart = category === 'greatswords' ? -68 : category === 'longswords' ? -56 : -44;
  const guardX = bladeStart - 2;

  // Ground drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.beginPath();
  ctx.ellipse(6, 15, (bladeTip - gripStart) * 0.45, category === 'greatswords' ? 14 : 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Helper: draws beveled blade (Lit upper face, shaded lower face, ridge highlight, Damascus/cracks, ink outline)
  const paintBladeFaces = (
    topEdge: [number, number][],
    spineEdge: [number, number][],
    botEdge: [number, number][],
    singleEdge = false
  ) => {
    // Full blade silhouette path helper
    const traceOuter = () => {
      ctx.beginPath();
      topEdge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      for (let i = botEdge.length - 1; i >= 0; i--) {
        ctx.lineTo(botEdge[i][0], botEdge[i][1]);
      }
      ctx.closePath();
    };

    // Upper Bevel Face
    ctx.beginPath();
    topEdge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    for (let i = spineEdge.length - 1; i >= 0; i--) {
      ctx.lineTo(spineEdge[i][0], spineEdge[i][1]);
    }
    ctx.closePath();
    const upG = ctx.createLinearGradient(bladeStart, -18, bladeTip, 4);
    upG.addColorStop(0, theme.bladeMid);
    upG.addColorStop(0.5, theme.bladeLight);
    upG.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = upG;
    ctx.fill();

    // Lower Bevel Face (if double-edged or lower curved bevel)
    ctx.beginPath();
    spineEdge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    for (let i = botEdge.length - 1; i >= 0; i--) {
      ctx.lineTo(botEdge[i][0], botEdge[i][1]);
    }
    ctx.closePath();
    const lowG = ctx.createLinearGradient(bladeStart, 0, bladeTip, 18);
    lowG.addColorStop(0, theme.bladeDark);
    lowG.addColorStop(0.6, theme.bladeMid);
    lowG.addColorStop(1, singleEdge ? '#FFFFFF' : theme.bladeLight);
    ctx.fillStyle = lowG;
    ctx.fill();

    // Clipped Damascus / Hamon wave / Molten fissure cracks inside blade
    ctx.save();
    traceOuter();
    ctx.clip();

    if (theme.damascus) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      for (let w = -12; w <= 12; w += 5) {
        ctx.beginPath();
        for (let x = bladeStart; x <= bladeTip; x += 6) {
          const wy = w + Math.sin(x * 0.25 + seed) * 2.5;
          if (x === bladeStart) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }

    if (theme.cracks) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = theme.edgeGlow ?? theme.aura;
      ctx.shadowColor = theme.aura;
      ctx.shadowBlur = 7;
      ctx.lineWidth = 1.4;
      for (let cx = bladeStart + 10; cx < bladeTip - 14; cx += 16) {
        const dir = ((cx + seed) % 2 === 0 ? 1 : -1) * 6;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx + 5, dir * 0.5);
        ctx.lineTo(cx + 8, dir);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Glowing Edge Temper Rim
    if (theme.edgeGlow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = theme.edgeGlow;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      botEdge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
    ctx.restore();

    // Crisp Central Ridge Specular Highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    spineEdge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    // Dark Ink Contour
    traceOuter();
    ctx.strokeStyle = 'rgba(5,7,12,0.94)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
  };

  // =========================================================
  // A. PAINT SPECIFIC BLADE SILHOUETTES (26 UNIQUE SHAPES!)
  // =========================================================
  if (sil.includes('flamberge')) {
    // Undulating flame-wave blade
    const top: [number, number][] = [];
    const mid: [number, number][] = [];
    const bot: [number, number][] = [];
    const steps = 11;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = bladeStart + t * (bladeTip - bladeStart);
      const taper = 1 - t * 0.55;
      const wave = i === 0 || i === steps ? 0 : Math.sin(i * 1.65) * 3.8 * taper;
      const w = i === steps ? 0 : 8 * taper;
      top.push([x, wave - w]);
      mid.push([x, wave * 0.45]);
      bot.push([x, wave + w]);
    }
    paintBladeFaces(top, mid, bot);
  } else if (sil.includes('wakizashi') || sil.includes('odachi')) {
    // Single-edged curved Japanese blade with gentle sori curve
    const top: [number, number][] = [];
    const mid: [number, number][] = [];
    const bot: [number, number][] = [];
    const steps = 10;
    const thick = sil.includes('odachi') ? 8.5 : 7;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = bladeStart + t * (bladeTip - bladeStart);
      const curve = -(t * t) * (sil.includes('odachi') ? 13 : 9);
      const w = i === steps ? 0 : thick * (1 - t * 0.25);
      top.push([x, curve - w * 0.4]);
      mid.push([x, curve]);
      bot.push([x, curve + w * 0.85]);
    }
    paintBladeFaces(top, mid, bot, true);
  } else if (sil.includes('cutlass') || sil.includes('talwar') || sil.includes('sabre') || sil.includes('greatsabre')) {
    // Sweeping crescent curved sabre / cutlass / talwar
    const top: [number, number][] = [];
    const mid: [number, number][] = [];
    const bot: [number, number][] = [];
    const steps = 10;
    const widthMax = sil.includes('greatsabre') ? 14 : sil.includes('cutlass') ? 11.5 : 9;
    const curveAmp = sil.includes('talwar') ? 17 : 12;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = bladeStart + t * (bladeTip - bladeStart);
      const curve = -(t * t) * curveAmp;
      const belly = t > 0.55 && t < 0.9 ? 1.25 : 1 - t * 0.15;
      const w = i === steps ? 0 : widthMax * belly;
      top.push([x, curve - w * 0.35]);
      mid.push([x, curve + w * 0.1]);
      bot.push([x, curve + w * 0.85]);
    }
    paintBladeFaces(top, mid, bot, true);
  } else if (sil.includes('cinquedea')) {
    // Broad 5-finger triangular Renaissance shortsword
    paintBladeFaces(
      [[bladeStart, -15], [bladeStart + 28, -10.5], [bladeTip, 0]],
      [[bladeStart, 0], [bladeTip, 0]],
      [[bladeStart, 15], [bladeStart + 28, 10.5], [bladeTip, 0]]
    );
  } else if (sil.includes('gladius') || sil.includes('leafblade')) {
    // Iconic waisted leaf-shaped blade widening near upper third
    const wBase = sil.includes('gladius') ? 9.5 : 8;
    const wBelly = sil.includes('gladius') ? 11.5 : 12;
    paintBladeFaces(
      [
        [bladeStart, -wBase],
        [bladeStart + 22, -wBase * 0.72],
        [bladeTip - 18, -wBelly],
        [bladeTip, 0],
      ],
      [[bladeStart, 0], [bladeTip, 0]],
      [
        [bladeStart, wBase],
        [bladeStart + 22, wBase * 0.72],
        [bladeTip - 18, wBelly],
        [bladeTip, 0],
      ]
    );
  } else if (sil.includes('scramasax')) {
    // Broken-back Norse seax with straight spine & sudden clipped point
    paintBladeFaces(
      [[bladeStart, -7], [bladeTip - 18, -7.5], [bladeTip, 3]],
      [[bladeStart, -1.5], [bladeTip - 18, -2], [bladeTip, 3]],
      [[bladeStart, 8], [bladeTip - 8, 7], [bladeTip, 3]],
      true
    );
  } else if (sil.includes('rapier')) {
    // Sleek stiff tapered duelist rapier needle blade
    paintBladeFaces(
      [[bladeStart, -4.8], [bladeStart + 16, -3.2], [bladeTip + 4, 0]],
      [[bladeStart, 0], [bladeTip + 4, 0]],
      [[bladeStart, 4.8], [bladeStart + 16, 3.2], [bladeTip + 4, 0]]
    );
  } else if (sil.includes('broadsword')) {
    // Extra-wide parallel double-edged Broadsword
    paintBladeFaces(
      [[bladeStart, -11.4], [bladeTip - 14, -10.2], [bladeTip, 0]],
      [[bladeStart, 0], [bladeTip, 0]],
      [[bladeStart, 11.4], [bladeTip - 14, 10.2], [bladeTip, 0]]
    );
  } else if (sil.includes('estoc')) {
    // Slender stiff needle-tapered armor piercer
    paintBladeFaces(
      [[bladeStart, -6], [bladeStart + 14, -4.5], [bladeTip, 0]],
      [[bladeStart, 0], [bladeTip, 0]],
      [[bladeStart, 6], [bladeStart + 14, 4.5], [bladeTip, 0]]
    );
  } else if (sil.includes('executioner')) {
    // Wide parallel justice blade with squared chisel tip!
    paintBladeFaces(
      [[bladeStart, -11.5], [bladeTip - 6, -12], [bladeTip, -5]],
      [[bladeStart, 0], [bladeTip, 0]],
      [[bladeStart, 11.5], [bladeTip - 6, 12], [bladeTip, 5]]
    );
  } else if (sil.includes('cleaver-sword')) {
    // Brutal heavy serrated notched greatsword with hooked tip
    paintBladeFaces(
      [
        [bladeStart, -7],
        [10, -8],
        [15, -12],
        [24, -8],
        [30, -13],
        [40, -9],
        [48, -14],
        [bladeTip - 6, -11],
        [bladeTip, 2],
      ],
      [[bladeStart, 1], [bladeTip, 2]],
      [[bladeStart, 13], [bladeTip - 14, 15], [bladeTip - 4, 10], [bladeTip, 2]],
      true
    );
  } else if (sil.includes('colossal')) {
    // Massive monolithic ultra-broad titan blade
    paintBladeFaces(
      [[bladeStart, -14.5], [bladeTip - 22, -16], [bladeTip, 0]],
      [[bladeStart, 0], [bladeTip, 0]],
      [[bladeStart, 14.5], [bladeTip - 22, 16], [bladeTip, 0]]
    );
  } else {
    // Classic Straight Beveled Blades (Arming, Bastard, Knightly, Broadblade, Claymore, Zweihander, Montante, Jian, Katzbalger, Baselard, Side-Sword, Simple)
    const wBase =
      category === 'greatswords'
        ? 11.5
        : sil.includes('broadblade') || sil.includes('katzbalger')
        ? 10.5
        : category === 'longswords'
        ? 8.5
        : 8.2;
    const taperTip = sil.includes('katzbalger') ? 0.8 : 0.65;
    paintBladeFaces(
      [[bladeStart, -wBase], [bladeTip - 15, -wBase * taperTip], [bladeTip, 0]],
      [[bladeStart, 0], [bladeTip, 0]],
      [[bladeStart, wBase], [bladeTip - 15, wBase * taperTip], [bladeTip, 0]]
    );
  }

  // =========================================================
  // B. FULLER GROOVES, ZWEIHANDER PARRYING LUGS & RUNES
  // =========================================================
  // Leather ricasso wrap & Zweihander Parierhaken lugs
  if (sil.includes('zweihander') || sil.includes('montante')) {
    // Wrapped ricasso
    ctx.fillStyle = theme.gripMain;
    roundRectPath(ctx, bladeStart, -6.5, 16, 13, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(5,7,12,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Twin protruding Parrying Lugs!
    ctx.fillStyle = theme.guardMain;
    ctx.beginPath();
    ctx.moveTo(bladeStart + 16, -6);
    ctx.lineTo(bladeStart + 22, -17);
    ctx.lineTo(bladeStart + 25, -14);
    ctx.lineTo(bladeStart + 21, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bladeStart + 16, 6);
    ctx.lineTo(bladeStart + 22, 17);
    ctx.lineTo(bladeStart + 25, 14);
    ctx.lineTo(bladeStart + 21, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Fuller Channels / Runic Inlays (varied per blueprint seed!)
  if (!sil.includes('wakizashi') && !sil.includes('odachi') && !sil.includes('cutlass')) {
    const fullerLen = (bladeTip - bladeStart) * (0.45 + (seed % 3) * 0.1);
    const fStart = bladeStart + (sil.includes('zweihander') ? 23 : 6);

    if (theme.runicColor) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = theme.runicColor;
      ctx.shadowColor = theme.aura;
      ctx.shadowBlur = 9;
      ctx.lineWidth = category === 'greatswords' ? 2.5 : 1.9;
      ctx.beginPath();
      ctx.moveTo(fStart, 0);
      ctx.lineTo(fStart + fullerLen, 0);
      ctx.stroke();

      // Etched glyphs inside fuller
      ctx.lineWidth = 1.25;
      for (let gx = fStart + 5; gx < fStart + fullerLen - 4; gx += 8) {
        ctx.beginPath();
        if (seed % 2 === 0) {
          ctx.moveTo(gx, -3);
          ctx.lineTo(gx + 3, 0);
          ctx.lineTo(gx, 3);
        } else {
          ctx.moveTo(gx, -2.8);
          ctx.lineTo(gx + 4, 2.8);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (sil.includes('cinquedea') || seed % 3 === 1) {
      // Twin recessed fuller grooves
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.lineWidth = 1.6;
      [-2.8, 2.8].forEach((fy) => {
        ctx.beginPath();
        ctx.moveTo(fStart, fy);
        ctx.lineTo(fStart + fullerLen * 0.8, fy);
        ctx.stroke();
      });
    }
  }

  // =========================================================
  // C. HIGHLY VARIABLE CROSSGUARDS, TSUBAS, BASKETS & V-QUILLONS
  // =========================================================
  ctx.save();
  const guardG = ctx.createLinearGradient(guardX - 6, -28, guardX + 6, 28);
  guardG.addColorStop(0, theme.guardLight);
  guardG.addColorStop(0.5, theme.guardMain);
  guardG.addColorStop(1, theme.guardDark);
  ctx.fillStyle = guardG;
  ctx.strokeStyle = 'rgba(5,7,12,0.95)';
  ctx.lineWidth = 1.9;

  const gSpan = category === 'greatswords' ? 29 : category === 'longswords' ? 24 : 18;

  if (sil.includes('wakizashi') || sil.includes('odachi')) {
    // Pierced Disc Tsuba + Brass Habaki Collar
    ctx.fillStyle = theme.guardLight;
    ctx.fillRect(guardX + 1, -6.5, 5, 13);
    ctx.strokeRect(guardX + 1, -6.5, 5, 13);

    ctx.fillStyle = guardG;
    ctx.beginPath();
    ctx.ellipse(guardX - 1, 0, 4.5, gSpan * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('claymore')) {
    // Forward-slanted Scottish V-Quillons with iconic quatrefoil rings!
    ctx.beginPath();
    ctx.moveTo(guardX - 4, -5);
    ctx.lineTo(guardX + 15, -gSpan);
    ctx.lineTo(guardX + 19, -gSpan + 4);
    ctx.lineTo(guardX + 3, 0);
    ctx.lineTo(guardX + 19, gSpan - 4);
    ctx.lineTo(guardX + 15, gSpan);
    ctx.lineTo(guardX - 4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Quatrefoil tip rings
    [-gSpan, gSpan].forEach((qy) => {
      ctx.beginPath();
      ctx.arc(guardX + 17, qy, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = theme.guardLight;
      ctx.fill();
      ctx.stroke();
    });
  } else if (sil.includes('cutlass') || sil.includes('sabre') || sil.includes('talwar') || sil.includes('greatsabre')) {
    // Swept D-Knuckle Basket Bow connecting guard to pommel
    ctx.strokeStyle = theme.guardMain;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(guardX, gSpan * 0.72);
    ctx.bezierCurveTo(guardX - 10, gSpan + 8, gripStart + 6, gSpan + 4, gripStart + 4, 5);
    ctx.stroke();

    ctx.strokeStyle = theme.guardLight;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crossbar
    ctx.fillStyle = guardG;
    ctx.strokeStyle = 'rgba(5,7,12,0.95)';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, guardX - 3, -gSpan * 0.55, 6.5, gSpan * 1.35, 3);
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('katzbalger')) {
    // Iconic horizontal S-figure-8 Landsknecht guard
    ctx.beginPath();
    ctx.moveTo(guardX + 6, -gSpan);
    ctx.bezierCurveTo(guardX - 10, -gSpan * 0.7, guardX + 10, gSpan * 0.7, guardX - 6, gSpan);
    ctx.lineTo(guardX - 10, gSpan - 3);
    ctx.bezierCurveTo(guardX + 4, gSpan * 0.6, guardX - 14, -gSpan * 0.6, guardX + 2, -gSpan + 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('rapier')) {
    // Swept-Hilt Rapier Basket Guard + Twin Finger Loops + Knuckle Bow
    ctx.strokeStyle = theme.guardLight;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(guardX, gSpan * 0.55);
    ctx.bezierCurveTo(guardX - 12, gSpan + 4, gripStart + 8, gSpan, gripStart + 2, 4);
    ctx.stroke();

    ctx.strokeStyle = theme.guardMain;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(guardX + 4, 0, 11, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(guardX + 1, 0, 7.5, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    ctx.fillStyle = guardG;
    ctx.strokeStyle = 'rgba(5,7,12,0.95)';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, guardX - 2.5, -gSpan * 0.85, 5, gSpan * 1.7, 2.5);
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('broadsword')) {
    // Reinforced Broadsword Basket / Ribbed Bar Guard
    ctx.strokeStyle = theme.guardLight;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(guardX - 8, 0, 12, gSpan * 0.55, 0, Math.PI * 0.55, Math.PI * 1.45);
    ctx.stroke();
    ctx.fillStyle = guardG;
    ctx.strokeStyle = 'rgba(5,7,12,0.95)';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, guardX - 4, -gSpan * 0.95, 8, gSpan * 1.9, 3);
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('estoc') || sil.includes('side-sword') || sil.includes('montante')) {
    // Compound guard with twin protective side-rings!
    ctx.strokeStyle = theme.guardMain;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(guardX + 2, 0, 9.5, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    ctx.fillStyle = guardG;
    ctx.strokeStyle = 'rgba(5,7,12,0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(guardX + 4, -gSpan);
    ctx.quadraticCurveTo(guardX + 1, 0, guardX + 4, gSpan);
    ctx.lineTo(guardX - 4, gSpan - 2);
    ctx.quadraticCurveTo(guardX - 2, 0, guardX - 4, -gSpan + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('jian') || sil.includes('leafblade') || sil.includes('knightly')) {
    // Winged / Swept Crescent Crossguard with central collar shield
    ctx.beginPath();
    ctx.moveTo(guardX + 7, -gSpan);
    ctx.quadraticCurveTo(guardX - 4, -gSpan * 0.45, guardX + 4, 0);
    ctx.quadraticCurveTo(guardX - 4, gSpan * 0.45, guardX + 7, gSpan);
    ctx.lineTo(guardX - 4, gSpan * 0.78);
    ctx.lineTo(guardX - 7, 0);
    ctx.lineTo(guardX - 4, -gSpan * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Classic Forged Cruciform Crossguard with flared tips
    ctx.beginPath();
    ctx.moveTo(guardX + 4, -gSpan);
    ctx.quadraticCurveTo(guardX + 1, 0, guardX + 4, gSpan);
    ctx.lineTo(guardX - 5, gSpan * 0.88);
    ctx.quadraticCurveTo(guardX - 3, 0, guardX - 5, -gSpan * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Center guard jewel / crest on Veteran+
  if (tier !== 'Starter') {
    ctx.fillStyle = theme.gemColor;
    ctx.beginPath();
    ctx.moveTo(guardX + 3.5, 0);
    ctx.lineTo(guardX, -4);
    ctx.lineTo(guardX - 3.5, 0);
    ctx.lineTo(guardX, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(5,7,12,0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();

  // =========================================================
  // D. LEATHER / ITO-WRAPPED GRIP & GOLD BANDING
  // =========================================================
  const gripLen = guardX - gripStart;
  const gripH = category === 'greatswords' ? 11 : 9.5;
  const gripG = ctx.createLinearGradient(gripStart, -gripH / 2, guardX, gripH / 2);
  gripG.addColorStop(0, theme.gripMain);
  gripG.addColorStop(0.5, theme.gripAccent);
  gripG.addColorStop(1, '#0B0D11');

  ctx.fillStyle = gripG;
  roundRectPath(ctx, gripStart, -gripH / 2, gripLen, gripH, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(5,7,12,0.94)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Crisscross or Ribbed cord texture
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  for (let gx = gripStart + 4; gx < guardX - 4; gx += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, -gripH * 0.45);
    ctx.lineTo(gx + 3.5, gripH * 0.45);
    ctx.stroke();
    if (sil.includes('wakizashi') || sil.includes('odachi') || sil.includes('claymore')) {
      ctx.beginPath();
      ctx.moveTo(gx + 3.5, -gripH * 0.45);
      ctx.lineTo(gx, gripH * 0.45);
      ctx.stroke();
    }
  }

  // Central metal riser band on two-handed greatswords/bastard swords
  if (category === 'greatswords' || sil.includes('bastard')) {
    const midGrip = (gripStart + guardX) / 2;
    ctx.fillStyle = theme.guardMain;
    ctx.fillRect(midGrip - 2, -gripH * 0.56, 4, gripH * 1.12);
    ctx.strokeRect(midGrip - 2, -gripH * 0.56, 4, gripH * 1.12);
  }

  // =========================================================
  // E. ORNATE GEMSTONE / FISHTAIL / WHEEL POMMEL
  // =========================================================
  const pomX = gripStart - 4;
  const pomG = ctx.createRadialGradient(pomX - 2, -2, 1, pomX, 0, 11);
  pomG.addColorStop(0, theme.guardLight);
  pomG.addColorStop(0.58, theme.guardMain);
  pomG.addColorStop(1, theme.guardDark);
  ctx.fillStyle = pomG;
  ctx.strokeStyle = 'rgba(5,7,12,0.95)';
  ctx.lineWidth = 1.8;

  if (sil.includes('katzbalger')) {
    // Fishtail Pommel
    ctx.beginPath();
    ctx.moveTo(gripStart + 1, -5);
    ctx.lineTo(pomX - 7, -11);
    ctx.lineTo(pomX - 4, 0);
    ctx.lineTo(pomX - 7, 11);
    ctx.lineTo(gripStart + 1, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (sil.includes('bastard') || sil.includes('estoc') || sil.includes('colossal')) {
    // Faceted Scent-Stopper / Octagonal Pommel
    ctx.beginPath();
    ctx.moveTo(gripStart + 1, -5);
    ctx.lineTo(pomX - 2, -8.5);
    ctx.lineTo(pomX - 9, 0);
    ctx.lineTo(pomX - 2, 8.5);
    ctx.lineTo(gripStart + 1, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Classic Wheel / Disc Pommel
    ctx.beginPath();
    ctx.arc(pomX, 0, category === 'greatswords' ? 9 : 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Inset Gem inside Pommel
  ctx.fillStyle = theme.gemColor;
  ctx.beginPath();
  ctx.arc(pomX - 1, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(pomX - 2.2, -1.2, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // exit rotated sword coordinates

  // 3. Elemental / Tier Particles & Specular Sparkles
  if (tier !== 'Starter') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sparkCount =
      tier === 'Mythic' ? 20 : tier === 'Master' ? 14 : tier === 'Veteran' ? 9 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const a = (((seed + i * 73) % 360) * Math.PI) / 180;
      const dist = 24 + ((seed + i * 31) % 60);
      const sx = 100 + Math.cos(a) * dist;
      const sy = 100 + Math.sin(a) * dist;
      const r = 1.3 + (i % 3) * 0.7;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.4);
      sg.addColorStop(0, '#FFFFFF');
      sg.addColorStop(0.45, theme.aura);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Sculpted Metallic RPG Card Border + Corner Accents for Master/Mythic
  roundRectPath(ctx, 5, 5, size - 10, size - 10, 26);
  ctx.strokeStyle = TIER_FRAME_COLORS[tier] ?? 'rgba(245,158,11,0.6)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  roundRectPath(ctx, 9, 9, size - 18, size - 18, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (tier === 'Veteran' || tier === 'Master' || tier === 'Mythic') {
    const cornerPts: [number, number][] = [
      [15, 15],
      [size - 15, 15],
      [15, size - 15],
      [size - 15, size - 15],
    ];
    cornerPts.forEach(([cx, cy]) => {
      ctx.fillStyle = theme.gemColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const dataUrl = canvas.toDataURL('image/png');
  SWORD_ICON_CACHE.set(key, dataUrl);
  return dataUrl;
}
