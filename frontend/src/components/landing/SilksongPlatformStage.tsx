import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { memo, useId } from 'react';
import { BossCharacter, type BossAnimationState } from '../game/BossCharacter';
import { HeroFighter25D, type HeroFighterState } from '../game/HeroFighter25D';
import { SilksongFxCanvas, type SilksongBurst } from '../game/SilksongFxCanvas';
import { AnimatedBackdrop } from '../ui/AnimatedBackdrop';

export type StageCombatPhase =
  | 'explore'
  | 'windup'
  | 'boss-strike'
  | 'hero-slash'
  | 'victory';

export interface SilksongPlatformStageProps {
  /** Normalized showcase progress [0..1] driving the panoramic camera glide */
  progress: number;
  /** Active station index 0..4 */
  stationIndex: number;
  /** Combat choreography phase during the Boss Arena station */
  combatPhase: StageCombatPhase;
  /** Role-tinted daylight sky accent */
  isProfessor: boolean;
  /** Real-time SilksongFxCanvas combat/victory burst trigger */
  fxBurst?: SilksongBurst | null;
}

/**
 * EduFlow 2.5D Daylight Adventure panoramic stage matching the exact
 * sky-blue, fluffy-cloud, rolling-emerald-hills aesthetic of the landing Hero.
 *
 * - Smooth panoramic 2.5D parallax hills & tactile stone-and-grass platforms across 5 stations
 * - Unified shared 2.5D Blue Champion (`HeroFighter25D`) & 2.5D Boss (`BossCharacter`) — zero WebGL context glitches
 * - Bright daylight god-rays, floating motes, and crisp combat slash bursts via `SilksongFxCanvas`
 */
export const SilksongPlatformStage = memo(function SilksongPlatformStage({
  progress,
  stationIndex,
  combatPhase,
  isProfessor,
  fxBurst = null,
}: SilksongPlatformStageProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const isBossStation = stationIndex === 1;
  const isRewardsStation = stationIndex === 2;
  const isLiveStudioStation = stationIndex === 3;
  const isVictoryStation = stationIndex === 4;

  // Panoramic parallax shifts for the 2.5D rolling daylight hills & platforms
  const backHillShift = prefersReducedMotion ? 0 : -progress * 110;
  const midHillShift = prefersReducedMotion ? 0 : -progress * 210;
  const forePlatformShift = prefersReducedMotion ? 0 : -progress * 320;

  // Subtle camera impact shake on boss cleave or hero critical slash
  const stageShakeX =
    prefersReducedMotion || !isBossStation
      ? 0
      : combatPhase === 'boss-strike'
        ? -5
        : combatPhase === 'hero-slash'
          ? 5
          : 0;
  const stageShakeY =
    prefersReducedMotion || !isBossStation
      ? 0
      : combatPhase === 'boss-strike'
        ? 3
        : combatPhase === 'hero-slash'
          ? -2
          : 0;

  // Map station + combatPhase cleanly to shared HeroFighter25D & BossCharacter states
  const heroState: HeroFighterState = isBossStation
    ? combatPhase === 'boss-strike'
      ? 'hit'
      : combatPhase === 'hero-slash'
        ? 'attack'
        : combatPhase === 'victory'
          ? 'victory'
          : 'windup'
    : isRewardsStation
      ? 'jump'
      : isVictoryStation
        ? 'victory'
        : isLiveStudioStation
          ? 'idle'
          : 'run';

  const bossState: BossAnimationState =
    combatPhase === 'boss-strike'
      ? 'attack'
      : combatPhase === 'hero-slash'
        ? 'hit'
        : combatPhase === 'victory'
          ? 'defeat'
          : 'roar';

  // Choreographed horizontal lunge/parry displacements during Station 02 Boss Arena duel
  const heroDuelX = prefersReducedMotion
    ? 0
    : combatPhase === 'hero-slash'
      ? 52
      : combatPhase === 'boss-strike'
        ? -14
        : combatPhase === 'victory'
          ? 16
          : 0;
  const heroDuelY = prefersReducedMotion ? 0 : combatPhase === 'hero-slash' ? -8 : 0;

  const bossDuelX = prefersReducedMotion
    ? 0
    : combatPhase === 'boss-strike'
      ? -44
      : combatPhase === 'hero-slash'
        ? 18
        : combatPhase === 'victory'
          ? 12
          : 0;

  const hillFar = isProfessor ? '#C7D2FE' : '#BBF7D0';
  const hillNear = isProfessor ? '#A5B4FC' : '#86EFAC';
  const hillDeep = isProfessor ? '#818CF8' : '#4ADE80';
  const ledgeGrass = isProfessor ? '#6366F1' : '#58CC02';
  const ledgeStone = isProfessor ? '#E0E7FF' : '#F1F5F9';
  const ledgeBorder = isProfessor ? '#A5B4FC' : '#CBD5E1';

  return (
    <motion.div
      aria-hidden="true"
      animate={{ x: stageShakeX, y: stageShakeY }}
      transition={{ type: 'spring', stiffness: 460, damping: 24 }}
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none bg-gradient-to-b transition-colors duration-500 ${
        isProfessor
          ? 'from-indigo-300 via-violet-200 to-sky-100'
          : 'from-sky-300 via-sky-200 to-emerald-100'
      }`}
    >
      {/* LAYER 0: Exact EduFlow Hero Daylight Sky — Drifting Fluffy Clouds & Sparkles */}
      <AnimatedBackdrop variant="login" accent={isProfessor ? 'professor' : 'student'} />

      {/* Warm Sunlit Glow Orb matching Hero */}
      <div
        className="ef-orb-drift-a absolute left-12 top-16 h-36 w-36 rounded-full bg-amber-200/85 blur-2xl"
        style={{
          transform: `translate3d(${backHillShift * 0.35}px, 0, 0)`,
        }}
      />

      {/* LAYER 1: Distant Rolling Daylight Adventure Hills (2.5D Parallax) */}
      <svg
        viewBox="0 0 1800 340"
        preserveAspectRatio="none"
        className="absolute bottom-24 left-0 h-56 w-[135%] opacity-80 will-change-transform sm:h-64"
        style={{ transform: `translate3d(${backHillShift}px, 0, 0)` }}
      >
        <path
          fill={hillFar}
          d="M0,210 C180,120 340,120 520,190 C700,260 880,105 1080,165 C1280,225 1480,115 1660,175 L1800,210 L1800,340 L0,340 Z"
        />
      </svg>

      {/* LAYER 2: Midground Lush Rolling Hills */}
      <svg
        viewBox="0 0 2000 320"
        preserveAspectRatio="none"
        className="absolute bottom-14 left-0 h-48 w-[145%] opacity-90 will-change-transform sm:h-56"
        style={{ transform: `translate3d(${midHillShift}px, 0, 0)` }}
      >
        <path
          fill={hillNear}
          d="M0,225 C160,165 320,255 500,195 C680,135 860,235 1060,180 C1260,125 1440,225 1640,175 C1800,135 1910,170 2000,195 L2000,320 L0,320 Z"
        />
        <path
          fill={hillDeep}
          opacity="0.32"
          d="M0,265 C220,215 440,275 680,235 C920,195 1160,270 1420,225 C1660,185 1840,230 2000,245 L2000,320 L0,320 Z"
        />
      </svg>

      {/* LAYER 3: Foreground 2.5D Carved Stone-and-Grass Adventure Platforms */}
      <svg
        viewBox="0 0 2200 180"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-28 w-[155%] will-change-transform sm:h-32"
        style={{ transform: `translate3d(${forePlatformShift}px, 0, 0)` }}
      >
        {/* Tactile 2.5D stone plateau */}
        <path
          d="M0,74 L320,74 L365,94 L660,94 L705,64 L1120,64 L1170,90 L1490,90 L1535,68 L1940,68 L1990,88 L2200,88 L2200,180 L0,180 Z"
          fill={ledgeStone}
          stroke={ledgeBorder}
          strokeWidth="3"
        />
        {/* Vibrant grass top cap matching EduFlow's daylight green/indigo */}
        <path
          d="M0,74 L320,74 L365,94 L660,94 L705,64 L1120,64 L1170,90 L1490,90 L1535,68 L1940,68 L1990,88 L2200,88"
          fill="none"
          stroke={ledgeGrass}
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* LAYER 4: Unified 2.5D Blue Champion Hero & Boss Character Stage on the Right Plateau */}
      <div className="absolute bottom-[46px] right-0 z-10 flex h-[340px] w-full items-end justify-center opacity-25 transition-opacity duration-300 sm:bottom-[54px] sm:h-[380px] sm:opacity-40 lg:right-[2%] lg:w-[46%] lg:opacity-100">
        {isBossStation ? (
          <div className="relative flex h-full w-full max-w-[540px] items-end justify-between px-4 sm:px-6">
            {/* Slow-Mo Mastery Focus Ring during windup */}
            {combatPhase === 'windup' && !prefersReducedMotion && (
              <motion.div
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: [0.35, 0.75, 0.35], scale: [0.95, 1.05, 0.95] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute left-1/2 top-[42%] h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-sky-400/80 bg-sky-200/20 shadow-[0_0_28px_rgba(56,189,248,0.35)]"
              />
            )}

            {/* Left Fighter: Shared 2.5D Blue Champion Hero */}
            <motion.div
              animate={{ x: heroDuelX, y: heroDuelY }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="relative z-20 h-[228px] w-[214px] shrink-0 sm:h-[262px] sm:w-[246px]"
            >
              <HeroFighter25D
                state={heroState}
                facing="right"
                className="h-full w-full drop-shadow-[0_12px_20px_rgba(15,23,42,0.2)]"
              />

              <AnimatePresence>
                {combatPhase === 'boss-strike' && (
                  <motion.span
                    key="stage-hero-dmg"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.85 }}
                    animate={{ opacity: 1, y: -10, scale: 1 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.28 }}
                    className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-rose-200 bg-rose-600 px-2.5 py-0.5 font-mono text-[11px] font-black text-white shadow-md"
                  >
                    -35 HP
                  </motion.span>
                )}
                {combatPhase === 'victory' && (
                  <motion.span
                    key="stage-hero-win"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.85 }}
                    animate={{ opacity: 1, y: -12, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200 bg-gradient-to-r from-emerald-500 to-amber-500 px-3 py-0.5 font-mono text-[11px] font-black text-white shadow-md"
                  >
                    +250 XP
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Crescent Sword Wave across the duel gap on Redemption Correct Answer */}
            <AnimatePresence>
              {combatPhase === 'hero-slash' && (
                <motion.svg
                  key="stage-crescent-wave"
                  viewBox="0 0 120 120"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0.9 }
                      : { opacity: 0, x: -34, scale: 0.78, rotate: -14 }
                  }
                  animate={{ opacity: [0, 1, 0.85, 0], x: 38, scale: 1.12, rotate: 12 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.62, ease: 'easeOut' }}
                  className="pointer-events-none absolute bottom-[26%] left-[38%] z-30 h-28 w-28 drop-shadow-[0_0_16px_rgba(56,189,248,0.9)]"
                >
                  <defs>
                    <linearGradient id={`${uid}-wave`} x1="0" y1="1" x2="1" y2="0">
                      <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.15" />
                      <stop offset="52%" stopColor="#FDE047" />
                      <stop offset="100%" stopColor="#FFFFFF" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M18 104 Q78 82 102 14 Q90 74 18 104 Z"
                    fill={`url(#${uid}-wave)`}
                  />
                  <path
                    d="M32 100 Q78 84 96 32"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </motion.svg>
              )}
            </AnimatePresence>

            {/* Right Fighter: Shared 2.5D Citadel Overlord Boss */}
            <motion.div
              animate={{ x: bossDuelX }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              className="relative z-10 h-[232px] w-[232px] shrink-0 sm:h-[268px] sm:w-[268px]"
            >
              {/* Atmospheric contrast halo behind Boss on bright daylight sky */}
              <div
                className="pointer-events-none absolute inset-[8%] rounded-full blur-xl"
                style={{
                  background:
                    'radial-gradient(circle at 50% 54%, rgba(15,23,42,0.42) 0%, rgba(244,63,94,0.28) 48%, transparent 74%)',
                }}
              />
              <BossCharacter
                themeKey="citadel"
                isFinal
                state={bossState}
                facing="left"
                className="relative z-10 h-full w-full drop-shadow-[0_14px_24px_rgba(15,23,42,0.28)]"
              />

              <AnimatePresence>
                {combatPhase === 'hero-slash' && (
                  <motion.span
                    key="stage-boss-crit"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.85 }}
                    animate={{ opacity: 1, y: -12, scale: 1 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.28 }}
                    className="absolute -top-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-0.5 font-mono text-[11px] font-black text-slate-950 shadow-md"
                  >
                    CRIT 3× · -78 HP
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        ) : (
          /* Stations 01, 03, 04, 05: Solo Sunlit Blue Champion Hero on the Right Plateau */
          <motion.div
            key={`hero-solo-${stationIndex}`}
            initial={prefersReducedMotion ? false : { opacity: 0.85, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="relative flex h-[268px] w-[252px] items-end justify-center sm:h-[312px] sm:w-[292px]"
          >
            {/* Warm golden-sky spotlight aura behind Hero on Rewards & Certification stations */}
            {(isRewardsStation || isVictoryStation) && (
              <div
                className="pointer-events-none absolute inset-[6%] rounded-full blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(253,224,71,0.52) 0%, rgba(56,189,248,0.24) 52%, transparent 76%)',
                }}
              />
            )}
            <HeroFighter25D
              state={heroState}
              facing="right"
              className="relative z-10 h-full w-full drop-shadow-[0_14px_24px_rgba(15,23,42,0.18)]"
            />
          </motion.div>
        )}
      </div>

      {/* LAYER 5: Real-Time Daylight Sunbeams, Sparkles & Combat Slash Bursts */}
      <SilksongFxCanvas
        burst={fxBurst}
        theme={isProfessor ? 'professor' : 'daylight'}
        intensity={isBossStation ? 'battle' : 'subtle'}
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      />
    </motion.div>
  );
});
