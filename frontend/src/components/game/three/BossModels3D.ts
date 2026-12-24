import * as THREE from 'three';
import {
  createBatWingGeometry,
  createCurvedHornGeometry,
  createDesertGoldMaterial,
  createDragonScaleMaterial,
  createEmissiveCoreMaterial,
  createIceCrystalMaterial,
  createMagmaMaterial,
  createMetallicArmorMaterial,
  createObsidianMaterial,
  createSandstoneMaterial,
  createSculptedTorsoGeometry,
  createSerratedBladeGeometry,
} from './engine';

export type BossCharacterKey =
  | 'sentinel'
  | 'dragon'
  | 'warden'
  | 'phantom'
  | 'titan'
  | 'overlord'
  | 'serpent'
  | 'architect'
  | 'scarab'
  | 'wendigo';

export type BossAnimationState = 'idle' | 'roar' | 'attack' | 'hit' | 'defeat';

export interface BossModel3DHandle {
  group: THREE.Group;
  update(t: number, state?: BossAnimationState, actionProgress?: number): void;
}

export type BossModel3D = BossModel3DHandle;

export const BOSS_ACCENT_COLORS: Record<BossCharacterKey, number> = {
  sentinel: 0xef4444,
  dragon: 0x22d3ee,
  warden: 0xa855f7,
  phantom: 0xf59e0b,
  titan: 0xff4500,
  overlord: 0xfbbf24,
  serpent: 0x22c55e,
  architect: 0xf97316,
  scarab: 0xf59e0b,
  wendigo: 0x38bdf8,
};

// ============================================================================
// Internal Rig & Material Snapshot Types (Zero Per-Frame Allocations)
// ============================================================================

interface EmissiveSnapshot {
  material: THREE.MeshStandardMaterial;
  baseColorHex: number;
  baseIntensity: number;
}

interface BossRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot?: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  lowerLeftWing?: THREE.Group;
  lowerRightWing?: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  leftForearm?: THREE.Group;
  rightForearm?: THREE.Group;
  tailSegments?: THREE.Group[];
  extraHeads?: THREE.Group[];
  orbitRing?: THREE.Group;
  orbitShards?: THREE.Object3D[];
  coreSnapshots: EmissiveSnapshot[];
  armorSnapshots: EmissiveSnapshot[];
  baseY: number;
  hovering?: boolean;
  wingBaseYaw: number;
  wingFlapAmp: number;
  rightArmBaseRot: [number, number, number];
  leftArmBaseRot: [number, number, number];
  customUpdate?: (t: number, state: BossAnimationState, progress: number) => void;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(v: number): number {
  const inv = 1 - clamp01(v);
  return 1 - inv * inv * inv;
}

function easeInOutQuad(v: number): number {
  const t = clamp01(v);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) * 0.5;
}

function snapshotMaterials(mats: THREE.MeshStandardMaterial[]): EmissiveSnapshot[] {
  return mats.map((material) => ({
    material,
    baseColorHex: material.emissive.getHex(),
    baseIntensity: material.emissiveIntensity,
  }));
}

// ============================================================================
// Sculpted Dark-Fantasy Geometry & Component Builders
// (LatheGeometry, ExtrudeGeometry, TubeGeometry + engine.ts procedural helpers)
// ============================================================================

/**
 * Builds a beveled diamond/chevron predatory eye slit mesh.
 */
function createPredatoryEyes(
  eyeMat: THREE.Material,
  spread = 0.13,
  y = 0.04,
  z = 0.25,
  scale = 1
): THREE.Group {
  const eyes = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.08 * scale, 0.025 * scale);
  shape.lineTo(0.0, 0.012 * scale);
  shape.lineTo(0.085 * scale, -0.028 * scale);
  shape.lineTo(0.015 * scale, -0.036 * scale);
  shape.lineTo(-0.065 * scale, -0.008 * scale);
  shape.closePath();

  const eyeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025 * scale,
    bevelEnabled: true,
    bevelThickness: 0.008 * scale,
    bevelSize: 0.006 * scale,
    bevelSegments: 1,
  });

  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * spread, y, z);
    if (side === -1) {
      eye.scale.x = -1;
    }
    eyes.add(eye);
  }
  return eyes;
}

/**
 * Builds a sculpted horned skull helmet with brow plates, fanged articulated jaw,
 * predatory glowing eyes, and curved TubeGeometry horns.
 */
function createSculptedSkullHelm(options: {
  armorMat: THREE.Material;
  skullMat: THREE.Material;
  eyeMat: THREE.Material;
  fangMat: THREE.Material;
  hornMat: THREE.Material;
  scale?: number;
  hornLength?: number;
  hornCurl?: number;
  snoutLength?: number;
  crownSpikes?: number;
}): { head: THREE.Group; jaw: THREE.Group } {
  const {
    armorMat,
    skullMat,
    eyeMat,
    fangMat,
    hornMat,
    scale = 1,
    hornLength = 0.72,
    hornCurl = 0.85,
    snoutLength = 0.22,
    crownSpikes = 0,
  } = options;

  const head = new THREE.Group();

  // Sculpted LatheGeometry cranium with narrowed cheekbones & domed brow
  const skullProfile = [
    new THREE.Vector2(0.02 * scale, -0.16 * scale),
    new THREE.Vector2(0.14 * scale, -0.12 * scale),
    new THREE.Vector2(0.21 * scale, -0.02 * scale),
    new THREE.Vector2(0.25 * scale, 0.1 * scale),
    new THREE.Vector2(0.23 * scale, 0.22 * scale),
    new THREE.Vector2(0.15 * scale, 0.3 * scale),
    new THREE.Vector2(0.01 * scale, 0.33 * scale),
  ];
  const craniumGeo = new THREE.LatheGeometry(skullProfile, 12);
  craniumGeo.scale(0.95, 1.0, 1.12);
  const cranium = new THREE.Mesh(craniumGeo, skullMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Extruded angular armored brow / helm visor ridge
  const browShape = new THREE.Shape();
  browShape.moveTo(-0.26 * scale, 0.05 * scale);
  browShape.lineTo(-0.18 * scale, 0.22 * scale);
  browShape.lineTo(0, 0.28 * scale);
  browShape.lineTo(0.18 * scale, 0.22 * scale);
  browShape.lineTo(0.26 * scale, 0.05 * scale);
  browShape.lineTo(0.16 * scale, 0.08 * scale);
  browShape.lineTo(0, 0.01 * scale);
  browShape.lineTo(-0.16 * scale, 0.08 * scale);
  browShape.closePath();

  const browGeo = new THREE.ExtrudeGeometry(browShape, {
    depth: 0.28 * scale,
    bevelEnabled: true,
    bevelThickness: 0.025 * scale,
    bevelSize: 0.018 * scale,
    bevelSegments: 2,
  });
  browGeo.translate(0, 0, -0.02 * scale);
  const brow = new THREE.Mesh(browGeo, armorMat);
  brow.position.set(0, 0.02 * scale, 0.02 * scale);
  brow.castShadow = true;
  head.add(brow);

  // Upper fanged snout / maxilla (ExtrudeGeometry)
  const snoutShape = new THREE.Shape();
  snoutShape.moveTo(-0.14 * scale, 0);
  snoutShape.lineTo(0.14 * scale, 0);
  snoutShape.lineTo(0.1 * scale, snoutLength * scale);
  snoutShape.lineTo(0, (snoutLength + 0.06) * scale);
  snoutShape.lineTo(-0.1 * scale, snoutLength * scale);
  snoutShape.closePath();

  const snoutGeo = new THREE.ExtrudeGeometry(snoutShape, {
    depth: 0.09 * scale,
    bevelEnabled: true,
    bevelThickness: 0.015 * scale,
    bevelSize: 0.012 * scale,
    bevelSegments: 1,
  });
  snoutGeo.rotateX(Math.PI * 0.5);
  const snout = new THREE.Mesh(snoutGeo, skullMat);
  snout.position.set(0, -0.02 * scale, 0.14 * scale);
  head.add(snout);

  // Upper curved fangs using createCurvedHornGeometry
  const fangGeo = createCurvedHornGeometry(0.13 * scale, 0.022 * scale, 0.35);
  for (const fx of [-0.09, -0.04, 0.04, 0.09]) {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.position.set(fx * scale, -0.09 * scale, (0.19 + snoutLength * 0.6) * scale);
    fang.rotation.x = Math.PI;
    head.add(fang);
  }

  // Predatory glowing eyes
  head.add(createPredatoryEyes(eyeMat, 0.115 * scale, 0.065 * scale, 0.25 * scale, scale));

  // Articulated lower jaw with lower tusks
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.11 * scale, 0.05 * scale);

  const jawShape = new THREE.Shape();
  jawShape.moveTo(-0.13 * scale, 0);
  jawShape.lineTo(0.13 * scale, 0);
  jawShape.lineTo(0.09 * scale, (snoutLength + 0.04) * scale);
  jawShape.lineTo(0, (snoutLength + 0.09) * scale);
  jawShape.lineTo(-0.09 * scale, (snoutLength + 0.04) * scale);
  jawShape.closePath();

  const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
    depth: 0.065 * scale,
    bevelEnabled: true,
    bevelThickness: 0.012 * scale,
    bevelSize: 0.01 * scale,
    bevelSegments: 1,
  });
  jawGeo.rotateX(Math.PI * 0.5);
  const jawMesh = new THREE.Mesh(jawGeo, skullMat);
  jawMesh.position.set(0, 0, 0.06 * scale);
  jaw.add(jawMesh);

  // Lower upward-curving tusks
  const tuskGeo = createCurvedHornGeometry(0.14 * scale, 0.024 * scale, 0.45);
  for (const side of [-1, 1] as const) {
    const tusk = new THREE.Mesh(tuskGeo, fangMat);
    tusk.position.set(side * 0.08 * scale, -0.02 * scale, (0.16 + snoutLength * 0.65) * scale);
    tusk.rotation.set(0.2, 0, -side * 0.18);
    jaw.add(tusk);
  }
  head.add(jaw);

  // Sweeping main horns via engine.ts createCurvedHornGeometry
  if (hornLength > 0) {
    const hornGeo = createCurvedHornGeometry(hornLength * scale, 0.072 * scale, hornCurl);
    for (const side of [-1, 1] as const) {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(side * 0.18 * scale, 0.2 * scale, -0.02 * scale);
      horn.rotation.set(-0.22, side * 0.35, -side * 0.52);
      if (side === -1) {
        horn.scale.x = -1;
      }
      horn.castShadow = true;
      head.add(horn);
    }
  }

  // Optional crown spikes along crest
  if (crownSpikes > 0) {
    const spikeGeo = createCurvedHornGeometry(0.32 * scale, 0.036 * scale, 0.35);
    for (let i = 0; i < crownSpikes; i += 1) {
      const ratio = crownSpikes === 1 ? 0 : (i / (crownSpikes - 1)) * 2 - 1;
      const spike = new THREE.Mesh(spikeGeo, hornMat);
      spike.position.set(ratio * 0.16 * scale, 0.28 * scale, 0.04 * scale - Math.abs(ratio) * 0.06 * scale);
      spike.rotation.set(-0.15, 0, -ratio * 0.38);
      spike.scale.setScalar(1.05 - Math.abs(ratio) * 0.25);
      head.add(spike);
    }
  }

  return { head, jaw };
}

/**
 * Builds an anatomical TubeGeometry ribcage & spine wrapping a glowing sculpted core.
 */
function createSculptedRibcage(
  boneMat: THREE.Material,
  coreMat: THREE.Material,
  scale = 1,
  ribPairs = 4
): THREE.Group {
  const cage = new THREE.Group();

  // S-curved spine column
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.45 * scale, -0.18 * scale),
    new THREE.Vector3(0, -0.15 * scale, -0.24 * scale),
    new THREE.Vector3(0, 0.18 * scale, -0.22 * scale),
    new THREE.Vector3(0, 0.45 * scale, -0.12 * scale),
  ]);
  const spine = new THREE.Mesh(
    new THREE.TubeGeometry(spineCurve, 14, 0.065 * scale, 7, false),
    boneMat
  );
  cage.add(spine);

  // Curved rib pairs wrapping from spine to sternum
  for (let i = 0; i < ribPairs; i += 1) {
    const t = i / Math.max(1, ribPairs - 1);
    const y = (-0.24 + t * 0.56) * scale;
    const width = (0.28 + Math.sin(t * Math.PI * 0.85) * 0.16) * scale;
    const depth = (0.24 + Math.sin(t * Math.PI * 0.85) * 0.08) * scale;

    for (const side of [-1, 1] as const) {
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, y + 0.03 * scale, -0.2 * scale),
        new THREE.Vector3(side * width * 0.85, y + 0.01 * scale, -0.06 * scale),
        new THREE.Vector3(side * width, y - 0.04 * scale, depth * 0.45),
        new THREE.Vector3(side * width * 0.28, y - 0.07 * scale, depth),
      ]);
      const rib = new THREE.Mesh(
        new THREE.TubeGeometry(ribCurve, 12, 0.028 * scale, 6, false),
        boneMat
      );
      cage.add(rib);
    }
  }

  // Sculpted LatheGeometry glowing heart/soul crystal inside ribcage
  const coreProfile = [
    new THREE.Vector2(0.005 * scale, -0.24 * scale),
    new THREE.Vector2(0.11 * scale, -0.12 * scale),
    new THREE.Vector2(0.16 * scale, 0.04 * scale),
    new THREE.Vector2(0.1 * scale, 0.2 * scale),
    new THREE.Vector2(0.005 * scale, 0.28 * scale),
  ];
  const core = new THREE.Mesh(new THREE.LatheGeometry(coreProfile, 8), coreMat);
  core.position.set(0, 0.04 * scale, 0.02 * scale);
  cage.add(core);

  return cage;
}

/**
 * Builds an articulated jagged bat/dragon wing with engine.ts createBatWingGeometry,
 * TubeGeometry bone spars, finger ribs, and an upper wing-tip talon.
 */
function createArticulatedWing(
  boneMat: THREE.Material,
  membraneMat: THREE.Material,
  side: -1 | 1,
  span = 1.65,
  height = 1.15
): THREE.Group {
  const wing = new THREE.Group();

  // Extruded beveled cambered membrane from engine.ts
  const memGeo = createBatWingGeometry(span, height);
  const mem = new THREE.Mesh(memGeo, membraneMat);
  mem.castShadow = true;
  if (side === -1) {
    mem.scale.x = -1;
  }
  wing.add(mem);

  // Leading-edge curved wing arm bone (TubeGeometry)
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.03),
    new THREE.Vector3(side * span * 0.24, height * 0.36, 0.06),
    new THREE.Vector3(side * span * 0.48, height * 0.56, 0.04),
    new THREE.Vector3(side * span * 0.98, height * 0.26, -span * 0.14),
  ]);
  const armBone = new THREE.Mesh(
    new THREE.TubeGeometry(armCurve, 16, Math.max(0.03, span * 0.028), 7, false),
    boneMat
  );
  wing.add(armBone);

  // 3 radiating finger bone ribs supporting the scalloped trailing bays
  const wrist = new THREE.Vector3(side * span * 0.48, height * 0.54, 0.03);
  const fingerTips = [
    new THREE.Vector3(side * span * 0.74, -height * 0.32, -span * 0.05),
    new THREE.Vector3(side * span * 0.46, -height * 0.44, 0.02),
    new THREE.Vector3(side * span * 0.18, -height * 0.4, 0.04),
  ];
  for (const tip of fingerTips) {
    const mid = wrist.clone().lerp(tip, 0.5);
    mid.z += 0.05;
    const fCurve = new THREE.CatmullRomCurve3([wrist, mid, tip]);
    const finger = new THREE.Mesh(
      new THREE.TubeGeometry(fCurve, 10, Math.max(0.016, span * 0.014), 6, false),
      boneMat
    );
    wing.add(finger);
  }

  // Curved upper wing-thumb claw
  const talon = new THREE.Mesh(
    createCurvedHornGeometry(height * 0.28, Math.max(0.025, span * 0.022), 0.7),
    boneMat
  );
  talon.position.set(side * span * 0.48, height * 0.56, 0.04);
  talon.rotation.set(0.35, 0, -side * 0.32);
  if (side === -1) talon.scale.x = -1;
  wing.add(talon);

  return wing;
}

/**
 * Builds a layered, curved dark-fantasy spiked pauldron using partial LatheGeometry
 * shells and curved horns.
 */
function createSculptedPauldron(
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  spikeMat: THREE.Material,
  side: -1 | 1,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();

  // Curved armored shoulder shell (partial LatheGeometry dome)
  const shellProfile = [
    new THREE.Vector2(0.06 * scale, 0.22 * scale),
    new THREE.Vector2(0.24 * scale, 0.18 * scale),
    new THREE.Vector2(0.34 * scale, 0.04 * scale),
    new THREE.Vector2(0.38 * scale, -0.14 * scale),
    new THREE.Vector2(0.32 * scale, -0.22 * scale),
  ];
  const shellGeo = new THREE.LatheGeometry(shellProfile, 10, -Math.PI * 0.65, Math.PI * 1.3);
  const shell = new THREE.Mesh(shellGeo, armorMat);
  shell.rotation.y = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
  shell.castShadow = true;
  g.add(shell);

  // Lower overlapping lame plate
  const lameGeo = new THREE.LatheGeometry(shellProfile, 8, -Math.PI * 0.55, Math.PI * 1.1);
  const lame = new THREE.Mesh(lameGeo, trimMat);
  lame.position.set(side * 0.08 * scale, -0.14 * scale, 0);
  lame.scale.set(0.95, 0.65, 0.95);
  lame.rotation.y = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
  g.add(lame);

  // 3 curved shoulder spikes
  const hornGeo = createCurvedHornGeometry(0.42 * scale, 0.048 * scale, 0.65);
  const spikeOffsets: [number, number, number, number, number][] = [
    [side * 0.14, 0.18, 0.0, -side * 0.42, 0],
    [side * 0.28, 0.06, 0.12, -side * 0.82, 0.22],
    [side * 0.24, 0.08, -0.13, -side * 0.72, -0.22],
  ];
  for (const [x, y, z, rz, rx] of spikeOffsets) {
    const spike = new THREE.Mesh(hornGeo, spikeMat);
    spike.position.set(x * scale, y * scale, z * scale);
    spike.rotation.set(rx, 0, rz);
    if (side === -1) spike.scale.x = -1;
    g.add(spike);
  }

  return g;
}

/**
 * Builds a 2-joint articulated clawed arm (shoulderPivot -> elbowPivot -> clawed hand)
 * using LatheGeometry armored segments and curved TubeGeometry talons.
 */
function createArticulatedArm(options: {
  armorMat: THREE.Material;
  jointMat: THREE.Material;
  clawMat: THREE.Material;
  side: -1 | 1;
  scale?: number;
  upperLen?: number;
  forearmLen?: number;
  weapon?: THREE.Object3D;
}): { shoulderPivot: THREE.Group; elbowPivot: THREE.Group; handAnchor: THREE.Group } {
  const {
    armorMat,
    jointMat,
    clawMat,
    side,
    scale = 1,
    upperLen = 0.56,
    forearmLen = 0.54,
    weapon,
  } = options;

  const shoulderPivot = new THREE.Group();

  // Tapered sculpted bicep armor
  const upperProfile = [
    new THREE.Vector2(0.08 * scale, 0),
    new THREE.Vector2(0.13 * scale, -upperLen * 0.28 * scale),
    new THREE.Vector2(0.115 * scale, -upperLen * 0.72 * scale),
    new THREE.Vector2(0.085 * scale, -upperLen * scale),
  ];
  const upperMesh = new THREE.Mesh(new THREE.LatheGeometry(upperProfile, 9), armorMat);
  upperMesh.castShadow = true;
  shoulderPivot.add(upperMesh);

  // Elbow pivot + flared vambrace spike
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -upperLen * scale, 0);
  shoulderPivot.add(elbowPivot);

  const elbowSpike = new THREE.Mesh(
    createCurvedHornGeometry(0.24 * scale, 0.036 * scale, 0.4),
    jointMat
  );
  elbowSpike.position.set(side * 0.05 * scale, 0.02 * scale, -0.08 * scale);
  elbowSpike.rotation.set(-1.1, 0, -side * 0.3);
  elbowPivot.add(elbowSpike);

  // Sculpted gauntlet forearm
  const foreProfile = [
    new THREE.Vector2(0.085 * scale, 0),
    new THREE.Vector2(0.125 * scale, -forearmLen * 0.35 * scale),
    new THREE.Vector2(0.11 * scale, -forearmLen * 0.78 * scale),
    new THREE.Vector2(0.075 * scale, -forearmLen * scale),
  ];
  const foreMesh = new THREE.Mesh(new THREE.LatheGeometry(foreProfile, 9), armorMat);
  foreMesh.castShadow = true;
  elbowPivot.add(foreMesh);

  // Clawed hand anchor
  const handAnchor = new THREE.Group();
  handAnchor.position.set(0, -forearmLen * scale, 0);
  elbowPivot.add(handAnchor);

  const clawGeo = createCurvedHornGeometry(0.22 * scale, 0.022 * scale, 0.85);
  for (let i = 0; i < 4; i += 1) {
    const spread = (i - 1.5) * 0.042 * scale;
    const claw = new THREE.Mesh(clawGeo, clawMat);
    claw.position.set(spread, -0.02 * scale, (i === 0 ? -0.03 : 0.035) * scale);
    claw.rotation.set(Math.PI + 0.35, 0, spread * 1.4);
    handAnchor.add(claw);
  }

  if (weapon) {
    handAnchor.add(weapon);
  }

  return { shoulderPivot, elbowPivot, handAnchor };
}

/**
 * Builds an armored dark-fantasy leg with sculpted thigh, spiked knee guard,
 * tapered greave, and clawed sabaton foot.
 */
function createSculptedLeg(
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  side: -1 | 1,
  scale = 1
): THREE.Group {
  const leg = new THREE.Group();

  const thighProfile = [
    new THREE.Vector2(0.15 * scale, 0),
    new THREE.Vector2(0.17 * scale, -0.22 * scale),
    new THREE.Vector2(0.12 * scale, -0.5 * scale),
  ];
  const thigh = new THREE.Mesh(new THREE.LatheGeometry(thighProfile, 9), armorMat);
  thigh.castShadow = true;
  leg.add(thigh);

  // Flared knee-guard spike
  const kneeSpike = new THREE.Mesh(
    createCurvedHornGeometry(0.24 * scale, 0.042 * scale, 0.4),
    trimMat
  );
  kneeSpike.position.set(0, -0.48 * scale, 0.12 * scale);
  kneeSpike.rotation.x = 0.65;
  leg.add(kneeSpike);

  // Tapered armored greave
  const greaveProfile = [
    new THREE.Vector2(0.115 * scale, -0.48 * scale),
    new THREE.Vector2(0.145 * scale, -0.68 * scale),
    new THREE.Vector2(0.13 * scale, -0.92 * scale),
    new THREE.Vector2(0.16 * scale, -1.04 * scale),
  ];
  const greave = new THREE.Mesh(new THREE.LatheGeometry(greaveProfile, 9), armorMat);
  greave.castShadow = true;
  leg.add(greave);

  // Clawed sabaton foot
  const footShape = new THREE.Shape();
  footShape.moveTo(-0.12 * scale, -0.1 * scale);
  footShape.lineTo(0.12 * scale, -0.1 * scale);
  footShape.lineTo(0.15 * scale, 0.24 * scale);
  footShape.lineTo(0, 0.34 * scale);
  footShape.lineTo(-0.15 * scale, 0.24 * scale);
  footShape.closePath();

  const footGeo = new THREE.ExtrudeGeometry(footShape, {
    depth: 0.08 * scale,
    bevelEnabled: true,
    bevelThickness: 0.02 * scale,
    bevelSize: 0.015 * scale,
    bevelSegments: 1,
  });
  footGeo.rotateX(Math.PI * 0.5);
  const foot = new THREE.Mesh(footGeo, trimMat);
  foot.position.set(side * 0.01 * scale, -1.0 * scale, 0.04 * scale);
  leg.add(foot);

  return leg;
}

/**
 * Builds a multi-segment articulated armored tail with dorsal spines.
 */
function createArmoredTail(
  scaleMat: THREE.Material,
  spikeMat: THREE.Material,
  segmentCount = 6,
  scale = 1
): { root: THREE.Group; segments: THREE.Group[] } {
  const root = new THREE.Group();
  const segments: THREE.Group[] = [];
  let parent: THREE.Object3D = root;

  for (let i = 0; i < segmentCount; i += 1) {
    const ratio = i / segmentCount;
    const radius = (0.14 * (1 - ratio * 0.72)) * scale;
    const segLen = (0.3 * (1 - ratio * 0.22)) * scale;

    const segPivot = new THREE.Group();
    if (i > 0) {
      segPivot.position.set(0, -0.02 * scale, -segLen * 0.92);
    }

    const segProfile = [
      new THREE.Vector2(radius * 0.95, 0),
      new THREE.Vector2(radius * 1.1, segLen * 0.45),
      new THREE.Vector2(radius * 0.72, segLen),
    ];
    const segGeo = new THREE.LatheGeometry(segProfile, 8);
    segGeo.rotateX(-Math.PI * 0.5);
    const segMesh = new THREE.Mesh(segGeo, scaleMat);
    segPivot.add(segMesh);

    const dorsalSpike = new THREE.Mesh(
      createCurvedHornGeometry(0.18 * (1 - ratio * 0.45) * scale, 0.025 * scale, 0.5),
      spikeMat
    );
    dorsalSpike.position.set(0, radius * 0.85, -segLen * 0.45);
    dorsalSpike.rotation.x = -0.45;
    segPivot.add(dorsalSpike);

    parent.add(segPivot);
    segments.push(segPivot);
    parent = segPivot;
  }

  return { root, segments };
}

/**
 * Builds orbiting beveled rune tablets + a glowing TubeGeometry arcane ring.
 */
function createOrbitingRunes(
  runeMat: THREE.Material,
  chainMat: THREE.Material,
  count: number,
  radius: number,
  yCenter: number,
  scale = 1
): { container: THREE.Group; shards: THREE.Object3D[] } {
  const container = new THREE.Group();
  container.position.y = yCenter;
  const shards: THREE.Object3D[] = [];

  // Beveled diamond rune tablet
  const rShape = new THREE.Shape();
  rShape.moveTo(0, 0.18 * scale);
  rShape.lineTo(0.08 * scale, 0.06 * scale);
  rShape.lineTo(0.055 * scale, -0.14 * scale);
  rShape.lineTo(0, -0.22 * scale);
  rShape.lineTo(-0.055 * scale, -0.14 * scale);
  rShape.lineTo(-0.08 * scale, 0.06 * scale);
  rShape.closePath();

  const runeGeo = new THREE.ExtrudeGeometry(rShape, {
    depth: 0.024 * scale,
    bevelEnabled: true,
    bevelThickness: 0.01 * scale,
    bevelSize: 0.008 * scale,
    bevelSegments: 1,
  });
  runeGeo.translate(0, 0, -0.012 * scale);

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const rune = new THREE.Mesh(runeGeo, runeMat);
    rune.position.set(
      Math.cos(angle) * radius,
      ((i % 2) * 2 - 1) * 0.12 * scale,
      Math.sin(angle) * radius
    );
    rune.rotation.y = -angle + Math.PI * 0.5;
    container.add(rune);
    shards.push(rune);
  }

  // Subtle twisted chain/sigil ring
  const ringPts: THREE.Vector3[] = [];
  const segs = 28;
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    ringPts.push(
      new THREE.Vector3(
        Math.cos(a) * radius * 0.96,
        Math.sin(a * 4) * 0.05 * scale,
        Math.sin(a) * radius * 0.96
      )
    );
  }
  const ringCurve = new THREE.CatmullRomCurve3(ringPts, true);
  const ringMesh = new THREE.Mesh(
    new THREE.TubeGeometry(ringCurve, 40, 0.016 * scale, 6, true),
    chainMat
  );
  container.add(ringMesh);

  return { container, shards };
}

// ============================================================================
// 5 Distinct Extruded / Lathed Dark-Fantasy Boss Weapons
// ============================================================================

function createSerratedGreatsword(
  bladeMat: THREE.Material,
  edgeMat: THREE.Material,
  hiltMat: THREE.Material,
  scale = 1
): THREE.Group {
  const weapon = new THREE.Group();

  // Sculpted LatheGeometry pommel + grip
  const hiltProfile = [
    new THREE.Vector2(0.01 * scale, -0.42 * scale),
    new THREE.Vector2(0.065 * scale, -0.36 * scale),
    new THREE.Vector2(0.032 * scale, -0.28 * scale),
    new THREE.Vector2(0.036 * scale, 0.0),
  ];
  weapon.add(new THREE.Mesh(new THREE.LatheGeometry(hiltProfile, 8), hiltMat));

  // Winged beveled crossguard
  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.34 * scale, 0.08 * scale);
  guardShape.lineTo(-0.12 * scale, -0.02 * scale);
  guardShape.lineTo(0, -0.05 * scale);
  guardShape.lineTo(0.12 * scale, -0.02 * scale);
  guardShape.lineTo(0.34 * scale, 0.08 * scale);
  guardShape.lineTo(0.18 * scale, 0.1 * scale);
  guardShape.lineTo(0, 0.05 * scale);
  guardShape.lineTo(-0.18 * scale, 0.1 * scale);
  guardShape.closePath();

  const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.07 * scale,
    bevelEnabled: true,
    bevelThickness: 0.015 * scale,
    bevelSize: 0.012 * scale,
    bevelSegments: 1,
  });
  guardGeo.translate(0, 0, -0.035 * scale);
  weapon.add(new THREE.Mesh(guardGeo, hiltMat));

  // Main serrated blade from engine.ts
  const blade = new THREE.Mesh(
    createSerratedBladeGeometry(1.75 * scale, 0.28 * scale),
    bladeMat
  );
  blade.position.y = 0.04 * scale;
  blade.castShadow = true;
  weapon.add(blade);

  // Glowing runic fuller running up center of blade
  const fuller = new THREE.Mesh(
    createSerratedBladeGeometry(1.42 * scale, 0.075 * scale),
    edgeMat
  );
  fuller.position.set(0, 0.12 * scale, 0);
  fuller.scale.set(1, 1, 1.45);
  weapon.add(fuller);

  weapon.rotation.x = Math.PI * 0.45;
  return weapon;
}

function createWickedScythe(
  shaftMat: THREE.Material,
  bladeMat: THREE.Material,
  glowMat: THREE.Material,
  scale = 1
): THREE.Group {
  const scythe = new THREE.Group();

  // Sinuous bone/obsidian TubeGeometry haft
  const haftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.85 * scale, 0),
    new THREE.Vector3(0.05 * scale, -0.2 * scale, 0.03 * scale),
    new THREE.Vector3(-0.04 * scale, 0.55 * scale, -0.02 * scale),
    new THREE.Vector3(0.06 * scale, 1.25 * scale, 0.04 * scale),
  ]);
  const haft = new THREE.Mesh(
    new THREE.TubeGeometry(haftCurve, 20, 0.036 * scale, 8, false),
    shaftMat
  );
  scythe.add(haft);

  // Sweeping crescent ExtrudeGeometry scythe blade
  const bShape = new THREE.Shape();
  bShape.moveTo(0, 0.12 * scale);
  bShape.quadraticCurveTo(0.55 * scale, 0.34 * scale, 1.18 * scale, -0.18 * scale);
  bShape.quadraticCurveTo(0.86 * scale, -0.1 * scale, 0.68 * scale, -0.24 * scale);
  bShape.quadraticCurveTo(0.42 * scale, 0.04 * scale, 0, -0.06 * scale);
  bShape.closePath();

  const bGeo = new THREE.ExtrudeGeometry(bShape, {
    depth: 0.025 * scale,
    bevelEnabled: true,
    bevelThickness: 0.015 * scale,
    bevelSize: 0.012 * scale,
    bevelSegments: 2,
  });
  bGeo.translate(0, 0, -0.0125 * scale);

  const blade = new THREE.Mesh(bGeo, bladeMat);
  blade.position.set(0.05 * scale, 1.16 * scale, 0.04 * scale);
  blade.castShadow = true;
  scythe.add(blade);

  const edge = new THREE.Mesh(bGeo, glowMat);
  edge.position.set(0.07 * scale, 1.13 * scale, 0.04 * scale);
  edge.scale.set(1.02, 0.85, 0.5);
  scythe.add(edge);

  scythe.rotation.set(Math.PI * 0.42, 0, -0.2);
  return scythe;
}

function createMoltenWarhammer(
  shaftMat: THREE.Material,
  headMat: THREE.Material,
  magmaMat: THREE.Material,
  scale = 1
): THREE.Group {
  const hammer = new THREE.Group();

  // Heavy flanged LatheGeometry haft
  const haftProfile = [
    new THREE.Vector2(0.02 * scale, -0.65 * scale),
    new THREE.Vector2(0.065 * scale, -0.58 * scale),
    new THREE.Vector2(0.04 * scale, -0.45 * scale),
    new THREE.Vector2(0.048 * scale, 0.85 * scale),
    new THREE.Vector2(0.09 * scale, 1.0 * scale),
    new THREE.Vector2(0.02 * scale, 1.18 * scale),
  ];
  hammer.add(new THREE.Mesh(new THREE.LatheGeometry(haftProfile, 8), shaftMat));

  // Heavy beveled octagonal warhammer head (ExtrudeGeometry)
  const hShape = new THREE.Shape();
  hShape.moveTo(-0.38 * scale, -0.18 * scale);
  hShape.lineTo(0.38 * scale, -0.18 * scale);
  hShape.lineTo(0.46 * scale, -0.1 * scale);
  hShape.lineTo(0.46 * scale, 0.1 * scale);
  hShape.lineTo(0.38 * scale, 0.18 * scale);
  hShape.lineTo(-0.38 * scale, 0.18 * scale);
  hShape.lineTo(-0.46 * scale, 0.1 * scale);
  hShape.lineTo(-0.46 * scale, -0.1 * scale);
  hShape.closePath();

  const hGeo = new THREE.ExtrudeGeometry(hShape, {
    depth: 0.32 * scale,
    bevelEnabled: true,
    bevelThickness: 0.035 * scale,
    bevelSize: 0.025 * scale,
    bevelSegments: 2,
  });
  hGeo.translate(0, 0, -0.16 * scale);

  const head = new THREE.Mesh(hGeo, headMat);
  head.position.set(0, 0.95 * scale, 0);
  head.castShadow = true;
  hammer.add(head);

  // Glowing cracked magma core band embedded in hammer head
  const coreGeo = new THREE.ExtrudeGeometry(hShape, {
    depth: 0.36 * scale,
    bevelEnabled: false,
  });
  coreGeo.translate(0, 0, -0.18 * scale);
  const core = new THREE.Mesh(coreGeo, magmaMat);
  core.position.set(0, 0.95 * scale, 0);
  core.scale.set(0.55, 0.72, 1.02);
  hammer.add(core);

  // Top & back volcanic spikes
  const topSpike = new THREE.Mesh(
    createCurvedHornGeometry(0.32 * scale, 0.055 * scale, 0.2),
    headMat
  );
  topSpike.position.set(0, 1.12 * scale, 0);
  hammer.add(topSpike);

  hammer.rotation.x = Math.PI * 0.45;
  return hammer;
}

function createPharaohScepter(
  goldMat: THREE.Material,
  obsidianMat: THREE.Material,
  glowMat: THREE.Material,
  scale = 1
): THREE.Group {
  const scepter = new THREE.Group();

  const staffProfile = [
    new THREE.Vector2(0.015 * scale, -0.78 * scale),
    new THREE.Vector2(0.055 * scale, -0.68 * scale),
    new THREE.Vector2(0.03 * scale, -0.4 * scale),
    new THREE.Vector2(0.036 * scale, 0.85 * scale),
    new THREE.Vector2(0.08 * scale, 0.98 * scale),
    new THREE.Vector2(0.04 * scale, 1.06 * scale),
  ];
  scepter.add(new THREE.Mesh(new THREE.LatheGeometry(staffProfile, 10), obsidianMat));

  // Extruded gilded solar-wing crest
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(0.36 * scale, 0.16 * scale);
  wingShape.lineTo(0.28 * scale, -0.02 * scale);
  wingShape.lineTo(0.18 * scale, -0.12 * scale);
  wingShape.lineTo(0, -0.06 * scale);
  wingShape.lineTo(-0.18 * scale, -0.12 * scale);
  wingShape.lineTo(-0.28 * scale, -0.02 * scale);
  wingShape.lineTo(-0.36 * scale, 0.16 * scale);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.04 * scale,
    bevelEnabled: true,
    bevelThickness: 0.012 * scale,
    bevelSize: 0.01 * scale,
    bevelSegments: 1,
  });
  wingGeo.translate(0, 0, -0.02 * scale);
  const crest = new THREE.Mesh(wingGeo, goldMat);
  crest.position.set(0, 1.05 * scale, 0);
  scepter.add(crest);

  // Floating solar diamond core above crest
  const gemProfile = [
    new THREE.Vector2(0.004 * scale, -0.14 * scale),
    new THREE.Vector2(0.1 * scale, 0),
    new THREE.Vector2(0.004 * scale, 0.16 * scale),
  ];
  const gem = new THREE.Mesh(new THREE.LatheGeometry(gemProfile, 6), glowMat);
  gem.position.set(0, 1.24 * scale, 0);
  scepter.add(gem);

  scepter.rotation.x = Math.PI * 0.42;
  return scepter;
}

function createTwinHellblade(
  bladeMat: THREE.Material,
  glowMat: THREE.Material,
  hiltMat: THREE.Material,
  scale = 1
): THREE.Group {
  const bladeGroup = new THREE.Group();

  const hiltProfile = [
    new THREE.Vector2(0.02 * scale, -0.26 * scale),
    new THREE.Vector2(0.05 * scale, -0.2 * scale),
    new THREE.Vector2(0.032 * scale, 0),
  ];
  bladeGroup.add(new THREE.Mesh(new THREE.LatheGeometry(hiltProfile, 7), hiltMat));

  // Curved horned handguard
  const hornGuard = new THREE.Mesh(
    createCurvedHornGeometry(0.28 * scale, 0.03 * scale, 0.9),
    hiltMat
  );
  hornGuard.rotation.z = -1.2;
  bladeGroup.add(hornGuard);

  const mainBlade = new THREE.Mesh(
    createSerratedBladeGeometry(1.22 * scale, 0.2 * scale),
    bladeMat
  );
  mainBlade.position.y = 0.02 * scale;
  mainBlade.castShadow = true;
  bladeGroup.add(mainBlade);

  const glowEdge = new THREE.Mesh(
    createSerratedBladeGeometry(1.02 * scale, 0.065 * scale),
    glowMat
  );
  glowEdge.position.y = 0.08 * scale;
  glowEdge.scale.set(1, 1, 1.5);
  bladeGroup.add(glowEdge);

  bladeGroup.rotation.x = Math.PI * 0.48;
  return bladeGroup;
}

// ============================================================================
// Unified Articulated Combat Animation State Machine
// ============================================================================

function animateBossRig(
  rig: BossRig,
  t: number,
  state: BossAnimationState = 'idle',
  actionProgress = 0
): void {
  const p = clamp01(actionProgress);
  const breath = Math.sin(t * 2.25);
  const slowSway = Math.sin(t * 1.15);
  const wingCycle = Math.sin(t * 2.7);
  const wingLift = Math.cos(t * 2.7);

  // Baseline idle transforms (always alive, never static!)
  let bodyX = slowSway * 0.04;
  let bodyY = rig.baseY + (rig.hovering ? Math.sin(t * 2.1) * 0.14 : Math.abs(breath) * 0.055);
  let bodyZ = Math.cos(t * 1.35) * 0.035;
  let bodyRotX = 0.05 + breath * 0.045;
  let bodyRotY = slowSway * 0.09;
  let bodyRotZ = slowSway * 0.03;

  let headRotX = -0.04 + Math.sin(t * 1.8) * 0.06;
  let headRotY = Math.sin(t * 1.25) * 0.14;
  let headRotZ = Math.cos(t * 1.4) * 0.04;
  let jawOpen = 0.08 + Math.max(0, Math.sin(t * 2.25)) * 0.12;

  let wingYawOffset = wingCycle * rig.wingFlapAmp;
  let wingPitchOffset = wingLift * 0.12;
  let wingRollOffset = wingCycle * 0.08;

  let rArmX = rig.rightArmBaseRot[0] + Math.sin(t * 2.1) * 0.1;
  let rArmY = rig.rightArmBaseRot[1] + Math.cos(t * 1.4) * 0.07;
  let rArmZ = rig.rightArmBaseRot[2] + breath * 0.06;
  let rForeX = -0.32 + Math.sin(t * 2.1 - 0.5) * 0.1;

  let lArmX = rig.leftArmBaseRot[0] + Math.sin(t * 2.1 + 1.2) * 0.1;
  let lArmY = rig.leftArmBaseRot[1] - Math.cos(t * 1.4) * 0.07;
  let lArmZ = rig.leftArmBaseRot[2] - breath * 0.06;
  let lForeX = -0.36 + Math.sin(t * 2.1 + 0.8) * 0.1;

  let coreMultiplier = 0.88 + Math.sin(t * 3.2) * 0.22;
  let hitFlash = 0;
  let orbitSpeed = 0.85;
  let orbitYOffset = 0;

  if (state === 'roar') {
    // Cyclic roar wave if actionProgress is 0, or driven by explicit progress
    const roarEnv = actionProgress > 0 ? Math.sin(p * Math.PI) : 0.5 + 0.5 * Math.sin(t * 4.5);
    const quiver = Math.sin(t * 28) * 0.03 * roarEnv;

    bodyY += 0.16 * roarEnv;
    bodyZ -= 0.1 * roarEnv;
    bodyRotX = -0.34 * roarEnv + quiver;
    headRotX = -0.46 * roarEnv;
    headRotY = Math.sin(t * 9) * 0.09 * roarEnv;
    jawOpen = 0.64 * roarEnv + 0.08;

    wingYawOffset = -0.42 * roarEnv + Math.sin(t * 14) * 0.12 * roarEnv;
    wingPitchOffset = 0.22 * roarEnv;
    wingRollOffset = 0.24 * roarEnv;

    rArmX = -0.85 * roarEnv + rig.rightArmBaseRot[0] * (1 - roarEnv);
    rArmZ = 0.68 * roarEnv + rig.rightArmBaseRot[2];
    rForeX = -0.2;

    lArmX = -0.85 * roarEnv + rig.leftArmBaseRot[0] * (1 - roarEnv);
    lArmZ = -0.68 * roarEnv + rig.leftArmBaseRot[2];
    lForeX = -0.2;

    coreMultiplier = 1.15 + 1.65 * roarEnv;
    orbitSpeed = 2.6;
  } else if (state === 'attack') {
    // 3-phase combat slam: 0..0.38 windup -> 0.38..0.68 lunge & slam -> 0.68..1.0 recover
    if (p < 0.38) {
      const k = easeInOutQuad(p / 0.38);
      bodyZ -= 0.32 * k;
      bodyY += 0.18 * k;
      bodyRotX = -0.32 * k;
      bodyRotY = -0.28 * k;
      headRotX = -0.24 * k;
      jawOpen = 0.45 * k;

      wingYawOffset = -0.45 * k;
      wingPitchOffset = 0.25 * k;

      rArmX = -2.15 * k + rig.rightArmBaseRot[0] * (1 - k);
      rArmZ = 0.45 * k + rig.rightArmBaseRot[2];
      rForeX = -0.55 * k;

      lArmX = -0.75 * k;
      lArmZ = -0.5 * k;
      coreMultiplier = 1.2 + 0.9 * k;
      orbitSpeed = 2.1;
    } else if (p < 0.68) {
      const k = easeOutCubic((p - 0.38) / 0.3);
      bodyZ = -0.32 + 1.18 * k;
      bodyY += 0.18 - 0.34 * k;
      bodyRotX = -0.32 + 0.82 * k;
      bodyRotY = -0.28 + 0.62 * k;
      headRotX = -0.24 + 0.42 * k;
      jawOpen = 0.45 * (1 - k) + 0.15;

      wingYawOffset = -0.45 + 0.98 * k;
      wingPitchOffset = 0.25 - 0.42 * k;

      rArmX = -2.15 + 3.25 * k;
      rArmZ = 0.45 - 0.55 * k;
      rForeX = -0.55 + 0.45 * k;

      lArmX = -0.75 + 1.35 * k;
      lArmZ = -0.5 + 0.35 * k;
      coreMultiplier = 2.6 - 0.6 * k;
      orbitSpeed = 3.2;
    } else {
      const k = easeInOutQuad((p - 0.68) / 0.32);
      const inv = 1 - k;
      bodyZ = 0.86 * inv;
      bodyY -= 0.16 * inv;
      bodyRotX = 0.5 * inv + 0.05 * k;
      bodyRotY = 0.34 * inv;
      headRotX = 0.18 * inv;
      jawOpen = 0.15 * inv + 0.08;

      wingYawOffset = 0.53 * inv + wingCycle * rig.wingFlapAmp * k;
      rArmX = 1.1 * inv + rig.rightArmBaseRot[0] * k;
      rArmZ = -0.1 * inv + rig.rightArmBaseRot[2] * k;
      lArmX = 0.6 * inv + rig.leftArmBaseRot[0] * k;
      lArmZ = -0.15 * inv + rig.leftArmBaseRot[2] * k;
      coreMultiplier = 1.0 + 1.0 * inv;
    }
  } else if (state === 'hit') {
    const env = Math.sin(p * Math.PI);
    const shake = Math.sin(p * 44) * 0.13 * env;

    bodyX += shake;
    bodyZ -= 0.46 * env;
    bodyY += 0.06 * env;
    bodyRotX = -0.4 * env;
    bodyRotZ = 0.18 * env + shake * 0.6;

    headRotX = -0.55 * env;
    headRotY = 0.34 * env;
    headRotZ = 0.26 * env;
    jawOpen = 0.52 * env;

    wingYawOffset = -0.35 * env + shake * 1.4;
    wingRollOffset = -0.25 * env;

    rArmX = -0.65 * env + rig.rightArmBaseRot[0];
    rArmZ = 0.62 * env + rig.rightArmBaseRot[2];
    lArmX = -0.65 * env + rig.leftArmBaseRot[0];
    lArmZ = -0.62 * env + rig.leftArmBaseRot[2];

    hitFlash = Math.pow(env, 0.65);
    coreMultiplier = 0.55 + 1.4 * hitFlash;
  } else if (state === 'defeat') {
    const k = easeOutCubic(p > 0 ? p : 1);
    const tremble = Math.sin(t * 16) * 0.02 * (1 - k);

    bodyY = rig.baseY - 0.72 * k;
    bodyZ += 0.18 * k;
    bodyRotX = 0.68 * k + tremble;
    bodyRotZ = 0.18 * k;

    headRotX = 0.58 * k;
    headRotY = -0.22 * k;
    jawOpen = 0.36 * k;

    wingYawOffset = 0.52 * k;
    wingPitchOffset = -0.58 * k;
    wingRollOffset = -0.42 * k;

    rArmX = 0.78 * k;
    rArmZ = 0.12 * k;
    rForeX = -0.1;

    lArmX = 0.74 * k;
    lArmZ = -0.14 * k;
    lForeX = -0.1;

    coreMultiplier = Math.max(0.06, 1 - k * 0.92);
    orbitSpeed = 0.15 * (1 - k);
    orbitYOffset = -0.65 * k;
  }

  // Apply transforms to articulated joints
  rig.bodyPivot.position.set(bodyX, bodyY, bodyZ);
  rig.bodyPivot.rotation.set(bodyRotX, bodyRotY, bodyRotZ);

  rig.headPivot.rotation.set(headRotX, headRotY, headRotZ);
  if (rig.jawPivot) {
    rig.jawPivot.rotation.x = jawOpen;
  }

  if (rig.rightWing) {
    rig.rightWing.rotation.set(
      wingPitchOffset,
      -(rig.wingBaseYaw + wingYawOffset),
      wingRollOffset
    );
  }
  if (rig.leftWing) {
    rig.leftWing.rotation.set(
      wingPitchOffset,
      rig.wingBaseYaw + wingYawOffset,
      -wingRollOffset
    );
  }
  if (rig.lowerRightWing) {
    rig.lowerRightWing.rotation.set(
      wingPitchOffset * 0.85,
      -(rig.wingBaseYaw + 0.14 + wingYawOffset * 0.8),
      -0.25 + wingRollOffset * 0.8
    );
  }
  if (rig.lowerLeftWing) {
    rig.lowerLeftWing.rotation.set(
      wingPitchOffset * 0.85,
      rig.wingBaseYaw + 0.14 + wingYawOffset * 0.8,
      0.25 - wingRollOffset * 0.8
    );
  }

  if (rig.rightArm) {
    rig.rightArm.rotation.set(rArmX, rArmY, rArmZ);
  }
  if (rig.rightForearm) {
    rig.rightForearm.rotation.x = rForeX;
  }
  if (rig.leftArm) {
    rig.leftArm.rotation.set(lArmX, lArmY, lArmZ);
  }
  if (rig.leftForearm) {
    rig.leftForearm.rotation.x = lForeX;
  }

  // Multi-segment coiling tail wave
  if (rig.tailSegments) {
    const tailAmp = state === 'defeat' ? 0.04 : state === 'attack' ? 0.34 : 0.18;
    const tailFreq = state === 'attack' ? 7.5 : 3.2;
    for (let i = 0; i < rig.tailSegments.length; i += 1) {
      const seg = rig.tailSegments[i];
      seg.rotation.y = Math.sin(t * tailFreq - i * 0.65) * tailAmp;
      seg.rotation.x = Math.cos(t * tailFreq * 0.7 - i * 0.5) * tailAmp * 0.45;
    }
  }

  // Extra heads (e.g. Hydra flanking serpent heads)
  if (rig.extraHeads) {
    for (let i = 0; i < rig.extraHeads.length; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const eh = rig.extraHeads[i];
      if (state === 'attack') {
        const snap = Math.sin(p * Math.PI);
        eh.rotation.set(0.45 * snap, side * 0.18, side * 0.12);
      } else if (state === 'defeat') {
        eh.rotation.set(0.75 * easeOutCubic(p > 0 ? p : 1), side * 0.3, side * 0.25);
      } else {
        eh.rotation.set(
          Math.sin(t * 2.8 + i * 2.1) * 0.18,
          side * (0.28 + Math.cos(t * 1.9 + i) * 0.16),
          side * Math.sin(t * 2.2 + i) * 0.1
        );
      }
    }
  }

  // Orbiting runes / chains / gears
  if (rig.orbitRing) {
    rig.orbitRing.rotation.y = t * orbitSpeed;
    rig.orbitRing.position.y = 1.65 + Math.sin(t * 1.7) * 0.08 + orbitYOffset;
    if (rig.orbitShards) {
      for (let i = 0; i < rig.orbitShards.length; i += 1) {
        const shard = rig.orbitShards[i];
        shard.rotation.x = t * 1.4 + i;
      }
    }
  }

  // Emissive core pulsing & defeat dimming
  for (let i = 0; i < rig.coreSnapshots.length; i += 1) {
    const snap = rig.coreSnapshots[i];
    snap.material.emissiveIntensity = snap.baseIntensity * coreMultiplier;
  }

  // Armor crimson/white hit-flash (restores cleanly when hitFlash === 0)
  for (let i = 0; i < rig.armorSnapshots.length; i += 1) {
    const snap = rig.armorSnapshots[i];
    if (hitFlash > 0.01) {
      snap.material.emissive.setHex(0xff3355);
      snap.material.emissiveIntensity = Math.max(snap.baseIntensity, hitFlash * 1.65);
    } else {
      snap.material.emissive.setHex(snap.baseColorHex);
      snap.material.emissiveIntensity = snap.baseIntensity;
    }
  }

  rig.customUpdate?.(t, state, p);
}

function wrapRig(rig: BossRig): BossModel3DHandle {
  // Initialize into a dynamic resting pose immediately
  animateBossRig(rig, 0, 'idle', 0);
  return {
    group: rig.root,
    update(t: number, state: BossAnimationState = 'idle', actionProgress = 0): void {
      animateBossRig(rig, t, state, actionProgress);
    },
  };
}

// ============================================================================
// 10 Re-Sculpted Dark-Fantasy Boss Builders
// ============================================================================

/**
 * 1. SENTINEL — Iron Dreadnought
 * Hammered dark-steel plate, crimson furnace ribcage, horned executioner skull helm,
 * iron-ribbed war wings, serrated greatsword + spiked claws.
 */
function buildSentinelBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const steelMat = createMetallicArmorMaterial(0x1f2937, { roughness: 0.28, metalness: 0.88 });
  const darkIronMat = createMetallicArmorMaterial(0x111827, { roughness: 0.34, metalness: 0.82 });
  const boneMat = createObsidianMaterial({ color: 0x334155, roughness: 0.42 });
  const crimsonCore = createEmissiveCoreMaterial(0xef4444, 2.5);
  const wingMemMat = createObsidianMaterial({
    color: 0x2b0a0e,
    emissive: 0x450a0a,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
  });

  // Sculpted armored torso + furnace ribcage
  const torso = new THREE.Mesh(createSculptedTorsoGeometry(0.95, 0.92), steelMat);
  torso.position.y = 0.05;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const ribcage = createSculptedRibcage(darkIronMat, crimsonCore, 0.95, 4);
  ribcage.position.set(0, 0.52, 0.08);
  bodyPivot.add(ribcage);

  // Heavy armored legs
  const leftLeg = createSculptedLeg(steelMat, darkIronMat, -1, 1.05);
  leftLeg.position.set(-0.28, 0.02, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = createSculptedLeg(steelMat, darkIronMat, 1, 1.05);
  rightLeg.position.set(0.28, 0.02, 0);
  bodyPivot.add(rightLeg);

  // Horned executioner skull helm
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: steelMat,
    skullMat: darkIronMat,
    eyeMat: crimsonCore,
    fangMat: boneMat,
    hornMat: darkIronMat,
    scale: 1.08,
    hornLength: 0.85,
    hornCurl: 0.9,
    crownSpikes: 3,
  });
  headPivot.position.set(0, 1.15, 0.06);
  bodyPivot.add(headPivot);

  // Spiked pauldrons
  const lPauldron = createSculptedPauldron(steelMat, darkIronMat, boneMat, -1, 1.15);
  lPauldron.position.set(-0.62, 0.86, 0);
  bodyPivot.add(lPauldron);

  const rPauldron = createSculptedPauldron(steelMat, darkIronMat, boneMat, 1, 1.15);
  rPauldron.position.set(0.62, 0.86, 0);
  bodyPivot.add(rPauldron);

  // Articulated war-wings
  const leftWing = createArticulatedWing(darkIronMat, wingMemMat, -1, 1.55, 1.1);
  leftWing.position.set(-0.28, 0.8, -0.26);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(darkIronMat, wingMemMat, 1, 1.55, 1.1);
  rightWing.position.set(0.28, 0.8, -0.26);
  bodyPivot.add(rightWing);

  // Articulated arms + colossal serrated greatsword
  const greatsword = createSerratedGreatsword(steelMat, crimsonCore, darkIronMat, 1.15);
  const rightArmRig = createArticulatedArm({
    armorMat: steelMat,
    jointMat: darkIronMat,
    clawMat: boneMat,
    side: 1,
    scale: 1.08,
    weapon: greatsword,
  });
  rightArmRig.shoulderPivot.position.set(0.64, 0.78, 0);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: steelMat,
    jointMat: darkIronMat,
    clawMat: boneMat,
    side: -1,
    scale: 1.08,
  });
  leftArmRig.shoulderPivot.position.set(-0.64, 0.78, 0);
  bodyPivot.add(leftArmRig.shoulderPivot);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    crimsonCore,
    darkIronMat,
    5,
    1.28,
    1.6,
    0.9
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([crimsonCore]),
    armorSnapshots: snapshotMaterials([steelMat, darkIronMat]),
    baseY: 1.08,
    wingBaseYaw: 0.42,
    wingFlapAmp: 0.24,
    rightArmBaseRot: [-0.35, 0.15, 0.2],
    leftArmBaseRot: [-0.22, -0.15, -0.22],
  });
}

/**
 * 2. DRAGON — Abyssal Frost Wyrm
 * Textured dragon scales, glacial ice-crystal crests & huge flapping dragon wings,
 * elongated horned dragon skull, articulated whipping tail.
 */
function buildDragonBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scaleMat = createDragonScaleMaterial(0x0f2c47, { roughness: 0.36, metalness: 0.35 });
  const iceMat = createIceCrystalMaterial(0x7dd3fc);
  const darkBoneMat = createObsidianMaterial({ color: 0x0b1a2d });
  const frostCore = createEmissiveCoreMaterial(0x22d3ee, 2.6);
  const wingMemMat = createDragonScaleMaterial(0x0e4f6e, {
    emissive: 0x083344,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });

  // Sculpted dragon torso + glowing cryo chest
  const torso = new THREE.Mesh(createSculptedTorsoGeometry(0.92, 0.96), scaleMat);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const ribcage = createSculptedRibcage(iceMat, frostCore, 0.88, 4);
  ribcage.position.set(0, 0.48, 0.08);
  bodyPivot.add(ribcage);

  // Sweeping S-curved dragon neck (TubeGeometry)
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.82, 0.02),
    new THREE.Vector3(0, 1.08, 0.12),
    new THREE.Vector3(0, 1.32, 0.22),
  ]);
  bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 12, 0.14, 8, false), scaleMat));

  // Elongated horned dragon skull with fanged jaw
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: iceMat,
    skullMat: scaleMat,
    eyeMat: frostCore,
    fangMat: iceMat,
    hornMat: iceMat,
    scale: 1.05,
    hornLength: 1.05,
    hornCurl: 0.95,
    snoutLength: 0.42,
    crownSpikes: 3,
  });
  headPivot.position.set(0, 1.36, 0.24);
  bodyPivot.add(headPivot);

  // Massive articulated frost dragon wings
  const leftWing = createArticulatedWing(scaleMat, wingMemMat, -1, 2.05, 1.35);
  leftWing.position.set(-0.24, 0.8, -0.22);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(scaleMat, wingMemMat, 1, 2.05, 1.35);
  rightWing.position.set(0.24, 0.8, -0.22);
  bodyPivot.add(rightWing);

  // Clawed dragon forelimbs
  const rightArmRig = createArticulatedArm({
    armorMat: scaleMat,
    jointMat: iceMat,
    clawMat: iceMat,
    side: 1,
    scale: 0.96,
  });
  rightArmRig.shoulderPivot.position.set(0.54, 0.72, 0.06);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: scaleMat,
    jointMat: iceMat,
    clawMat: iceMat,
    side: -1,
    scale: 0.96,
  });
  leftArmRig.shoulderPivot.position.set(-0.54, 0.72, 0.06);
  bodyPivot.add(leftArmRig.shoulderPivot);

  // Hind dragon legs
  const leftLeg = createSculptedLeg(scaleMat, iceMat, -1, 0.98);
  leftLeg.position.set(-0.28, 0.04, -0.06);
  bodyPivot.add(leftLeg);

  const rightLeg = createSculptedLeg(scaleMat, iceMat, 1, 0.98);
  rightLeg.position.set(0.28, 0.04, -0.06);
  bodyPivot.add(rightLeg);

  // Multi-segment coiling armored dragon tail
  const tail = createArmoredTail(scaleMat, iceMat, 7, 1.12);
  tail.root.position.set(0, 0.1, -0.26);
  bodyPivot.add(tail.root);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    frostCore,
    darkBoneMat,
    6,
    1.45,
    1.7,
    0.9
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    tailSegments: tail.segments,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([frostCore]),
    armorSnapshots: snapshotMaterials([scaleMat, darkBoneMat]),
    baseY: 1.12,
    hovering: true,
    wingBaseYaw: 0.36,
    wingFlapAmp: 0.34,
    rightArmBaseRot: [-0.45, 0.12, 0.25],
    leftArmBaseRot: [-0.45, -0.12, -0.25],
  });
}

/**
 * 3. WARDEN — Void Reaper
 * Hovering obsidian skull-reaper with exposed glowing violet ribcage, ram-horned hood,
 * jagged shadow wings, and a massive crescent Void Scythe.
 */
function buildWardenBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const obsidianMat = createObsidianMaterial({ color: 0x130d24 });
  const armorMat = createMetallicArmorMaterial(0x271942, { roughness: 0.26, metalness: 0.82 });
  const boneMat = createObsidianMaterial({ color: 0x9ca3af, roughness: 0.45 });
  const voidCore = createEmissiveCoreMaterial(0xa855f7, 2.7);
  const wingMemMat = createObsidianMaterial({
    color: 0x1e0b38,
    emissive: 0x4c1d95,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });

  // Exposed skeletal ribcage + obsidian cloak lower shroud (LatheGeometry)
  const ribcage = createSculptedRibcage(boneMat, voidCore, 1.05, 5);
  ribcage.position.set(0, 0.52, 0);
  bodyPivot.add(ribcage);

  const shroudProfile = [
    new THREE.Vector2(0.05, -0.92),
    new THREE.Vector2(0.36, -0.78),
    new THREE.Vector2(0.28, -0.35),
    new THREE.Vector2(0.34, 0.08),
  ];
  const shroud = new THREE.Mesh(new THREE.LatheGeometry(shroudProfile, 10), obsidianMat);
  shroud.position.y = 0.1;
  bodyPivot.add(shroud);

  // Ram-horned skull head
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat,
    skullMat: boneMat,
    eyeMat: voidCore,
    fangMat: boneMat,
    hornMat: obsidianMat,
    scale: 1.02,
    hornLength: 0.92,
    hornCurl: 1.2,
  });
  headPivot.position.set(0, 1.18, 0.06);
  bodyPivot.add(headPivot);

  // Spiked pauldrons
  const lPauldron = createSculptedPauldron(armorMat, obsidianMat, voidCore, -1, 1.05);
  lPauldron.position.set(-0.56, 0.88, 0);
  bodyPivot.add(lPauldron);

  const rPauldron = createSculptedPauldron(armorMat, obsidianMat, voidCore, 1, 1.05);
  rPauldron.position.set(0.56, 0.88, 0);
  bodyPivot.add(rPauldron);

  // Jagged void wings
  const leftWing = createArticulatedWing(obsidianMat, wingMemMat, -1, 1.75, 1.25);
  leftWing.position.set(-0.24, 0.82, -0.24);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(obsidianMat, wingMemMat, 1, 1.75, 1.25);
  rightWing.position.set(0.24, 0.82, -0.24);
  bodyPivot.add(rightWing);

  // Arms + Wicked Void Scythe
  const scythe = createWickedScythe(obsidianMat, armorMat, voidCore, 1.18);
  const rightArmRig = createArticulatedArm({
    armorMat,
    jointMat: obsidianMat,
    clawMat: boneMat,
    side: 1,
    scale: 1.0,
    weapon: scythe,
  });
  rightArmRig.shoulderPivot.position.set(0.58, 0.8, 0);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat,
    jointMat: obsidianMat,
    clawMat: boneMat,
    side: -1,
    scale: 1.0,
  });
  leftArmRig.shoulderPivot.position.set(-0.58, 0.8, 0);
  bodyPivot.add(leftArmRig.shoulderPivot);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    voidCore,
    armorMat,
    7,
    1.35,
    1.65,
    0.95
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([voidCore]),
    armorSnapshots: snapshotMaterials([armorMat, obsidianMat]),
    baseY: 1.18,
    hovering: true,
    wingBaseYaw: 0.4,
    wingFlapAmp: 0.28,
    rightArmBaseRot: [-0.32, 0.2, 0.24],
    leftArmBaseRot: [-0.42, -0.22, -0.28],
  });
}

/**
 * 4. PHANTOM — Wraith of Triggers
 * Hovering amber-gold spectral executioner with crowned skull mask, exposed golden
 * soul-ribcage, translucent spectral wings, and twin curved Hellblades.
 */
function buildPhantomBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const spectralObsidian = createObsidianMaterial({ color: 0x1c1726 });
  const goldMat = createDesertGoldMaterial();
  const amberCore = createEmissiveCoreMaterial(0xf59e0b, 2.7);
  const spectralMemMat = createEmissiveCoreMaterial(0xd97706, 0.85, {
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  // Glowing golden ribcage + tapering spectral tail-shroud
  const ribcage = createSculptedRibcage(goldMat, amberCore, 0.98, 4);
  ribcage.position.set(0, 0.54, 0);
  bodyPivot.add(ribcage);

  // Flowing spectral ribbons around waist (ExtrudeGeometry)
  const ribbonShape = new THREE.Shape();
  ribbonShape.moveTo(-0.08, 0);
  ribbonShape.lineTo(0.08, 0);
  ribbonShape.quadraticCurveTo(0.14, -0.45, 0.02, -0.95);
  ribbonShape.quadraticCurveTo(-0.1, -0.45, -0.08, 0);
  const ribbonGeo = new THREE.ExtrudeGeometry(ribbonShape, { depth: 0.02, bevelEnabled: false });
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(ribbonGeo, spectralObsidian);
    rib.position.set(Math.cos(a) * 0.24, 0.14, Math.sin(a) * 0.24);
    rib.rotation.y = -a + Math.PI * 0.5;
    rib.rotation.x = 0.16;
    bodyPivot.add(rib);
  }

  // Crowned phantom skull
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: goldMat,
    skullMat: spectralObsidian,
    eyeMat: amberCore,
    fangMat: goldMat,
    hornMat: goldMat,
    scale: 1.0,
    hornLength: 0.78,
    hornCurl: 0.8,
    crownSpikes: 5,
  });
  headPivot.position.set(0, 1.18, 0.06);
  bodyPivot.add(headPivot);

  // Spectral bat wings
  const leftWing = createArticulatedWing(goldMat, spectralMemMat, -1, 1.65, 1.18);
  leftWing.position.set(-0.22, 0.84, -0.22);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(goldMat, spectralMemMat, 1, 1.65, 1.18);
  rightWing.position.set(0.22, 0.84, -0.22);
  bodyPivot.add(rightWing);

  // Twin Hellblades
  const rightBlade = createTwinHellblade(spectralObsidian, amberCore, goldMat, 1.08);
  const leftBlade = createTwinHellblade(spectralObsidian, amberCore, goldMat, 1.08);

  const rightArmRig = createArticulatedArm({
    armorMat: spectralObsidian,
    jointMat: goldMat,
    clawMat: goldMat,
    side: 1,
    scale: 0.96,
    weapon: rightBlade,
  });
  rightArmRig.shoulderPivot.position.set(0.54, 0.8, 0);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: spectralObsidian,
    jointMat: goldMat,
    clawMat: goldMat,
    side: -1,
    scale: 0.96,
    weapon: leftBlade,
  });
  leftArmRig.shoulderPivot.position.set(-0.54, 0.8, 0);
  bodyPivot.add(leftArmRig.shoulderPivot);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    amberCore,
    goldMat,
    6,
    1.3,
    1.72,
    0.92
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([amberCore, spectralMemMat]),
    armorSnapshots: snapshotMaterials([spectralObsidian, goldMat]),
    baseY: 1.24,
    hovering: true,
    wingBaseYaw: 0.44,
    wingFlapAmp: 0.3,
    rightArmBaseRot: [-0.45, 0.18, 0.3],
    leftArmBaseRot: [-0.45, -0.18, -0.3],
  });
}

/**
 * 5. TITAN — Infernal Molten Behemoth
 * Hulking volcanic obsidian & glowing cracked magma juggernaut with massive demon horns,
 * fiery demon wings, armored tail, and a devastating Molten Warhammer.
 */
function buildTitanBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const obsidianMat = createObsidianMaterial({ color: 0x1a1210 });
  const magmaMat = createMagmaMaterial(2.6);
  const hornMat = createObsidianMaterial({ color: 0x291512, roughness: 0.38 });
  const wingMemMat = createMagmaMaterial(1.15, { side: THREE.DoubleSide });

  // Broad hulking sculpted torso + glowing magma ribcage core
  const torso = new THREE.Mesh(createSculptedTorsoGeometry(1.18, 1.02), obsidianMat);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const ribcage = createSculptedRibcage(obsidianMat, magmaMat, 1.1, 4);
  ribcage.position.set(0, 0.54, 0.14);
  bodyPivot.add(ribcage);

  // Heavy stomping legs
  const leftLeg = createSculptedLeg(obsidianMat, magmaMat, -1, 1.15);
  leftLeg.position.set(-0.36, 0.04, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = createSculptedLeg(obsidianMat, magmaMat, 1, 1.15);
  rightLeg.position.set(0.36, 0.04, 0);
  bodyPivot.add(rightLeg);

  // Massive horned demon skull
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: obsidianMat,
    skullMat: obsidianMat,
    eyeMat: magmaMat,
    fangMat: magmaMat,
    hornMat,
    scale: 1.18,
    hornLength: 1.05,
    hornCurl: 1.05,
    crownSpikes: 3,
  });
  headPivot.position.set(0, 1.24, 0.12);
  bodyPivot.add(headPivot);

  // Colossal volcanic pauldrons
  const lPauldron = createSculptedPauldron(obsidianMat, magmaMat, hornMat, -1, 1.32);
  lPauldron.position.set(-0.76, 0.94, 0);
  bodyPivot.add(lPauldron);

  const rPauldron = createSculptedPauldron(obsidianMat, magmaMat, hornMat, 1, 1.32);
  rPauldron.position.set(0.76, 0.94, 0);
  bodyPivot.add(rPauldron);

  // Fiery demon wings
  const leftWing = createArticulatedWing(obsidianMat, wingMemMat, -1, 1.85, 1.25);
  leftWing.position.set(-0.32, 0.88, -0.32);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(obsidianMat, wingMemMat, 1, 1.85, 1.25);
  rightWing.position.set(0.32, 0.88, -0.32);
  bodyPivot.add(rightWing);

  // Massive arms + Molten Warhammer
  const warhammer = createMoltenWarhammer(obsidianMat, hornMat, magmaMat, 1.25);
  const rightArmRig = createArticulatedArm({
    armorMat: obsidianMat,
    jointMat: magmaMat,
    clawMat: hornMat,
    side: 1,
    scale: 1.2,
    weapon: warhammer,
  });
  rightArmRig.shoulderPivot.position.set(0.78, 0.82, 0);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: obsidianMat,
    jointMat: magmaMat,
    clawMat: hornMat,
    side: -1,
    scale: 1.2,
  });
  leftArmRig.shoulderPivot.position.set(-0.78, 0.82, 0);
  bodyPivot.add(leftArmRig.shoulderPivot);

  // Volcanic tail
  const tail = createArmoredTail(obsidianMat, magmaMat, 6, 1.1);
  tail.root.position.set(0, 0.12, -0.32);
  bodyPivot.add(tail.root);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    magmaMat,
    obsidianMat,
    5,
    1.55,
    1.75,
    1.05
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    tailSegments: tail.segments,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([magmaMat]),
    armorSnapshots: snapshotMaterials([obsidianMat, hornMat]),
    baseY: 1.18,
    wingBaseYaw: 0.45,
    wingFlapAmp: 0.25,
    rightArmBaseRot: [-0.3, 0.15, 0.25],
    leftArmBaseRot: [-0.24, -0.15, -0.25],
  });
}

/**
 * 6. OVERLORD — Citadel Overlord (COLOSSAL FINAL BOSS)
 * Imperial obsidian & burnished gold sovereign with 5-horned skull-crown,
 * TWO pairs of sweeping demon wings, golden ribcage core, armored tail,
 * imperial serrated greatsword + orbiting golden rune-halo.
 */
function buildOverlordBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const obsidianMat = createObsidianMaterial({ color: 0x100c1a });
  const goldMat = createDesertGoldMaterial();
  const royalSteel = createMetallicArmorMaterial(0x1f1938, { roughness: 0.22, metalness: 0.9 });
  const sovereignCore = createEmissiveCoreMaterial(0xfbbf24, 2.9);
  const wingMemMat = createObsidianMaterial({
    color: 0x220c38,
    emissive: 0x78350f,
    emissiveIntensity: 0.65,
    side: THREE.DoubleSide,
  });

  // Colossal sculpted imperial chestplate + golden ribcage
  const torso = new THREE.Mesh(createSculptedTorsoGeometry(1.16, 1.08), royalSteel);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const ribcage = createSculptedRibcage(goldMat, sovereignCore, 1.12, 5);
  ribcage.position.set(0, 0.56, 0.12);
  bodyPivot.add(ribcage);

  // Imperial armored legs
  const leftLeg = createSculptedLeg(royalSteel, goldMat, -1, 1.18);
  leftLeg.position.set(-0.34, 0.04, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = createSculptedLeg(royalSteel, goldMat, 1, 1.18);
  rightLeg.position.set(0.34, 0.04, 0);
  bodyPivot.add(rightLeg);

  // 5-spiked Sovereign Crown Skull Helm
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: goldMat,
    skullMat: obsidianMat,
    eyeMat: sovereignCore,
    fangMat: goldMat,
    hornMat: goldMat,
    scale: 1.22,
    hornLength: 1.15,
    hornCurl: 0.95,
    crownSpikes: 5,
  });
  headPivot.position.set(0, 1.32, 0.08);
  bodyPivot.add(headPivot);

  // Massive gilded spiked pauldrons
  const lPauldron = createSculptedPauldron(royalSteel, goldMat, goldMat, -1, 1.32);
  lPauldron.position.set(-0.74, 0.98, 0);
  bodyPivot.add(lPauldron);

  const rPauldron = createSculptedPauldron(royalSteel, goldMat, goldMat, 1, 1.32);
  rPauldron.position.set(0.74, 0.98, 0);
  bodyPivot.add(rPauldron);

  // DOUBLE PAIR of sweeping grand demon wings!
  const leftWing = createArticulatedWing(goldMat, wingMemMat, -1, 2.25, 1.45);
  leftWing.position.set(-0.3, 0.94, -0.3);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(goldMat, wingMemMat, 1, 2.25, 1.45);
  rightWing.position.set(0.3, 0.94, -0.3);
  bodyPivot.add(rightWing);

  const lowerLeftWing = createArticulatedWing(obsidianMat, wingMemMat, -1, 1.55, 0.98);
  lowerLeftWing.position.set(-0.24, 0.58, -0.32);
  bodyPivot.add(lowerLeftWing);

  const lowerRightWing = createArticulatedWing(obsidianMat, wingMemMat, 1, 1.55, 0.98);
  lowerRightWing.position.set(0.24, 0.58, -0.32);
  bodyPivot.add(lowerRightWing);

  // Imperial Serrated Greatsword + Pharaoh/Citadel Scepter
  const imperialSword = createSerratedGreatsword(royalSteel, sovereignCore, goldMat, 1.35);
  const offBlade = createTwinHellblade(obsidianMat, sovereignCore, goldMat, 1.12);

  const rightArmRig = createArticulatedArm({
    armorMat: royalSteel,
    jointMat: goldMat,
    clawMat: goldMat,
    side: 1,
    scale: 1.18,
    weapon: imperialSword,
  });
  rightArmRig.shoulderPivot.position.set(0.76, 0.88, 0);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: royalSteel,
    jointMat: goldMat,
    clawMat: goldMat,
    side: -1,
    scale: 1.18,
    weapon: offBlade,
  });
  leftArmRig.shoulderPivot.position.set(-0.76, 0.88, 0);
  bodyPivot.add(leftArmRig.shoulderPivot);

  // Armored sovereign tail
  const tail = createArmoredTail(royalSteel, goldMat, 7, 1.15);
  tail.root.position.set(0, 0.14, -0.3);
  bodyPivot.add(tail.root);

  // Grand orbiting golden rune halo
  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    sovereignCore,
    goldMat,
    8,
    1.68,
    1.95,
    1.1
  );
  root.add(orbitRing);

  root.scale.setScalar(1.08);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    lowerLeftWing,
    lowerRightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    tailSegments: tail.segments,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([sovereignCore]),
    armorSnapshots: snapshotMaterials([royalSteel, goldMat, obsidianMat]),
    baseY: 1.24,
    hovering: true,
    wingBaseYaw: 0.34,
    wingFlapAmp: 0.3,
    rightArmBaseRot: [-0.36, 0.16, 0.24],
    leftArmBaseRot: [-0.36, -0.16, -0.24],
  });
}

/**
 * 7. SERPENT — Venomous Hydra
 * 3-headed scaled emerald horror with central horned serpent skull + 2 independently
 * snapping flanking heads, acid-ribbed fin wings, and a coiling armored tail.
 */
function buildSerpentBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scaleMat = createDragonScaleMaterial(0x0b3b24, { roughness: 0.32, metalness: 0.28 });
  const darkScaleMat = createDragonScaleMaterial(0x062015, { roughness: 0.4 });
  const venomCore = createEmissiveCoreMaterial(0x22c55e, 2.6);
  const fangMat = createObsidianMaterial({ color: 0xd1fae5, roughness: 0.3 });
  const finMemMat = createDragonScaleMaterial(0x14532d, {
    emissive: 0x15803d,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });

  // Coiled serpentine lower body (TubeGeometry coil)
  const coilPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i += 1) {
    const a = (i / 18) * Math.PI * 2.4;
    const r = 0.55 * (1 - i * 0.025);
    coilPts.push(new THREE.Vector3(Math.cos(a) * r, -0.82 + i * 0.055, Math.sin(a) * r));
  }
  const coilCurve = new THREE.CatmullRomCurve3(coilPts);
  bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 28, 0.19, 9, false), scaleMat));

  // Sculpted scaled torso + venom core
  const torso = new THREE.Mesh(createSculptedTorsoGeometry(0.92, 0.88), scaleMat);
  torso.position.y = 0.08;
  bodyPivot.add(torso);

  const ribcage = createSculptedRibcage(darkScaleMat, venomCore, 0.86, 4);
  ribcage.position.set(0, 0.52, 0.1);
  bodyPivot.add(ribcage);

  // Central serpent neck + head
  const mainNeckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.84, 0),
    new THREE.Vector3(0, 1.12, 0.12),
    new THREE.Vector3(0, 1.38, 0.22),
  ]);
  bodyPivot.add(new THREE.Mesh(new THREE.TubeGeometry(mainNeckCurve, 12, 0.13, 8, false), scaleMat));

  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: darkScaleMat,
    skullMat: scaleMat,
    eyeMat: venomCore,
    fangMat,
    hornMat: darkScaleMat,
    scale: 1.0,
    hornLength: 0.72,
    hornCurl: 0.75,
    snoutLength: 0.38,
  });
  headPivot.position.set(0, 1.4, 0.22);
  bodyPivot.add(headPivot);

  // 2 Flanking Hydra heads on curved TubeGeometry necks!
  const extraHeads: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const flankPivot = new THREE.Group();
    flankPivot.position.set(side * 0.32, 0.84, 0.04);

    const fNeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.28, 0.26, 0.12),
      new THREE.Vector3(side * 0.42, 0.48, 0.28),
    ]);
    flankPivot.add(
      new THREE.Mesh(new THREE.TubeGeometry(fNeckCurve, 12, 0.095, 7, false), scaleMat)
    );

    const { head: fHead } = createSculptedSkullHelm({
      armorMat: darkScaleMat,
      skullMat: scaleMat,
      eyeMat: venomCore,
      fangMat,
      hornMat: darkScaleMat,
      scale: 0.74,
      hornLength: 0.45,
      hornCurl: 0.65,
      snoutLength: 0.34,
    });
    fHead.position.set(side * 0.42, 0.48, 0.3);
    fHead.rotation.y = side * 0.25;
    flankPivot.add(fHead);

    bodyPivot.add(flankPivot);
    extraHeads.push(flankPivot);
  }

  // Acid-ribbed fin wings
  const leftWing = createArticulatedWing(darkScaleMat, finMemMat, -1, 1.55, 1.05);
  leftWing.position.set(-0.26, 0.78, -0.22);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(darkScaleMat, finMemMat, 1, 1.55, 1.05);
  rightWing.position.set(0.26, 0.78, -0.22);
  bodyPivot.add(rightWing);

  // Clawed forelimbs
  const rightArmRig = createArticulatedArm({
    armorMat: scaleMat,
    jointMat: darkScaleMat,
    clawMat: fangMat,
    side: 1,
    scale: 0.92,
  });
  rightArmRig.shoulderPivot.position.set(0.54, 0.68, 0.06);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: scaleMat,
    jointMat: darkScaleMat,
    clawMat: fangMat,
    side: -1,
    scale: 0.92,
  });
  leftArmRig.shoulderPivot.position.set(-0.54, 0.68, 0.06);
  bodyPivot.add(leftArmRig.shoulderPivot);

  // Whipping venomous tail
  const tail = createArmoredTail(scaleMat, venomCore, 7, 1.05);
  tail.root.position.set(0, -0.1, -0.34);
  bodyPivot.add(tail.root);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    venomCore,
    darkScaleMat,
    6,
    1.35,
    1.62,
    0.85
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    tailSegments: tail.segments,
    extraHeads,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([venomCore]),
    armorSnapshots: snapshotMaterials([scaleMat, darkScaleMat]),
    baseY: 1.06,
    wingBaseYaw: 0.44,
    wingFlapAmp: 0.24,
    rightArmBaseRot: [-0.4, 0.14, 0.25],
    leftArmBaseRot: [-0.4, -0.14, -0.25],
  });
}

/**
 * 8. ARCHITECT — Necro-Mecha Tyrant
 * Hammered dark-bronze & forged steel industrial juggernaut with horned furnace skull,
 * exposed reactor ribcage, bladed steel wings, rotating toothed gear-halo, and war-cleaver.
 */
function buildArchitectBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const bronzeMat = createMetallicArmorMaterial(0x452c1e, { roughness: 0.3, metalness: 0.88 });
  const ironMat = createMetallicArmorMaterial(0x1f242d, { roughness: 0.32, metalness: 0.86 });
  const forgeCore = createEmissiveCoreMaterial(0xf97316, 2.7);
  const magmaMat = createMagmaMaterial(2.2);
  const wingMemMat = createMetallicArmorMaterial(0x2a1a14, {
    emissive: 0x7c2d12,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
  });

  // Sculpted armored chassis + furnace reactor ribcage
  const torso = new THREE.Mesh(createSculptedTorsoGeometry(1.06, 0.96), bronzeMat);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const ribcage = createSculptedRibcage(ironMat, forgeCore, 1.0, 4);
  ribcage.position.set(0, 0.52, 0.12);
  bodyPivot.add(ribcage);

  // Heavy mechanical legs
  const leftLeg = createSculptedLeg(ironMat, bronzeMat, -1, 1.08);
  leftLeg.position.set(-0.32, 0.04, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = createSculptedLeg(ironMat, bronzeMat, 1, 1.08);
  rightLeg.position.set(0.32, 0.04, 0);
  bodyPivot.add(rightLeg);

  // Horned iron skull faceplate
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: bronzeMat,
    skullMat: ironMat,
    eyeMat: forgeCore,
    fangMat: bronzeMat,
    hornMat: ironMat,
    scale: 1.1,
    hornLength: 0.78,
    hornCurl: 0.72,
    crownSpikes: 3,
  });
  headPivot.position.set(0, 1.2, 0.08);
  bodyPivot.add(headPivot);

  // Spiked industrial pauldrons
  const lPauldron = createSculptedPauldron(bronzeMat, ironMat, forgeCore, -1, 1.2);
  lPauldron.position.set(-0.68, 0.88, 0);
  bodyPivot.add(lPauldron);

  const rPauldron = createSculptedPauldron(bronzeMat, ironMat, forgeCore, 1, 1.2);
  rPauldron.position.set(0.68, 0.88, 0);
  bodyPivot.add(rPauldron);

  // Bladed steel wings
  const leftWing = createArticulatedWing(ironMat, wingMemMat, -1, 1.65, 1.12);
  leftWing.position.set(-0.28, 0.84, -0.28);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(ironMat, wingMemMat, 1, 1.65, 1.12);
  rightWing.position.set(0.28, 0.84, -0.28);
  bodyPivot.add(rightWing);

  // Extruded toothed cogwheel halo behind shoulders!
  const gearShape = new THREE.Shape();
  const teeth = 12;
  const innerR = 0.56;
  const outerR = 0.72;
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    if (i === 0) gearShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else gearShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  gearShape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.42, 0, Math.PI * 2, true);
  gearShape.holes.push(hole);

  const gearHalo = new THREE.Mesh(
    new THREE.ExtrudeGeometry(gearShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    }),
    bronzeMat
  );
  gearHalo.position.set(0, 1.05, -0.34);
  bodyPivot.add(gearHalo);

  // Articulated arms + serrated industrial greatsword
  const cleaver = createSerratedGreatsword(ironMat, magmaMat, bronzeMat, 1.18);
  const rightArmRig = createArticulatedArm({
    armorMat: bronzeMat,
    jointMat: ironMat,
    clawMat: ironMat,
    side: 1,
    scale: 1.12,
    weapon: cleaver,
  });
  rightArmRig.shoulderPivot.position.set(0.7, 0.8, 0);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: bronzeMat,
    jointMat: ironMat,
    clawMat: ironMat,
    side: -1,
    scale: 1.12,
  });
  leftArmRig.shoulderPivot.position.set(-0.7, 0.8, 0);
  bodyPivot.add(leftArmRig.shoulderPivot);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    forgeCore,
    ironMat,
    6,
    1.4,
    1.68,
    0.92
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([forgeCore, magmaMat]),
    armorSnapshots: snapshotMaterials([bronzeMat, ironMat]),
    baseY: 1.12,
    wingBaseYaw: 0.48,
    wingFlapAmp: 0.2,
    rightArmBaseRot: [-0.32, 0.14, 0.22],
    leftArmBaseRot: [-0.28, -0.14, -0.22],
    customUpdate(t, state) {
      gearHalo.rotation.z = t * (state === 'defeat' ? 0.1 : state === 'attack' ? 3.8 : 1.1);
    },
  });
}

/**
 * 9. SCARAB — Pharaoh of the Sands
 * Weathered desert sandstone, burnished royal gold & obsidian tomb-lord with flared
 * Nemes headdress, gilded ribcage, golden scarab-bat wings, and Cursed Pharaoh Scepter.
 */
function buildScarabBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const sandstoneMat = createSandstoneMaterial(0x9a7b4f);
  const goldMat = createDesertGoldMaterial();
  const obsidianMat = createObsidianMaterial({ color: 0x17141f });
  const solarCore = createEmissiveCoreMaterial(0xf59e0b, 2.7);
  const wingMemMat = createDesertGoldMaterial({
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });

  // Sculpted sandstone & gold torso + gilded ribcage
  const torso = new THREE.Mesh(createSculptedTorsoGeometry(0.96, 0.94), sandstoneMat);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const ribcage = createSculptedRibcage(goldMat, solarCore, 0.94, 4);
  ribcage.position.set(0, 0.52, 0.1);
  bodyPivot.add(ribcage);

  // Armored desert legs
  const leftLeg = createSculptedLeg(sandstoneMat, goldMat, -1, 1.05);
  leftLeg.position.set(-0.28, 0.04, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = createSculptedLeg(sandstoneMat, goldMat, 1, 1.05);
  rightLeg.position.set(0.28, 0.04, 0);
  bodyPivot.add(rightLeg);

  // Pharaoh Skull Helm + Extruded flared Nemes Headdress
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: goldMat,
    skullMat: obsidianMat,
    eyeMat: solarCore,
    fangMat: goldMat,
    hornMat: goldMat,
    scale: 1.04,
    hornLength: 0.82,
    hornCurl: 0.88,
    crownSpikes: 1,
  });

  // Flared Pharaoh Nemes hood behind skull
  const nemesShape = new THREE.Shape();
  nemesShape.moveTo(0, 0.38);
  nemesShape.lineTo(0.46, 0.24);
  nemesShape.lineTo(0.36, -0.34);
  nemesShape.lineTo(0.18, -0.26);
  nemesShape.lineTo(0, -0.18);
  nemesShape.lineTo(-0.18, -0.26);
  nemesShape.lineTo(-0.36, -0.34);
  nemesShape.lineTo(-0.46, 0.24);
  nemesShape.closePath();

  const nemes = new THREE.Mesh(
    new THREE.ExtrudeGeometry(nemesShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 1,
    }),
    goldMat
  );
  nemes.position.set(0, 0.02, -0.16);
  headPivot.add(nemes);

  headPivot.position.set(0, 1.18, 0.06);
  bodyPivot.add(headPivot);

  // Gilded pauldrons
  const lPauldron = createSculptedPauldron(goldMat, obsidianMat, goldMat, -1, 1.1);
  lPauldron.position.set(-0.62, 0.88, 0);
  bodyPivot.add(lPauldron);

  const rPauldron = createSculptedPauldron(goldMat, obsidianMat, goldMat, 1, 1.1);
  rPauldron.position.set(0.62, 0.88, 0);
  bodyPivot.add(rPauldron);

  // Golden scarab-bat wings
  const leftWing = createArticulatedWing(goldMat, wingMemMat, -1, 1.75, 1.18);
  leftWing.position.set(-0.26, 0.82, -0.26);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(goldMat, wingMemMat, 1, 1.75, 1.18);
  rightWing.position.set(0.26, 0.82, -0.26);
  bodyPivot.add(rightWing);

  // Arms + Cursed Pharaoh Scepter
  const scepter = createPharaohScepter(goldMat, obsidianMat, solarCore, 1.22);
  const rightArmRig = createArticulatedArm({
    armorMat: sandstoneMat,
    jointMat: goldMat,
    clawMat: goldMat,
    side: 1,
    scale: 1.04,
    weapon: scepter,
  });
  rightArmRig.shoulderPivot.position.set(0.64, 0.8, 0);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: sandstoneMat,
    jointMat: goldMat,
    clawMat: goldMat,
    side: -1,
    scale: 1.04,
  });
  leftArmRig.shoulderPivot.position.set(-0.64, 0.8, 0);
  bodyPivot.add(leftArmRig.shoulderPivot);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    solarCore,
    goldMat,
    6,
    1.38,
    1.7,
    0.95
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([solarCore]),
    armorSnapshots: snapshotMaterials([sandstoneMat, goldMat, obsidianMat]),
    baseY: 1.1,
    wingBaseYaw: 0.4,
    wingFlapAmp: 0.26,
    rightArmBaseRot: [-0.35, 0.16, 0.22],
    leftArmBaseRot: [-0.28, -0.16, -0.22],
  });
}

/**
 * 10. WENDIGO — Glacial Wendigo
 * Terrifying frost-cursed stag-skull predator with towering branching antlers,
 * gaunt exposed frost-ribcage, crystalline ice wings, and twin Glacial Hellblades.
 */
function buildWendigoBoss(): BossModel3DHandle {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const darkFrostHide = createObsidianMaterial({ color: 0x0f1d2e, roughness: 0.42 });
  const boneMat = createSandstoneMaterial(0xdbeafe, { roughness: 0.45 });
  const iceMat = createIceCrystalMaterial(0x38bdf8);
  const cryoCore = createEmissiveCoreMaterial(0x38bdf8, 2.8);
  const wingMemMat = createIceCrystalMaterial(0x0284c7, { side: THREE.DoubleSide });

  // Gaunt exposed frost ribcage + dark hunched torso
  const ribcage = createSculptedRibcage(boneMat, cryoCore, 1.04, 5);
  ribcage.position.set(0, 0.54, 0.04);
  bodyPivot.add(ribcage);

  const pelvis = new THREE.Mesh(createSculptedTorsoGeometry(0.68, 0.48), darkFrostHide);
  pelvis.position.y = -0.06;
  bodyPivot.add(pelvis);

  // Long predatory frost legs
  const leftLeg = createSculptedLeg(darkFrostHide, iceMat, -1, 1.12);
  leftLeg.position.set(-0.28, 0.04, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = createSculptedLeg(darkFrostHide, iceMat, 1, 1.12);
  rightLeg.position.set(0.28, 0.04, 0);
  bodyPivot.add(rightLeg);

  // Elongated stag skull with towering branching antlers!
  const { head: headPivot, jaw: jawPivot } = createSculptedSkullHelm({
    armorMat: iceMat,
    skullMat: boneMat,
    eyeMat: cryoCore,
    fangMat: iceMat,
    hornMat: boneMat,
    scale: 1.04,
    hornLength: 1.18,
    hornCurl: 0.95,
    snoutLength: 0.4,
  });

  // Secondary branching antler tines on each main horn
  const tineGeo = createCurvedHornGeometry(0.45, 0.032, 0.55);
  for (const side of [-1, 1] as const) {
    const tine1 = new THREE.Mesh(tineGeo, boneMat);
    tine1.position.set(side * 0.36, 0.62, -0.14);
    tine1.rotation.set(0.3, side * 0.4, -side * 0.95);
    if (side === -1) tine1.scale.x = -1;
    headPivot.add(tine1);

    const tine2 = new THREE.Mesh(tineGeo, iceMat);
    tine2.position.set(side * 0.48, 0.88, -0.22);
    tine2.rotation.set(-0.15, side * 0.2, -side * 0.35);
    tine2.scale.setScalar(0.8);
    if (side === -1) tine2.scale.x = -0.8;
    headPivot.add(tine2);
  }

  headPivot.position.set(0, 1.24, 0.14);
  bodyPivot.add(headPivot);

  // Ice-spiked shoulder crests
  const lPauldron = createSculptedPauldron(darkFrostHide, iceMat, iceMat, -1, 1.04);
  lPauldron.position.set(-0.56, 0.9, 0);
  bodyPivot.add(lPauldron);

  const rPauldron = createSculptedPauldron(darkFrostHide, iceMat, iceMat, 1, 1.04);
  rPauldron.position.set(0.56, 0.9, 0);
  bodyPivot.add(rPauldron);

  // Jagged crystalline ice wings
  const leftWing = createArticulatedWing(iceMat, wingMemMat, -1, 1.72, 1.2);
  leftWing.position.set(-0.24, 0.86, -0.24);
  bodyPivot.add(leftWing);

  const rightWing = createArticulatedWing(iceMat, wingMemMat, 1, 1.72, 1.2);
  rightWing.position.set(0.24, 0.86, -0.24);
  bodyPivot.add(rightWing);

  // Long lanky clawed arms + Twin Glacial Hellblades
  const rightBlade = createTwinHellblade(iceMat, cryoCore, darkFrostHide, 1.15);
  const leftBlade = createTwinHellblade(iceMat, cryoCore, darkFrostHide, 1.15);

  const rightArmRig = createArticulatedArm({
    armorMat: darkFrostHide,
    jointMat: iceMat,
    clawMat: iceMat,
    side: 1,
    scale: 1.04,
    upperLen: 0.64,
    forearmLen: 0.62,
    weapon: rightBlade,
  });
  rightArmRig.shoulderPivot.position.set(0.58, 0.84, 0.04);
  bodyPivot.add(rightArmRig.shoulderPivot);

  const leftArmRig = createArticulatedArm({
    armorMat: darkFrostHide,
    jointMat: iceMat,
    clawMat: iceMat,
    side: -1,
    scale: 1.04,
    upperLen: 0.64,
    forearmLen: 0.62,
    weapon: leftBlade,
  });
  leftArmRig.shoulderPivot.position.set(-0.58, 0.84, 0.04);
  bodyPivot.add(leftArmRig.shoulderPivot);

  // Frost-spined tail
  const tail = createArmoredTail(darkFrostHide, iceMat, 5, 0.92);
  tail.root.position.set(0, 0.08, -0.26);
  bodyPivot.add(tail.root);

  const { container: orbitRing, shards: orbitShards } = createOrbitingRunes(
    cryoCore,
    iceMat,
    6,
    1.36,
    1.72,
    0.92
  );
  root.add(orbitRing);

  return wrapRig({
    root,
    bodyPivot,
    headPivot,
    jawPivot,
    leftWing,
    rightWing,
    leftArm: leftArmRig.shoulderPivot,
    rightArm: rightArmRig.shoulderPivot,
    leftForearm: leftArmRig.elbowPivot,
    rightForearm: rightArmRig.elbowPivot,
    tailSegments: tail.segments,
    orbitRing,
    orbitShards,
    coreSnapshots: snapshotMaterials([cryoCore]),
    armorSnapshots: snapshotMaterials([darkFrostHide, boneMat]),
    baseY: 1.14,
    wingBaseYaw: 0.38,
    wingFlapAmp: 0.3,
    rightArmBaseRot: [-0.46, 0.14, 0.24],
    leftArmBaseRot: [-0.46, -0.14, -0.24],
  });
}

// ============================================================================
// Factory Export
// ============================================================================

export function createBossModel3D(kind: BossCharacterKey): BossModel3DHandle {
  switch (kind) {
    case 'sentinel':
      return buildSentinelBoss();
    case 'dragon':
      return buildDragonBoss();
    case 'warden':
      return buildWardenBoss();
    case 'phantom':
      return buildPhantomBoss();
    case 'titan':
      return buildTitanBoss();
    case 'overlord':
      return buildOverlordBoss();
    case 'serpent':
      return buildSerpentBoss();
    case 'architect':
      return buildArchitectBoss();
    case 'scarab':
      return buildScarabBoss();
    case 'wendigo':
      return buildWendigoBoss();
    default:
      return buildWardenBoss();
  }
}
