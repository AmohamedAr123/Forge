import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface ShopEnvironmentMaterials {
  timberMat: THREE.MeshStandardMaterial;
  stoneTrimMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  emberMat: THREE.MeshStandardMaterial;
  parchmentMat: THREE.MeshStandardMaterial;
  velvetMat: THREE.MeshStandardMaterial;
  crystalMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
}

export type TextureQuality = 256 | 512 | 1024;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function createFlagstoneTextures(maxAniso: number, quality: TextureQuality) {
  const size = quality;
  const enableBump = quality >= 512;
  const enableRough = quality >= 1024;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = enableBump ? document.createElement('canvas') : null;
  if (bump) {
    bump.width = size;
    bump.height = size;
  }
  const bCtx = bump ? bump.getContext('2d') : null;

  const rough = enableRough ? document.createElement('canvas') : null;
  if (rough) {
    rough.width = size;
    rough.height = size;
  }
  const rCtx = rough ? rough.getContext('2d') : null;

  ctx.fillStyle = '#0D1017';
  ctx.fillRect(0, 0, size, size);
  if (bCtx) {
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, 0, size, size);
  }
  if (rCtx) {
    rCtx.fillStyle = '#F0F0F0';
    rCtx.fillRect(0, 0, size, size);
  }

  const rows = 8;
  const cols = 8;
  const cellH = size / rows;
  const cellW = size / cols;
  const scale = size / 1024;

  for (let row = 0; row < rows; row++) {
    const rowOffset = (row % 2) * (cellW * 0.45);
    for (let col = -1; col <= cols; col++) {
      const s = row * 31 + col * 17 + 7;
      const jitterW = (seededRand(s) - 0.5) * 10 * scale;
      const x = col * cellW + rowOffset + 4 * scale;
      const y = row * cellH + 4 * scale;
      const w = Math.max(4, cellW - 8 * scale + jitterW);
      const h = Math.max(4, cellH - 8 * scale);

      const shade = 26 + Math.floor(seededRand(s + 3) * 18);
      const warm = Math.floor(seededRand(s + 9) * 6);
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, `rgb(${shade + warm + 6}, ${shade + 4}, ${shade + 10})`);
      g.addColorStop(0.55, `rgb(${shade + warm}, ${shade}, ${shade + 5})`);
      g.addColorStop(1, `rgb(${shade - 4}, ${shade - 4}, ${shade + 2})`);

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.max(1.5, 6 * scale));
      ctx.fill();

      const speckles = quality >= 1024 ? 18 : quality >= 512 ? 10 : 5;
      for (let d = 0; d < speckles; d++) {
        const dx = x + 4 * scale + seededRand(s + d * 5) * Math.max(2, w - 8 * scale);
        const dy = y + 4 * scale + seededRand(s + d * 7) * Math.max(2, h - 8 * scale);
        const light = seededRand(s + d * 11) > 0.5;
        ctx.fillStyle = light ? 'rgba(203,213,225,0.08)' : 'rgba(5,7,11,0.18)';
        ctx.fillRect(dx, dy, Math.max(1, 3 * scale), Math.max(1, 2 * scale));
      }

      ctx.strokeStyle = 'rgba(226,232,240,0.08)';
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(x + 4 * scale, y + h - 4 * scale);
      ctx.lineTo(x + 4 * scale, y + 4 * scale);
      ctx.lineTo(x + w - 4 * scale, y + 4 * scale);
      ctx.stroke();

      if (bCtx) {
        const bh = 165 + Math.floor(seededRand(s + 2) * 55);
        bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
        bCtx.beginPath();
        bCtx.roundRect(x + scale, y + scale, Math.max(2, w - 2 * scale), Math.max(2, h - 2 * scale), Math.max(1.5, 6 * scale));
        bCtx.fill();
      }

      if (rCtx) {
        const rv = 155 + Math.floor(seededRand(s + 4) * 55);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.beginPath();
        rCtx.roundRect(x + scale, y + scale, Math.max(2, w - 2 * scale), Math.max(2, h - 2 * scale), Math.max(1.5, 6 * scale));
        rCtx.fill();
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (bump) {
    bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 3);
    bumpMap.anisotropy = maxAniso;
  }

  let roughnessMap: THREE.CanvasTexture | null = null;
  if (rough) {
    roughnessMap = new THREE.CanvasTexture(rough);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(3, 3);
    roughnessMap.anisotropy = maxAniso;
  }

  return { map, bumpMap, roughnessMap };
}

function createAshlarWallTextures(maxAniso: number, quality: TextureQuality) {
  const size = quality;
  const enableBump = quality >= 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = enableBump ? document.createElement('canvas') : null;
  if (bump) {
    bump.width = size;
    bump.height = size;
  }
  const bCtx = bump ? bump.getContext('2d') : null;

  ctx.fillStyle = '#101219';
  ctx.fillRect(0, 0, size, size);
  if (bCtx) {
    bCtx.fillStyle = '#151515';
    bCtx.fillRect(0, 0, size, size);
  }

  const rows = 8;
  const rowH = size / rows;
  const scale = size / 1024;
  for (let row = 0; row < rows; row++) {
    const cols = 5 + (row % 2);
    const colW = size / cols;
    const shift = (row % 2) * (colW * 0.4);
    for (let col = -1; col <= cols; col++) {
      const s = row * 41 + col * 19;
      const x = col * colW + shift + 4 * scale;
      const y = row * rowH + 4 * scale;
      const w = Math.max(4, colW - 8 * scale);
      const h = Math.max(4, rowH - 8 * scale);

      const base = 32 + Math.floor(seededRand(s) * 18);
      const wg = ctx.createLinearGradient(x, y, x, y + h);
      wg.addColorStop(0, `rgb(${base + 8}, ${base + 7}, ${base + 14})`);
      wg.addColorStop(1, `rgb(${base - 5}, ${base - 4}, ${base + 3})`);
      ctx.fillStyle = wg;
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      const chiselLines = quality >= 1024 ? 10 : quality >= 512 ? 6 : 3;
      for (let k = 0; k < chiselLines; k++) {
        const sy = y + 6 * scale + seededRand(s + k * 3) * Math.max(2, h - 12 * scale);
        ctx.fillRect(x + 6 * scale, sy, Math.max(2, w - 12 * scale), Math.max(1, 2 * scale));
      }

      if (bCtx) {
        const bh = 160 + Math.floor(seededRand(s + 5) * 65);
        bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
        bCtx.fillRect(x + scale, y + scale, Math.max(2, w - 2 * scale), Math.max(2, h - 2 * scale));
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.6);
  map.anisotropy = maxAniso;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (bump) {
    bumpMap = new THREE.CanvasTexture(bump);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 1.6);
    bumpMap.anisotropy = maxAniso;
  }

  return { map, bumpMap };
}

function createRichWoodTexture(maxAniso: number, quality: TextureQuality): THREE.CanvasTexture {
  const size = quality;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const s = size / 512;

  ctx.fillStyle = '#4B301D';
  ctx.fillRect(0, 0, size, size);

  const plankCount = 8;
  const plankH = size / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y = p * plankH;
    const tone = ((p % 3) - 1) * 8;
    ctx.fillStyle = `rgb(${75 + tone}, ${48 + Math.round(tone * 0.6)}, ${29 + Math.round(tone * 0.4)})`;
    ctx.fillRect(0, y + 1, size, Math.max(2, plankH - 2));

    for (let g = 0; g < 12; g++) {
      const gy = y + 4 * s + seededRand(p * 17 + g) * Math.max(2, plankH - 8 * s);
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(24,12,5,0.28)' : 'rgba(245,190,130,0.08)';
      ctx.lineWidth = Math.max(1, 1.5 * s);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.33, gy + ((g % 3) - 1) * s, size * 0.66, gy - (g % 2) * s, size, gy);
      ctx.stroke();
    }

    ctx.fillStyle = '#1D1008';
    ctx.fillRect(0, y + plankH - Math.max(1, 2 * s), size, Math.max(1, 2 * s));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRunnerRugTexture(maxAniso: number, quality: TextureQuality): THREE.CanvasTexture {
  const w = quality;
  const h = quality;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.save();
  ctx.scale(w / 512, h / 1024);

  ctx.fillStyle = '#5C1419';
  ctx.fillRect(0, 0, 512, 1024);

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 16;
  ctx.strokeRect(20, 20, 472, 984);
  ctx.strokeStyle = '#2A0A0D';
  ctx.lineWidth = 6;
  ctx.strokeRect(38, 38, 436, 948);

  for (let y = 110; y < 944; y += 160) {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(256, y - 48);
    ctx.lineTo(256 + 72, y);
    ctx.lineTo(256, y + 48);
    ctx.lineTo(256 - 72, y);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = 'rgba(245,158,11,0.18)';
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let y = 0; y < 1024; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export interface MergeStaticGroupOptions {
  skip?: Set<THREE.Object3D>;
  keepRootDynamic?: boolean;
}

export function mergeAndFreezeStaticGroup(
  root: THREE.Object3D,
  disposables: Array<{ dispose: () => void }>,
  options: MergeStaticGroupOptions = {}
): void {
  const { skip, keepRootDynamic = false } = options;
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();

  interface MergeCandidate {
    mesh: THREE.Mesh;
    mat: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
  }

  const candidates: MergeCandidate[] = [];
  const collect = (obj: THREE.Object3D) => {
    if (skip?.has(obj)) return;
    if (
      (obj as THREE.Mesh).isMesh &&
      !(obj as THREE.InstancedMesh).isInstancedMesh &&
      !(obj as THREE.SkinnedMesh).isSkinnedMesh
    ) {
      const mesh = obj as THREE.Mesh;
      if (mesh.visible && !Array.isArray(mesh.material) && mesh.geometry && !mesh.userData.isSpinning) {
        candidates.push({
          mesh,
          mat: mesh.material,
          castShadow: mesh.castShadow,
          receiveShadow: mesh.receiveShadow,
        });
      }
    }
    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i]);
    }
  };
  collect(root);

  const buckets = new Map<string, MergeCandidate[]>();
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const key = `${c.mat.uuid}|${c.castShadow ? 1 : 0}|${c.receiveShadow ? 1 : 0}`;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(c);
  }

  const relMat = new THREE.Matrix4();
  buckets.forEach((bucket) => {
    if (bucket.length < 2) return;

    const clonedGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < bucket.length; i++) {
      const m = bucket[i].mesh;
      const g = m.geometry.clone();
      relMat.copy(rootInv).multiply(m.matrixWorld);
      g.applyMatrix4(relMat);
      clonedGeos.push(g);
    }

    // Intersect vertex attribute names across all geometries in the bucket
    const commonAttrs = new Set<string>(Object.keys(clonedGeos[0].attributes));
    for (let i = 1; i < clonedGeos.length; i++) {
      const attrs = clonedGeos[i].attributes;
      commonAttrs.forEach((name) => {
        if (!attrs[name]) commonAttrs.delete(name);
      });
    }

    const anyIndexed = clonedGeos.some((g) => g.index !== null);
    const allIndexed = clonedGeos.every((g) => g.index !== null);

    const prepared: THREE.BufferGeometry[] = clonedGeos.map((g) => {
      for (const name of Object.keys(g.attributes)) {
        if (!commonAttrs.has(name)) {
          g.deleteAttribute(name);
        }
      }
      if (anyIndexed && !allIndexed && g.index) {
        const nonIdx = g.toNonIndexed();
        g.dispose();
        return nonIdx;
      }
      return g;
    });

    const mergedGeo = mergeGeometries(prepared, false);
    for (let i = 0; i < prepared.length; i++) {
      prepared[i].dispose();
    }
    if (!mergedGeo) return;

    disposables.push(mergedGeo);
    for (let i = 0; i < bucket.length; i++) {
      const m = bucket[i].mesh;
      m.parent?.remove(m);
    }

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket[0].mat);
    mergedMesh.castShadow = bucket[0].castShadow;
    mergedMesh.receiveShadow = bucket[0].receiveShadow;
    mergedMesh.updateMatrix();
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.matrixWorldAutoUpdate = keepRootDynamic;
    root.add(mergedMesh);
  });

  // Prune empty non-skipped Groups left behind after flattening meshes into root
  const pruneEmpty = (obj: THREE.Object3D): boolean => {
    for (let i = obj.children.length - 1; i >= 0; i--) {
      const child = obj.children[i];
      if (skip?.has(child)) continue;
      if (pruneEmpty(child)) {
        obj.remove(child);
      }
    }
    return (
      obj !== root &&
      obj.type === 'Group' &&
      obj.children.length === 0 &&
      !skip?.has(obj)
    );
  };
  pruneEmpty(root);

  root.updateMatrixWorld(true);
  if (!keepRootDynamic) {
    const freezeAll = (obj: THREE.Object3D) => {
      if (skip?.has(obj)) return;
      obj.matrixAutoUpdate = false;
      obj.matrixWorldAutoUpdate = false;
      const children = obj.children;
      for (let i = 0; i < children.length; i++) {
        freezeAll(children[i]);
      }
    };
    freezeAll(root);
  }
}

export function buildShopEnvironment(
  scene: THREE.Scene,
  maxAniso: number,
  initialQuality: TextureQuality = 256,
  initialExpansionLevel: 0 | 1 | 2 = 0
): {
  mats: ShopEnvironmentMaterials;
  torches: THREE.PointLight[];
  floorClickMesh: THREE.Mesh;
  setTextureQuality: (quality: TextureQuality) => void;
  setExpansionLevel: (level: 0 | 1 | 2) => void;
  cleanup: () => void;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const torches: THREE.PointLight[] = [];

  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  let currentQuality: TextureQuality = initialQuality;
  let activeFloorMaps = createFlagstoneTextures(maxAniso, initialQuality);
  let activeWallMaps = createAshlarWallTextures(maxAniso, initialQuality);
  let activeWoodTex = createRichWoodTexture(maxAniso, initialQuality);
  let activeRugTex = createRunnerRugTexture(maxAniso, initialQuality);

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: activeFloorMaps.map,
      bumpMap: activeFloorMaps.bumpMap,
      bumpScale: initialQuality === 1024 ? 0.035 : initialQuality === 512 ? 0.02 : 0,
      roughnessMap: activeFloorMaps.roughnessMap,
      roughness: 0.9,
      metalness: 0.06,
    })
  );
  const wingFloorMat = track(
    new THREE.MeshStandardMaterial({
      map: activeFloorMaps.map,
      bumpMap: activeFloorMaps.bumpMap,
      bumpScale: initialQuality === 1024 ? 0.035 : initialQuality === 512 ? 0.02 : 0,
      color: 0xcbd5e1,
      roughness: 0.88,
      metalness: 0.06,
    })
  );
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: activeWallMaps.map,
      bumpMap: activeWallMaps.bumpMap,
      bumpScale: initialQuality === 1024 ? 0.04 : initialQuality === 512 ? 0.025 : 0,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const timberMat = track(new THREE.MeshStandardMaterial({ map: activeWoodTex, roughness: 0.72, metalness: 0.06 }));
  const darkWoodMat = track(new THREE.MeshStandardMaterial({ map: activeWoodTex, color: 0x8b6e56, roughness: 0.76, metalness: 0.05 }));
  const ceilingMat = track(new THREE.MeshStandardMaterial({ map: activeWoodTex, color: 0x453224, roughness: 0.88 }));
  const stoneTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x3b404d, roughness: 0.82, metalness: 0.1 }));
  const ironMat = track(new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.36, metalness: 0.88 }));
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0xbac6d2, roughness: 0.2, metalness: 0.94 }));
  const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.24, metalness: 0.9 }));
  const emberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff7a1a,
      emissive: 0xea580c,
      emissiveIntensity: 2.3,
      roughness: 0.38,
    })
  );
  const parchmentMat = track(new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.86, metalness: 0.0 }));
  const velvetMat = track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.84, metalness: 0.04 }));
  const leatherMat = track(new THREE.MeshStandardMaterial({ color: 0x452414, roughness: 0.82, metalness: 0.06 }));
  const crystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.25,
      roughness: 0.14,
      metalness: 0.25,
    })
  );
  const rugMat = track(new THREE.MeshStandardMaterial({ map: activeRugTex, roughness: 0.92, metalness: 0.02 }));
  const sootMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0c10,
      roughness: 0.98,
      transparent: true,
      opacity: 0.55,
    })
  );
  const reservePlotMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.94,
      metalness: 0.04,
    })
  );

  const winGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    })
  );

  const roomW = 9.4;
  const roomD = 9.8;
  const roomH = 4.4;

  // Invisible full-interior floor click plane for Move Mode
  const floorClickMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(22, 16)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  floorClickMesh.rotation.x = -Math.PI / 2;
  floorClickMesh.position.set(0, 0.02, -2.1);
  floorClickMesh.userData = { isShopFloor: true };
  scene.add(floorClickMesh);

  const addWindowToGroup = (parent: THREE.Group, x: number, y: number, z: number, rotY = 0) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(x, y, z);
    winGroup.rotation.y = rotY;
    const winPane = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 1.35, 1.05)), winGlassMat);
    const winFrameTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 1.2)), stoneTrimMat);
    winFrameTop.position.y = 0.72;
    const winFrameBot = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.12, 1.24)), stoneTrimMat);
    winFrameBot.position.y = -0.72;
    const winMullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 1.35, 0.06)), ironMat);
    const winMullionH = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.06, 1.05)), ironMat);
    winGroup.add(winPane, winFrameTop, winFrameBot, winMullionV, winMullionH);
    parent.add(winGroup);
  };

  const addSconceToGroup = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
    const sc = new THREE.Group();
    sc.position.set(x, y, z);
    sc.rotation.y = rotY;
    const plate = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.32, 0.04)), ironMat);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 0.24)), ironMat);
    arm.position.set(0, -0.05, 0.12);
    const cup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.05, 0.14, 10)), brassMat);
    cup.position.set(0, 0.04, 0.22);
    const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.065, 0.16, 8)), emberMat);
    flame.position.set(0, 0.18, 0.22);
    sc.add(plate, arm, cup, flame);
    parent.add(sc);

    const torchLight = new THREE.PointLight(0xff7b29, 1.85, 6.5, 1.7);
    const worldOffset = new THREE.Vector3(0, 0.22, 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    torchLight.position.set(x + worldOffset.x, y + worldOffset.y, z + worldOffset.z);
    parent.add(torchLight);
    torches.push(torchLight);
  };

  // ==================================================================
  // BASE STARTER HALL (Always Visible)
  // ==================================================================
  const baseGroup = new THREE.Group();
  scene.add(baseGroup);

  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  baseGroup.add(floor);

  const hearthSoot = new THREE.Mesh(track(new THREE.CircleGeometry(1.9, 24)), sootMat);
  hearthSoot.rotation.x = -Math.PI / 2;
  hearthSoot.position.set(-2.9, 0.004, -0.7);
  baseGroup.add(hearthSoot);

  const runnerRug = new THREE.Mesh(track(new THREE.BoxGeometry(1.65, 0.014, 4.4)), rugMat);
  runnerRug.position.set(0.1, 0.008, 0.15);
  runnerRug.receiveShadow = true;
  baseGroup.add(runnerRug);

  const threshold = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.1, 0.65)), stoneTrimMat);
  threshold.position.set(0, 0.02, roomD / 2 + 0.1);
  baseGroup.add(threshold);

  [-2.4, 2.4].forEach((lx) => {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 2.9, 0.24)), timberMat);
    post.position.set(lx, 1.45, 7.6);
    const lantern = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.4, 0.3)), emberMat);
    lantern.position.set(lx, 2.95, 7.6);
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.22, 4)), ironMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(lx, 3.24, 7.6);
    baseGroup.add(post, lantern, cap);
  });

  // South Front Wall + Doorway
  const southLeft = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, roomH, 0.35)), wallMat);
  southLeft.position.set(-3.4, roomH / 2, roomD / 2);
  const southRight = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, roomH, 0.35)), wallMat);
  southRight.position.set(3.4, roomH / 2, roomD / 2);
  const southLintel = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.1, 0.44)), darkWoodMat);
  southLintel.position.set(0, roomH - 0.55, roomD / 2);
  baseGroup.add(southLeft, southRight, southLintel);

  const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = roomH;
  baseGroup.add(ceiling);

  for (let bz = -3.6; bz <= 3.6; bz += 2.4) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(roomW - 0.2, 0.3, 0.28)), darkWoodMat);
    beam.position.set(0, roomH - 0.15, bz);
    beam.castShadow = true;
    baseGroup.add(beam);
  }

  // Hanging Forged Iron Chandelier
  const chandGroup = new THREE.Group();
  chandGroup.position.set(0, 3.38, 0.3);
  const chain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8)), ironMat);
  chain.position.y = 0.52;
  const wheel = new THREE.Mesh(track(new THREE.TorusGeometry(0.82, 0.055, 10, 28)), ironMat);
  wheel.rotation.x = Math.PI / 2;
  const innerRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.35, 0.03, 8, 20)), brassMat);
  innerRing.rotation.x = Math.PI / 2;
  chandGroup.add(chain, wheel, innerRing);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.03, 0.82)), ironMat);
    spoke.position.set(Math.cos(a) * 0.41, 0, Math.sin(a) * 0.41);
    spoke.rotation.y = -a + Math.PI / 2;
    const candle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.048, 0.18, 10)), parchmentMat);
    candle.position.set(Math.cos(a) * 0.82, 0.11, Math.sin(a) * 0.82);
    const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.05, 0.13, 8)), emberMat);
    flame.position.set(Math.cos(a) * 0.82, 0.25, Math.sin(a) * 0.82);
    chandGroup.add(spoke, candle, flame);
  }
  baseGroup.add(chandGroup);

  // ==================================================================
  // REMOVABLE WALLS FOR EXPANSION LEVEL 0 / 1
  // ==================================================================
  // Starter East Wall (Removed when expansionLevel >= 1)
  const starterEastGroup = new THREE.Group();
  const eastWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, roomH, roomD)), wallMat);
  eastWall.position.set(roomW / 2, roomH / 2, 0);
  eastWall.receiveShadow = true;
  const wainscotE = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.05, roomD - 0.3)), darkWoodMat);
  wainscotE.position.set(roomW / 2 - 0.19, 0.525, 0);
  const wainscotRailE = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.09, roomD - 0.25)), timberMat);
  wainscotRailE.position.set(roomW / 2 - 0.2, 1.06, 0);
  starterEastGroup.add(eastWall, wainscotE, wainscotRailE);
  addWindowToGroup(starterEastGroup, roomW / 2 - 0.18, 2.5, 2.2, 0);
  addSconceToGroup(starterEastGroup, roomW / 2 - 0.2, 2.15, -0.6, -Math.PI / 2);
  scene.add(starterEastGroup);

  // Starter West Wall (Removed when expansionLevel >= 2)
  const starterWestGroup = new THREE.Group();
  const westWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, roomH, roomD)), wallMat);
  westWall.position.set(-roomW / 2, roomH / 2, 0);
  westWall.receiveShadow = true;
  const wainscotW = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.05, roomD - 0.3)), darkWoodMat);
  wainscotW.position.set(-roomW / 2 + 0.19, 0.525, 0);
  const wainscotRailW = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.09, roomD - 0.25)), timberMat);
  wainscotRailW.position.set(-roomW / 2 + 0.2, 1.06, 0);
  starterWestGroup.add(westWall, wainscotW, wainscotRailW);
  addSconceToGroup(starterWestGroup, -roomW / 2 + 0.2, 2.15, 1.4, Math.PI / 2);
  scene.add(starterWestGroup);

  // Starter North Wall (Base width, removed when expansionLevel >= 2)
  const starterNorthGroup = new THREE.Group();
  const northWall = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, roomH, 0.35)), wallMat);
  northWall.position.set(0, roomH / 2, -roomD / 2);
  northWall.receiveShadow = true;
  const wainscotN = new THREE.Mesh(track(new THREE.BoxGeometry(roomW - 0.3, 1.05, 0.08)), darkWoodMat);
  wainscotN.position.set(0, 0.525, -roomD / 2 + 0.19);
  const wainscotRailN = new THREE.Mesh(track(new THREE.BoxGeometry(roomW - 0.25, 0.09, 0.13)), timberMat);
  wainscotRailN.position.set(0, 1.06, -roomD / 2 + 0.2);
  starterNorthGroup.add(northWall, wainscotN, wainscotRailN);
  addSconceToGroup(starterNorthGroup, -2.8, 2.15, -roomD / 2 + 0.2, 0);
  addSconceToGroup(starterNorthGroup, 2.4, 2.15, -roomD / 2 + 0.2, 0);

  // Decorative North Wall Weapon Rack & Shield
  const buildWallRack = (zPos: number) => {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(2.1, 2.05, zPos);
    const rackBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.12, 0.08)), darkWoodMat);
    rackGroup.add(rackBar);
    [-0.5, 0.5].forEach((sx) => {
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.92, 0.025)), steelMat);
      blade.position.set(sx, -0.1, 0.05);
      const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.045, 0.05)), brassMat);
      guard.position.set(sx, 0.26, 0.05);
      const hilt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 8)), leatherMat);
      hilt.position.set(sx, 0.37, 0.05);
      rackGroup.add(blade, guard, hilt);
    });
    const shield = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16)), velvetMat);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, -0.05, 0.06);
    const shieldRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.028, 8, 20)), steelMat);
    shieldRim.position.set(0, -0.05, 0.08);
    const shieldBoss = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 10, 8)), brassMat);
    shieldBoss.position.set(0, -0.05, 0.09);
    rackGroup.add(shield, shieldRim, shieldBoss);
    return rackGroup;
  };
  starterNorthGroup.add(buildWallRack(-roomD / 2 + 0.24));
  scene.add(starterNorthGroup);

  // ==================================================================
  // EXTERIOR RESERVED EXPANSION LOTS (Surveyor Plots before Expansion)
  // ==================================================================
  const addSurveyorPost = (parent: THREE.Group, x: number, z: number) => {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.95, 0.14)), timberMat);
    post.position.set(x, 0.45, z);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.1, 0.18)), brassMat);
    cap.position.set(x, 0.96, z);
    parent.add(post, cap);
  };

  const eastReserveGroup = new THREE.Group();
  const eastPad = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.06, 9.6)), reservePlotMat);
  eastPad.position.set(7.6, -0.01, 0);
  const eastCurbS = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.16, 0.18)), stoneTrimMat);
  eastCurbS.position.set(7.6, 0.06, 4.85);
  const eastCurbN = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.16, 0.18)), stoneTrimMat);
  eastCurbN.position.set(7.6, 0.06, -4.85);
  const eastCurbE = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.16, 9.8)), stoneTrimMat);
  eastCurbE.position.set(10.4, 0.06, 0);
  eastReserveGroup.add(eastPad, eastCurbS, eastCurbN, eastCurbE);
  addSurveyorPost(eastReserveGroup, 10.3, 4.75);
  addSurveyorPost(eastReserveGroup, 10.3, -4.75);
  scene.add(eastReserveGroup);

  const westNorthReserveGroup = new THREE.Group();
  const westPad = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.06, 9.6)), reservePlotMat);
  westPad.position.set(-7.6, -0.01, 0);
  const westCurbS = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, 0.16, 0.18)), stoneTrimMat);
  westCurbS.position.set(-7.6, 0.06, 4.85);
  const westCurbW = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.16, 14.4)), stoneTrimMat);
  westCurbW.position.set(-10.4, 0.06, -2.2);
  const northPad = new THREE.Mesh(track(new THREE.BoxGeometry(20.6, 0.06, 4.4)), reservePlotMat);
  northPad.position.set(0, -0.01, -7.2);
  const northCurb = new THREE.Mesh(track(new THREE.BoxGeometry(20.8, 0.16, 0.18)), stoneTrimMat);
  northCurb.position.set(0, 0.06, -9.4);
  westNorthReserveGroup.add(westPad, westCurbS, westCurbW, northPad, northCurb);
  addSurveyorPost(westNorthReserveGroup, -10.3, 4.75);
  addSurveyorPost(westNorthReserveGroup, -10.3, -9.3);
  addSurveyorPost(westNorthReserveGroup, 10.3, -9.3);
  scene.add(westNorthReserveGroup);

  // ==================================================================
  // EXPANSION LEVEL 1: EAST SHOWROOM GALLERY WING (x: 4.7 .. 10.4)
  // ==================================================================
  const eastWingGroup = new THREE.Group();
  const eastFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(5.7, roomD)), wingFloorMat);
  eastFloor.rotation.x = -Math.PI / 2;
  eastFloor.position.set(7.55, 0.002, 0);
  eastFloor.receiveShadow = true;

  const eastOuterWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, roomH, roomD)), wallMat);
  eastOuterWall.position.set(10.4, roomH / 2, 0);
  eastOuterWall.receiveShadow = true;
  const eastOuterWain = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.05, roomD - 0.3)), darkWoodMat);
  eastOuterWain.position.set(10.21, 0.525, 0);

  const eastSouthWall = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, roomH, 0.35)), wallMat);
  eastSouthWall.position.set(7.55, roomH / 2, roomD / 2);

  // Arch columns & lintel where old East Wall stood (x = 4.7)
  const archLintelE = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.9, roomD - 0.4)), darkWoodMat);
  archLintelE.position.set(4.7, roomH - 0.45, 0);
  [-4.5, 0, 4.5].forEach((pz) => {
    const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, roomH, 0.38)), stoneTrimMat);
    col.position.set(4.7, roomH / 2, pz);
    eastWingGroup.add(col);
  });

  const eastCeil = new THREE.Mesh(track(new THREE.PlaneGeometry(5.8, roomD)), ceilingMat);
  eastCeil.rotation.x = Math.PI / 2;
  eastCeil.position.set(7.55, roomH, 0);

  for (let bz = -3.6; bz <= 3.6; bz += 2.4) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(5.7, 0.3, 0.28)), darkWoodMat);
    beam.position.set(7.55, roomH - 0.15, bz);
    eastWingGroup.add(beam);
  }

  eastWingGroup.add(eastFloor, eastOuterWall, eastOuterWain, eastSouthWall, archLintelE, eastCeil);
  addWindowToGroup(eastWingGroup, 10.22, 2.45, 1.9, 0);
  addWindowToGroup(eastWingGroup, 7.6, 2.45, roomD / 2 - 0.18, Math.PI / 2);
  addSconceToGroup(eastWingGroup, 10.2, 2.15, -1.6, -Math.PI / 2);
  addSconceToGroup(eastWingGroup, 10.2, 2.15, 0.2, -Math.PI / 2);
  scene.add(eastWingGroup);

  // North Wall specifically for East Wing when expansionLevel === 1
  const eastWingNorthClosure = new THREE.Group();
  const eastNorthWall = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, roomH, 0.35)), wallMat);
  eastNorthWall.position.set(7.55, roomH / 2, -roomD / 2);
  const eastNorthWain = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 1.05, 0.08)), darkWoodMat);
  eastNorthWain.position.set(7.55, 0.525, -roomD / 2 + 0.19);
  eastWingNorthClosure.add(eastNorthWall, eastNorthWain);
  addSconceToGroup(eastWingNorthClosure, 7.6, 2.15, -roomD / 2 + 0.2, 0);
  scene.add(eastWingNorthClosure);

  // ==================================================================
  // EXPANSION LEVEL 2: WEST FOUNDRY & NORTH VAULT ANNEX
  // ==================================================================
  const westNorthWingGroup = new THREE.Group();
  const westFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(5.7, 14.5)), wingFloorMat);
  westFloor.rotation.x = -Math.PI / 2;
  westFloor.position.set(-7.55, 0.002, -2.35);
  westFloor.receiveShadow = true;

  const northAnnexFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(15.2, 4.7)), wingFloorMat);
  northAnnexFloor.rotation.x = -Math.PI / 2;
  northAnnexFloor.position.set(2.9, 0.002, -7.2);
  northAnnexFloor.receiveShadow = true;

  const westOuterWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, roomH, 14.5)), wallMat);
  westOuterWall.position.set(-10.4, roomH / 2, -2.35);
  const westOuterWain = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.05, 14.2)), darkWoodMat);
  westOuterWain.position.set(-10.21, 0.525, -2.35);

  const westSouthWall = new THREE.Mesh(track(new THREE.BoxGeometry(5.8, roomH, 0.35)), wallMat);
  westSouthWall.position.set(-7.55, roomH / 2, roomD / 2);

  const fullNorthWall = new THREE.Mesh(track(new THREE.BoxGeometry(20.9, roomH, 0.35)), wallMat);
  fullNorthWall.position.set(0, roomH / 2, -9.5);
  const fullNorthWain = new THREE.Mesh(track(new THREE.BoxGeometry(20.5, 1.05, 0.08)), darkWoodMat);
  fullNorthWain.position.set(0, 0.525, -9.31);

  const eastAnnexWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, roomH, 4.7)), wallMat);
  eastAnnexWall.position.set(10.4, roomH / 2, -7.2);

  const westCeil = new THREE.Mesh(track(new THREE.PlaneGeometry(5.8, 14.6)), ceilingMat);
  westCeil.rotation.x = Math.PI / 2;
  westCeil.position.set(-7.55, roomH, -2.35);
  const northCeil = new THREE.Mesh(track(new THREE.PlaneGeometry(15.2, 4.7)), ceilingMat);
  northCeil.rotation.x = Math.PI / 2;
  northCeil.position.set(2.9, roomH, -7.2);

  // Arch pillars between starter hall and West/North expansions
  const archLintelW = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.9, roomD - 0.4)), darkWoodMat);
  archLintelW.position.set(-4.7, roomH - 0.45, 0);
  const archLintelN = new THREE.Mesh(track(new THREE.BoxGeometry(20.2, 0.9, 0.45)), darkWoodMat);
  archLintelN.position.set(0, roomH - 0.45, -4.9);
  [
    [-4.7, 4.5],
    [-4.7, 0],
    [-4.7, -4.9],
    [0, -4.9],
    [4.7, -4.9],
  ].forEach(([px, pz]) => {
    const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, roomH, 0.38)), stoneTrimMat);
    col.position.set(px, roomH / 2, pz);
    westNorthWingGroup.add(col);
  });

  westNorthWingGroup.add(
    westFloor,
    northAnnexFloor,
    westOuterWall,
    westOuterWain,
    westSouthWall,
    fullNorthWall,
    fullNorthWain,
    eastAnnexWall,
    westCeil,
    northCeil,
    archLintelW,
    archLintelN
  );
  westNorthWingGroup.add(buildWallRack(-9.26));
  addWindowToGroup(westNorthWingGroup, -7.5, 2.45, roomD / 2 - 0.18, Math.PI / 2);
  addWindowToGroup(westNorthWingGroup, -10.22, 2.45, -1.2, 0);
  addSconceToGroup(westNorthWingGroup, -5.2, 2.15, -9.3, 0);
  addSconceToGroup(westNorthWingGroup, 4.2, 2.15, -9.3, 0);
  addSconceToGroup(westNorthWingGroup, -10.2, 2.15, 2.0, Math.PI / 2);
  scene.add(westNorthWingGroup);

  // Merge static architectural meshes per material within each visibility group & freeze matrices
  floorClickMesh.updateMatrixWorld(true);
  floorClickMesh.matrixAutoUpdate = false;
  floorClickMesh.matrixWorldAutoUpdate = false;

  mergeAndFreezeStaticGroup(baseGroup, disposables);
  mergeAndFreezeStaticGroup(starterEastGroup, disposables);
  mergeAndFreezeStaticGroup(starterWestGroup, disposables);
  mergeAndFreezeStaticGroup(starterNorthGroup, disposables);
  mergeAndFreezeStaticGroup(eastReserveGroup, disposables);
  mergeAndFreezeStaticGroup(westNorthReserveGroup, disposables);
  mergeAndFreezeStaticGroup(eastWingGroup, disposables);
  mergeAndFreezeStaticGroup(eastWingNorthClosure, disposables);
  mergeAndFreezeStaticGroup(westNorthWingGroup, disposables);

  const setExpansionLevel = (level: 0 | 1 | 2) => {
    starterEastGroup.visible = level === 0;
    starterWestGroup.visible = level < 2;
    starterNorthGroup.visible = level < 2;

    eastReserveGroup.visible = level === 0;
    westNorthReserveGroup.visible = level < 2;

    eastWingGroup.visible = level >= 1;
    eastWingNorthClosure.visible = level === 1;
    westNorthWingGroup.visible = level >= 2;
  };
  setExpansionLevel(initialExpansionLevel);

  const disposeFloorMaps = () => {
    activeFloorMaps.map.dispose();
    activeFloorMaps.bumpMap?.dispose();
    activeFloorMaps.roughnessMap?.dispose();
  };
  const disposeWallMaps = () => {
    activeWallMaps.map.dispose();
    activeWallMaps.bumpMap?.dispose();
  };

  const setTextureQuality = (quality: TextureQuality) => {
    if (quality === currentQuality) return;
    currentQuality = quality;

    disposeFloorMaps();
    disposeWallMaps();
    activeWoodTex.dispose();
    activeRugTex.dispose();

    activeFloorMaps = createFlagstoneTextures(maxAniso, quality);
    activeWallMaps = createAshlarWallTextures(maxAniso, quality);
    activeWoodTex = createRichWoodTexture(maxAniso, quality);
    activeRugTex = createRunnerRugTexture(maxAniso, quality);

    const floorBump = quality === 1024 ? 0.035 : quality === 512 ? 0.02 : 0;
    floorMat.map = activeFloorMaps.map;
    floorMat.bumpMap = activeFloorMaps.bumpMap;
    floorMat.bumpScale = floorBump;
    floorMat.roughnessMap = activeFloorMaps.roughnessMap;
    floorMat.needsUpdate = true;

    wingFloorMat.map = activeFloorMaps.map;
    wingFloorMat.bumpMap = activeFloorMaps.bumpMap;
    wingFloorMat.bumpScale = floorBump;
    wingFloorMat.needsUpdate = true;

    wallMat.map = activeWallMaps.map;
    wallMat.bumpMap = activeWallMaps.bumpMap;
    wallMat.bumpScale = quality === 1024 ? 0.04 : quality === 512 ? 0.025 : 0;
    wallMat.needsUpdate = true;

    timberMat.map = activeWoodTex;
    timberMat.needsUpdate = true;
    darkWoodMat.map = activeWoodTex;
    darkWoodMat.needsUpdate = true;
    ceilingMat.map = activeWoodTex;
    ceilingMat.needsUpdate = true;

    rugMat.map = activeRugTex;
    rugMat.needsUpdate = true;
  };

  return {
    mats: {
      timberMat,
      stoneTrimMat,
      ironMat,
      steelMat,
      brassMat,
      emberMat,
      parchmentMat,
      velvetMat,
      crystalMat,
      leatherMat,
    },
    torches,
    floorClickMesh,
    setTextureQuality,
    setExpansionLevel,
    cleanup: () => {
      disposeFloorMaps();
      disposeWallMaps();
      activeWoodTex.dispose();
      activeRugTex.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
