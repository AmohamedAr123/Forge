import { getMaterialVisualProfile, type MaterialVisualProfile } from '../data/materialVisuals';
import type {
  EquipmentTypeId,
  QualityClassId,
  ResolvedBlueprintRegions,
  SocketedGemEntry,
} from '../types/wiki';

/**
 * Optional future manifest mapping blueprint icon URLs to explicit 5-color RGBA mask URLs
 * (#FF0000 primary, #00FF00 secondary, #0000FF tertiary, #FFFF00 gem, #00FFFF rune).
 * Empty by default so zero nonexistent mask URLs are ever fetched (zero 404s).
 */
export const BLUEPRINT_MASK_URLS: Record<string, string> = {};

const MAX_WORK_DIM = 160;
const MAX_COMPOSITE_CACHE_ENTRIES = 320;

const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();
const geometryCache = new Map<string, BlueprintGeometryMap>();
const compositeResultCache = new Map<string, string>();

interface BlueprintGeometryMap {
  width: number;
  height: number;
  diagX: number;
  diagY: number;
  /** 0 = primary, 1 = secondary, 2 = tertiary, 3 = gem, 4 = rune */
  regionIds: Uint8Array;
  /** Cleaned grayscale luminance 0..255 */
  lums: Uint8Array;
  alphas: Uint8Array;
  edgeDists: Uint8Array;
}

function loadImageCached(url: string): Promise<HTMLImageElement> {
  const existing = imagePromiseCache.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => {
      imagePromiseCache.delete(url);
      reject(err);
    };
    img.src = url;
  });

  imagePromiseCache.set(url, promise);
  return promise;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r || 150, g || 150, b || 150];
  }
  if (clean.length !== 6) return [160, 170, 185];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [Number.isFinite(r) ? r : 160, Number.isFinite(g) ? g : 170, Number.isFinite(b) ? b : 185];
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function computeEdgeDistances(alphas: Uint8Array, w: number, h: number): Uint8Array {
  const dist = new Uint8Array(w * h);
  const INF = 250;
  for (let i = 0; i < w * h; i++) {
    dist[i] = alphas[i] > 24 ? INF : 0;
  }
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (dist[idx] === 0) continue;
      const m = Math.min(dist[idx - 1] + 1, dist[idx - w] + 1, dist[idx - w - 1] + 1);
      if (m < dist[idx]) dist[idx] = m;
    }
  }
  for (let y = h - 2; y >= 1; y--) {
    const row = y * w;
    for (let x = w - 2; x >= 1; x--) {
      const idx = row + x;
      if (dist[idx] === 0) continue;
      const m = Math.min(dist[idx + 1] + 1, dist[idx + w] + 1, dist[idx + w + 1] + 1);
      if (m < dist[idx]) dist[idx] = m;
    }
  }
  return dist;
}

function isDiagonalEquipment(typeId: EquipmentTypeId): boolean {
  return (
    typeId === 'daggers' ||
    typeId === 'shortswords' ||
    typeId === 'longswords' ||
    typeId === 'greatswords' ||
    typeId === 'axes' ||
    typeId === 'warhammers' ||
    typeId === 'spears' ||
    typeId === 'forge_hammers' ||
    typeId === 'pickaxes' ||
    typeId === 'staves'
  );
}

function isBladedSwordType(typeId: EquipmentTypeId): boolean {
  return (
    typeId === 'daggers' ||
    typeId === 'shortswords' ||
    typeId === 'longswords' ||
    typeId === 'greatswords'
  );
}

function isHaftedHeadType(typeId: EquipmentTypeId): boolean {
  return (
    typeId === 'axes' ||
    typeId === 'warhammers' ||
    typeId === 'forge_hammers' ||
    typeId === 'pickaxes' ||
    typeId === 'spears'
  );
}

function isArmorType(typeId: EquipmentTypeId): boolean {
  return (
    typeId === 'chestplates' ||
    typeId === 'light_armor' ||
    typeId === 'helmets' ||
    typeId === 'gauntlets' ||
    typeId === 'greaves' ||
    typeId === 'cloaks'
  );
}

function isJewelryType(typeId: EquipmentTypeId): boolean {
  return typeId === 'rings' || typeId === 'bracelets' || typeId === 'necklaces';
}

function analyzeBlueprintGeometry(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  typeId: EquipmentTypeId
): BlueprintGeometryMap {
  const n = w * h;
  const alphas = new Uint8Array(n);
  const lums = new Uint8Array(n);
  const regionIds = new Uint8Array(n);

  let sumX = 0;
  let sumY = 0;
  let count = 0;
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      let r = data[p];
      let g = data[p + 1];
      let b = data[p + 2];
      let a = data[p + 3];

      // Scrub green-screen chroma fringe while preserving clean outline ink
      const maxRB = Math.max(r, b);
      if (a > 0 && g > maxRB + 12) {
        const excess = g - maxRB;
        g = maxRB + Math.round(excess * 0.12);
        if (a < 130 && excess > 22) {
          a = Math.round(a * 0.45);
        }
      }

      alphas[i] = a;
      const lum = clamp255(0.299 * r + 0.587 * g + 0.114 * b);
      lums[i] = lum;

      if (a > 24) {
        sumX += x;
        sumY += y;
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const edgeDists = computeEdgeDistances(alphas, w, h);

  if (count === 0) {
    return { width: w, height: h, diagX: 0.707, diagY: -0.707, regionIds, lums, alphas, edgeDists };
  }

  const cx = sumX / count;
  const cy = sumY / count;
  const boxW = Math.max(1, maxX - minX);
  const boxH = Math.max(1, maxY - minY);

  // Covariance PCA for dominant orientation axis
  let covXX = 0;
  let covYY = 0;
  let covXY = 0;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const i = y * w + x;
      if (alphas[i] <= 24) continue;
      const dx = x - cx;
      const dy = y - cy;
      covXX += dx * dx;
      covYY += dy * dy;
      covXY += dx * dy;
    }
  }

  const trace = covXX + covYY;
  const det = covXX * covYY - covXY * covXY;
  const disc = Math.sqrt(Math.max(0, (trace * trace) / 4 - det));
  const lambda1 = trace / 2 + disc;

  let ax = 1;
  let ay = -1;
  if (Math.abs(covXY) > 1e-4) {
    ax = lambda1 - covYY;
    ay = covXY;
  } else if (covYY > covXX) {
    ax = 0;
    ay = 1;
  } else {
    ax = 1;
    ay = 0;
  }
  const axLen = Math.hypot(ax, ay) || 1;
  ax /= axLen;
  ay /= axLen;
  // Normalize baseline axis direction toward upper-right or up
  if (ax < -0.15 || (Math.abs(ax) <= 0.15 && ay > 0)) {
    ax = -ax;
    ay = -ay;
  }
  const px = -ay;
  const py = ax;

  if (isDiagonalEquipment(typeId)) {
    // Compute axial projection bounds
    let minS = Infinity;
    let maxS = -Infinity;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * w + x;
        if (alphas[i] <= 24) continue;
        const s = (x - cx) * ax + (y - cy) * ay;
        if (s < minS) minS = s;
        if (s > maxS) maxS = s;
      }
    }
    const spanS = Math.max(1, maxS - minS);

    const BINS = 24;
    const binMinP = new Float32Array(BINS).fill(Infinity);
    const binMaxP = new Float32Array(BINS).fill(-Infinity);
    const binCount = new Uint16Array(BINS);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * w + x;
        if (alphas[i] <= 24) continue;
        const s = (x - cx) * ax + (y - cy) * ay;
        const p = (x - cx) * px + (y - cy) * py;
        const t = Math.min(0.999, Math.max(0, (s - minS) / spanS));
        const b = Math.floor(t * BINS);
        if (p < binMinP[b]) binMinP[b] = p;
        if (p > binMaxP[b]) binMaxP[b] = p;
        binCount[b]++;
      }
    }

    const binWidth = new Float32Array(BINS);
    for (let b = 0; b < BINS; b++) {
      binWidth[b] = binCount[b] > 0 ? binMaxP[b] - binMinP[b] : 0;
    }

    let flipAxis = false;

    if (isBladedSwordType(typeId)) {
      // Score which side looks like the hilt (grip waist + crossguard peak near end)
      let lowGuardMax = 0;
      let lowGripMin = Infinity;
      for (let b = 2; b <= 9; b++) {
        if (binWidth[b] > lowGuardMax) lowGuardMax = binWidth[b];
        if (b >= 1 && b <= 5 && binWidth[b] > 0 && binWidth[b] < lowGripMin) {
          lowGripMin = binWidth[b];
        }
      }
      let highGuardMax = 0;
      let highGripMin = Infinity;
      for (let b = 14; b <= 21; b++) {
        if (binWidth[b] > highGuardMax) highGuardMax = binWidth[b];
        if (b >= 18 && b <= 22 && binWidth[b] > 0 && binWidth[b] < highGripMin) {
          highGripMin = binWidth[b];
        }
      }
      const lowRatio = lowGuardMax / Math.max(1, lowGripMin === Infinity ? lowGuardMax : lowGripMin);
      const highRatio =
        highGuardMax / Math.max(1, highGripMin === Infinity ? highGuardMax : highGripMin);
      const lowTip = binWidth[0] + binWidth[1];
      const highTip = binWidth[BINS - 1] + binWidth[BINS - 2];
      // If high end has a stronger guard/grip contrast or low end is sharper blade tip, flip
      if (highRatio > lowRatio * 1.12 || (highTip > lowTip * 1.4 && highGuardMax > lowGuardMax)) {
        flipAxis = true;
      }
    } else {
      // Hafted tools/weapons & staves: head end has larger perpendicular width than shaft end
      let lowMax = 0;
      let highMax = 0;
      for (let b = 0; b < 9; b++) {
        if (binWidth[b] > lowMax) lowMax = binWidth[b];
      }
      for (let b = 15; b < BINS; b++) {
        if (binWidth[b] > highMax) highMax = binWidth[b];
      }
      if (lowMax > highMax * 1.15) {
        flipAxis = true;
      }
    }

    const dirX = flipAxis ? -ax : ax;
    const dirY = flipAxis ? -ay : ay;

    // Recompute minS/maxS & median shaft width in oriented direction
    minS = Infinity;
    maxS = -Infinity;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * w + x;
        if (alphas[i] <= 24) continue;
        const s = (x - cx) * dirX + (y - cy) * dirY;
        if (s < minS) minS = s;
        if (s > maxS) maxS = s;
      }
    }
    const oSpanS = Math.max(1, maxS - minS);

    const oBinWidth = new Float32Array(BINS);
    const oBinMinP = new Float32Array(BINS).fill(Infinity);
    const oBinMaxP = new Float32Array(BINS).fill(-Infinity);
    const oBinCount = new Uint16Array(BINS);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * w + x;
        if (alphas[i] <= 24) continue;
        const s = (x - cx) * dirX + (y - cy) * dirY;
        const p = (x - cx) * -dirY + (y - cy) * dirX;
        const t = Math.min(0.999, Math.max(0, (s - minS) / oSpanS));
        const b = Math.floor(t * BINS);
        if (p < oBinMinP[b]) oBinMinP[b] = p;
        if (p > oBinMaxP[b]) oBinMaxP[b] = p;
        oBinCount[b]++;
      }
    }
    for (let b = 0; b < BINS; b++) {
      oBinWidth[b] = oBinCount[b] > 0 ? oBinMaxP[b] - oBinMinP[b] : 0;
    }

    // Locate crossguard peak for swords/daggers or shaft thickness for hafted tools
    let guardPeakT = 0.27;
    if (isBladedSwordType(typeId)) {
      let bestGuardBin = 6;
      let bestW = 0;
      for (let b = 4; b <= 10; b++) {
        if (oBinWidth[b] > bestW) {
          bestW = oBinWidth[b];
          bestGuardBin = b;
        }
      }
      guardPeakT = (bestGuardBin + 0.5) / BINS;
    }

    const midWidths = Array.from(oBinWidth.slice(4, 12)).filter((v) => v > 0).sort((a, b) => a - b);
    const shaftWidth = midWidths.length > 0 ? midWidths[Math.floor(midWidths.length / 2)] : oSpanS * 0.12;
    const maxWeaponWidth = Math.max(...oBinWidth, shaftWidth);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * w + x;
        if (alphas[i] <= 10) continue;
        const s = (x - cx) * dirX + (y - cy) * dirY;
        const p = (x - cx) * -dirY + (y - cy) * dirX;
        const t = Math.min(1, Math.max(0, (s - minS) / oSpanS));
        const lum = lums[i] / 255;

        if (isBladedSwordType(typeId)) {
          const gStart = Math.max(0.14, guardPeakT - 0.055);
          const gEnd = Math.min(0.42, guardPeakT + 0.055);
          if (t < 0.085) {
            regionIds[i] = 1; // pommel (secondary)
          } else if (t < gStart) {
            regionIds[i] = Math.abs(p) > shaftWidth * 0.68 ? 1 : 2; // grip (tertiary)
          } else if (t <= gEnd) {
            if (Math.abs(p) < Math.max(2.5, maxWeaponWidth * 0.09) && lum > 0.58) {
              regionIds[i] = 3; // guard gem
            } else {
              regionIds[i] = 1; // crossguard (secondary)
            }
          } else {
            if (t < gEnd + 0.18 && Math.abs(p) < Math.max(2, shaftWidth * 0.22) && lum > 0.78) {
              regionIds[i] = 4; // fuller/rune glint
            } else {
              regionIds[i] = 0; // blade (primary)
            }
          }
        } else if (isHaftedHeadType(typeId)) {
          if (t < 0.075) {
            regionIds[i] = 1; // butt cap (secondary)
          } else if (t < 0.58) {
            regionIds[i] = Math.abs(p) > shaftWidth * 0.85 ? 0 : 2; // shaft (tertiary)
          } else if (t <= 0.76 && Math.abs(p) <= shaftWidth * 0.72) {
            regionIds[i] = 1; // socket collar (secondary)
          } else {
            // Head region: check subtle rune/gem highlight on upper head center
            if (t > 0.68 && t < 0.88 && Math.abs(p) < shaftWidth * 0.35 && lum > 0.82) {
              regionIds[i] = 4;
            } else {
              regionIds[i] = 0; // weapon/tool head (primary)
            }
          }
        } else {
          // Staves: shaft is primary (wood), head cradle is secondary, center orb is gem
          if (t < 0.07) {
            regionIds[i] = 1; // butt ferrule (secondary)
          } else if (t < 0.68) {
            if (t > 0.38 && t < 0.52) {
              regionIds[i] = 2; // hand grip wrap (tertiary)
            } else {
              regionIds[i] = 0; // staff shaft (primary wood)
            }
          } else {
            const absP = Math.abs(p);
            if (t > 0.76 && t < 0.94 && absP < maxWeaponWidth * 0.22 && lum > 0.5) {
              regionIds[i] = 3; // focus gem / core
            } else if (lum > 0.85 && t > 0.74) {
              regionIds[i] = 4; // arcane highlight
            } else {
              regionIds[i] = 1; // staff head cradle (secondary)
            }
          }
        }
      }
    }

    return {
      width: w,
      height: h,
      diagX: dirX,
      diagY: dirY,
      regionIds,
      lums,
      alphas,
      edgeDists,
    };
  }

  // Non-diagonal categories
  const halfW = Math.max(1, boxW / 2);
  const halfH = Math.max(1, boxH / 2);
  const boxCx = (minX + maxX) / 2;
  const boxCy = (minY + maxY) / 2;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const i = y * w + x;
      if (alphas[i] <= 10) continue;
      const nx = (x - boxCx) / halfW; // -1..1
      const ny = (y - boxCy) / halfH; // -1..1
      const rNorm = Math.hypot(nx, ny);
      const lum = lums[i] / 255;
      const eDist = edgeDists[i];

      if (typeId === 'shields') {
        if (rNorm < 0.12 && lum > 0.62) {
          regionIds[i] = 3; // center crest gem
        } else if (rNorm < 0.25) {
          regionIds[i] = 1; // shield boss (secondary)
        } else if (eDist <= 5 || rNorm > 0.82) {
          regionIds[i] = lum < 0.34 ? 2 : 1; // rim (secondary) & rivets/straps (tertiary)
        } else if (lum > 0.82 && rNorm < 0.62) {
          regionIds[i] = 4; // heraldic rune trim
        } else {
          regionIds[i] = 0; // shield face (primary)
        }
      } else if (typeId === 'orbs') {
        if (rNorm < 0.42) {
          if (lum > 0.84 && rNorm < 0.32) {
            regionIds[i] = 4; // glowing core scripts
          } else {
            regionIds[i] = 0; // orb core (primary)
          }
        } else if (lum < 0.32 && rNorm >= 0.45) {
          regionIds[i] = 2; // dark inner cradle struts (tertiary)
        } else {
          regionIds[i] = 1; // astrolabe gimbal rings (secondary)
        }
      } else if (typeId === 'bows') {
        // Vertical / diagonal bow: center grip is tertiary, tips & riser secondary, thin straight chord bowstring tertiary
        const inCenterGrip = Math.abs(ny) < 0.14 && Math.abs(nx) < 0.32;
        const nearTips = Math.abs(ny) > 0.82;
        const thinLine = eDist <= 2 && Math.abs(ny) < 0.78 && Math.abs(nx) < 0.28;
        if (inCenterGrip || thinLine) {
          regionIds[i] = 2; // grip & bowstring
        } else if (nearTips || (eDist <= 2 && Math.abs(ny) < 0.22)) {
          regionIds[i] = 1; // horn nocks & riser trim
        } else if (lum > 0.84 && Math.abs(ny) > 0.3 && Math.abs(ny) < 0.65) {
          regionIds[i] = 4; // rune etch along limbs
        } else {
          regionIds[i] = 0; // main bow limbs
        }
      } else if (typeId === 'crossbows') {
        // Horizontal/diagonal prod limbs vs central stock
        const onProdArms = ny < -0.1 && Math.abs(nx) > 0.28;
        const onStringOrTrigger = (Math.abs(nx) < 0.18 && ny > 0.32) || (eDist <= 2 && Math.abs(ny) < 0.25 && Math.abs(nx) > 0.22);
        if (onStringOrTrigger) {
          regionIds[i] = 2;
        } else if (onProdArms || eDist <= 3) {
          regionIds[i] = 1;
        } else {
          regionIds[i] = 0;
        }
      } else if (isArmorType(typeId)) {
        if (Math.abs(nx) < 0.16 && ny > -0.35 && ny < 0.08 && lum > 0.74 && eDist > 4) {
          regionIds[i] = 3; // chest/helm center jewel
        } else if (eDist <= 4 || (lum > 0.78 && eDist <= 7)) {
          regionIds[i] = 1; // metal/leather trim, pauldrons, visor rim
        } else if (lum < 0.34 && eDist > 2) {
          regionIds[i] = 2; // dark straps, belts, inner liner
        } else if (lum > 0.84 && eDist > 6) {
          regionIds[i] = 4; // runic trim highlight
        } else {
          regionIds[i] = 0; // main armor plate / leather / cloak
        }
      } else if (isJewelryType(typeId)) {
        if (typeId === 'rings') {
          if (ny < -0.14 && Math.abs(nx) < 0.3 && eDist >= 3 && lum > 0.42) {
            regionIds[i] = 3; // ring crown gem
          } else if (eDist <= 2 || (ny < -0.05 && Math.abs(nx) < 0.38 && lum > 0.72)) {
            regionIds[i] = 1; // bezel prongs & filigree
          } else if (lum > 0.84) {
            regionIds[i] = 4; // inner rune shimmer
          } else {
            regionIds[i] = 0; // main ring band
          }
        } else {
          // bracelets & necklaces
          if (rNorm < 0.32 && eDist >= 3 && lum > 0.44) {
            regionIds[i] = 3; // centerpiece stone
          } else if (typeId === 'necklaces' && ny < -0.25) {
            regionIds[i] = eDist <= 2 ? 1 : 2; // upper necklace chain & clasp
          } else if (eDist <= 3) {
            regionIds[i] = 1; // metal bezel / cuff trim
          } else if (lum > 0.84) {
            regionIds[i] = 4;
          } else {
            regionIds[i] = 0;
          }
        }
      } else {
        regionIds[i] = 0;
      }
    }
  }

  return {
    width: w,
    height: h,
    diagX: ax,
    diagY: ay,
    regionIds,
    lums,
    alphas,
    edgeDists,
  };
}

async function resolveGeometryForIcon(
  iconUrl: string,
  img: HTMLImageElement,
  w: number,
  h: number,
  typeId: EquipmentTypeId
): Promise<BlueprintGeometryMap> {
  const cacheKey = `${iconUrl}::${w}x${h}::${typeId}`;
  const cached = geometryCache.get(cacheKey);
  if (cached) return cached;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      width: w,
      height: h,
      diagX: 0.707,
      diagY: -0.707,
      regionIds: new Uint8Array(w * h),
      lums: new Uint8Array(w * h).fill(180),
      alphas: new Uint8Array(w * h),
      edgeDists: new Uint8Array(w * h),
    };
  }

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const geom = analyzeBlueprintGeometry(imgData.data, w, h, typeId);

  // If an explicit 5-color RGBA mask URL is registered, override regionIds pixel-by-pixel
  const maskUrl = BLUEPRINT_MASK_URLS[iconUrl];
  if (maskUrl) {
    try {
      const maskImg = await loadImageCached(maskUrl);
      const mCanvas = document.createElement('canvas');
      mCanvas.width = w;
      mCanvas.height = h;
      const mCtx = mCanvas.getContext('2d', { willReadFrequently: true });
      if (mCtx) {
        mCtx.drawImage(maskImg, 0, 0, w, h);
        const mData = mCtx.getImageData(0, 0, w, h).data;
        for (let i = 0; i < w * h; i++) {
          const p = i * 4;
          if (mData[p + 3] < 40) continue;
          const r = mData[p];
          const g = mData[p + 1];
          const b = mData[p + 2];
          if (r > 180 && g > 180 && b < 100) geom.regionIds[i] = 3; // #FFFF00 gem
          else if (r < 100 && g > 180 && b > 180) geom.regionIds[i] = 4; // #00FFFF rune
          else if (r >= g && r >= b) geom.regionIds[i] = 0; // #FF0000 primary
          else if (g >= r && g >= b) geom.regionIds[i] = 1; // #00FF00 secondary
          else geom.regionIds[i] = 2; // #0000FF tertiary
        }
      }
    } catch {
      // Mask optional; continue with spatial geometry
    }
  }

  geometryCache.set(cacheKey, geom);
  return geom;
}

function buildProfilesForRegions(regions: ResolvedBlueprintRegions): [
  MaterialVisualProfile,
  MaterialVisualProfile,
  MaterialVisualProfile,
  MaterialVisualProfile,
  MaterialVisualProfile,
] {
  const p0 = getMaterialVisualProfile(regions.primary.materialId, regions.primary.colorHex, 'primary');
  const p1 = getMaterialVisualProfile(
    regions.secondary.materialId,
    regions.secondary.colorHex,
    'secondary'
  );
  const p2 = getMaterialVisualProfile(
    regions.tertiary.materialId,
    regions.tertiary.colorHex,
    'tertiary'
  );
  const p3 = getMaterialVisualProfile(regions.gem.materialId, regions.gem.colorHex, 'gem');
  const p4 = regions.rune
    ? getMaterialVisualProfile(regions.rune.materialId, regions.rune.colorHex, 'rune')
    : p0;
  return [p0, p1, p2, p3, p4];
}

function sampleProceduralGrain(
  x: number,
  y: number,
  profile: MaterialVisualProfile,
  diagX: number,
  diagY: number
): number {
  const s = profile.uvScale;
  if (profile.metalness >= 0.65) {
    // Directional brushed metal grain
    const perp = x * -diagY + y * diagX;
    const wave = Math.sin(perp * 0.65 * s) * 0.035 + Math.cos((x + y) * 0.35 * s) * 0.015;
    return wave;
  }
  if (profile.roughness >= 0.65 && profile.alignToDiagonal) {
    // Longitudinal wood grain
    const perp = x * -diagY + y * diagX;
    const along = x * diagX + y * diagY;
    return Math.sin(perp * 1.1 * s + Math.sin(along * 0.14) * 1.4) * 0.065;
  }
  if (profile.roughness >= 0.55) {
    // Organic pebbled leather/hide grain
    const cell = Math.sin(x * 0.9 * s) * Math.cos(y * 0.9 * s);
    return cell * 0.055;
  }
  // Crystalline facet shimmer
  return Math.sin((x - y) * 0.55 * s) * 0.04;
}

export interface CompositeIconParams {
  iconUrl: string;
  typeId: EquipmentTypeId;
  regions: ResolvedBlueprintRegions;
  qualityClass?: QualityClassId;
  socketedGems?: SocketedGemEntry[];
}

export function buildCompositeCacheKey(params: CompositeIconParams): string {
  const { iconUrl, typeId, regions, qualityClass, socketedGems } = params;
  const gemKey =
    socketedGems && socketedGems.length > 0
      ? socketedGems.map((g) => `${g.gemId}:${g.level}`).join(',')
      : '';
  return [
    iconUrl,
    typeId,
    regions.primary.materialId ?? regions.primary.colorHex,
    regions.secondary.materialId ?? regions.secondary.colorHex,
    regions.tertiary.materialId ?? regions.tertiary.colorHex,
    regions.gem.materialId ?? regions.gem.colorHex,
    regions.rune ? regions.rune.materialId ?? regions.rune.colorHex : 'none',
    qualityClass ?? '',
    gemKey,
  ].join('|');
}

export function getCachedCompositeIcon(cacheKey: string): string | undefined {
  return compositeResultCache.get(cacheKey);
}

export async function compositeBlueprintIcon(params: CompositeIconParams): Promise<string> {
  const cacheKey = buildCompositeCacheKey(params);
  const hit = compositeResultCache.get(cacheKey);
  if (hit) return hit;

  const img = await loadImageCached(params.iconUrl);
  const srcW = img.naturalWidth || 128;
  const srcH = img.naturalHeight || 128;
  const scale = Math.min(1, MAX_WORK_DIM / Math.max(srcW, srcH));
  const w = Math.max(32, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));

  const geom = await resolveGeometryForIcon(params.iconUrl, img, w, h, params.typeId);
  const profiles = buildProfilesForRegions(params.regions);
  const rgbProfiles = profiles.map((p) => ({
    profile: p,
    base: hexToRgb(p.baseColor),
    emissive: p.emissiveColor ? hexToRgb(p.emissiveColor) : null,
  }));

  // Optional future seamless tileable textures
  const loadedTextures: (CanvasImageSource | null)[] = await Promise.all(
    profiles.map(async (p) => {
      if (!p.textureUrl) return null;
      try {
        return await loadImageCached(p.textureUrl);
      } catch {
        return null;
      }
    })
  );

  // Sample loaded textures into pixel buffers if any exist
  const texBuffers = loadedTextures.map((tex) => {
    if (!tex) return null;
    const tCan = document.createElement('canvas');
    tCan.width = w;
    tCan.height = h;
    const tCtx = tCan.getContext('2d', { willReadFrequently: true });
    if (!tCtx) return null;
    tCtx.drawImage(tex, 0, 0, w, h);
    return tCtx.getImageData(0, 0, w, h).data;
  });

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return params.iconUrl;

  const outImg = outCtx.createImageData(w, h);
  const out = outImg.data;
  const hasRune = Boolean(params.regions.rune);
  const isRuined = params.qualityClass === 'Ruined';

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      const a = geom.alphas[i];
      if (a === 0) {
        out[p + 3] = 0;
        continue;
      }

      let regIdx = geom.regionIds[i];
      if (regIdx === 4 && !hasRune) {
        regIdx = 0;
      }

      const entry = rgbProfiles[regIdx] ?? rgbProfiles[0];
      const prof = entry.profile;
      let [mr, mg, mb] = entry.base;

      // Optional texture overlay blend
      const texBuf = texBuffers[regIdx];
      if (texBuf) {
        mr = mr * 0.55 + (mr * (texBuf[p] / 255)) * 0.65;
        mg = mg * 0.55 + (mg * (texBuf[p + 1] / 255)) * 0.65;
        mb = mb * 0.55 + (mb * (texBuf[p + 2] / 255)) * 0.65;
      }

      const baseLum = geom.lums[i] / 255;
      const grain = sampleProceduralGrain(x, y, prof, geom.diagX, geom.diagY);
      const lum = Math.min(1, Math.max(0.03, baseLum + grain));

      let rOut: number;
      let gOut: number;
      let bOut: number;

      if (lum < 0.2) {
        // Preserve dark crisp outline & recessed ink hatching
        const inkFactor = lum * 1.45;
        rOut = mr * inkFactor * 0.55;
        gOut = mg * inkFactor * 0.55;
        bOut = mb * inkFactor * 0.55;
      } else {
        // Metallic vs matte vs crystalline lighting response
        const contrastPow = prof.metalness >= 0.7 ? 0.88 : 0.96;
        const shaded = Math.pow(lum, contrastPow);
        const shadeGain = prof.metalness >= 0.7 ? shaded * 1.18 : shaded * 1.05 + 0.04;

        rOut = mr * shadeGain;
        gOut = mg * shadeGain;
        bOut = mb * shadeGain;

        // Specular highlight lift on bright ridges/bevels
        if (lum > 0.72) {
          const hi = (lum - 0.72) / 0.28;
          const specStrength =
            prof.metalness >= 0.7
              ? hi * (0.48 - prof.roughness * 0.45)
              : prof.roughness < 0.25
              ? hi * 0.55 // faceted gem glint
              : hi * 0.16; // soft organic matte highlight
          const specTargetR = 248;
          const specTargetG = 246;
          const specTargetB = 242;
          rOut = rOut * (1 - specStrength) + specTargetR * specStrength;
          gOut = gOut * (1 - specStrength) + specTargetG * specStrength;
          bOut = bOut * (1 - specStrength) + specTargetB * specStrength;
        }
      }

      // Emissive arcane/thermal glow on ridges & cores
      if (entry.emissive && (prof.emissiveIntensity ?? 0) > 0 && lum > 0.34) {
        const emAmt = ((lum - 0.34) / 0.66) * (prof.emissiveIntensity ?? 0) * 0.85;
        rOut += entry.emissive[0] * emAmt;
        gOut += entry.emissive[1] * emAmt;
        bOut += entry.emissive[2] * emAmt;
      }

      // Desaturate slightly for Ruined/Slag items
      if (isRuined) {
        const avg = (rOut + gOut + bOut) / 3;
        rOut = rOut * 0.42 + avg * 0.58 * 0.82;
        gOut = gOut * 0.42 + avg * 0.58 * 0.78;
        bOut = bOut * 0.42 + avg * 0.58 * 0.74;
      }

      out[p] = clamp255(rOut);
      out[p + 1] = clamp255(gOut);
      out[p + 2] = clamp255(bOut);
      out[p + 3] = a;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const dataUrl = outCanvas.toDataURL('image/png');

  if (compositeResultCache.size >= MAX_COMPOSITE_CACHE_ENTRIES) {
    const oldestKey = compositeResultCache.keys().next().value;
    if (oldestKey) compositeResultCache.delete(oldestKey);
  }
  compositeResultCache.set(cacheKey, dataUrl);
  return dataUrl;
}
