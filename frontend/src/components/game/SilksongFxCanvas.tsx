import { memo, useEffect, useRef } from 'react';

export type SilksongBurstType = 'slash' | 'boss-strike' | 'parry' | 'victory';

export interface SilksongBurst {
  id: number;
  type: SilksongBurstType;
}

export interface SilksongFxCanvasProps {
  /** Increment `id` to trigger a Silksong combat or victory VFX burst. */
  burst?: SilksongBurst | null;
  /** Matches EduFlow's Daylight Sky (student) or Daylight Indigo (professor) palette. */
  theme?: 'daylight' | 'professor';
  /** 'subtle' for panoramic exploration; 'battle' for heightened boss arena drama. */
  intensity?: 'subtle' | 'battle';
  /** Additional layout classes (defaults to pointer-events-none full-bleed overlay). */
  className?: string;
}

// ============================================================================
// Fixed-capacity pre-allocated simulation pools (zero per-frame allocations)
// ============================================================================

const MAX_SPORES = 54;
const MAX_THREADS = 11;
const MAX_GOD_RAYS = 5;
const MAX_SPARKS = 64;
const MAX_RINGS = 8;
const MAX_SLASHES = 4;
const MAX_FLARES = 4;

interface Spore {
  x: number; // normalized [0..1]
  y: number; // normalized [0..1]
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  twinkleSpeed: number;
  warmth: number; // 0 = white-sky, 1 = sunlit gold
  alpha: number;
}

interface SilkThread {
  yBase: number; // normalized [0..1]
  amp: number; // px
  freq: number;
  speed: number;
  phase: number;
  thickness: number;
  alpha: number;
  tilt: number; // diagonal slope across width
  warmTint: number; // 0 = pearl-sky, 1 = pale gold
}

interface GodRay {
  xAnchor: number; // normalized [0..1]
  widthRatio: number;
  angle: number; // radians tilt
  phase: number;
  speed: number;
  baseAlpha: number;
}

interface Spark {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  life: number;
  maxLife: number;
  length: number;
  width: number;
  r: number;
  g: number;
  b: number;
  isMote: boolean;
}

interface ShockwaveRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  lineWidth: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

interface SlashArc {
  active: boolean;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotation: number;
  startAngle: number;
  endAngle: number;
  direction: 1 | -1;
  life: number;
  maxLife: number;
  coreR: number;
  coreG: number;
  coreB: number;
  glowR: number;
  glowG: number;
  glowB: number;
  thickness: number;
}

interface StarFlare {
  active: boolean;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

interface FxWorld {
  spores: Spore[];
  threads: SilkThread[];
  godRays: GodRay[];
  sparks: Spark[];
  rings: ShockwaveRing[];
  slashes: SlashArc[];
  flares: StarFlare[];
  windSurge: number;
  screenFlash: number;
  flashR: number;
  flashG: number;
  flashB: number;
  time: number;
}

// Deterministic pseudo-random generator for stable visual composition
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createInitialWorld(): FxWorld {
  const rand = mulberry32(202607);

  const spores: Spore[] = Array.from({ length: MAX_SPORES }, () => ({
    x: rand(),
    y: rand(),
    vx: 0.008 + rand() * 0.018,
    vy: -(0.006 + rand() * 0.016),
    radius: 1.4 + rand() * 2.8,
    phase: rand() * Math.PI * 2,
    twinkleSpeed: 1.1 + rand() * 2.2,
    warmth: rand(),
    alpha: 0.28 + rand() * 0.52,
  }));

  const threads: SilkThread[] = Array.from({ length: MAX_THREADS }, (_, i) => ({
    yBase: 0.12 + (i / MAX_THREADS) * 0.78 + (rand() - 0.5) * 0.05,
    amp: 12 + rand() * 24,
    freq: 1.15 + rand() * 1.1,
    speed: 0.55 + rand() * 0.65,
    phase: rand() * Math.PI * 2,
    thickness: 0.9 + rand() * 1.4,
    alpha: 0.24 + rand() * 0.34,
    tilt: (rand() - 0.52) * 0.16,
    warmTint: rand(),
  }));

  const godRays: GodRay[] = Array.from({ length: MAX_GOD_RAYS }, (_, i) => ({
    xAnchor: 0.08 + i * 0.21 + (rand() - 0.5) * 0.04,
    widthRatio: 0.085 + rand() * 0.075,
    angle: 0.24 + rand() * 0.12,
    phase: rand() * Math.PI * 2,
    speed: 0.28 + rand() * 0.24,
    baseAlpha: 0.08 + rand() * 0.07,
  }));

  const sparks: Spark[] = Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    drag: 0.94,
    gravity: 0,
    life: 0,
    maxLife: 0.5,
    length: 12,
    width: 2,
    r: 255,
    g: 255,
    b: 255,
    isMote: false,
  }));

  const rings: ShockwaveRing[] = Array.from({ length: MAX_RINGS }, () => ({
    active: false,
    x: 0,
    y: 0,
    radius: 0,
    maxRadius: 120,
    lineWidth: 3,
    life: 0,
    maxLife: 0.45,
    r: 255,
    g: 255,
    b: 255,
  }));

  const slashes: SlashArc[] = Array.from({ length: MAX_SLASHES }, () => ({
    active: false,
    cx: 0,
    cy: 0,
    rx: 120,
    ry: 70,
    rotation: 0,
    startAngle: -1.1,
    endAngle: 1.1,
    direction: 1,
    life: 0,
    maxLife: 0.34,
    coreR: 255,
    coreG: 255,
    coreB: 255,
    glowR: 56,
    glowG: 189,
    glowB: 248,
    thickness: 14,
  }));

  const flares: StarFlare[] = Array.from({ length: MAX_FLARES }, () => ({
    active: false,
    x: 0,
    y: 0,
    scale: 60,
    rotation: 0,
    life: 0,
    maxLife: 0.38,
    r: 255,
    g: 250,
    b: 220,
  }));

  return {
    spores,
    threads,
    godRays,
    sparks,
    rings,
    slashes,
    flares,
    windSurge: 0,
    screenFlash: 0,
    flashR: 255,
    flashG: 255,
    flashB: 255,
    time: 0,
  };
}

function acquireSpark(world: FxWorld): Spark {
  for (let i = 0; i < MAX_SPARKS; i += 1) {
    if (!world.sparks[i].active) return world.sparks[i];
  }
  // Recycle oldest spark slot when pool is full
  let oldest = world.sparks[0];
  for (let i = 1; i < MAX_SPARKS; i += 1) {
    if (world.sparks[i].life > oldest.life) oldest = world.sparks[i];
  }
  return oldest;
}

function acquireRing(world: FxWorld): ShockwaveRing {
  for (let i = 0; i < MAX_RINGS; i += 1) {
    if (!world.rings[i].active) return world.rings[i];
  }
  return world.rings[0];
}

function acquireSlash(world: FxWorld): SlashArc {
  for (let i = 0; i < MAX_SLASHES; i += 1) {
    if (!world.slashes[i].active) return world.slashes[i];
  }
  return world.slashes[0];
}

function acquireFlare(world: FxWorld): StarFlare {
  for (let i = 0; i < MAX_FLARES; i += 1) {
    if (!world.flares[i].active) return world.flares[i];
  }
  return world.flares[0];
}

function spawnBurst(
  world: FxWorld,
  type: SilksongBurstType,
  width: number,
  height: number,
  isProfessor: boolean
): void {
  const minDim = Math.max(180, Math.min(width, height));

  if (type === 'slash') {
    // Hero needle-blade crescent slash sweeping across the boss side
    const cx = width * 0.64;
    const cy = height * 0.52;

    const mainSlash = acquireSlash(world);
    mainSlash.active = true;
    mainSlash.cx = cx;
    mainSlash.cy = cy;
    mainSlash.rx = minDim * 0.44;
    mainSlash.ry = minDim * 0.25;
    mainSlash.rotation = -0.36;
    mainSlash.startAngle = -1.25;
    mainSlash.endAngle = 1.15;
    mainSlash.direction = 1;
    mainSlash.life = 0;
    mainSlash.maxLife = 0.36;
    mainSlash.coreR = 255;
    mainSlash.coreG = 255;
    mainSlash.coreB = 255;
    mainSlash.glowR = isProfessor ? 99 : 14;
    mainSlash.glowG = isProfessor ? 102 : 165;
    mainSlash.glowB = isProfessor ? 241 : 233;
    mainSlash.thickness = Math.max(10, minDim * 0.042);

    // Secondary trailing silk echo arc
    const echoSlash = acquireSlash(world);
    echoSlash.active = true;
    echoSlash.cx = cx - minDim * 0.04;
    echoSlash.cy = cy + minDim * 0.03;
    echoSlash.rx = minDim * 0.37;
    echoSlash.ry = minDim * 0.19;
    echoSlash.rotation = -0.22;
    echoSlash.startAngle = -1.05;
    echoSlash.endAngle = 0.95;
    echoSlash.direction = 1;
    echoSlash.life = 0;
    echoSlash.maxLife = 0.44;
    echoSlash.coreR = 254;
    echoSlash.coreG = 249;
    echoSlash.coreB = 195;
    echoSlash.glowR = 250;
    echoSlash.glowG = 204;
    echoSlash.glowB = 21;
    echoSlash.thickness = Math.max(5, minDim * 0.02);

    const ring = acquireRing(world);
    ring.active = true;
    ring.x = cx;
    ring.y = cy;
    ring.radius = minDim * 0.06;
    ring.maxRadius = minDim * 0.48;
    ring.lineWidth = 4.5;
    ring.life = 0;
    ring.maxLife = 0.4;
    ring.r = 224;
    ring.g = 242;
    ring.b = 254;

    const flare = acquireFlare(world);
    flare.active = true;
    flare.x = cx;
    flare.y = cy;
    flare.scale = minDim * 0.28;
    flare.rotation = -0.35;
    flare.life = 0;
    flare.maxLife = 0.28;
    flare.r = 255;
    flare.g = 255;
    flare.b = 255;

    for (let i = 0; i < 28; i += 1) {
      const s = acquireSpark(world);
      const spread = (i / 28) * Math.PI * 2 + (i % 3) * 0.14;
      const speed = minDim * (0.65 + (i % 5) * 0.28);
      const isGold = i % 3 === 0;
      s.active = true;
      s.x = cx + Math.cos(spread) * 10;
      s.y = cy + Math.sin(spread) * 10;
      s.vx = Math.cos(spread) * speed + minDim * 0.25;
      s.vy = Math.sin(spread) * speed * 0.8 - minDim * 0.1;
      s.drag = 0.9;
      s.gravity = 140;
      s.life = 0;
      s.maxLife = 0.32 + (i % 4) * 0.09;
      s.length = 14 + (i % 4) * 8;
      s.width = isGold ? 2.4 : 1.9;
      s.r = isGold ? 253 : 224;
      s.g = isGold ? 224 : 247;
      s.b = isGold ? 71 : 255;
      s.isMote = false;
    }

    world.windSurge = 1.0;
    world.screenFlash = 0.22;
    world.flashR = 232;
    world.flashG = 248;
    world.flashB = 255;
    return;
  }

  if (type === 'boss-strike') {
    // Sweeping dark-crimson crescent cleave toward the hero side
    const cx = width * 0.34;
    const cy = height * 0.54;

    const cleave = acquireSlash(world);
    cleave.active = true;
    cleave.cx = cx;
    cleave.cy = cy;
    cleave.rx = minDim * 0.46;
    cleave.ry = minDim * 0.28;
    cleave.rotation = 0.42;
    cleave.startAngle = 2.05;
    cleave.endAngle = 4.25;
    cleave.direction = -1;
    cleave.life = 0;
    cleave.maxLife = 0.4;
    cleave.coreR = 255;
    cleave.coreG = 228;
    cleave.coreB = 235;
    cleave.glowR = 225;
    cleave.glowG = 29;
    cleave.glowB = 72;
    cleave.thickness = Math.max(12, minDim * 0.048);

    const ring = acquireRing(world);
    ring.active = true;
    ring.x = cx;
    ring.y = cy;
    ring.radius = minDim * 0.08;
    ring.maxRadius = minDim * 0.52;
    ring.lineWidth = 5;
    ring.life = 0;
    ring.maxLife = 0.46;
    ring.r = 244;
    ring.g = 63;
    ring.b = 94;

    for (let i = 0; i < 24; i += 1) {
      const s = acquireSpark(world);
      const angle = Math.PI * 0.55 + (i / 24) * Math.PI * 1.1;
      const speed = minDim * (0.55 + (i % 5) * 0.24);
      const isViolet = i % 3 === 0;
      s.active = true;
      s.x = cx;
      s.y = cy;
      s.vx = Math.cos(angle) * speed - minDim * 0.2;
      s.vy = Math.sin(angle) * speed;
      s.drag = 0.91;
      s.gravity = 190;
      s.life = 0;
      s.maxLife = 0.34 + (i % 4) * 0.09;
      s.length = 12 + (i % 5) * 6;
      s.width = 2.4;
      s.r = isViolet ? 168 : 251;
      s.g = isViolet ? 85 : 113;
      s.b = isViolet ? 247 : 133;
      s.isMote = false;
    }

    world.windSurge = 0.9;
    world.screenFlash = 0.24;
    world.flashR = 254;
    world.flashG = 205;
    world.flashB = 211;
    return;
  }

  if (type === 'parry') {
    // Iconic Silksong steel-clang parry flare & double shockwave
    const cx = width * 0.44;
    const cy = height * 0.52;

    const ring1 = acquireRing(world);
    ring1.active = true;
    ring1.x = cx;
    ring1.y = cy;
    ring1.radius = minDim * 0.04;
    ring1.maxRadius = minDim * 0.44;
    ring1.lineWidth = 5;
    ring1.life = 0;
    ring1.maxLife = 0.34;
    ring1.r = 255;
    ring1.g = 255;
    ring1.b = 255;

    const ring2 = acquireRing(world);
    ring2.active = true;
    ring2.x = cx;
    ring2.y = cy;
    ring2.radius = minDim * 0.02;
    ring2.maxRadius = minDim * 0.56;
    ring2.lineWidth = 2.6;
    ring2.life = 0;
    ring2.maxLife = 0.48;
    ring2.r = 250;
    ring2.g = 204;
    ring2.b = 21;

    const flare = acquireFlare(world);
    flare.active = true;
    flare.x = cx;
    flare.y = cy;
    flare.scale = minDim * 0.38;
    flare.rotation = 0.12;
    flare.life = 0;
    flare.maxLife = 0.36;
    flare.r = 255;
    flare.g = 251;
    flare.b = 235;

    for (let i = 0; i < 32; i += 1) {
      const s = acquireSpark(world);
      const angle = (i / 32) * Math.PI * 2;
      const speed = minDim * (0.7 + (i % 4) * 0.26);
      const isWarm = i % 2 === 0;
      s.active = true;
      s.x = cx;
      s.y = cy;
      s.vx = Math.cos(angle) * speed;
      s.vy = Math.sin(angle) * speed;
      s.drag = 0.89;
      s.gravity = 110;
      s.life = 0;
      s.maxLife = 0.3 + (i % 5) * 0.07;
      s.length = 16 + (i % 3) * 7;
      s.width = 2.2;
      s.r = 255;
      s.g = isWarm ? 243 : 255;
      s.b = isWarm ? 176 : 255;
      s.isMote = false;
    }

    world.windSurge = 1.15;
    world.screenFlash = 0.3;
    world.flashR = 255;
    world.flashG = 251;
    world.flashB = 235;
    return;
  }

  // 'victory': Radiant sunlit golden-silk ascension
  const cx = width * 0.5;
  const cy = height * 0.56;

  const ring1 = acquireRing(world);
  ring1.active = true;
  ring1.x = cx;
  ring1.y = cy;
  ring1.radius = minDim * 0.05;
  ring1.maxRadius = minDim * 0.72;
  ring1.lineWidth = 4.5;
  ring1.life = 0;
  ring1.maxLife = 0.72;
  ring1.r = 253;
  ring1.g = 224;
  ring1.b = 71;

  const ring2 = acquireRing(world);
  ring2.active = true;
  ring2.x = cx;
  ring2.y = cy;
  ring2.radius = minDim * 0.02;
  ring2.maxRadius = minDim * 0.54;
  ring2.lineWidth = 3;
  ring2.life = 0;
  ring2.maxLife = 0.58;
  ring2.r = 255;
  ring2.g = 255;
  ring2.b = 255;

  const flare = acquireFlare(world);
  flare.active = true;
  flare.x = cx;
  flare.y = cy * 0.85;
  flare.scale = minDim * 0.42;
  flare.rotation = 0;
  flare.life = 0;
  flare.maxLife = 0.64;
  flare.r = 254;
  flare.g = 240;
  flare.b = 138;

  for (let i = 0; i < 40; i += 1) {
    const s = acquireSpark(world);
    const ratio = i / 40;
    const isSky = i % 4 === 0;
    s.active = true;
    s.x = width * (0.14 + ratio * 0.72);
    s.y = height * (0.45 + (i % 5) * 0.11);
    s.vx = ((i % 2 === 0 ? 1 : -1) * (18 + (i % 6) * 14));
    s.vy = -(minDim * (0.28 + (i % 5) * 0.11));
    s.drag = 0.97;
    s.gravity = -45; // buoyant sunlit rise
    s.life = 0;
    s.maxLife = 0.95 + (i % 5) * 0.18;
    s.length = 4 + (i % 4) * 2.5;
    s.width = 2.6 + (i % 3) * 1.1;
    s.r = isSky ? 186 : 254;
    s.g = isSky ? 230 : 240;
    s.b = isSky ? 253 : 138;
    s.isMote = true;
  }

  world.windSurge = 1.25;
  world.screenFlash = 0.28;
  world.flashR = 254;
  world.flashG = 249;
  world.flashB = 195;
}

function stepAndRender(
  ctx: CanvasRenderingContext2D,
  world: FxWorld,
  width: number,
  height: number,
  dt: number,
  isProfessor: boolean,
  isBattle: boolean,
  animate: boolean
): void {
  if (animate) {
    world.time += dt;
    world.windSurge = Math.max(0, world.windSurge - dt * 1.8);
    world.screenFlash = Math.max(0, world.screenFlash - dt * 1.9);
  }

  const t = world.time;
  const activeRayCount = isBattle ? MAX_GOD_RAYS : 4;
  const activeThreadCount = isBattle ? MAX_THREADS : 7;
  const activeSporeCount = isBattle ? MAX_SPORES : 32;
  const windBoost = 1 + world.windSurge * 1.65;

  ctx.clearRect(0, 0, width, height);

  // -------------------------------------------------------------------------
  // 1. Volumetric diagonal sunlit god-rays
  // -------------------------------------------------------------------------
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < activeRayCount; i += 1) {
    const ray = world.godRays[i];
    const pulse = 0.72 + 0.28 * Math.sin(t * ray.speed + ray.phase);
    const alpha = ray.baseAlpha * (isBattle ? 1.15 : 0.95) * pulse;
    const xTop = width * ray.xAnchor + Math.sin(t * 0.18 + ray.phase) * 18;
    const rayW = width * ray.widthRatio;
    const slant = Math.tan(ray.angle) * height;

    const grad = ctx.createLinearGradient(xTop, 0, xTop + slant * 0.45, height * 0.92);
    if (isProfessor) {
      grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 1.25).toFixed(3)})`);
      grad.addColorStop(0.42, `rgba(224, 231, 255, ${(alpha * 0.78).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(224, 231, 255, 0)');
    } else {
      grad.addColorStop(0, `rgba(255, 253, 240, ${(alpha * 1.25).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(186, 230, 253, ${(alpha * 0.72).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xTop - rayW * 0.45, -16);
    ctx.lineTo(xTop + rayW * 0.55, -16);
    ctx.lineTo(xTop + slant + rayW * 0.85, height + 16);
    ctx.lineTo(xTop + slant - rayW * 0.25, height + 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // -------------------------------------------------------------------------
  // 2. Organic drifting luminous Silksong silk threads
  // -------------------------------------------------------------------------
  const segments = 14;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < activeThreadCount; i += 1) {
    const th = world.threads[i];
    const baseY = height * th.yBase;
    const alpha = th.alpha * (isBattle ? 1.15 : 0.92);
    const waveAmp = th.amp * (1 + world.windSurge * 0.42);
    const phaseShift = t * th.speed * windBoost + th.phase;

    // Soft outer silk glow pass
    ctx.beginPath();
    for (let s = 0; s <= segments; s += 1) {
      const u = s / segments;
      const x = -24 + u * (width + 48);
      const y =
        baseY +
        (u - 0.5) * height * th.tilt +
        Math.sin(u * Math.PI * 2 * th.freq - phaseShift) * waveAmp +
        Math.cos(u * Math.PI * 3.2 - phaseShift * 0.65) * (waveAmp * 0.26);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    if (th.warmTint > 0.62) {
      ctx.strokeStyle = `rgba(245, 158, 11, ${(alpha * 0.34).toFixed(3)})`;
    } else if (isProfessor) {
      ctx.strokeStyle = `rgba(99, 102, 241, ${(alpha * 0.32).toFixed(3)})`;
    } else {
      ctx.strokeStyle = `rgba(14, 165, 233, ${(alpha * 0.34).toFixed(3)})`;
    }
    ctx.lineWidth = th.thickness * 3.8;
    ctx.stroke();

    // Crisp razor-thin luminous white-silk core pass
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.92, alpha * 1.35).toFixed(3)})`;
    ctx.lineWidth = th.thickness * 1.1;
    ctx.stroke();
  }
  ctx.restore();

  // -------------------------------------------------------------------------
  // 3. Floating golden-white daylight spores
  // -------------------------------------------------------------------------
  ctx.save();
  for (let i = 0; i < activeSporeCount; i += 1) {
    const sp = world.spores[i];
    if (animate) {
      sp.x += sp.vx * dt * windBoost;
      sp.y += sp.vy * dt + Math.sin(t * 0.9 + sp.phase) * 0.004 * dt;
      if (sp.x > 1.04) sp.x = -0.04;
      if (sp.y < -0.04) sp.y = 1.04;
      if (sp.y > 1.04) sp.y = -0.04;
    }

    const px = sp.x * width;
    const py = sp.y * height;
    const twinkle = 0.52 + 0.48 * Math.sin(t * sp.twinkleSpeed + sp.phase);
    const a = sp.alpha * twinkle;

    // Outer halo tuned for daylight sky contrast
    ctx.beginPath();
    ctx.arc(px, py, sp.radius * 2.6, 0, Math.PI * 2);
    if (sp.warmth > 0.45) {
      ctx.fillStyle = `rgba(245, 158, 11, ${(a * 0.34).toFixed(3)})`;
    } else if (isProfessor) {
      ctx.fillStyle = `rgba(129, 140, 248, ${(a * 0.32).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(56, 189, 248, ${(a * 0.34).toFixed(3)})`;
    }
    ctx.fill();

    // Bright spore core
    ctx.beginPath();
    ctx.arc(px, py, sp.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, a * 1.1).toFixed(3)})`;
    ctx.fill();
  }
  ctx.restore();

  // -------------------------------------------------------------------------
  // 4. Combat Bursts: Shockwave Rings
  // -------------------------------------------------------------------------
  ctx.save();
  for (let i = 0; i < MAX_RINGS; i += 1) {
    const ring = world.rings[i];
    if (!ring.active) continue;
    if (animate) {
      ring.life += dt;
      if (ring.life >= ring.maxLife) {
        ring.active = false;
        continue;
      }
    }
    const p = ring.life / ring.maxLife;
    const eased = 1 - (1 - p) * (1 - p) * (1 - p);
    const radius = ring.radius + (ring.maxRadius - ring.radius) * eased;
    const alpha = Math.max(0, (1 - p) * (1 - p));

    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${ring.r}, ${ring.g}, ${ring.b}, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, ring.lineWidth * (1 - p * 0.65));
    ctx.stroke();
  }
  ctx.restore();

  // -------------------------------------------------------------------------
  // 5. Combat Bursts: Silksong Razor Crescent Slash Arcs
  // -------------------------------------------------------------------------
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < MAX_SLASHES; i += 1) {
    const sl = world.slashes[i];
    if (!sl.active) continue;
    if (animate) {
      sl.life += dt;
      if (sl.life >= sl.maxLife) {
        sl.active = false;
        continue;
      }
    }
    const p = sl.life / sl.maxLife;
    const fade = Math.max(0, 1 - p * p);
    const sweepHead = Math.min(1, p * 3.1);
    const sweepTail = Math.max(0, (p - 0.16) * 1.22);

    const a0 =
      sl.direction === 1
        ? sl.startAngle + (sl.endAngle - sl.startAngle) * sweepTail
        : sl.endAngle - (sl.endAngle - sl.startAngle) * sweepHead;
    const a1 =
      sl.direction === 1
        ? sl.startAngle + (sl.endAngle - sl.startAngle) * sweepHead
        : sl.endAngle - (sl.endAngle - sl.startAngle) * sweepTail;

    ctx.save();
    ctx.translate(sl.cx, sl.cy);
    ctx.rotate(sl.rotation);

    // Colored bloom aura (high daylight readability)
    ctx.beginPath();
    ctx.ellipse(0, 0, sl.rx, sl.ry, 0, a0, a1);
    ctx.strokeStyle = `rgba(${sl.glowR}, ${sl.glowG}, ${sl.glowB}, ${(fade * 0.72).toFixed(3)})`;
    ctx.lineWidth = sl.thickness * (2.35 - p * 0.8);
    ctx.stroke();

    // Razor white-hot inner crescent
    ctx.beginPath();
    ctx.ellipse(0, 0, sl.rx, sl.ry, 0, a0, a1);
    ctx.strokeStyle = `rgba(${sl.coreR}, ${sl.coreG}, ${sl.coreB}, ${(fade * 0.98).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, sl.thickness * (0.72 - p * 0.35));
    ctx.stroke();

    ctx.restore();
  }
  ctx.restore();

  // -------------------------------------------------------------------------
  // 6. Combat Bursts: Parry & Hit Starburst Flares
  // -------------------------------------------------------------------------
  ctx.save();
  for (let i = 0; i < MAX_FLARES; i += 1) {
    const fl = world.flares[i];
    if (!fl.active) continue;
    if (animate) {
      fl.life += dt;
      if (fl.life >= fl.maxLife) {
        fl.active = false;
        continue;
      }
    }
    const p = fl.life / fl.maxLife;
    const grow = Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5);
    const alpha = Math.max(0, 1 - p);
    const len = fl.scale * (0.45 + grow * 0.85);
    const thin = Math.max(2, len * 0.08 * alpha);

    ctx.save();
    ctx.translate(fl.x, fl.y);
    ctx.rotate(fl.rotation + p * 0.25);
    // Warm golden rim + blinding white 4-point Silksong needle cross-flare
    ctx.beginPath();
    ctx.moveTo(0, -len * 1.08);
    ctx.quadraticCurveTo(thin * 1.5, -thin * 1.5, len * 1.08, 0);
    ctx.quadraticCurveTo(thin * 1.5, thin * 1.5, 0, len * 1.08);
    ctx.quadraticCurveTo(-thin * 1.5, thin * 1.5, -len * 1.08, 0);
    ctx.quadraticCurveTo(-thin * 1.5, -thin * 1.5, 0, -len * 1.08);
    ctx.closePath();
    ctx.fillStyle = `rgba(245, 158, 11, ${(alpha * 0.5).toFixed(3)})`;
    ctx.fill();

    ctx.fillStyle = `rgba(${fl.r}, ${fl.g}, ${fl.b}, ${(alpha * 0.96).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.quadraticCurveTo(thin, -thin, len, 0);
    ctx.quadraticCurveTo(thin, thin, 0, len);
    ctx.quadraticCurveTo(-thin, thin, -len, 0);
    ctx.quadraticCurveTo(-thin, -thin, 0, -len);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // -------------------------------------------------------------------------
  // 7. Combat Bursts: Needle Sparks & Victory Ascension Motes
  // -------------------------------------------------------------------------
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < MAX_SPARKS; i += 1) {
    const sp = world.sparks[i];
    if (!sp.active) continue;
    if (animate) {
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sp.active = false;
        continue;
      }
      const frameDrag = Math.pow(sp.drag, dt * 60);
      sp.vx *= frameDrag;
      sp.vy = sp.vy * frameDrag + sp.gravity * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }

    const p = sp.life / sp.maxLife;
    const alpha = Math.max(0, 1 - p * p);

    if (sp.isMote) {
      // Soft glowing golden victory mote
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.width * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${sp.r}, ${sp.g}, ${sp.b}, ${(alpha * 0.34).toFixed(3)})`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.width * 0.9, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.94).toFixed(3)})`;
      ctx.fill();
    } else {
      // Velocity-stretched razor spark needle
      const speed = Math.hypot(sp.vx, sp.vy) || 1;
      const tailLen = Math.min(sp.length * (1 - p * 0.45), speed * 0.055 + 6);
      const tx = sp.x - (sp.vx / speed) * tailLen;
      const ty = sp.y - (sp.vy / speed) * tailLen;

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(sp.x, sp.y);
      ctx.strokeStyle = `rgba(${sp.r}, ${sp.g}, ${sp.b}, ${(alpha * 0.95).toFixed(3)})`;
      ctx.lineWidth = sp.width * (1 - p * 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();

  // -------------------------------------------------------------------------
  // 8. Brief Hit-Stop Atmospheric Flash Bloom
  // -------------------------------------------------------------------------
  if (world.screenFlash > 0.005) {
    ctx.fillStyle = `rgba(${world.flashR}, ${world.flashG}, ${world.flashB}, ${world.screenFlash.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

/**
 * Locked-60fps HTML5 Canvas 2D atmospheric & combat VFX overlay inspired by
 * *Hollow Knight: Silksong* in EduFlow's bright Daylight Sky palette.
 *
 * Renders volumetric sunlit god-rays, organic drifting luminous silk threads,
 * floating golden-white spores, and zero-allocation combat burst effects
 * (`slash`, `boss-strike`, `parry`, `victory`).
 */
export const SilksongFxCanvas = memo(function SilksongFxCanvas({
  burst = null,
  theme = 'daylight',
  intensity = 'subtle',
  className = '',
}: SilksongFxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<FxWorld | null>(null);
  const sizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 640,
    height: 360,
    dpr: 1,
  });
  const themeRef = useRef(theme);
  const intensityRef = useRef(intensity);
  const lastBurstIdRef = useRef<number | null>(null);
  const triggerStaticRedrawRef = useRef<(() => void) | null>(null);

  themeRef.current = theme;
  intensityRef.current = intensity;

  // Trigger a combat burst whenever burst.id increments
  useEffect(() => {
    if (!burst) return;
    if (lastBurstIdRef.current === burst.id) return;
    lastBurstIdRef.current = burst.id;

    if (!worldRef.current) {
      worldRef.current = createInitialWorld();
    }
    const { width, height } = sizeRef.current;
    spawnBurst(
      worldRef.current,
      burst.type,
      width,
      height,
      themeRef.current === 'professor'
    );
    triggerStaticRedrawRef.current?.();
  }, [burst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    if (!worldRef.current) {
      worldRef.current = createInitialWorld();
    }
    const world = worldRef.current;
    const context = ctx;

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let reducedMotion = motionQuery?.matches ?? false;
    let isIntersecting = true;
    let isDocVisible =
      typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    let rafId: number | null = null;
    let lastTimestamp = 0;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(1, Math.round(rect.width || canvas.clientWidth || 640));
      const cssH = Math.max(1, Math.round(rect.height || canvas.clientHeight || 360));
      const dpr = Math.min(
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        1.5
      );

      sizeRef.current.width = cssW;
      sizeRef.current.height = cssH;
      sizeRef.current.dpr = dpr;

      const targetW = Math.max(1, Math.round(cssW * dpr));
      const targetH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (dt: number, animate: boolean) => {
      const { width, height } = sizeRef.current;
      stepAndRender(
        context,
        world,
        width,
        height,
        dt,
        themeRef.current === 'professor',
        intensityRef.current === 'battle',
        animate
      );
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTimestamp = 0;
    };

    const tick = (now: number) => {
      if (!isIntersecting || !isDocVisible || reducedMotion) {
        stopLoop();
        return;
      }
      const rawDt = lastTimestamp === 0 ? 1 / 60 : (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      drawFrame(dt, true);
      rafId = requestAnimationFrame(tick);
    };

    const syncLoopState = () => {
      if (reducedMotion) {
        stopLoop();
        drawFrame(0, false);
        return;
      }
      if (isIntersecting && isDocVisible) {
        if (rafId === null) {
          lastTimestamp = 0;
          rafId = requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
    };

    triggerStaticRedrawRef.current = () => {
      if (reducedMotion) {
        drawFrame(0.08, false);
      }
    };

    resizeCanvas();
    drawFrame(0, false);
    syncLoopState();

    // Observe container resize
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        resizeCanvas();
        if (reducedMotion) drawFrame(0, false);
      });
      resizeObserver.observe(canvas);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', resizeCanvas);
    }

    // Pause rAF when canvas scrolls out of viewport
    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          isIntersecting = entry.isIntersecting;
          syncLoopState();
        },
        { threshold: 0.02 }
      );
      intersectionObserver.observe(canvas);
    }

    // Pause rAF when browser tab is backgrounded
    const onVisibilityChange = () => {
      isDocVisible = document.visibilityState !== 'hidden';
      syncLoopState();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    // Respect dynamic OS prefers-reduced-motion changes
    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      syncLoopState();
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    return () => {
      triggerStaticRedrawRef.current = null;
      stopLoop();
      resizeObserver?.disconnect();
      if (!resizeObserver && typeof window !== 'undefined') {
        window.removeEventListener('resize', resizeCanvas);
      }
      intersectionObserver?.disconnect();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      motionQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="silksong-fx-canvas"
      className={`pointer-events-none absolute inset-0 h-full w-full select-none ${className}`.trim()}
    />
  );
});
