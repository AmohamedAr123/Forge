import { useMemo } from 'react';
import type { Material } from '../types/wiki';

interface MaterialIconSvgProps {
  material: Material;
  className?: string;
}

const ICON_CACHE = new Map<string, string>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function shade(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const adj = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${adj(r)},${adj(g)},${adj(b)})`;
}

function tint(hex: string, mixWhite: number): string {
  const [r, g, b] = hexToRgb(hex);
  const adj = (v: number) => Math.max(0, Math.min(255, Math.round(v + (255 - v) * mixWhite)));
  return `rgb(${adj(r)},${adj(g)},${adj(b)})`;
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

function drawSparks(
  ctx: CanvasRenderingContext2D,
  color: string,
  count: number,
  seedOffset: number
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const a = ((i * 73 + seedOffset * 31) % 360) * (Math.PI / 180);
    const dist = 28 + ((i * 19 + seedOffset * 13) % 42);
    const px = 80 + Math.cos(a) * dist;
    const py = 78 + Math.sin(a) * dist;
    const rad = 1.2 + ((i * 7) % 3) * 0.7;

    const g = ctx.createRadialGradient(px, py, 0, px, py, rad * 3);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.4, rgba(color, 0.9));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawIsoIngot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  baseColor: string,
  opts?: {
    highlightColor?: string;
    cracks?: 'ember' | 'lightning' | 'frost' | 'rune' | 'damascus' | 'star';
    edgeGlow?: string;
  }
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Drop shadow on floor
  const sh = ctx.createRadialGradient(0, 28, 4, 0, 28, 52);
  sh.addColorStop(0, 'rgba(0,0,0,0.75)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(0, 28, 52, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  const hl = opts?.highlightColor ?? tint(baseColor, 0.58);
  const mid = baseColor;
  const dark = shade(baseColor, 0.42);
  const deep = shade(baseColor, 0.22);

  // Isometric beveled ingot vertices (angled toward viewer left-to-right)
  // Top smaller face
  const tFL = [-32, -4];
  const tBL = [10, -26];
  const tBR = [32, -14];
  const tFR = [-10, 8];

  // Bottom wider base
  const bFL = [-42, 12];
  const bBL = [14, -18];
  const bBR = [42, -3];
  const bFR = [-14, 28];

  // 1. Left/Front Sloped Face
  ctx.beginPath();
  ctx.moveTo(tFL[0], tFL[1]);
  ctx.lineTo(tFR[0], tFR[1]);
  ctx.lineTo(bFR[0], bFR[1]);
  ctx.lineTo(bFL[0], bFL[1]);
  ctx.closePath();
  const frontGrad = ctx.createLinearGradient(tFL[0], tFL[1], bFR[0], bFR[1]);
  frontGrad.addColorStop(0, mid);
  frontGrad.addColorStop(0.55, dark);
  frontGrad.addColorStop(1, deep);
  ctx.fillStyle = frontGrad;
  ctx.fill();

  // 2. Right-Front Shaded Face
  ctx.beginPath();
  ctx.moveTo(tFR[0], tFR[1]);
  ctx.lineTo(tBR[0], tBR[1]);
  ctx.lineTo(bBR[0], bBR[1]);
  ctx.lineTo(bFR[0], bFR[1]);
  ctx.closePath();
  const rightGrad = ctx.createLinearGradient(tFR[0], tFR[1], bBR[0], bBR[1]);
  rightGrad.addColorStop(0, shade(baseColor, 0.65));
  rightGrad.addColorStop(0.6, shade(baseColor, 0.34));
  rightGrad.addColorStop(1, deep);
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Back-left glimpse if needed
  ctx.beginPath();
  ctx.moveTo(tBL[0], tBL[1]);
  ctx.lineTo(tFL[0], tFL[1]);
  ctx.lineTo(bFL[0], bFL[1]);
  ctx.lineTo(bBL[0], bBL[1]);
  ctx.closePath();
  ctx.fillStyle = shade(baseColor, 0.72);
  ctx.fill();

  // 3. Bright Top Bevel Face
  ctx.beginPath();
  ctx.moveTo(tFL[0], tFL[1]);
  ctx.lineTo(tBL[0], tBL[1]);
  ctx.lineTo(tBR[0], tBR[1]);
  ctx.lineTo(tFR[0], tFR[1]);
  ctx.closePath();
  const topGrad = ctx.createLinearGradient(-32, -22, 30, 12);
  topGrad.addColorStop(0, hl);
  topGrad.addColorStop(0.5, tint(baseColor, 0.25));
  topGrad.addColorStop(1, mid);
  ctx.fillStyle = topGrad;
  ctx.fill();

  // Specular streak across top face
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.lineTo(18, -28);
  ctx.lineTo(26, -22);
  ctx.lineTo(-14, -2);
  ctx.closePath();
  ctx.fill();

  // Material surface finishes on top & front
  if (opts?.cracks === 'damascus') {
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.6;
    for (let i = -24; i < 24; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, -24);
      ctx.bezierCurveTo(i + 4, -12, i - 4, -4, i + 5, 10);
      ctx.stroke();
    }
  } else if (opts?.cracks === 'star') {
    ctx.fillStyle = 'rgba(255, 248, 196, 0.8)';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(-18 + i * 6, -10 + ((i * 7) % 10) - 5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (opts?.cracks === 'rune') {
    ctx.strokeStyle = '#FCE7F3';
    ctx.shadowColor = '#F472B6';
    ctx.shadowBlur = 7;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-6, -10);
    ctx.lineTo(-9, -2);
    ctx.moveTo(-2, -12);
    ctx.lineTo(6, -16);
    ctx.moveTo(2, -14);
    ctx.lineTo(3, -8);
    ctx.moveTo(11, -18);
    ctx.lineTo(17, -14);
    ctx.lineTo(14, -10);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  // Glowing cracks across full ingot body
  if (opts?.cracks === 'ember' || opts?.cracks === 'lightning') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = opts.cracks === 'ember' ? '#FDBA74' : '#7DD3FC';
    ctx.shadowColor = opts.cracks === 'ember' ? '#F97316' : '#8B5CF6';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-4, 4);
    ctx.lineTo(8, -2);
    ctx.lineTo(18, -10);
    ctx.moveTo(-4, 4);
    ctx.lineTo(-8, 16);
    ctx.moveTo(10, 8);
    ctx.lineTo(24, 3);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  } else if (opts?.cracks === 'frost') {
    ctx.save();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(10, -14);
    ctx.moveTo(2, -16);
    ctx.lineTo(2, -5);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp bright top-ridge specular rim lines (key RPG icon readability trick!)
  ctx.strokeStyle = opts?.edgeGlow ?? 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tFL[0], tFL[1]);
  ctx.lineTo(tFR[0], tFR[1]);
  ctx.lineTo(tBR[0], tBR[1]);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(tFL[0], tFL[1]);
  ctx.lineTo(tBL[0], tBL[1]);
  ctx.lineTo(tBR[0], tBR[1]);
  ctx.moveTo(tFR[0], tFR[1]);
  ctx.lineTo(bFR[0], bFR[1]);
  ctx.stroke();

  // Dark outer ink outline for crisp RPG icon separation
  ctx.strokeStyle = 'rgba(6,8,14,0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tBL[0], tBL[1]);
  ctx.lineTo(tBR[0], tBR[1]);
  ctx.lineTo(bBR[0], bBR[1]);
  ctx.lineTo(bFR[0], bFR[1]);
  ctx.lineTo(bFL[0], bFL[1]);
  ctx.lineTo(tFL[0], tFL[1]);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function paintMaterialIcon(material: Material): string {
  const key = `${material.id}_v2`;
  const cached = ICON_CACHE.get(key);
  if (cached) return cached;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const c = material.colorHex;
  const id = material.id;

  // 1. Atmospheric Dark RPG Slot Backdrop + Volumetric Diagonal Light Beam
  roundRectPath(ctx, 4, 4, size - 8, size - 8, 22);
  const bg = ctx.createRadialGradient(80, 72, 10, 80, 80, 96);
  bg.addColorStop(0, shade(c, 0.28));
  bg.addColorStop(0.55, '#0F1522');
  bg.addColorStop(1, '#06080E');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Volumetric diagonal aura beam (like reference sprite sheet)
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(140, 12, 18, 148);
  beam.addColorStop(0, rgba(c, 0.04));
  beam.addColorStop(0.42, rgba(c, 0.28));
  beam.addColorStop(0.6, rgba(tint(c, 0.4), 0.14));
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(85, 0);
  ctx.lineTo(160, 0);
  ctx.lineTo(75, 160);
  ctx.lineTo(0, 160);
  ctx.closePath();
  ctx.fill();

  // Center luminous aura behind object
  const glow = ctx.createRadialGradient(80, 82, 4, 80, 82, 58);
  glow.addColorStop(0, rgba(tint(c, 0.35), 0.45));
  glow.addColorStop(0.6, rgba(c, 0.16));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // 2. Render Family-Specific Painted 3D Subject
  if (material.family === 'Metals & Alloys') {
    if (id === 'bronze' || id === 'mithril') {
      // 3-Bar Pyramid Stack (like Row 4 Col 8 / Row 5 Col 1)
      drawIsoIngot(ctx, 64, 98, 0.68, c);
      drawIsoIngot(ctx, 98, 92, 0.68, c);
      drawIsoIngot(ctx, 81, 67, 0.72, tint(c, 0.15));
      if (id === 'mithril') drawSparks(ctx, '#BAE6FD', 12, 3);
    } else if (id === 'carbon_steel') {
      // Twin stacked Damascus steel bars
      drawIsoIngot(ctx, 86, 92, 0.84, c, { cracks: 'damascus' });
      drawIsoIngot(ctx, 74, 70, 0.84, tint(c, 0.12), { cracks: 'damascus' });
    } else if (id === 'embersteel') {
      drawIsoIngot(ctx, 80, 84, 1.05, '#57220D', {
        highlightColor: '#EA580C',
        cracks: 'ember',
        edgeGlow: '#FED7AA',
      });
      drawSparks(ctx, '#FB923C', 16, 7);
    } else if (id === 'void_titanium') {
      drawIsoIngot(ctx, 80, 84, 1.05, '#2E1065', {
        highlightColor: '#6D28D9',
        cracks: 'lightning',
        edgeGlow: '#C4B5FD',
      });
      drawSparks(ctx, '#A78BFA', 16, 11);
    } else if (id === 'star_iron') {
      drawIsoIngot(ctx, 80, 84, 1.06, '#F59E0B', {
        highlightColor: '#FEF08A',
        cracks: 'star',
        edgeGlow: '#FFFFFF',
      });
      drawSparks(ctx, '#FDE047', 18, 19);
    } else if (id === 'frostsilver') {
      drawIsoIngot(ctx, 80, 86, 1.02, c, {
        highlightColor: '#E0F2FE',
        cracks: 'frost',
        edgeGlow: '#FFFFFF',
      });
      drawSparks(ctx, '#7DD3FC', 12, 5);
    } else if (id === 'silver_alloy') {
      drawIsoIngot(ctx, 80, 84, 1.02, '#CBD5E1', {
        highlightColor: '#FFFFFF',
        cracks: 'rune',
        edgeGlow: '#FFFFFF',
      });
    } else if (id === 'obsidian_iron') {
      drawIsoIngot(ctx, 80, 84, 1.04, '#1F2937', {
        highlightColor: '#64748B',
        edgeGlow: '#CBD5E1',
      });
      // Glassy purple sheen glint
      ctx.save();
      ctx.fillStyle = 'rgba(167,139,250,0.22)';
      ctx.beginPath();
      ctx.moveTo(52, 76);
      ctx.lineTo(86, 60);
      ctx.lineTo(96, 70);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (id === 'orichalcum_ore' || id === 'orichalcum_steel') {
      drawIsoIngot(ctx, 80, 84, 1.06, c, {
        highlightColor: '#FDE68A',
        cracks: id === 'orichalcum_steel' ? 'ember' : 'rune',
        edgeGlow: '#FEF08A',
      });
      drawSparks(ctx, '#FBBF24', 18, 23);
    } else if (id === 'celestial_iridium' || id === 'chrono_void_alloy') {
      drawIsoIngot(ctx, 80, 84, 1.07, c, {
        highlightColor: '#E0E7FF',
        cracks: id === 'chrono_void_alloy' ? 'lightning' : 'star',
        edgeGlow: '#FFFFFF',
      });
      drawSparks(ctx, '#38BDF8', 20, 31);
    } else {
      // bog_iron, adamant, malachite_ore
      drawIsoIngot(ctx, 80, 84, 1.05, c, {
        highlightColor: tint(c, 0.45),
        cracks: id === 'adamant' ? 'rune' : undefined,
      });
      if (id === 'adamant' || id === 'malachite_ore') drawSparks(ctx, tint(c, 0.4), 8, 17);
    }
  } else if (material.family === 'Hardwoods & Shafts') {
    // Rich 3D Isometric Timber Log / Carved Haft
    ctx.save();
    ctx.translate(80, 84);
    ctx.rotate(-0.55);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(2, 26, 48, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cylindrical log gradient
    const logG = ctx.createLinearGradient(0, -18, 0, 20);
    logG.addColorStop(0, tint(c, 0.42));
    logG.addColorStop(0.35, c);
    logG.addColorStop(0.85, shade(c, 0.45));
    logG.addColorStop(1, shade(c, 0.24));
    ctx.fillStyle = logG;
    roundRectPath(ctx, -46, -18, 86, 36, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(6,8,14,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bark grain & special veins
    ctx.strokeStyle = id === 'bloodoak' ? '#FCA5A5' : rgba(shade(c, 0.25), 0.7);
    ctx.lineWidth = 1.8;
    for (let y = -10; y <= 10; y += 7) {
      ctx.beginPath();
      ctx.moveTo(-36, y);
      ctx.quadraticCurveTo(-8, y + (y % 2 === 0 ? 3 : -3), 24, y);
      ctx.stroke();
    }

    // Iron/Brass binding band
    const bandG = ctx.createLinearGradient(0, -19, 0, 19);
    bandG.addColorStop(0, '#E2E8F0');
    bandG.addColorStop(0.5, '#64748B');
    bandG.addColorStop(1, '#1E293B');
    ctx.fillStyle = bandG;
    ctx.fillRect(-14, -19, 10, 38);
    ctx.strokeRect(-14, -19, 10, 38);

    // Cut cross-section end ring
    ctx.beginPath();
    ctx.ellipse(38, 0, 11, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = id === 'heart_ebony' ? '#4C1D95' : '#E7D5B5';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = shade(c, 0.55);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(38, 0, 6, 10, 0, 0, Math.PI * 2);
    ctx.strokeStyle = c;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
    if (material.tier >= 4) drawSparks(ctx, c, 10, 21);
  } else if (material.family === 'Hides & Scales') {
    if (id === 'wyvern_scale' || id === 'drake_carapace') {
      // Overlapping 3D painted Dragon/Wyvern Armor Scales
      ctx.save();
      const rows = [
        [80, 48],
        [58, 70],
        [102, 70],
        [80, 92],
      ];
      rows.forEach(([sx, sy], idx) => {
        const sc = ctx.createRadialGradient(sx - 6, sy - 8, 2, sx, sy, 28);
        sc.addColorStop(0, tint(c, 0.52));
        sc.addColorStop(0.55, c);
        sc.addColorStop(1, shade(c, 0.3));
        ctx.fillStyle = sc;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 20);
        ctx.quadraticCurveTo(sx + 24, sy - 8, sx + 18, sy + 14);
        ctx.quadraticCurveTo(sx, sy + 24, sx, sy + 24);
        ctx.quadraticCurveTo(sx - 18, sy + 14, sx - 24, sy - 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(6,8,14,0.88)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crisp rim highlight
        ctx.strokeStyle = idx === 3 && id === 'drake_carapace' ? '#FDBA74' : 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx - 15, sy - 5);
        ctx.quadraticCurveTo(sx, sy - 16, sx + 15, sy - 5);
        ctx.stroke();
      });
      ctx.restore();
      drawSparks(ctx, c, 10, 29);
    } else if (id === 'astral_silk') {
      // Shimmering Folded Silk Bolt with Gold Band
      ctx.save();
      ctx.translate(80, 82);
      ctx.rotate(-0.2);
      const sg = ctx.createLinearGradient(-40, -30, 40, 30);
      sg.addColorStop(0, '#DDD6FE');
      sg.addColorStop(0.4, c);
      sg.addColorStop(1, '#4C1D95');
      ctx.fillStyle = sg;
      roundRectPath(ctx, -40, -28, 80, 56, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(6,8,14,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Silk folds
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-26, -16);
      ctx.quadraticCurveTo(0, -6, 26, -18);
      ctx.moveTo(-26, 8);
      ctx.quadraticCurveTo(0, 18, 26, 6);
      ctx.stroke();

      // Gold ribbon
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-7, -29, 14, 58);
      ctx.strokeRect(-7, -29, 14, 58);
      ctx.restore();
      drawSparks(ctx, '#DDD6FE', 14, 33);
    } else {
      // Rolled Tanned Leather Hide with Strap
      ctx.save();
      ctx.translate(80, 84);
      const hg = ctx.createLinearGradient(-44, -26, 44, 28);
      hg.addColorStop(0, tint(c, 0.38));
      hg.addColorStop(0.5, c);
      hg.addColorStop(1, shade(c, 0.42));
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-36, -24);
      ctx.quadraticCurveTo(0, -34, 38, -22);
      ctx.quadraticCurveTo(46, 0, 36, 28);
      ctx.quadraticCurveTo(0, 36, -38, 26);
      ctx.quadraticCurveTo(-48, 0, -36, -24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(6,8,14,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Stitched border
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,244,214,0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-28, -16);
      ctx.quadraticCurveTo(0, -24, 28, -14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Leather binding belt
      ctx.fillStyle = '#292524';
      ctx.fillRect(-10, -31, 20, 62);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2;
      ctx.strokeRect(-10, -8, 20, 16);
      ctx.restore();
    }
  } else if (material.family === 'Monster Cores') {
    // Glowing Elemental Heart / Core Sphere with Inner Plasma + Metal Setting
    ctx.save();
    ctx.translate(80, 82);

    // Outer aura ring
    const orbAura = ctx.createRadialGradient(0, 0, 8, 0, 0, 52);
    orbAura.addColorStop(0, rgba(tint(c, 0.5), 0.75));
    orbAura.addColorStop(0.55, rgba(c, 0.35));
    orbAura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orbAura;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();

    // Main spherical/faceted core
    const cg = ctx.createRadialGradient(-12, -14, 3, 0, 0, 36);
    cg.addColorStop(0, '#FFFFFF');
    cg.addColorStop(0.25, tint(c, 0.45));
    cg.addColorStop(0.68, c);
    cg.addColorStop(1, shade(c, 0.25));
    ctx.fillStyle = cg;
    ctx.beginPath();
    if (id === 'frost_marrow' || id === 'abyssal_shard') {
      ctx.moveTo(0, -38);
      ctx.lineTo(26, -12);
      ctx.lineTo(18, 32);
      ctx.lineTo(-18, 32);
      ctx.lineTo(-26, -12);
      ctx.closePath();
    } else {
      ctx.arc(0, 0, 33, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(6,8,14,0.88)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner swirling energy filaments
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0.3, 2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 14, 3.2, 5.4);
    ctx.stroke();

    // Glossy crystal specular crescent
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(-12, -13, 9, 5, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
    drawSparks(ctx, tint(c, 0.4), 18, 41);
  } else if (material.family === 'Gemstones & Runes') {
    // Brilliant Faceted RPG Jewel / Prism Crystal
    ctx.save();
    ctx.translate(80, 82);

    const pts =
      id === 'astral_quartz'
        ? [
            [0, -44],
            [22, -14],
            [18, 34],
            [0, 44],
            [-18, 34],
            [-22, -14],
          ]
        : [
            [-22, -32],
            [22, -32],
            [38, -6],
            [0, 42],
            [-38, -6],
          ];

    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    const gemG = ctx.createRadialGradient(-10, -14, 2, 0, 4, 46);
    gemG.addColorStop(0, tint(c, 0.72));
    gemG.addColorStop(0.45, c);
    gemG.addColorStop(1, shade(c, 0.28));
    ctx.fillStyle = gemG;
    ctx.fill();
    ctx.strokeStyle = 'rgba(6,8,14,0.88)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner bright table facet
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.lineTo(14, -22);
    ctx.lineTo(22, -5);
    ctx.lineTo(0, 20);
    ctx.lineTo(-22, -5);
    ctx.closePath();
    ctx.fill();

    // Crisp facet lines + bright specular star
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-22, -32);
    ctx.lineTo(-14, -22);
    ctx.moveTo(22, -32);
    ctx.lineTo(14, -22);
    ctx.moveTo(0, 42);
    ctx.lineTo(0, 20);
    ctx.moveTo(-38, -6);
    ctx.lineTo(-22, -5);
    ctx.moveTo(38, -6);
    ctx.lineTo(22, -5);
    ctx.stroke();

    // Glint flare
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-11, -16, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    drawSparks(ctx, tint(c, 0.5), 14, 53);
  } else {
    // FORGE FUELS & FLUXES
    ctx.save();
    ctx.translate(80, 84);
    if (id === 'star_tallow' || id === 'tempering_oil' || id === 'cold_brine' || id === 'glacial_amber') {
      // Ornate Quench Flask / Vat with Brass Cap & Distinct Liquid Tone
      const isBrine = id === 'cold_brine';
      const isOil = id === 'tempering_oil';
      const isGlacial = id === 'glacial_amber';
      const fg = ctx.createRadialGradient(-10, -6, 4, 0, 8, 34);
      fg.addColorStop(0, isBrine ? '#E0F2FE' : isGlacial ? '#FEF3C7' : isOil ? '#FDE68A' : '#FEF9C3');
      fg.addColorStop(0.5, isBrine ? '#0284C7' : isGlacial ? '#38BDF8' : isOil ? '#D97706' : '#F59E0B');
      fg.addColorStop(1, isBrine ? '#082F49' : isGlacial ? '#0C4A6E' : isOil ? '#451A03' : '#78350F');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 10, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(6,8,14,0.88)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Bottle neck & collar
      ctx.fillStyle = isBrine || isGlacial ? '#475569' : '#92400E';
      roundRectPath(ctx, -11, -34, 22, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isOil ? '#B45309' : '#E2E8F0';
      roundRectPath(ctx, -14, -22, 28, 7, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(-11, 0, 6, 12, 0.4, 0, Math.PI * 2);
      ctx.fill();
      drawSparks(ctx, isBrine || isGlacial ? '#7DD3FC' : isOil ? '#FDBA74' : '#FDE047', 12, 61);
    } else if (id === 'borax_flux' || id === 'limestone_flux' || id === 'nether_sulfur') {
      // Alchemical Bowl overflowing with Sparkling Flux Powder
      const isLime = id === 'limestone_flux';
      const isSulfur = id === 'nether_sulfur';
      ctx.fillStyle = isSulfur ? '#7C2D12' : isLime ? '#475569' : '#64748B';
      ctx.beginPath();
      ctx.arc(0, 8, 34, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(6,8,14,0.88)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const pg = ctx.createRadialGradient(-8, -8, 4, 0, 2, 34);
      pg.addColorStop(0, isSulfur ? '#FEF08A' : isLime ? '#F1F5F9' : '#FFFFFF');
      pg.addColorStop(0.7, isSulfur ? '#F59E0B' : isLime ? '#94A3B8' : '#CBD5E1');
      pg.addColorStop(1, isSulfur ? '#B45309' : '#475569');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(-34, 8);
      ctx.quadraticCurveTo(0, -34, 34, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawSparks(ctx, isSulfur ? '#FACC15' : isLime ? '#CBD5E1' : '#E0F2FE', 10, 67);
    } else {
      // Clustered Faceted Coal / Dragon-Coke / World-Soul Coal Nuggets
      const nuggets = [
        { x: -16, y: 10, r: 22, col: c },
        { x: 18, y: 12, r: 20, col: shade(c, 0.85) },
        {
          x: 0,
          y: -12,
          r: 24,
          col: id === 'dragon_coke' ? '#B91C1C' : id === 'world_soul_coal' ? '#0284C7' : tint(c, 0.12),
        },
      ];
      nuggets.forEach((n) => {
        const ng = ctx.createRadialGradient(n.x - 6, n.y - 6, 2, n.x, n.y, n.r);
        ng.addColorStop(0, tint(n.col, 0.35));
        ng.addColorStop(0.6, n.col);
        ng.addColorStop(1, '#090B10');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.moveTo(n.x, n.y - n.r);
        ctx.lineTo(n.x + n.r * 0.9, n.y - n.r * 0.2);
        ctx.lineTo(n.x + n.r * 0.7, n.y + n.r * 0.8);
        ctx.lineTo(n.x - n.r * 0.7, n.y + n.r * 0.8);
        ctx.lineTo(n.x - n.r * 0.9, n.y - n.r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(6,8,14,0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Highlight facet
        ctx.strokeStyle =
          id === 'dragon_coke'
            ? '#FDBA74'
            : id === 'world_soul_coal'
            ? '#7DD3FC'
            : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(n.x - n.r * 0.6, n.y - n.r * 0.2);
        ctx.lineTo(n.x, n.y - n.r * 0.85);
        ctx.lineTo(n.x + n.r * 0.5, n.y - n.r * 0.3);
        ctx.stroke();
      });

      if (id === 'dragon_coke') {
        drawSparks(ctx, '#F97316', 16, 71);
      } else if (id === 'world_soul_coal') {
        drawSparks(ctx, '#38BDF8', 18, 79);
      }
    }
    ctx.restore();
  }

  // 3. Outer Forged Metallic Frame Bevel
  roundRectPath(ctx, 4, 4, size - 8, size - 8, 22);
  ctx.strokeStyle = rgba(tint(c, 0.35), 0.45);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  roundRectPath(ctx, 7, 7, size - 14, size - 14, 19);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const dataUrl = canvas.toDataURL('image/png');
  ICON_CACHE.set(key, dataUrl);
  return dataUrl;
}

export function MaterialIconSvg({
  material,
  className = 'w-11 h-11',
}: MaterialIconSvgProps) {
  const src = useMemo(() => paintMaterialIcon(material), [material]);

  return (
    <img
      src={src}
      alt={material.name}
      className={`rounded-lg object-contain select-none shrink-0 ${className}`}
      draggable={false}
    />
  );
}
