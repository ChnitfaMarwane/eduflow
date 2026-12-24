import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  GripVertical,
  Hand,
  Heart,
  Layers,
  Mic,
  Monitor,
  Radar,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Sparkles,
  Timer,
  Trophy,
  Users,
  Video,
  WifiOff,
  XCircle,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { LandingRole } from '../../data/landingCatalog';
import { BossCharacter, type BossAnimationState, type BossCharacterKey } from '../game/BossCharacter';
import { HeroFighter25D, type HeroFighterState, type HeroSpellType } from '../game/HeroFighter25D';
import { SkyArchipelagoBackdrop } from '../ui/SkyArchipelagoBackdrop';

interface BossFightSceneConfig {
  bossKey: BossCharacterKey;
  bossName: string;
  isFinal?: boolean;
  spell: HeroSpellType;
  spellLabel: string;
  outcome: 'correct' | 'wrong' | 'finish';
  question: string;
  options: { letter: string; label: string }[];
  selectedIdx: number;
  heroHpBefore: number;
  heroHpAfter: number;
  bossHpBefore: number;
  bossHpAfter: number;
  callout: string;
  banner: string;
}

type SceneKind =
  | 'skill-tree'
  | 'boss-fight'
  | 'rewards'
  | 'leaderboard'
  | 'student-live'
  | 'certificate'
  | 'prof-live-class'
  | 'prof-proctoring'
  | 'prof-course-studio'
  | 'prof-grading'
  | 'prof-certificates';

interface CameraScene {
  id: string;
  kind: SceneKind;
  headline: string;
  caption: string;
  enterRotateY: number;
  enterRotateX: number;
  exitRotateY: number;
  exitRotateX: number;
  bgShiftX: number;
  durationMs: number;
  bossFight?: BossFightSceneConfig;
}

const STUDENT_SCENES: CameraScene[] = [
  {
    id: 'skill-tree',
    kind: 'skill-tree',
    headline: 'Unlock Your Skill Path',
    caption: 'Every lesson lights up the next milestone on your visual course map.',
    enterRotateY: 0,
    enterRotateX: -26,
    exitRotateY: 48,
    exitRotateX: 6,
    bgShiftX: 0,
    durationMs: 3900,
  },
  {
    id: 'boss-correct',
    kind: 'boss-fight',
    headline: 'Answer Right To Strike',
    caption: 'Pick the right answer to send an elemental strike straight through the guardian.',
    enterRotateY: -54,
    enterRotateX: 6,
    exitRotateY: 52,
    exitRotateX: -6,
    bgShiftX: -75,
    durationMs: 4200,
    bossFight: {
      bossKey: 'sentinel',
      bossName: 'Iron Dreadnought',
      spell: 'electric',
      spellLabel: 'Lightning Surge',
      outcome: 'correct',
      question: 'Which approach guarantees deterministic state across distributed steps?',
      options: [
        { letter: 'A', label: 'Shared Mutable Cache' },
        { letter: 'B', label: 'Idempotent Transitions' },
        { letter: 'C', label: 'Unbounded Retries' },
        { letter: 'D', label: 'Manual Polling' },
      ],
      selectedIdx: 1,
      heroHpBefore: 100,
      heroHpAfter: 100,
      bossHpBefore: 100,
      bossHpAfter: 55,
      callout: 'DIRECT HIT · -45 HP',
      banner: 'Correct Answer · Direct Hit (+120 XP)',
    },
  },
  {
    id: 'boss-wrong',
    kind: 'boss-fight',
    headline: 'Miss & Face The Counter',
    caption: 'A wrong answer gets blocked by the boss—triggering a swift counter-attack.',
    enterRotateY: 54,
    enterRotateX: -8,
    exitRotateY: -54,
    exitRotateX: 8,
    bgShiftX: 65,
    durationMs: 4600,
    bossFight: {
      bossKey: 'dragon',
      bossName: 'Abyssal Frost Wyrm',
      spell: 'frost',
      spellLabel: 'Frost Lance',
      outcome: 'wrong',
      question: 'What happens to worst-case lookup when hash collisions are unhandled?',
      options: [
        { letter: 'A', label: 'Stays Constant Time' },
        { letter: 'B', label: 'Degrades To Linear' },
        { letter: 'C', label: 'Auto-Balances Tree' },
        { letter: 'D', label: 'Halves Memory Usage' },
      ],
      selectedIdx: 0,
      heroHpBefore: 100,
      heroHpAfter: 65,
      bossHpBefore: 100,
      bossHpAfter: 100,
      callout: 'BLOCKED · COUNTER -35 HP',
      banner: 'Wrong Answer · Boss Blocked & Countered (-35 HP)',
    },
  },
  {
    id: 'boss-finish',
    kind: 'boss-fight',
    headline: 'Shatter The Final Boss',
    caption: 'Ace the capstone question to break the final guardian and unlock mastery.',
    enterRotateY: -54,
    enterRotateX: 10,
    exitRotateY: 54,
    exitRotateX: -6,
    bgShiftX: -90,
    durationMs: 4400,
    bossFight: {
      bossKey: 'overlord',
      bossName: 'Citadel Overlord',
      isFinal: true,
      spell: 'flame',
      spellLabel: 'Inferno Blast',
      outcome: 'finish',
      question: 'Which architecture pattern isolates faults before cascading across services?',
      options: [
        { letter: 'A', label: 'Tight Synchronous Loops' },
        { letter: 'B', label: 'Global Shared Locks' },
        { letter: 'C', label: 'Circuit Breaker Pattern' },
        { letter: 'D', label: 'Infinite Queue Retries' },
      ],
      selectedIdx: 2,
      heroHpBefore: 65,
      heroHpAfter: 85,
      bossHpBefore: 35,
      bossHpAfter: 0,
      callout: 'CRITICAL HIT · BOSS DEFEATED!',
      banner: 'Final Boss Conquered · +400 XP & Mastery Unlocked',
    },
  },
  {
    id: 'rewards',
    kind: 'rewards',
    headline: 'Claim Daily Rewards',
    caption: 'Keep your study streak alive to open rolling chests and earn bonus coins.',
    enterRotateY: 54,
    enterRotateX: -6,
    exitRotateY: 16,
    exitRotateX: 28,
    bgShiftX: 85,
    durationMs: 3900,
  },
  {
    id: 'leaderboard',
    kind: 'leaderboard',
    headline: 'Overtake The Leaderboard',
    caption: 'Every boss victory rockets your XP up the live league rankings.',
    enterRotateY: -18,
    enterRotateX: -30,
    exitRotateY: 52,
    exitRotateX: 8,
    bgShiftX: 40,
    durationMs: 4300,
  },
  {
    id: 'student-live',
    kind: 'student-live',
    headline: 'Join Live Classes & Resilient Exams',
    caption: 'Attend interactive sessions and never lose exam progress if Wi-Fi drops.',
    enterRotateY: -52,
    enterRotateX: 8,
    exitRotateY: 52,
    exitRotateX: -8,
    bgShiftX: -45,
    durationMs: 4000,
  },
  {
    id: 'certificate',
    kind: 'certificate',
    headline: 'Earn Verified Diplomas',
    caption: 'Graduate with a signed, publicly verifiable academic certificate.',
    enterRotateY: 52,
    enterRotateX: -12,
    exitRotateY: 0,
    exitRotateX: 26,
    bgShiftX: 15,
    durationMs: 4500,
  },
];

const PROFESSOR_SCENES: CameraScene[] = [
  {
    id: 'prof-live-class',
    kind: 'prof-live-class',
    headline: 'Host Live Virtual Classes',
    caption: 'Run interactive Jitsi lectures with screen sharing and automatic attendance tracking.',
    enterRotateY: 0,
    enterRotateX: -24,
    exitRotateY: 48,
    exitRotateX: 6,
    bgShiftX: 0,
    durationMs: 4100,
  },
  {
    id: 'prof-proctoring',
    kind: 'prof-proctoring',
    headline: 'Monitor Proctored Exams Live',
    caption: 'Track fullscreen focus lock, similarity alerts, and live submissions in real time.',
    enterRotateY: -52,
    enterRotateX: 6,
    exitRotateY: 52,
    exitRotateX: -6,
    bgShiftX: -65,
    durationMs: 4200,
  },
  {
    id: 'prof-course-studio',
    kind: 'prof-course-studio',
    headline: 'Build Courses & Skill Trees',
    caption: 'Arrange modules, link prerequisites, and publish structured curricula in minutes.',
    enterRotateY: 52,
    enterRotateX: -8,
    exitRotateY: -52,
    exitRotateX: 8,
    bgShiftX: 65,
    durationMs: 4100,
  },
  {
    id: 'prof-grading',
    kind: 'prof-grading',
    headline: 'Grade Faster With Rubrics',
    caption: 'Score cohort responses consistently and export verified gradebooks in one click.',
    enterRotateY: -36,
    enterRotateX: -20,
    exitRotateY: 48,
    exitRotateX: 8,
    bgShiftX: 30,
    durationMs: 4200,
  },
  {
    id: 'prof-certificates',
    kind: 'prof-certificates',
    headline: 'Issue Verifiable Certificates',
    caption: 'Batch-issue signed PDF diplomas with instant public verification at /verify/:code.',
    enterRotateY: 52,
    enterRotateX: -12,
    exitRotateY: 0,
    exitRotateX: 26,
    bgShiftX: 15,
    durationMs: 4400,
  },
];

interface LeaderboardPlayer {
  id: string;
  name: string;
  xp: number;
  isYou: boolean;
}

const INITIAL_LEADERBOARD: LeaderboardPlayer[] = [
  { id: 'p1', name: 'S. El Mansouri', xp: 2380, isYou: false },
  { id: 'p2', name: 'Y. Benjelloun', xp: 2290, isYou: false },
  { id: 'you', name: 'You', xp: 2210, isYou: true },
];

const OVERTAKE_LEADERBOARD: LeaderboardPlayer[] = [
  { id: 'you', name: 'You', xp: 2460, isYou: true },
  { id: 'p1', name: 'S. El Mansouri', xp: 2380, isYou: false },
  { id: 'p2', name: 'Y. Benjelloun', xp: 2290, isYou: false },
];

function SpellProjectile({ spell }: { spell: HeroSpellType }) {
  if (spell === 'electric') {
    return (
      <svg viewBox="0 0 84 44" className="h-11 w-20 drop-shadow-[0_0_12px_rgba(254,240,138,0.95)]" aria-hidden="true">
        <polyline
          points="4,22 22,8 36,28 56,8 80,20"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="10"
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity="0.55"
        />
        <polyline
          points="4,22 22,8 36,28 56,8 80,20"
          fill="none"
          stroke="#FEF08A"
          strokeWidth="5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <polyline
          points="4,22 22,8 36,28 56,8 80,20"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (spell === 'flame') {
    return (
      <svg viewBox="0 0 80 44" className="h-11 w-20 drop-shadow-[0_0_16px_rgba(251,146,60,0.95)]" aria-hidden="true">
        <path d="M4,22 C20,4 46,4 76,22 C46,40 20,40 4,22 Z" fill="#EF4444" />
        <path d="M16,22 C28,10 48,10 68,22 C48,34 28,34 16,22 Z" fill="#FB923C" />
        <ellipse cx="46" cy="22" rx="14" ry="7" fill="#FEF9C3" />
      </svg>
    );
  }
  if (spell === 'frost') {
    return (
      <svg viewBox="0 0 76 40" className="h-10 w-20 drop-shadow-[0_0_12px_rgba(103,232,249,0.95)]" aria-hidden="true">
        <polygon points="4,20 34,6 72,20 34,34" fill="#67E8F9" stroke="#FFFFFF" strokeWidth="1.8" />
        <polygon points="22,20 38,12 62,20 38,28" fill="#E0F2FE" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 56 56" className="h-12 w-12 drop-shadow-[0_0_14px_rgba(196,181,253,0.95)]" aria-hidden="true">
      <polygon points="28,4 36,20 52,28 36,36 28,52 20,36 4,28 20,20" fill="#C4B5FD" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
}

export function GameTrailerSection({ role = 'student' }: { role?: LandingRole }) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const sectionRef = useRef<HTMLElement | null>(null);

  const [isInView, setIsInView] = useState(false);
  const [hasSettled, setHasSettled] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);

  // Per-scene live triggers
  const [sceneActionDone, setSceneActionDone] = useState(false);
  const [wrongDuelPhase, setWrongDuelPhase] = useState<'idle' | 'hero-fire' | 'boss-block' | 'boss-counter'>('idle');

  const isProfessor = role === 'professor';
  const scenes = isProfessor ? PROFESSOR_SCENES : STUDENT_SCENES;
  const signupPath = isProfessor ? '/signup?role=professor' : '/signup';
  const activeScene = scenes[sceneIdx % scenes.length] ?? scenes[0];

  useEffect(() => {
    setSceneIdx(0);
    setSceneActionDone(false);
  }, [role]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isInView) return;
    if (prefersReducedMotion) {
      setHasSettled(true);
      return;
    }
    const t = window.setTimeout(() => setHasSettled(true), 500);
    return () => window.clearTimeout(t);
  }, [isInView, prefersReducedMotion]);

  useEffect(() => {
    if (!isInView || !hasSettled || prefersReducedMotion) return;
    const t = window.setTimeout(() => {
      setSceneIdx((prev) => (prev + 1) % scenes.length);
    }, activeScene.durationMs);
    return () => window.clearTimeout(t);
  }, [isInView, hasSettled, prefersReducedMotion, sceneIdx, scenes.length, activeScene.durationMs]);

  useEffect(() => {
    setSceneActionDone(false);
    setWrongDuelPhase('idle');
    const delay =
      activeScene.kind === 'boss-fight'
        ? 1100
        : activeScene.kind === 'leaderboard'
          ? 1150
          : 920;
    const isWrongFight = activeScene.kind === 'boss-fight' && activeScene.bossFight?.outcome === 'wrong';
    const t = window.setTimeout(() => {
      setSceneActionDone(true);
      if (isWrongFight) {
        setWrongDuelPhase('hero-fire');
      }
    }, delay);
    let tBlock: number | undefined;
    let tCounter: number | undefined;
    if (isWrongFight) {
      tBlock = window.setTimeout(() => setWrongDuelPhase('boss-block'), delay + 360);
      tCounter = window.setTimeout(() => setWrongDuelPhase('boss-counter'), delay + 720);
    }
    return () => {
      window.clearTimeout(t);
      if (tBlock !== undefined) window.clearTimeout(tBlock);
      if (tCounter !== undefined) window.clearTimeout(tCounter);
    };
  }, [sceneIdx, activeScene.kind, activeScene.bossFight?.outcome, role]);

  const leaderboard = sceneActionDone ? OVERTAKE_LEADERBOARD : INITIAL_LEADERBOARD;
  const fight = activeScene.bossFight;

  let heroDuelState: HeroFighterState = 'idle';
  let bossDuelState: BossAnimationState = 'idle';
  if (fight && sceneActionDone) {
    if (fight.outcome === 'correct') {
      heroDuelState = 'attack';
      bossDuelState = 'hit';
    } else if (fight.outcome === 'wrong') {
      if (wrongDuelPhase === 'hero-fire') {
        heroDuelState = 'attack';
        bossDuelState = 'idle';
      } else if (wrongDuelPhase === 'boss-block') {
        heroDuelState = 'idle';
        bossDuelState = 'roar';
      } else if (wrongDuelPhase === 'boss-counter') {
        heroDuelState = 'hit';
        bossDuelState = 'attack';
      }
    } else {
      heroDuelState = 'attack';
      bossDuelState = 'defeat';
    }
  }

  return (
    <section
      id="journey-trailer"
      ref={sectionRef}
      aria-label={isProfessor ? 'EduFlow Professor Showcase' : 'EduFlow Showcase'}
      data-testid="landing-game-trailer"
      data-showcase-role={role}
      className="relative h-[160vh] w-full"
    >
      {/* Gentle Sticky Hold (~60vh runway) */}
      <div
        className={`sticky top-0 flex h-screen w-full flex-col justify-center overflow-hidden border-y-2 bg-gradient-to-b py-12 sm:py-14 ${
          isProfessor
            ? 'border-indigo-200/80 from-indigo-300 via-violet-100 to-sky-100'
            : 'border-sky-200/80 from-sky-300 via-sky-100 to-emerald-100'
        }`}
        style={{ perspective: '1400px' }}
      >
        <SkyArchipelagoBackdrop
          accent={role}
          variant="showcase"
          parallaxX={activeScene.bgShiftX}
        />

        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 sm:px-6 lg:px-8">
          {/* Dynamic Main Headline + Crisp 1-Line Caption */}
          <div className="mb-5 flex flex-col items-center text-center sm:mb-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${role}-${activeScene.id}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              >
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 drop-shadow-[0_2px_12px_rgba(255,255,255,0.9)] sm:text-5xl">
                  {activeScene.headline}
                </h2>
                <p className="mx-auto mt-1.5 max-w-xl text-xs font-bold text-slate-700 drop-shadow-[0_1px_6px_rgba(255,255,255,0.95)] sm:text-sm">
                  {activeScene.caption}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* True 3D 360° Camera-Shift Stage */}
          <div
            className="relative z-10 flex min-h-[420px] w-full items-center justify-center sm:min-h-[450px]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={`${role}-${activeScene.id}`}
                initial={
                  prefersReducedMotion
                    ? false
                    : {
                        opacity: 0,
                        rotateY: activeScene.enterRotateY,
                        rotateX: activeScene.enterRotateX,
                        z: -240,
                        scale: 0.86,
                      }
                }
                animate={{
                  opacity: 1,
                  rotateY: 0,
                  rotateX: 0,
                  z: 0,
                  scale: 1,
                }}
                exit={
                  prefersReducedMotion
                    ? undefined
                    : {
                        opacity: 0,
                        rotateY: activeScene.exitRotateY,
                        rotateX: activeScene.exitRotateX,
                        z: -260,
                        scale: 0.84,
                      }
                }
                transition={{
                  type: 'spring',
                  stiffness: 115,
                  damping: 18,
                  mass: 0.95,
                }}
                style={{ transformStyle: 'preserve-3d' }}
                className="flex w-full items-center justify-center"
              >
                {/* ================= STUDENT: COURSE SKILL PATH (Matches AdventureCourseMap) ================= */}
                {activeScene.kind === 'skill-tree' && (
                  <div
                    data-testid="trailer-scene-skill-tree"
                    className="w-full max-w-2xl overflow-hidden rounded-3xl border-2 border-indigo-300 bg-gradient-to-b from-indigo-50/95 via-sky-50/85 to-blue-50/95 shadow-xl backdrop-blur-md"
                  >
                    {/* Zone Header Banner */}
                    <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-500 via-blue-600 to-sky-600 px-5 py-3 text-white">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-xl bg-white/20 px-2.5 py-0.5 font-display text-[11px] font-bold backdrop-blur">
                          Zone 1
                        </span>
                        <h3 className="font-display text-sm font-extrabold sm:text-base">
                          Foundations &amp; Core Concepts
                        </h3>
                      </div>
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-[10px] font-bold">
                        {sceneActionDone ? '3 / 3 Ready' : '2 / 3 Done'}
                      </span>
                    </div>

                    {/* Winding S-Curve Stepping-Stone Trail */}
                    <div className="relative px-5 py-4 sm:px-7">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 400 300"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
                      >
                        <path
                          d="M 90 28 C 220 64, 290 104, 260 148 C 230 192, 130 218, 190 278"
                          fill="none"
                          stroke="#4F46E5"
                          strokeWidth="6"
                          strokeDasharray="10 8"
                          strokeLinecap="round"
                          className="ef-dash-flow"
                        />
                      </svg>

                      <div className="relative z-10 space-y-2.5">
                        {[
                          { num: 1, title: 'Core Principles', type: 'VIDEO', mins: 15, offset: '4%', done: true, milestone: false },
                          { num: 2, title: 'Guided Practice', type: 'PRACTICE', mins: 20, offset: '24%', done: true, milestone: false },
                          { num: 3, title: 'Applied Lab', type: 'QUIZ', mins: 15, offset: '14%', done: false, milestone: false },
                          { num: 4, title: 'Chapter Mastery Milestone', type: 'CAPSTONE', mins: 25, offset: '28%', done: false, milestone: true },
                        ].map((step) => {
                          const activeUnlocked = !step.done && !step.milestone && sceneActionDone;
                          return (
                            <div key={step.num} style={{ paddingLeft: step.offset }}>
                              <motion.div
                                animate={activeUnlocked ? { scale: [1, 1.03, 1], y: [0, -3, 0] } : undefined}
                                transition={{ duration: 0.45 }}
                                className={`flex max-w-md items-center gap-3 rounded-2xl border-2 border-b-4 px-3 py-2 shadow-sm transition-colors ${
                                  step.done
                                    ? 'border-emerald-500 bg-emerald-50/95'
                                    : step.milestone
                                      ? 'border-amber-300 bg-amber-50/95'
                                      : activeUnlocked
                                        ? 'border-sky-400 bg-white ring-2 ring-sky-200'
                                        : 'border-slate-300 bg-white/90'
                                }`}
                              >
                                <div
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-b-2 font-display text-xs font-extrabold text-white ${
                                    step.done
                                      ? 'border-emerald-700 bg-gradient-to-br from-emerald-400 to-emerald-600'
                                      : step.milestone
                                        ? 'border-amber-600 bg-gradient-to-br from-amber-400 to-orange-500'
                                        : activeUnlocked
                                          ? 'border-[#1899D6] bg-gradient-to-br from-sky-400 to-blue-600'
                                          : 'border-slate-800 bg-gradient-to-br from-slate-600 to-indigo-700'
                                  }`}
                                >
                                  {step.done ? (
                                    <CheckCircle2 className="h-5 w-5" />
                                  ) : step.milestone ? (
                                    <Trophy className="h-4 w-4" />
                                  ) : (
                                    step.num
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-display text-xs font-bold text-slate-900">
                                    {step.title}
                                  </p>
                                  <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-500">
                                    <span>{step.type}</span>
                                    <span className="inline-flex items-center gap-0.5">
                                      <Clock className="h-2.5 w-2.5" />
                                      {step.mins} min
                                    </span>
                                    {!step.done && (
                                      <span className="font-bold text-amber-600">
                                        {step.milestone ? '+150 XP' : '+50 XP'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <span
                                  className={`rounded-xl px-2.5 py-1 font-display text-[10px] font-bold ${
                                    step.done
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : step.milestone
                                        ? 'bg-amber-200 text-amber-950'
                                        : activeUnlocked
                                          ? 'bg-sky-500 text-white'
                                          : 'bg-sky-100 text-sky-900'
                                  }`}
                                >
                                  {step.done ? 'Completed' : step.milestone ? 'Next Goal' : 'Play'}
                                </span>
                              </motion.div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= STUDENT: BOSS FIGHT SCENES ================= */}
                {activeScene.kind === 'boss-fight' && fight && (
                  <div
                    data-testid={`trailer-scene-${activeScene.id}`}
                    className="w-full max-w-3xl space-y-3"
                  >
                    {/* HP Bars */}
                    <div className="grid grid-cols-2 gap-3.5">
                      <div className="rounded-2xl border-2 border-white/90 bg-white/92 px-3.5 py-2 shadow-sm backdrop-blur-sm">
                        <div className="flex items-center justify-between text-xs font-extrabold text-slate-900">
                          <span className="inline-flex items-center gap-1.5">
                            <Heart className="h-3.5 w-3.5 fill-emerald-500 text-emerald-500" />
                            Explorer
                          </span>
                          <span className="font-mono text-emerald-700">
                            {sceneActionDone ? fight.heroHpAfter : fight.heroHpBefore} HP
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#58CC02] to-[#1CB0F6] transition-[width] duration-300"
                            style={{
                              width: `${sceneActionDone ? fight.heroHpAfter : fight.heroHpBefore}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="rounded-2xl border-2 border-white/90 bg-white/92 px-3.5 py-2 shadow-sm backdrop-blur-sm">
                        <div className="flex items-center justify-between text-xs font-extrabold text-slate-900">
                          <span className="inline-flex items-center gap-1.5">
                            <Skull className="h-3.5 w-3.5 text-rose-600" />
                            {fight.bossName}
                          </span>
                          <span className="font-mono text-rose-700">
                            {sceneActionDone ? fight.bossHpAfter : fight.bossHpBefore} HP
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500 transition-[width] duration-300"
                            style={{
                              width: `${sceneActionDone ? fight.bossHpAfter : fight.bossHpBefore}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Sunlit Limestone Duel Platform with Unique Elemental Projectiles */}
                    <div className="relative flex h-36 items-end justify-between overflow-hidden rounded-3xl border-2 border-white/85 bg-white/45 px-8 pb-4 shadow-lg backdrop-blur-[2px] sm:h-40 sm:px-16">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-8 border-t-4 border-[#34D399] bg-[#FFFDF7]"
                      />

                      {/* Final Boss Supernova Flash on Finisher */}
                      <AnimatePresence>
                        {sceneActionDone && fight.outcome === 'finish' && (
                          <motion.div
                            key={`finisher-flash-${activeScene.id}`}
                            aria-hidden="true"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: [0, 0.72, 0.2, 0] }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.75, delay: 0.25, ease: 'easeOut' }}
                            className="pointer-events-none absolute inset-0 z-30 bg-gradient-to-r from-amber-100/80 via-white/95 to-yellow-100/80"
                          />
                        )}
                      </AnimatePresence>

                      {/* Hero ALWAYS fires spell first (on both right & wrong answers) */}
                      <AnimatePresence>
                        {sceneActionDone && (
                          <motion.div
                            key={`spell-${activeScene.id}`}
                            initial={{ left: '24%', opacity: 0, scale: 0.7 }}
                            animate={{
                              left: ['24%', '70%'],
                              opacity: [0.95, 1, 0],
                              scale: [0.85, 1.2, 1.35],
                            }}
                            transition={{ duration: 0.42, ease: 'easeOut' }}
                            className="pointer-events-none absolute top-[34%] z-30"
                          >
                            <SpellProjectile spell={fight.spell} />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* On wrong answer: Boss blocks hero spell, then fires sleek crimson/violet counter lance */}
                      <AnimatePresence>
                        {sceneActionDone && fight.outcome === 'wrong' && wrongDuelPhase === 'boss-block' && (
                          <motion.div
                            key={`boss-block-badge-${activeScene.id}`}
                            initial={{ opacity: 0, scale: 0.75 }}
                            animate={{ opacity: [0, 1, 1, 0], scale: [0.8, 1.08, 1, 0.95] }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.45 }}
                            className="pointer-events-none absolute right-[24%] top-[32%] z-30 flex items-center gap-1.5"
                          >
                            <svg viewBox="0 0 40 80" className="h-20 w-8 overflow-visible" aria-hidden="true">
                              <path d="M30 4 Q4 40 30 76" fill="none" stroke="#C084FC" strokeWidth="8" strokeLinecap="round" opacity="0.45" />
                              <path d="M30 4 Q4 40 30 76" fill="none" stroke="#F43F5E" strokeWidth="3.5" strokeLinecap="round" />
                              <path d="M30 10 Q10 40 30 70" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
                            </svg>
                            <span className="rounded-full bg-slate-950/85 px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-fuchsia-200 shadow">
                              BLOCKED
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <AnimatePresence>
                        {sceneActionDone && fight.outcome === 'wrong' && wrongDuelPhase === 'boss-counter' && (
                          <motion.div
                            key={`boss-counter-lance-${activeScene.id}`}
                            initial={{ right: '24%', opacity: 0 }}
                            animate={{ right: ['24%', '72%'], opacity: [0.95, 1, 0] }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.36, ease: 'easeIn' }}
                            className="pointer-events-none absolute top-[38%] z-30"
                          >
                            <svg
                              viewBox="0 0 84 32"
                              className="h-8 w-20 drop-shadow-[0_0_14px_rgba(244,63,94,0.9)]"
                              aria-hidden="true"
                            >
                              <polygon points="0,16 32,6 82,16 32,26" fill="#E11D48" />
                              <polygon points="8,16 34,10 72,16 34,22" fill="#A855F7" />
                              <polygon points="14,16 36,13 58,16 36,19" fill="#FFF1F2" />
                            </svg>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <AnimatePresence>
                        {sceneActionDone && (fight.outcome !== 'wrong' || wrongDuelPhase === 'boss-counter') && (
                          <motion.span
                            key={`callout-${activeScene.id}`}
                            initial={{ opacity: 0, y: 10, scale: 0.85 }}
                            animate={{ opacity: 1, y: -12, scale: 1.05 }}
                            exit={{ opacity: 0 }}
                            className={`absolute top-5 z-30 rounded-full px-3.5 py-1 font-mono text-xs font-black shadow-md ${
                              fight.outcome === 'wrong'
                                ? 'left-[18%] bg-rose-500 text-white'
                                : fight.outcome === 'finish'
                                  ? 'left-1/2 -translate-x-1/2 bg-amber-400 text-slate-950'
                                  : 'right-[18%] bg-[#1CB0F6] text-white'
                            }`}
                          >
                            {fight.callout}
                          </motion.span>
                        )}
                      </AnimatePresence>

                      <motion.div
                        animate={
                          prefersReducedMotion
                            ? { x: 0 }
                            : sceneActionDone && fight.outcome === 'wrong' && wrongDuelPhase === 'boss-counter'
                              ? { x: [0, -16, 0] }
                              : sceneActionDone
                                ? { x: [0, 14, 0] }
                                : { x: 0 }
                        }
                        transition={{ duration: 0.42 }}
                        className="relative z-20 h-32 w-32 sm:h-36 sm:w-36"
                      >
                        <HeroFighter25D
                          state={heroDuelState}
                          spell={fight.spell}
                          facing="right"
                          className="h-full w-full"
                        />
                      </motion.div>

                      <motion.div
                        animate={
                          prefersReducedMotion
                            ? { x: 0 }
                            : sceneActionDone && fight.outcome === 'wrong'
                              ? wrongDuelPhase === 'boss-block'
                                ? { x: [0, 4, 0], scale: [1, 1.04, 1] }
                                : wrongDuelPhase === 'boss-counter'
                                  ? { x: [0, 6, -16, 0], scale: [1, 1.06, 1.02, 1] }
                                  : { x: 0 }
                              : sceneActionDone
                                ? { x: [0, 16, -6, 0] }
                                : { x: 0 }
                        }
                        transition={{ duration: 0.48, ease: 'easeOut' }}
                        className="relative z-10 h-36 w-36 sm:h-40 sm:w-40"
                      >
                        <BossCharacter
                          themeKey={fight.bossKey}
                          isFinal={fight.isFinal}
                          state={bossDuelState}
                          facing="left"
                          className="h-full w-full"
                        />
                      </motion.div>
                    </div>

                    {/* Boss-Arena-Style Interactive Question Card */}
                    <div className="rounded-2xl border-2 border-white/95 bg-white/94 p-3.5 shadow-md backdrop-blur-md">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-sky-700">
                          <Timer className="h-3 w-3" />
                          Boss Question
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider ${
                            !sceneActionDone
                              ? 'bg-slate-100 text-slate-600'
                              : fight.outcome === 'wrong'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {!sceneActionDone ? (
                            'Answering...'
                          ) : fight.outcome === 'wrong' ? (
                            <>
                              <ShieldAlert className="h-3 w-3" />
                              {fight.banner}
                            </>
                          ) : (
                            <>
                              <Zap className="h-3 w-3 fill-emerald-600" />
                              {fight.banner}
                            </>
                          )}
                        </span>
                      </div>

                      <p className="mt-1.5 font-display text-xs font-extrabold text-slate-900 sm:text-sm">
                        {fight.question}
                      </p>

                      <div className="mt-2 flex flex-col gap-1.5">
                        {fight.options.map((opt, idx) => {
                          const isSelected = idx === fight.selectedIdx;
                          let cls = 'border-slate-200 bg-slate-50 text-slate-700';
                          if (sceneActionDone && isSelected && fight.outcome === 'wrong') {
                            cls = 'border-rose-400 bg-rose-50 text-rose-900';
                          } else if (sceneActionDone && isSelected) {
                            cls = 'border-emerald-400 bg-emerald-50 text-emerald-900';
                          } else if (isSelected) {
                            cls = 'border-sky-400 bg-sky-50 text-sky-900';
                          }
                          return (
                            <div
                              key={opt.letter}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 text-[11px] font-extrabold transition-colors ${cls}`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/80 font-mono text-[10px] font-black shadow-sm">
                                  {opt.letter}
                                </span>
                                <span className="truncate">{opt.label}</span>
                              </span>
                              {sceneActionDone && isSelected && fight.outcome === 'wrong' && (
                                <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                              )}
                              {sceneActionDone && isSelected && fight.outcome !== 'wrong' && (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= STUDENT: DAILY REWARDS ================= */}
                {activeScene.kind === 'rewards' && (
                  <div
                    data-testid="trailer-scene-rewards"
                    className="w-full max-w-2xl rounded-3xl border-2 border-white/90 bg-white/92 p-6 shadow-xl backdrop-blur-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <motion.div
                          animate={sceneActionDone ? { scale: [1, 1.22, 1], rotate: [0, -6, 6, 0] } : {}}
                          transition={{ duration: 0.55 }}
                          className="flex h-14 w-14 items-center justify-center rounded-2xl border-b-4 border-orange-600 bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md"
                        >
                          <Flame className="h-7 w-7 fill-white" />
                        </motion.div>
                        <div>
                          <p className="font-mono text-[10px] font-black uppercase tracking-wider text-orange-600">
                            Daily Streak
                          </p>
                          <p className="font-display text-3xl font-extrabold text-slate-900">
                            {sceneActionDone ? '15 Days' : '14 Days'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <AnimatePresence>
                          {sceneActionDone && (
                            <motion.span
                              initial={{ opacity: 0, scale: 0.85, x: 6 }}
                              animate={{ opacity: 1, scale: 1, x: 0 }}
                              exit={{ opacity: 0, scale: 0.85 }}
                              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                              className="rounded-full bg-amber-400 px-3 py-1 font-mono text-[11px] font-black text-slate-950 shadow-sm"
                            >
                              +85 XP · +35 Coins
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <span className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-amber-200 bg-amber-50 px-3.5 py-2 font-mono text-sm font-black text-amber-800">
                          <Coins className="h-4 w-4 text-amber-500" />
                          {sceneActionDone ? '415' : '380'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-6 grid grid-cols-7 gap-2">
                      {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                        const isToday = day === 4;
                        const isMega = day === 7;
                        const done = day < 4 || (isToday && sceneActionDone);
                        return (
                          <motion.div
                            key={day}
                            animate={isToday && sceneActionDone ? { y: [0, -8, 0], scale: [1, 1.1, 1] } : {}}
                            transition={{ duration: 0.45 }}
                            className={`flex flex-col items-center rounded-2xl border-2 py-3 text-center ${
                              isMega
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : done
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : isToday
                                    ? 'border-sky-400 bg-sky-50 text-sky-900'
                                    : 'border-slate-200 bg-slate-50 text-slate-400'
                            }`}
                          >
                            <span className="font-mono text-[10px] font-black">D{day}</span>
                            {isMega ? (
                              <Gift className="mt-1.5 h-5 w-5 text-amber-600" />
                            ) : done ? (
                              <Check className="mt-1.5 h-5 w-5 stroke-[3] text-emerald-600" />
                            ) : (
                              <Sparkles className="mt-1.5 h-5 w-5 text-sky-500" />
                            )}
                          </motion.div>
                        );
                      })}
                    </div>

                    <div className="mt-5 flex justify-end">
                      <motion.button
                        type="button"
                        onClick={() => setSceneActionDone(true)}
                        animate={sceneActionDone ? { scale: [1, 0.94, 1] } : { scale: 1 }}
                        transition={{ duration: 0.25 }}
                        className={`inline-flex items-center gap-2 rounded-2xl border-b-4 px-5 py-2.5 font-display text-xs font-extrabold text-white shadow-sm transition active:translate-y-0.5 ${
                          sceneActionDone
                            ? 'border-emerald-700 bg-emerald-500'
                            : 'border-[#46A302] bg-[#58CC02] hover:brightness-105'
                        }`}
                      >
                        {sceneActionDone ? (
                          <>
                            <Check className="h-4 w-4 stroke-[3]" />
                            Collected ✓
                          </>
                        ) : (
                          <>
                            <Gift className="h-4 w-4" />
                            Collect Reward
                          </>
                        )}
                      </motion.button>
                    </div>
                  </div>
                )}

                {/* ================= STUDENT: LEADERBOARD ================= */}
                {activeScene.kind === 'leaderboard' && (
                  <div
                    data-testid="trailer-scene-leaderboard"
                    className="w-full max-w-xl rounded-3xl border-2 border-white/90 bg-white/94 p-6 shadow-xl backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Trophy className="h-6 w-6 text-amber-500" />
                        <h3 className="font-display text-lg font-extrabold text-slate-900">
                          Gold League
                        </h3>
                      </div>
                      <AnimatePresence>
                        {sceneActionDone && (
                          <motion.span
                            initial={{ opacity: 0, scale: 0.7 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#58CC02] px-3 py-1 font-mono text-[11px] font-black text-white shadow"
                          >
                            <Zap className="h-3 w-3 fill-white" />
                            New #1 Leader!
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {leaderboard.map((player, rankIdx) => (
                        <motion.div
                          key={player.id}
                          layout
                          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                          className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 ${
                            player.isYou
                              ? 'border-sky-400 bg-sky-50 shadow-md'
                              : 'border-slate-100 bg-slate-50/90'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-xl font-mono text-xs font-black ${
                                rankIdx === 0
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-white text-slate-600 shadow-sm'
                              }`}
                            >
                              #{rankIdx + 1}
                            </span>
                            <span className="font-display text-sm font-extrabold text-slate-900">
                              {player.name}
                            </span>
                            {rankIdx === 0 && player.isYou && (
                              <motion.span
                                initial={{ scale: 0, rotate: -20 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{ type: 'spring', stiffness: 340, damping: 16 }}
                              >
                                <Crown className="h-4 w-4 text-amber-500" />
                              </motion.span>
                            )}
                          </div>
                          <span className="font-mono text-xs font-black text-slate-700">
                            {player.xp.toLocaleString()} XP
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ================= STUDENT: LIVE CLASS & OFFLINE EXAM ================= */}
                {activeScene.kind === 'student-live' && (
                  <div
                    data-testid="trailer-scene-student-live"
                    className="grid w-full max-w-4xl gap-4 sm:grid-cols-2"
                  >
                    <div className="rounded-3xl border-2 border-white/90 bg-white/92 p-5 shadow-xl backdrop-blur-md">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 font-mono text-[10px] font-black text-rose-700">
                          <Radio className="h-3 w-3 animate-pulse" />
                          LIVE CLASS
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-slate-600">
                          <Users className="h-3.5 w-3.5" /> {sceneActionDone ? '43' : '42'} Joined
                        </span>
                      </div>
                      <div className="mt-4 flex h-28 flex-col justify-between rounded-2xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 to-emerald-50 p-3.5">
                        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 shadow-sm">
                          <Hand className="h-3 w-3" /> {sceneActionDone ? 'Attendance Confirmed' : 'Joining Session...'}
                        </span>
                        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900">
                          <Video className="h-4 w-4 text-sky-600" />
                          Interactive Q&amp;A Session
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <ShieldCheck className="h-4 w-4" />
                        One-click join from your dashboard
                      </div>
                    </div>

                    <div className="rounded-3xl border-2 border-white/90 bg-white/92 p-5 shadow-xl backdrop-blur-md">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-0.5 font-mono text-[10px] font-black text-sky-800">
                          <ShieldCheck className="h-3 w-3" />
                          FOCUS EXAM ENGINE
                        </span>
                        <span className="rounded-lg bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          42:18
                        </span>
                      </div>
                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-800">
                          <span className="flex items-center gap-2">
                            <WifiOff className="h-4 w-4 text-sky-600" />
                            IndexedDB Offline Queue
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[9px] font-black text-emerald-800">
                            {sceneActionDone ? 'Synced ✓' : 'Queued'}
                          </span>
                        </div>
                        <motion.div
                          animate={sceneActionDone ? { scale: [1, 1.03, 1] } : undefined}
                          className="flex items-center justify-between rounded-2xl border-2 border-emerald-300 bg-emerald-50/90 px-3 py-2.5 text-xs font-extrabold text-emerald-950 shadow-sm"
                        >
                          <span className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            Answer Snapshot Saved
                          </span>
                          <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-mono text-[9px] font-black text-white">
                            Zero Data Loss
                          </span>
                        </motion.div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= PROFESSOR: LIVE VIRTUAL CLASS ================= */}
                {activeScene.kind === 'prof-live-class' && (
                  <div
                    data-testid="trailer-scene-prof-live-class"
                    className="grid w-full max-w-4xl gap-4 sm:grid-cols-2"
                  >
                    <div className="rounded-3xl border-2 border-white/90 bg-white/94 p-5 shadow-xl backdrop-blur-md">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 font-mono text-[10px] font-black text-rose-700">
                          <Radio className="h-3 w-3 animate-pulse" />
                          HOSTING LIVE HALL
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-slate-600">
                          <Users className="h-3.5 w-3.5" /> {sceneActionDone ? '48' : '44'} Students
                        </span>
                      </div>
                      <div className="mt-4 flex h-28 flex-col justify-between rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-violet-50 p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 shadow-sm">
                            <Mic className="h-3 w-3" /> Mic Live
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white shadow-sm">
                            <Monitor className="h-3 w-3" /> Screen Sharing
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900">
                          <Video className="h-4 w-4 text-indigo-600" />
                          Jitsi Integrated Virtual Classroom
                        </div>
                      </div>
                    </div>

                    <div className="rounded-3xl border-2 border-white/90 bg-white/94 p-5 shadow-xl backdrop-blur-md">
                      <p className="font-mono text-[10px] font-black uppercase tracking-wider text-indigo-700">
                        Automatic Attendance Roster
                      </p>
                      <div className="mt-3 space-y-2">
                        {[
                          { name: 'Amine Benali', status: 'Present · 09:00', ok: true },
                          { name: 'Salma El Mansouri', status: 'Present · 09:01', ok: true },
                          { name: 'Claire Moreau', status: sceneActionDone ? 'Joined · 09:03' : 'Connecting...', ok: sceneActionDone },
                        ].map((row) => (
                          <div
                            key={row.name}
                            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                          >
                            <span className="font-bold text-slate-800">{row.name}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                                row.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {row.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= PROFESSOR: PROCTORING RADAR ================= */}
                {activeScene.kind === 'prof-proctoring' && (
                  <div
                    data-testid="trailer-scene-prof-proctoring"
                    className="w-full max-w-3xl rounded-3xl border-2 border-white/90 bg-white/94 p-6 shadow-xl backdrop-blur-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                          <Radar className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-display text-base font-extrabold text-slate-900">
                            Live Proctoring Radar · Midterm Session
                          </h3>
                          <p className="text-[11px] font-semibold text-slate-500">
                            AES-GCM encrypted paper · Real-time focus telemetry
                          </p>
                        </div>
                      </div>
                      <span className="rounded-xl bg-indigo-700 px-3 py-1 font-mono text-xs font-bold text-white">
                        48 / 48 Connected
                      </span>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-3.5">
                        <p className="font-mono text-[10px] font-black uppercase text-emerald-700">Focus Integrity</p>
                        <p className="mt-1 font-display text-2xl font-extrabold text-emerald-900">100%</p>
                        <p className="text-[11px] font-semibold text-emerald-700">Fullscreen Locked</p>
                      </div>
                      <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50 p-3.5">
                        <p className="font-mono text-[10px] font-black uppercase text-indigo-700">Similarity Scan</p>
                        <p className="mt-1 font-display text-2xl font-extrabold text-indigo-900">
                          {sceneActionDone ? '0 Flags' : 'Scanning...'}
                        </p>
                        <p className="text-[11px] font-semibold text-indigo-700">Live pairwise check</p>
                      </div>
                      <div className="rounded-2xl border-2 border-violet-200 bg-violet-50 p-3.5">
                        <p className="font-mono text-[10px] font-black uppercase text-violet-700">Submissions</p>
                        <p className="mt-1 font-display text-2xl font-extrabold text-violet-900">
                          {sceneActionDone ? '42 / 48' : '36 / 48'}
                        </p>
                        <p className="text-[11px] font-semibold text-violet-700">Offline-safe queue</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= PROFESSOR: COURSE STUDIO ================= */}
                {activeScene.kind === 'prof-course-studio' && (
                  <div
                    data-testid="trailer-scene-prof-course-studio"
                    className="w-full max-w-3xl rounded-3xl border-2 border-white/90 bg-white/94 p-6 shadow-xl backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 font-mono text-[10px] font-black text-indigo-800">
                        <Layers className="h-3.5 w-3.5" />
                        COURSE STUDIO &amp; SKILL TREE
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 font-mono text-[10px] font-black ${
                          sceneActionDone
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {sceneActionDone ? 'Published ✓' : 'Draft'}
                      </span>
                    </div>

                    <div className="mt-5 space-y-2.5">
                      {[
                        { label: 'Module 1 · Foundations', meta: '6 Lessons · Unlocked', delay: 0 },
                        { label: 'Module 2 · Applied Labs', meta: 'Prereq: Module 1', delay: 0.08 },
                      ].map((mod) => (
                        <div
                          key={mod.label}
                          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-800"
                        >
                          <span className="flex items-center gap-2">
                            <GripVertical className="h-4 w-4 text-slate-400" />
                            {mod.label}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">{mod.meta}</span>
                        </div>
                      ))}

                      <motion.div
                        animate={
                          sceneActionDone
                            ? { opacity: 1, y: 0, scale: 1 }
                            : { opacity: 0.5, y: 10, scale: 0.97 }
                        }
                        transition={{ type: 'spring', stiffness: 250, damping: 20 }}
                        className="flex items-center justify-between rounded-2xl border-2 border-indigo-400 bg-indigo-50 px-4 py-3 text-xs font-extrabold text-indigo-950 shadow-sm"
                      >
                        <span className="flex items-center gap-2">
                          <GripVertical className="h-4 w-4 text-indigo-500" />
                          Proctored Final Exam · Rubric Linked
                        </span>
                        <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 font-mono text-[10px] font-black text-white">
                          {sceneActionDone ? 'Live ✓' : 'Linking...'}
                        </span>
                      </motion.div>
                    </div>
                  </div>
                )}

                {/* ================= PROFESSOR: RUBRIC GRADING ================= */}
                {activeScene.kind === 'prof-grading' && (
                  <div
                    data-testid="trailer-scene-prof-grading"
                    className="w-full max-w-3xl rounded-3xl border-2 border-white/90 bg-white/94 p-6 shadow-xl backdrop-blur-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                          <ClipboardCheck className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-display text-base font-extrabold text-slate-900">
                            Rubric Grading &amp; Cohort Analytics
                          </h3>
                          <p className="text-[11px] font-semibold text-slate-500">
                            Weighted criteria · Double-check &amp; rectification audit trail
                          </p>
                        </div>
                      </div>
                      <span className="rounded-xl bg-emerald-600 px-3 py-1 font-mono text-xs font-bold text-white">
                        {sceneActionDone ? '48 / 48 Graded' : '39 / 48 Graded'}
                      </span>
                    </div>

                    <div className="mt-5 space-y-2.5">
                      {[
                        { label: 'Concept Accuracy', weight: '40%', pct: sceneActionDone ? 94 : 78 },
                        { label: 'Problem Solving & Structure', weight: '35%', pct: sceneActionDone ? 88 : 66 },
                        { label: 'Written Clarity', weight: '25%', pct: sceneActionDone ? 96 : 80 },
                      ].map((row) => (
                        <div key={row.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                            <span>{row.label}</span>
                            <span className="font-mono text-indigo-700">{row.weight}</span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <motion.div
                              animate={{ width: `${row.pct}%` }}
                              transition={{ duration: 0.6, ease: 'easeOut' }}
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ================= SHARED: FORMAL CERTIFICATE ================= */}
                {(activeScene.kind === 'certificate' || activeScene.kind === 'prof-certificates') && (
                  <div
                    data-testid="trailer-scene-certificate"
                    className="flex w-full flex-col items-center justify-center gap-4"
                  >
                    <div
                      data-testid="trailer-verified-certificate"
                      className="relative w-full max-w-xl overflow-hidden rounded-md border-[3px] border-[#1B365D] bg-[#FDFBF7] p-3 text-[#1B2A4A] shadow-[0_18px_44px_rgba(15,23,42,0.18)]"
                    >
                      <div className="relative border-2 border-[#C59B27]/85 px-5 py-4 sm:px-8 sm:py-5">
                        <div className="text-center">
                          <p className="font-serif text-[9px] font-bold uppercase tracking-[0.32em] text-[#1B365D]/80">
                            EduFlow Academic Registry
                          </p>
                          <h3 className="mt-1 font-serif text-xl font-bold tracking-[0.06em] text-[#142744] sm:text-2xl">
                            CERTIFICATE OF MASTERY
                          </h3>
                          <div className="mx-auto mt-1.5 flex items-center justify-center gap-2">
                            <span className="h-[1px] w-14 bg-gradient-to-r from-transparent to-[#C59B27]" />
                            <span className="h-1.5 w-1.5 rotate-45 bg-[#C59B27]" />
                            <span className="h-[1px] w-14 bg-gradient-to-l from-transparent to-[#C59B27]" />
                          </div>
                        </div>

                        <div className="mt-3 text-center">
                          <p className="font-serif text-xs italic text-slate-600">
                            {isProfessor ? 'Batch cohort credential ready for' : 'This is to certify that'}
                          </p>
                          <p className="mx-auto mt-1 inline-block border-b border-[#C59B27]/75 px-8 pb-0.5 font-serif text-xl font-semibold italic text-[#142744]">
                            {isProfessor ? '48 Graduating Learners' : 'Honored Scholar'}
                          </p>
                          <p className="mx-auto mt-2 max-w-md font-serif text-xs text-slate-600">
                            has fulfilled all required coursework and passed the proctored capstone evaluation with verified distinction.
                          </p>
                        </div>

                        <div className="mt-4 grid grid-cols-3 items-end gap-2 border-t border-[#C59B27]/35 pt-3">
                          <div className="text-center">
                            <svg
                              viewBox="0 0 120 28"
                              className="mx-auto h-5 w-24 text-[#1B365D]"
                              fill="none"
                            >
                              <path
                                d="M8 21C18 8 24 6 28 17C31 24 40 7 49 14C55 19 63 10 73 15C83 20 94 11 112 14"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                            </svg>
                            <div className="mx-auto h-[1px] w-24 bg-[#1B365D]/40" />
                            <p className="mt-1 font-serif text-[8px] font-bold uppercase tracking-widest text-[#1B365D]">
                              Academic Director
                            </p>
                          </div>

                          <div className="flex flex-col items-center">
                            <motion.div
                              animate={
                                sceneActionDone
                                  ? { scale: [1.5, 0.92, 1], opacity: 1 }
                                  : { scale: 0.9, opacity: 0.7 }
                              }
                              transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#A67C18] bg-gradient-to-br from-[#F7E08B] via-[#D4A42B] to-[#9E7214] shadow-md"
                            >
                              <Award className="h-5 w-5 text-[#1B2A4A]" />
                            </motion.div>
                            <span className="mt-1 font-mono text-[8px] font-bold uppercase tracking-wider text-[#8C6512]">
                              Official Seal
                            </span>
                          </div>

                          <div className="text-center">
                            <p className="font-mono text-[9px] font-bold text-[#1B365D]">
                              EF-2026-VERIFIED
                            </p>
                            <div className="mx-auto mt-1 h-[1px] w-24 bg-[#1B365D]/40" />
                            <p className="mt-1 inline-flex items-center gap-1 font-mono text-[8px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-2.5 w-2.5 text-emerald-700" />
                              /verify/:code
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <Link
                      to={signupPath}
                      className={`inline-flex items-center gap-2 rounded-2xl border-b-4 px-6 py-2.5 font-display text-sm font-extrabold text-white shadow-md transition hover:brightness-105 ${
                        isProfessor
                          ? 'border-[#5B21B6] bg-[#7C3AED]'
                          : 'border-[#46A302] bg-[#58CC02]'
                      }`}
                    >
                      <span>{isProfessor ? 'Launch Your Cohort' : 'Start Learning Free'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
