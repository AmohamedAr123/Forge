import { useMemo } from 'react';

interface DictionaryIconProps {
  className?: string;
}

let CACHED_DICTIONARY_ICON = '';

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

function paintDictionaryIcon(): string {
  if (CACHED_DICTIONARY_ICON) return CACHED_DICTIONARY_ICON;
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Backdrop glow
  ctx.fillStyle = '#0B0F19';
  roundRectPath(ctx, 4, 4, size - 8, size - 8, 24);
  ctx.fill();

  const aura = ctx.createRadialGradient(80, 76, 6, 80, 80, 72);
  aura.addColorStop(0, 'rgba(245, 158, 11, 0.42)');
  aura.addColorStop(0.55, 'rgba(217, 119, 6, 0.14)');
  aura.addColorStop(1, 'rgba(11, 15, 25, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(80, 82);

  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 36, 48, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back Cover & Thick Parchment Page Block (2.5D Isometric Tome)
  ctx.fillStyle = '#451A03';
  ctx.beginPath();
  ctx.moveTo(-42, 10);
  ctx.lineTo(12, -26);
  ctx.lineTo(48, 2);
  ctx.lineTo(-6, 38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#090B10';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Parchment Stack
  const pageGrad = ctx.createLinearGradient(-42, 6, 48, 18);
  pageGrad.addColorStop(0, '#F5E6C8');
  pageGrad.addColorStop(0.5, '#D6C098');
  pageGrad.addColorStop(1, '#A68E64');
  ctx.fillStyle = pageGrad;
  ctx.beginPath();
  ctx.moveTo(-40, 2);
  ctx.lineTo(-6, 28);
  ctx.lineTo(44, -4);
  ctx.lineTo(44, 6);
  ctx.lineTo(-6, 36);
  ctx.lineTo(-40, 10);
  ctx.closePath();
  ctx.fill();

  // Top Leather Cover
  const covGrad = ctx.createLinearGradient(-38, -28, 36, 20);
  covGrad.addColorStop(0, '#9A3412');
  covGrad.addColorStop(0.45, '#7C2D12');
  covGrad.addColorStop(1, '#431407');
  ctx.fillStyle = covGrad;
  ctx.beginPath();
  ctx.moveTo(-44, -4);
  ctx.lineTo(10, -40);
  ctx.lineTo(48, -10);
  ctx.lineTo(-6, 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#090B10';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Spine rib highlights
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-42, -3);
  ctx.lineTo(10, -38);
  ctx.stroke();

  // Brass Corner Brackets
  ctx.fillStyle = '#FBBF24';
  const corners = [
    [10, -40],
    [48, -10],
    [-6, 26],
  ];
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Glowing Gold Anvil Crest on Book Cover
  ctx.save();
  ctx.translate(4, -7);
  ctx.rotate(-0.55);
  ctx.fillStyle = '#FDE047';
  ctx.shadowColor = '#F59E0B';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(14, -4);
  ctx.lineTo(20, -1);
  ctx.lineTo(8, 2);
  ctx.lineTo(10, 9);
  ctx.lineTo(-10, 9);
  ctx.lineTo(-8, 2);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Red/Gold Bookmark Ribbon hanging out
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(16, 12);
  ctx.lineTo(24, 7);
  ctx.lineTo(27, 29);
  ctx.lineTo(20, 24);
  ctx.lineTo(15, 31);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Frame rim
  roundRectPath(ctx, 4, 4, size - 8, size - 8, 24);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  CACHED_DICTIONARY_ICON = canvas.toDataURL('image/png');
  return CACHED_DICTIONARY_ICON;
}

export function DictionaryIcon({ className = 'w-7 h-7' }: DictionaryIconProps) {
  const src = useMemo(() => paintDictionaryIcon(), []);
  return (
    <img
      src={src}
      alt="Dictionary Tome"
      className={`rounded-md object-contain select-none shrink-0 ${className}`}
      draggable={false}
    />
  );
}
