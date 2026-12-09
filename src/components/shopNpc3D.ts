import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  getModularAssetPaths,
  resolveModularLoadout,
  type NpcRole,
  type NpcTraits,
} from '../data/npcParts';

export type NpcAnimMode = 'idle' | 'walk';
export type NpcGesture = 'none' | 'nod' | 'greet' | 'inspect';

export interface ShopCustomerRig {
  group: THREE.Group;
  headPivot: THREE.Group;
  torsoPivot: THREE.Group;
  armRightPivot: THREE.Group;
  armLeftPivot: THREE.Group;
  legRightPivot: THREE.Group;
  legLeftPivot: THREE.Group;
  capePivot: THREE.Object3D | null;
  setHideHelmets: (hide: boolean) => void;
  setAnimationState?: (mode: NpcAnimMode) => void;
  triggerGesture?: (gesture: NpcGesture) => void;
  update: (mode: NpcAnimMode, elapsed: number, delta: number, walkPhase?: number) => void;
  cleanup: () => void;
}

// ------------------------------------------------------------------
// MODULE-LEVEL ASSET CACHES (Load each .gltf and .png texture once)
// ------------------------------------------------------------------
const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();

const gltfCache = new Map<string, Promise<GLTF>>();
const baseColorTexCache = new Map<string, Promise<THREE.Texture>>();
let cachedShadowTex: THREE.CanvasTexture | null = null;

function loadGltfCached(url: string): Promise<GLTF> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = gltfLoader.loadAsync(url).catch((err) => {
      gltfCache.delete(url);
      throw err;
    });
    gltfCache.set(url, pending);
  }
  return pending;
}

function loadBaseColorTexCached(url: string): Promise<THREE.Texture> {
  let pending = baseColorTexCache.get(url);
  if (!pending) {
    pending = textureLoader
      .loadAsync(url)
      .then((tex) => {
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.needsUpdate = true;
        return tex;
      })
      .catch((err) => {
        baseColorTexCache.delete(url);
        throw err;
      });
    baseColorTexCache.set(url, pending);
  }
  return pending;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(5, 7, 11, 0.58)');
  g.addColorStop(0.55, 'rgba(5, 7, 11, 0.25)');
  g.addColorStop(1, 'rgba(5, 7, 11, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedShadowTex = new THREE.CanvasTexture(canvas);
  cachedShadowTex.needsUpdate = true;
  return cachedShadowTex;
}

// ------------------------------------------------------------------
// COLOR & EXPRESSIVE FACE CANVAS GENERATOR
// ------------------------------------------------------------------
function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [205, 160, 125];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex: string, delta: number, alpha = 1): string {
  const [r, g, b] = parseHex(hex);
  const cr = Math.max(0, Math.min(255, Math.round(r + delta)));
  const cg = Math.max(0, Math.min(255, Math.round(g + delta)));
  const cb = Math.max(0, Math.min(255, Math.round(b + delta)));
  return alpha >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${alpha})`;
}

function mixHex(hexA: string, hexB: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  const cr = Math.round(r1 + (r2 - r1) * t);
  const cg = Math.round(g1 + (g2 - g1) * t);
  const cb = Math.round(b1 + (b2 - b1) * t);
  return alpha >= 0.999 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${alpha})`;
}

function createNpcFaceTexture(traits: NpcTraits): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const {
    skinTone,
    eyeStyle,
    eyeColor,
    browStyle,
    mouthStyle,
    hairColor,
    beardStyle,
    scarOrMark,
  } = traits;

  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, 512, 512);

  const faceShade = ctx.createRadialGradient(256, 236, 24, 256, 256, 150);
  faceShade.addColorStop(0, shadeHex(skinTone, 18));
  faceShade.addColorStop(0.58, skinTone);
  faceShade.addColorStop(1, mixHex(skinTone, '#2A130C', 0.32));
  ctx.fillStyle = faceShade;
  ctx.fillRect(0, 0, 512, 512);

  [208, 304].forEach((cx) => {
    const blush = ctx.createRadialGradient(cx, 276, 4, cx, 276, 30);
    blush.addColorStop(0, mixHex(skinTone, '#B91C1C', 0.24, 0.34));
    blush.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 34, 242, 68, 68);
  });

  [224, 288].forEach((ex) => {
    const sock = ctx.createRadialGradient(ex, 238, 4, ex, 238, 28);
    sock.addColorStop(0, mixHex(skinTone, '#2A140E', 0.45, 0.6));
    sock.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sock;
    ctx.fillRect(ex - 28, 210, 56, 56);
  });

  ctx.fillStyle = shadeHex(skinTone, 24, 0.45);
  ctx.fillRect(251, 228, 10, 38);
  ctx.fillStyle = mixHex(skinTone, '#2B130B', 0.42, 0.48);
  ctx.beginPath();
  ctx.ellipse(256, 274, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const eyeRy = eyeStyle % 3 === 1 ? 6.5 : 8.5;
  [224, 288].forEach((ex, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const slant = eyeStyle === 4 || eyeStyle === 9 ? -2.5 * dir : 0;

    ctx.beginPath();
    ctx.moveTo(ex - 16, 240 - slant);
    ctx.quadraticCurveTo(ex, 240 - eyeRy * 1.45, ex + 16, 240 + slant);
    ctx.quadraticCurveTo(ex, 240 + eyeRy * 1.35, ex - 16, 240 - slant);
    ctx.closePath();

    const sclera = ctx.createLinearGradient(ex, 230, ex, 250);
    sclera.addColorStop(0, '#CBD5E1');
    sclera.addColorStop(0.35, '#F8FAFC');
    sclera.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = sclera;
    ctx.fill();

    ctx.save();
    ctx.clip();

    const ig = ctx.createRadialGradient(ex - 1.5, 239, 1.5, ex, 240, 8.2);
    ig.addColorStop(0, shadeHex(eyeColor, 48));
    ig.addColorStop(0.6, eyeColor);
    ig.addColorStop(1, shadeHex(eyeColor, -55));
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ex, 240, 8.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(10,12,18,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#07090D';
    ctx.beginPath();
    ctx.arc(ex, 240, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 2.6, 237.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.strokeStyle = mixHex(skinTone, '#150B08', 0.82);
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 16, 240 - slant);
    ctx.quadraticCurveTo(ex, 240 - eyeRy * 1.48, ex + 16, 240 + slant);
    ctx.stroke();

    ctx.strokeStyle = mixHex(skinTone, '#2A140D', 0.45, 0.55);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ex - 13, 229);
    ctx.quadraticCurveTo(ex, 224, ex + 13, 229);
    ctx.stroke();
  });

  ctx.strokeStyle = shadeHex(hairColor, -14);
  ctx.lineWidth = browStyle > 3 ? 7.2 : 5.2;
  ctx.lineCap = 'round';
  [224, 288].forEach((bx, idx) => {
    const dir = idx === 0 ? -1 : 1;
    ctx.beginPath();
    if (browStyle % 4 === 1) {
      ctx.moveTo(bx - 16 * dir, 217);
      ctx.lineTo(bx + 16 * dir, 222);
    } else {
      ctx.moveTo(bx - 16, 220);
      ctx.quadraticCurveTo(bx, 212, bx + 16, 220);
    }
    ctx.stroke();
  });

  const ms = mouthStyle % 5;
  ctx.fillStyle = mixHex(skinTone, '#881337', 0.28, 0.55);
  ctx.beginPath();
  ctx.ellipse(256, 306, 16, 5.5, 0, 0, Math.PI);
  ctx.fill();

  ctx.strokeStyle = mixHex(skinTone, '#2B0E0D', 0.78);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  if (ms === 1 || ms === 2) {
    ctx.moveTo(234, 302);
    ctx.quadraticCurveTo(256, 314, 278, 300);
  } else if (ms === 3) {
    ctx.moveTo(234, 308);
    ctx.quadraticCurveTo(256, 298, 278, 308);
  } else {
    ctx.moveTo(234, 304);
    ctx.lineTo(278, 304);
  }
  ctx.stroke();

  if (beardStyle === 1) {
    ctx.fillStyle = shadeHex(hairColor, -14, 0.28);
    ctx.beginPath();
    ctx.ellipse(256, 326, 56, 42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (beardStyle >= 2) {
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.moveTo(220, 296);
    ctx.quadraticCurveTo(256, 286, 292, 296);
    ctx.lineTo(286, 303);
    ctx.quadraticCurveTo(256, 294, 226, 303);
    ctx.closePath();
    ctx.fill();
    if (beardStyle !== 5 && beardStyle !== 8) {
      ctx.beginPath();
      ctx.ellipse(256, 338, 46, 36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (scarOrMark === 1 || scarOrMark === 2) {
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(scarOrMark === 1 ? 282 : 212, scarOrMark === 1 ? 256 : 214);
    ctx.lineTo(scarOrMark === 1 ? 304 : 230, scarOrMark === 1 ? 294 : 278);
    ctx.stroke();
  } else if (scarOrMark === 3) {
    const sm = ctx.createRadialGradient(206, 274, 4, 206, 274, 22);
    sm.addColorStop(0, 'rgba(20,18,16,0.52)');
    sm.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sm;
    ctx.fillRect(182, 250, 48, 48);
  } else if (scarOrMark === 4) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(202, 266);
    ctx.lineTo(214, 254);
    ctx.lineTo(214, 280);
    ctx.stroke();
  } else if (scarOrMark === 8) {
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.arc(256, 192, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (scarOrMark === 9) {
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(192, 262);
    ctx.lineTo(216, 266);
    ctx.moveTo(296, 266);
    ctx.lineTo(320, 262);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ------------------------------------------------------------------
// PRE-ALLOCATED SCRATCH MATH (Zero per-frame GC pressure)
// ------------------------------------------------------------------
const _qDeltaX = new THREE.Quaternion();
const _qDeltaY = new THREE.Quaternion();
const _qDeltaZ = new THREE.Quaternion();
const _qCombined = new THREE.Quaternion();
const _localX = new THREE.Vector3(1, 0, 0);
const _worldAxisX = new THREE.Vector3(1, 0, 0);
const _worldAxisY = new THREE.Vector3(0, 1, 0);
const _worldAxisZ = new THREE.Vector3(0, 0, 1);
const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();

interface BoneDriver {
  bone: THREE.Bone;
  restQuat: THREE.Quaternion;
  restPos: THREE.Vector3;
  // Unit character-space X/Y/Z axes transformed into this bone's rest-local frame
  charX: THREE.Vector3;
  charY: THREE.Vector3;
  charZ: THREE.Vector3;
}

function makeBoneDriver(bone: THREE.Bone, rootQuatInv: THREE.Quaternion): BoneDriver {
  const worldRestQuat = new THREE.Quaternion();
  bone.getWorldQuaternion(worldRestQuat);
  const charRestInv = worldRestQuat.clone().premultiply(rootQuatInv).invert();

  return {
    bone,
    restQuat: bone.quaternion.clone(),
    restPos: bone.position.clone(),
    charX: _worldAxisX.clone().applyQuaternion(charRestInv).normalize(),
    charY: _worldAxisY.clone().applyQuaternion(charRestInv).normalize(),
    charZ: _worldAxisZ.clone().applyQuaternion(charRestInv).normalize(),
  };
}

/**
 * Applies character-space rotation deltas around X, Y, Z to a glTF bone.
 * Order applied in character space: Z (lateral drop/roll) -> X (sagittal swing/pitch) -> Y (axial twist/yaw).
 */
function setBoneCharRotation(driver: BoneDriver | undefined, rx: number, ry: number, rz: number) {
  if (!driver) return;
  _qCombined.copy(driver.restQuat);
  if (Math.abs(ry) > 1e-5) {
    _qDeltaY.setFromAxisAngle(driver.charY, ry);
    _qCombined.multiply(_qDeltaY);
  }
  if (Math.abs(rx) > 1e-5) {
    _qDeltaX.setFromAxisAngle(driver.charX, rx);
    _qCombined.multiply(_qDeltaX);
  }
  if (Math.abs(rz) > 1e-5) {
    _qDeltaZ.setFromAxisAngle(driver.charZ, rz);
    _qCombined.multiply(_qDeltaZ);
  }
  driver.bone.quaternion.copy(_qCombined);
}

/**
 * Applies a pure bone-local X hinge angle (elbows bend forward, knees bend backward).
 */
function setBoneLocalX(driver: BoneDriver | undefined, localRx: number, localRz = 0) {
  if (!driver) return;
  _qCombined.copy(driver.restQuat);
  if (Math.abs(localRx) > 1e-5) {
    _qDeltaX.setFromAxisAngle(_localX, localRx);
    _qCombined.multiply(_qDeltaX);
  }
  if (Math.abs(localRz) > 1e-5) {
    _qDeltaZ.setFromAxisAngle(driver.charZ, localRz);
    _qCombined.multiply(_qDeltaZ);
  }
  driver.bone.quaternion.copy(_qCombined);
}

// ------------------------------------------------------------------
// SCULPTED HEAD ATTACHMENT (Mounted inside master glTF Head bone)
// ------------------------------------------------------------------
function buildHeadAttachment(
  traits: NpcTraits,
  isFemale: boolean,
  hasHood: boolean,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  trackTex: <T extends THREE.Texture>(t: T) => T
) {
  const headHolder = new THREE.Group();
  headHolder.position.set(0, isFemale ? 0.068 : 0.072, 0.0);

  const faceTex = trackTex(createNpcFaceTexture(traits));
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: traits.skinTone, roughness: 0.68, metalness: 0.02 })
  );
  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.66, metalness: 0.02 })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: traits.hairColor, roughness: 0.84, metalness: 0.05 })
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.28, metalness: 0.88 })
  );

  // Neck bridge down into glTF shirt collar
  const neckMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.068, 0.14, 12)),
    skinMat
  );
  neckMesh.position.set(0, -0.09, -0.015);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  headHolder.add(neckMesh);

  // Cranium scaled snugly to fit cleanly inside Ranger Hood opening (~0.24m wide)
  const scaleFactor = isFemale ? 0.78 : 0.81;
  const craniumRoot = new THREE.Group();
  craniumRoot.scale.setScalar(scaleFactor);
  headHolder.add(craniumRoot);

  const headSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 22, 18)), faceMat);
  headSphere.scale.set(0.91, 1.04, 0.94);
  headSphere.rotation.y = -Math.PI / 2;
  headSphere.castShadow = true;
  headSphere.receiveShadow = true;
  craniumRoot.add(headSphere);

  const jawWidth = traits.faceShape === 1 || traits.faceShape === 7 ? 0.105 : 0.088;
  const jaw = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(jawWidth, 12, 10)), skinMat);
  jaw.scale.set(0.95, 0.84, 0.92);
  jaw.position.set(0, -0.075, 0.045);
  craniumRoot.add(jaw);

  const noseBridge = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.016, 0.04, 4, 8)),
    skinMat
  );
  noseBridge.rotation.x = -0.22;
  noseBridge.position.set(0, -0.004, 0.142);
  craniumRoot.add(noseBridge);

  [-0.136, 0.136].forEach((ex) => {
    const ear = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.03, 10, 8)), skinMat);
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(ex, 0.0, 0.0);
    craniumRoot.add(ear);
  });

  [-0.046, 0.046].forEach((bx, i) => {
    const brow = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.01, 0.034, 4, 6)), hairMat);
    brow.rotation.z = Math.PI / 2 + (i === 0 ? -0.1 : 0.1);
    brow.position.set(bx, 0.044, 0.132);
    craniumRoot.add(brow);
  });

  if (traits.beardStyle >= 2 && traits.beardStyle !== 5 && traits.beardStyle !== 8) {
    const beardLen =
      traits.beardStyle === 7
        ? 0.2
        : traits.beardStyle === 3 || traits.beardStyle === 4
        ? 0.155
        : 0.105;
    const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, beardLen, 12)), hairMat);
    beard.rotation.x = Math.PI;
    beard.scale.set(1.0, 1.0, 0.72);
    beard.position.set(0, -0.105 - beardLen * 0.28, 0.068);
    beard.castShadow = true;
    craniumRoot.add(beard);
  }

  if (traits.scarOrMark === 5 || traits.scarOrMark === 6) {
    const rimL = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.028, 0.005, 8, 16)), brassMat);
    rimL.position.set(0.05, 0.02, 0.14);
    craniumRoot.add(rimL);
    if (traits.scarOrMark === 6) {
      const rimR = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.028, 0.005, 8, 16)), brassMat);
      rimR.position.set(-0.05, 0.02, 0.14);
      craniumRoot.add(rimR);
    }
  }

  // Outer hair meshes (hidden when Ranger Head_Hood is actively displayed so hair doesn't clip)
  const hairGroup = new THREE.Group();
  craniumRoot.add(hairGroup);

  if (traits.hairStyle > 0) {
    const hairCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.156, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hairMat
    );
    hairCap.scale.set(0.94, 1.05, 0.98);
    hairCap.position.y = 0.015;
    hairCap.castShadow = true;
    hairGroup.add(hairCap);

    if (traits.hairStyle !== 12) {
      const fringe = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.036, 0.132, 6, 10)),
        hairMat
      );
      fringe.rotation.z = Math.PI / 2;
      fringe.position.set(0, 0.11, 0.095);
      hairGroup.add(fringe);
    }

    if (traits.hairStyle === 6) {
      const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 10, 8)), hairMat);
      bun.position.set(0, 0.18, -0.05);
      hairGroup.add(bun);
    } else if (
      traits.hairStyle === 3 ||
      traits.hairStyle === 4 ||
      traits.hairStyle === 8 ||
      traits.hairStyle === 10 ||
      traits.hairStyle === 11
    ) {
      const backMane = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.105, 0.15, 6, 10)),
        hairMat
      );
      backMane.position.set(0, -0.06, -0.086);
      hairGroup.add(backMane);
    }
  }

  // Front hair tuft kept visible under hoods when hairStyle > 0 && != balding
  const hoodFringe =
    hasHood && traits.hairStyle > 0 && traits.hairStyle !== 12
      ? new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.028, 0.11, 5, 8)), hairMat)
      : null;
  if (hoodFringe) {
    hoodFringe.rotation.z = Math.PI / 2;
    hoodFringe.position.set(0, 0.108, 0.082);
    craniumRoot.add(hoodFringe);
  }

  return {
    headHolder,
    hairGroup,
    hoodFringe,
  };
}

// ------------------------------------------------------------------
// MAIN BUILDER (Synchronous Rig Return + Async Modular glTF Hydration)
// ------------------------------------------------------------------
export function buildShopCustomer3D(
  traits: NpcTraits,
  hideHelmets = true,
  role?: NpcRole
): ShopCustomerRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // Soft Ground Contact Shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.76, 0.76)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  group.add(contactShadow);

  // Proxy pivots kept for backwards-compatible caller access
  const headPivot = new THREE.Group();
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.84, 0);
  const armRightPivot = new THREE.Group();
  const armLeftPivot = new THREE.Group();
  const legRightPivot = new THREE.Group();
  const legLeftPivot = new THREE.Group();
  group.add(torsoPivot, legRightPivot, legLeftPivot);
  torsoPivot.add(headPivot, armRightPivot, armLeftPivot);

  const modelRoot = new THREE.Group();
  group.add(modelRoot);

  const loadout = resolveModularLoadout(traits, role);
  const paths = getModularAssetPaths(loadout);
  const isFemale = loadout.gender === 'female';

  let disposed = false;
  let currentHideHelmets = hideHelmets;
  let currentMode: NpcAnimMode = 'idle';
  let blendWalk = 0;
  let smoothedHeadYaw = 0;
  let smoothedHeadPitch = 0;
  let gestureType: NpcGesture = 'none';
  let gestureTimer = 0;

  const phaseOffset = ((traits.faceShape * 1.7 + traits.hairStyle * 0.9) % 6.28);

  // Populated once async glTF assembly completes
  let hoodObjects: THREE.Object3D[] = [];
  let hairGroupRef: THREE.Group | null = null;
  let hoodFringeRef: THREE.Mesh | null = null;
  let drivers: Record<string, BoneDriver | undefined> = {};

  const syncHelmetVisibility = () => {
    const showHood = loadout.hasHood && !currentHideHelmets;
    for (let i = 0; i < hoodObjects.length; i++) {
      hoodObjects[i].visible = showHood;
    }
    if (hairGroupRef) {
      hairGroupRef.visible = !showHood;
    }
    if (hoodFringeRef) {
      hoodFringeRef.visible = showHood;
    }
  };

  const applyPose = (
    walkWeight: number,
    elapsed: number,
    walkPhase: number,
    headYaw: number,
    headPitch: number,
    gType: NpcGesture,
    gTime: number
  ) => {
    const pelvis = drivers.pelvis;
    const spine1 = drivers.spine_01;
    const spine2 = drivers.spine_02;
    const spine3 = drivers.spine_03;
    const neck = drivers.neck_01;
    const head = drivers.Head;
    const clavL = drivers.clavicle_l;
    const clavR = drivers.clavicle_r;
    const upperArmL = drivers.upperarm_l;
    const upperArmR = drivers.upperarm_r;
    const lowerArmL = drivers.lowerarm_l;
    const lowerArmR = drivers.lowerarm_r;
    const handL = drivers.hand_l;
    const handR = drivers.hand_r;
    const thighL = drivers.thigh_l;
    const thighR = drivers.thigh_r;
    const calfL = drivers.calf_l;
    const calfR = drivers.calf_r;
    const footL = drivers.foot_l;
    const footR = drivers.foot_r;

    if (!pelvis) return;

    const tIdle = elapsed + phaseOffset;
    const breath = Math.sin(tIdle * 2.1);
    const sway = Math.sin(tIdle * 0.95);

    // Gesture envelope (0 -> 1 -> 0 over ~1.1s)
    const gAmp = gType !== 'none' && gTime > 0 ? Math.sin(Math.min(1, 1 - gTime / 1.1) * Math.PI) : 0;
    const nodPitch = gType === 'nod' ? Math.sin(gTime * 11) * 0.18 * gAmp : 0;
    const greetLift = gType === 'greet' ? gAmp * 0.65 : 0;

    // 1. Pelvis vertical bob & counter-rotation
    // Note: glTF root is rotated -90° X, so pelvis.position.z is vertical height.
    const idleBob = breath * 0.005 * (1 - walkWeight);
    const walkBob = Math.abs(Math.cos(walkPhase)) * 0.028 * walkWeight;
    pelvis.bone.position.z = pelvis.restPos.z + idleBob + walkBob;
    pelvis.bone.position.x = pelvis.restPos.x + Math.sin(walkPhase) * 0.018 * walkWeight + sway * 0.008 * (1 - walkWeight);

    const pelvisYaw = Math.sin(walkPhase) * 0.085 * walkWeight + sway * 0.03 * (1 - walkWeight);
    const pelvisRoll = Math.cos(walkPhase) * 0.045 * walkWeight + sway * 0.015 * (1 - walkWeight);
    const pelvisPitch = 0.04 * walkWeight;
    setBoneCharRotation(pelvis, pelvisPitch, pelvisYaw, pelvisRoll);

    // 2. Spine breathing & opposite walk twist
    const spineTwist = -Math.sin(walkPhase) * 0.065 * walkWeight;
    setBoneCharRotation(spine1, breath * 0.014, spineTwist * 0.45, -pelvisRoll * 0.5);
    setBoneCharRotation(spine2, breath * 0.018 + (gType === 'inspect' ? 0.08 * gAmp : 0), spineTwist * 0.35, 0);
    setBoneCharRotation(spine3, breath * 0.022, spineTwist * 0.2, 0);

    // 3. Neck & Head look tracking + idle subtle micro-glance
    const microYaw = Math.sin(tIdle * 0.62) * 0.04 * (1 - walkWeight);
    const totalHeadYaw = THREE.MathUtils.clamp(headYaw + microYaw, -0.72, 0.72);
    const totalHeadPitch = THREE.MathUtils.clamp(headPitch + nodPitch + breath * 0.015, -0.38, 0.38);

    setBoneCharRotation(neck, totalHeadPitch * 0.35, totalHeadYaw * 0.35, 0);
    setBoneCharRotation(head, totalHeadPitch * 0.65, totalHeadYaw * 0.65, 0);

    // 4. Arms: Drop cleanly from glTF T-pose (+X/-X) down beside hips!
    // Left arm rests at +X, so zDrop = -1.28 rad around +Z brings it down & naturally relaxed beside thigh.
    // Right arm rests at -X, so zDrop = +1.28 rad around +Z brings it down & relaxed beside thigh.
    const baseDrop = isFemale ? 1.31 : 1.25;
    setBoneCharRotation(clavL, 0, 0, -0.14);
    setBoneCharRotation(clavR, 0, 0, 0.14);

    // Arm swing: negative charX rotation swings lowered arm FORWARD (+Z)
    const thighPitchL = -Math.sin(walkPhase) * 0.46 * walkWeight;
    const thighPitchR = Math.sin(walkPhase) * 0.46 * walkWeight;

    // Opposite arm swings forward (+arm matches opposite leg)
    const armSwingL = -thighPitchL * 0.92 + Math.sin(tIdle * 1.45) * 0.03 * (1 - walkWeight);
    const armSwingR = -thighPitchR * 0.92 - Math.sin(tIdle * 1.45) * 0.03 * (1 - walkWeight) - greetLift;

    const armPitchL = -0.05 + armSwingL;
    const armPitchR = -0.05 + armSwingR;

    setBoneCharRotation(upperArmL, armPitchL, 0, -baseDrop);
    setBoneCharRotation(upperArmR, armPitchR, 0, baseDrop + greetLift * 0.35);

    // Elbows bend strictly forward (+X in bone-local frame)
    const elbowL = 0.24 + walkWeight * (0.14 + Math.max(0, -armSwingL) * 0.55) + (1 - walkWeight) * 0.06;
    const elbowR = 0.24 + walkWeight * (0.14 + Math.max(0, -armSwingR) * 0.55) + (1 - walkWeight) * 0.06 + greetLift * 0.7;
    setBoneLocalX(lowerArmL, elbowL);
    setBoneLocalX(lowerArmR, elbowR);

    setBoneLocalX(handL, 0.08 + breath * 0.03);
    setBoneLocalX(handR, 0.08 - breath * 0.03);

    // 5. Legs: Sagittal swing + strictly backward knee bend (calf local +X >= 0)
    // thigh local +X rotates down leg BACKWARD (-Z); negative swings FORWARD (+Z)
    setBoneCharRotation(thighL, thighPitchL, 0, 0.025 * (1 - walkWeight));
    setBoneCharRotation(thighR, thighPitchR, 0, -0.025 * (1 - walkWeight));

    const kneeL = 0.05 + walkWeight * (0.06 + Math.max(0, Math.cos(walkPhase)) * 0.72);
    const kneeR = 0.05 + walkWeight * (0.06 + Math.max(0, -Math.cos(walkPhase)) * 0.72);
    setBoneLocalX(calfL, kneeL);
    setBoneLocalX(calfR, kneeR);

    setBoneLocalX(footL, -kneeL * 0.32 + Math.sin(walkPhase) * 0.14 * walkWeight);
    setBoneLocalX(footR, -kneeR * 0.32 - Math.sin(walkPhase) * 0.14 * walkWeight);
  };

  // Start async loading of modular glTF parts + wardrobe BaseColor PNGs
  Promise.all([
    loadGltfCached(paths.bodyUrl),
    loadGltfCached(paths.armsUrl),
    loadGltfCached(paths.legsUrl),
    loadGltfCached(paths.feetUrl),
    paths.hoodUrl ? loadGltfCached(paths.hoodUrl) : Promise.resolve(null),
    paths.pauldronUrl ? loadGltfCached(paths.pauldronUrl) : Promise.resolve(null),
    loadBaseColorTexCached(paths.peasantBaseColorUrl),
    loadBaseColorTexCached(paths.rangerBaseColorUrl),
  ])
    .then(([bodyGltf, armsGltf, legsGltf, feetGltf, hoodGltf, pauldronGltf, peasantTex, rangerTex]) => {
      if (disposed) return;

      const bodyScene = SkeletonUtils.clone(bodyGltf.scene);
      bodyScene.updateMatrixWorld(true);

      // Build master bone lookup from Body's skeleton
      const boneByName = new Map<string, THREE.Bone>();
      let masterArmature: THREE.Object3D = bodyScene;
      bodyScene.traverse((obj) => {
        if (obj.name === 'Armature') {
          masterArmature = obj;
        }
        if ((obj as THREE.Bone).isBone) {
          boneByName.set(obj.name, obj as THREE.Bone);
        }
      });

      const attachModularPart = (partGltf: GLTF | null, isHood = false) => {
        if (!partGltf) return;
        const cloned = SkeletonUtils.clone(partGltf.scene);
        const meshesToMove: THREE.SkinnedMesh[] = [];
        cloned.traverse((obj) => {
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
            meshesToMove.push(obj as THREE.SkinnedMesh);
          }
        });

        for (let i = 0; i < meshesToMove.length; i++) {
          const skinned = meshesToMove[i];
          const oldSkeleton = skinned.skeleton;
          if (oldSkeleton) {
            const remappedBones = oldSkeleton.bones.map((b) => boneByName.get(b.name) ?? b);
            const sharedSkeleton = new THREE.Skeleton(remappedBones, oldSkeleton.boneInverses);
            skinned.bind(sharedSkeleton, skinned.bindMatrix);
          }
          masterArmature.add(skinned);
          if (isHood) {
            hoodObjects.push(skinned);
          }
        }
      };

      attachModularPart(armsGltf, false);
      attachModularPart(legsGltf, false);
      attachModularPart(feetGltf, false);
      attachModularPart(hoodGltf, true);
      attachModularPart(pauldronGltf, false);

      // Clone materials per NPC instance & apply curated wardrobe BaseColor + skin tint
      bodyScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        const swapMaterial = (srcMat: THREE.Material): THREE.Material => {
          const mat = srcMat.clone() as THREE.MeshStandardMaterial;
          trackMat(mat);

          if (mat.name === 'MI_Peasant') {
            mat.map = peasantTex;
            mat.color.setHex(0xffffff);
            mat.needsUpdate = true;
          } else if (mat.name === 'MI_Ranger') {
            mat.map = rangerTex;
            mat.color.setHex(0xffffff);
            mat.needsUpdate = true;
          } else if (mat.name === 'MI_Regular_Male' || mat.name === 'MI_Regular_Female') {
            // Preserve painted texture brightness while blending subtle skin variation
            mat.color.set(loadout.skinTintHex);
            mat.color.lerp(new THREE.Color(0xffffff), 0.35);
            mat.needsUpdate = true;
          }
          return mat;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(swapMaterial);
        } else if (mesh.material) {
          mesh.material = swapMaterial(mesh.material);
        }
      });

      // Attach expressive head + hair/beard/eyewear inside master Head bone
      const headBone = boneByName.get('Head');
      if (headBone) {
        const headRig = buildHeadAttachment(
          traits,
          isFemale,
          loadout.hasHood,
          trackGeo,
          trackMat,
          trackTex
        );
        headBone.add(headRig.headHolder);
        hairGroupRef = headRig.hairGroup;
        hoodFringeRef = headRig.hoodFringe;
      }

      // Compute normalized scale (~1.77m male / ~1.69m female) excluding optional hood tip
      hoodObjects.forEach((hObj) => {
        hObj.visible = false;
      });
      bodyScene.updateMatrixWorld(true);
      _tmpBox.setFromObject(bodyScene);
      _tmpBox.getSize(_tmpSize);
      const rawHeight = _tmpSize.y > 0.5 ? _tmpSize.y : 1.74;
      const targetHeight = isFemale ? 1.69 : 1.77;
      const normScale = THREE.MathUtils.clamp(targetHeight / rawHeight, 0.88, 1.12);
      bodyScene.scale.setScalar(normScale);
      bodyScene.updateMatrixWorld(true);

      _tmpBox.setFromObject(bodyScene);
      if (Number.isFinite(_tmpBox.min.y)) {
        bodyScene.position.y = -_tmpBox.min.y;
      }

      modelRoot.add(bodyScene);
      bodyScene.updateMatrixWorld(true);

      // Precompute bone drivers with exact character-space axis conversions
      const rootWorldQuatInv = new THREE.Quaternion();
      modelRoot.getWorldQuaternion(rootWorldQuatInv);
      rootWorldQuatInv.invert();

      const trackedBoneNames = [
        'pelvis',
        'spine_01',
        'spine_02',
        'spine_03',
        'neck_01',
        'Head',
        'clavicle_l',
        'clavicle_r',
        'upperarm_l',
        'upperarm_r',
        'lowerarm_l',
        'lowerarm_r',
        'hand_l',
        'hand_r',
        'thigh_l',
        'thigh_r',
        'calf_l',
        'calf_r',
        'foot_l',
        'foot_r',
      ];

      drivers = {};
      for (let i = 0; i < trackedBoneNames.length; i++) {
        const name = trackedBoneNames[i];
        const b = boneByName.get(name);
        if (b) {
          drivers[name] = makeBoneDriver(b, rootWorldQuatInv);
        }
      }

      syncHelmetVisibility();
      // Immediately drop arms out of T-pose into natural idle stance on first frame
      applyPose(0, 0, 0, smoothedHeadYaw, smoothedHeadPitch, 'none', 0);
    })
    .catch((err) => {
      console.error('Failed to load modular NPC assets:', err);
    });

  const setHideHelmets = (hide: boolean) => {
    currentHideHelmets = hide;
    syncHelmetVisibility();
  };

  const setAnimationState = (mode: NpcAnimMode) => {
    currentMode = mode;
  };

  const triggerGesture = (gesture: NpcGesture) => {
    gestureType = gesture;
    gestureTimer = gesture === 'none' ? 0 : 1.1;
  };

  const update = (mode: NpcAnimMode, elapsed: number, delta: number, walkPhase = elapsed * 6.0) => {
    currentMode = mode;
    const safeDelta = Math.min(0.08, Math.max(0, delta));

    const targetWalk = currentMode === 'walk' ? 1 : 0;
    blendWalk = THREE.MathUtils.damp(blendWalk, targetWalk, 9, safeDelta);

    // Smoothly read any external headPivot rotation set by FirstPersonShop3D (player look-at)
    smoothedHeadYaw = THREE.MathUtils.damp(smoothedHeadYaw, headPivot.rotation.y, 8, safeDelta);
    smoothedHeadPitch = THREE.MathUtils.damp(smoothedHeadPitch, headPivot.rotation.x, 8, safeDelta);

    if (gestureTimer > 0) {
      gestureTimer = Math.max(0, gestureTimer - safeDelta);
      if (gestureTimer === 0) gestureType = 'none';
    }

    applyPose(
      blendWalk,
      elapsed,
      walkPhase,
      smoothedHeadYaw,
      smoothedHeadPitch,
      gestureType,
      gestureTimer
    );
  };

  return {
    group,
    headPivot,
    torsoPivot,
    armRightPivot,
    armLeftPivot,
    legRightPivot,
    legLeftPivot,
    capePivot: null,
    setHideHelmets,
    setAnimationState,
    triggerGesture,
    update,
    cleanup: () => {
      disposed = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}
