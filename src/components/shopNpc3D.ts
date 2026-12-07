import * as THREE from 'three';
import type { NpcTraits } from '../data/npcParts';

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
  cleanup: () => void;
}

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

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(5, 7, 11, 0.62)');
  g.addColorStop(0.55, 'rgba(5, 7, 11, 0.28)');
  g.addColorStop(1, 'rgba(5, 7, 11, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createClothWeaveTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle fabric weave
  ctx.fillStyle = shadeHex(baseHex, -18, 0.25);
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = shadeHex(baseHex, 14, 0.16);
  for (let x = 0; x < 256; x += 8) {
    ctx.fillRect(x, 0, 2, 256);
  }
  // Hem trim band near bottom
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 224, 256, 12);
  ctx.fillStyle = shadeHex(baseHex, -32);
  ctx.fillRect(0, 236, 256, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

  // Base skin fill
  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, 512, 512);

  // Sculpted radial lighting around front center (256, 252)
  const faceShade = ctx.createRadialGradient(256, 236, 24, 256, 256, 150);
  faceShade.addColorStop(0, shadeHex(skinTone, 18));
  faceShade.addColorStop(0.58, skinTone);
  faceShade.addColorStop(1, mixHex(skinTone, '#2A130C', 0.32));
  ctx.fillStyle = faceShade;
  ctx.fillRect(0, 0, 512, 512);

  // Cheekbone & temple depth + warm flush
  [208, 304].forEach((cx) => {
    const blush = ctx.createRadialGradient(cx, 276, 4, cx, 276, 30);
    blush.addColorStop(0, mixHex(skinTone, '#B91C1C', 0.24, 0.34));
    blush.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 34, 242, 68, 68);
  });

  // Recessed eye sockets + shaded nose bridge
  [224, 288].forEach((ex) => {
    const sock = ctx.createRadialGradient(ex, 238, 4, ex, 238, 28);
    sock.addColorStop(0, mixHex(skinTone, '#2A140E', 0.45, 0.6));
    sock.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sock;
    ctx.fillRect(ex - 28, 210, 56, 56);
  });

  // Nose bridge highlight & shadow
  ctx.fillStyle = shadeHex(skinTone, 24, 0.45);
  ctx.fillRect(251, 228, 10, 38);
  ctx.fillStyle = mixHex(skinTone, '#2B130B', 0.42, 0.48);
  ctx.beginPath();
  ctx.ellipse(256, 274, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Detailed Expressive Eyes (at x=224, 288, y=240)
  const eyeRy = eyeStyle % 3 === 1 ? 6.5 : 8.5;
  [224, 288].forEach((ex, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const slant = eyeStyle === 4 || eyeStyle === 9 ? -2.5 * dir : 0;

    // Sclera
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

    // Iris + limbal ring + pupil + catchlight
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

    // Lash line & upper lid crease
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

  // Eyebrows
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

  // Lips & Mouth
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

  // Facial hair shading on face
  if (beardStyle === 1) {
    ctx.fillStyle = shadeHex(hairColor, -14, 0.28);
    ctx.beginPath();
    ctx.ellipse(256, 326, 56, 42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (beardStyle >= 2) {
    ctx.fillStyle = hairColor;
    // Mustache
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

  // Scars, Runes & War Paint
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

export function buildShopCustomer3D(traits: NpcTraits, hideHelmets = true): ShopCustomerRig {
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

  const faceTex = trackTex(createNpcFaceTexture(traits));
  const clothTex = trackTex(createClothWeaveTexture(traits.outfitColor, '#D97706'));
  const shadowTex = trackTex(createContactShadowTexture());

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: traits.skinTone, roughness: 0.68, metalness: 0.02 }));
  const faceMat = trackMat(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.66, metalness: 0.02 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: traits.hairColor, roughness: 0.82, metalness: 0.06 }));
  const outfitMat = trackMat(new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.78, metalness: 0.06 }));
  const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.78, metalness: 0.08 }));
  const darkPantMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d212b, roughness: 0.88, metalness: 0.04 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9fb0c2, roughness: 0.24, metalness: 0.92 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.28, metalness: 0.88 }));
  const furMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95, metalness: 0.0 }));
  const cloakColor =
    traits.cloakOrPauldron === 7
      ? 0x7f1d1d
      : traits.cloakOrPauldron === 4
      ? 0x3b0764
      : 0x1e2430;
  const cloakMat = trackMat(new THREE.MeshStandardMaterial({ color: cloakColor, roughness: 0.86, side: THREE.DoubleSide }));
  const glowOrbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.9,
      roughness: 0.16,
    })
  );
  const flameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf97316,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    })
  );

  // Soft Ground Contact Shadow
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.76, 0.76)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  group.add(contactShadow);

  // ------------------------------------------------------------------
  // 1. ARTICULATED LEGS & SCULPTED BOOTS (Hip pivots at y = 0.84)
  // ------------------------------------------------------------------
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.115, 0.84, 0);

    const thigh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.082, 0.24, 6, 12)), darkPantMat);
    thigh.position.y = -0.2;

    const kneePad =
      traits.outfitStyle === 3 || traits.outfitStyle === 9
        ? new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 10, 8)), steelMat)
        : null;
    if (kneePad) {
      kneePad.position.set(0, -0.38, 0.035);
      pivot.add(kneePad);
    }

    const shin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.058, 0.34, 12)), leatherMat);
    shin.position.y = -0.56;

    const bootCuff = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.066, 0.016, 8, 14)), leatherMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.41;

    const bootFoot = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.058, 0.1, 6, 10)), leatherMat);
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.position.set(0, -0.78, 0.045);

    pivot.add(thigh, shin, bootCuff, bootFoot);
    group.add(pivot);
    return pivot;
  };

  const legLeftPivot = makeLeg(-1);
  const legRightPivot = makeLeg(1);

  // ------------------------------------------------------------------
  // 2. SCULPTED TORSO, TUNIC SKIRT, BELT POUCHES & CAPE
  // ------------------------------------------------------------------
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.84, 0);
  group.add(torsoPivot);

  const torsoPts = [
    new THREE.Vector2(0.01, -0.06),
    new THREE.Vector2(0.24, -0.04),
    new THREE.Vector2(0.20, 0.12),
    new THREE.Vector2(0.22, 0.32),
    new THREE.Vector2(0.26, 0.50),
    new THREE.Vector2(0.18, 0.61),
    new THREE.Vector2(0.01, 0.63),
  ];
  const isPlate = traits.outfitStyle === 3 || traits.outfitStyle === 9;
  const torsoMesh = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(torsoPts, 18)),
    isPlate ? steelMat : outfitMat
  );
  torsoMesh.scale.set(1.06, 1.0, 0.78);
  torsoPivot.add(torsoMesh);

  // Flared Tunic Skirt / Tasset Hem
  const skirtPts = [
    new THREE.Vector2(0.20, 0.12),
    new THREE.Vector2(0.23, 0.0),
    new THREE.Vector2(0.265, -0.18),
  ];
  const skirtMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(skirtPts, 18)), outfitMat);
  skirtMesh.scale.set(1.05, 1.0, 0.82);
  torsoPivot.add(skirtMesh);

  // Leather Apron / Surcoat Front Tabard
  if (traits.outfitStyle === 0 || traits.outfitStyle === 6 || traits.outfitStyle === 9) {
    const frontApron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.25, 0.56, 0.036)),
      traits.outfitStyle === 9 ? outfitMat : leatherMat
    );
    frontApron.position.set(0, 0.22, 0.17);
    torsoPivot.add(frontApron);
  }

  // Waist Belt + Brass Buckle + Side Satchel Pouch
  const belt = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.195, 0.036, 8, 22)), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.08, 0.84, 1);
  belt.position.y = 0.14;
  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.08, 0.035)), brassMat);
  buckle.position.set(0, 0.14, 0.195);
  const pouch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.11, 0.07)), leatherMat);
  pouch.position.set(-0.21, 0.07, 0.06);
  pouch.rotation.z = 0.15;
  torsoPivot.add(belt, buckle, pouch);

  // Cloak / Fur Collar / Layered Pauldrons
  let capePivot: THREE.Object3D | null = null;
  if (traits.cloakOrPauldron > 0) {
    if (traits.cloakOrPauldron === 1 || traits.cloakOrPauldron === 5 || traits.cloakOrPauldron === 8) {
      const furCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.19, 0.068, 10, 20)), furMat);
      furCollar.rotation.x = Math.PI / 2;
      furCollar.position.set(0, 0.57, 0);
      torsoPivot.add(furCollar);
    }
    if (traits.cloakOrPauldron === 3 || traits.cloakOrPauldron === 9) {
      [-1, 1].forEach((side) => {
        const pauldron = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
          steelMat
        );
        pauldron.position.set(side * 0.275, 0.52, 0);
        pauldron.rotation.z = -side * 0.45;
        const trim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.132, 0.015, 6, 16)), brassMat);
        trim.rotation.x = Math.PI / 2;
        trim.position.set(side * 0.275, 0.50, 0);
        trim.rotation.y = side * 0.45;
        torsoPivot.add(pauldron, trim);
      });
    }
    if (traits.cloakOrPauldron === 2 || traits.cloakOrPauldron === 4 || traits.cloakOrPauldron === 7) {
      const capeGeo = trackGeo(
        new THREE.CylinderGeometry(0.19, 0.39, 1.12, 14, 1, true, Math.PI * 0.66, Math.PI * 0.68)
      );
      const cape = new THREE.Mesh(capeGeo, cloakMat);
      cape.position.set(0, 0.02, -0.07);
      torsoPivot.add(cape);
      capePivot = cape;
    }
  }

  // ------------------------------------------------------------------
  // 3. SMOOTH CAPSULE ARMS, CUFFS, HANDS & PROPS
  // ------------------------------------------------------------------
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.275, 0.52, 0);

    const shoulderBall = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 10, 8)), outfitMat);
    const upper = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.056, 0.18, 6, 10)), outfitMat);
    upper.position.y = -0.13;
    const fore = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.048, 0.17, 6, 10)), leatherMat);
    fore.position.set(0, -0.34, 0.055);
    fore.rotation.x = -0.4;
    const cuff = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.052, 0.012, 6, 12)), brassMat);
    cuff.rotation.x = Math.PI / 2 - 0.4;
    cuff.position.set(0, -0.43, 0.095);
    const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 10, 8)), skinMat);
    hand.position.set(0, -0.47, 0.115);

    pivot.add(shoulderBall, upper, fore, cuff, hand);
    torsoPivot.add(pivot);
    return pivot;
  };

  const armLeftPivot = makeArm(-1);
  const armRightPivot = makeArm(1);

  if (traits.propItem === 2) {
    const lanFrame = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 8)), brassMat);
    lanFrame.position.set(0, -0.58, 0.14);
    const lanFlame = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.042, 0)), flameMat);
    lanFlame.position.set(0, -0.58, 0.14);
    armRightPivot.add(lanFrame, lanFlame);
  } else if (traits.propItem === 3) {
    const scrollMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe7d7b9, roughness: 0.85 }));
    const scroll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.25, 10)), scrollMat);
    scroll.rotation.x = Math.PI / 2;
    scroll.position.set(0, -0.48, 0.16);
    armRightPivot.add(scroll);
  } else if (traits.propItem === 5) {
    const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.075, 1)), glowOrbMat);
    orb.position.set(0, -0.44, 0.2);
    orb.userData.isSpinning = true;
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.105, 0.012, 8, 20)), brassMat);
    ring.position.set(0, -0.44, 0.2);
    ring.rotation.x = Math.PI / 3;
    armRightPivot.add(orb, ring);
  } else if (traits.propItem === 4 || traits.propItem === 6) {
    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8)), leatherMat);
    handle.rotation.x = Math.PI / 2.2;
    handle.position.set(0, -0.45, 0.22);
    const headIron = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(traits.propItem === 4 ? 0.24 : 0.14, 0.065, 0.075)),
      steelMat
    );
    headIron.position.set(0, -0.42, 0.4);
    armRightPivot.add(handle, headIron);
  }

  // ------------------------------------------------------------------
  // 4. NECK, JAWLINE, SCULPTED FACE & HAIR/BEARD/HEADWEAR
  // ------------------------------------------------------------------
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.066, 0.082, 0.14, 14)), skinMat);
  neck.position.set(0, 0.65, 0);
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, 0);
  torsoPivot.add(headPivot);

  // Cranium + Face Texture
  const headSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.155, 24, 20)), faceMat);
  headSphere.scale.set(0.92, 1.05, 0.96);
  headSphere.rotation.y = -Math.PI / 2;
  headPivot.add(headSphere);

  // Sculpted 3D Jaw / Chin block blended into lower face
  const jawWidth = traits.faceShape === 1 || traits.faceShape === 7 ? 0.11 : 0.092;
  const jaw = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(jawWidth, 14, 12)), skinMat);
  jaw.scale.set(0.95, 0.85, 0.95);
  jaw.position.set(0, -0.078, 0.048);
  headPivot.add(jaw);

  // 3D Sculpted Nose Bridge + Tip
  const noseBridge = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.017, 0.042, 4, 8)), skinMat);
  noseBridge.rotation.x = -0.22;
  noseBridge.position.set(0, -0.005, 0.148);
  headPivot.add(noseBridge);

  // 3D Ears
  [-0.142, 0.142].forEach((ex) => {
    const ear = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 10, 8)), skinMat);
    ear.scale.set(0.55, 1.12, 0.82);
    ear.position.set(ex, 0.0, 0.0);
    headPivot.add(ear);
  });

  // 3D Eyebrow Ridges
  [-0.048, 0.048].forEach((bx, i) => {
    const brow = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.01, 0.036, 4, 6)), hairMat);
    brow.rotation.z = Math.PI / 2 + (i === 0 ? -0.1 : 0.1);
    brow.position.set(bx, 0.046, 0.136);
    headPivot.add(brow);
  });

  // 3D Beard Volume (Sculpted Tapered Beard + Mustache)
  if (traits.beardStyle >= 2 && traits.beardStyle !== 5 && traits.beardStyle !== 8) {
    const beardLen = traits.beardStyle === 7 ? 0.22 : traits.beardStyle === 3 || traits.beardStyle === 4 ? 0.17 : 0.11;
    const beardGeo = trackGeo(new THREE.ConeGeometry(0.115, beardLen, 12));
    const beard = new THREE.Mesh(beardGeo, hairMat);
    beard.rotation.x = Math.PI;
    beard.scale.set(1.0, 1.0, 0.72);
    beard.position.set(0, -0.11 - beardLen * 0.28, 0.072);
    headPivot.add(beard);
  }

  // 3D Eyewear
  if (traits.scarOrMark === 5 || traits.scarOrMark === 6) {
    const rimL = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.03, 0.005, 8, 16)), brassMat);
    rimL.position.set(0.052, 0.022, 0.145);
    headPivot.add(rimL);
    if (traits.scarOrMark === 6) {
      const rimR = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.03, 0.005, 8, 16)), brassMat);
      rimR.position.set(-0.052, 0.022, 0.145);
      headPivot.add(rimR);
    }
  }

  // 3D Sculpted Hair Volume + Fringe + Back Locks
  const fullHelmCoversHair =
    traits.hatOrHelm === 3 ||
    traits.hatOrHelm === 5 ||
    traits.hatOrHelm === 6 ||
    traits.hatOrHelm === 7;
  const hairGroup = new THREE.Group();
  headPivot.add(hairGroup);

  if (traits.hairStyle > 0) {
    const hairCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.163, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hairMat
    );
    hairCap.scale.set(0.94, 1.06, 0.98);
    hairCap.position.y = 0.015;
    hairGroup.add(hairCap);

    // Swept front hair ridge
    if (traits.hairStyle !== 12) {
      const fringe = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.038, 0.14, 6, 10)), hairMat);
      fringe.rotation.z = Math.PI / 2;
      fringe.position.set(0, 0.115, 0.1);
      hairGroup.add(fringe);
    }

    if (traits.hairStyle === 6) {
      const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 12, 10)), hairMat);
      bun.position.set(0, 0.19, -0.05);
      hairGroup.add(bun);
    } else if (
      traits.hairStyle === 3 ||
      traits.hairStyle === 4 ||
      traits.hairStyle === 8 ||
      traits.hairStyle === 10 ||
      traits.hairStyle === 11
    ) {
      const backMane = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.11, 0.16, 6, 12)), hairMat);
      backMane.position.set(0, -0.06, -0.09);
      hairGroup.add(backMane);
    }
  }

  // 3D Headwear (12 styles)
  const helmetGroup = new THREE.Group();
  headPivot.add(helmetGroup);

  const h = traits.hatOrHelm;
  if (h === 1 || h === 10) {
    const cap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      h === 10 ? furMat : darkPantMat
    );
    cap.position.y = 0.025;
    helmetGroup.add(cap);
  } else if (h === 2) {
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.172, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      steelMat
    );
    dome.position.y = 0.025;
    const candle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.07, 8)), brassMat);
    candle.position.set(0, 0.21, 0.04);
    const flame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.026, 8, 8)), flameMat);
    flame.position.set(0, 0.26, 0.04);
    helmetGroup.add(dome, candle, flame);
  } else if (h === 3 || h === 6) {
    const hood = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.21, 0.3, 14)),
      h === 6 ? cloakMat : darkPantMat
    );
    hood.position.set(0, 0.1, -0.03);
    hood.rotation.x = -0.25;
    helmetGroup.add(hood);
  } else if (h === 4) {
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 20)), leatherMat);
    brim.position.y = 0.11;
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.15, 0.14, 14)), leatherMat);
    crown.position.y = 0.18;
    const plume = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.018, 0.15, 4, 8)), brassMat);
    plume.position.set(0.14, 0.22, -0.02);
    plume.rotation.z = -0.55;
    helmetGroup.add(brim, crown, plume);
  } else if (h === 5 || h === 7) {
    const helm = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      steelMat
    );
    helm.position.y = 0.02;
    helmetGroup.add(helm);
    if (h === 5) {
      const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.025, 16)), steelMat);
      brim.position.y = 0.07;
      helmetGroup.add(brim);
    }
  } else if (h === 9) {
    [-0.055, 0.055].forEach((gx) => {
      const gog = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 12)), brassMat);
      gog.rotation.x = Math.PI / 2;
      gog.position.set(gx, 0.1, 0.145);
      const lens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.034, 12)), glowOrbMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(gx, 0.1, 0.146);
      helmetGroup.add(gog, lens);
    });
  } else if (h === 11) {
    const circlet = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.155, 0.014, 8, 20)), brassMat);
    circlet.rotation.x = Math.PI / 2;
    circlet.position.y = 0.095;
    helmetGroup.add(circlet);
  }

  const setHideHelmets = (hide: boolean) => {
    helmetGroup.visible = !hide;
    hairGroup.visible = hide || !fullHelmCoversHair;
  };
  setHideHelmets(hideHelmets);

  return {
    group,
    headPivot,
    torsoPivot,
    armRightPivot,
    armLeftPivot,
    legRightPivot,
    legLeftPivot,
    capePivot,
    setHideHelmets,
    cleanup: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
