import { useMemo } from 'react';
import { useGameState } from '../context/GameStateContext';
import type { NpcTraits } from '../data/npcParts';

interface NpcPortraitSvgProps {
  traits: NpcTraits;
  className?: string;
  hideHelmets?: boolean;
}

const PORTRAIT_CACHE = new Map<string, string>();

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 128,
      parseInt(clean[1] + clean[1], 16) || 128,
      parseInt(clean[2] + clean[2], 16) || 128,
    ];
  }
  const n = parseInt(clean.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [180, 140, 110];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a})`;
}

function shadeHex(hex: string, delta: number, a = 1): string {
  const [r, g, b] = parseHex(hex);
  return rgbStr(r + delta, g + delta, b + delta, a);
}

function mixHex(hexA: string, hexB: string, t: number, a = 1): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return rgbStr(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t, a);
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

function traceFaceContour(ctx: CanvasRenderingContext2D, shape: number) {
  const s = ((shape % 8) + 8) % 8;
  ctx.beginPath();
  switch (s) {
    case 1: // Broad Square Jaw
      ctx.moveTo(82, 72);
      ctx.bezierCurveTo(82, 42, 158, 42, 158, 72);
      ctx.lineTo(160, 120);
      ctx.quadraticCurveTo(158, 146, 138, 155);
      ctx.lineTo(120, 158);
      ctx.lineTo(102, 155);
      ctx.quadraticCurveTo(82, 146, 80, 120);
      break;
    case 2: // Sharp Chiseled
      ctx.moveTo(86, 68);
      ctx.bezierCurveTo(88, 42, 152, 42, 154, 68);
      ctx.lineTo(152, 114);
      ctx.lineTo(132, 150);
      ctx.quadraticCurveTo(120, 162, 108, 150);
      ctx.lineTo(88, 114);
      break;
    case 3: // Round Stout
      ctx.moveTo(78, 78);
      ctx.bezierCurveTo(78, 42, 162, 42, 162, 78);
      ctx.bezierCurveTo(164, 128, 146, 156, 120, 156);
      ctx.bezierCurveTo(94, 156, 76, 128, 78, 78);
      break;
    case 4: // Gaunt Angular
      ctx.moveTo(88, 66);
      ctx.bezierCurveTo(88, 42, 152, 42, 152, 66);
      ctx.lineTo(148, 110);
      ctx.lineTo(142, 126);
      ctx.lineTo(128, 154);
      ctx.quadraticCurveTo(120, 161, 112, 154);
      ctx.lineTo(98, 126);
      ctx.lineTo(92, 110);
      break;
    case 5: // Heavy Brow
      ctx.moveTo(80, 68);
      ctx.bezierCurveTo(80, 38, 160, 38, 160, 68);
      ctx.lineTo(156, 122);
      ctx.bezierCurveTo(152, 148, 136, 156, 120, 156);
      ctx.bezierCurveTo(104, 156, 88, 148, 84, 122);
      break;
    case 6: // High Cheekbone
      ctx.moveTo(84, 70);
      ctx.bezierCurveTo(85, 42, 155, 42, 156, 70);
      ctx.lineTo(160, 106);
      ctx.quadraticCurveTo(154, 128, 134, 148);
      ctx.quadraticCurveTo(120, 158, 106, 148);
      ctx.quadraticCurveTo(86, 128, 80, 106);
      break;
    case 7: // Weathered Rectangular
      ctx.moveTo(83, 68);
      ctx.bezierCurveTo(84, 44, 156, 44, 157, 68);
      ctx.lineTo(157, 134);
      ctx.lineTo(142, 155);
      ctx.lineTo(98, 155);
      ctx.lineTo(83, 134);
      break;
    default: // 0 Oval Balanced
      ctx.moveTo(84, 72);
      ctx.bezierCurveTo(84, 42, 156, 42, 156, 72);
      ctx.bezierCurveTo(156, 124, 142, 156, 120, 156);
      ctx.bezierCurveTo(98, 156, 84, 124, 84, 72);
      break;
  }
  ctx.closePath();
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  isRight: boolean,
  eyeStyle: number,
  eyeColor: string,
  skinTone: string
) {
  const s = ((eyeStyle % 10) + 10) % 10;
  const dir = isRight ? 1 : -1;
  const rx = s === 2 ? 10.5 : s === 1 || s === 7 ? 9.5 : 10;
  const ry = s === 2 ? 6.4 : s === 1 || s === 3 || s === 7 ? 3.8 : s === 6 ? 4.4 : 5.2;
  const slant = s === 4 || s === 9 ? -1.8 * dir : s === 5 ? 1.1 * dir : 0;

  ctx.save();
  ctx.translate(cx, cy);

  // Subtle recessed orbital shadow
  const sock = ctx.createRadialGradient(0, -1, 2, 0, 0, 17);
  sock.addColorStop(0, mixHex(skinTone, '#2A1812', 0.44, 0.55));
  sock.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sock;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tired miner under-eye crease
  if (s === 5) {
    ctx.strokeStyle = mixHex(skinTone, '#2E1A18', 0.45, 0.55);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, 6);
    ctx.quadraticCurveTo(0, 10, 9, 6);
    ctx.stroke();
  }

  // Eye sclera path
  ctx.beginPath();
  if (s === 6) {
    // Warm crescent
    ctx.moveTo(-rx, 1);
    ctx.quadraticCurveTo(0, -ry * 1.45, rx, 1);
    ctx.quadraticCurveTo(0, ry * 0.55, -rx, 1);
  } else {
    ctx.moveTo(-rx, -slant);
    ctx.quadraticCurveTo(0, -ry * 1.55, rx, slant);
    ctx.quadraticCurveTo(0, ry * 1.45, -rx, -slant);
  }
  ctx.closePath();

  const sclera = ctx.createLinearGradient(0, -ry, 0, ry);
  sclera.addColorStop(0, '#CBD5E1');
  sclera.addColorStop(0.35, '#F8FAFC');
  sclera.addColorStop(1, '#E2E8F0');
  ctx.fillStyle = sclera;
  ctx.fill();

  // Clip iris & pupil inside sclera
  ctx.save();
  ctx.clip();

  const irisR = s === 2 ? 5.2 : 4.7;
  const irisGrad = ctx.createRadialGradient(-1, -1, 0.8, 0, 0, irisR);
  irisGrad.addColorStop(0, shadeHex(eyeColor, 48));
  irisGrad.addColorStop(0.58, eyeColor);
  irisGrad.addColorStop(1, shadeHex(eyeColor, -55));
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(0, 0.2, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Limbal ring
  ctx.strokeStyle = 'rgba(10,12,18,0.68)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Pupil
  ctx.fillStyle = '#090B10';
  ctx.beginPath();
  ctx.arc(0, 0.2, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Upper eyelid drop shadow
  ctx.fillStyle = 'rgba(12,10,18,0.28)';
  ctx.fillRect(-rx - 2, -ry - 2, rx * 2 + 4, ry * 0.55);

  // Specular catchlights
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-1.8, -1.6, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,244,214,0.75)';
  ctx.beginPath();
  ctx.arc(1.7, 1.6, 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // unclip sclera

  // Upper lash / lid rim
  ctx.strokeStyle = mixHex(skinTone, '#140C0A', 0.78);
  ctx.lineWidth = s === 3 || s === 7 ? 2.6 : 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-rx - 0.5, -slant + (s === 7 ? 1 : 0));
  ctx.quadraticCurveTo(0, -ry * 1.6, rx + 0.5, slant);
  ctx.stroke();

  // Subtle upper eyelid crease
  ctx.strokeStyle = mixHex(skinTone, '#2A1812', 0.42, 0.55);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-rx + 1, -ry - 2.2);
  ctx.quadraticCurveTo(0, -ry - 4.8, rx - 1, -ry - 2.2);
  ctx.stroke();

  ctx.restore();
}

function paintPortraitDataUrl(traits: NpcTraits, hideHelmets: boolean): string {
  const key = `${hideHelmets ? 1 : 0}:${JSON.stringify(traits)}`;
  const cached = PORTRAIT_CACHE.get(key);
  if (cached) return cached;
  if (PORTRAIT_CACHE.size > 220) {
    PORTRAIT_CACHE.clear();
  }

  const W = 240;
  const H = 240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const {
    skinTone,
    faceShape,
    eyeStyle,
    eyeColor,
    browStyle,
    noseStyle,
    mouthStyle,
    hairStyle,
    hairColor,
    beardStyle,
    scarOrMark,
    outfitStyle,
    outfitColor,
    cloakOrPauldron,
    propItem,
  } = traits;
  const hatOrHelm = hideHelmets ? 0 : traits.hatOrHelm;

  // ------------------------------------------------------------------
  // 1. TAVERN / FORGE PORTRAIT BACKDROP & DUAL RIM LIGHTING
  // ------------------------------------------------------------------
  roundRectPath(ctx, 4, 4, W - 8, H - 8, 22);
  const bgGrad = ctx.createRadialGradient(96, 88, 12, 120, 120, 165);
  bgGrad.addColorStop(0, '#2B231E');
  bgGrad.addColorStop(0.52, '#151923');
  bgGrad.addColorStop(1, '#080A0F');
  ctx.fillStyle = bgGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Subtle forge glow left + cool moonlight right
  const warmAura = ctx.createRadialGradient(42, 118, 6, 42, 118, 120);
  warmAura.addColorStop(0, 'rgba(249, 115, 22, 0.22)');
  warmAura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = warmAura;
  ctx.fillRect(0, 0, W, H);

  const coolAura = ctx.createRadialGradient(204, 72, 6, 204, 72, 110);
  coolAura.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  coolAura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coolAura;
  ctx.fillRect(0, 0, W, H);

  // Back prop hints (quiver / sword hilt / pickaxe)
  if (propItem === 1) {
    // Sheathed hilt over right shoulder
    ctx.save();
    ctx.translate(174, 150);
    ctx.rotate(0.45);
    ctx.fillStyle = '#3B281B';
    ctx.fillRect(-5, -24, 10, 42);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(-16, 4, 32, 6);
    ctx.beginPath();
    ctx.arc(0, -26, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (propItem === 4) {
    // Pickaxe head
    ctx.save();
    ctx.translate(182, 148);
    ctx.rotate(0.35);
    ctx.fillStyle = '#5C3A21';
    ctx.fillRect(-4, -18, 8, 64);
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(-24, -14);
    ctx.quadraticCurveTo(0, -26, 24, -12);
    ctx.lineTo(18, -5);
    ctx.quadraticCurveTo(0, -14, -18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (propItem === 7) {
    // Hunting quiver & fletched arrows
    ctx.save();
    ctx.translate(64, 148);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#5C341E';
    ctx.fillRect(-10, -4, 20, 48);
    [-6, 0, 6].forEach((ax) => {
      ctx.fillStyle = '#D4B475';
      ctx.fillRect(ax - 1, -24, 2, 22);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(ax - 3.5, -26, 7, 9);
    });
    ctx.restore();
  }

  // ------------------------------------------------------------------
  // 2. BACK CLOAK & LONG BACK HAIR
  // ------------------------------------------------------------------
  if (cloakOrPauldron > 0) {
    const cloakCol =
      cloakOrPauldron === 7
        ? '#7F1D1D'
        : cloakOrPauldron === 4
        ? '#3B0764'
        : cloakOrPauldron === 2
        ? '#292524'
        : '#1E2430';
    const cg = ctx.createLinearGradient(40, 148, 200, 240);
    cg.addColorStop(0, shadeHex(cloakCol, 18));
    cg.addColorStop(1, shadeHex(cloakCol, -28));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(26, 240);
    ctx.bezierCurveTo(32, 180, 56, 152, 120, 152);
    ctx.bezierCurveTo(184, 152, 208, 180, 214, 240);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Back Hair Layer for longer hairstyles
  const hasLongBackHair =
    hairStyle === 3 ||
    hairStyle === 4 ||
    hairStyle === 8 ||
    hairStyle === 10 ||
    hairStyle === 11 ||
    hairStyle === 13;
  if (hasLongBackHair && hatOrHelm !== 5 && hatOrHelm !== 7) {
    const hGrad = ctx.createLinearGradient(70, 40, 170, 190);
    hGrad.addColorStop(0, shadeHex(hairColor, 18));
    hGrad.addColorStop(0.55, hairColor);
    hGrad.addColorStop(1, shadeHex(hairColor, -42));
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    if (hairStyle === 8) {
      // Wild Mane
      ctx.moveTo(64, 92);
      ctx.quadraticCurveTo(50, 146, 72, 186);
      ctx.lineTo(168, 186);
      ctx.quadraticCurveTo(190, 146, 176, 92);
      ctx.bezierCurveTo(170, 32, 70, 32, 64, 92);
    } else if (hairStyle === 11) {
      // Scholarly Bob
      ctx.moveTo(68, 88);
      ctx.quadraticCurveTo(64, 138, 82, 154);
      ctx.lineTo(158, 154);
      ctx.quadraticCurveTo(176, 138, 172, 88);
      ctx.bezierCurveTo(166, 36, 74, 36, 68, 88);
    } else {
      ctx.moveTo(68, 88);
      ctx.bezierCurveTo(62, 130, 68, 168, 78, 188);
      ctx.lineTo(162, 188);
      ctx.bezierCurveTo(172, 168, 178, 130, 172, 88);
      ctx.bezierCurveTo(168, 34, 72, 34, 68, 88);
    }
    ctx.closePath();
    ctx.fill();
  }

  // ------------------------------------------------------------------
  // 3. TORSO & ALL 14 OUTFIT STYLES + PAULDRONS
  // ------------------------------------------------------------------
  const bodyGrad = ctx.createLinearGradient(44, 158, 196, 240);
  bodyGrad.addColorStop(0, shadeHex(outfitColor, 26));
  bodyGrad.addColorStop(0.45, outfitColor);
  bodyGrad.addColorStop(1, shadeHex(outfitColor, -34));

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(32, 240);
  ctx.bezierCurveTo(36, 184, 62, 164, 96, 160);
  ctx.lineTo(144, 160);
  ctx.bezierCurveTo(178, 164, 204, 184, 208, 240);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Outfit-specific details
  if (outfitStyle === 0 || outfitStyle === 6) {
    // Leather Smith Apron / Miner Overalls
    const apronG = ctx.createLinearGradient(82, 166, 158, 240);
    apronG.addColorStop(0, outfitStyle === 0 ? '#6B3E26' : '#57534E');
    apronG.addColorStop(1, outfitStyle === 0 ? '#3A1F11' : '#292524');
    ctx.fillStyle = apronG;
    ctx.beginPath();
    ctx.moveTo(86, 164);
    ctx.lineTo(154, 164);
    ctx.lineTo(162, 240);
    ctx.lineTo(78, 240);
    ctx.closePath();
    ctx.fill();
    // Straps & brass buckles
    ctx.fillStyle = '#4A2B1B';
    ctx.fillRect(88, 160, 12, 30);
    ctx.fillRect(140, 160, 12, 30);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(87, 178, 14, 7);
    ctx.fillRect(139, 178, 14, 7);
  } else if (outfitStyle === 2 || outfitStyle === 9) {
    // Chainmail rings / Vanguard Surcoat
    ctx.fillStyle = '#64748B';
    for (let y = 168; y < 236; y += 9) {
      for (let x = 60 + ((y / 9) % 2) * 5; x < 180; x += 10) {
        ctx.strokeStyle = 'rgba(226,232,240,0.28)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (outfitStyle === 9) {
      ctx.fillStyle = shadeHex(outfitColor, 18);
      ctx.fillRect(98, 164, 44, 76);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(117, 164, 6, 76);
    }
  } else if (outfitStyle === 3) {
    // Garrison Breastplate
    const plateG = ctx.createLinearGradient(58, 162, 182, 232);
    plateG.addColorStop(0, '#CBD5E1');
    plateG.addColorStop(0.45, '#64748B');
    plateG.addColorStop(1, '#1E293B');
    ctx.fillStyle = plateG;
    ctx.beginPath();
    ctx.moveTo(54, 172);
    ctx.quadraticCurveTo(120, 158, 186, 172);
    ctx.lineTo(174, 240);
    ctx.lineTo(66, 240);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 166);
    ctx.lineTo(120, 236);
    ctx.stroke();
  } else if (outfitStyle === 4 || outfitStyle === 11) {
    // Arcanum Robe / Scholar Coat lapels & mystic trim
    ctx.strokeStyle = outfitStyle === 4 ? '#38BDF8' : '#D97706';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(92, 162);
    ctx.lineTo(120, 212);
    ctx.lineTo(148, 162);
    ctx.stroke();
    if (outfitStyle === 4) {
      ctx.fillStyle = 'rgba(56,189,248,0.28)';
      ctx.beginPath();
      ctx.arc(120, 214, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (outfitStyle === 7 || outfitStyle === 13) {
    // Noble Velvet Doublet / Ceremonial Sash with Gold Chain
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(82, 168);
    ctx.quadraticCurveTo(120, 206, 158, 168);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(120, 190, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(120, 190, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfitStyle === 8 || outfitStyle === 10) {
    // Brigandine / Quilted Gambeson
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let x = 68; x <= 172; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 168);
      ctx.lineTo(x - 4, 240);
      ctx.stroke();
    }
    if (outfitStyle === 8) {
      ctx.fillStyle = '#D97706';
      for (let y = 180; y < 235; y += 16) {
        for (let x = 76; x <= 164; x += 22) {
          ctx.beginPath();
          ctx.arc(x, y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else {
    // Tunic / Jerkin / Vest V-lacing
    ctx.strokeStyle = '#D6B88D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(100, 164);
    ctx.lineTo(120, 198);
    ctx.lineTo(140, 164);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(114, 178);
    ctx.lineTo(126, 178);
    ctx.moveTo(116, 187);
    ctx.lineTo(124, 187);
    ctx.stroke();
  }

  // Cloak clasps, fur stoles & steel pauldrons on shoulders
  if (cloakOrPauldron === 1 || cloakOrPauldron === 5 || cloakOrPauldron === 8) {
    // Wolf-fur / Merchant fur / Scaled shawl collar
    const furCol = cloakOrPauldron === 8 ? '#3F6212' : cloakOrPauldron === 5 ? '#78350F' : '#57534E';
    ctx.fillStyle = furCol;
    ctx.beginPath();
    ctx.ellipse(120, 168, 56, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shadeHex(furCol, 38);
    ctx.lineWidth = 1.6;
    for (let a = 0; a < 18; a++) {
      const fx = 72 + a * 5.6;
      ctx.beginPath();
      ctx.moveTo(fx, 160);
      ctx.lineTo(fx + (a % 2 === 0 ? -3 : 3), 182);
      ctx.stroke();
    }
  } else if (cloakOrPauldron === 3 || cloakOrPauldron === 9) {
    // Steel Shoulder Pauldrons
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(120 + side * 56, 180);
      ctx.rotate(side * 0.28);
      const pg = ctx.createLinearGradient(-22, -14, 22, 18);
      pg.addColorStop(0, '#E2E8F0');
      pg.addColorStop(0.5, '#64748B');
      pg.addColorStop(1, '#1E293B');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (cloakOrPauldron === 9 && side === 1) {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.moveTo(6, -12);
        ctx.lineTo(18, -32);
        ctx.lineTo(16, -8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });
  } else if (cloakOrPauldron === 6) {
    // Leather bandolier strap
    ctx.save();
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(62, 162);
    ctx.lineTo(176, 240);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(104, 190, 12, 12);
    ctx.restore();
  }

  // ------------------------------------------------------------------
  // 4. NECK, COLLARBONES & EARS
  // ------------------------------------------------------------------
  const neckGrad = ctx.createLinearGradient(100, 136, 144, 174);
  neckGrad.addColorStop(0, shadeHex(skinTone, 8));
  neckGrad.addColorStop(0.6, skinTone);
  neckGrad.addColorStop(1, mixHex(skinTone, '#2A140C', 0.36));
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(100, 138);
  ctx.lineTo(140, 138);
  ctx.lineTo(144, 172);
  ctx.quadraticCurveTo(120, 182, 96, 172);
  ctx.closePath();
  ctx.fill();

  // Jaw cast-shadow on neck
  ctx.fillStyle = mixHex(skinTone, '#1D0E08', 0.55, 0.52);
  ctx.beginPath();
  ctx.ellipse(120, 149, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  [-1, 1].forEach((side) => {
    const ex = 120 + side * 40;
    const ey = 104;
    ctx.fillStyle = mixHex(skinTone, '#2A120A', 0.24);
    ctx.beginPath();
    ctx.ellipse(ex, ey, 7, 13, side * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mixHex(skinTone, '#2A120A', 0.45);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = mixHex(skinTone, '#2A120A', 0.35);
    ctx.beginPath();
    ctx.arc(ex - side * 1, ey, 3.2, 0.4, Math.PI * 1.4);
    ctx.stroke();
  });

  // ------------------------------------------------------------------
  // 5. SCULPTED FACE WITH MULTI-TONE SKIN SHADING
  // ------------------------------------------------------------------
  traceFaceContour(ctx, faceShape);
  const faceGrad = ctx.createRadialGradient(104, 88, 12, 122, 108, 72);
  faceGrad.addColorStop(0, shadeHex(skinTone, 24));
  faceGrad.addColorStop(0.55, skinTone);
  faceGrad.addColorStop(1, mixHex(skinTone, '#2A140E', 0.38));
  ctx.fillStyle = faceGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Soft warm cheek flush
  [-1, 1].forEach((side) => {
    const blush = ctx.createRadialGradient(120 + side * 23, 114, 2, 120 + side * 23, 114, 18);
    blush.addColorStop(0, mixHex(skinTone, '#B91C1C', 0.25, 0.32));
    blush.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = blush;
    ctx.fillRect(70, 88, 100, 56);
  });

  // Subtle right-side ambient shadow & lower-left amber rim highlight
  const rimRight = ctx.createLinearGradient(132, 80, 164, 120);
  rimRight.addColorStop(0, 'rgba(0,0,0,0)');
  rimRight.addColorStop(1, 'rgba(15, 23, 42, 0.24)');
  ctx.fillStyle = rimRight;
  ctx.fillRect(72, 36, 98, 130);

  ctx.restore();

  // Crisp subtle face contour stroke
  traceFaceContour(ctx, faceShape);
  ctx.strokeStyle = mixHex(skinTone, '#1E0E08', 0.62, 0.72);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // ------------------------------------------------------------------
  // 6. EYES & EYEBROWS
  // ------------------------------------------------------------------
  drawEye(ctx, 102, 98, false, eyeStyle, eyeColor, skinTone);
  drawEye(ctx, 138, 98, true, eyeStyle, eyeColor, skinTone);

  // Eyebrows (8 styles)
  const browCol = shadeHex(hairColor, -12);
  const thick = browStyle === 1 || browStyle === 4 || browStyle === 7;
  ctx.strokeStyle = browCol;
  ctx.lineWidth = thick ? 4.2 : browStyle === 5 ? 2.0 : 3.0;
  ctx.lineCap = 'round';
  [-1, 1].forEach((side) => {
    const bx = 120 + side * 18;
    const by = 85;
    ctx.beginPath();
    if (browStyle === 1 || browStyle === 4) {
      // Thick / Furrowed stern
      ctx.moveTo(bx - side * 10, by + 2);
      ctx.quadraticCurveTo(bx, by - 3, bx + side * 11, by - 1);
    } else if (browStyle === 2) {
      // Sharp angled
      ctx.moveTo(bx - side * 10, by + 1);
      ctx.lineTo(bx + side * 2, by - 5);
      ctx.lineTo(bx + side * 11, by - 1);
    } else if (browStyle === 3 && side === 1) {
      // Raised skeptic
      ctx.moveTo(bx - 10, by - 2);
      ctx.quadraticCurveTo(bx, by - 8, bx + 11, by - 2);
    } else {
      ctx.moveTo(bx - side * 10, by);
      ctx.quadraticCurveTo(bx, by - 4, bx + side * 11, by + 1);
    }
    ctx.stroke();
  });
  // Notched eyebrow scar (browStyle === 6)
  if (browStyle === 6) {
    ctx.fillStyle = skinTone;
    ctx.fillRect(97, 81, 3, 8);
  }

  // ------------------------------------------------------------------
  // 7. SHADED NOSE (8 styles)
  // ------------------------------------------------------------------
  const ns = ((noseStyle % 8) + 8) % 8;
  ctx.save();
  const noseShadow = mixHex(skinTone, '#2A120A', 0.55, 0.72);
  const noseHi = shadeHex(skinTone, 34, 0.55);

  // Bridge highlight
  ctx.strokeStyle = noseHi;
  ctx.lineWidth = ns === 2 || ns === 6 ? 3.2 : 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(119.5, 96);
  if (ns === 1) {
    ctx.lineTo(122, 108);
    ctx.lineTo(118.5, 118);
  } else if (ns === 3) {
    ctx.quadraticCurveTo(124, 108, 120, 120);
  } else {
    ctx.lineTo(119.5, 117);
  }
  ctx.stroke();

  // Nose tip + nostrils shadow
  ctx.strokeStyle = noseShadow;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  if (ns === 2 || ns === 6) {
    // Broad / bulbous
    ctx.moveTo(111, 118);
    ctx.quadraticCurveTo(120, 124, 129, 118);
  } else if (ns === 4) {
    // Button snub
    ctx.moveTo(115, 116);
    ctx.quadraticCurveTo(120, 119, 125, 116);
  } else {
    ctx.moveTo(114, 118);
    ctx.quadraticCurveTo(120, 122, 126, 118);
  }
  ctx.stroke();
  ctx.restore();

  // ------------------------------------------------------------------
  // 8. MOUTH & EXPRESSION (10 styles)
  // ------------------------------------------------------------------
  const ms = ((mouthStyle % 10) + 10) % 10;
  const lipShade = mixHex(skinTone, '#7F1D1D', 0.38);
  const lipLine = mixHex(skinTone, '#2B0F0E', 0.72);

  // Subtle lower lip volume highlight
  ctx.fillStyle = mixHex(skinTone, '#B91C1C', 0.22, 0.48);
  ctx.beginPath();
  ctx.ellipse(120, 134.5, 9, 3.2, 0, 0, Math.PI);
  ctx.fill();

  if (ms === 5 || ms === 8) {
    // Tooth Grin / Battle Snarl
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    if (ms === 5) {
      ctx.moveTo(106, 130);
      ctx.quadraticCurveTo(120, 141, 134, 130);
      ctx.quadraticCurveTo(120, 132, 106, 130);
    } else {
      ctx.moveTo(107, 133);
      ctx.quadraticCurveTo(120, 127, 133, 134);
      ctx.lineTo(131, 137);
      ctx.quadraticCurveTo(120, 132, 109, 137);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = lipLine;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else {
    ctx.strokeStyle = ms === 9 ? lipShade : lipLine;
    ctx.lineWidth = ms === 9 ? 2.6 : 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (ms === 1) {
      // Slight Smirk
      ctx.moveTo(108, 133);
      ctx.quadraticCurveTo(122, 135, 133, 129);
    } else if (ms === 2) {
      // Warm Smile
      ctx.moveTo(106, 130);
      ctx.quadraticCurveTo(120, 139, 134, 130);
    } else if (ms === 3 || ms === 4) {
      // Grim Line / Frown
      ctx.moveTo(108, 135);
      ctx.quadraticCurveTo(120, 130, 132, 135);
    } else if (ms === 7) {
      // Whistling lip
      ctx.arc(120, 133, 3.2, 0, Math.PI * 2);
    } else {
      ctx.moveTo(108, 132);
      ctx.quadraticCurveTo(120, 134, 132, 132);
    }
    ctx.stroke();
  }

  // ------------------------------------------------------------------
  // 9. SCULPTED BEARDS & FACIAL HAIR (10 styles)
  // ------------------------------------------------------------------
  if (beardStyle > 0) {
    const bGrad = ctx.createLinearGradient(88, 114, 152, 184);
    bGrad.addColorStop(0, shadeHex(hairColor, 14));
    bGrad.addColorStop(0.5, hairColor);
    bGrad.addColorStop(1, shadeHex(hairColor, -42));
    ctx.fillStyle = bGrad;

    if (beardStyle === 1) {
      // Heavy Stubble
      ctx.fillStyle = shadeHex(hairColor, -15, 0.28);
      ctx.beginPath();
      ctx.moveTo(83, 112);
      ctx.bezierCurveTo(86, 148, 102, 157, 120, 157);
      ctx.bezierCurveTo(138, 157, 154, 148, 157, 112);
      ctx.lineTo(148, 126);
      ctx.lineTo(134, 130);
      ctx.lineTo(106, 130);
      ctx.lineTo(92, 126);
      ctx.closePath();
      ctx.fill();
    } else if (beardStyle === 2 || beardStyle === 9) {
      // Goatee / Soul patch
      ctx.beginPath();
      ctx.moveTo(108, 138);
      ctx.lineTo(132, 138);
      ctx.lineTo(120, beardStyle === 2 ? 168 : 154);
      ctx.closePath();
      ctx.fill();
    } else if (beardStyle === 3 || beardStyle === 4 || beardStyle === 7) {
      // Full Lumberjack / Forked Viking / Long Braided Beard
      ctx.beginPath();
      ctx.moveTo(82, 112);
      if (beardStyle === 4) {
        ctx.bezierCurveTo(80, 152, 92, 182, 108, 190);
        ctx.lineTo(120, 168);
        ctx.lineTo(132, 190);
        ctx.bezierCurveTo(148, 182, 160, 152, 158, 112);
      } else if (beardStyle === 7) {
        ctx.bezierCurveTo(82, 148, 96, 174, 110, 198);
        ctx.lineTo(130, 198);
        ctx.bezierCurveTo(144, 174, 158, 148, 158, 112);
      } else {
        ctx.bezierCurveTo(80, 150, 94, 178, 120, 180);
        ctx.bezierCurveTo(146, 178, 160, 150, 158, 112);
      }
      ctx.lineTo(146, 124);
      ctx.quadraticCurveTo(120, 126, 94, 124);
      ctx.closePath();
      ctx.fill();
      // Mouth gap
      ctx.fillStyle = skinTone;
      ctx.beginPath();
      ctx.ellipse(120, 132, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lipLine;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(110, 132);
      ctx.lineTo(130, 132);
      ctx.stroke();

      // Beard strand texture + Viking gold clasps
      ctx.strokeStyle = shadeHex(hairColor, 26, 0.32);
      ctx.lineWidth = 1.3;
      for (let bx = 94; bx <= 146; bx += 7) {
        ctx.beginPath();
        ctx.moveTo(bx, 138);
        ctx.lineTo(bx + (bx < 120 ? 3 : -3), 172);
        ctx.stroke();
      }
      if (beardStyle === 4 || beardStyle === 7) {
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(104, 174, 9, 5);
        ctx.fillRect(127, 174, 9, 5);
      }
    } else if (beardStyle === 6) {
      // Mutton Chops
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(120 + side * 38, 102);
        ctx.lineTo(120 + side * 38, 146);
        ctx.lineTo(120 + side * 18, 146);
        ctx.lineTo(120 + side * 26, 118);
        ctx.closePath();
        ctx.fill();
      });
    }

    // Mustache for styles 3,4,5,7,8,9
    if (beardStyle === 3 || beardStyle === 4 || beardStyle === 5 || beardStyle === 7 || beardStyle === 8 || beardStyle === 9) {
      ctx.fillStyle = shadeHex(hairColor, 8);
      ctx.beginPath();
      ctx.moveTo(120, 124);
      ctx.quadraticCurveTo(106, 120, 96, beardStyle === 8 ? 136 : 131);
      ctx.quadraticCurveTo(108, 131, 120, 129);
      ctx.quadraticCurveTo(132, 131, 144, beardStyle === 8 ? 136 : 131);
      ctx.quadraticCurveTo(134, 120, 120, 124);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ------------------------------------------------------------------
  // 10. SCARS, MARKS & EYEWEAR (10 styles)
  // ------------------------------------------------------------------
  if (scarOrMark === 1) {
    // Cheek Slash Scar
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(135, 106);
    ctx.lineTo(148, 130);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,200,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(136.5, 106);
    ctx.lineTo(149.5, 130);
    ctx.stroke();
  } else if (scarOrMark === 2) {
    // Eye-Bridge Scar
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(95, 76);
    ctx.lineTo(109, 118);
    ctx.stroke();
  } else if (scarOrMark === 3) {
    // Soot Smudge
    const smudge = ctx.createRadialGradient(94, 116, 2, 94, 116, 15);
    smudge.addColorStop(0, 'rgba(24,20,18,0.58)');
    smudge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = smudge;
    ctx.fillRect(76, 98, 36, 36);
  } else if (scarOrMark === 4) {
    // Arcane Cheek Rune
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(90, 114);
    ctx.lineTo(96, 108);
    ctx.lineTo(96, 122);
    ctx.moveTo(90, 118);
    ctx.lineTo(100, 114);
    ctx.stroke();
  } else if (scarOrMark === 5) {
    // Brass Monocle
    ctx.fillStyle = 'rgba(56,189,248,0.16)';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(138, 98, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(150.5, 100);
    ctx.quadraticCurveTo(158, 124, 150, 152);
    ctx.stroke();
  } else if (scarOrMark === 6) {
    // Round Spectacles
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.2;
    [102, 138].forEach((gx) => {
      ctx.fillStyle = 'rgba(186,230,253,0.14)';
      ctx.beginPath();
      ctx.arc(gx, 98, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(114, 97);
    ctx.lineTo(126, 97);
    ctx.stroke();
  } else if (scarOrMark === 7) {
    // Nose Bandage
    ctx.save();
    ctx.translate(120, 109);
    ctx.rotate(-0.14);
    ctx.fillStyle = '#E7D7B9';
    ctx.strokeStyle = '#785B3C';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-10, -4, 20, 8);
    ctx.strokeRect(-10, -4, 20, 8);
    ctx.restore();
  } else if (scarOrMark === 8) {
    // Forehead Ember Brand
    const brand = ctx.createRadialGradient(120, 68, 1, 120, 68, 10);
    brand.addColorStop(0, '#FDBA74');
    brand.addColorStop(0.5, '#EA580C');
    brand.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = brand;
    ctx.beginPath();
    ctx.arc(120, 68, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (scarOrMark === 9) {
    // Crimson War Paint Stripes
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(85, 108);
    ctx.lineTo(97, 111);
    ctx.moveTo(155, 108);
    ctx.lineTo(143, 111);
    ctx.stroke();
  }

  // ------------------------------------------------------------------
  // 11. FRONT HAIR (14 styles)
  // ------------------------------------------------------------------
  const fullHelmetCoversHair = hatOrHelm === 5 || hatOrHelm === 7 || hatOrHelm === 3 || hatOrHelm === 6;
  if (hairStyle > 0 && !fullHelmetCoversHair) {
    const fGrad = ctx.createLinearGradient(80, 34, 160, 86);
    fGrad.addColorStop(0, shadeHex(hairColor, 26));
    fGrad.addColorStop(0.5, hairColor);
    fGrad.addColorStop(1, shadeHex(hairColor, -34));
    ctx.fillStyle = fGrad;

    ctx.beginPath();
    if (hairStyle === 12) {
      // Receding crown (temples only)
      ctx.moveTo(78, 92);
      ctx.quadraticCurveTo(78, 56, 94, 54);
      ctx.quadraticCurveTo(88, 72, 85, 92);
      ctx.moveTo(162, 92);
      ctx.quadraticCurveTo(162, 56, 146, 54);
      ctx.quadraticCurveTo(152, 72, 155, 92);
    } else if (hairStyle === 5 || hairStyle === 8 || hairStyle === 13) {
      // Messy Forge Mop / Wild Mane / Curly
      ctx.moveTo(78, 86);
      ctx.bezierCurveTo(76, 36, 164, 36, 162, 86);
      ctx.lineTo(150, 68);
      ctx.lineTo(138, 78);
      ctx.lineTo(124, 62);
      ctx.lineTo(110, 77);
      ctx.lineTo(96, 65);
      ctx.lineTo(84, 78);
    } else if (hairStyle === 7 || hairStyle === 2) {
      // Side-Parted / Swept Back
      ctx.moveTo(78, 86);
      ctx.bezierCurveTo(80, 34, 162, 34, 162, 86);
      ctx.quadraticCurveTo(136, 56, 108, 66);
      ctx.quadraticCurveTo(90, 68, 78, 86);
    } else {
      ctx.moveTo(78, 86);
      ctx.bezierCurveTo(78, 34, 162, 34, 162, 86);
      ctx.quadraticCurveTo(142, 60, 120, 62);
      ctx.quadraticCurveTo(98, 60, 78, 86);
    }
    ctx.closePath();
    ctx.fill();

    // Topknot Bun
    if (hairStyle === 6 && hatOrHelm === 0) {
      ctx.beginPath();
      ctx.arc(120, 34, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(110, 44);
      ctx.lineTo(130, 44);
      ctx.stroke();
    }

    // Hair sheen arc
    ctx.strokeStyle = shadeHex(hairColor, 48, 0.35);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(94, 52);
    ctx.quadraticCurveTo(120, 43, 146, 52);
    ctx.stroke();
  }

  // ------------------------------------------------------------------
  // 12. HEADWEAR / HATS / HELMS (12 styles)
  // ------------------------------------------------------------------
  if (hatOrHelm === 1 || hatOrHelm === 10) {
    // Woolen Miner Cap / Fur Trapper Hat
    const col = hatOrHelm === 10 ? '#6B4226' : '#57534E';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(76, 74);
    ctx.bezierCurveTo(76, 28, 164, 28, 164, 74);
    ctx.quadraticCurveTo(120, 62, 76, 74);
    ctx.closePath();
    ctx.fill();
    if (hatOrHelm === 10) {
      ctx.fillStyle = '#451A03';
      ctx.fillRect(72, 64, 14, 38);
      ctx.fillRect(154, 64, 14, 38);
    }
  } else if (hatOrHelm === 2) {
    // Miner Candle Helmet
    const hg = ctx.createLinearGradient(76, 30, 164, 74);
    hg.addColorStop(0, '#94A3B8');
    hg.addColorStop(1, '#334155');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(74, 72);
    ctx.bezierCurveTo(74, 26, 166, 26, 166, 72);
    ctx.closePath();
    ctx.fill();
    // Lit candle & amber glow
    ctx.fillStyle = '#E7D7B9';
    ctx.fillRect(115, 22, 10, 16);
    const fl = ctx.createRadialGradient(120, 18, 1, 120, 18, 16);
    fl.addColorStop(0, '#FEF08A');
    fl.addColorStop(0.5, '#F97316');
    fl.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fl;
    ctx.beginPath();
    ctx.arc(120, 18, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatOrHelm === 3 || hatOrHelm === 6) {
    // Rogue Cloth Hood / Arcanist Hood
    const hc = hatOrHelm === 6 ? '#3B0764' : '#1F2937';
    ctx.fillStyle = hc;
    ctx.beginPath();
    ctx.moveTo(64, 114);
    ctx.bezierCurveTo(62, 22, 178, 22, 176, 114);
    ctx.lineTo(156, 74);
    ctx.quadraticCurveTo(120, 52, 84, 74);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hatOrHelm === 6 ? '#F59E0B' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (hatOrHelm === 4) {
    // Feathered Merchant Hat
    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.ellipse(120, 62, 58, 12, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.moveTo(86, 58);
    ctx.lineTo(94, 28);
    ctx.lineTo(146, 28);
    ctx.lineTo(154, 58);
    ctx.closePath();
    ctx.fill();
    // Plume
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(142, 42);
    ctx.quadraticCurveTo(170, 22, 184, 38);
    ctx.stroke();
  } else if (hatOrHelm === 5 || hatOrHelm === 7) {
    // Iron Kettle Helm / Vanguard Barbute
    const hg = ctx.createLinearGradient(72, 24, 168, 92);
    hg.addColorStop(0, '#E2E8F0');
    hg.addColorStop(0.5, '#64748B');
    hg.addColorStop(1, '#1E293B');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(74, 78);
    ctx.bezierCurveTo(74, 24, 166, 24, 166, 78);
    if (hatOrHelm === 5) {
      ctx.lineTo(178, 84);
      ctx.lineTo(62, 84);
    } else {
      // Barbute cheek guards
      ctx.lineTo(166, 138);
      ctx.lineTo(136, 138);
      ctx.lineTo(136, 94);
      ctx.lineTo(124, 94);
      ctx.lineTo(124, 82);
      ctx.lineTo(116, 82);
      ctx.lineTo(116, 94);
      ctx.lineTo(104, 94);
      ctx.lineTo(104, 138);
      ctx.lineTo(74, 138);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (hatOrHelm === 8) {
    // Leather Bandana
    ctx.fillStyle = '#7C2D12';
    ctx.beginPath();
    ctx.moveTo(78, 72);
    ctx.quadraticCurveTo(120, 48, 162, 72);
    ctx.lineTo(160, 82);
    ctx.quadraticCurveTo(120, 64, 80, 82);
    ctx.closePath();
    ctx.fill();
  } else if (hatOrHelm === 9) {
    // Brass Goggles on Forehead
    ctx.fillStyle = '#451A03';
    ctx.fillRect(80, 58, 80, 12);
    [101, 139].forEach((gx) => {
      ctx.fillStyle = '#0EA5E9';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx, 64, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(gx - 3, 61, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (hatOrHelm === 11) {
    // Guild Circlet
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(82, 64);
    ctx.lineTo(102, 54);
    ctx.lineTo(120, 62);
    ctx.lineTo(138, 54);
    ctx.lineTo(158, 64);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(120, 62, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // ------------------------------------------------------------------
  // 13. FOREGROUND PROPS (Lantern, Ledger, Arcane Orb, Smith Hammer)
  // ------------------------------------------------------------------
  if (propItem === 2) {
    // Warm brass lantern glow bottom-right
    const lg = ctx.createRadialGradient(192, 198, 3, 192, 198, 28);
    lg.addColorStop(0, '#FEF08A');
    lg.addColorStop(0.5, 'rgba(249,115,22,0.45)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(160, 168, 68, 68);
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(182, 186, 20, 26);
  } else if (propItem === 3) {
    // Ledger Scroll
    ctx.save();
    ctx.translate(184, 196);
    ctx.rotate(0.22);
    ctx.fillStyle = '#E7D7B9';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-14, -22, 28, 44);
    ctx.strokeRect(-14, -22, 28, 44);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-8, -12, 16, 2.5);
    ctx.fillRect(-8, -4, 14, 2.5);
    ctx.fillRect(-8, 4, 16, 2.5);
    ctx.restore();
  } else if (propItem === 5) {
    // Floating Glowing Arcane Orb
    const og = ctx.createRadialGradient(188, 188, 2, 188, 188, 28);
    og.addColorStop(0, '#FFFFFF');
    og.addColorStop(0.35, '#38BDF8');
    og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(188, 188, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(188, 188, 18, 7, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (propItem === 6) {
    // Smith Hammer resting on shoulder
    ctx.save();
    ctx.translate(182, 178);
    ctx.rotate(0.35);
    ctx.fillStyle = '#7C4728';
    ctx.fillRect(-4, -8, 8, 56);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-16, -20, 32, 16);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-16, -20, 32, 16);
    ctx.restore();
  }

  ctx.restore(); // exit rounded card clip

  // ------------------------------------------------------------------
  // 14. SCULPTED BRONZE & OBSIDIAN PORTRAIT FRAME
  // ------------------------------------------------------------------
  roundRectPath(ctx, 4, 4, W - 8, H - 8, 22);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  roundRectPath(ctx, 8, 8, W - 16, H - 16, 18);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const dataUrl = canvas.toDataURL('image/png');
  PORTRAIT_CACHE.set(key, dataUrl);
  return dataUrl;
}

export function NpcPortraitSvg({
  traits,
  className = 'w-32 h-32',
  hideHelmets,
}: NpcPortraitSvgProps) {
  const { state } = useGameState();
  const effectiveHide = hideHelmets ?? state.hideNpcHelmets;
  const src = useMemo(
    () => paintPortraitDataUrl(traits, effectiveHide),
    [traits, effectiveHide]
  );

  return (
    <img
      src={src}
      alt="Procedural NPC Portrait"
      className={`rounded-xl object-cover select-none shrink-0 ${className}`}
      draggable={false}
    />
  );
}
