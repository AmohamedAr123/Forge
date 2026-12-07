import { useMemo } from 'react';
import type { BiomeEncounterRarity, BiomeTierRoman } from '../types/wiki';

export type EncounterIconKind = 'mob' | 'boss' | 'ore_vein' | 'harvest_node';

interface EncounterIconSvgProps {
  name: string;
  kind: EncounterIconKind;
  tier?: BiomeTierRoman | number;
  rarity?: BiomeEncounterRarity;
  className?: string;
}

const ENCOUNTER_ICON_CACHE = new Map<string, string>();

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getPaletteForName(
  name: string,
  kind: EncounterIconKind,
  rarity?: BiomeEncounterRarity
): { primary: string; secondary: string; glow: string; bgTop: string; bgBottom: string } {
  const n = name.toLowerCase();

  if (kind === 'boss' || rarity === 'boss') {
    if (n.includes('hydra') || n.includes('spore') || n.includes('fungal')) {
      return { primary: '#22C55E', secondary: '#86EFAC', glow: '#4ADE80', bgTop: '#17261B', bgBottom: '#0B0F0D' };
    }
    if (n.includes('mammoth') || n.includes('glacier') || n.includes('kraken')) {
      return { primary: '#38BDF8', secondary: '#E0F2FE', glow: '#0EA5E9', bgTop: '#0F2233', bgBottom: '#090D14' };
    }
    if (n.includes('lich') || n.includes('void') || n.includes('arachne') || n.includes('aetherion')) {
      return { primary: '#A855F7', secondary: '#FDE047', glow: '#C084FC', bgTop: '#241236', bgBottom: '#0B0914' };
    }
    return { primary: '#EF4444', secondary: '#FBBF24', glow: '#F97316', bgTop: '#2D1115', bgBottom: '#0D090B' };
  }

  if (kind === 'ore_vein') {
    if (n.includes('copper') || n.includes('red iron') || n.includes('embersteel') || n.includes('ruby') || n.includes('bloodstone')) {
      return { primary: '#EA580C', secondary: '#FDBA74', glow: '#FB923C', bgTop: '#261510', bgBottom: '#0D0B0B' };
    }
    if (n.includes('gold') || n.includes('sunstone') || n.includes('topaz') || n.includes('sulfur') || n.includes('orichalcum')) {
      return { primary: '#EAB308', secondary: '#FEF08A', glow: '#FACC15', bgTop: '#26200E', bgBottom: '#0D0C09' };
    }
    if (n.includes('jade') || n.includes('emerald') || n.includes('salt')) {
      return { primary: '#10B981', secondary: '#A7F3D0', glow: '#34D399', bgTop: '#0F241D', bgBottom: '#090E0C' };
    }
    if (n.includes('cobalt') || n.includes('mithril') || n.includes('sapphire') || n.includes('frost') || n.includes('moonsteel') || n.includes('star-iron') || n.includes('iridium')) {
      return { primary: '#38BDF8', secondary: '#BAE6FD', glow: '#60A5FA', bgTop: '#102134', bgBottom: '#090D14' };
    }
    if (n.includes('onyx') || n.includes('obsidian') || n.includes('void') || n.includes('demonite') || n.includes('abyssal') || n.includes('primordial')) {
      return { primary: '#9333EA', secondary: '#E9D5FF', glow: '#A855F7', bgTop: '#1F122E', bgBottom: '#09080E' };
    }
    if (n.includes('coal') || n.includes('peat') || n.includes('black steel')) {
      return { primary: '#64748B', secondary: '#F97316', glow: '#FB923C', bgTop: '#1B1E24', bgBottom: '#090B0E' };
    }
    return { primary: '#94A3B8', secondary: '#E2E8F0', glow: '#CBD5E1', bgTop: '#1B2029', bgBottom: '#0A0C10' };
  }

  if (kind === 'harvest_node') {
    if (n.includes('ebony') || n.includes('blood')) {
      return { primary: '#7C2D12', secondary: '#F59E0B', glow: '#F59E0B', bgTop: '#231610', bgBottom: '#0B0908' };
    }
    return { primary: '#22C55E', secondary: '#A3E635', glow: '#4ADE80', bgTop: '#122417', bgBottom: '#090D0A' };
  }

  // Standard & Uncommon Mobs
  if (n.includes('frost') || n.includes('ice') || n.includes('tide') || n.includes('crystal')) {
    return { primary: '#38BDF8', secondary: '#E0F2FE', glow: '#38BDF8', bgTop: '#102233', bgBottom: '#090D14' };
  }
  if (n.includes('magma') || n.includes('cinder') || n.includes('ash') || n.includes('fiend')) {
    return { primary: '#F97316', secondary: '#FDE047', glow: '#EF4444', bgTop: '#2A140E', bgBottom: '#0E0909' };
  }
  if (n.includes('spore') || n.includes('myconid') || n.includes('bog') || n.includes('mire')) {
    return { primary: '#84CC16', secondary: '#D9F99D', glow: '#22C55E', bgTop: '#172312', bgBottom: '#0A0D09' };
  }
  if (n.includes('astral') || n.includes('shadow') || n.includes('void') || n.includes('crypt') || n.includes('dread')) {
    return { primary: '#8B5CF6', secondary: '#DDD6FE', glow: '#A78BFA', bgTop: '#1E1430', bgBottom: '#090810' };
  }
  return { primary: '#D97706', secondary: '#FDE68A', glow: '#F59E0B', bgTop: '#241B12', bgBottom: '#0B0A08' };
}

function drawVeinOrNode(
  ctx: CanvasRenderingContext2D,
  name: string,
  kind: EncounterIconKind,
  pal: ReturnType<typeof getPaletteForName>,
  seed: number
) {
  const n = name.toLowerCase();

  if (kind === 'harvest_node') {
    // Stylized dark RPG ancient trunk + glowing foliage/sap
    ctx.fillStyle = '#3B2314';
    ctx.strokeStyle = '#1A0F08';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(56, 128);
    ctx.quadraticCurveTo(64, 92, 62, 58);
    ctx.lineTo(98, 58);
    ctx.quadraticCurveTo(96, 92, 108, 128);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Canopy clusters
    const blobs = [
      [80, 48, 30],
      [54, 60, 22],
      [106, 60, 22],
    ];
    blobs.forEach(([bx, by, r], idx) => {
      const g = ctx.createRadialGradient(bx - 6, by - 8, 4, bx, by, r);
      g.addColorStop(0, idx === 0 ? pal.secondary : pal.primary);
      g.addColorStop(1, '#14301D');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    });
    return;
  }

  // Ground shadow
  const sh = ctx.createRadialGradient(80, 128, 6, 80, 128, 48);
  sh.addColorStop(0, 'rgba(0,0,0,0.75)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(24, 96, 112, 48);

  // Dark basalt rock base
  const rockGrad = ctx.createLinearGradient(40, 56, 120, 128);
  rockGrad.addColorStop(0, '#3F4756');
  rockGrad.addColorStop(0.55, '#242934');
  rockGrad.addColorStop(1, '#14171F');
  ctx.fillStyle = rockGrad;
  ctx.strokeStyle = '#0B0D11';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 122);
  ctx.lineTo(44, 78);
  ctx.lineTo(74, 62);
  ctx.lineTo(108, 70);
  ctx.lineTo(126, 98);
  ctx.lineTo(122, 124);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Faceted rock highlight edge
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(46, 80);
  ctx.lineTo(74, 64);
  ctx.lineTo(106, 72);
  ctx.stroke();

  const isCrystal =
    n.includes('quartz') ||
    n.includes('gem') ||
    n.includes('topaz') ||
    n.includes('jade') ||
    n.includes('ruby') ||
    n.includes('sapphire') ||
    n.includes('opal') ||
    n.includes('crystal') ||
    n.includes('sunstone') ||
    n.includes('bloodstone') ||
    n.includes('salt') ||
    n.includes('iridium');

  if (isCrystal) {
    // Protruding crystal spires
    const spires = [
      { x: 64, y: 84, w: 15, h: 42, ang: -0.25 },
      { x: 84, y: 82, w: 18, h: 52, ang: 0.08 },
      { x: 102, y: 88, w: 14, h: 36, ang: 0.34 },
    ];
    spires.forEach((sp) => {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.ang);
      const cg = ctx.createLinearGradient(0, -sp.h, 0, 8);
      cg.addColorStop(0, '#FFFFFF');
      cg.addColorStop(0.28, pal.secondary);
      cg.addColorStop(0.75, pal.primary);
      cg.addColorStop(1, '#111827');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(-sp.w / 2, 0);
      ctx.lineTo(-sp.w * 0.35, -sp.h * 0.7);
      ctx.lineTo(0, -sp.h);
      ctx.lineTo(sp.w * 0.35, -sp.h * 0.7);
      ctx.lineTo(sp.w / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    });
  } else {
    // Embedded glowing ore nuggets & metallic seams
    const chunks = [
      [64, 86, 12],
      [88, 78, 14],
      [100, 98, 11],
      [56, 106, 9],
      [78, 104, 10],
    ];
    chunks.forEach(([cx, cy, r], i) => {
      const ox = cx + ((seed + i * 7) % 5) - 2;
      const oy = cy + ((seed + i * 11) % 5) - 2;
      const ng = ctx.createRadialGradient(ox - r * 0.3, oy - r * 0.3, 1, ox, oy, r);
      ng.addColorStop(0, '#FFFFFF');
      ng.addColorStop(0.32, pal.secondary);
      ng.addColorStop(0.85, pal.primary);
      ng.addColorStop(1, '#1E1B18');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.moveTo(ox - r, oy);
      ctx.lineTo(ox - r * 0.4, oy - r * 0.85);
      ctx.lineTo(ox + r * 0.6, oy - r * 0.65);
      ctx.lineTo(ox + r, oy + r * 0.25);
      ctx.lineTo(ox + r * 0.2, oy + r * 0.85);
      ctx.lineTo(ox - r * 0.7, oy + r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });
  }
}

function drawCreature(
  ctx: CanvasRenderingContext2D,
  name: string,
  kind: EncounterIconKind,
  pal: ReturnType<typeof getPaletteForName>,
  seed: number
) {
  const n = name.toLowerCase();
  const isBoss = kind === 'boss';

  // Archetype classification
  const isWinged =
    n.includes('wyvern') ||
    n.includes('drake') ||
    n.includes('dragon') ||
    n.includes('roc') ||
    n.includes('valkyrie') ||
    n.includes('gargoyle') ||
    n.includes('seraph');
  const isInsectoid =
    n.includes('scuttler') ||
    n.includes('scorpion') ||
    n.includes('arachne') ||
    n.includes('rex') ||
    n.includes('leech') ||
    n.includes('toad');
  const isSerpent = n.includes('hydra') || n.includes('naga') || n.includes('leviathan') || n.includes('kraken');
  const isFungal = n.includes('spore') || n.includes('myconid') || n.includes('fungal');
  const isArmoredKnight =
    n.includes('bandit') ||
    n.includes('knight') ||
    n.includes('lich') ||
    n.includes('golem') ||
    n.includes('titan') ||
    n.includes('sentinel') ||
    n.includes('construct') ||
    n.includes('balrog') ||
    n.includes('fiend') ||
    n.includes('aetherion');

  // Boss ring halo
  if (isBoss) {
    ctx.save();
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(80, 80, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Creature body silhouette gradient
  const bodyGrad = ctx.createLinearGradient(42, 34, 118, 134);
  bodyGrad.addColorStop(0, pal.secondary);
  bodyGrad.addColorStop(0.45, pal.primary);
  bodyGrad.addColorStop(1, '#12151C');

  ctx.save();
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#090B0F';
  ctx.lineWidth = 3;

  if (isWinged) {
    // Outstretched wings
    ctx.beginPath();
    ctx.moveTo(80, 74);
    ctx.lineTo(24, 42);
    ctx.lineTo(36, 78);
    ctx.lineTo(54, 92);
    ctx.lineTo(80, 100);
    ctx.lineTo(106, 92);
    ctx.lineTo(124, 78);
    ctx.lineTo(136, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horned dragon head
    ctx.beginPath();
    ctx.moveTo(62, 54);
    ctx.lineTo(52, 30);
    ctx.lineTo(72, 46);
    ctx.lineTo(88, 46);
    ctx.lineTo(108, 30);
    ctx.lineTo(98, 54);
    ctx.lineTo(92, 108);
    ctx.lineTo(80, 122);
    ctx.lineTo(68, 108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isInsectoid) {
    // Pincers / legs
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 4.5;
    [-1, 1].forEach((dir) => {
      [58, 76, 94].forEach((ly, i) => {
        ctx.beginPath();
        ctx.moveTo(80 + dir * 20, ly);
        ctx.lineTo(80 + dir * (44 + i * 3), ly - 10);
        ctx.lineTo(80 + dir * (50 + i * 2), ly + 12);
        ctx.stroke();
      });
    });
    // Carapace
    ctx.strokeStyle = '#090B0F';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(80, 82, 26, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isSerpent) {
    // Coiled heads / tentacles
    [-26, 0, 26].forEach((ox, idx) => {
      const hy = idx === 1 ? 42 : 56;
      ctx.beginPath();
      ctx.moveTo(80 + ox * 0.3, 126);
      ctx.quadraticCurveTo(80 + ox * 1.4, 88, 80 + ox, hy);
      ctx.lineTo(80 + ox + (idx === 0 ? -12 : 12), hy + 14);
      ctx.lineTo(80 + ox * 0.5, 126);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  } else if (isFungal) {
    // Stem + giant glowing spotted cap
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(66, 76, 28, 46, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(80, 68, 44, 28, 0, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(80, 84, 36, 68);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.secondary;
    [
      [60, 56, 5],
      [84, 48, 6],
      [100, 60, 4],
    ].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (isArmoredKnight) {
    // Broad pauldrons + horned helm / core construct
    ctx.beginPath();
    ctx.moveTo(42, 124);
    ctx.lineTo(48, 78);
    ctx.lineTo(66, 68);
    ctx.lineTo(64, 46);
    ctx.lineTo(50, 32);
    ctx.lineTo(72, 40);
    ctx.lineTo(88, 40);
    ctx.lineTo(110, 32);
    ctx.lineTo(96, 46);
    ctx.lineTo(94, 68);
    ctx.lineTo(112, 78);
    ctx.lineTo(118, 124);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Snarling beast (wolf / boar / hound / mammoth / yeti)
    ctx.beginPath();
    ctx.moveTo(48, 122);
    ctx.lineTo(46, 76);
    ctx.lineTo(56, 36); // left ear/horn
    ctx.lineTo(72, 54);
    ctx.lineTo(88, 54);
    ctx.lineTo(104, 36); // right ear/horn
    ctx.lineTo(114, 76);
    ctx.lineTo(112, 122);
    ctx.lineTo(80, 108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tusks if boar or mammoth
    if (n.includes('boar') || n.includes('mammoth')) {
      ctx.fillStyle = '#FEF3C7';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(80 + dir * 16, 98);
        ctx.quadraticCurveTo(80 + dir * 34, 96, 80 + dir * 28, 72);
        ctx.lineTo(80 + dir * 20, 90);
        ctx.closePath();
        ctx.fill();
      });
    }
  }

  // Glowing eyes
  const eyeY = isWinged ? 68 : isFungal ? 92 : isArmoredKnight ? 56 : 74;
  ctx.fillStyle = isBoss ? '#FEF08A' : '#FFFFFF';
  ctx.shadowColor = pal.glow;
  ctx.shadowBlur = 10;
  [-11, 11].forEach((ex) => {
    ctx.beginPath();
    ctx.ellipse(80 + ex, eyeY, 4.2, 2.6, ex < 0 ? 0.25 : -0.25, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.shadowBlur = 0;

  // Boss crown crest
  if (isBoss) {
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(64, 32);
    ctx.lineTo(68, 18);
    ctx.lineTo(75, 26);
    ctx.lineTo(80, 14);
    ctx.lineTo(85, 26);
    ctx.lineTo(92, 18);
    ctx.lineTo(96, 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Subtle seed-based ember/sparkle dots
  ctx.fillStyle = pal.secondary;
  for (let i = 0; i < 4; i++) {
    const px = 30 + ((seed + i * 37) % 100);
    const py = 26 + ((seed + i * 53) % 100);
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(px, py, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function renderEncounterDataUrl(
  name: string,
  kind: EncounterIconKind,
  rarity?: BiomeEncounterRarity
): string {
  const key = `${kind}:${rarity ?? 'std'}:${name}`;
  const cached = ENCOUNTER_ICON_CACHE.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const seed = hashStr(key);
  const pal = getPaletteForName(name, kind, rarity);

  // Dark rounded medallion backdrop
  ctx.beginPath();
  ctx.roundRect(6, 6, 148, 148, 22);
  ctx.clip();

  const bg = ctx.createRadialGradient(80, 56, 12, 80, 88, 95);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(1, pal.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 160, 160);

  if (kind === 'ore_vein' || kind === 'harvest_node') {
    drawVeinOrNode(ctx, name, kind, pal, seed);
  } else {
    drawCreature(ctx, name, kind, pal, seed);
  }

  // Rim frame
  ctx.strokeStyle =
    kind === 'boss' || rarity === 'boss'
      ? 'rgba(244,63,94,0.65)'
      : rarity === 'elite'
      ? 'rgba(245,158,11,0.6)'
      : 'rgba(148,163,184,0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 8, 144, 144, 20);
  ctx.stroke();

  const url = canvas.toDataURL('image/png');
  ENCOUNTER_ICON_CACHE.set(key, url);
  return url;
}

export function EncounterIconSvg({
  name,
  kind,
  rarity,
  className = 'w-11 h-11',
}: EncounterIconSvgProps) {
  const src = useMemo(
    () => renderEncounterDataUrl(name, kind, rarity),
    [name, kind, rarity]
  );

  if (!src) {
    return (
      <div
        className={`${className} rounded-lg bg-[#0B0D11] border border-slate-400/20 shrink-0`}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className={`${className} rounded-lg object-contain shrink-0 select-none`}
      draggable={false}
    />
  );
}
