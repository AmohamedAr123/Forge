import * as THREE from 'three';
import type { VaultGearItem } from '../context/GameStateContext';
import { ALL_BLUEPRINTS } from '../data/blueprints';
import { getBlueprintIconUrl } from '../data/iconManifest';
import type { Blueprint } from '../types/wiki';
import { resolveFallbackRegions } from '../utils/blueprintRegions';
import {
  buildCompositeCacheKey,
  compositeBlueprintIcon,
  getCachedCompositeIcon,
} from '../utils/gearCompositor';

const QUALITY_PREFIX_RE =
  /^(?:ruined|slag|common|uncommon|very\s+rare|rare|epic|unique|legendary|mysterious)\s+/i;

const BLUEPRINT_BY_ID: Record<string, Blueprint> = Object.fromEntries(
  ALL_BLUEPRINTS.map((bp) => [bp.id, bp])
);

function findBlueprintForGear(gear: VaultGearItem): Blueprint | undefined {
  if (gear.blueprintId && BLUEPRINT_BY_ID[gear.blueprintId]) {
    return BLUEPRINT_BY_ID[gear.blueprintId];
  }
  const clean = gear.name.trim().replace(QUALITY_PREFIX_RE, '').trim().toLowerCase();
  if (!clean) return undefined;
  return ALL_BLUEPRINTS.find(
    (bp) => bp.typeId === gear.typeId && bp.name.toLowerCase() === clean
  );
}

async function resolveGearIconUrl(gear: VaultGearItem): Promise<string> {
  const baseSrc = getBlueprintIconUrl(gear.typeId, gear.name, gear.silhouette);
  const blueprint = findBlueprintForGear(gear);
  const regions = resolveFallbackRegions({
    typeId: gear.typeId,
    blueprint,
    slotMaterialIds: gear.slotMaterialIds,
    slotColors: gear.slotColors,
  });
  if (!regions) return baseSrc;

  const key = buildCompositeCacheKey({
    iconUrl: baseSrc,
    typeId: gear.typeId,
    regions,
    qualityClass: gear.qualityClass,
    socketedGems: gear.socketedGems,
  });
  const cached = getCachedCompositeIcon(key);
  if (cached) return cached;

  try {
    return await compositeBlueprintIcon({
      iconUrl: baseSrc,
      typeId: gear.typeId,
      regions,
      qualityClass: gear.qualityClass,
      socketedGems: gear.socketedGems,
    });
  } catch {
    return baseSrc;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export interface ExtrudedBlueprintResult {
  mesh: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Generates a Minecraft-style 3D extruded item mesh directly from the gear's
 * composited colored blueprint PNG (front & back textured quads + extruded side walls).
 */
export async function buildExtrudedBlueprintMesh(
  gear: VaultGearItem
): Promise<ExtrudedBlueprintResult> {
  const iconSrc = await resolveGearIconUrl(gear);
  const img = await loadImage(iconSrc);

  const GRID = 64;
  const canvas = document.createElement('canvas');
  canvas.width = GRID;
  canvas.height = GRID;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D context for 3D item extrusion');
  }

  ctx.clearRect(0, 0, GRID, GRID);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(img, 0, 0, GRID, GRID);

  const imgData = ctx.getImageData(0, 0, GRID, GRID);
  const px = imgData.data;
  const solid = new Uint8Array(GRID * GRID);

  let minX = GRID;
  let maxX = -1;
  let minY = GRID;
  let maxY = -1;

  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const idx = y * GRID + x;
      const p = idx * 4;
      if (px[p + 3] >= 80) {
        px[p + 3] = 255;
        solid[idx] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      } else {
        px[p + 3] = 0;
        solid[idx] = 0;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  if (maxX < minX || maxY < minY) {
    minX = 16;
    maxX = 47;
    minY = 16;
    maxY = 47;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  const spanPx = Math.max(1, maxX - minX + 1, maxY - minY + 1);
  const scale = 0.62 / spanPx;
  const depth = 0.036;
  const hz = depth * 0.5;
  const cx = (minX + maxX + 1) * 0.5;
  const cy = (minY + maxY + 1) * 0.5;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    uv3: [number, number],
    shade: number
  ) => {
    const base = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...n, ...n, ...n, ...n);
    uvs.push(...uv0, ...uv1, ...uv2, ...uv3);
    colors.push(
      shade,
      shade,
      shade,
      shade,
      shade,
      shade,
      shade,
      shade,
      shade,
      shade,
      shade,
      shade
    );
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // Front & Back bounding quads (crisp textured pixel silhouette via alphaTest)
  const bx0 = (minX - cx) * scale;
  const bx1 = (maxX + 1 - cx) * scale;
  const byTop = (cy - minY) * scale;
  const byBot = (cy - (maxY + 1)) * scale;

  const bu0 = minX / GRID;
  const bu1 = (maxX + 1) / GRID;
  const bvTop = 1 - minY / GRID;
  const bvBot = 1 - (maxY + 1) / GRID;

  pushQuad(
    [bx0, byBot, hz],
    [bx1, byBot, hz],
    [bx1, byTop, hz],
    [bx0, byTop, hz],
    [0, 0, 1],
    [bu0, bvBot],
    [bu1, bvBot],
    [bu1, bvTop],
    [bu0, bvTop],
    1.0
  );

  pushQuad(
    [bx1, byBot, -hz],
    [bx0, byBot, -hz],
    [bx0, byTop, -hz],
    [bx1, byTop, -hz],
    [0, 0, -1],
    [bu1, bvBot],
    [bu0, bvBot],
    [bu0, bvTop],
    [bu1, bvTop],
    1.0
  );

  // Extruded side-edge quads around opaque pixel boundary
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!solid[y * GRID + x]) continue;

      const x0 = (x - cx) * scale;
      const x1 = (x + 1 - cx) * scale;
      const yTop = (cy - y) * scale;
      const yBot = (cy - (y + 1)) * scale;
      const u = (x + 0.5) / GRID;
      const v = 1 - (y + 0.5) / GRID;

      // Right neighbor empty
      if (x + 1 >= GRID || !solid[y * GRID + (x + 1)]) {
        pushQuad(
          [x1, yBot, hz],
          [x1, yBot, -hz],
          [x1, yTop, -hz],
          [x1, yTop, hz],
          [1, 0, 0],
          [u, v],
          [u, v],
          [u, v],
          [u, v],
          0.8
        );
      }
      // Left neighbor empty
      if (x - 1 < 0 || !solid[y * GRID + (x - 1)]) {
        pushQuad(
          [x0, yBot, -hz],
          [x0, yBot, hz],
          [x0, yTop, hz],
          [x0, yTop, -hz],
          [-1, 0, 0],
          [u, v],
          [u, v],
          [u, v],
          [u, v],
          0.8
        );
      }
      // Top neighbor empty
      if (y - 1 < 0 || !solid[(y - 1) * GRID + x]) {
        pushQuad(
          [x0, yTop, hz],
          [x1, yTop, hz],
          [x1, yTop, -hz],
          [x0, yTop, -hz],
          [0, 1, 0],
          [u, v],
          [u, v],
          [u, v],
          [u, v],
          0.92
        );
      }
      // Bottom neighbor empty
      if (y + 1 >= GRID || !solid[(y + 1) * GRID + x]) {
        pushQuad(
          [x0, yBot, -hz],
          [x1, yBot, -hz],
          [x1, yBot, hz],
          [x0, yBot, hz],
          [0, -1, 0],
          [u, v],
          [u, v],
          [u, v],
          [u, v],
          0.66
        );
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.45,
    alphaTest: 0.5,
    transparent: false,
    vertexColors: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return {
    mesh,
    disposables: [tex, geo, mat],
  };
}
