import * as THREE from 'three';
import {
  createDesertGoldMaterial,
  createEmissiveCoreMaterial,
  createMetallicArmorMaterial,
} from './engine';
import {
  createFresnelAuraMaterial,
  createSlashWaveMaterial,
} from './shaders';

export type HeroAnimationState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'windup'
  | 'attack'
  | 'hit';

export interface HeroAvatar3DHandle {
  group: THREE.Group;
  update(t: number, state: HeroAnimationState, actionProgress?: number): void;
}

// ============================================================================
// Procedural Sculpted Geometry Builders (Lean, High-Craft, 60fps Budget)
// ============================================================================

/**
 * Sculpts a sleek, handsome anime/heroic head (NO round chibi bobblehead):
 * - Clean oval cranium with subtle brow ridge & cheek planes
 * - Chiseled, tapered jawline and defined chin
 * - Subtle sculpted nose ridge integrated cleanly with the face
 */
function createHeroHeadGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(0.18, 22, 18);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = y / 0.18; // -1 (chin) .. +1 (crown)

    // Sleek heroic oval proportions (narrower temples, natural depth)
    x *= 0.87;
    y *= 1.09;
    z *= 0.96;

    // Chiseled jawline & handsome tapered chin below eye line
    if (ny < 0.05) {
      const t = Math.min(1, (0.05 - ny) / 1.05); // 0 at eye line -> 1 at chin
      const jawTaper = 1.0 - 0.56 * Math.pow(t, 1.45);
      x *= jawTaper;

      if (z > 0) {
        // Slightly sharper forward chin plane
        const centerMask = Math.max(0, 1 - Math.abs(x) / 0.13);
        z += centerMask * t * (1 - t * 0.42) * 0.024;
      } else {
        // Clean undercut behind jaw toward neck
        z *= 1.0 - t * 0.36;
      }
    }

    // Subtle brow & cheekbone definition on front face
    if (z > 0.04) {
      const browBand = Math.exp(-Math.pow((ny - 0.24) / 0.16, 2));
      const eyeSocketBand = Math.exp(-Math.pow((ny - 0.04) / 0.15, 2));
      const lateralEye = Math.exp(-Math.pow((Math.abs(x) - 0.062) / 0.05, 2));

      z += browBand * 0.009;
      z -= eyeSocketBand * lateralEye * 0.008;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a sleek pointed Hylian ear geometry (extends toward +X, mirror for -X).
 */
function createPointedEarGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.022);
  shape.quadraticCurveTo(0.055, -0.026, 0.118, 0.024);
  shape.quadraticCurveTo(0.072, 0.036, 0.015, 0.024);
  shape.lineTo(0, 0.018);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geom.translate(0, 0, -0.006);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a sharp almond-shaped stylized eye backing/iris plate (no goofy circles).
 */
function createAlmondEyeGeometry(
  width = 0.056,
  height = 0.032,
  depth = 0.008
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh * 0.15);
  shape.quadraticCurveTo(-hw * 0.25, hh * 1.05, hw * 0.35, hh * 0.85);
  shape.quadraticCurveTo(hw * 0.82, hh * 0.55, hw, 0.0);
  shape.quadraticCurveTo(hw * 0.45, -hh * 0.92, -hw * 0.2, -hh * 0.82);
  shape.quadraticCurveTo(-hw * 0.72, -hh * 0.65, -hw, -hh * 0.15);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geom.translate(0, 0, -depth * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a sleek, curved, tapered diamond-section anime hair lock.
 * Origin is at the root (y = 0); strand sweeps downward along -Y with curvature
 * in X and Z, tapering cleanly to a sharp golden point.
 */
function createHairLockGeometry(
  length = 0.24,
  width = 0.068,
  thickness = 0.038,
  curveZ = 0.045,
  curveX = 0.02,
  segments = 8
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Slight fullness near upper third, crisp taper to tip
    const profile =
      t < 0.22
        ? 0.65 + (t / 0.22) * 0.35
        : Math.pow(Math.max(0, 1 - (t - 0.22) / 0.78), 1.15);

    const w = width * 0.5 * profile;
    const d = thickness * 0.5 * profile;

    const cy = -t * length;
    const cz = Math.sin(t * Math.PI * 0.85) * curveZ + t * t * curveZ * 0.35;
    const cx = t * t * curveX;

    // 4-point diamond cross-section (front, right, back, left)
    positions.push(cx, cy, cz + d);
    positions.push(cx + w, cy, cz);
    positions.push(cx, cy, cz - d);
    positions.push(cx - w, cy, cz);

    if (i < segments) {
      const a = i * 4;
      const b = (i + 1) * 4;
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        indices.push(a + k, b + k, a + kn);
        indices.push(a + kn, b + k, b + kn);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates an athletic V-tapered Champion's Tunic torso mesh (waist y = 0 to collar y = 0.66).
 */
function createChampionTunicTorsoGeometry(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.168, 0.0),
    new THREE.Vector2(0.156, 0.11),
    new THREE.Vector2(0.168, 0.24),
    new THREE.Vector2(0.205, 0.40),
    new THREE.Vector2(0.232, 0.54),
    new THREE.Vector2(0.212, 0.62),
    new THREE.Vector2(0.118, 0.66),
    new THREE.Vector2(0.072, 0.66),
  ];

  const geom = new THREE.LatheGeometry(profile, 22);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const ny = Math.min(1, Math.max(0, y / 0.66));
    const chestCurve = Math.sin(ny * Math.PI);

    // Athletic chest depth (flatter than a barrel, sculpted sternum & back)
    let nz = z * 0.66;
    if (z > 0) {
      const pectoral = Math.max(0, 1 - Math.abs(x) / 0.22);
      nz += pectoral * chestCurve * 0.026;
    } else {
      const backSlope = Math.max(0, 1 - Math.abs(x) / 0.16);
      nz += backSlope * chestCurve * 0.012;
    }

    pos.setZ(i, nz);
  }

  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a gracefully curved tunic skirt / tasset panel wrapping around a vertical arc.
 * Origin is at the top waist hinge (y = 0) hanging downward to -height.
 */
function createCurvedClothPanelGeometry(
  topWidth: number,
  bottomWidth: number,
  height: number,
  arcRadius: number,
  flareZ = 0.045,
  segX = 8,
  segY = 6
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 top -> 1 bottom
    const curW = topWidth + (bottomWidth - topWidth) * v;
    const y = -v * height;
    const r = arcRadius + v * flareZ;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const angle = ((u - 0.5) * curW) / Math.max(0.08, arcRadius);
      const x = Math.sin(angle) * r;
      const z = (Math.cos(angle) - 1.0) * r + v * flareZ;

      positions.push(x, y, z);
      uvs.push(u, v);

      if (iy < segY && ix < segX) {
        const a = iy * (segX + 1) + ix;
        const b = a + 1;
        const c = a + (segX + 1);
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a sleek, tapered pointed adventurer cap tail segment (draping along -Z / -Y).
 */
function createCapConeGeometry(
  baseRadius: number,
  tipRadius: number,
  length: number,
  droopY = -0.09,
  segments = 10
): THREE.BufferGeometry {
  const radial = 14;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segments; iy++) {
    const t = iy / segments;
    const r = baseRadius + (tipRadius - baseRadius) * Math.pow(t, 0.92);
    const cz = -t * length;
    const cy = droopY * t * t;

    for (let ix = 0; ix <= radial; ix++) {
      const a = (ix / radial) * Math.PI * 2;
      // Subtle cloth flattening toward the pointed tip
      const rx = r * (1.0 - 0.14 * t);
      const ry = r * (0.94 - 0.18 * t);
      positions.push(Math.cos(a) * rx, cy + Math.sin(a) * ry, cz);

      if (iy < segments && ix < radial) {
        const rowA = iy * (radial + 1) + ix;
        const rowB = (iy + 1) * (radial + 1) + ix;
        indices.push(rowA, rowB, rowA + 1);
        indices.push(rowA + 1, rowB, rowB + 1);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the iconic swept winged Master-style crossguard (centered at origin).
 */
function createWingedCrossguardGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.048, -0.034);
  shape.lineTo(0.048, -0.034);
  shape.lineTo(0.088, 0.014);
  shape.lineTo(0.175, 0.072);
  shape.lineTo(0.198, 0.098);
  shape.lineTo(0.132, 0.082);
  shape.lineTo(0.068, 0.052);
  shape.lineTo(0.042, 0.066);
  shape.lineTo(0, 0.042);
  shape.lineTo(-0.042, 0.066);
  shape.lineTo(-0.068, 0.052);
  shape.lineTo(-0.132, 0.082);
  shape.lineTo(-0.198, 0.098);
  shape.lineTo(-0.175, 0.072);
  shape.lineTo(-0.088, 0.014);
  shape.closePath();

  const depth = 0.034;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geom.translate(0, 0, -depth * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a sleek, razor-sharp diamond-cross-section Master-style broadsword blade
 * with flared ricasso base at y = 0 extending cleanly along +Y to `length`.
 */
function createMasterBladeGeometry(
  length = 1.06,
  baseWidth = 0.096
): THREE.BufferGeometry {
  const hw = baseWidth * 0.5;
  // Cross-section stations: [y, halfWidth, halfThickness]
  const stations: Array<[number, number, number]> = [
    [0.0, hw * 0.78, 0.014],
    [length * 0.08, hw * 1.16, 0.017], // iconic flared Master Sword ricasso
    [length * 0.14, hw * 0.86, 0.015],
    [length * 0.45, hw * 0.78, 0.014],
    [length * 0.82, hw * 0.64, 0.012],
    [length * 0.93, hw * 0.34, 0.008],
    [length, 0.001, 0.001],
  ];

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const [y, w, d] = stations[i];
    // 4-point diamond blade profile (+Z ridge, +X edge, -Z ridge, -X edge)
    positions.push(0, y, d);
    positions.push(w, y, 0);
    positions.push(0, y, -d);
    positions.push(-w, y, 0);

    if (i < stations.length - 1) {
      const a = i * 4;
      const b = (i + 1) * 4;
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        indices.push(a + k, a + kn, b + k);
        indices.push(a + kn, b + kn, b + k);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a pointed, gently cambered Hylian-style Kite Shield geometry.
 * Front emblem face points along +Z; top arch is +Y, pointed tip is -Y.
 */
function createKiteShieldGeometry(
  width = 0.44,
  height = 0.62,
  depth = 0.028,
  camber = 0.048
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(0, -hh); // bottom sharp kite point
  shape.quadraticCurveTo(hw * 0.88, -hh * 0.48, hw, hh * 0.34);
  shape.lineTo(hw * 0.94, hh * 0.76);
  shape.quadraticCurveTo(hw * 0.48, hh * 0.96, 0, hh);
  shape.quadraticCurveTo(-hw * 0.48, hh * 0.96, -hw * 0.94, hh * 0.76);
  shape.lineTo(-hw, hh * 0.34);
  shape.quadraticCurveTo(-hw * 0.88, -hh * 0.48, 0, -hh);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geom.translate(0, 0, -depth * 0.5);

  // Apply subtle heroic cylindrical curvature across X
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / hw;
    pos.setZ(i, z - nx * nx * camber);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a sleek raised golden Winged Emblem & Triforce-inspired crest for the shield face.
 */
function createShieldWingCrestGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Stylized symmetrical soaring golden bird-wing silhouette
  shape.moveTo(0, -0.075);
  shape.lineTo(0.032, -0.025);
  shape.lineTo(0.115, -0.042);
  shape.lineTo(0.145, 0.018);
  shape.lineTo(0.088, 0.012);
  shape.lineTo(0.128, 0.068);
  shape.lineTo(0.048, 0.042);
  shape.lineTo(0.018, 0.072);
  shape.lineTo(0, 0.052);
  shape.lineTo(-0.018, 0.072);
  shape.lineTo(-0.048, 0.042);
  shape.lineTo(-0.128, 0.068);
  shape.lineTo(-0.088, 0.012);
  shape.lineTo(-0.145, 0.018);
  shape.lineTo(-0.115, -0.042);
  shape.lineTo(-0.032, -0.025);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geom.translate(0, 0, -0.007);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a crisp equilateral golden triangle emblem piece for the triple-triangle crest.
 */
function createEmblemTriangleGeometry(size = 0.046): THREE.BufferGeometry {
  const h = size * 0.866;
  const shape = new THREE.Shape();
  shape.moveTo(0, h * 0.62);
  shape.lineTo(size * 0.5, -h * 0.38);
  shape.lineTo(-size * 0.5, -h * 0.38);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geom.translate(0, 0, -0.007);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a sweeping crescent sword energy slash ribbon mesh for heroic attacks.
 */
function createHeroSlashArcGeometry(
  innerRadius = 0.58,
  outerRadius = 1.54,
  arcAngle = Math.PI * 1.04,
  segments = 24
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = -arcAngle * 0.52 + u * arcAngle;
    const taper = Math.sin(u * Math.PI);
    const rOut = innerRadius + (outerRadius - innerRadius) * (0.24 + 0.76 * taper);
    const rIn = innerRadius + (outerRadius - innerRadius) * (0.16 * (1 - taper));
    const zWave = Math.sin(u * Math.PI) * 0.16;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    positions.push(cos * rIn, sin * rIn, zWave * 0.35);
    positions.push(cos * rOut, sin * rOut, zWave);

    uvs.push(u, 0);
    uvs.push(u, 1);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the sleek athletic Zelda Link–inspired Blue Champion 3D Hero Avatar:
 * - Heroic ~1:5.5 head-to-body ratio (~2.18 units tall, feet planted cleanly at y = 0, faces +Z)
 * - Sculpted handsome face with sharp determined sapphire eyes & angled brows, pointed Hylian ears,
 *   layered swept golden-blonde hair with side bangs, and an articulated royal-blue pointed adventurer cap
 * - Royal Sky-Blue Champion's Tunic with gold-and-white hero embroidery trim, angled brown leather
 *   cross-chest baldric & golden buckle, fitted cream undersleeves & adventurer trousers,
 *   tall cuffed brown leather boots, and dark leather gauntlets
 * - Right hand: Sleek Blue-and-Gold Master-style Runic Broadsword with cyan-gold slash-wave
 * - Left arm: Ornate Blue-and-Gold Hylian-style Kite Shield with raised golden crest & guard aura
 * - Back: Diagonal leather scabbard & billowing blue-trimmed adventure sash
 */
export function createHeroAvatar3D(): HeroAvatar3DHandle {
  const group = new THREE.Group();
  group.name = 'EduFlowHeroAvatar3D';

  // ---- Heroic PBR Materials (Vibrant in 360° Daylight & Studio Lighting) ----
  const championBlueTunicMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.52,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const royalBlueClothMat = new THREE.MeshStandardMaterial({
    color: 0x1d6fd8,
    roughness: 0.48,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const deepRoyalBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1e40af,
    roughness: 0.44,
    metalness: 0.14,
  });
  const creamLinenMat = new THREE.MeshStandardMaterial({
    color: 0xf6f0e1,
    roughness: 0.62,
    metalness: 0.02,
  });
  const adventurerTrouserMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc5,
    roughness: 0.66,
    metalness: 0.02,
  });
  const crispWhiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.36,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const leatherBrownMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a1e,
    roughness: 0.56,
    metalness: 0.08,
  });
  const darkLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b1f10,
    roughness: 0.5,
    metalness: 0.12,
  });
  const bootSoleMat = new THREE.MeshStandardMaterial({
    color: 0x1c1410,
    roughness: 0.72,
    metalness: 0.08,
  });
  const heroSkinMat = new THREE.MeshStandardMaterial({
    color: 0xf4c7a3,
    roughness: 0.5,
    metalness: 0.02,
  });
  const blondeHairMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.4,
    metalness: 0.14,
  });
  const blondeHairDeepMat = new THREE.MeshStandardMaterial({
    color: 0xca8a04,
    roughness: 0.46,
    metalness: 0.12,
  });
  const heroGoldMat = createDesertGoldMaterial({
    color: 0xfbbf24,
    emissive: 0x92400e,
    emissiveIntensity: 0.2,
    metalness: 0.88,
    roughness: 0.22,
  });
  const silverSteelMat = createMetallicArmorMaterial(0xe2e8f0, {
    metalness: 0.92,
    roughness: 0.18,
  });
  const guardMetalBlueMat = createMetallicArmorMaterial(0x1d4ed8, {
    metalness: 0.78,
    roughness: 0.24,
  });
  const shieldRoyalMat = createMetallicArmorMaterial(0x1d5fd6, {
    metalness: 0.56,
    roughness: 0.28,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.24,
    metalness: 0.02,
  });
  const eyeLashMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.05,
  });
  const eyePupilMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.1,
  });
  const mouthLineMat = new THREE.MeshStandardMaterial({
    color: 0xb97a63,
    roughness: 0.55,
    metalness: 0.0,
  });

  // Emissive & Shader Materials for Runic Sword, Eyes, Shield Guard & Slash-Wave
  const eyeIrisMat = createEmissiveCoreMaterial(0x0284c7, 0.95, {
    roughness: 0.14,
  });
  const eyeGlintMat = createEmissiveCoreMaterial(0xffffff, 2.0);
  const runicBladeGlowMat = createEmissiveCoreMaterial(0x38bdf8, 1.35);
  const guardGemMat = createEmissiveCoreMaterial(0xfde047, 1.85);
  const bladeAuraMat = createFresnelAuraMaterial(0x38bdf8, 0.0);
  const shieldAuraMat = createFresnelAuraMaterial(0x38bdf8, 0.0);
  const slashTrailMat = createSlashWaveMaterial(0x38bdf8, {
    opacity: 0,
    intensity: 2.6,
  });

  // Pre-allocated colors (zero per-frame GC allocations)
  const zeroColor = new THREE.Color(0x000000);
  const baseGoldEmissive = new THREE.Color(0x92400e);
  const runeSkyCyan = new THREE.Color(0x38bdf8);
  const slashChargeGold = new THREE.Color(0xfde047);
  const slashCyanGold = new THREE.Color(0x7dd3fc);
  const guardImpactColor = new THREE.Color(0x60a5fa);
  const hitTintColor = new THREE.Color(0xf87171);

  const enableShadows = (mesh: THREE.Mesh): THREE.Mesh => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // ============================================================================
  // MAIN HERO RIG (Hip pivot at y = 0.96 -> boot soles rest cleanly at y = 0.00)
  // ============================================================================
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.96;
  group.add(bodyPivot);

  // ============================================================================
  // ATHLETIC TORSO, BLUE CHAMPION'S TUNIC, BALDRIC, SCABBARD & ADVENTURE SASH
  // ============================================================================
  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  // Sculpted Royal Sky-Blue Champion's Tunic torso
  const torsoMesh = enableShadows(
    new THREE.Mesh(createChampionTunicTorsoGeometry(), championBlueTunicMat)
  );
  torsoGroup.add(torsoMesh);

  // Crisp ivory-cream undershirt V-collar & inner laced placket
  const collarInsert = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.112, 0.11, 14), creamLinenMat)
  );
  collarInsert.scale.set(1.02, 1.0, 0.8);
  collarInsert.position.set(0, 0.635, 0.012);
  torsoGroup.add(collarInsert);

  // Turned-out royal-blue V-neck tunic lapel + crisp gold-and-white collar embroidery
  for (const side of [-1, 1]) {
    const lapelWhite = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.175, 0.018), crispWhiteTrimMat)
    );
    lapelWhite.position.set(side * 0.056, 0.568, 0.125);
    lapelWhite.rotation.set(0.18, side * 0.22, -side * 0.36);
    torsoGroup.add(lapelWhite);

    const lapelGold = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.165, 0.02), heroGoldMat)
    );
    lapelGold.position.set(side * 0.044, 0.566, 0.129);
    lapelGold.rotation.set(0.18, side * 0.22, -side * 0.36);
    torsoGroup.add(lapelGold);
  }

  // Heroic embroidered chest emblem (subtle white-and-gold BOTW Champion motif)
  const chestDiamondWhite = enableShadows(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), crispWhiteTrimMat)
  );
  chestDiamondWhite.scale.set(1.25, 1.45, 0.22);
  chestDiamondWhite.position.set(0, 0.44, 0.146);
  torsoGroup.add(chestDiamondWhite);

  const chestDiamondGold = enableShadows(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), heroGoldMat)
  );
  chestDiamondGold.scale.set(1.15, 1.35, 0.26);
  chestDiamondGold.position.set(0, 0.44, 0.152);
  torsoGroup.add(chestDiamondGold);

  // Subtle shoulder yoke seam trim (white + gold embroidery along clavicle)
  for (const side of [-1, 1]) {
    const yokeTrim = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.014, 0.024), crispWhiteTrimMat)
    );
    yokeTrim.position.set(side * 0.142, 0.622, 0.045);
    yokeTrim.rotation.set(0.16, -side * 0.28, -side * 0.22);
    torsoGroup.add(yokeTrim);
  }

  // ---- Split Champion's Tunic Skirt Panels (Front Tabard, Back Coattail & Side Tassets) ----
  const frontSkirtPivot = new THREE.Group();
  frontSkirtPivot.position.set(0, 0.05, 0.112);
  torsoGroup.add(frontSkirtPivot);

  const frontSkirtMesh = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.24, 0.31, 0.34, 0.165, 0.045),
      championBlueTunicMat
    )
  );
  frontSkirtPivot.add(frontSkirtMesh);

  // Crisp white + golden embroidery strips at front tunic hem (flush outside skirt flare)
  const frontHemWhite = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.298, 0.312, 0.042, 0.205, 0.006, 8, 2),
      crispWhiteTrimMat
    )
  );
  frontHemWhite.position.set(0, -0.298, 0.043);
  frontSkirtPivot.add(frontHemWhite);

  const frontHemGold = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.296, 0.308, 0.015, 0.209, 0.002, 8, 1),
      heroGoldMat
    )
  );
  frontHemGold.position.set(0, -0.312, 0.047);
  frontSkirtPivot.add(frontHemGold);

  // Back tunic coattail (slightly longer, animated dynamically)
  const backSkirtPivot = new THREE.Group();
  backSkirtPivot.position.set(0, 0.05, -0.112);
  torsoGroup.add(backSkirtPivot);

  const backSkirtMesh = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.26, 0.35, 0.39, 0.17, 0.055),
      championBlueTunicMat
    )
  );
  backSkirtMesh.rotation.y = Math.PI;
  backSkirtPivot.add(backSkirtMesh);

  const backHemWhite = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.335, 0.352, 0.044, 0.22, 0.007, 8, 2),
      crispWhiteTrimMat
    )
  );
  backHemWhite.rotation.y = Math.PI;
  backHemWhite.position.set(0, -0.346, -0.053);
  backSkirtPivot.add(backHemWhite);

  const backHemGold = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.332, 0.346, 0.016, 0.224, 0.002, 8, 1),
      heroGoldMat
    )
  );
  backHemGold.rotation.y = Math.PI;
  backHemGold.position.set(0, -0.36, -0.057);
  backSkirtPivot.add(backHemGold);

  // Left & Right curved side hip tassets
  const sideSkirtGeom = createCurvedClothPanelGeometry(0.16, 0.22, 0.32, 0.15, 0.05, 6, 4);
  const sideHemGeom = createCurvedClothPanelGeometry(0.205, 0.222, 0.038, 0.195, 0.006, 6, 1);
  const sideSkirtPivots: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const sidePivot = new THREE.Group();
    sidePivot.position.set(side * 0.155, 0.05, 0);
    torsoGroup.add(sidePivot);

    const panel = enableShadows(new THREE.Mesh(sideSkirtGeom, championBlueTunicMat));
    panel.rotation.y = side * (Math.PI * 0.5);
    sidePivot.add(panel);

    const hem = enableShadows(new THREE.Mesh(sideHemGeom, crispWhiteTrimMat));
    hem.rotation.y = side * (Math.PI * 0.5);
    hem.position.set(side * 0.048, -0.284, 0);
    sidePivot.add(hem);

    sideSkirtPivots.push(sidePivot);
  }

  // ---- Waist Leather Belt, Golden Buckle & Side Adventurer Pouch ----
  const waistBelt = enableShadows(
    new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 8, 22), leatherBrownMat)
  );
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.scale.set(1.02, 0.72, 1.38);
  waistBelt.position.set(0, 0.115, 0.0);
  torsoGroup.add(waistBelt);

  // Secondary lower angled adventurer strap
  const lowerStrap = enableShadows(
    new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.015, 6, 20), darkLeatherMat)
  );
  lowerStrap.rotation.set(Math.PI / 2 + 0.1, 0.14, 0);
  lowerStrap.scale.set(1.04, 0.75, 1.1);
  lowerStrap.position.set(0, 0.058, 0.0);
  torsoGroup.add(lowerStrap);

  // Rectangular gleaming golden belt buckle
  const beltBuckleFrame = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.056, 0.024), heroGoldMat)
  );
  beltBuckleFrame.position.set(0, 0.115, 0.125);
  torsoGroup.add(beltBuckleFrame);

  const beltBuckleCore = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.032, 0.026), darkLeatherMat)
  );
  beltBuckleCore.position.set(0, 0.115, 0.126);
  torsoGroup.add(beltBuckleCore);

  // Sculpted leather adventure hip pouch on right hip (-X)
  const hipPouch = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.105, 0.095), leatherBrownMat)
  );
  hipPouch.position.set(-0.185, 0.05, 0.025);
  hipPouch.rotation.z = -0.14;
  torsoGroup.add(hipPouch);

  const pouchClasp = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 0.026), heroGoldMat)
  );
  pouchClasp.position.set(-0.215, 0.052, 0.028);
  torsoGroup.add(pouchClasp);

  // ---- Angled Brown Leather Cross-Chest Baldric Strap & Golden Chest Buckle ----
  // Sweeps from right shoulder (-X, top) diagonally across chest (+Z) to left hip (+X, bottom)
  // and continues across back (-Z) to anchor the sword scabbard cleanly!
  const baldricCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.135, 0.635, 0.045), // right shoulder top-front
      new THREE.Vector3(-0.04, 0.44, 0.156), // upper chest
      new THREE.Vector3(0.085, 0.26, 0.148), // lower chest
      new THREE.Vector3(0.175, 0.11, 0.052), // left hip
      new THREE.Vector3(0.145, 0.15, -0.115), // lower-left back
      new THREE.Vector3(0.01, 0.36, -0.152), // mid back
      new THREE.Vector3(-0.13, 0.585, -0.085), // right shoulder back
    ],
    true
  );
  const baldricMesh = enableShadows(
    new THREE.Mesh(new THREE.TubeGeometry(baldricCurve, 34, 0.023, 8, true), leatherBrownMat)
  );
  baldricMesh.scale.set(1.0, 1.0, 0.96);
  torsoGroup.add(baldricMesh);

  // Gleaming golden buckle clasp on front-right upper chest baldric
  const baldricBuckle = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.058, 0.028), heroGoldMat)
  );
  baldricBuckle.position.set(-0.055, 0.46, 0.154);
  baldricBuckle.rotation.set(0.08, -0.12, -0.68);
  torsoGroup.add(baldricBuckle);

  const baldricPin = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.031), darkLeatherMat)
  );
  baldricPin.position.set(-0.055, 0.46, 0.155);
  baldricPin.rotation.set(0.08, -0.12, -0.68);
  torsoGroup.add(baldricPin);

  // ---- Back Gear: Sleek Leather & Royal-Blue Sword Scabbard ----
  const scabbardGroup = new THREE.Group();
  // Angled diagonally from behind right shoulder (-X, top) down to left hip (+X, bottom)
  scabbardGroup.position.set(0.015, 0.35, -0.188);
  scabbardGroup.rotation.set(0.08, 0.04, 0.54);
  torsoGroup.add(scabbardGroup);

  const scabbardBody = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.03, 0.84, 10), deepRoyalBlueMat)
  );
  scabbardBody.scale.set(1.22, 1.0, 0.56);
  scabbardGroup.add(scabbardBody);

  // Leather strap bands & golden rings along the scabbard
  for (const bandY of [0.38, 0.16, -0.14]) {
    const ring = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.044, 0.062), heroGoldMat)
    );
    ring.position.y = bandY;
    scabbardGroup.add(ring);
  }
  const scabbardLeatherWrap = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.24, 10), leatherBrownMat)
  );
  scabbardLeatherWrap.scale.set(1.25, 1.0, 0.6);
  scabbardLeatherWrap.position.y = 0.01;
  scabbardGroup.add(scabbardLeatherWrap);

  // Pointed golden chape tip at bottom of scabbard
  const scabbardTip = enableShadows(
    new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 8), heroGoldMat)
  );
  scabbardTip.scale.set(1.16, 1.0, 0.58);
  scabbardTip.rotation.x = Math.PI;
  scabbardTip.position.y = -0.475;
  scabbardGroup.add(scabbardTip);

  // ---- Billowing Royal-Blue Trimmed Adventure Sash on the Back (2 articulated segments) ----
  const sashUpperPivot = new THREE.Group();
  sashUpperPivot.position.set(0.095, 0.585, -0.135);
  torsoGroup.add(sashUpperPivot);

  const sashUpperCloth = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.135, 0.175, 0.38, 0.28, 0.04, 6, 4),
      royalBlueClothMat
    )
  );
  sashUpperCloth.rotation.y = Math.PI;
  sashUpperPivot.add(sashUpperCloth);

  const sashLowerPivot = new THREE.Group();
  sashLowerPivot.position.set(0, -0.37, -0.04);
  sashUpperPivot.add(sashLowerPivot);

  const sashLowerCloth = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.175, 0.21, 0.36, 0.32, 0.05, 6, 4),
      royalBlueClothMat
    )
  );
  sashLowerCloth.rotation.y = Math.PI;
  sashLowerPivot.add(sashLowerCloth);

  // Gold-and-white border trim on the bottom edge of the adventure sash (flush outside flare)
  const sashTrimWhite = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.2, 0.212, 0.04, 0.36, 0.006, 6, 1),
      crispWhiteTrimMat
    )
  );
  sashTrimWhite.rotation.y = Math.PI;
  sashTrimWhite.position.set(0, -0.32, -0.048);
  sashLowerPivot.add(sashTrimWhite);

  const sashTrimGold = enableShadows(
    new THREE.Mesh(
      createCurvedClothPanelGeometry(0.202, 0.212, 0.018, 0.365, 0.003, 6, 1),
      heroGoldMat
    )
  );
  sashTrimGold.rotation.y = Math.PI;
  sashTrimGold.position.set(0, -0.332, -0.052);
  sashLowerPivot.add(sashTrimGold);

  // ============================================================================
  // NECK & HEROIC SCULPTED HEAD, GOLDEN HAIR & ROYAL-BLUE POINTED CAP
  // ============================================================================
  const neckMesh = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.125, 12), heroSkinMat)
  );
  neckMesh.position.set(0, 0.70, 0.005);
  torsoGroup.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.735, 0.01);
  torsoGroup.add(headGroup);

  // Sculpted handsome heroic head (center at y = 0.21 -> total height reaches ~2.18)
  const headMesh = enableShadows(
    new THREE.Mesh(createHeroHeadGeometry(), heroSkinMat)
  );
  headMesh.position.set(0, 0.205, 0);
  headGroup.add(headMesh);

  // Sleek subtle sculpted anime nose
  const noseMesh = enableShadows(
    new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.052, 4), heroSkinMat)
  );
  noseMesh.scale.set(0.82, 1.0, 1.05);
  noseMesh.rotation.set(0.32, Math.PI * 0.25, 0);
  noseMesh.position.set(0, 0.172, 0.174);
  headGroup.add(noseMesh);

  // Subtle confident heroic mouth crease (clean & composed, zero goofy smile)
  const mouthMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.007, 0.008),
    mouthLineMat
  );
  mouthMesh.position.set(0, 0.108, 0.156);
  headGroup.add(mouthMesh);

  // Iconic pointed Hylian ears peeking beneath the blonde side-locks
  const earGeom = createPointedEarGeometry();
  for (const side of [-1, 1]) {
    const ear = enableShadows(new THREE.Mesh(earGeom, heroSkinMat));
    ear.position.set(side * 0.145, 0.195, -0.012);
    ear.rotation.set(0.05, -side * 0.34, side * 0.08);
    if (side === -1) ear.scale.x = -1;
    headGroup.add(ear);
  }

  // Sharp determined almond eyes & angled golden eyebrows (NO circles, NO blush dots!)
  const scleraGeom = createAlmondEyeGeometry(0.056, 0.031, 0.007);
  const irisGeom = createAlmondEyeGeometry(0.031, 0.025, 0.008);
  const pupilGeom = new THREE.SphereGeometry(0.0095, 8, 8);
  const glintGeom = new THREE.SphereGeometry(0.0046, 6, 6);
  const lashGeom = new THREE.BoxGeometry(0.06, 0.0075, 0.01);
  const browGeom = new THREE.BoxGeometry(0.066, 0.011, 0.014);

  const eyeGroups: THREE.Group[] = [];
  const browMeshes: THREE.Mesh[] = [];

  for (const side of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.062, 0.214, 0.154);
    eyePivot.rotation.set(0.04, side * 0.26, -side * 0.05);
    headGroup.add(eyePivot);

    const sclera = new THREE.Mesh(scleraGeom, eyeWhiteMat);
    if (side === -1) sclera.scale.x = -1;
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(irisGeom, eyeIrisMat);
    iris.position.set(-side * 0.002, -0.001, 0.003);
    if (side === -1) iris.scale.x = -1;
    eyePivot.add(iris);

    const pupil = new THREE.Mesh(pupilGeom, eyePupilMat);
    pupil.scale.set(0.88, 1.05, 0.4);
    pupil.position.set(-side * 0.002, 0.0, 0.0075);
    eyePivot.add(pupil);

    const glint = new THREE.Mesh(glintGeom, eyeGlintMat);
    glint.position.set(0.007, 0.0065, 0.0095);
    eyePivot.add(glint);

    // Crisp dark upper eyelid line (slightly upturned outer corner for sharp heroic eyes)
    const upperLash = new THREE.Mesh(lashGeom, eyeLashMat);
    upperLash.position.set(0, 0.0155, 0.006);
    upperLash.rotation.z = side * 0.09;
    eyePivot.add(upperLash);

    eyeGroups.push(eyePivot);

    // Sharp angled golden-blonde determined eyebrow (inner nose low, outer temple raised)
    const brow = enableShadows(new THREE.Mesh(browGeom, blondeHairDeepMat));
    brow.position.set(side * 0.062, 0.252, 0.16);
    brow.rotation.set(0.06, side * 0.24, side * 0.18);
    headGroup.add(brow);
    browMeshes.push(brow);
  }

  // ---- Layered Swept Golden-Blonde Hair (Classic Link Parted Bangs & Long Sideburns!) ----
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  // Subtle golden hair crown base beneath the cap brim
  const hairCrownBase = enableShadows(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      blondeHairMat
    )
  );
  hairCrownBase.scale.set(0.95, 1.06, 1.01);
  hairCrownBase.position.set(0, 0.228, -0.006);
  hairGroup.add(hairCrownBase);

  // Asymmetrical swept front bangs (iconic Link parted forehead locks)
  const bangConfigs: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    len: number;
    w: number;
    t: number;
    cz: number;
    cx: number;
    deep?: boolean;
  }> = [
    // Center-left sweeping bang (hugging hairline cleanly under cap brim)
    { pos: [-0.018, 0.354, 0.118], rot: [-0.14, -0.06, -0.22], len: 0.155, w: 0.072, t: 0.036, cz: 0.044, cx: -0.032 },
    // Center-right sweeping bang
    { pos: [0.042, 0.352, 0.116], rot: [-0.13, 0.14, 0.28], len: 0.165, w: 0.076, t: 0.038, cz: 0.046, cx: 0.038 },
    // Mid-left brow fringe
    { pos: [-0.088, 0.338, 0.102], rot: [-0.1, -0.42, -0.26], len: 0.185, w: 0.068, t: 0.034, cz: 0.034, cx: -0.024 },
    // Mid-right brow fringe
    { pos: [0.098, 0.336, 0.098], rot: [-0.1, 0.44, 0.28], len: 0.178, w: 0.066, t: 0.034, cz: 0.034, cx: 0.024 },
    // Iconic long jaw-framing sideburn locks (both sides, in front of pointed ears!)
    { pos: [-0.132, 0.31, 0.068], rot: [-0.08, -0.82, -0.14], len: 0.275, w: 0.066, t: 0.036, cz: 0.038, cx: -0.016 },
    { pos: [0.132, 0.31, 0.068], rot: [-0.08, 0.82, 0.14], len: 0.275, w: 0.066, t: 0.036, cz: 0.038, cx: 0.016 },
    // Secondary cheek-framing layered side locks
    { pos: [-0.145, 0.295, 0.012], rot: [0.04, -1.25, -0.16], len: 0.24, w: 0.058, t: 0.032, cz: 0.026, cx: -0.012, deep: true },
    { pos: [0.145, 0.295, 0.012], rot: [0.04, 1.25, 0.16], len: 0.24, w: 0.058, t: 0.032, cz: 0.026, cx: 0.012, deep: true },
    // Layered nape hair locks visible under the back of the royal-blue cap
    { pos: [-0.075, 0.21, -0.142], rot: [0.28, -0.35, -0.12], len: 0.175, w: 0.068, t: 0.034, cz: -0.03, cx: -0.018, deep: true },
    { pos: [0.0, 0.205, -0.152], rot: [0.32, 0, 0], len: 0.185, w: 0.078, t: 0.038, cz: -0.034, cx: 0, deep: true },
    { pos: [0.075, 0.21, -0.142], rot: [0.28, 0.35, 0.12], len: 0.175, w: 0.068, t: 0.034, cz: -0.03, cx: 0.018, deep: true },
  ];

  for (const cfg of bangConfigs) {
    const lock = enableShadows(
      new THREE.Mesh(
        createHairLockGeometry(cfg.len, cfg.w, cfg.t, cfg.cz, cfg.cx, 7),
        cfg.deep ? blondeHairDeepMat : blondeHairMat
      )
    );
    lock.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    lock.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    hairGroup.add(lock);
  }

  // ---- Sleek Royal-Blue Pointed Adventurer Cap / Hood (Classic Link Silhouette in Blue!) ----
  const capGroup = new THREE.Group();
  headGroup.add(capGroup);

  // Fitted upper/back royal-blue cap dome resting cleanly behind the golden bangs
  const capCrown = enableShadows(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.184, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      royalBlueClothMat
    )
  );
  capCrown.scale.set(0.96, 1.08, 1.06);
  capCrown.position.set(0, 0.246, -0.028);
  capCrown.rotation.x = -0.34;
  capGroup.add(capCrown);

  // Folded royal-blue adventurer cap brow cuff with fine golden trim edge
  const capBrimCuff = enableShadows(
    new THREE.Mesh(new THREE.TorusGeometry(0.176, 0.025, 8, 22), deepRoyalBlueMat)
  );
  capBrimCuff.rotation.x = Math.PI / 2 - 0.36;
  capBrimCuff.scale.set(0.97, 1.05, 1.0);
  capBrimCuff.position.set(0, 0.302, -0.018);
  capGroup.add(capBrimCuff);

  const capGoldFiligree = enableShadows(
    new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.007, 6, 22), heroGoldMat)
  );
  capGoldFiligree.rotation.x = Math.PI / 2 - 0.36;
  capGoldFiligree.scale.set(0.97, 1.05, 1.0);
  capGoldFiligree.position.set(0, 0.289, -0.012);
  capGroup.add(capGoldFiligree);

  // Articulated 2-segment sweeping pointed cap tail draping neatly behind the head!
  const capTailUpperPivot = new THREE.Group();
  capTailUpperPivot.position.set(0, 0.345, -0.125);
  capGroup.add(capTailUpperPivot);

  const capTailUpper = enableShadows(
    new THREE.Mesh(createCapConeGeometry(0.132, 0.064, 0.30, -0.07, 8), royalBlueClothMat)
  );
  capTailUpperPivot.add(capTailUpper);

  const capTailLowerPivot = new THREE.Group();
  capTailLowerPivot.position.set(0, -0.07, -0.29);
  capTailUpperPivot.add(capTailLowerPivot);

  const capTailLower = enableShadows(
    new THREE.Mesh(createCapConeGeometry(0.064, 0.008, 0.26, -0.09, 8), royalBlueClothMat)
  );
  capTailLowerPivot.add(capTailLower);

  // ============================================================================
  // ATHLETIC ARMS: BLUE TUNIC SLEEVES, CREAM UNDERSLEEVES & LEATHER GAUNTLETS
  // ============================================================================
  // Note: Character faces +Z -> Anatomical Right arm is at -X; Anatomical Left arm is at +X!
  const sleeveUpperGeom = new THREE.CylinderGeometry(0.068, 0.056, 0.17, 12);
  const sleeveTrimGeom = new THREE.TorusGeometry(0.058, 0.01, 6, 14);
  const undersleeveGeom = new THREE.CylinderGeometry(0.051, 0.044, 0.17, 12);
  const forearmCreamGeom = new THREE.CylinderGeometry(0.044, 0.041, 0.11, 10);
  const bracerGeom = new THREE.CylinderGeometry(0.052, 0.043, 0.17, 12);
  const bracerStrapGeom = new THREE.TorusGeometry(0.049, 0.007, 6, 12);
  const handPalmGeom = new THREE.BoxGeometry(0.056, 0.072, 0.068);
  const thumbGeom = new THREE.CapsuleGeometry(0.014, 0.028, 4, 6);

  const buildArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.252, 0.585, -0.005);
    torsoGroup.add(shoulderPivot);

    // Sculpted blue tunic shoulder cap
    const shoulderCap = enableShadows(
      new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), championBlueTunicMat)
    );
    shoulderCap.scale.set(0.95, 1.02, 0.92);
    shoulderPivot.add(shoulderCap);

    // Royal sky-blue tunic short sleeve with gold-and-white cuff band
    const tunicSleeve = enableShadows(
      new THREE.Mesh(sleeveUpperGeom, championBlueTunicMat)
    );
    tunicSleeve.position.y = -0.085;
    shoulderPivot.add(tunicSleeve);

    const sleeveWhiteTrim = enableShadows(
      new THREE.Mesh(sleeveTrimGeom, crispWhiteTrimMat)
    );
    sleeveWhiteTrim.rotation.x = Math.PI / 2;
    sleeveWhiteTrim.position.y = -0.162;
    shoulderPivot.add(sleeveWhiteTrim);

    const sleeveGoldTrim = enableShadows(
      new THREE.Mesh(sleeveTrimGeom, heroGoldMat)
    );
    sleeveGoldTrim.scale.setScalar(1.04);
    sleeveGoldTrim.rotation.x = Math.PI / 2;
    sleeveGoldTrim.position.y = -0.148;
    shoulderPivot.add(sleeveGoldTrim);

    // Fitted cream undersleeve down to elbow
    const upperUndersleeve = enableShadows(
      new THREE.Mesh(undersleeveGeom, creamLinenMat)
    );
    upperUndersleeve.position.y = -0.215;
    shoulderPivot.add(upperUndersleeve);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.295, 0);
    shoulderPivot.add(forearmPivot);

    // Elbow joint + upper cream undersleeve
    const elbowJoint = enableShadows(
      new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), creamLinenMat)
    );
    forearmPivot.add(elbowJoint);

    const upperForearm = enableShadows(
      new THREE.Mesh(forearmCreamGeom, creamLinenMat)
    );
    upperForearm.position.y = -0.05;
    forearmPivot.add(upperForearm);

    // Dark leather armored gauntlet / bracer wrapping lower forearm
    const bracer = enableShadows(new THREE.Mesh(bracerGeom, darkLeatherMat));
    bracer.position.y = -0.175;
    forearmPivot.add(bracer);

    // Sculpted flared leather cuff & golden bracer buckles
    const bracerTopCuff = enableShadows(
      new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.011, 6, 12), leatherBrownMat)
    );
    bracerTopCuff.rotation.x = Math.PI / 2;
    bracerTopCuff.position.y = -0.098;
    forearmPivot.add(bracerTopCuff);

    for (const sy of [-0.145, -0.215]) {
      const strap = enableShadows(new THREE.Mesh(bracerStrapGeom, heroGoldMat));
      strap.rotation.x = Math.PI / 2;
      strap.position.y = sy;
      forearmPivot.add(strap);
    }

    // Fitted dark-leather combat glove hand + thumb
    const hand = enableShadows(new THREE.Mesh(handPalmGeom, darkLeatherMat));
    hand.position.set(0, -0.292, 0.008);
    forearmPivot.add(hand);

    const thumb = enableShadows(new THREE.Mesh(thumbGeom, darkLeatherMat));
    thumb.position.set(-side * 0.026, -0.286, 0.036);
    thumb.rotation.set(0.45, 0, -side * 0.32);
    forearmPivot.add(thumb);

    return { shoulderPivot, forearmPivot };
  };

  const rightArm = buildArm(-1); // Anatomical Right Arm (-X): Master-style Broadsword
  const leftArm = buildArm(1); // Anatomical Left Arm (+X): Hylian-style Kite Shield

  // ============================================================================
  // RIGHT HAND: BLUE-AND-GOLD MASTER-STYLE RUNIC BROADSWORD + SLASH-WAVE
  // ============================================================================
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.295, 0.025);
  weaponGroup.rotation.set(Math.PI * 0.56, 0, 0);
  rightArm.forearmPivot.add(weaponGroup);

  // Faceted golden diamond pommel
  const pommel = enableShadows(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), heroGoldMat)
  );
  pommel.scale.set(0.85, 1.35, 0.85);
  pommel.position.y = -0.165;
  weaponGroup.add(pommel);

  // Tapered royal-blue wrapped sword grip
  const hiltGrip = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.017, 0.24, 10), deepRoyalBlueMat)
  );
  hiltGrip.position.y = -0.025;
  weaponGroup.add(hiltGrip);

  // Golden cross-wrap collar rings on hilt
  for (const gy of [-0.095, -0.025, 0.045]) {
    const wrapRing = enableShadows(
      new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 6, 12), heroGoldMat)
    );
    wrapRing.rotation.x = Math.PI / 2;
    wrapRing.position.y = gy;
    weaponGroup.add(wrapRing);
  }

  // Iconic swept Winged Royal-Blue Crossguard with Golden Center Gem
  const crossguard = enableShadows(
    new THREE.Mesh(createWingedCrossguardGeometry(), guardMetalBlueMat)
  );
  crossguard.position.y = 0.098;
  weaponGroup.add(crossguard);

  const crossguardGoldCore = enableShadows(
    new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), heroGoldMat)
  );
  crossguardGoldCore.scale.set(1.15, 1.05, 0.82);
  crossguardGoldCore.position.y = 0.112;
  weaponGroup.add(crossguardGoldCore);

  const crossguardGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.021, 0),
    guardGemMat
  );
  crossguardGem.scale.set(0.95, 1.25, 0.95);
  crossguardGem.position.set(0, 0.112, 0.018);
  weaponGroup.add(crossguardGem);

  // Gleaming Silver-Steel Fuller Broadsword Blade
  const bladeGeom = createMasterBladeGeometry(1.06, 0.096);
  const swordBlade = enableShadows(new THREE.Mesh(bladeGeom, silverSteelMat));
  swordBlade.position.y = 0.135;
  weaponGroup.add(swordBlade);

  // Glowing cyan runic fuller line inlaid down the center of the blade
  const runicFuller = new THREE.Mesh(
    new THREE.BoxGeometry(0.013, 0.72, 0.031),
    runicBladeGlowMat
  );
  runicFuller.position.y = 0.56;
  weaponGroup.add(runicFuller);

  // Subtle Fresnel energy edge shell around the blade (flares on windup & attack!)
  const bladeAuraMesh = new THREE.Mesh(bladeGeom, bladeAuraMat);
  bladeAuraMesh.position.y = 0.135;
  bladeAuraMesh.scale.set(1.18, 1.02, 1.65);
  bladeAuraMesh.visible = false;
  weaponGroup.add(bladeAuraMesh);

  // Wide sweeping cyan-gold crescent energy slash-wave attached to torso
  const slashTrailMesh = new THREE.Mesh(
    createHeroSlashArcGeometry(0.6, 1.56, Math.PI * 1.04, 24),
    slashTrailMat
  );
  slashTrailMesh.position.set(-0.04, 0.42, 0.22);
  slashTrailMesh.rotation.set(Math.PI * 0.44, 0.18, -0.35);
  slashTrailMesh.visible = false;
  torsoGroup.add(slashTrailMesh);

  // ============================================================================
  // LEFT ARM: ORNATE BLUE-AND-GOLD HYLIAN-STYLE KITE SHIELD
  // ============================================================================
  const shieldGroup = new THREE.Group();
  // Mounted on outer (+X) face of left forearm; front emblem (+Z_local) faces outward/forward
  shieldGroup.position.set(0.072, -0.145, 0.018);
  shieldGroup.rotation.set(0.06, Math.PI * 0.46, 0.0);
  leftArm.forearmPivot.add(shieldGroup);

  // Gleaming silver-steel outer beveled rim backing
  const shieldRimMesh = enableShadows(
    new THREE.Mesh(createKiteShieldGeometry(0.455, 0.635, 0.022, 0.05), silverSteelMat)
  );
  shieldRimMesh.position.z = -0.008;
  shieldGroup.add(shieldRimMesh);

  // Deep royal-blue enameled kite shield body
  const shieldFaceMesh = enableShadows(
    new THREE.Mesh(createKiteShieldGeometry(0.395, 0.565, 0.024, 0.044), shieldRoyalMat)
  );
  shieldFaceMesh.position.z = 0.004;
  shieldGroup.add(shieldFaceMesh);

  // Raised golden soaring wing crest on center-lower shield face
  const shieldWingCrest = enableShadows(
    new THREE.Mesh(createShieldWingCrestGeometry(), heroGoldMat)
  );
  shieldWingCrest.position.set(0, -0.025, 0.022);
  shieldGroup.add(shieldWingCrest);

  // Raised golden triple-triangle (Triforce-inspired) emblem on upper shield face
  const triGeom = createEmblemTriangleGeometry(0.054);
  const triOffsets: Array<[number, number]> = [
    [0, 0.155],
    [-0.029, 0.105],
    [0.029, 0.105],
  ];
  for (const [tx, ty] of triOffsets) {
    const tri = enableShadows(new THREE.Mesh(triGeom, heroGoldMat));
    tri.position.set(tx, ty, 0.023);
    shieldGroup.add(tri);
  }

  // Subtle corner silver rivets on shield upper shoulders
  const rivetGeom = new THREE.SphereGeometry(0.012, 8, 6);
  for (const [rx, ry] of [
    [-0.172, 0.215],
    [0.172, 0.215],
    [0, -0.255],
  ]) {
    const rivet = enableShadows(new THREE.Mesh(rivetGeom, heroGoldMat));
    rivet.position.set(rx, ry, 0.01);
    shieldGroup.add(rivet);
  }

  // Fresnel guard energy barrier over shield (flares heroically during block / windup)
  const shieldAuraMesh = new THREE.Mesh(
    createKiteShieldGeometry(0.49, 0.675, 0.032, 0.052),
    shieldAuraMat
  );
  shieldAuraMesh.position.z = 0.012;
  shieldAuraMesh.visible = false;
  shieldGroup.add(shieldAuraMesh);

  // ============================================================================
  // ATHLETIC LEGS, FITTED TROUSERS & TALL CUFFED BROWN LEATHER BOOTS (y = 0.00)
  // ============================================================================
  const thighGeom = new THREE.CylinderGeometry(0.088, 0.068, 0.44, 14);
  const upperShinGeom = new THREE.CylinderGeometry(0.066, 0.059, 0.16, 12);
  const bootShaftGeom = new THREE.CylinderGeometry(0.069, 0.054, 0.32, 14);
  const bootCuffGeom = new THREE.CylinderGeometry(0.082, 0.073, 0.105, 14);
  const bootAnkleGeom = new THREE.SphereGeometry(0.062, 12, 10);
  const bootFootGeom = new THREE.CapsuleGeometry(0.054, 0.115, 6, 10);
  const bootSoleGeom = new THREE.BoxGeometry(0.114, 0.036, 0.245);
  const bootBuckleGeom = new THREE.BoxGeometry(0.022, 0.03, 0.028);

  const buildLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.115, 0.0, 0);
    bodyPivot.add(hipPivot);

    // Fitted athletic adventurer trousers thigh
    const thigh = enableShadows(new THREE.Mesh(thighGeom, adventurerTrouserMat));
    thigh.scale.set(0.96, 1.0, 1.06);
    thigh.position.y = -0.22;
    hipPivot.add(thigh);

    // Knee pivot at y = -0.44 (world y = 0.52)
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.44, 0);
    hipPivot.add(kneePivot);

    const kneeCap = enableShadows(
      new THREE.Mesh(new THREE.SphereGeometry(0.067, 12, 10), adventurerTrouserMat)
    );
    kneePivot.add(kneeCap);

    // Upper trouser shin below knee
    const upperShin = enableShadows(
      new THREE.Mesh(upperShinGeom, adventurerTrouserMat)
    );
    upperShin.position.y = -0.07;
    kneePivot.add(upperShin);

    // Tall brown leather adventurer boot shaft
    const bootShaft = enableShadows(
      new THREE.Mesh(bootShaftGeom, leatherBrownMat)
    );
    bootShaft.position.y = -0.285;
    kneePivot.add(bootShaft);

    // Folded turned-down tall leather boot cuff + golden side buckle strap
    const bootCuff = enableShadows(new THREE.Mesh(bootCuffGeom, darkLeatherMat));
    bootCuff.position.set(0, -0.155, 0.004);
    bootCuff.rotation.x = 0.08;
    kneePivot.add(bootCuff);

    const bootStrap = enableShadows(
      new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.008, 6, 14), darkLeatherMat)
    );
    bootStrap.rotation.x = Math.PI / 2;
    bootStrap.position.y = -0.36;
    kneePivot.add(bootStrap);

    const bootBuckle = enableShadows(new THREE.Mesh(bootBuckleGeom, heroGoldMat));
    bootBuckle.position.set(side * 0.066, -0.155, 0.02);
    kneePivot.add(bootBuckle);

    // Sculpted boot vamp & tapered adventurer toe pointing +Z
    const bootAnkle = enableShadows(
      new THREE.Mesh(bootAnkleGeom, leatherBrownMat)
    );
    bootAnkle.position.set(0, -0.442, 0.005);
    kneePivot.add(bootAnkle);

    const bootFoot = enableShadows(new THREE.Mesh(bootFootGeom, leatherBrownMat));
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.scale.set(1.02, 1.0, 0.86);
    bootFoot.position.set(0, -0.464, 0.068);
    kneePivot.add(bootFoot);

    // Dark grounded boot sole (centered at y = -0.502, height 0.036 -> bottom exactly at y = -0.520 -> world y = 0.000!)
    const bootSole = enableShadows(new THREE.Mesh(bootSoleGeom, bootSoleMat));
    bootSole.position.set(0, -0.502, 0.056);
    kneePivot.add(bootSole);

    return { hipPivot, kneePivot };
  };

  const rightLeg = buildLeg(-1); // Anatomical right leg (-X)
  const leftLeg = buildLeg(1); // Anatomical left leg (+X)

  // ============================================================================
  // PROCEDURAL ANIMATION LOOP (6 Sharp, Athletic, Heroic States — Zero GC)
  // ============================================================================
  const positiveUnitMod = (value: number): number => {
    const m = value % 1;
    return m < 0 ? m + 1 : m;
  };

  const update = (
    t: number,
    state: HeroAnimationState,
    actionProgress?: number
  ): void => {
    const safeT = Number.isFinite(t) ? t : 0;
    const clampedProgress =
      actionProgress !== undefined && Number.isFinite(actionProgress)
        ? Math.min(1, Math.max(0, actionProgress))
        : undefined;

    const breath = Math.sin(safeT * 2.2);
    const breeze = Math.sin(safeT * 2.8);
    const pulse = 0.5 + 0.5 * Math.sin(safeT * 3.6);

    // Natural subtle periodic eye blink (~every 4.0s)
    const blinkCycle = positiveUnitMod(safeT / 4.0);
    let blinkScaleY = 1.0;
    if (blinkCycle > 0.955) {
      const b = (blinkCycle - 0.955) / 0.045;
      blinkScaleY = Math.max(0.1, 1.0 - Math.sin(b * Math.PI) * 0.9);
    }

    // Reset material emissives & shaders cleanly every frame
    championBlueTunicMat.emissive.copy(zeroColor);
    championBlueTunicMat.emissiveIntensity = 0;
    royalBlueClothMat.emissive.copy(zeroColor);
    royalBlueClothMat.emissiveIntensity = 0;
    heroGoldMat.emissive.copy(baseGoldEmissive);
    heroGoldMat.emissiveIntensity = 0.2;

    eyeIrisMat.emissiveIntensity = 0.95 + pulse * 0.2;
    runicBladeGlowMat.emissive.copy(runeSkyCyan);
    runicBladeGlowMat.emissiveIntensity = 1.25 + pulse * 0.35;
    guardGemMat.emissiveIntensity = 1.7 + pulse * 0.4;

    bladeAuraMesh.visible = false;
    bladeAuraMat.uniforms.uTime.value = safeT;
    bladeAuraMat.uniforms.uColor.value.copy(runeSkyCyan);
    bladeAuraMat.uniforms.uIntensity.value = 0.0;
    bladeAuraMat.uniforms.uOpacity.value = 0.0;

    shieldAuraMesh.visible = false;
    shieldAuraMat.uniforms.uTime.value = safeT;
    shieldAuraMat.uniforms.uColor.value.copy(runeSkyCyan);
    shieldAuraMat.uniforms.uIntensity.value = 0.0;
    shieldAuraMat.uniforms.uOpacity.value = 0.0;

    slashTrailMesh.visible = false;
    slashTrailMat.uniforms.uTime.value = safeT;
    slashTrailMat.uniforms.uColor.value.copy(runeSkyCyan);
    slashTrailMat.uniforms.uProgress.value = 0.5;
    slashTrailMat.uniforms.uOpacity.value = 0;
    slashTrailMat.uniforms.uIntensity.value = 2.6;
    slashTrailMesh.scale.setScalar(1);

    // Reset base transforms
    bodyPivot.position.set(0, 0.96, 0);
    bodyPivot.rotation.set(0, 0, 0);
    bodyPivot.scale.setScalar(1);
    torsoGroup.rotation.set(0, 0, 0);
    headGroup.rotation.set(0, 0, 0);
    weaponGroup.rotation.set(Math.PI * 0.56, 0, 0);

    // Default eye & brow expression (browMeshes[0] is right/-X, browMeshes[1] is left/+X)
    eyeGroups[0].scale.set(1, blinkScaleY, 1);
    eyeGroups[1].scale.set(1, blinkScaleY, 1);
    browMeshes[0].rotation.z = -0.18;
    browMeshes[1].rotation.z = 0.18;

    // Default tunic skirts & cloth anchors
    frontSkirtPivot.rotation.set(0, 0, 0);
    backSkirtPivot.rotation.set(0, 0, 0);
    sideSkirtPivots[0].rotation.set(0, 0, 0);
    sideSkirtPivots[1].rotation.set(0, 0, 0);

    // ---- 1. IDLE: confident heroic sword-and-shield combat stance ----
    if (state === 'idle') {
      bodyPivot.position.set(0, 0.982 + breath * 0.01, 0);

      // Slightly angled duelist torso (shield angled slightly forward, sword poised right)
      torsoGroup.rotation.set(
        0.035 + breath * 0.014,
        -0.22 + Math.sin(safeT * 1.1) * 0.04,
        0
      );
      headGroup.rotation.set(
        -0.02 + breath * 0.012,
        0.22 - Math.sin(safeT * 0.9) * 0.08,
        Math.sin(safeT * 1.1) * 0.02
      );

      // Grounded athletic stance (left leg slightly forward, knees softly unlocked)
      leftLeg.hipPivot.rotation.set(-0.14, -0.06, 0.06);
      leftLeg.kneePivot.rotation.set(0.18, 0, 0);
      rightLeg.hipPivot.rotation.set(0.11, 0.08, -0.07);
      rightLeg.kneePivot.rotation.set(0.14, 0, 0);

      // Left arm: Hylian shield poised forward-left in calm ready guard
      leftArm.shoulderPivot.rotation.set(-0.34 + breath * 0.025, -0.44, 0.18);
      leftArm.forearmPivot.rotation.set(-0.76 - breath * 0.02, -0.26, -0.12);

      // Right arm: Master-style broadsword poised heroically at ready side
      rightArm.shoulderPivot.rotation.set(0.08 + breath * 0.025, 0.14, -0.22 - breath * 0.015);
      rightArm.forearmPivot.rotation.set(-0.42, 0.06, 0.08);
      weaponGroup.rotation.set(Math.PI * 0.56, 0, 0.06);

      // Gentle breeze through pointed cap tail, tunic hem & back sash
      capTailUpperPivot.rotation.set(0.04 + breeze * 0.05, Math.sin(safeT * 1.7) * 0.06, 0);
      capTailLowerPivot.rotation.set(0.06 + Math.sin(safeT * 2.8 - 0.7) * 0.08, Math.sin(safeT * 1.7 - 0.6) * 0.08, 0);
      sashUpperPivot.rotation.set(0.14 + breeze * 0.08, 0, Math.cos(safeT * 1.9) * 0.05);
      sashLowerPivot.rotation.set(0.12 + Math.sin(safeT * 2.8 - 0.8) * 0.12, 0, Math.cos(safeT * 1.9 - 0.6) * 0.07);
      frontSkirtPivot.rotation.x = -0.08;
      backSkirtPivot.rotation.x = 0.08 + breeze * 0.035;
      return;
    }

    // ---- 2. RUN: athletic forward-leaning hero sprint (shield up, sword trailing) ----
    if (state === 'run') {
      const freq = 10.6;
      const stride = Math.sin(safeT * freq);
      const bounce = Math.abs(Math.cos(safeT * freq));

      bodyPivot.position.set(0, 0.895 + bounce * 0.085, 0);
      torsoGroup.rotation.set(0.28 + bounce * 0.04, stride * 0.22 - 0.08, stride * 0.04);
      headGroup.rotation.set(-0.22, -stride * 0.14 + 0.08, -stride * 0.03);

      // Crisp athletic running legs
      leftLeg.hipPivot.rotation.set(stride * 0.86 - 0.06, 0, 0.04);
      leftLeg.kneePivot.rotation.set(Math.max(0, -stride) * 1.05 + 0.18, 0, 0);

      rightLeg.hipPivot.rotation.set(-stride * 0.86 - 0.06, 0, -0.04);
      rightLeg.kneePivot.rotation.set(Math.max(0, stride) * 1.05 + 0.18, 0, 0);

      // Left arm: shield tucked compactly up in front-left sprint guard
      leftArm.shoulderPivot.rotation.set(-0.56 - stride * 0.28, -0.42, 0.2);
      leftArm.forearmPivot.rotation.set(-1.12, -0.22, -0.14);

      // Right arm: iconic Link sprint with sword held cleanly trailing back-right
      rightArm.shoulderPivot.rotation.set(0.58 + stride * 0.26, 0.18, -0.32);
      rightArm.forearmPivot.rotation.set(-0.34, 0, 0.12);
      weaponGroup.rotation.set(Math.PI * 0.68, 0, 0.18);

      // Dynamic slipstream billow on cap tail, tunic skirts & sash
      capTailUpperPivot.rotation.set(0.24 + Math.sin(safeT * 12) * 0.08, -stride * 0.14, 0);
      capTailLowerPivot.rotation.set(0.22 + Math.sin(safeT * 12 - 0.8) * 0.14, -stride * 0.18, 0);
      sashUpperPivot.rotation.set(0.72 + Math.sin(safeT * 12) * 0.12, 0, -stride * 0.12);
      sashLowerPivot.rotation.set(0.32 + Math.sin(safeT * 12 - 0.9) * 0.18, 0, -stride * 0.14);
      frontSkirtPivot.rotation.x = -0.22 - Math.abs(stride) * 0.16;
      backSkirtPivot.rotation.x = 0.36 + bounce * 0.12;
      sideSkirtPivots[0].rotation.z = -0.14;
      sideSkirtPivots[1].rotation.z = 0.14;
      return;
    }

    // ---- 3. JUMP: dynamic heroic air-leap with knee bend & sword raised ----
    if (state === 'jump') {
      const airFloat = Math.sin(safeT * 4.8) * 0.04;
      bodyPivot.position.set(0, 1.12 + airFloat, 0);
      torsoGroup.rotation.set(0.14, -0.18, 0.03);
      headGroup.rotation.set(-0.14, 0.18, 0);

      // Heroic airborne knee tuck (front left knee bent high, trailing right leg extended)
      leftLeg.hipPivot.rotation.set(-0.98, -0.06, 0.12);
      leftLeg.kneePivot.rotation.set(1.26, 0, 0);

      rightLeg.hipPivot.rotation.set(0.32, 0.06, -0.1);
      rightLeg.kneePivot.rotation.set(0.46, 0, 0);

      // Left arm: shield braced forward-mid guarding descent
      leftArm.shoulderPivot.rotation.set(-0.72, -0.46, 0.24);
      leftArm.forearmPivot.rotation.set(-0.98, -0.28, -0.18);

      // Right arm: Master-style broadsword raised heroically overhead for jump-strike
      rightArm.shoulderPivot.rotation.set(-2.22, 0.18, -0.48);
      rightArm.forearmPivot.rotation.set(-0.34, 0, 0.14);
      weaponGroup.rotation.set(Math.PI * 0.36, 0, -0.14);

      runicBladeGlowMat.emissiveIntensity = 1.9 + pulse * 0.5;
      bladeAuraMesh.visible = true;
      bladeAuraMat.uniforms.uIntensity.value = 0.85 + pulse * 0.25;
      bladeAuraMat.uniforms.uOpacity.value = 0.45;

      // Cap tail & sash streaming smoothly downward-back in the jump arc
      capTailUpperPivot.rotation.set(0.36 + Math.sin(safeT * 9) * 0.08, 0, 0);
      capTailLowerPivot.rotation.set(0.28 + Math.sin(safeT * 9 - 0.7) * 0.1, 0, 0);
      sashUpperPivot.rotation.set(0.84 + Math.sin(safeT * 9) * 0.1, 0, 0.08);
      sashLowerPivot.rotation.set(0.38 + Math.sin(safeT * 9 - 0.8) * 0.12, 0, 0.06);
      frontSkirtPivot.rotation.x = -0.34;
      backSkirtPivot.rotation.x = 0.34;
      return;
    }

    // ---- 4. WINDUP: focused bullet-time stance (shield forward, sword drawn back gleaming) ----
    if (state === 'windup') {
      const p =
        clampedProgress !== undefined
          ? clampedProgress
          : 0.5 + 0.5 * Math.sin(safeT * 2.4);
      const chargePulse = 0.5 + 0.5 * Math.sin(safeT * 14);
      const tautTremor = Math.sin(safeT * 36) * 0.005 * p;

      // Deep athletic coiled combat stance
      bodyPivot.position.set(tautTremor, 0.86 - p * 0.045, -0.06 * p);
      torsoGroup.rotation.set(0.16 + p * 0.05, -0.52 - p * 0.36, -0.04 * p);
      headGroup.rotation.set(-0.1, 0.48 + p * 0.32, 0.02);

      // Sharp focused gaze & furrowed determined brows
      eyeGroups[0].scale.set(1.04, 0.76, 1);
      eyeGroups[1].scale.set(1.04, 0.76, 1);
      browMeshes[0].rotation.z = -0.28 - p * 0.08;
      browMeshes[1].rotation.z = 0.28 + p * 0.08;
      eyeIrisMat.emissiveIntensity = 1.65 + p * 1.1;

      // Planted deep lunge legs
      leftLeg.hipPivot.rotation.set(-0.62 - p * 0.14, -0.1, 0.14);
      leftLeg.kneePivot.rotation.set(0.78 + p * 0.2, 0, 0);
      rightLeg.hipPivot.rotation.set(0.42 + p * 0.12, 0.12, -0.14);
      rightLeg.kneePivot.rotation.set(0.38 + p * 0.14, 0, 0);

      // Left arm: Hylian Kite Shield locked squarely forward protecting chest
      leftArm.shoulderPivot.rotation.set(-0.76 - p * 0.14, -0.56 - p * 0.1, 0.12);
      leftArm.forearmPivot.rotation.set(-0.96, -0.34, -0.24);

      // Right arm: Master-style Broadsword drawn high-back coiled for a devastating cleave
      rightArm.shoulderPivot.rotation.set(-2.05 - p * 0.34, 0.32 + p * 0.16, -0.62 - p * 0.16);
      rightArm.forearmPivot.rotation.set(-0.46 - p * 0.16, 0, 0.18);
      weaponGroup.rotation.set(Math.PI * 0.34, 0, -0.16);

      // Gleaming sky-gold charge along fuller, crossguard gem & Fresnel aura
      runicBladeGlowMat.emissive.copy(runeSkyCyan).lerp(slashChargeGold, p * 0.48);
      runicBladeGlowMat.emissiveIntensity = 2.2 + p * 2.4 + chargePulse * 0.85;
      guardGemMat.emissiveIntensity = 2.4 + p * 2.2 + chargePulse * 0.8;

      bladeAuraMesh.visible = true;
      bladeAuraMat.uniforms.uColor.value.copy(runeSkyCyan).lerp(slashChargeGold, p * 0.4);
      bladeAuraMat.uniforms.uIntensity.value = 1.4 + p * 1.8 + chargePulse * 0.45;
      bladeAuraMat.uniforms.uOpacity.value = 0.48 + p * 0.4;

      shieldAuraMesh.visible = true;
      shieldAuraMat.uniforms.uColor.value.copy(runeSkyCyan);
      shieldAuraMat.uniforms.uIntensity.value = 0.75 + p * 0.8;
      shieldAuraMat.uniforms.uOpacity.value = 0.22 + p * 0.28;

      // Subtle charge crescent glint
      slashTrailMesh.visible = true;
      slashTrailMat.uniforms.uColor.value.copy(slashCyanGold);
      slashTrailMat.uniforms.uProgress.value = 0.22 + p * 0.32;
      slashTrailMat.uniforms.uOpacity.value = 0.14 + p * 0.22 + chargePulse * 0.08;
      slashTrailMat.uniforms.uIntensity.value = 1.9 + p * 1.2;
      slashTrailMesh.rotation.set(Math.PI * 0.46, 0.45, -1.15);

      capTailUpperPivot.rotation.set(0.22 + p * 0.14, 0.18, 0);
      capTailLowerPivot.rotation.set(0.18 + p * 0.16, 0.24, 0);
      sashUpperPivot.rotation.set(0.45 + p * 0.25, 0, -0.18 - p * 0.12);
      sashLowerPivot.rotation.set(0.28 + p * 0.18, 0, -0.14);
      frontSkirtPivot.rotation.x = -0.34;
      backSkirtPivot.rotation.x = 0.24;
      return;
    }

    // ---- 5. ATTACK: wide heroic sword cleave slash with bright cyan-gold slash arc ----
    if (state === 'attack') {
      const p =
        clampedProgress !== undefined
          ? clampedProgress
          : positiveUnitMod(safeT * 1.4);

      // Fast anticipation -> explosive cleave sweep -> crisp follow-through
      const cleaveCurve =
        p < 0.16
          ? -0.22 * (p / 0.16)
          : p < 0.58
            ? -0.22 + 1.42 * Math.sin(((p - 0.16) / 0.42) * (Math.PI * 0.5))
            : 1.2 - 0.16 * ((p - 0.58) / 0.42);

      const strikeFlash =
        p > 0.14 && p < 0.72
          ? Math.max(0, Math.sin(((p - 0.14) / 0.58) * Math.PI))
          : 0;

      // Dynamic forward lunge into the cleave
      bodyPivot.position.set(0, 0.91 + strikeFlash * 0.055, strikeFlash * 0.22);
      torsoGroup.rotation.set(
        0.2 + strikeFlash * 0.12,
        -0.86 + cleaveCurve * 1.62,
        -0.06 + cleaveCurve * 0.14
      );
      headGroup.rotation.set(-0.08, -torsoGroup.rotation.y * 0.74, 0);

      // Determined focused combat eyes
      eyeGroups[0].scale.set(1.04, 0.82, 1);
      eyeGroups[1].scale.set(1.04, 0.82, 1);
      browMeshes[0].rotation.z = -0.28;
      browMeshes[1].rotation.z = 0.28;

      // Powerful forward lunge stance
      leftLeg.hipPivot.rotation.set(-0.58, -0.08, 0.14);
      leftLeg.kneePivot.rotation.set(0.68, 0, 0);
      rightLeg.hipPivot.rotation.set(0.46, 0.1, -0.14);
      rightLeg.kneePivot.rotation.set(0.28, 0, 0);

      // Left shield arm pulls back-left cleanly for dynamic counterbalance
      leftArm.shoulderPivot.rotation.set(-0.34 + cleaveCurve * 0.58, -0.35 + cleaveCurve * 0.35, 0.56);
      leftArm.forearmPivot.rotation.set(-0.88, -0.22, -0.12);

      // Right sword arm drives wide diagonal-horizontal heroic cleave across +Z!
      rightArm.shoulderPivot.rotation.set(
        -2.25 + cleaveCurve * 1.98,
        0.38 - cleaveCurve * 0.92,
        -0.76 + cleaveCurve * 1.24
      );
      rightArm.forearmPivot.rotation.set(-0.22 - strikeFlash * 0.14, 0, 0.08);
      weaponGroup.rotation.set(Math.PI * 0.52 + strikeFlash * 0.2, 0, -0.18 + cleaveCurve * 0.24);

      // Radiant cyan-gold blade & fuller flare
      runicBladeGlowMat.emissive.copy(runeSkyCyan).lerp(slashChargeGold, strikeFlash * 0.55);
      runicBladeGlowMat.emissiveIntensity = 2.4 + strikeFlash * 3.6;
      guardGemMat.emissiveIntensity = 2.4 + strikeFlash * 3.0;

      bladeAuraMesh.visible = strikeFlash > 0.04;
      bladeAuraMat.uniforms.uColor.value.copy(slashCyanGold).lerp(slashChargeGold, strikeFlash * 0.45);
      bladeAuraMat.uniforms.uIntensity.value = 1.8 + strikeFlash * 2.6;
      bladeAuraMat.uniforms.uOpacity.value = Math.min(1.0, strikeFlash * 1.1);

      // Wide sweeping cyan-gold crescent slash-wave
      slashTrailMesh.visible = strikeFlash > 0.03;
      slashTrailMat.uniforms.uColor.value.copy(runeSkyCyan).lerp(slashChargeGold, strikeFlash * 0.36);
      slashTrailMat.uniforms.uProgress.value = Math.min(1, Math.max(0, (p - 0.12) / 0.58));
      slashTrailMat.uniforms.uOpacity.value = Math.min(1.0, strikeFlash * 1.18);
      slashTrailMat.uniforms.uIntensity.value = 2.6 + strikeFlash * 2.2;
      slashTrailMesh.rotation.set(
        Math.PI * 0.42,
        0.24 - cleaveCurve * 0.48,
        -1.08 + cleaveCurve * 1.05
      );
      slashTrailMesh.scale.setScalar(0.95 + strikeFlash * 0.24);

      // Cloth & cap tail whip with rotational momentum
      const whip = -(cleaveCurve - 0.45);
      capTailUpperPivot.rotation.set(0.28 + strikeFlash * 0.16, whip * 0.42, 0);
      capTailLowerPivot.rotation.set(0.22 + strikeFlash * 0.14, whip * 0.52, 0);
      sashUpperPivot.rotation.set(0.56 + strikeFlash * 0.28, 0, whip * 0.38);
      sashLowerPivot.rotation.set(0.34 + strikeFlash * 0.2, 0, whip * 0.46);
      frontSkirtPivot.rotation.x = -0.3;
      backSkirtPivot.rotation.x = 0.28 + strikeFlash * 0.16;
      return;
    }

    // ---- 6. HIT: heroic shield-block recoil / stagger backward (braced guard, NO goofy wobble) ----
    const p =
      clampedProgress !== undefined
        ? clampedProgress
        : positiveUnitMod(safeT * 1.5);

    const impact = Math.max(0, Math.sin(Math.min(1, Math.max(0, p)) * Math.PI));
    const impactEase = Math.pow(impact, 0.78);

    // Braced backward slide & crouched absorption
    bodyPivot.position.set(0, 0.90 - impactEase * 0.06, -impactEase * 0.24);
    torsoGroup.rotation.set(-0.18 * impactEase, -0.34 * impactEase, 0.06 * impactEase);
    headGroup.rotation.set(0.1 * impactEase, 0.3 * impactEase, -0.05 * impactEase);

    // Gritted determined guard expression
    eyeGroups[0].scale.set(1.04, Math.max(0.42, 1.0 - impactEase * 0.55), 1);
    eyeGroups[1].scale.set(1.04, Math.max(0.42, 1.0 - impactEase * 0.55), 1);
    browMeshes[0].rotation.z = -0.34;
    browMeshes[1].rotation.z = 0.34;

    // Braced low stagger stance (knees absorbing knockback cleanly)
    leftLeg.hipPivot.rotation.set(-0.48 - impactEase * 0.16, -0.08, 0.16);
    leftLeg.kneePivot.rotation.set(0.62 + impactEase * 0.24, 0, 0);
    rightLeg.hipPivot.rotation.set(0.28 + impactEase * 0.14, 0.12, -0.16);
    rightLeg.kneePivot.rotation.set(0.42 + impactEase * 0.2, 0, 0);

    // Left arm: Hylian Kite Shield slammed squarely across chest facing +Z to block!
    leftArm.shoulderPivot.rotation.set(-1.02 - impactEase * 0.16, -0.76, -0.04);
    leftArm.forearmPivot.rotation.set(-1.04, -0.36, -0.34);

    // Right arm: sword arm held low-back for balance (poised for counterattack)
    rightArm.shoulderPivot.rotation.set(0.42 + impactEase * 0.24, 0.24, -0.44 - impactEase * 0.16);
    rightArm.forearmPivot.rotation.set(-0.36, 0, 0.12);
    weaponGroup.rotation.set(Math.PI * 0.64, 0, 0.16);

    // Heroic shield guard energy barrier flash + subtle damage readability rim
    shieldAuraMesh.visible = impact > 0.04;
    shieldAuraMat.uniforms.uColor.value.copy(guardImpactColor);
    shieldAuraMat.uniforms.uIntensity.value = 1.6 + impactEase * 2.8;
    shieldAuraMat.uniforms.uOpacity.value = Math.min(1.0, impactEase * 0.95);

    championBlueTunicMat.emissive.copy(hitTintColor);
    championBlueTunicMat.emissiveIntensity = impactEase * 0.52;
    royalBlueClothMat.emissive.copy(hitTintColor);
    royalBlueClothMat.emissiveIntensity = impactEase * 0.45;

    // Cap tail & sash surge forward slightly from sudden backward deceleration
    capTailUpperPivot.rotation.set(0.08 - impactEase * 0.22, 0.14 * impactEase, 0);
    capTailLowerPivot.rotation.set(0.06 - impactEase * 0.18, 0.18 * impactEase, 0);
    sashUpperPivot.rotation.set(0.18 - impactEase * 0.26, 0, 0.14 * impactEase);
    sashLowerPivot.rotation.set(0.1 - impactEase * 0.16, 0, 0.16 * impactEase);
    frontSkirtPivot.rotation.x = -0.26;
    backSkirtPivot.rotation.x = 0.12;
  };

  return { group, update };
}
