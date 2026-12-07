import type { BlueprintTier, EquipmentTypeId } from '../types/wiki';

const GEAR_ICON_CACHE = new Map<string, string>();

const TIER_FRAME_COLORS: Record<BlueprintTier, string> = {
  Starter: 'rgba(148,163,184,0.34)',
  Apprentice: 'rgba(180,136,88,0.54)',
  Journeyman: 'rgba(96,165,250,0.6)',
  Veteran: 'rgba(167,139,250,0.72)',
  Master: 'rgba(245,158,11,0.85)',
  Mythic: 'rgba(34,211,238,0.9)',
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

interface GearPalette {
  bgCore: string;
  aura: string;
  light: string;
  mid: string;
  dark: string;
  trimLight: string;
  trimMain: string;
  trimDark: string;
  woodLight: string;
  woodDark: string;
  gem: string;
  glow: string | null;
}

function getGearPalette(name: string, tier: BlueprintTier, seed: number): GearPalette {
  const n = name.toLowerCase();

  if (n.includes('abyss') || n.includes('void') || n.includes('phantom') || n.includes('night') || n.includes('mysterious')) {
    return {
      bgCore: '#190B2E',
      aura: '#A855F7',
      light: '#DDD6FE',
      mid: '#4C1D95',
      dark: '#0F071E',
      trimLight: '#E9D5FF',
      trimMain: '#7E22CE',
      trimDark: '#1E0836',
      woodLight: '#4C1D95',
      woodDark: '#1A0B2E',
      gem: '#E879F9',
      glow: '#C084FC',
    };
  }
  if (n.includes('ember') || n.includes('cinder') || n.includes('molten') || n.includes('ash') || n.includes('drake') || n.includes('infernal') || n.includes('blood') || n.includes('sanguine') || n.includes('crimson')) {
    return {
      bgCore: '#2B0D07',
      aura: '#F97316',
      light: '#FEF08A',
      mid: '#B45309',
      dark: '#2A0B06',
      trimLight: '#FDE68A',
      trimMain: '#DC2626',
      trimDark: '#450A0A',
      woodLight: '#7C2D12',
      woodDark: '#270B04',
      gem: '#FF3B30',
      glow: '#FB923C',
    };
  }
  if (n.includes('frost') || n.includes('rime') || n.includes('sapphire') || n.includes('astral') || n.includes('star') || n.includes('planar')) {
    return {
      bgCore: '#0A223D',
      aura: '#38BDF8',
      light: '#F0F9FF',
      mid: '#0284C7',
      dark: '#082038',
      trimLight: '#E0F2FE',
      trimMain: '#64748B',
      trimDark: '#1E293B',
      woodLight: '#1E3A5F',
      woodDark: '#0B192C',
      gem: '#22D3EE',
      glow: '#7DD3FC',
    };
  }
  if (n.includes('sovereign') || n.includes('crown') || n.includes('imperial') || n.includes('royal') || n.includes('gilded') || n.includes('paladin') || n.includes('sunstone') || n.includes('judgment') || n.includes('grand') || n.includes('guild')) {
    return {
      bgCore: '#241808',
      aura: '#F59E0B',
      light: '#FFFFFF',
      mid: '#CBD5E1',
      dark: '#334155',
      trimLight: '#FEF9C3',
      trimMain: '#D97706',
      trimDark: '#451A03',
      woodLight: '#854D0E',
      woodDark: '#361B06',
      gem: '#EF4444',
      glow: '#FDE047',
    };
  }
  if (n.includes('mithril') || n.includes('moon') || n.includes('valkyrie') || n.includes('celestial') || n.includes('immortal') || n.includes('eternal')) {
    return {
      bgCore: '#101B33',
      aura: '#60A5FA',
      light: '#FFFFFF',
      mid: '#93C5FD',
      dark: '#1E293B',
      trimLight: '#F8FAFC',
      trimMain: '#3B82F6',
      trimDark: '#172554',
      woodLight: '#475569',
      woodDark: '#0F172A',
      gem: '#38BDF8',
      glow: '#DBEAFE',
    };
  }
  if (n.includes('oak') || n.includes('forest') || n.includes('willow') || n.includes('basilisk') || n.includes('hunter') || n.includes('wyvern') || n.includes('wood') || n.includes('direwolf')) {
    return {
      bgCore: '#0E2216',
      aura: '#22C55E',
      light: '#E2E8F0',
      mid: '#64748B',
      dark: '#1E293B',
      trimLight: '#BBF7D0',
      trimMain: '#B45309',
      trimDark: '#3F230D',
      woodLight: '#92400E',
      woodDark: '#451A03',
      gem: '#10B981',
      glow: tier === 'Master' || tier === 'Mythic' ? '#4ADE80' : null,
    };
  }

  if (tier === 'Starter') {
    return {
      bgCore: '#151821',
      aura: '#94A3B8',
      light: '#CBD5E1',
      mid: '#64748B',
      dark: '#1E293B',
      trimLight: '#A8A29E',
      trimMain: '#57534E',
      trimDark: '#1C1917',
      woodLight: '#854D0E',
      woodDark: '#3E210A',
      gem: '#94A3B8',
      glow: null,
    };
  }

  if (tier === 'Mythic' || tier === 'Master') {
    return {
      bgCore: tier === 'Mythic' ? '#0C212E' : '#241508',
      aura: tier === 'Mythic' ? '#22D3EE' : '#F59E0B',
      light: '#FFFFFF',
      mid: tier === 'Mythic' ? '#67E8F9' : '#FBBF24',
      dark: '#1E293B',
      trimLight: '#FEF08A',
      trimMain: '#D97706',
      trimDark: '#451A03',
      woodLight: '#7C2D12',
      woodDark: '#2E1005',
      gem: tier === 'Mythic' ? '#22D3EE' : '#F97316',
      glow: tier === 'Mythic' ? '#A5F3FC' : '#FDE047',
    };
  }

  const accents = ['#D97706', '#38BDF8', '#A78BFA', '#10B981', '#F43F5E'];
  const idx = seed % accents.length;
  return {
    bgCore: idx === 1 ? '#0E1C2D' : idx === 2 ? '#1A132A' : '#1A1512',
    aura: accents[idx],
    light: '#F8FAFC',
    mid: '#8795A8',
    dark: '#1E293B',
    trimLight: idx % 2 === 0 ? '#FDE68A' : '#E2E8F0',
    trimMain: idx % 2 === 0 ? '#B45309' : '#64748B',
    trimDark: '#1C1917',
    woodLight: '#854D0E',
    woodDark: '#3A1F0A',
    gem: accents[idx],
    glow: tier === 'Veteran' ? accents[idx] : null,
  };
}

function drawMetallicPoly(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  pal: GearPalette,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  goldTrim = false
) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, goldTrim ? pal.trimLight : pal.light);
  g.addColorStop(0.5, goldTrim ? pal.trimMain : pal.mid);
  g.addColorStop(1, goldTrim ? pal.trimDark : pal.dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(5,7,12,0.92)';
  ctx.lineWidth = 2.0;
  ctx.stroke();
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

export function paintGearIcon(
  typeId: EquipmentTypeId,
  name: string,
  silhouette: string,
  tier: BlueprintTier,
  slotColors?: string[]
): string {
  const colorSig = slotColors?.filter(Boolean).join('|') ?? '';
  const key = `${typeId}_${name}_${silhouette}_${tier}_${colorSig}_v2`;
  const cached = GEAR_ICON_CACHE.get(key);
  if (cached) return cached;

  const size = 200;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const seed = hashString(key);
  const sil = silhouette.toLowerCase();
  const basePal = getGearPalette(name, tier, seed);
  const c0 = slotColors?.[0];
  const c1 = slotColors?.[1];
  const c2 = slotColors?.[2] ?? slotColors?.[3];
  const pal: GearPalette = {
    ...basePal,
    ...(c0
      ? {
          mid: c0,
          light: mixHex(c0, '#FFFFFF', 0.58),
          dark: mixHex(c0, '#090D16', 0.68),
          aura: c0,
        }
      : {}),
    ...(c1
      ? {
          woodLight: mixHex(c1, '#FFFFFF', 0.18),
          woodDark: mixHex(c1, '#090D16', 0.56),
          trimMain: c1,
          trimLight: mixHex(c1, '#FFFFFF', 0.45),
          trimDark: mixHex(c1, '#090D16', 0.62),
        }
      : {}),
    ...(c2
      ? {
          gem: c2,
          glow: mixHex(c2, '#FFFFFF', 0.3),
        }
      : {}),
  };

  // 1. Rich Atmospheric Card Backdrop
  roundRectPath(ctx, 5, 5, size - 10, size - 10, 26);
  const bg = ctx.createRadialGradient(100, 90, 12, 100, 100, 122);
  bg.addColorStop(0, pal.bgCore);
  bg.addColorStop(0.58, '#0C111C');
  bg.addColorStop(1, '#05070C');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.save();
  ctx.clip();

  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(178, 12, 22, 188);
  beam.addColorStop(0, 'rgba(255,255,255,0.03)');
  beam.addColorStop(0.44, `${pal.aura}3A`);
  beam.addColorStop(0.65, `${pal.aura}18`);
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(116, 0);
  ctx.lineTo(200, 0);
  ctx.lineTo(84, 200);
  ctx.lineTo(0, 200);
  ctx.closePath();
  ctx.fill();

  const halo = ctx.createRadialGradient(102, 96, 8, 102, 96, 70);
  halo.addColorStop(0, `${pal.aura}5C`);
  halo.addColorStop(0.55, `${pal.aura}1A`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Ground drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.beginPath();
  ctx.ellipse(102, 160, 56, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Paint Category-Specific 2.5D Object
  ctx.save();
  switch (typeId) {
    case 'axes': {
      ctx.translate(100, 100);
      const isHatchet = sil.includes('hatchet') || sil.includes('tomahawk');
      const isCleaver = sil.includes('cleaver');
      const isBearded = sil.includes('bearded');
      ctx.rotate(isHatchet ? -0.45 : -0.35);
      // Hardwood Haft
      const haft = ctx.createLinearGradient(-7, -60, 7, 72);
      haft.addColorStop(0, pal.woodLight);
      haft.addColorStop(1, pal.woodDark);
      ctx.fillStyle = haft;
      const haftTop = isHatchet ? -42 : -58;
      const haftLen = isHatchet ? 104 : 134;
      roundRectPath(ctx, -6, haftTop, 12, haftLen, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.92)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Grip wrap bands
      ctx.fillStyle = pal.trimMain;
      roundRectPath(ctx, -7, isHatchet ? 24 : 36, 14, 24, 3);
      ctx.fill();
      ctx.stroke();

      const drawAxeHead = (flip: number) => {
        ctx.save();
        ctx.scale(flip, 1);
        ctx.beginPath();
        if (isCleaver) {
          ctx.moveTo(4, -44);
          ctx.lineTo(48, -48);
          ctx.quadraticCurveTo(54, -18, 46, 12);
          ctx.lineTo(4, -6);
        } else if (isHatchet) {
          ctx.moveTo(4, -34);
          ctx.quadraticCurveTo(26, -38, 38, -40);
          ctx.quadraticCurveTo(42, -20, 34, 2);
          ctx.quadraticCurveTo(20, -8, 4, -16);
        } else if (isBearded) {
          ctx.moveTo(4, -38);
          ctx.quadraticCurveTo(32, -46, 50, -48);
          ctx.quadraticCurveTo(54, -12, 42, 22);
          ctx.quadraticCurveTo(24, 8, 22, -10);
          ctx.lineTo(4, -14);
        } else {
          ctx.moveTo(4, -36);
          ctx.quadraticCurveTo(34, -48, 52, -52);
          ctx.quadraticCurveTo(60, -24, 50, 8);
          ctx.quadraticCurveTo(28, -4, 4, -14);
        }
        ctx.closePath();
        const hg = ctx.createLinearGradient(4, -52, 56, 18);
        hg.addColorStop(0, pal.dark);
        hg.addColorStop(0.5, pal.mid);
        hg.addColorStop(0.85, pal.light);
        hg.addColorStop(1, '#FFFFFF');
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.94)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Razor bevel highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (isHatchet) {
          ctx.moveTo(35, -37);
          ctx.quadraticCurveTo(39, -18, 32, -1);
        } else {
          ctx.moveTo(48, -48);
          ctx.quadraticCurveTo(56, -24, 47, 4);
        }
        ctx.stroke();
        ctx.restore();
      };

      if (sil.includes('labrys')) {
        drawAxeHead(1);
        drawAxeHead(-1);
      } else {
        drawAxeHead(1);
        if (isHatchet) {
          drawMetallicPoly(ctx, [[-14, -34], [-4, -34], [-4, -16], [-14, -16]], pal, -14, -34, -4, -16, true);
        } else {
          drawMetallicPoly(ctx, [[-4, -32], [-22, -26], [-4, -18]], pal, -22, -32, -4, -18, true);
        }
      }
      // Socket collar
      drawMetallicPoly(ctx, [[-9, -38], [9, -38], [9, -12], [-9, -12]], pal, -9, -38, 9, -12, true);
      break;
    }

    case 'warhammers':
    case 'forge_hammers': {
      ctx.translate(102, 102);
      ctx.rotate(-0.48);

      if (sil.includes('club')) {
        // Tapered Iron-Banded Cudgel with Studs!
        const cg = ctx.createLinearGradient(-16, -56, 16, 68);
        cg.addColorStop(0, pal.woodLight);
        cg.addColorStop(1, pal.woodDark);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(-6, 70);
        ctx.lineTo(-16, -20);
        ctx.quadraticCurveTo(-18, -54, 0, -58);
        ctx.quadraticCurveTo(18, -54, 16, -20);
        ctx.lineTo(6, 70);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.92)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Iron Bands & Studs
        drawMetallicPoly(ctx, [[-15, -42], [15, -42], [16, -32], [-16, -32]], pal, -16, -42, 16, -32, true);
        drawMetallicPoly(ctx, [[-13, -18], [13, -18], [12, -10], [-12, -10]], pal, -13, -18, 13, -10, true);
        [[-8, -50], [8, -50], [-9, -25], [9, -25], [0, -37]].forEach(([sx, sy]) => {
          ctx.fillStyle = pal.light;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        break;
      }

      // Shaft
      const sg = ctx.createLinearGradient(-6, -40, 6, 72);
      sg.addColorStop(0, pal.woodLight);
      sg.addColorStop(1, pal.woodDark);
      ctx.fillStyle = sg;
      roundRectPath(ctx, -6, -48, 12, 124, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.92)';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (sil.includes('morningstar')) {
        const spG = ctx.createRadialGradient(-6, -40, 4, 0, -34, 28);
        spG.addColorStop(0, pal.light);
        spG.addColorStop(0.5, pal.mid);
        spG.addColorStop(1, pal.dark);
        ctx.fillStyle = spG;
        ctx.beginPath();
        ctx.arc(0, -34, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          const sx = Math.cos(ang) * 20;
          const sy = -34 + Math.sin(ang) * 20;
          const ex = Math.cos(ang) * 35;
          const ey = -34 + Math.sin(ang) * 35;
          const px = -Math.sin(ang) * 5;
          const py = Math.cos(ang) * 5;
          drawMetallicPoly(
            ctx,
            [[sx + px, sy + py], [ex, ey], [sx - px, sy - py]],
            pal,
            sx,
            sy,
            ex,
            ey,
            true
          );
        }
      } else if (sil.includes('mace')) {
        // 6-Flanged Star Mace Head
        drawMetallicPoly(ctx, [[-11, -54], [11, -54], [13, -14], [-13, -14]], pal, -13, -54, 13, -14);
        drawMetallicPoly(ctx, [[-26, -48], [-11, -54], [-11, -18], [-24, -22]], pal, -26, -54, -11, -18, true);
        drawMetallicPoly(ctx, [[11, -54], [26, -48], [24, -22], [11, -18]], pal, 11, -54, 26, -18, true);
        drawMetallicPoly(ctx, [[-6, -66], [0, -76], [6, -66], [8, -54], [-8, -54]], pal, -8, -76, 8, -54, true);
      } else if (sil.includes('bec de corbin')) {
        // Curved Crow-Beak Spike opposite Compact Hammer Block + Top Spike
        drawMetallicPoly(ctx, [[-24, -44], [6, -46], [6, -24], [-24, -22]], pal, -24, -46, 6, -22);
        drawMetallicPoly(ctx, [[6, -44], [38, -36], [50, -18], [32, -26], [6, -28]], pal, 6, -44, 50, -18, true);
        drawMetallicPoly(ctx, [[-5, -46], [0, -72], [5, -46]], pal, -5, -72, 5, -46, true);
      } else {
        // Heavy Sculpted Hammer Head (Cross-Peen / Rounding / Ball-Peen / Maul)
        const isPeen = sil.includes('cross-peen') || sil.includes('fuller') || typeId === 'forge_hammers';
        const isBallPeen = sil.includes('ball-peen');
        const pts: [number, number][] = isPeen
          ? [[-34, -52], [38, -46], [38, -24], [-34, -18]]
          : [[-36, -54], [36, -54], [36, -18], [-36, -18]];
        drawMetallicPoly(ctx, pts, pal, -36, -54, 36, -18);

        if (isBallPeen) {
          const bpG = ctx.createRadialGradient(34, -36, 2, 36, -36, 15);
          bpG.addColorStop(0, pal.light);
          bpG.addColorStop(1, pal.dark);
          ctx.fillStyle = bpG;
          ctx.beginPath();
          ctx.arc(38, -36, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          drawMetallicPoly(ctx, [[-44, -49], [-34, -54], [-34, -18], [-44, -23]], pal, -44, -54, -34, -18, true);
          drawMetallicPoly(ctx, [[34, -52], [44, -46], [44, -24], [34, -18]], pal, 34, -52, 44, -18, true);
        }

        ctx.fillStyle = pal.gem;
        ctx.beginPath();
        ctx.arc(0, -36, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.85)';
        ctx.stroke();
      }
      // Pommel End-Cap
      drawMetallicPoly(ctx, [[-9, 68], [9, 68], [7, 78], [-7, 78]], pal, -9, 68, 9, 78, true);
      break;
    }

    case 'pickaxes': {
      ctx.translate(102, 102);
      ctx.rotate(-0.55);
      const sg = ctx.createLinearGradient(-6, -42, 6, 74);
      sg.addColorStop(0, pal.woodLight);
      sg.addColorStop(1, pal.woodDark);
      ctx.fillStyle = sg;
      roundRectPath(ctx, -5.5, -46, 11, 122, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.92)';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (sil.includes('mattock')) {
        // Broad horizontal Adze blade on left + Chisel Pick on right!
        drawMetallicPoly(
          ctx,
          [[-56, -40], [-14, -36], [14, -36], [56, -14], [44, -22], [10, -22], [-14, -20], [-52, -14]],
          pal,
          -56,
          -40,
          56,
          -14
        );
      } else if (sil.includes('auger')) {
        // Spiral-Fluted Auger Pick
        drawMetallicPoly(
          ctx,
          [[-60, -10], [-28, -38], [0, -44], [28, -38], [60, -10], [42, -22], [12, -24], [0, -20], [-12, -24], [-42, -22]],
          pal,
          -60,
          -44,
          60,
          -10
        );
        ctx.strokeStyle = pal.gem;
        ctx.lineWidth = 2;
        [-38, -26, 26, 38].forEach((fx) => {
          ctx.beginPath();
          ctx.moveTo(fx, -32);
          ctx.lineTo(fx + 5, -18);
          ctx.stroke();
        });
      } else {
        // Curved Pickaxe Blade (Heavy Pick / Obsidian Splitter / Crystal Bore-Pick)
        const thick = sil.includes('splitter') || sil.includes('heavy') ? 6 : 0;
        drawMetallicPoly(
          ctx,
          [
            [-56, -14],
            [-22, -36 - thick * 0.4],
            [0, -40 - thick * 0.5],
            [24, -36 - thick * 0.4],
            [58, -12],
            [44, -22],
            [14, -22],
            [0, -20],
            [-16, -22],
            [-44, -20],
          ],
          pal,
          -56,
          -44,
          58,
          -12
        );
      }
      // Collar Socket
      drawMetallicPoly(ctx, [[-10, -40], [10, -40], [10, -18], [-10, -18]], pal, -10, -40, 10, -18, true);
      // Center Vein-Gem
      ctx.fillStyle = pal.gem;
      ctx.beginPath();
      ctx.arc(0, -29, 4.4, 0, Math.PI * 2);
      ctx.fill();
      drawMetallicPoly(ctx, [[-8, 68], [8, 68], [6, 77], [-6, 77]], pal, -8, 68, 8, 77, true);
      break;
    }

    case 'spears': {
      ctx.translate(100, 100);
      ctx.rotate(-Math.PI / 4);
      // Long Ash/Ironwood Shaft
      const sg = ctx.createLinearGradient(-72, -5, 22, 5);
      sg.addColorStop(0, pal.woodDark);
      sg.addColorStop(0.5, pal.woodLight);
      sg.addColorStop(1, pal.woodDark);
      ctx.fillStyle = sg;
      roundRectPath(ctx, -76, -4.5, 98, 9, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.92)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Tassel / Collar Ring
      drawMetallicPoly(ctx, [[16, -9], [24, -9], [24, 9], [16, 9]], pal, 16, -9, 24, 9, true);

      if (sil.includes('trident')) {
        // Triple-Pronged Trident
        drawMetallicPoly(ctx, [[24, -3], [78, 0], [24, 3]], pal, 24, -3, 78, 3);
        drawMetallicPoly(ctx, [[24, -18], [64, -14], [48, -8], [24, -10]], pal, 24, -18, 64, -8, true);
        drawMetallicPoly(ctx, [[24, 18], [64, 14], [48, 8], [24, 10]], pal, 24, 10, 64, 18, true);
      } else if (sil.includes('halberd')) {
        // Spear spike + Crescent Axe Blade + Rear Fluke
        drawMetallicPoly(ctx, [[24, -4], [78, 0], [24, 4]], pal, 24, -4, 78, 4);
        drawMetallicPoly(
          ctx,
          [[24, 4], [46, 8], [52, 26], [30, 30], [22, 12]],
          pal,
          22,
          4,
          52,
          30
        );
        drawMetallicPoly(ctx, [[24, -4], [32, -20], [18, -10]], pal, 18, -20, 32, -4, true);
      } else if (sil.includes('glaive') || sil.includes('naginata')) {
        // Curved Sweeping Pole-Blade
        drawMetallicPoly(
          ctx,
          [[22, -4], [52, -7], [78, -12], [62, 10], [22, 7]],
          pal,
          22,
          -12,
          78,
          10
        );
      } else {
        // Broad Leaf-Tipped Partisan / Lance
        drawMetallicPoly(
          ctx,
          [[22, 0], [34, -13], [80, 0], [34, 13]],
          pal,
          22,
          -13,
          80,
          13
        );
        if (sil.includes('partisan') || sil.includes('boar')) {
          drawMetallicPoly(ctx, [[22, -16], [30, -8], [22, -4]], pal, 22, -16, 30, -4, true);
          drawMetallicPoly(ctx, [[22, 16], [30, 8], [22, 4]], pal, 22, 4, 30, 16, true);
        }
      }
      break;
    }

    case 'bows':
    case 'crossbows': {
      ctx.translate(100, 100);
      if (typeId === 'bows') {
        // Ornate Bow Limbs (Recurve / Longbow)
        ctx.strokeStyle = 'rgba(5,7,12,0.95)';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (sil.includes('recurve') || sil.includes('composite')) {
          ctx.moveTo(-24, -64);
          ctx.bezierCurveTo(22, -52, 0, -24, 14, 0);
          ctx.bezierCurveTo(0, 24, 22, 52, -24, 64);
        } else {
          ctx.moveTo(-22, -66);
          ctx.quadraticCurveTo(36, 0, -22, 66);
        }
        ctx.stroke();

        const bgLimb = ctx.createLinearGradient(-22, -66, 28, 66);
        bgLimb.addColorStop(0, pal.trimLight);
        bgLimb.addColorStop(0.5, pal.woodLight);
        bgLimb.addColorStop(1, pal.trimMain);
        ctx.strokeStyle = bgLimb;
        ctx.lineWidth = 7;
        ctx.stroke();

        // Bowstring
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-24, -64);
        ctx.lineTo(-24, 64);
        ctx.stroke();

        // Nocked Glowing Arrow
        ctx.strokeStyle = pal.trimLight;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.lineTo(54, 0);
        ctx.stroke();
        drawMetallicPoly(ctx, [[44, -7], [64, 0], [44, 7]], pal, 44, -7, 64, 7, true);
        // Fletching feathers
        ctx.fillStyle = pal.gem;
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.lineTo(-46, -8);
        ctx.lineTo(-28, 0);
        ctx.lineTo(-46, 8);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.rotate(-0.65);
        // Crossbow Stock
        const stock = ctx.createLinearGradient(-60, -8, 48, 8);
        stock.addColorStop(0, pal.woodDark);
        stock.addColorStop(1, pal.woodLight);
        ctx.fillStyle = stock;
        roundRectPath(ctx, -62, -6, 112, 12, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.92)';
        ctx.lineWidth = 2;
        ctx.stroke();

        if (sil.includes('repeating')) {
          // Box magazine atop stock
          drawMetallicPoly(ctx, [[-26, -14], [8, -14], [8, -4], [-26, -4]], pal, -26, -14, 8, -4, true);
        }
        // Steel Prod Bow Arms (wider/thicker on Bodkin & Siege Crossbows)
        const prodSpread = sil.includes('bodkin') || sil.includes('siege') || sil.includes('scorpion') ? 56 : 48;
        ctx.strokeStyle = 'rgba(5,7,12,0.95)';
        ctx.lineWidth = sil.includes('bodkin') ? 11.5 : 9.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(8, -prodSpread);
        ctx.quadraticCurveTo(46, 0, 8, prodSpread);
        ctx.stroke();
        ctx.strokeStyle = pal.light;
        ctx.lineWidth = sil.includes('bodkin') ? 7.2 : 5.8;
        ctx.stroke();

        // Drawn String & Loaded Steel Bolt (Flared armor-piercing tip on Bodkin)
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(8, -prodSpread);
        ctx.lineTo(-16, 0);
        ctx.lineTo(8, prodSpread);
        ctx.stroke();

        if (sil.includes('bodkin')) {
          drawMetallicPoly(ctx, [[38, -7.5], [68, 0], [38, 7.5], [44, 0]], pal, 38, -8, 68, 8, true);
        } else {
          drawMetallicPoly(ctx, [[42, -6], [62, 0], [42, 6]], pal, 42, -6, 62, 6, true);
        }
      }
      break;
    }

    case 'staves':
    case 'orbs': {
      if (typeId === 'staves') {
        ctx.translate(100, 102);
        ctx.rotate(-Math.PI / 4);
        const sg = ctx.createLinearGradient(-72, -5, 38, 5);
        sg.addColorStop(0, pal.woodDark);
        sg.addColorStop(0.5, pal.woodLight);
        sg.addColorStop(1, pal.trimMain);
        ctx.fillStyle = sg;
        roundRectPath(ctx, -74, -4.5, 114, 9, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.92)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Sculpted Claw / Crown Head holding Crystal
        drawMetallicPoly(ctx, [[34, -14], [54, -22], [44, -4], [44, 4], [54, 22], [34, 14]], pal, 34, -22, 54, 22, true);
      } else {
        ctx.translate(100, 100);
        if (sil.includes('glass')) {
          // Simple brass pedestal cradle below Glass Sphere
          drawMetallicPoly(ctx, [[-22, 26], [22, 26], [28, 42], [-28, 42]], pal, -28, 26, 28, 42, true);
        } else if (sil.includes('caged')) {
          // Wrought-iron vertical cage ribs
          ctx.strokeStyle = pal.trimMain;
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 22, 42, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, 42, 16, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Arcane Orb / Astrolabe Orb / Void Sphere rotating armillary rings
          const ringCount = sil.includes('astrolabe') ? 3 : 2;
          const angles = ringCount === 3 ? [-0.45, 0.55, 1.55] : [-0.45, 0.55];
          angles.forEach((ang) => {
            ctx.strokeStyle = pal.trimMain;
            ctx.lineWidth = 3.8;
            ctx.beginPath();
            ctx.ellipse(0, 0, 56, 20, ang, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = pal.trimLight;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          });
        }
      }

      // Luminous Faceted Gem / Arcane Orb Core
      const ox = typeId === 'staves' ? 54 : 0;
      const oy = sil.includes('glass') ? -4 : 0;
      const or = typeId === 'staves' ? 14 : sil.includes('void') ? 28 : 30;
      const orbG = ctx.createRadialGradient(ox - or * 0.32, oy - or * 0.35, or * 0.1, ox, oy, or);
      if (sil.includes('void')) {
        orbG.addColorStop(0, '#090614');
        orbG.addColorStop(0.65, pal.dark);
        orbG.addColorStop(0.9, pal.gem);
        orbG.addColorStop(1, '#FFFFFF');
      } else {
        orbG.addColorStop(0, '#FFFFFF');
        orbG.addColorStop(0.35, pal.gem);
        orbG.addColorStop(0.85, pal.aura);
        orbG.addColorStop(1, pal.dark);
      }
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(ox, oy, or, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner crystal facet glint
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.ellipse(ox - or * 0.32, oy - or * 0.32, or * 0.24, or * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shields': {
      ctx.translate(100, 100);
      const isRound = sil.includes('buckler') || sil.includes('round');
      const isTower = sil.includes('tower') || sil.includes('pavise') || sil.includes('bastion');

      const traceShield = () => {
        ctx.beginPath();
        if (isRound) {
          ctx.arc(0, 0, 56, 0, Math.PI * 2);
        } else if (isTower) {
          ctx.moveTo(-42, -56);
          ctx.lineTo(42, -56);
          ctx.lineTo(44, 38);
          ctx.quadraticCurveTo(0, 62, 0, 62);
          ctx.quadraticCurveTo(0, 62, -44, 38);
          ctx.closePath();
        } else {
          // Heater / Kite
          ctx.moveTo(-48, -52);
          ctx.quadraticCurveTo(0, -60, 48, -52);
          ctx.lineTo(44, 4);
          ctx.quadraticCurveTo(36, 42, 0, 62);
          ctx.quadraticCurveTo(-36, 42, -44, 4);
          ctx.closePath();
        }
      };

      // Outer Rim
      traceShield();
      const rimG = ctx.createLinearGradient(-56, -56, 56, 56);
      rimG.addColorStop(0, pal.trimLight);
      rimG.addColorStop(0.5, pal.trimMain);
      rimG.addColorStop(1, pal.trimDark);
      ctx.fillStyle = rimG;
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.95)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Inner Face Plate
      ctx.save();
      ctx.scale(0.84, 0.84);
      traceShield();
      const faceG = ctx.createRadialGradient(-16, -18, 6, 0, 0, 64);
      faceG.addColorStop(0, pal.light);
      faceG.addColorStop(0.55, pal.mid);
      faceG.addColorStop(1, pal.dark);
      ctx.fillStyle = faceG;
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Heraldic Cross Struts & Center Umbo Boss
      ctx.strokeStyle = pal.trimMain;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(0, 44);
      ctx.moveTo(-34, -4);
      ctx.lineTo(34, -4);
      ctx.stroke();

      const bossG = ctx.createRadialGradient(-4, -4, 1, 0, 0, 15);
      bossG.addColorStop(0, '#FFFFFF');
      bossG.addColorStop(0.45, pal.gem);
      bossG.addColorStop(1, pal.trimDark);
      ctx.fillStyle = bossG;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.92)';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'helmets': {
      ctx.translate(100, 106);
      // Optional Horns / Crown Plume
      if (sil.includes('horned') || sil.includes('war crown') || seed % 4 === 0) {
        drawMetallicPoly(ctx, [[-34, -22], [-58, -56], [-44, -40], [-24, -34]], pal, -58, -56, -24, -22, true);
        drawMetallicPoly(ctx, [[34, -22], [58, -56], [44, -40], [24, -34]], pal, 24, -56, 58, -22, true);
      }

      // Main Domed Helm Shell
      drawMetallicPoly(
        ctx,
        [
          [-44, 24],
          [-46, -12],
          [-30, -46],
          [0, -56],
          [30, -46],
          [46, -12],
          [44, 24],
          [20, 36],
          [16, 6],
          [-16, 6],
          [-20, 36],
        ],
        pal,
        -46,
        -56,
        46,
        36
      );

      // Dark Interior Face Void + Glowing Visor Eyes
      ctx.fillStyle = '#07090F';
      ctx.fillRect(-20, -4, 40, 26);

      // Gold Nasal Guard & Brow Band
      drawMetallicPoly(ctx, [[-44, -14], [44, -14], [44, -5], [-44, -5]], pal, -44, -14, 44, -5, true);
      drawMetallicPoly(ctx, [[-5, -56], [5, -56], [4, 22], [-4, 22]], pal, -5, -56, 5, 22, true);

      if (pal.glow) {
        ctx.fillStyle = pal.glow;
        ctx.beginPath();
        ctx.ellipse(-11, 4, 5, 2.2, 0.2, 0, Math.PI * 2);
        ctx.ellipse(11, 4, 5, 2.2, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'chestplates':
    case 'light_armor':
    case 'cloaks': {
      ctx.translate(100, 100);
      if (typeId === 'cloaks') {
        // Dramatic Flowing Cape + Fur/Gold Brooch Mantle
        drawMetallicPoly(
          ctx,
          [[-32, -52], [0, -42], [32, -52], [60, 56], [22, 48], [0, 58], [-22, 48], [-60, 56]],
          pal,
          -60,
          -52,
          60,
          58
        );
        // Fur / Trim Shoulders
        drawMetallicPoly(
          ctx,
          [[-44, -44], [-18, -56], [0, -40], [18, -56], [44, -44], [32, -24], [-32, -24]],
          pal,
          -44,
          -56,
          44,
          -24,
          true
        );
        // Clasp Gem
        ctx.fillStyle = pal.gem;
        ctx.beginPath();
        ctx.arc(0, -34, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.9)';
        ctx.stroke();
      } else {
        // Sculpted Plate Cuirass vs Sleek Light Armor Jerkin / Scholar Robe
        const isPlate = typeId === 'chestplates';
        if (isPlate) {
          // Heavy Pauldrons
          drawMetallicPoly(ctx, [[-58, -16], [-48, -46], [-22, -46], [-26, -12]], pal, -58, -46, -22, -12, true);
          drawMetallicPoly(ctx, [[58, -16], [48, -46], [22, -46], [26, -12]], pal, 22, -46, 58, -12, true);
          drawMetallicPoly(
            ctx,
            [[-36, -46], [-14, -48], [0, -34], [14, -48], [36, -46], [40, 10], [32, 54], [-32, 54], [-40, 10]],
            pal,
            -40,
            -48,
            40,
            54
          );
        } else {
          // Agile Light Jerkin / Scholar Robe (fitted V-lapel, tapered sleeves, zero bulky plate)
          drawMetallicPoly(
            ctx,
            [[-38, -44], [-14, -48], [0, -22], [14, -48], [38, -44], [32, 12], [44, 54], [-44, 54], [-32, 12]],
            pal,
            -44,
            -48,
            44,
            54
          );
          // Collar & Diagonal Strap
          drawMetallicPoly(ctx, [[-14, -48], [0, -22], [14, -48], [8, -32], [0, -14], [-8, -32]], pal, -14, -48, 14, -14, true);
        }

        // Center Spine Ridge & Trim Belt
        drawMetallicPoly(ctx, [[-34, 24], [34, 24], [34, 34], [-34, 34]], pal, -34, 24, 34, 34, true);
        ctx.strokeStyle = pal.trimLight;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, isPlate ? -34 : -14);
        ctx.lineTo(0, 24);
        ctx.stroke();

        // Chest Crest Jewel
        ctx.fillStyle = pal.gem;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(8, -8);
        ctx.lineTo(0, 4);
        ctx.lineTo(-8, -8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.9)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }

    case 'gauntlets': {
      ctx.translate(100, 106);
      ctx.rotate(-0.14);
      // Articulated Armored Gauntlet Cuff + Knuckle Plate + Fingers
      drawMetallicPoly(ctx, [[-26, 10], [26, 10], [32, 48], [-30, 48]], pal, -30, 10, 32, 48);
      drawMetallicPoly(ctx, [[-28, -24], [28, -24], [26, 10], [-26, 10]], pal, -28, -24, 28, 10);
      // Knuckle Guard Bar
      drawMetallicPoly(ctx, [[-30, -12], [30, -12], [30, -2], [-30, -2]], pal, -30, -12, 30, -2, true);
      // Articulated Armored Fingers & Thumb
      [-22, -9, 4, 17].forEach((fx, idx) => {
        const fh = idx === 1 || idx === 2 ? -56 : -48;
        drawMetallicPoly(ctx, [[fx, -24], [fx + 10, -24], [fx + 9, fh], [fx + 1, fh]], pal, fx, fh, fx + 10, -24);
      });
      drawMetallicPoly(ctx, [[-44, -6], [-26, -14], [-26, 6], [-40, 10]], pal, -44, -14, -26, 10, true);
      break;
    }

    case 'greaves': {
      ctx.translate(100, 100);
      // Left & Right Armored Sabaton Greaves with Knee Poleyn Plates
      const drawBoot = (ox: number, flip: number) => {
        ctx.save();
        ctx.translate(ox, 0);
        ctx.scale(flip, 1);
        drawMetallicPoly(ctx, [[-16, -46], [16, -46], [14, 24], [32, 42], [28, 52], [-18, 52]], pal, -18, -46, 32, 52);
        // Knee Poleyn Guard
        drawMetallicPoly(ctx, [[-18, -28], [18, -28], [20, -12], [-18, -12]], pal, -18, -28, 20, -12, true);
        // Ankle & Toe Bands
        drawMetallicPoly(ctx, [[-17, 16], [16, 16], [16, 23], [-17, 23]], pal, -17, 16, 16, 23, true);
        ctx.restore();
      };
      drawBoot(-26, -1);
      drawBoot(24, 1);
      break;
    }

    case 'jewelry': {
      ctx.translate(100, 102);
      if (sil.includes('amulet') || sil.includes('pendant') || sil.includes('medallion') || sil.includes('talisman')) {
        // Golden Chain + Bejeweled Medallion Setting
        ctx.strokeStyle = pal.trimLight;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-42, -58);
        ctx.quadraticCurveTo(0, -10, 42, -58);
        ctx.stroke();

        drawMetallicPoly(
          ctx,
          [[0, -26], [30, 8], [0, 56], [-30, 8]],
          pal,
          -30,
          -26,
          30,
          56,
          true
        );
        // Giant Inset Faceted Gemstone
        const jg = ctx.createRadialGradient(-4, 4, 2, 0, 12, 22);
        jg.addColorStop(0, '#FFFFFF');
        jg.addColorStop(0.4, pal.gem);
        jg.addColorStop(1, pal.dark);
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(18, 10);
        ctx.lineTo(0, 40);
        ctx.lineTo(-18, 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.9)';
        ctx.stroke();
      } else {
        // Thick Tilted Band Ring + Glowing Crown Gem
        ctx.strokeStyle = 'rgba(5,7,12,0.95)';
        ctx.lineWidth = 17;
        ctx.beginPath();
        ctx.ellipse(0, 14, 40, 32, 0, 0, Math.PI * 2);
        ctx.stroke();

        const rg = ctx.createLinearGradient(-40, -20, 40, 46);
        rg.addColorStop(0, pal.trimLight);
        rg.addColorStop(0.5, pal.trimMain);
        rg.addColorStop(1, pal.trimDark);
        ctx.strokeStyle = rg;
        ctx.lineWidth = 12;
        ctx.stroke();

        // Crown Prongs & Giant Faceted Gem
        drawMetallicPoly(ctx, [[-18, -20], [0, -34], [18, -20], [10, -10], [-10, -10]], pal, -18, -34, 18, -10, true);
        const cg = ctx.createRadialGradient(-5, -36, 2, 0, -30, 18);
        cg.addColorStop(0, '#FFFFFF');
        cg.addColorStop(0.4, pal.gem);
        cg.addColorStop(1, pal.dark);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.lineTo(17, -30);
        ctx.lineTo(0, -14);
        ctx.lineTo(-17, -30);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      break;
    }

    case 'daggers':
    case 'shortswords':
    case 'longswords':
    case 'greatswords': {
      // Dynamic silhouette & tier scaling for all 4 blade families (208 blueprints)
      const isDagger = typeId === 'daggers';
      const isShort = typeId === 'shortswords';
      const isLong = typeId === 'longswords';
      const isGreat = typeId === 'greatswords';

      const tierBoost =
        tier === 'Starter'
          ? 0.88
          : tier === 'Apprentice'
          ? 0.94
          : tier === 'Journeyman'
          ? 1.0
          : tier === 'Veteran'
          ? 1.04
          : tier === 'Master'
          ? 1.08
          : 1.12;

      const isCurved =
        sil.includes('kukri') ||
        sil.includes('cutlass') ||
        sil.includes('wakizashi') ||
        sil.includes('talwar') ||
        sil.includes('sabre') ||
        sil.includes('odachi') ||
        sil.includes('greatsabre');
      const isWavy = sil.includes('kris') || sil.includes('flamberge');
      const isNeedle = sil.includes('stiletto') || sil.includes('misericorde') || sil.includes('estoc');
      const isBroad =
        sil.includes('cinquedea') ||
        sil.includes('leafblade') ||
        sil.includes('broadblade') ||
        sil.includes('executioner') ||
        sil.includes('colossal') ||
        sil.includes('cleaver');
      const isZwei = sil.includes('zweihander') || sil.includes('claymore') || sil.includes('montante');
      const isRondel = sil.includes('rondel') || sil.includes('parrying');
      const isSkinning = sil.includes('skinning');

      const angle = isDagger ? -0.78 : isShort ? -0.76 : isLong ? -0.74 : -0.72;
      const bladeLen =
        (isDagger ? 56 : isShort ? 70 : isLong ? 84 : 96) *
        (isBroad ? 0.95 : isNeedle ? 1.06 : 1.0) *
        Math.min(1.06, tierBoost);
      const bladeHalfW =
        (isDagger ? 6.5 : isShort ? 8.5 : isLong ? 9.5 : 12.5) *
        (isNeedle ? 0.56 : isBroad ? 1.38 : isSkinning ? 1.18 : 1.0);
      const gripLen = isDagger ? 22 : isShort ? 26 : isLong ? 32 : 42;
      const guardSpan =
        (isDagger ? 15 : isShort ? 21 : isLong ? 27 : 34) *
        (isZwei ? 1.18 : isNeedle ? 0.85 : 1.0);
      const xStart = isGreat ? -24 : isLong ? -20 : isShort ? -16 : -12;

      ctx.save();
      ctx.rotate(angle);

      // High-tier aura sheath around blade
      if (pal.glow && tier !== 'Starter') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const auraG = ctx.createLinearGradient(xStart, 0, xStart + bladeLen + 10, 0);
        auraG.addColorStop(0, 'rgba(0,0,0,0)');
        auraG.addColorStop(0.5, pal.aura + '55');
        auraG.addColorStop(1, pal.glow + '88');
        ctx.strokeStyle = auraG;
        ctx.lineWidth = bladeHalfW * 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(xStart + 4, 0);
        ctx.lineTo(xStart + bladeLen, isCurved ? -7 : 0);
        ctx.stroke();
        ctx.restore();
      }

      // 1. Sculpted 2.5D Blade (Upper & Lower Bevel Halves)
      const tipX = xStart + bladeLen;
      const tipY = isCurved ? -9 : 0;
      const ricassoX = xStart + (isZwei ? 16 : 6);

      const buildEdgePoints = (side: -1 | 1): [number, number][] => {
        const pts: [number, number][] = [];
        const steps = isWavy ? 9 : isCurved ? 7 : 5;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const bx = xStart + (tipX - xStart) * t;
          let halfW = bladeHalfW * (1 - t * 0.42);
          if (isBroad && t > 0.25 && t < 0.78) {
            halfW *= 1.15;
          } else if (sil.includes('leafblade')) {
            halfW = bladeHalfW * (0.78 + Math.sin(t * Math.PI) * 0.48) * (1 - t * 0.25);
          } else if (sil.includes('kukri')) {
            halfW = bladeHalfW * (0.72 + Math.sin(t * Math.PI * 0.85) * 0.55);
          }
          if (i === steps) {
            pts.push([tipX, tipY]);
          } else {
            const curveShift = isCurved ? -Math.pow(t, 1.55) * 10 : 0;
            const waveShift = isWavy ? Math.sin(t * Math.PI * 5) * 2.6 * side : 0;
            const edgeY = isSkinning && side === -1 ? -bladeHalfW * 0.45 : side * halfW;
            pts.push([bx, edgeY + curveShift + waveShift]);
          }
        }
        return pts;
      };

      const upperPts = buildEdgePoints(-1);
      const lowerPts = buildEdgePoints(1);

      // Upper Lit Bevel Half
      ctx.beginPath();
      ctx.moveTo(xStart, 0);
      upperPts.forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.lineTo(xStart, 0);
      ctx.closePath();
      const upG = ctx.createLinearGradient(xStart, -bladeHalfW, tipX, 0);
      upG.addColorStop(0, pal.mid);
      upG.addColorStop(0.55, pal.light);
      upG.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = upG;
      ctx.fill();

      // Lower Shaded Bevel Half
      ctx.beginPath();
      ctx.moveTo(xStart, 0);
      lowerPts.forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.lineTo(xStart, 0);
      ctx.closePath();
      const lowG = ctx.createLinearGradient(xStart, 0, tipX, bladeHalfW);
      lowG.addColorStop(0, pal.dark);
      lowG.addColorStop(0.65, pal.mid);
      lowG.addColorStop(1, pal.light);
      ctx.fillStyle = lowG;
      ctx.fill();

      // Outer Razor Silhouette Outline
      ctx.beginPath();
      upperPts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      for (let i = lowerPts.length - 1; i >= 0; i--) {
        ctx.lineTo(lowerPts[i][0], lowerPts[i][1]);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(5,7,12,0.92)';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Center Ridge & Recessed Fuller Channel
      ctx.strokeStyle = pal.glow ?? 'rgba(255,255,255,0.55)';
      ctx.lineWidth = isNeedle ? 1.0 : 1.5;
      ctx.beginPath();
      ctx.moveTo(xStart + 3, 0);
      ctx.lineTo(tipX - 6, isCurved ? tipY * 0.72 : 0);
      ctx.stroke();

      if (!isNeedle) {
        ctx.strokeStyle = 'rgba(8,10,16,0.68)';
        ctx.lineWidth = Math.max(1.6, bladeHalfW * 0.28);
        ctx.beginPath();
        ctx.moveTo(ricassoX, 0);
        ctx.lineTo(xStart + bladeLen * 0.62, isCurved ? -4 : 0);
        ctx.stroke();
      }

      // Zweihander Parrying Lugs (Flamberge / Zweihander / Montante)
      if (isZwei || sil.includes('executioner')) {
        drawMetallicPoly(
          ctx,
          [
            [ricassoX - 2, -bladeHalfW * 1.45],
            [ricassoX + 5, -bladeHalfW * 1.1],
            [ricassoX + 2, bladeHalfW * 1.1],
            [ricassoX - 2, bladeHalfW * 1.45],
          ],
          pal,
          ricassoX - 2,
          -14,
          ricassoX + 5,
          14,
          true
        );
      }

      // Runic / Damascus Fuller Engraving on Veteran–Mythic Tiers
      if (tier === 'Veteran' || tier === 'Master' || tier === 'Mythic') {
        ctx.strokeStyle = pal.gem;
        ctx.lineWidth = 1.3;
        for (let rx = ricassoX + 4; rx < xStart + bladeLen * 0.62; rx += 8) {
          const ry = isCurved ? -((rx - xStart) / bladeLen) * 5 : 0;
          ctx.beginPath();
          ctx.moveTo(rx, ry - 2);
          ctx.lineTo(rx + 4, ry + 2);
          ctx.stroke();
        }
      }

      // 2. Leather / Wire-Wrapped Grip + Ring Bands
      const gripStart = xStart - gripLen;
      const gripW = isGreat ? 8.5 : isLong ? 7 : 5.8;
      const gg = ctx.createLinearGradient(gripStart, -gripW / 2, xStart, gripW / 2);
      gg.addColorStop(0, pal.woodDark);
      gg.addColorStop(0.45, pal.woodLight);
      gg.addColorStop(1, pal.woodDark);
      ctx.fillStyle = gg;
      roundRectPath(ctx, gripStart, -gripW / 2, gripLen + 3, gripW, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.strokeStyle = pal.trimMain;
      ctx.lineWidth = 1.2;
      for (let gx = gripStart + 5; gx < xStart - 3; gx += 5.5) {
        ctx.beginPath();
        ctx.moveTo(gx, -gripW / 2);
        ctx.lineTo(gx + 2.5, gripW / 2);
        ctx.stroke();
      }

      // 3. Archetype-Scaled Crossguard / Quillons / Basket
      if (isRondel) {
        drawMetallicPoly(
          ctx,
          [
            [xStart - 3, -guardSpan * 0.65],
            [xStart + 3, -guardSpan * 0.65],
            [xStart + 3, guardSpan * 0.65],
            [xStart - 3, guardSpan * 0.65],
          ],
          pal,
          xStart - 3,
          -guardSpan,
          xStart + 3,
          guardSpan,
          true
        );
      } else if (sil.includes('cutlass') || sil.includes('sabre') || sil.includes('katzbalger')) {
        // Swept Knuckle-Bow Guard
        ctx.strokeStyle = pal.trimMain;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(xStart, -guardSpan * 0.55);
        ctx.quadraticCurveTo(xStart - gripLen * 0.55, guardSpan * 0.95, gripStart, guardSpan * 0.35);
        ctx.stroke();
        drawMetallicPoly(
          ctx,
          [
            [xStart - 4, -guardSpan * 0.7],
            [xStart + 4, -guardSpan * 0.5],
            [xStart + 3, guardSpan * 0.72],
            [xStart - 4, guardSpan * 0.8],
          ],
          pal,
          xStart - 4,
          -guardSpan,
          xStart + 4,
          guardSpan,
          true
        );
      } else {
        // Winged / Tapered Forged Quillons
        const tipFlare = isGreat || tier === 'Master' || tier === 'Mythic' ? 5 : 2;
        drawMetallicPoly(
          ctx,
          [
            [xStart - 3, -guardSpan],
            [xStart + tipFlare, -guardSpan * 0.85],
            [xStart + 4, -4],
            [xStart + 4, 4],
            [xStart + tipFlare, guardSpan * 0.85],
            [xStart - 3, guardSpan],
            [xStart - 6, 4],
            [xStart - 6, -4],
          ],
          pal,
          xStart - 6,
          -guardSpan,
          xStart + 5,
          guardSpan,
          tier !== 'Starter'
        );
      }

      // Guard Center Jewel / Rivet
      if (tier !== 'Starter') {
        ctx.fillStyle = pal.gem;
        ctx.beginPath();
        ctx.arc(xStart - 1, 0, isGreat ? 4.2 : 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(5,7,12,0.85)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // 4. Sculpted Pommel & Faceted Gem
      const pomR = isGreat ? 8 : isLong ? 6.8 : 5.6;
      const pg = ctx.createRadialGradient(gripStart - 2, -2, 1, gripStart - 1, 0, pomR);
      pg.addColorStop(0, pal.trimLight);
      pg.addColorStop(0.55, pal.trimMain);
      pg.addColorStop(1, pal.trimDark);
      ctx.fillStyle = pg;
      ctx.beginPath();
      if (isDagger && isRondel) {
        ctx.ellipse(gripStart - 1, 0, 4, pomR * 1.4, 0, 0, Math.PI * 2);
      } else if (isGreat || isLong) {
        ctx.moveTo(gripStart - pomR * 1.4, 0);
        ctx.lineTo(gripStart - 2, -pomR);
        ctx.lineTo(gripStart + 4, 0);
        ctx.lineTo(gripStart - 2, pomR);
        ctx.closePath();
      } else {
        ctx.arc(gripStart - 1, 0, pomR, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(5,7,12,0.9)';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      ctx.fillStyle = pal.gem;
      ctx.beginPath();
      ctx.arc(gripStart - 2, 0, pomR * 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      break;
    }

    default:
      break;
  }
  ctx.restore();

  // 3. Tier Sparkles & Elemental Glints
  if (tier !== 'Starter') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sparkCount = tier === 'Mythic' ? 18 : tier === 'Master' ? 12 : tier === 'Veteran' ? 8 : 4;
    for (let i = 0; i < sparkCount; i++) {
      const a = (((seed + i * 67) % 360) * Math.PI) / 180;
      const d = 28 + ((seed + i * 31) % 56);
      const sx = 100 + Math.cos(a) * d;
      const sy = 100 + Math.sin(a) * d;
      const r = 1.2 + (i % 3) * 0.65;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.3);
      sg.addColorStop(0, '#FFFFFF');
      sg.addColorStop(0.45, pal.aura);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Sculpted RPG Tier Border + Corner Gem Rivets
  roundRectPath(ctx, 5, 5, size - 10, size - 10, 26);
  ctx.strokeStyle = TIER_FRAME_COLORS[tier] ?? 'rgba(245,158,11,0.6)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  roundRectPath(ctx, 9, 9, size - 18, size - 18, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (tier === 'Veteran' || tier === 'Master' || tier === 'Mythic') {
    [
      [15, 15],
      [size - 15, 15],
      [15, size - 15],
      [size - 15, size - 15],
    ].forEach(([cx, cy]) => {
      ctx.fillStyle = pal.gem;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const dataUrl = canvas.toDataURL('image/png');
  GEAR_ICON_CACHE.set(key, dataUrl);
  return dataUrl;
}
