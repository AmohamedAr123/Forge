import * as THREE from 'three';
import type { PlacedShopFurniture, VaultGearItem } from '../context/GameStateContext';
import type { CoreStationId, StationTransform } from '../data/shopFurnitureCatalog';
import { buildExtrudedBlueprintMesh } from './extrudedBlueprint3D';
import { mergeAndFreezeStaticGroup, type ShopEnvironmentMaterials, type TextureQuality } from './shopEnvironment3D';

const _tmpStationBox = new THREE.Box3();
const _tmpStationSize = new THREE.Vector3();

function createCodexPageTexture(maxAniso: number, quality: TextureQuality = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = quality;
  canvas.height = quality;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(quality / 512, quality / 512);

  ctx.fillStyle = '#E8DAB8';
  ctx.fillRect(0, 0, 512, 512);

  const spine = ctx.createLinearGradient(236, 0, 276, 0);
  spine.addColorStop(0, 'rgba(0,0,0,0)');
  spine.addColorStop(0.5, 'rgba(60,30,10,0.45)');
  spine.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spine;
  ctx.fillRect(236, 0, 40, 512);

  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 24, 212, 464);
  ctx.strokeRect(278, 24, 212, 464);

  ctx.fillStyle = '#991B1B';
  ctx.fillRect(42, 48, 44, 44);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(48, 54, 32, 32);

  ctx.fillStyle = '#3B2314';
  for (let y = 56; y < 448; y += 22) {
    const startX = y < 105 ? 98 : 42;
    const width = y < 105 ? 115 : 172 - ((y * 7) % 30);
    ctx.fillRect(startX, y, width, 6);
  }

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(384, 154, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(384, 82);
  ctx.lineTo(396, 150);
  ctx.lineTo(384, 232);
  ctx.lineTo(372, 150);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#3B2314';
  for (let y = 264; y < 448; y += 22) {
    ctx.fillRect(298, y, 170 - ((y * 5) % 26), 6);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBlueprintSheetTexture(maxAniso: number, quality: TextureQuality = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = quality;
  canvas.height = quality;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(quality / 512, quality / 384);

  ctx.fillStyle = '#13294B';
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = 'rgba(147,197,253,0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 384);
    ctx.stroke();
  }
  for (let y = 0; y <= 384; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 352);

  ctx.strokeStyle = '#F0F9FF';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(90, 192);
  ctx.lineTo(155, 192);
  ctx.moveTo(155, 134);
  ctx.lineTo(155, 250);
  ctx.moveTo(168, 172);
  ctx.lineTo(395, 172);
  ctx.lineTo(440, 192);
  ctx.lineTo(395, 212);
  ctx.lineTo(168, 212);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(168, 275);
  ctx.lineTo(440, 275);
  ctx.moveTo(168, 266);
  ctx.lineTo(168, 284);
  ctx.moveTo(440, 266);
  ctx.lineTo(440, 284);
  ctx.stroke();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFloorPlanBoardTexture(maxAniso: number, quality: TextureQuality = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = quality;
  canvas.height = quality;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(quality / 512, quality / 384);

  ctx.fillStyle = '#E5D3B3';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);

  const gx = 96;
  const gy = 36;
  const gw = 320;
  const gh = 312;
  ctx.strokeStyle = 'rgba(120,53,15,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (gw / 8) * i, gy);
    ctx.lineTo(gx + (gw / 8) * i, gy + gh);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, gy + (gh / 8) * i);
    ctx.lineTo(gx + gw, gy + (gh / 8) * i);
    ctx.stroke();
  }

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(gx + 14, gy + 110, 62, 85);
  ctx.fillStyle = '#0284C7';
  ctx.fillRect(gx + 240, gy + 85, 60, 58);
  ctx.fillStyle = '#D97706';
  ctx.fillRect(gx + 100, gy + 245, 120, 44);
  ctx.fillStyle = '#059669';
  ctx.fillRect(gx + 108, gy + 18, 96, 48);

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function getQualityAccentHex(qualityClass: string): number {
  switch (qualityClass) {
    case 'Uncommon':
      return 0x34d399;
    case 'Rare':
      return 0x38bdf8;
    case 'Very Rare':
      return 0xa855f7;
    case 'Epic':
      return 0xf43f5e;
    case 'Unique':
      return 0xf59e0b;
    case 'Legendary':
      return 0xfacc15;
    case 'Mysterious':
      return 0x22d3ee;
    default:
      return 0xcbd5e1;
  }
}

export function buildMiniCraftedGearMesh(
  gear: VaultGearItem,
  mats: ShopEnvironmentMaterials,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const g = new THREE.Group();
  const colorHex = getQualityAccentHex(gear.qualityClass);
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: gear.auctionEligible ? 0.55 : 0.14,
      roughness: 0.22,
      metalness: 0.84,
    })
  );

  const t = gear.typeId;
  if (
    t === 'orbs' ||
    t === 'staves' ||
    t === 'rings' ||
    t === 'bracelets' ||
    t === 'necklaces'
  ) {
    if (t === 'staves') {
      const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.024, 0.72, 8)), mats.timberMat);
      shaft.rotation.z = 0.25;
      const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 1)), accentMat);
      orb.position.set(-0.08, 0.34, 0);
      g.add(shaft, orb);
    } else if (t === 'rings') {
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.075, 0.02, 8, 18)), mats.brassMat);
      band.position.y = 0.12;
      band.rotation.x = Math.PI / 3;
      const crown = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.042, 0)), accentMat);
      crown.position.y = 0.19;
      g.add(band, crown);
    } else if (t === 'bracelets') {
      const cuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.07, 16, 1, true)), mats.brassMat);
      cuff.position.y = 0.13;
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.045, 0)), accentMat);
      gem.position.set(0, 0.13, 0.12);
      g.add(cuff, gem);
    } else if (t === 'necklaces') {
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.125, 0.022, 8, 18)), mats.brassMat);
      ring.position.y = 0.16;
      ring.rotation.x = Math.PI / 3;
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.058, 0)), accentMat);
      gem.position.set(0, 0.08, 0.06);
      g.add(ring, gem);
    } else {
      const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 1)), accentMat);
      orb.position.y = 0.16;
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.19, 0.015, 6, 18)), mats.brassMat);
      ring.position.y = 0.16;
      ring.rotation.x = Math.PI / 3;
      g.add(orb, ring);
    }
  } else if (t === 'shields' || t === 'chestplates' || t === 'helmets' || t === 'light_armor' || t === 'cloaks') {
    if (t === 'shields') {
      const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 14)), mats.velvetMat);
      body.rotation.x = Math.PI / 2;
      body.position.y = 0.2;
      const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.19, 0.02, 8, 16)), accentMat);
      rim.position.y = 0.2;
      const boss = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 8, 8)), mats.brassMat);
      boss.position.set(0, 0.2, 0.03);
      g.add(body, rim, boss);
    } else if (t === 'helmets') {
      const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)), accentMat);
      dome.position.y = 0.14;
      const crest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.12, 0.24)), mats.velvetMat);
      crest.position.y = 0.26;
      g.add(dome, crest);
    } else {
      const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.34, 0.15)), accentMat);
      chest.position.y = 0.2;
      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.06, 0.17)), mats.brassMat);
      trim.position.y = 0.32;
      g.add(chest, trim);
    }
  } else if (t === 'axes' || t === 'warhammers' || t === 'pickaxes' || t === 'forge_hammers') {
    const haft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 8)), mats.timberMat);
    haft.position.y = 0.28;
    const head = new THREE.Mesh(
      trackGeo(
        t === 'pickaxes'
          ? new THREE.BoxGeometry(0.32, 0.06, 0.055)
          : new THREE.BoxGeometry(0.22, 0.12, 0.11)
      ),
      accentMat
    );
    head.position.y = 0.5;
    if (t === 'pickaxes') head.rotation.z = 0.12;
    g.add(haft, head);
  } else {
    // Swords, daggers, spears, bows, etc.
    const bladeLen = t === 'greatswords' || t === 'spears' ? 0.64 : t === 'daggers' ? 0.34 : 0.48;
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, bladeLen, 0.022)), accentMat);
    blade.position.y = 0.14 + bladeLen / 2;
    const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.036, 0.045)), mats.brassMat);
    guard.position.y = 0.14;
    const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.13, 8)), mats.leatherMat);
    hilt.position.y = 0.065;
    g.add(blade, guard, hilt);
  }

  return g;
}

export function buildPurchasedFurnitureGroup(
  item: PlacedShopFurniture,
  vaultGear: VaultGearItem[],
  mats: ShopEnvironmentMaterials,
  onAsyncMeshReady?: () => void
): {
  group: THREE.Group;
  hitSize: [number, number, number];
  hitOffset: [number, number, number];
  radius: number;
  standGearHitboxes: THREE.Mesh[];
  cleanup: () => void;
} {
  let cancelled = false;
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const group = new THREE.Group();
  group.position.set(item.x, 0, item.z);
  group.rotation.y = item.rotY;

  const mountExtrudedGearOnStand = (
    gear: VaultGearItem,
    mountOpts: {
      position: [number, number, number];
      rotation?: [number, number, number];
      scale?: number;
      isSpinning?: boolean;
    }
  ) => {
    const holder = new THREE.Group();
    holder.position.set(
      mountOpts.position[0],
      mountOpts.position[1],
      mountOpts.position[2]
    );
    if (mountOpts.rotation) {
      holder.rotation.set(
        mountOpts.rotation[0],
        mountOpts.rotation[1],
        mountOpts.rotation[2]
      );
    }
    if (mountOpts.isSpinning) {
      holder.userData.isSpinning = true;
    }
    group.add(holder);

    buildExtrudedBlueprintMesh(gear)
      .then(({ mesh, disposables: extDisposables }) => {
        if (cancelled) {
          extDisposables.forEach((d) => d.dispose());
          return;
        }
        disposables.push(...extDisposables);
        const s = mountOpts.scale ?? 0.9;
        mesh.scale.setScalar(s);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mat = mesh.material;
        if (mat instanceof THREE.MeshStandardMaterial && mat.map) {
          mat.emissiveMap = mat.map;
          mat.emissive.setHex(0xffffff);
          mat.emissiveIntensity = 0.14;
          mat.needsUpdate = true;
        }
        holder.add(mesh);
        holder.updateMatrixWorld(true);
        onAsyncMeshReady?.();
      })
      .catch(() => {
        if (cancelled) return;
        const fallback = buildMiniCraftedGearMesh(gear, mats, trackGeo, trackMat);
        fallback.scale.setScalar(mountOpts.scale ?? 0.9);
        holder.add(fallback);
        holder.updateMatrixWorld(true);
        onAsyncMeshReady?.();
      });
  };

  const getSlotGear = (idx: number): VaultGearItem | null => {
    const id = item.displayedGearIds[idx];
    if (!id) return null;
    return vaultGear.find((g) => g.id === id) ?? null;
  };

  const standGearHitboxes: THREE.Mesh[] = [];
  const registerStandGearHitbox = (
    gear: VaultGearItem,
    size: [number, number, number],
    pos: [number, number, number]
  ) => {
    const gGeo = trackGeo(new THREE.BoxGeometry(size[0], size[1], size[2]));
    const gMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const gHit = new THREE.Mesh(gGeo, gMat);
    gHit.position.set(pos[0], pos[1], pos[2]);
    gHit.userData = {
      interactId: item.id,
      isCore: false,
      __standGearId: gear.id,
      __standGearName: gear.name,
      __standGearQuality: gear.qualityClass,
      __standGearStat: `${gear.primaryStatLabel} ${gear.power}`,
      __standFurnitureId: item.id,
    };
    group.add(gHit);
    standGearHitboxes.push(gHit);
  };

  let hitSize: [number, number, number] = [1.2, 1.8, 0.8];
  let hitOffset: [number, number, number] = [0, 0.9, 0];
  let radius = 0.82;

  if (item.kind === 'display_shelf') {
    // 3-Tier Oak Display Shelf
    [
      [-0.55, -0.22],
      [0.55, -0.22],
      [-0.55, 0.22],
      [0.55, 0.22],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.75, 0.08)), mats.timberMat);
      post.position.set(px, 0.875, pz);
      group.add(post);
    });
    const backPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 1.65, 0.04)), mats.leatherMat);
    backPanel.position.set(0, 0.88, -0.22);
    group.add(backPanel);

    const shelfHeights = [0.42, 0.94, 1.46];
    shelfHeights.forEach((sy, idx) => {
      const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.06, 0.54)), mats.timberMat);
      plank.position.set(0, sy, 0);
      group.add(plank);

      const gear = getSlotGear(idx);
      if (gear) {
        const sx = (idx - 1) * 0.32;
        mountExtrudedGearOnStand(gear, {
          position: [sx, sy + 0.24, 0.04],
          rotation: [-0.14, 0.12 * (1 - idx), 0],
          scale: 0.68,
        });
        registerStandGearHitbox(gear, [0.44, 0.44, 0.46], [sx, sy + 0.24, 0.08]);
      }
    });
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.09, 0.58)), mats.brassMat);
    crown.position.set(0, 1.78, 0);
    group.add(crown);
    hitSize = [1.32, 1.9, 0.56];
    hitOffset = [0, 0.95, -0.04];
    radius = 0.82;
  } else if (item.kind === 'weapon_rack') {
    // Velvet Guild Weapon Rack (3 vertical weapon slots)
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.14, 0.54)), mats.timberMat);
    base.position.y = 0.07;
    [-0.66, 0.66].forEach((px) => {
      const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 1.75, 0.12)), mats.timberMat);
      pillar.position.set(px, 0.95, -0.05);
      group.add(pillar);
    });
    const backing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 1.35, 0.06)), mats.velvetMat);
    backing.position.set(0, 0.95, -0.08);
    const header = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 0.12, 0.18)), mats.brassMat);
    header.position.set(0, 1.82, -0.05);
    group.add(base, backing, header);

    [-0.36, 0, 0.36].forEach((sx, idx) => {
      const hook = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.12)), mats.brassMat);
      hook.position.set(sx, 1.38, 0.02);
      group.add(hook);

      const gear = getSlotGear(idx);
      if (gear) {
        mountExtrudedGearOnStand(gear, {
          position: [sx, 0.95, 0.05],
          rotation: [0, 0, Math.PI * 0.25],
          scale: 0.92,
        });
        registerStandGearHitbox(gear, [0.34, 1.08, 0.3], [sx, 0.92, 0.12]);
      }
    });
    hitSize = [1.55, 1.95, 0.36];
    hitOffset = [0, 0.95, -0.14];
    radius = 0.85;
  } else if (item.kind === 'armor_stand') {
    // Armorer's Plate Stand (2 slots: Main armor/shield + Crest/Weapon)
    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.52, 0.16, 12)), mats.timberMat);
    plinth.position.y = 0.08;
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 1.65, 10)), mats.brassMat);
    pole.position.y = 0.92;
    const crossbar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.07, 0.08)), mats.timberMat);
    crossbar.position.y = 1.42;
    const torsoCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.52, 10)), mats.leatherMat);
    torsoCore.position.y = 1.16;
    group.add(plinth, pole, crossbar, torsoCore);

    const slot0 = getSlotGear(0);
    if (slot0) {
      mountExtrudedGearOnStand(slot0, {
        position: [0, 1.2, 0.14],
        scale: 1.05,
      });
      registerStandGearHitbox(slot0, [0.46, 0.62, 0.38], [0, 1.2, 0.14]);
    }
    const slot1 = getSlotGear(1);
    if (slot1) {
      mountExtrudedGearOnStand(slot1, {
        position: [0.34, 1.56, 0.08],
        rotation: [0, 0.18, 0],
        scale: 0.85,
      });
      registerStandGearHitbox(slot1, [0.34, 0.62, 0.32], [0.34, 1.65, 0.1]);
    }
    hitSize = [1.05, 1.9, 0.65];
    hitOffset = [0, 0.95, -0.08];
    radius = 0.72;
  } else if (item.kind === 'arcane_pedestal') {
    // Arcane Relic Pedestal (1 floating showcase slot)
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.16, 8)), mats.stoneTrimMat);
    base.position.y = 0.08;
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.82, 8)), mats.stoneTrimMat);
    shaft.position.y = 0.56;
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.12, 0.68)), mats.brassMat);
    cap.position.y = 1.02;
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.07, 0.54)), mats.velvetMat);
    cushion.position.y = 1.11;
    const runeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.02, 8, 22)), mats.crystalMat);
    runeRing.position.y = 1.45;
    runeRing.rotation.x = Math.PI / 2;
    runeRing.userData.isSpinning = true;
    group.add(base, shaft, cap, cushion, runeRing);

    const relic = getSlotGear(0);
    if (relic) {
      mountExtrudedGearOnStand(relic, {
        position: [0, 1.5, 0],
        scale: 0.95,
        isSpinning: true,
      });
      registerStandGearHitbox(relic, [0.46, 0.6, 0.46], [0, 1.56, 0]);
    } else {
      const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), mats.crystalMat);
      crystal.position.y = 1.44;
      crystal.userData.isSpinning = true;
      group.add(crystal);
    }
    hitSize = [0.95, 1.2, 0.95];
    hitOffset = [0, 0.6, 0];
    radius = 0.7;
  } else {
    // Buyable Workshop Workstations (synced with Isometric Planner)
    const stType = item.stationType ?? 'anvil';
    if (stType === 'furnace') {
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.85, 1.05)), mats.stoneTrimMat);
      base.position.y = 0.425;
      const fire = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.35, 0.55)), mats.emberMat);
      fire.position.set(0, 0.85, 0.12);
      const hood = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.62, 1.35, 6)), mats.ironMat);
      hood.position.set(0, 1.75, -0.1);
      group.add(base, fire, hood);
    } else if (stType === 'crucible') {
      const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.56, 0.62, 10)), mats.stoneTrimMat);
      stand.position.y = 0.31;
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.28, 0.52, 12)), mats.ironMat);
      pot.position.y = 0.86;
      const molten = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.32, 12)), mats.emberMat);
      molten.rotation.x = -Math.PI / 2;
      molten.position.y = 1.13;
      group.add(stand, pot, molten);
    } else if (stType === 'quench') {
      const tub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.36, 0.82, 14)), mats.timberMat);
      tub.position.y = 0.41;
      const hoop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.4, 0.02, 8, 18)), mats.ironMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = 0.66;
      const water = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.36, 14)), mats.crystalMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.83;
      group.add(tub, hoop, water);
    } else if (stType === 'desk') {
      const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.09, 0.8)), mats.timberMat);
      top.position.y = 0.84;
      [-0.54, 0.54].forEach((lx) => {
        const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.8, 0.66)), mats.timberMat);
        leg.position.set(lx, 0.4, 0);
        group.add(leg);
      });
      const lamp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 8)), mats.emberMat);
      lamp.position.set(0.42, 1.0, -0.18);
      group.add(top, lamp);
    } else if (stType === 'silo') {
      const crate1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.72, 0.82)), mats.timberMat);
      crate1.position.y = 0.36;
      const ingot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.14, 0.18)), mats.brassMat);
      ingot.position.set(-0.18, 0.79, 0.08);
      const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), mats.crystalMat);
      crystal.position.set(0.22, 0.88, -0.05);
      group.add(crate1, ingot, crystal);
    } else if (stType === 'gem_altar') {
      const dais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.7, 0.24, 8)), mats.stoneTrimMat);
      dais.position.y = 0.12;
      const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.5, 0.62, 8)), mats.timberMat);
      pedestal.position.y = 0.55;
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.44, 0.03, 8, 22)), mats.brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.86;
      const tray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.09, 0.64)), mats.velvetMat);
      tray.position.y = 0.91;
      const socketAnvil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.09, 0.18)), mats.steelMat);
      socketAnvil.position.set(-0.24, 0.99, 0.14);
      const sampleRubyMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xbe123c,
          emissiveIntensity: 0.75,
          roughness: 0.18,
          metalness: 0.25,
        })
      );
      const sampleEmeraldMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x047857,
          emissiveIntensity: 0.75,
          roughness: 0.18,
          metalness: 0.25,
        })
      );
      const smallGem1 = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.065, 0)), sampleRubyMat);
      smallGem1.position.set(0.22, 1.0, 0.16);
      const smallGem2 = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.065, 0)), sampleEmeraldMat);
      smallGem2.position.set(0.32, 1.0, 0.02);
      const centerPrism = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.19, 0)), mats.crystalMat);
      centerPrism.position.set(0, 1.38, -0.02);
      centerPrism.userData.isSpinning = true;
      const lensRing1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.29, 0.02, 8, 24)), mats.brassMat);
      lensRing1.position.set(0, 1.38, -0.02);
      lensRing1.rotation.x = Math.PI / 3;
      lensRing1.userData.isSpinning = true;
      const lensRing2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.35, 0.015, 8, 24)), mats.brassMat);
      lensRing2.position.set(0, 1.38, -0.02);
      lensRing2.rotation.z = Math.PI / 4;
      lensRing2.userData.isSpinning = true;
      group.add(
        dais,
        pedestal,
        collar,
        tray,
        socketAnvil,
        smallGem1,
        smallGem2,
        centerPrism,
        lensRing1,
        lensRing2
      );
    } else {
      // Master Steel Anvil
      const stump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 0.56, 12)), mats.timberMat);
      stump.position.y = 0.28;
      const anvilBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.34, 0.3)), mats.steelMat);
      anvilBody.position.y = 0.73;
      const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.34, 8)), mats.steelMat);
      horn.rotation.z = Math.PI / 2;
      horn.position.set(-0.42, 0.76, 0);
      group.add(stump, anvilBody, horn);
    }
    hitSize = [1.25, 1.5, 1.1];
    hitOffset = [0, 0.75, 0];
    radius = 0.85;
  }

  return {
    group,
    hitSize,
    hitOffset,
    radius,
    standGearHitboxes,
    cleanup: () => {
      cancelled = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildAllShopStations(
  mats: ShopEnvironmentMaterials,
  maxAniso: number,
  coreTransforms?: Record<CoreStationId, StationTransform>,
  initialQuality: TextureQuality = 256
): {
  stations: Array<{
    id: CoreStationId;
    group: THREE.Group;
    hitSize: [number, number, number];
    hitOffset: [number, number, number];
    radius: number;
  }>;
  setTextureQuality: (quality: TextureQuality) => void;
  cleanup: () => void;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  let currentQuality: TextureQuality = initialQuality;
  let activeCodexTex = createCodexPageTexture(maxAniso, initialQuality);
  let activeBlueprintTex = createBlueprintSheetTexture(maxAniso, initialQuality);
  let activeFloorPlanTex = createFloorPlanBoardTexture(maxAniso, initialQuality);

  const codexMat = trackMat(new THREE.MeshStandardMaterial({ map: activeCodexTex, roughness: 0.85 }));
  const bpSheetMat = trackMat(new THREE.MeshStandardMaterial({ map: activeBlueprintTex, roughness: 0.78 }));
  const planMat = trackMat(new THREE.MeshStandardMaterial({ map: activeFloorPlanTex, roughness: 0.84 }));
  const coalDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.94 }));

  const tf = (id: CoreStationId, fallbackX: number, fallbackY: number, fallbackZ: number, fallbackRot = 0) => {
    const t = coreTransforms?.[id];
    return {
      x: t ? t.x : fallbackX,
      y: fallbackY,
      z: t ? t.z : fallbackZ,
      rotY: t ? t.rotY : fallbackRot,
    };
  };

  // 1. STONE HEARTH & MASTER ANVIL
  const forgeGroup = new THREE.Group();
  const fTf = tf('forge_anvil', -3.1, 0, -0.6, 0);
  forgeGroup.position.set(fTf.x, fTf.y, fTf.z);
  forgeGroup.rotation.y = fTf.rotY;

  const hearthPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.76, 2.2)), mats.stoneTrimMat);
  hearthPlinth.position.set(-0.7, 0.38, -0.5);
  const hearthLedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.1, 2.34)), mats.stoneTrimMat);
  hearthLedge.position.set(-0.7, 0.79, -0.5);

  [-1.3, 0.3].forEach((fz) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 1.15, 0.42)), mats.stoneTrimMat);
    pillar.position.set(-0.35, 1.38, fz);
    forgeGroup.add(pillar);
  });
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.25, 2.1)), mats.stoneTrimMat);
  backWall.position.set(-1.05, 1.42, -0.5);
  const hoodLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.46, 2.04)), mats.ironMat);
  hoodLintel.position.set(-0.7, 2.12, -0.5);
  const chimney = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.78, 2.1, 8)), mats.stoneTrimMat);
  chimney.position.set(-0.85, 3.35, -0.5);

  const coalBed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.22, 1.15)), mats.emberMat);
  coalBed.position.set(-0.24, 0.88, -0.5);
  const coalChunk = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.18, 0)), coalDarkMat);
  coalChunk.position.set(-0.18, 1.0, -0.32);

  const bellowsBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.24, 0.76)), mats.leatherMat);
  bellowsBase.position.set(-0.3, 0.94, 0.85);
  bellowsBase.rotation.z = -0.18;
  const bellowsNozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.08, 0.42, 10)), mats.brassMat);
  bellowsNozzle.rotation.x = Math.PI / 2;
  bellowsNozzle.position.set(-0.22, 0.92, 0.35);

  const stump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.45, 0.58, 14)), mats.timberMat);
  stump.position.set(0.85, 0.29, -0.2);
  const stumpBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 14)), mats.ironMat);
  stumpBand.position.set(0.85, 0.48, -0.2);

  const anvilShape = new THREE.Shape();
  anvilShape.moveTo(-0.32, 0.0);
  anvilShape.lineTo(0.32, 0.0);
  anvilShape.lineTo(0.24, 0.14);
  anvilShape.lineTo(0.14, 0.28);
  anvilShape.lineTo(0.38, 0.32);
  anvilShape.lineTo(0.38, 0.44);
  anvilShape.lineTo(-0.26, 0.44);
  anvilShape.lineTo(-0.56, 0.34);
  anvilShape.lineTo(-0.24, 0.26);
  anvilShape.lineTo(-0.22, 0.14);
  anvilShape.closePath();

  const anvilGeo = trackGeo(
    new THREE.ExtrudeGeometry(anvilShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    })
  );
  anvilGeo.center();
  const anvilMesh = new THREE.Mesh(anvilGeo, mats.steelMat);
  anvilMesh.rotation.y = Math.PI / 2;
  anvilMesh.position.set(0.85, 0.81, -0.2);

  const hotBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.038, 0.68)), mats.emberMat);
  hotBlade.position.set(0.85, 1.07, -0.22);
  hotBlade.rotation.y = 0.25;
  const hammerHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.1, 0.1)), mats.steelMat);
  hammerHead.position.set(0.98, 1.09, -0.5);
  const hammerShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.36, 8)), mats.timberMat);
  hammerShaft.rotation.z = Math.PI / 2;
  hammerShaft.position.set(0.82, 1.08, -0.5);

  const barrelPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.34, 0),
    new THREE.Vector2(0.41, 0.4),
    new THREE.Vector2(0.37, 0.84),
    new THREE.Vector2(0.33, 0.84),
    new THREE.Vector2(0.33, 0.74),
    new THREE.Vector2(0.01, 0.74),
  ];
  const quenchBarrel = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(barrelPts, 18)), mats.timberMat);
  quenchBarrel.position.set(0.92, 0, 0.96);
  [0.18, 0.64].forEach((hy) => {
    const hoop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.39, 0.018, 8, 22)), mats.ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(0.92, hy, 0.96);
    forgeGroup.add(hoop);
  });
  const quenchWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.34, 18)), mats.crystalMat);
  quenchWater.rotation.x = -Math.PI / 2;
  quenchWater.position.set(0.92, 0.76, 0.96);

  forgeGroup.add(
    hearthPlinth,
    hearthLedge,
    backWall,
    hoodLintel,
    chimney,
    coalBed,
    coalChunk,
    bellowsBase,
    bellowsNozzle,
    stump,
    stumpBand,
    anvilMesh,
    hotBlade,
    hammerHead,
    hammerShaft,
    quenchBarrel,
    quenchWater
  );

  // 2. CARVED CODEX LECTERN
  const dictGroup = new THREE.Group();
  const dTf = tf('dictionary_tome', 2.9, 0, 0.75, -Math.PI / 2);
  dictGroup.position.set(dTf.x, dTf.y, dTf.z);
  dictGroup.rotation.y = dTf.rotY;

  const lecPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.38, 0.1),
    new THREE.Vector2(0.2, 0.16),
    new THREE.Vector2(0.14, 0.45),
    new THREE.Vector2(0.18, 0.72),
    new THREE.Vector2(0.13, 0.95),
    new THREE.Vector2(0.28, 1.02),
    new THREE.Vector2(0.01, 1.02),
  ];
  const lecStand = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(lecPts, 14)), mats.timberMat);
  const lecDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.07, 0.58)), mats.timberMat);
  lecDesk.position.y = 1.05;
  lecDesk.rotation.x = 0.36;
  const tomeCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.06, 0.44)), mats.velvetMat);
  tomeCover.position.set(0, 1.1, 0.02);
  tomeCover.rotation.x = 0.36;
  const tomePages = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.39)), codexMat);
  tomePages.position.set(0, 1.13, 0.03);
  tomePages.rotation.x = 0.36;
  const tomeSeal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.08, 0)), mats.brassMat);
  tomeSeal.position.set(0, 1.44, 0.02);
  tomeSeal.userData.isSpinning = true;
  const sealRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.13, 0.012, 8, 20)), mats.crystalMat);
  sealRing.position.set(0, 1.44, 0.02);
  sealRing.rotation.x = Math.PI / 3;
  sealRing.userData.isSpinning = true;
  dictGroup.add(lecStand, lecDesk, tomeCover, tomePages, tomeSeal, sealRing);

  // 3. BLUEPRINT DRAFTING DESK
  const deskGroup = new THREE.Group();
  const dkTf = tf('drafting_desk', 3.2, 0, -1.8, -Math.PI / 2);
  deskGroup.position.set(dkTf.x, dkTf.y, dkTf.z);
  deskGroup.rotation.y = dkTf.rotY;

  [
    [-0.75, 0.42, -0.4],
    [0.75, 0.42, -0.4],
    [-0.75, 0.42, 0.4],
    [0.75, 0.42, 0.4],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.84, 0.11)), mats.timberMat);
    leg.position.set(lx, ly, lz);
    deskGroup.add(leg);
  });
  const stretcher = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.08, 0.1)), mats.timberMat);
  stretcher.position.set(0, 0.22, 0);
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.1, 1.05)), mats.timberMat);
  deskTop.position.y = 0.88;
  const bpSheet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.018, 0.68)), bpSheetMat);
  bpSheet.position.set(-0.18, 0.94, 0.04);
  bpSheet.rotation.y = 0.06;
  const weight1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.08)), mats.brassMat);
  weight1.position.set(-0.56, 0.97, -0.2);
  const lanternBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 10)), mats.brassMat);
  lanternBase.position.set(0.62, 0.96, -0.26);
  const deskLantern = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.22, 10)), mats.emberMat);
  deskLantern.position.set(0.62, 1.08, -0.26);
  const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.1, 10)), mats.brassMat);
  lanternCap.position.set(0.62, 1.24, -0.26);
  const scrollTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 12)), mats.parchmentMat);
  scrollTube.rotation.z = Math.PI / 2;
  scrollTube.position.set(0.5, 0.98, 0.26);
  deskGroup.add(stretcher, deskTop, bpSheet, weight1, lanternBase, deskLantern, lanternCap, scrollTube);

  // 4. MATERIAL VAULT CHEST
  const chestGroup = new THREE.Group();
  const cTf = tf('material_chest', -0.8, 0, -3.7, 0);
  chestGroup.position.set(cTf.x, cTf.y, cTf.z);
  chestGroup.rotation.y = cTf.rotY;

  const chestBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.68, 0.86)), mats.timberMat);
  chestBody.position.y = 0.34;
  const chestLid = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.43, 0.43, 1.44, 14, 1, false, 0, Math.PI)),
    mats.timberMat
  );
  chestLid.rotation.z = Math.PI / 2;
  chestLid.rotation.x = -0.65;
  chestLid.position.set(0, 0.72, -0.26);
  [-0.48, 0.48].forEach((bx) => {
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.72, 0.9)), mats.ironMat);
    band.position.set(bx, 0.35, 0);
    chestGroup.add(band);
  });
  const lockPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.04)), mats.brassMat);
  lockPlate.position.set(0, 0.56, 0.44);

  const ingotShape = new THREE.Shape();
  ingotShape.moveTo(-0.14, 0);
  ingotShape.lineTo(0.14, 0);
  ingotShape.lineTo(0.1, 0.1);
  ingotShape.lineTo(-0.1, 0.1);
  ingotShape.closePath();
  const ingotGeo = trackGeo(
    new THREE.ExtrudeGeometry(ingotShape, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 })
  );
  ingotGeo.center();

  const ingotGold1 = new THREE.Mesh(ingotGeo, mats.brassMat);
  ingotGold1.position.set(-0.3, 0.74, 0.08);
  ingotGold1.rotation.y = 0.25;
  const ingotGold2 = new THREE.Mesh(ingotGeo, mats.brassMat);
  ingotGold2.position.set(-0.22, 0.86, 0.08);
  const ingotSteel = new THREE.Mesh(ingotGeo, mats.steelMat);
  ingotSteel.position.set(0.24, 0.74, 0.12);
  ingotSteel.rotation.y = -0.35;

  const crateSide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 0.54, 0.74)), mats.timberMat);
  crateSide.position.set(1.18, 0.27, 0.12);
  const crystalMain = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), mats.crystalMat);
  crystalMain.scale.set(0.75, 1.45, 0.75);
  crystalMain.position.set(1.18, 0.72, 0.12);
  const crystalSub = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.15, 0)), mats.crystalMat);
  crystalSub.rotation.z = 0.45;
  crystalSub.position.set(1.36, 0.62, 0.22);
  chestGroup.add(chestBody, chestLid, lockPlate, ingotGold1, ingotGold2, ingotSteel, crateSide, crystalMain, crystalSub);

  // 5. MERCHANT COUNTER
  const counterGroup = new THREE.Group();
  const cntTf = tf('shop_counter', 0, 0, 2.75, 0);
  counterGroup.position.set(cntTf.x, cntTf.y, cntTf.z);
  counterGroup.rotation.y = cntTf.rotY;

  const counterBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 1.0, 0.78)), mats.timberMat);
  counterBase.position.y = 0.5;
  [-0.85, 0, 0.85].forEach((px) => {
    const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.7, 0.82)), mats.ironMat);
    panel.position.set(px, 0.5, 0);
    counterGroup.add(panel);
  });
  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.1, 0.92)), mats.timberMat);
  counterTop.position.y = 1.05;
  const ledger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.045, 0.34)), codexMat);
  ledger.position.set(-0.72, 1.12, 0.06);
  ledger.rotation.y = 0.18;

  const scalePost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 10)), mats.brassMat);
  scalePost.position.set(0.15, 1.3, -0.1);
  const scaleBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.024, 0.024)), mats.brassMat);
  scaleBeam.position.set(0.15, 1.48, -0.1);
  scaleBeam.rotation.z = 0.08;
  [-0.2, 0.2].forEach((sx) => {
    const pan = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.06, 0.025, 12)), mats.brassMat);
    pan.position.set(0.15 + sx, 1.28, -0.1);
    counterGroup.add(pan);
  });

  const velvetTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.04, 0.26)), mats.velvetMat);
  velvetTray.position.set(0.82, 1.12, 0.1);
  const trayDagger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.025, 0.045)), mats.steelMat);
  trayDagger.position.set(0.82, 1.15, 0.1);
  trayDagger.rotation.y = 0.2;
  const coinStack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.13, 14)), mats.brassMat);
  coinStack.position.set(-0.28, 1.16, 0.14);
  counterGroup.add(counterBase, counterTop, ledger, scalePost, scaleBeam, velvetTray, trayDagger, coinStack);

  // 6. GRAND SET PEDESTAL
  const pedGroup = new THREE.Group();
  const pTf = tf('display_pedestal', -3.1, 0, 3.1, 0);
  pedGroup.position.set(pTf.x, pTf.y, pTf.z);
  pedGroup.rotation.y = pTf.rotY;

  const pedDais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.78, 0.86, 0.2, 8)), mats.stoneTrimMat);
  pedDais.position.y = 0.1;
  const pedPts = [
    new THREE.Vector2(0.01, 0.2),
    new THREE.Vector2(0.55, 0.2),
    new THREE.Vector2(0.42, 0.34),
    new THREE.Vector2(0.32, 0.62),
    new THREE.Vector2(0.36, 0.92),
    new THREE.Vector2(0.52, 1.06),
    new THREE.Vector2(0.01, 1.06),
  ];
  const pedCol = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(pedPts, 8)), mats.stoneTrimMat);
  const pedCloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.1, 0.86)), mats.velvetMat);
  pedCloth.position.y = 1.11;
  const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.25, 2)), mats.crystalMat);
  orb.position.set(0, 1.62, 0);
  orb.userData.isSpinning = true;
  const orbRing1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.025, 10, 28)), mats.brassMat);
  orbRing1.position.set(0, 1.62, 0);
  orbRing1.rotation.x = Math.PI / 3;
  orbRing1.userData.isSpinning = true;
  const orbRing2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.43, 0.018, 10, 28)), mats.brassMat);
  orbRing2.position.set(0, 1.62, 0);
  orbRing2.rotation.z = Math.PI / 4;
  orbRing2.userData.isSpinning = true;
  pedGroup.add(pedDais, pedCol, pedCloth, orb, orbRing1, orbRing2);

  // 7. WALL-MOUNTED WORKSHOP FLOOR PLAN BOARD
  const boardGroup = new THREE.Group();
  const bTf = tf('layout_board', 4.45, 1.68, -2.3, 0);
  boardGroup.position.set(bTf.x, bTf.y, bTf.z);
  boardGroup.rotation.y = bTf.rotY;

  const boardFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.2, 1.6)), mats.timberMat);
  const boardMap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.98, 1.38)), planMat);
  boardMap.position.x = -0.05;
  const pin1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 8)), mats.emberMat);
  pin1.position.set(-0.09, 0.16, -0.22);
  const pin2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 8)), mats.crystalMat);
  pin2.position.set(-0.09, -0.1, 0.28);
  boardGroup.add(boardFrame, boardMap, pin1, pin2);

  const stations: Array<{
    id: CoreStationId;
    group: THREE.Group;
    hitSize: [number, number, number];
    hitOffset: [number, number, number];
    radius: number;
  }> = [
    { id: 'forge_anvil', group: forgeGroup, hitSize: [2.6, 2.4, 2.9], hitOffset: [0.2, 1.2, 0.0], radius: 1.35 },
    { id: 'dictionary_tome', group: dictGroup, hitSize: [1.1, 1.6, 1.0], hitOffset: [0, 0.8, 0], radius: 0.65 },
    { id: 'drafting_desk', group: deskGroup, hitSize: [1.9, 1.4, 1.2], hitOffset: [0, 0.7, 0], radius: 0.95 },
    { id: 'material_chest', group: chestGroup, hitSize: [2.5, 1.4, 1.2], hitOffset: [0.3, 0.65, 0], radius: 1.1 },
    { id: 'shop_counter', group: counterGroup, hitSize: [2.9, 2.3, 1.9], hitOffset: [0, 1.1, 0.4], radius: 1.3 },
    { id: 'display_pedestal', group: pedGroup, hitSize: [1.5, 2.1, 1.5], hitOffset: [0, 1.0, 0], radius: 0.85 },
    { id: 'layout_board', group: boardGroup, hitSize: [0.6, 1.4, 1.7], hitOffset: [-0.1, 0, 0], radius: 0.45 },
  ];

  for (let i = 0; i < stations.length; i++) {
    const grp = stations[i].group;
    grp.updateMatrixWorld(true);
    grp.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        _tmpStationBox.setFromObject(child);
        _tmpStationBox.getSize(_tmpStationSize);
        const maxDim = Math.max(_tmpStationSize.x, _tmpStationSize.y, _tmpStationSize.z);
        child.castShadow = maxDim >= 0.35;
        child.receiveShadow = true;
      }
    });
    mergeAndFreezeStaticGroup(grp, disposables, { keepRootDynamic: true });
    grp.updateMatrixWorld(true);
  }

  const setTextureQuality = (quality: TextureQuality) => {
    if (quality === currentQuality) return;
    currentQuality = quality;
    activeCodexTex.dispose();
    activeBlueprintTex.dispose();
    activeFloorPlanTex.dispose();

    activeCodexTex = createCodexPageTexture(maxAniso, quality);
    activeBlueprintTex = createBlueprintSheetTexture(maxAniso, quality);
    activeFloorPlanTex = createFloorPlanBoardTexture(maxAniso, quality);

    codexMat.map = activeCodexTex;
    codexMat.needsUpdate = true;
    bpSheetMat.map = activeBlueprintTex;
    bpSheetMat.needsUpdate = true;
    planMat.map = activeFloorPlanTex;
    planMat.needsUpdate = true;
  };

  return {
    stations,
    setTextureQuality,
    cleanup: () => {
      activeCodexTex.dispose();
      activeBlueprintTex.dispose();
      activeFloorPlanTex.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
