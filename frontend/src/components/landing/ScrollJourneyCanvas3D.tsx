import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createBossModel3D,
  type BossAnimationState,
  type BossCharacterKey,
  type BossModel3DHandle,
} from '../game/three/BossModels3D';
import {
  applyStudioEnvironment,
  createRenderer,
  disposeScene,
  disposeStudioEnvironment,
  isWebGLAvailable,
} from '../game/three/engine';
import {
  createHeroAvatar3D,
  type HeroAnimationState,
  type HeroAvatar3DHandle,
} from '../game/three/HeroAvatar3D';

// ============================================================================
// 1. Universal 4-Scene Commercial Showcase Data & Deterministic Choreography
// ============================================================================

export type TrailerSceneId =
  | 'skill-tree'
  | 'rewards-streak'
  | 'boss-arena'
  | 'verified-certificate';

export interface TrailerSceneConfig {
  id: TrailerSceneId;
  index: string;
  label: string;
  shortLabel: string;
  start: number;
  end: number;
  jumpTarget: number;
  accentHex: string;
}

export const TRAILER_SCENES: TrailerSceneConfig[] = [
  {
    id: 'skill-tree',
    index: '01',
    label: '01 · INTERACTIVE SKILL TREES',
    shortLabel: 'Skill Trees',
    start: 0.0,
    end: 0.25,
    jumpTarget: 0.12,
    accentHex: '#0284c7',
  },
  {
    id: 'rewards-streak',
    index: '02',
    label: '02 · STREAKS & DAILY REWARDS',
    shortLabel: 'Daily Rewards',
    start: 0.25,
    end: 0.5,
    jumpTarget: 0.39,
    accentHex: '#d97706',
  },
  {
    id: 'boss-arena',
    index: '03',
    label: '03 · BULLET-TIME BOSS ARENA',
    shortLabel: 'Boss Arena',
    start: 0.5,
    end: 0.78,
    jumpTarget: 0.65,
    accentHex: '#e11d48',
  },
  {
    id: 'verified-certificate',
    index: '04',
    label: '04 · VERIFIED CERTIFICATE',
    shortLabel: 'Certificate',
    start: 0.78,
    end: 1.0,
    jumpTarget: 0.91,
    accentHex: '#059669',
  },
];

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function getTrailerSceneForProgress(progress: number): TrailerSceneConfig {
  const p = clamp01(progress);
  if (p < 0.25) return TRAILER_SCENES[0];
  if (p < 0.5) return TRAILER_SCENES[1];
  if (p < 0.78) return TRAILER_SCENES[2];
  return TRAILER_SCENES[3];
}

export type BossBattlePhase =
  | 'wrong-slowmo'
  | 'boss-counter'
  | 'correct-slowmo'
  | 'hero-strike'
  | 'boss-defeat';

export interface BossBattleQuestion {
  id: string;
  topicTag: string;
  question: string;
  options: [string, string, string, string];
  selectedIndex: number;
  eliminatedIndex?: number;
  isLockedIn: boolean;
  isCorrect: boolean;
  statusBanner: string;
}

export interface BossBattleBeat {
  phase: BossBattlePhase;
  heroState: HeroAnimationState;
  bossState: BossAnimationState;
  actionProgress: number;
  heroHp: number;
  bossHp: number;
  bossMaxHp: number;
  timeScale: number;
  isSlowMo: boolean;
  isHeroDamaged: boolean;
  isBossHit: boolean;
  badgeText: string;
  question: BossBattleQuestion;
}

const BOSS_MAX_HP = 340;
const UNIVERSAL_BOSS_OPTIONS: [string, string, string, string] = [
  'Core Principle',
  'Optimal Approach',
  'Edge Case',
  'Alternative Method',
];
const UNIVERSAL_BOSS_PROMPT =
  'Select the optimal solution to shatter the Boss shield and master this milestone:';

/**
 * Deterministic universal choreography for Scene 3 (0.50 -> 0.78):
 * - 0.50–0.63: Beat 1 — Wrong Choice (A · Core Principle -> SHIELD HIT · -35 HP, Boss lunges, Hero blocks/staggers, HP 100 -> 65)
 * - 0.63–0.78: Beat 2 — Correct Choice (B · Optimal Approach -> CRITICAL STRIKE · 3x COMBO · +250 XP, Hero sword cleave, Boss staggers & falls)
 */
export function getBossBattleBeat(progress: number): BossBattleBeat {
  const p = clamp01(progress);

  // Beat 1A (0.50 – 0.565): Bullet-Time Wrong Choice lock-in
  if (p < 0.565) {
    const t = clamp01((p - 0.5) / 0.065);
    const isLockedIn = t >= 0.48;
    return {
      phase: 'wrong-slowmo',
      heroState: 'windup',
      bossState: isLockedIn ? 'roar' : 'idle',
      actionProgress: t,
      heroHp: 100,
      bossHp: BOSS_MAX_HP,
      bossMaxHp: BOSS_MAX_HP,
      timeScale: 0.16,
      isSlowMo: true,
      isHeroDamaged: false,
      isBossHit: false,
      badgeText: isLockedIn ? '✗ SHIELD HIT · -35 HP' : '0.16× BULLET-TIME',
      question: {
        id: 'boss-wrong-attempt',
        topicTag: 'Mastery Challenge · Concept Check',
        question: UNIVERSAL_BOSS_PROMPT,
        options: UNIVERSAL_BOSS_OPTIONS,
        selectedIndex: 0,
        isLockedIn,
        isCorrect: false,
        statusBanner: isLockedIn
          ? '✗ SHIELD HIT · -35 HP'
          : 'BULLET-TIME · EVALUATING CHOICE…',
      },
    };
  }

  // Beat 1B (0.565 – 0.63): Boss Counter-Attack Lunge & Hero Block/Stagger (HP 100 -> 65)
  if (p < 0.63) {
    const t = clamp01((p - 0.565) / 0.065);
    const heroHp = Math.round(100 - Math.min(1, t * 1.35) * 35);
    return {
      phase: 'boss-counter',
      heroState: 'hit',
      bossState: 'attack',
      actionProgress: t,
      heroHp,
      bossHp: BOSS_MAX_HP,
      bossMaxHp: BOSS_MAX_HP,
      timeScale: 1,
      isSlowMo: false,
      isHeroDamaged: t >= 0.12 && t <= 0.88,
      isBossHit: false,
      badgeText: '✗ SHIELD HIT · -35 HP',
      question: {
        id: 'boss-wrong-impact',
        topicTag: 'Mastery Challenge · Concept Check',
        question: UNIVERSAL_BOSS_PROMPT,
        options: UNIVERSAL_BOSS_OPTIONS,
        selectedIndex: 0,
        isLockedIn: true,
        isCorrect: false,
        statusBanner: '✗ SHIELD HIT · -35 HP',
      },
    };
  }

  // Beat 2A (0.63 – 0.695): Redemption Slow-Mo -> Correct Choice (B · Optimal Approach)
  if (p < 0.695) {
    const t = clamp01((p - 0.63) / 0.065);
    const isLockedIn = t >= 0.42;
    return {
      phase: 'correct-slowmo',
      heroState: 'windup',
      bossState: 'idle',
      actionProgress: t,
      heroHp: 65,
      bossHp: BOSS_MAX_HP,
      bossMaxHp: BOSS_MAX_HP,
      timeScale: 0.16,
      isSlowMo: true,
      isHeroDamaged: false,
      isBossHit: false,
      badgeText: isLockedIn
        ? '✓ CRITICAL STRIKE · 3× COMBO · +250 XP'
        : 'REDEMPTION · 0.16×',
      question: {
        id: 'boss-redemption-attempt',
        topicTag: 'Mastery Challenge · Concept Check',
        question: UNIVERSAL_BOSS_PROMPT,
        options: UNIVERSAL_BOSS_OPTIONS,
        selectedIndex: 1,
        eliminatedIndex: 0,
        isLockedIn,
        isCorrect: true,
        statusBanner: isLockedIn
          ? '✓ CRITICAL STRIKE · 3× COMBO · +250 XP'
          : 'REDEMPTION · LOCKING OPTIMAL APPROACH…',
      },
    };
  }

  // Beat 2B (0.695 – 0.745): Hero Blue-Gold Sword Cleave & Boss Stagger (Boss HP -> 0)
  if (p < 0.745) {
    const t = clamp01((p - 0.695) / 0.05);
    const bossHp = Math.max(0, Math.round(BOSS_MAX_HP * (1 - t)));
    return {
      phase: 'hero-strike',
      heroState: 'attack',
      bossState: 'hit',
      actionProgress: t,
      heroHp: 65,
      bossHp,
      bossMaxHp: BOSS_MAX_HP,
      timeScale: 1,
      isSlowMo: false,
      isHeroDamaged: false,
      isBossHit: t >= 0.15,
      badgeText: '✓ CRITICAL STRIKE · 3× COMBO · +250 XP',
      question: {
        id: 'boss-redemption-strike',
        topicTag: 'Mastery Challenge · Concept Check',
        question: UNIVERSAL_BOSS_PROMPT,
        options: UNIVERSAL_BOSS_OPTIONS,
        selectedIndex: 1,
        eliminatedIndex: 0,
        isLockedIn: true,
        isCorrect: true,
        statusBanner: '✓ CRITICAL STRIKE · 3× COMBO · +250 XP',
      },
    };
  }

  // Beat 2C (0.745 – 0.78+): Final Boss Conquered!
  const t = clamp01((p - 0.745) / 0.035);
  return {
    phase: 'boss-defeat',
    heroState: 'jump',
    bossState: 'defeat',
    actionProgress: t,
    heroHp: 65,
    bossHp: 0,
    bossMaxHp: BOSS_MAX_HP,
    timeScale: 1,
    isSlowMo: false,
    isHeroDamaged: false,
    isBossHit: false,
    badgeText: 'FINAL BOSS CONQUERED · +250 XP',
    question: {
      id: 'boss-defeated-banner',
      topicTag: 'Mastery Challenge · Final Boss Conquered',
      question: UNIVERSAL_BOSS_PROMPT,
      options: UNIVERSAL_BOSS_OPTIONS,
      selectedIndex: 1,
      eliminatedIndex: 0,
      isLockedIn: true,
      isCorrect: true,
      statusBanner: '✓ CRITICAL STRIKE · 3× COMBO · +250 XP',
    },
  };
}

// ============================================================================
// 2. Smooth 360° Orbital Camera Keyframe Interpolation (Zero Allocations)
// ============================================================================

interface OrbitKeyframe {
  p: number;
  azimuth: number;
  radius: number;
  height: number;
  lookY: number;
  screenOffsetX: number;
  screenOffsetY: number;
}

// Full 360° (2π radians) smooth orbital sweep across scrollProgress 0.00 -> 1.00
const ORBIT_KEYFRAMES: readonly OrbitKeyframe[] = [
  // Scene 1 (Skill Trees): Front 3/4 portrait on right pedestal
  {
    p: 0.0,
    azimuth: 0.28,
    radius: 5.55,
    height: 1.72,
    lookY: 0.96,
    screenOffsetX: 1.52,
    screenOffsetY: 0.0,
  },
  // Scene 1 -> 2 transition: Sweeping past sword-side into Rewards
  {
    p: 0.25,
    azimuth: 1.62,
    radius: 5.35,
    height: 1.84,
    lookY: 0.94,
    screenOffsetX: 1.6,
    screenOffsetY: 0.02,
  },
  // Scene 2 mid: Golden reward aura showcase orbiting behind/side of Hero
  {
    p: 0.42,
    azimuth: 2.58,
    radius: 5.45,
    height: 1.92,
    lookY: 0.96,
    screenOffsetX: 1.55,
    screenOffsetY: 0.02,
  },
  // Scene 3 entry (Boss Arena): Wide side-by-side duel framing along -Z
  {
    p: 0.5,
    azimuth: 3.12,
    radius: 6.45,
    height: 1.82,
    lookY: 0.65,
    screenOffsetX: 0.0,
    screenOffsetY: -0.58,
  },
  // Scene 3 climax: Dramatic 3/4 duel orbit during redemption sword cleave
  {
    p: 0.68,
    azimuth: 3.68,
    radius: 6.15,
    height: 1.72,
    lookY: 0.68,
    screenOffsetX: 0.0,
    screenOffsetY: -0.56,
  },
  // Scene 4 entry (Verified Certificate): Sweeping around to victorious side
  {
    p: 0.78,
    azimuth: 4.88,
    radius: 5.5,
    height: 1.78,
    lookY: 0.95,
    screenOffsetX: 1.52,
    screenOffsetY: 0.0,
  },
  // Scene 4 end: Completes exact 360° (0.28 + 2π) victorious front 3/4 portrait
  {
    p: 1.0,
    azimuth: 0.28 + Math.PI * 2,
    radius: 5.4,
    height: 1.74,
    lookY: 0.98,
    screenOffsetX: 1.52,
    screenOffsetY: 0.0,
  },
];

interface OrbitSample {
  azimuth: number;
  radius: number;
  height: number;
  lookY: number;
  screenOffsetX: number;
  screenOffsetY: number;
}

function sampleOrbitKeyframes(progress: number, out: OrbitSample): void {
  const p = clamp01(progress);
  for (let i = 0; i < ORBIT_KEYFRAMES.length - 1; i++) {
    const a = ORBIT_KEYFRAMES[i];
    const b = ORBIT_KEYFRAMES[i + 1];
    if (p <= b.p || i === ORBIT_KEYFRAMES.length - 2) {
      const span = Math.max(0.0001, b.p - a.p);
      const rawT = clamp01((p - a.p) / span);
      // Smoothstep easing for silky camera velocity across scene boundaries
      const t = rawT * rawT * (3 - 2 * rawT);
      out.azimuth = a.azimuth + (b.azimuth - a.azimuth) * t;
      out.radius = a.radius + (b.radius - a.radius) * t;
      out.height = a.height + (b.height - a.height) * t;
      out.lookY = a.lookY + (b.lookY - a.lookY) * t;
      out.screenOffsetX = a.screenOffsetX + (b.screenOffsetX - a.screenOffsetX) * t;
      out.screenOffsetY = a.screenOffsetY + (b.screenOffsetY - a.screenOffsetY) * t;
      return;
    }
  }
}

// ============================================================================
// 3. Sculpted Sunlit White-Marble & Gold Floating Pedestal (Zero Heavy Shaders)
// ============================================================================

interface ShowcasePedestalHandle {
  group: THREE.Group;
  runeRing: THREE.Mesh;
  runeRingMat: THREE.MeshBasicMaterial;
  rewardAuraGroup: THREE.Group;
  rewardAuraMat: THREE.MeshBasicMaterial;
}

function createMarbleShowcasePedestal(): ShowcasePedestalHandle {
  const group = new THREE.Group();
  group.name = 'DaylightMarbleShowcasePedestal';

  // Sleek sculpted white-marble floating disc (top surface cleanly at y = 0)
  const marbleProfile = [
    new THREE.Vector2(0.01, -0.34),
    new THREE.Vector2(0.58, -0.32),
    new THREE.Vector2(1.12, -0.22),
    new THREE.Vector2(1.58, -0.11),
    new THREE.Vector2(1.74, -0.045),
    new THREE.Vector2(1.72, 0.0),
    new THREE.Vector2(0.01, 0.0),
  ];
  const marbleGeo = new THREE.LatheGeometry(marbleProfile, 40);
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.24,
    metalness: 0.06,
  });
  const marbleBase = new THREE.Mesh(marbleGeo, marbleMat);
  group.add(marbleBase);

  // Subtle sunlit champagne-marble inner terrace ring
  const innerDiscMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.2,
    metalness: 0.08,
  });
  const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(1.36, 40), innerDiscMat);
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.004;
  group.add(innerDisc);

  // Brushed gold outer bezel rim
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.2,
    roughness: 0.24,
    metalness: 0.82,
  });
  const outerGoldRim = new THREE.Mesh(new THREE.TorusGeometry(1.73, 0.034, 12, 48), goldMat);
  outerGoldRim.rotation.x = Math.PI / 2;
  outerGoldRim.position.y = -0.018;
  group.add(outerGoldRim);

  // Subtle gold lower accent ring underneath the floating marble bevel
  const lowerGoldRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.022, 10, 40), goldMat);
  lowerGoldRim.rotation.x = Math.PI / 2;
  lowerGoldRim.position.y = -0.2;
  group.add(lowerGoldRim);

  // Glowing sky-blue rune ring inlaid on top of the sunlit marble disc
  const runeRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const runeRing = new THREE.Mesh(new THREE.RingGeometry(1.38, 1.5, 48), runeRingMat);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.008;
  group.add(runeRing);

  // Inner delicate rune ticks (8 crisp diamond compass markers)
  const markerGeo = new THREE.CircleGeometry(0.055, 4);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const marker = new THREE.Mesh(markerGeo, runeRingMat);
    marker.rotation.x = -Math.PI / 2;
    marker.rotation.z = angle;
    marker.position.set(Math.cos(angle) * 1.58, 0.01, Math.sin(angle) * 1.58);
    runeRing.add(marker);
  }

  // Scene 2 Golden Reward Aura (lightweight floating twin rings around Hero)
  const rewardAuraGroup = new THREE.Group();
  const rewardAuraMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloRingA = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.018, 8, 40), rewardAuraMat);
  haloRingA.rotation.x = Math.PI / 2 + 0.18;
  haloRingA.position.y = 0.92;
  rewardAuraGroup.add(haloRingA);

  const haloRingB = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.014, 8, 36), rewardAuraMat);
  haloRingB.rotation.x = Math.PI / 2 - 0.22;
  haloRingB.position.y = 1.42;
  rewardAuraGroup.add(haloRingB);

  rewardAuraGroup.visible = false;
  group.add(rewardAuraGroup);

  return {
    group,
    runeRing,
    runeRingMat,
    rewardAuraGroup,
    rewardAuraMat,
  };
}

// ============================================================================
// 4. Locked-60FPS Bright Daylight 360° Orbital 3D Showcase Component
// ============================================================================

export type SpotlightMode =
  | 'hero-right'
  | 'hero-rewards'
  | 'hero-center'
  | 'boss-duel'
  | 'hero-victory'
  | 'hidden';

export interface TrailerSpotlight3DProps {
  mode?: SpotlightMode;
  scrollProgress?: number;
  heroState?: HeroAnimationState;
  bossState?: BossAnimationState;
  bossKey?: BossCharacterKey;
  actionProgress?: number;
  timeScale?: number;
  accentHex?: string;
  isHeroDamaged?: boolean;
  isBossHit?: boolean;
  isProfessor?: boolean;
  interactiveOrbit?: boolean;
  prefersReducedMotion?: boolean;
  paused?: boolean;
  className?: string;
}

function disableShadowsRecursive(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    }
  });
}

export function TrailerSpotlight3D({
  mode = 'hero-right',
  scrollProgress = 0,
  heroState = 'idle',
  bossState = 'idle',
  bossKey = 'overlord',
  actionProgress = 0,
  timeScale = 1,
  accentHex = '#0284c7',
  isHeroDamaged = false,
  isBossHit = false,
  isProfessor = false,
  interactiveOrbit = true,
  prefersReducedMotion = false,
  paused = false,
  className = '',
}: TrailerSpotlight3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(() => isWebGLAvailable());

  // Live prop snapshot read inside the single persistent rAF loop (zero WebGL remounts!)
  const liveRef = useRef({
    mode,
    scrollProgress,
    heroState,
    bossState,
    actionProgress,
    timeScale,
    accentHex,
    isHeroDamaged,
    isBossHit,
    isProfessor,
    interactiveOrbit,
    prefersReducedMotion,
    paused,
  });

  liveRef.current = {
    mode,
    scrollProgress,
    heroState,
    bossState,
    actionProgress,
    timeScale,
    accentHex,
    isHeroDamaged,
    isBossHit,
    isProfessor,
    interactiveOrbit,
    prefersReducedMotion,
    paused,
  };

  // Sync rAF lifecycle & reduced-motion single-frame repaint when props change
  const syncLoopRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (syncLoopRef.current) {
      syncLoopRef.current();
    }
  }, [
    mode,
    scrollProgress,
    heroState,
    bossState,
    actionProgress,
    accentHex,
    isHeroDamaged,
    isBossHit,
    isProfessor,
    prefersReducedMotion,
    paused,
  ]);

  useEffect(() => {
    if (!webglReady) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    const scene = new THREE.Scene();

    try {
      renderer = createRenderer(canvas, true);
      // Locked 60fps budget: DPR <= 1.5, shadowMap OFF, transparent clear over bright sky CSS
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.shadowMap.enabled = false;
      renderer.setClearColor(0x000000, 0);
      renderer.toneMappingExposure = 1.24;
    } catch {
      setWebglReady(false);
      return;
    }

    // Cached PBR studio cubemap for vivid speculars with zero per-frame overhead
    applyStudioEnvironment(renderer, scene, {
      cachePerRenderer: true,
      intensity: 1.18,
    });

    const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 45);
    camera.position.set(0, 1.72, 5.55);
    camera.lookAt(0, 0.96, 0);

    // ---- Bright Daylight Sky Adventure Lighting (Zero Shadow Maps!) ----
    // Bright sky-blue zenith + soft emerald sunlit ground bounce
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x86efac, 1.85);
    scene.add(hemiLight);

    // Warm sunny directional key light
    const sunKeyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
    sunKeyLight.position.set(4.4, 8.4, 6.8);
    scene.add(sunKeyLight);

    // Cool daylight sky fill light so character fronts and sides stay vivid from all 360°
    const skyFillLight = new THREE.DirectionalLight(0x7dd3fc, 1.45);
    skyFillLight.position.set(-5.6, 4.8, 3.2);
    scene.add(skyFillLight);

    // Warm sunlit back rim light for crisp 360° silhouette separation against bright sky
    const rimAccent = new THREE.DirectionalLight(0xfde68a, 1.38);
    rimAccent.position.set(0.8, 4.4, -6.8);
    scene.add(rimAccent);

    // ---- Sculpted White-Marble & Gold Floating Showcase Pedestal ----
    const pedestal = createMarbleShowcasePedestal();
    disableShadowsRecursive(pedestal.group);
    scene.add(pedestal.group);

    // ---- Blue Champion Hero + Evil 3D Boss mounted cleanly on the pedestal ----
    const hero: HeroAvatar3DHandle = createHeroAvatar3D();
    disableShadowsRecursive(hero.group);
    scene.add(hero.group);

    const boss: BossModel3DHandle = createBossModel3D(bossKey);
    disableShadowsRecursive(boss.group);
    boss.group.visible = false;
    scene.add(boss.group);

    // Pre-allocated colors & sample object (zero per-frame GC allocations!)
    const targetAccent = new THREE.Color(0x0284c7);
    const hitCrimson = new THREE.Color(0xe11d48);
    const critEmerald = new THREE.Color(0x10b981);
    const daylightGroundStudent = new THREE.Color(0x86efac);
    const daylightGroundProfessor = new THREE.Color(0xc7d2fe);
    const orbitSample: OrbitSample = {
      azimuth: 0.28,
      radius: 5.55,
      height: 1.72,
      lookY: 0.96,
      screenOffsetX: 1.52,
      screenOffsetY: 0,
    };

    let aspect = 16 / 9;
    let isInView = true;
    let isTabVisible = typeof document === 'undefined' ? true : !document.hidden;
    let rafId = 0;
    let animTime = 0;
    let lastNow = performance.now();

    // Interactive horizontal pointer-drag 360° orbit state (zero React state re-renders!)
    let isDragging = false;
    let activePointerId: number | null = null;
    let lastPointerX = 0;
    let dragAzimuthTarget = 0;
    let dragAzimuthCurrent = 0;

    // Smooth camera & transform state
    let curAzimuth = 0.28;
    let curRadius = 5.55;
    let curHeight = 1.72;
    let curLookY = 0.96;
    let curOffsetX = 1.52;
    let curOffsetY = 0;

    let curPedestalScaleXZ = 1.0;
    let curHeroX = 0;
    let curHeroY = 0;
    let curHeroZ = 0;
    let curHeroRotY = 0;
    let curHeroScale = 1.02;

    let curBossX = -1.25;
    let curBossY = 0.72;
    let curBossScale = 0.86;
    let curRewardAuraOpacity = 0;

    const resize = () => {
      if (!renderer || !container) return;
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();

    const applyFrame = (dt: number) => {
      if (!renderer) return;
      const state = liveRef.current;
      if (state.mode === 'hidden' || state.paused) {
        return;
      }

      const clampedDt = Math.min(dt, 0.05);
      const scaledDt = clampedDt * (state.prefersReducedMotion ? 0 : state.timeScale);
      animTime += scaledDt;
      const damp = state.prefersReducedMotion ? 1 : 1 - Math.exp(-8.5 * clampedDt);
      const isCompact = aspect < 1.08;

      // Sample smooth 360° orbital camera keyframes from scrollProgress
      sampleOrbitKeyframes(state.scrollProgress, orbitSample);

      // Adapt framing cleanly on compact / portrait screens
      const targetOffsetX =
        state.mode === 'hero-center' || state.mode === 'boss-duel' || isCompact
          ? 0
          : orbitSample.screenOffsetX;
      const targetOffsetY = isCompact
        ? state.mode === 'boss-duel'
          ? -0.78
          : -0.72
        : orbitSample.screenOffsetY;
      const targetRadius = isCompact ? orbitSample.radius + 1.35 : orbitSample.radius;
      const targetHeight = isCompact ? orbitSample.height + 0.16 : orbitSample.height;
      const targetLookY = orbitSample.lookY;

      // Smoothly damp interactive drag offset & orbital parameters
      dragAzimuthCurrent += (dragAzimuthTarget - dragAzimuthCurrent) * damp;
      curAzimuth += (orbitSample.azimuth - curAzimuth) * damp;
      curRadius += (targetRadius - curRadius) * damp;
      curHeight += (targetHeight - curHeight) * damp;
      curLookY += (targetLookY - curLookY) * damp;
      curOffsetX += (targetOffsetX - curOffsetX) * damp;
      curOffsetY += (targetOffsetY - curOffsetY) * damp;

      const totalAzimuth = curAzimuth + dragAzimuthCurrent;
      const sinA = Math.sin(totalAzimuth);
      const cosA = Math.cos(totalAzimuth);

      // Camera local right vector in XZ plane is (cosA, 0, -sinA).
      // Shifting both camera & lookAt by (-curOffsetX * right) places the 360° pedestal
      // cleanly on the right (or center) at EVERY orbital angle with zero distortion!
      const shiftX = -curOffsetX * cosA;
      const shiftZ = curOffsetX * sinA;

      camera.position.set(
        sinA * curRadius + shiftX,
        curHeight - curOffsetY,
        cosA * curRadius + shiftZ
      );
      camera.lookAt(shiftX, curLookY - curOffsetY, shiftZ);

      // Character & pedestal choreography per scene mode
      const isBossDuel = state.mode === 'boss-duel';
      const isRewards = state.mode === 'hero-rewards';
      const showBoss = isBossDuel;

      const targetPedestalScaleXZ = isBossDuel ? 1.44 : 1.0;
      let tHeroX = 0;
      let tHeroY = 0;
      let tHeroZ = 0;
      let tHeroRotY = 0.12;
      let tHeroScale = isCompact ? 0.88 : 1.04;

      let tBossX = -1.24;
      let tBossY = 0.72;
      let tBossScale = isCompact ? 0.72 : 0.84;

      if (isBossDuel) {
        // At azimuth ~π (camera on -Z looking +Z), +X is screen-left (Hero) and -X is screen-right (Boss)
        const arc = Math.sin(clamp01(state.actionProgress) * Math.PI);
        const heroRecoil = state.heroState === 'hit' ? 0.34 * arc : 0;
        const heroDash = state.heroState === 'attack' ? -0.92 * arc : 0;
        const bossLunge = state.bossState === 'attack' ? 0.7 * arc : 0;
        const bossRecoil = state.bossState === 'hit' ? -0.32 * arc : 0;

        tHeroX = (isCompact ? 1.02 : 1.24) + heroRecoil + heroDash;
        tHeroY = 0;
        tHeroZ = 0.04;
        tHeroRotY = -Math.PI * 0.5;
        tHeroScale = isCompact ? 0.82 : 0.96;

        tBossX = (isCompact ? -1.04 : -1.26) + bossLunge + bossRecoil;
        tBossY = 0.74;
        tBossScale = isCompact ? 0.68 : 0.82;
      } else if (state.mode === 'hero-victory') {
        tHeroRotY = 0.18;
        tHeroScale = isCompact ? 0.9 : 1.08;
      } else if (isRewards) {
        tHeroRotY = 0.08;
        tHeroScale = isCompact ? 0.88 : 1.04;
      }

      // Smoothly damp pedestal & character transforms
      curPedestalScaleXZ += (targetPedestalScaleXZ - curPedestalScaleXZ) * damp;
      curHeroX += (tHeroX - curHeroX) * damp;
      curHeroY += (tHeroY - curHeroY) * damp;
      curHeroZ += (tHeroZ - curHeroZ) * damp;
      curHeroRotY += (tHeroRotY - curHeroRotY) * damp;
      curHeroScale += (tHeroScale - curHeroScale) * damp;

      curBossX += (tBossX - curBossX) * damp;
      curBossY += (tBossY - curBossY) * damp;
      curBossScale += (tBossScale - curBossScale) * damp;

      // Gentle buoyant float on the sunlit marble showcase pedestal
      const pedestalBob = state.prefersReducedMotion ? 0 : Math.sin(animTime * 1.45) * 0.032;
      pedestal.group.position.y = pedestalBob;
      pedestal.group.scale.set(curPedestalScaleXZ, 1, curPedestalScaleXZ);
      if (!state.prefersReducedMotion) {
        pedestal.runeRing.rotation.z = animTime * 0.24;
      }

      // Golden reward aura ring animation (Scene 2)
      const targetAuraOpacity = isRewards ? 0.72 : 0;
      curRewardAuraOpacity += (targetAuraOpacity - curRewardAuraOpacity) * damp;
      const showAura = curRewardAuraOpacity > 0.015;
      pedestal.rewardAuraGroup.visible = showAura;
      if (showAura) {
        pedestal.rewardAuraMat.opacity = curRewardAuraOpacity;
        pedestal.rewardAuraGroup.rotation.y = animTime * 0.9;
        pedestal.rewardAuraGroup.position.y = Math.sin(animTime * 2.2) * 0.06;
      }

      // Update Blue Champion Hero
      hero.group.visible = true;
      hero.group.position.set(curHeroX, curHeroY + pedestalBob, curHeroZ);
      hero.group.rotation.y =
        curHeroRotY +
        (!isBossDuel && !state.prefersReducedMotion ? Math.sin(animTime * 0.85) * 0.1 : 0);
      hero.group.scale.setScalar(curHeroScale);
      hero.update(animTime, state.heroState, state.actionProgress);

      // Update Evil 3D Boss (only active in Boss Arena duel)
      boss.group.visible = showBoss;
      if (showBoss) {
        boss.group.position.set(curBossX, curBossY + pedestalBob, -0.04);
        boss.group.rotation.y = Math.PI * 0.5;
        boss.group.scale.setScalar(curBossScale);
        boss.update(animTime, state.bossState, state.actionProgress);
      }

      // Daylight atmosphere tinting & combat flash feedback
      hemiLight.groundColor.lerp(
        state.isProfessor ? daylightGroundProfessor : daylightGroundStudent,
        0.12
      );
      targetAccent.set(state.accentHex || '#0284c7');
      if (state.isHeroDamaged) {
        pedestal.runeRingMat.color.lerp(hitCrimson, 0.38);
        rimAccent.color.lerp(hitCrimson, 0.35);
      } else if (state.isBossHit) {
        pedestal.runeRingMat.color.lerp(critEmerald, 0.38);
        rimAccent.color.lerp(critEmerald, 0.35);
      } else {
        pedestal.runeRingMat.color.lerp(targetAccent, 0.18);
        rimAccent.color.lerp(targetAccent, 0.08);
      }

      renderer.render(scene, camera);
    };

    const shouldRunLoop = () =>
      isInView &&
      isTabVisible &&
      !liveRef.current.prefersReducedMotion &&
      !liveRef.current.paused &&
      liveRef.current.mode !== 'hidden';

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!shouldRunLoop()) {
        return;
      }

      const dt = Math.max(0.001, (now - lastNow) / 1000);
      lastNow = now;
      applyFrame(dt);

      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      if (liveRef.current.prefersReducedMotion) {
        stopLoop();
        if (!liveRef.current.paused && liveRef.current.mode !== 'hidden') {
          applyFrame(0.016);
        }
        return;
      }
      if (shouldRunLoop()) {
        if (!rafId) {
          lastNow = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
    };

    syncLoopRef.current = syncLoop;

    // Interactive horizontal pointer-drag 360° orbit handlers
    const onPointerDown = (e: PointerEvent) => {
      if (!liveRef.current.interactiveOrbit) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDragging = true;
      activePointerId = e.pointerId;
      lastPointerX = e.clientX;
      if (typeof container.setPointerCapture === 'function') {
        try {
          container.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on synthetic events
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || activePointerId !== e.pointerId) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      dragAzimuthTarget -= dx * 0.0085;
      if (liveRef.current.prefersReducedMotion) {
        applyFrame(0.016);
      }
    };

    const endDrag = (e: PointerEvent) => {
      if (!isDragging || activePointerId !== e.pointerId) return;
      isDragging = false;
      activePointerId = null;
      if (typeof container.releasePointerCapture === 'function') {
        try {
          container.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release errors
        }
      }
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);

    // Pause rAF when scrolled offscreen
    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isInView = Boolean(entry?.isIntersecting);
          syncLoop();
        },
        { threshold: 0.02 }
      );
      intersectionObserver.observe(container);
    }

    // Pause rAF when tab is hidden
    const handleVisibility = () => {
      isTabVisible = !document.hidden;
      syncLoop();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Responsive sizing
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        resize();
        if (liveRef.current.prefersReducedMotion) {
          applyFrame(0.016);
        }
      });
      resizeObserver.observe(container);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }

    // Initial paint & loop start
    applyFrame(0.016);
    syncLoop();

    return () => {
      syncLoopRef.current = null;
      stopLoop();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', endDrag);
      container.removeEventListener('pointercancel', endDrag);
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      disposeScene(scene);
      if (renderer) {
        disposeStudioEnvironment(renderer);
        renderer.dispose();
      }
    };
  }, [webglReady, bossKey]);

  if (!webglReady) {
    return (
      <div
        ref={containerRef}
        data-testid="scroll-journey-fallback"
        aria-hidden="true"
        className={`pointer-events-none flex items-center justify-center ${className}`}
      >
        <div className="h-48 w-48 rounded-full bg-gradient-to-tr from-sky-300/45 via-amber-200/40 to-emerald-300/45 blur-2xl" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{ touchAction: 'pan-y' }}
      className={`relative h-full w-full select-none ${
        interactiveOrbit ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      } ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

// Backward-compatible alias for any external reference
export type ScrollJourneyCanvas3DProps = TrailerSpotlight3DProps;
export const ScrollJourneyCanvas3D = TrailerSpotlight3D;
