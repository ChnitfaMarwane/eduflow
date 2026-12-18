import { AnimatePresence, MotionConfig, motion, useAnimationControls } from 'framer-motion';
import { CheckCircle2, FlaskConical, Volume2, VolumeX, XCircle } from 'lucide-react';
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BossBattleStart } from '../../types/gamification';

// ============================================================================
// Public types
// ============================================================================

/** One combat beat played by the stage. A new `id` replays the animation. */
export interface BattleFx {
  id: number;
  type: 'heroStrike' | 'bossStrike' | 'potion';
  /** Damage dealt to the target (boss for heroStrike, hero for bossStrike). */
  damage?: number;
  /** Ambush critical hit (x2). */
  critical?: boolean;
  /** HP restored to the hero (combo heal or potion). */
  heal?: number;
}

export type BattleOutcome = 'victory' | 'defeat' | null;

export type PotionState = 'ready' | 'used' | 'disabled';

interface BattleStageProps {
  battle: BossBattleStart;
  isGameSkin: boolean;
  heroHp: number;
  heroMaxHp?: number;
  bossHp: number;
  combo: number;
  fx: BattleFx | null;
  outcome: BattleOutcome;
  stepIndex: number;
  totalSteps: number;
  isAmbushStep: boolean;
  potionState?: PotionState;
  potionHeal?: number;
  onUsePotion?: () => void;
}

// Timeline (seconds) — hero/boss lunge, projectile travel and impact moment.
const PROJECTILE_DELAY = 0.12;
const PROJECTILE_DURATION = 0.26;
const IMPACT_AT = PROJECTILE_DELAY + PROJECTILE_DURATION;
const COMBO_HEAL_DELAY = 0.5;

const MUTE_STORAGE_KEY = 'eduflow.battleSfxMuted';

const STARS = [
  { x: '12%', y: '22%', d: 0 },
  { x: '28%', y: '12%', d: 0.6 },
  { x: '46%', y: '28%', d: 1.2 },
  { x: '58%', y: '10%', d: 0.3 },
  { x: '71%', y: '24%', d: 0.9 },
  { x: '88%', y: '14%', d: 1.5 },
  { x: '38%', y: '42%', d: 1.8 },
];

const SHARDS = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + 0.3;
  return {
    id: i,
    x: Math.cos(a) * (46 + (i % 3) * 10),
    y: Math.sin(a) * (40 + (i % 2) * 12) - 10,
    r: (i % 2 === 0 ? 1 : -1) * (120 + i * 25),
  };
});

// ============================================================================
// Web Audio synth SFX — zero assets, works 100% offline
// ============================================================================

type SfxName = 'slash' | 'hit' | 'crit' | 'heal' | 'whoosh' | 'impact' | 'potion' | 'victory' | 'defeat';
type Sfx = Record<SfxName, (delay?: number) => void>;

function createSfx(getCtx: () => AudioContext | null): Sfx {
  const tone = (f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) => {
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch {
      /* audio is decorative — never break the battle */
    }
  };

  const noise = (
    dur: number,
    vol: number,
    filterType: BiquadFilterType,
    freq: number,
    delay = 0,
    freqEnd?: number
  ) => {
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const len = Math.max(1, Math.ceil(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, t0);
      if (freqEnd) filter.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch {
      /* noop */
    }
  };

  const hit = (d = 0) => {
    tone(220, 70, 0.16, 'square', 0.08, d);
    noise(0.1, 0.22, 'lowpass', 2600, d);
  };
  const heal = (d = 0) => {
    [1046.5, 1318.5, 1568].forEach((f, i) => tone(f, f * 1.01, 0.24, 'sine', 0.08, d + i * 0.07));
  };

  return {
    slash: (d = 0) => {
      noise(0.16, 0.22, 'highpass', 6000, d, 1200);
      tone(1400, 300, 0.14, 'triangle', 0.07, d);
    },
    hit,
    crit: (d = 0) => {
      hit(d);
      tone(1320, 1980, 0.12, 'square', 0.05, d + 0.02);
      tone(2640, 2640, 0.2, 'sine', 0.05, d + 0.08);
    },
    heal,
    whoosh: (d = 0) => noise(0.3, 0.16, 'bandpass', 380, d, 1800),
    impact: (d = 0) => {
      tone(150, 45, 0.3, 'sine', 0.22, d);
      noise(0.2, 0.24, 'lowpass', 900, d);
      tone(620, 410, 0.12, 'triangle', 0.06, d + 0.01);
    },
    potion: (d = 0) => {
      tone(1568, 1568, 0.12, 'sine', 0.06, d);
      tone(2093, 2093, 0.32, 'sine', 0.06, d + 0.08);
      heal(d + 0.16);
    },
    victory: (d = 0) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        tone(f, f, i === 3 ? 0.5 : 0.14, 'triangle', 0.09, d + i * 0.11)
      );
    },
    defeat: (d = 0) => {
      [392, 311.1, 246.9].forEach((f, i) => tone(f, f * 0.97, 0.26, 'sawtooth', 0.04, d + i * 0.16));
    },
  };
}

function useBattleSfx(): Sfx {
  const ctxRef = useRef<AudioContext | null>(null);
  const sfx = useMemo(
    () =>
      createSfx(() => {
        if (typeof window === 'undefined') return null;
        if (!ctxRef.current) {
          const AC =
            window.AudioContext ??
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!AC) return null;
          try {
            ctxRef.current = new AC();
          } catch {
            return null;
          }
        }
        if (ctxRef.current.state === 'suspended') void ctxRef.current.resume().catch(() => undefined);
        return ctxRef.current;
      }),
    []
  );
  useEffect(
    () => () => {
      void ctxRef.current?.close().catch(() => undefined);
      ctxRef.current = null;
    },
    []
  );
  return sfx;
}

// ============================================================================
// Sprites
// ============================================================================

const HeroSprite = memo(function HeroSprite({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 90 110" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-armor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={`${uid}-blade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id={`${uid}-shield`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E40AF" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="45" cy="105" rx="24" ry="4" fill="rgba(0,0,0,0.4)" />
      {/* Cape */}
      <path d="M31 42 Q19 72 23 99 L63 99 Q67 72 59 42 Z" fill="#4338CA" />
      <path d="M31 42 Q24 70 27 99 L33 99 Q30 70 35 44 Z" fill="#3730A3" />
      {/* Legs */}
      <rect x="34" y="80" width="8" height="19" rx="3" fill="#1E293B" />
      <rect x="48" y="80" width="8" height="19" rx="3" fill="#1E293B" />
      {/* Torso */}
      <path d="M30 45 Q45 38 60 45 L58 84 Q45 88 32 84 Z" fill={`url(#${uid}-armor)`} />
      <path d="M45 42 L45 85" stroke="#93C5FD" strokeOpacity="0.5" strokeWidth="1.2" />
      <rect x="31" y="72" width="28" height="5" rx="2" fill="#F59E0B" />
      <circle cx="45" cy="74.5" r="2.4" fill="#FEF3C7" />
      {/* Head + helmet */}
      <circle cx="45" cy="30" r="11" fill="#FCD9B6" />
      <path d="M33 30 Q33 16 45 16 Q57 16 57 30 L52.5 30 L52.5 25 L37.5 25 L37.5 30 Z" fill="#CBD5E1" />
      <path d="M45 16 Q51 7 58 9 Q51 12 47.5 17 Z" fill="#F59E0B" />
      <circle cx="41" cy="31" r="1.4" fill="#0F172A" />
      <circle cx="49" cy="31" r="1.4" fill="#0F172A" />
      <path d="M42 36 Q45 38 48 36" stroke="#9A3412" strokeWidth="1" fill="none" strokeLinecap="round" />
      {/* Sword (right hand) */}
      <g transform="rotate(-32 64 62)">
        <motion.rect
          x="61"
          y="18"
          width="6"
          height="42"
          rx="2"
          fill="#FDE047"
          filter={`url(#${uid}-glow)`}
          animate={{ opacity: [0.35, 0.8, 0.35] }}
          transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
        />
        <path d="M62 60 L62 22 L64 17 L66 22 L66 60 Z" fill={`url(#${uid}-blade)`} />
        <rect x="57" y="58" width="14" height="3" rx="1.5" fill="#F59E0B" />
        <rect x="62.5" y="61" width="3" height="9" rx="1" fill="#78350F" />
        <circle cx="64" cy="71.5" r="2" fill="#F59E0B" />
      </g>
      <circle cx="64" cy="63" r="3.6" fill="#FCD9B6" />
      {/* Shield (left arm) */}
      <path
        d="M16 50 Q28 45 40 50 L40 64 Q40 77 28 83 Q16 77 16 64 Z"
        fill={`url(#${uid}-shield)`}
        stroke="#F59E0B"
        strokeWidth="2"
      />
      <path d="M28 54 L28 76 M20 62 L36 62" stroke="#FCD34D" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="28" cy="62" r="2.6" fill="#FEF3C7" />
    </svg>
  );
});

const BossSprite = memo(function BossSprite({ uid, isFinal }: { uid: string; isFinal: boolean }) {
  const eye = isFinal ? '#FDE047' : '#F43F5E';
  const trim = isFinal ? '#F59E0B' : '#A855F7';
  return (
    <svg viewBox="0 0 110 120" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-cloak`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isFinal ? '#3B0A1E' : '#2E1065'} />
          <stop offset="100%" stopColor="#0B0716" />
        </linearGradient>
        <linearGradient id={`${uid}-horn`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor={isFinal ? '#B45309' : '#1E293B'} />
          <stop offset="100%" stopColor={isFinal ? '#FDE68A' : '#94A3B8'} />
        </linearGradient>
        <filter id={`${uid}-eyeGlow`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="1.8" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="55" cy="115" rx="34" ry="4.5" fill="rgba(0,0,0,0.45)" />
      {/* Horns */}
      <path d="M38 32 Q20 24 17 4 Q28 19 41 23 Z" fill={`url(#${uid}-horn)`} />
      <path d="M72 32 Q90 24 93 4 Q82 19 69 23 Z" fill={`url(#${uid}-horn)`} />
      {/* Cloak body */}
      <path d="M20 113 Q24 62 55 48 Q86 62 90 113 Z" fill={`url(#${uid}-cloak)`} />
      <path d="M20 113 Q24 62 55 48 Q86 62 90 113" fill="none" stroke={trim} strokeOpacity="0.55" strokeWidth="1.5" />
      {/* Hood */}
      <path d="M33 54 Q31 18 55 13 Q79 18 77 54 Q66 45 55 45 Q44 45 33 54 Z" fill="#120A24" />
      <path d="M33 54 Q31 18 55 13 Q79 18 77 54" fill="none" stroke={trim} strokeOpacity="0.5" strokeWidth="1.2" />
      {/* Glowing eyes */}
      <motion.g
        filter={`url(#${uid}-eyeGlow)`}
        animate={{ opacity: [1, 1, 0.15, 1, 1] }}
        transition={{ repeat: Infinity, duration: 3.6, times: [0, 0.46, 0.5, 0.54, 1] }}
      >
        <path d="M43 34 L51 36 L43 37.5 Z" fill={eye} />
        <path d="M67 34 L59 36 L67 37.5 Z" fill={eye} />
      </motion.g>
      {/* Crown (final boss) */}
      {isFinal && (
        <g>
          <path d="M39 15 L43 3 L49 10 L55 0 L61 10 L67 3 L71 15 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1" />
          <circle cx="55" cy="9" r="2" fill="#F43F5E" />
          <circle cx="45" cy="11" r="1.4" fill="#38BDF8" />
          <circle cx="65" cy="11" r="1.4" fill="#38BDF8" />
        </g>
      )}
      {/* Core sigil ring for the emoji */}
      <circle cx="55" cy="80" r="18" fill="#0F172A" stroke={trim} strokeWidth="2" />
      <circle cx="55" cy="80" r="21" fill="none" stroke={trim} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 3" />
    </svg>
  );
});

// ============================================================================
// Small FX primitives
// ============================================================================

function HpBar({
  label,
  value,
  max,
  tone,
  testId,
}: {
  label: string;
  value: number;
  max: number;
  tone: 'hero' | 'boss';
  testId: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  const isBoss = tone === 'boss';
  const side = isBoss ? 'right-0' : 'left-0';
  return (
    <div className="w-[40%] max-w-[220px]" data-testid={testId}>
      <div
        className={`mb-0.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide ${
          isBoss ? 'flex-row-reverse text-rose-200' : 'text-emerald-200'
        }`}
      >
        <span className="truncate">{label}</span>
        <span className="font-mono tabular-nums">
          {Math.max(0, Math.round(value))}/{max}
        </span>
      </div>
      <div className="relative h-2.5 overflow-hidden rounded-full border border-white/15 bg-slate-950/80">
        {/* Delayed damage-lag trail */}
        <motion.div
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.55, delay: 0.85, ease: 'easeOut' }}
          className={`absolute inset-y-0 ${side} rounded-full bg-amber-100/85`}
        />
        <motion.div
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.32, delay: IMPACT_AT - 0.05, ease: 'easeOut' }}
          className={`absolute inset-y-0 ${side} rounded-full bg-gradient-to-r ${
            isBoss ? 'from-amber-400 via-rose-500 to-rose-600' : 'from-emerald-500 via-emerald-400 to-lime-300'
          } ${pct <= 25 && !isBoss ? 'animate-pulse' : ''}`}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-full bg-white/20" />
      </div>
    </div>
  );
}

function FloatText({
  text,
  tone,
  delay = 0,
  big = false,
}: {
  text: string;
  tone: 'damage' | 'crit' | 'heal';
  delay?: number;
  big?: boolean;
}) {
  const color =
    tone === 'heal' ? 'text-emerald-300' : tone === 'crit' ? 'text-amber-300' : 'text-rose-300';
  return (
    <motion.span
      initial={{ opacity: 0, y: 6, scale: 0.7 }}
      animate={{ opacity: [0, 1, 1, 0], y: [6, -8, -20, -32], scale: [0.7, big ? 1.4 : 1.2, 1, 1] }}
      transition={{ duration: 1.1, delay, times: [0, 0.2, 0.6, 1], ease: 'easeOut' }}
      className={`pointer-events-none absolute left-1/2 top-0 z-30 -ml-16 w-32 whitespace-nowrap text-center font-display font-extrabold drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] ${color} ${
        big ? 'text-base' : 'text-sm'
      }`}
    >
      {text}
    </motion.span>
  );
}

function Burst({
  color,
  count = 8,
  radius = 34,
  delay = 0,
  className = '',
}: {
  color: string;
  count?: number;
  radius?: number;
  delay?: number;
  className?: string;
}) {
  return (
    <div className={`pointer-events-none absolute h-0 w-0 ${className}`}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
            animate={{
              x: Math.cos(a) * radius,
              y: Math.sin(a) * radius,
              opacity: [0, 1, 0],
              scale: [0.4, 1.1, 0.5],
            }}
            transition={{ duration: 0.5, delay, ease: 'easeOut' }}
            className="absolute -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
          />
        );
      })}
    </div>
  );
}

function HealAura({ delay }: { delay: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {[0, 0.18].map((d) => (
        <motion.div
          key={d}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: [0, 0.9, 0], scale: [0.4, 1.05, 1.35] }}
          transition={{ duration: 0.8, delay: delay + d, ease: 'easeOut' }}
          className="absolute bottom-0 left-1/2 -ml-[45%] h-6 w-[90%] rounded-[50%] border-2 border-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.8)]"
        />
      ))}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.55, 0] }}
        transition={{ duration: 0.9, delay }}
        className="absolute inset-x-[10%] inset-y-[5%] rounded-full bg-emerald-400/50 blur-lg"
      />
      {[18, 34, 50, 66, 80, 42].map((left, i) => (
        <motion.span
          key={left + i}
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: [0, 1, 0], y: [-4, -46 - (i % 3) * 8] }}
          transition={{ duration: 0.9, delay: delay + 0.05 * i, ease: 'easeOut' }}
          className="absolute bottom-3 h-1.5 w-1.5 rounded-full bg-emerald-200 shadow-[0_0_6px_#6EE7B7]"
          style={{ left: `${left}%` }}
        />
      ))}
    </div>
  );
}

// ============================================================================
// BattleStage
// ============================================================================

export function BattleStage({
  battle,
  isGameSkin,
  heroHp,
  heroMaxHp = 100,
  bossHp,
  combo,
  fx,
  outcome,
  stepIndex,
  totalSteps,
  isAmbushStep,
  potionState = 'disabled',
  potionHeal = 25,
  onUsePotion,
}: BattleStageProps) {
  const { t } = useTranslation();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isFinal = battle.bossType === 'FINAL_BOSS';

  const heroCtl = useAnimationControls();
  const bossCtl = useAnimationControls();
  const arenaCtl = useAnimationControls();
  const sfx = useBattleSfx();

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  // ---- Combat beat choreography -------------------------------------------
  const lastFxId = useRef<number | null>(null);
  useEffect(() => {
    if (!fx || !isGameSkin || lastFxId.current === fx.id) return;
    lastFxId.current = fx.id;
    const play = !mutedRef.current;

    if (fx.type === 'heroStrike') {
      void heroCtl.start({
        x: [0, 30, 0],
        rotate: [0, 7, 0],
        transition: { duration: 0.44, times: [0, 0.32, 1], ease: 'easeOut' },
      });
      void bossCtl.start({
        x: [0, 0, 14, -10, 6, 0],
        rotate: [0, 0, 5, -3, 1, 0],
        transition: { duration: 0.8, times: [0, 0.47, 0.58, 0.7, 0.85, 1] },
      });
      if (play) {
        sfx.slash(0.05);
        if (fx.critical) sfx.crit(IMPACT_AT);
        else sfx.hit(IMPACT_AT);
        if ((fx.heal ?? 0) > 0) sfx.heal(COMBO_HEAL_DELAY);
      }
    } else if (fx.type === 'bossStrike') {
      void bossCtl.start({
        x: [0, -30, 0],
        scale: [1, 1.06, 1],
        transition: { duration: 0.44, times: [0, 0.32, 1], ease: 'easeOut' },
      });
      void heroCtl.start({
        x: [0, 0, -12, 7, -3, 0],
        rotate: [0, 0, -6, 3, 0, 0],
        transition: { duration: 0.8, times: [0, 0.47, 0.58, 0.7, 0.85, 1] },
      });
      void arenaCtl.start({
        x: [0, 0, -6, 6, -4, 3, 0],
        y: [0, 0, 2, -2, 1, 0, 0],
        transition: { duration: 0.75, times: [0, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
      });
      if (play) {
        sfx.whoosh(0.02);
        sfx.impact(IMPACT_AT);
      }
    } else {
      void heroCtl.start({ y: [0, -7, 0], transition: { duration: 0.5, ease: 'easeOut' } });
      if (play) sfx.potion(0);
    }
  }, [fx, isGameSkin, heroCtl, bossCtl, arenaCtl, sfx]);

  // ---- Victory shatter / defeat taunt -------------------------------------
  const lastOutcome = useRef<BattleOutcome>(null);
  useEffect(() => {
    if (!isGameSkin || outcome === lastOutcome.current) return;
    lastOutcome.current = outcome;
    if (outcome === 'victory') {
      void bossCtl.start({
        scale: [1, 1.15, 0.3],
        opacity: [1, 1, 0],
        rotate: [0, -6, 14],
        filter: ['blur(0px)', 'blur(0px)', 'blur(6px)'],
        transition: { duration: 0.9, delay: 0.15, times: [0, 0.3, 1] },
      });
      if (!mutedRef.current) sfx.victory(0.1);
    } else if (outcome === 'defeat') {
      void bossCtl.start({
        y: [0, -10, 0, -6, 0],
        scale: [1, 1.1, 1, 1.05, 1],
        transition: { duration: 0.9 },
      });
      if (!mutedRef.current) sfx.defeat(0.05);
    }
  }, [outcome, isGameSkin, bossCtl, sfx]);

  // ==========================================================================
  // CLASSIC skin — compact, distraction-free progress & feedback bar
  // ==========================================================================
  if (!isGameSkin) {
    const pct = Math.round(((stepIndex + 1) / Math.max(1, totalSteps)) * 100);
    const correct = fx?.type === 'heroStrike';
    return (
      <div data-testid="battle-stage-classic">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
          <span>{t('boss.questionCounter', { current: stepIndex + 1, total: totalSteps })}</span>
          <div className="flex items-center gap-2">
            <AnimatePresence>
              {fx && fx.type !== 'potion' && (
                <motion.span
                  key={fx.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [4, 0, 0, -2] }}
                  transition={{ duration: 1.4, times: [0, 0.12, 0.8, 1] }}
                  className={`inline-flex items-center gap-1 font-semibold ${
                    correct ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {correct ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {correct ? t('boss.feedbackCorrect', 'Correct') : t('boss.feedbackIncorrect', 'Not quite')}
                </motion.span>
              )}
            </AnimatePresence>
            {isAmbushStep && (
              <span className="font-semibold text-amber-700">{t('boss.classicBonusQuestion')}</span>
            )}
          </div>
        </div>
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <motion.div
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="h-full rounded-full bg-[#0056D2]"
          />
          {fx && fx.type !== 'potion' && (
            <motion.div
              key={fx.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.7, 0] }}
              transition={{ duration: 0.7 }}
              className={`absolute inset-0 rounded-full ${correct ? 'bg-emerald-400' : 'bg-rose-400'}`}
            />
          )}
        </div>
      </div>
    );
  }

  // ==========================================================================
  // GAME skin — cinematic SVG arena
  // ==========================================================================
  const heroStrike = fx?.type === 'heroStrike' ? fx : null;
  const bossStrike = fx?.type === 'bossStrike' ? fx : null;
  const healFx = fx && (fx.heal ?? 0) > 0 ? fx : null;
  const potionFx = fx?.type === 'potion' ? fx : null;
  const auraColor = isFinal ? 'rgba(244,63,94,0.55)' : 'rgba(168,85,247,0.5)';

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-2">
        <motion.div
          animate={arenaCtl}
          data-testid="battle-stage"
          className="relative h-44 select-none overflow-hidden rounded-2xl border border-white/10 shadow-inner sm:h-48"
          style={{
            background:
              'radial-gradient(ellipse at 80% 110%, rgba(244,63,94,0.22), transparent 55%), radial-gradient(ellipse at 15% 110%, rgba(56,189,248,0.2), transparent 50%), linear-gradient(180deg, #070B1A 0%, #1E1B4B 68%, #2E1065 100%)',
          }}
        >
          {/* Ambient stars */}
          {STARS.map((s) => (
            <motion.span
              key={`${s.x}-${s.y}`}
              aria-hidden="true"
              animate={{ opacity: [0.2, 0.9, 0.2] }}
              transition={{ repeat: Infinity, duration: 2.8, delay: s.d }}
              className="absolute h-0.5 w-0.5 rounded-full bg-white"
              style={{ left: s.x, top: s.y }}
            />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/55 to-transparent" />
          <div className="absolute inset-x-6 bottom-3 h-px bg-gradient-to-r from-transparent via-indigo-300/35 to-transparent" />

          {/* HUD: HP bars + combo */}
          <div className="absolute inset-x-3 top-2.5 z-20 flex items-start justify-between gap-2">
            <HpBar
              label={t('boss.heroLabel', 'Hero')}
              value={heroHp}
              max={heroMaxHp}
              tone="hero"
              testId="hero-hp-bar"
            />
            <div className="flex min-w-0 flex-1 justify-center">
              <AnimatePresence>
                {combo >= 2 && (
                  <motion.span
                    key={combo}
                    initial={{ scale: 0.5, opacity: 0, y: -4 }}
                    animate={{ scale: [0.5, 1.25, 1], opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ duration: 0.35 }}
                    data-testid="battle-combo-badge"
                    className="whitespace-nowrap rounded-full border border-amber-200/60 bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 font-display text-[10px] font-extrabold text-amber-950 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
                  >
                    🔥 {t('boss.comboBadge', { count: combo, defaultValue: '{{count}}x COMBO' })}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <HpBar
              label={t('boss.bossHpLabel', 'Boss')}
              value={bossHp}
              max={battle.maxHp}
              tone="boss"
              testId="boss-hp-bar"
            />
          </div>

          {/* ---------------- Hero ---------------- */}
          <div className="absolute bottom-1 left-[5%] z-10 h-[100px] w-[82px] sm:h-[110px] sm:w-[90px]">
            <motion.div
              className="h-full w-full"
              animate={{ y: [0, -3, 0] }}
              transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
            >
              <motion.div
                className={`relative h-full w-full transition-[filter,opacity] duration-500 ${
                  outcome === 'defeat' ? 'opacity-60 grayscale' : ''
                }`}
                initial={{ x: 0, y: 0, rotate: 0 }}
                animate={heroCtl}
                style={{ transformOrigin: '50% 90%' }}
              >
                <HeroSprite uid={`${uid}h`} />
                {bossStrike && (
                  <motion.div
                    key={bossStrike.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0, 0.75, 0] }}
                    transition={{ duration: 0.7, times: [0, 0.5, 0.6, 1] }}
                    className="pointer-events-none absolute inset-[8%] rounded-full bg-rose-500/70 mix-blend-screen blur-md"
                  />
                )}
              </motion.div>
            </motion.div>
            {healFx && <HealAura key={`aura-${healFx.id}`} delay={healFx.type === 'potion' ? 0 : COMBO_HEAL_DELAY} />}
            {potionFx && (
              <Burst key={`pb-${potionFx.id}`} color="#34D399" count={12} radius={42} className="left-1/2 top-1/2" />
            )}
            {bossStrike && (
              <>
                <motion.div
                  key={`sw-${bossStrike.id}`}
                  initial={{ opacity: 0, scale: 0.3 }}
                  animate={{ opacity: [0, 1, 0], scale: [0.3, 1, 1.7] }}
                  transition={{ duration: 0.5, delay: IMPACT_AT }}
                  className="pointer-events-none absolute left-1/2 top-1/2 -ml-8 -mt-8 h-16 w-16 rounded-full border-2 border-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.8)]"
                />
                <Burst key={`hb-${bossStrike.id}`} color="#FB7185" delay={IMPACT_AT} className="left-1/2 top-1/2" />
                <FloatText key={`hd-${bossStrike.id}`} text={`-${bossStrike.damage ?? 0} HP`} tone="damage" delay={IMPACT_AT} />
              </>
            )}
            {healFx && (
              <FloatText
                key={`hh-${healFx.id}`}
                text={`+${healFx.heal} HP`}
                tone="heal"
                delay={healFx.type === 'potion' ? 0.05 : COMBO_HEAL_DELAY + 0.1}
              />
            )}
          </div>

          {/* ---------------- Boss ---------------- */}
          <div className="absolute bottom-0.5 right-[4%] z-10 h-[108px] w-[100px] sm:h-[120px] sm:w-[110px]">
            <motion.div
              className="h-full w-full"
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
            >
              <motion.div
                className="relative h-full w-full"
                initial={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                animate={bossCtl}
                style={{ transformOrigin: '50% 85%' }}
              >
                <motion.div
                  aria-hidden="true"
                  animate={{ scale: [1, 1.1, 1], opacity: [0.65, 1, 0.65] }}
                  transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                  className="absolute inset-[4%] rounded-full blur-md"
                  style={{ background: `radial-gradient(circle at 50% 60%, ${auraColor}, transparent 70%)` }}
                />
                <BossSprite uid={`${uid}b`} isFinal={isFinal} />
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-[66.5%] -ml-5 -mt-5 flex h-10 w-10 items-center justify-center text-2xl leading-none sm:text-[26px]"
                >
                  {battle.avatarEmoji}
                </span>
                {heroStrike && (
                  <motion.div
                    key={heroStrike.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0, 0.85, 0] }}
                    transition={{ duration: 0.75, times: [0, 0.5, 0.6, 1] }}
                    className="pointer-events-none absolute inset-[10%] rounded-full bg-rose-500/80 mix-blend-screen blur-md"
                  />
                )}
              </motion.div>
            </motion.div>
            {heroStrike && (
              <>
                <Burst
                  key={`bb-${heroStrike.id}`}
                  color={heroStrike.critical ? '#FDE047' : '#FCD34D'}
                  count={heroStrike.critical ? 12 : 8}
                  radius={heroStrike.critical ? 48 : 36}
                  delay={IMPACT_AT}
                  className="left-1/2 top-[55%]"
                />
                <FloatText
                  key={`bd-${heroStrike.id}`}
                  text={
                    heroStrike.critical
                      ? `${t('boss.critLabel', 'CRIT x2!')} -${heroStrike.damage ?? 0} HP`
                      : `-${heroStrike.damage ?? 0} HP`
                  }
                  tone={heroStrike.critical ? 'crit' : 'damage'}
                  big={heroStrike.critical}
                  delay={IMPACT_AT}
                />
              </>
            )}
            {outcome === 'victory' &&
              SHARDS.map((s) => (
                <motion.span
                  key={s.id}
                  aria-hidden="true"
                  initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
                  animate={{ x: s.x, y: s.y, opacity: [0, 1, 0], rotate: s.r }}
                  transition={{ duration: 0.9, delay: 0.35, ease: 'easeOut' }}
                  className="absolute left-1/2 top-1/2 h-2.5 w-2 bg-gradient-to-br from-amber-200 to-violet-500"
                  style={{ clipPath: 'polygon(50% 0, 100% 100%, 0 70%)' }}
                />
              ))}
          </div>

          {/* ---------------- Projectile layer ---------------- */}
          {heroStrike && (
            <>
              <div className="pointer-events-none absolute left-[22%] right-[26%] top-[50%] z-20 h-0">
                <motion.div
                  key={`slash-${heroStrike.id}`}
                  className="h-0 w-full"
                  initial={{ x: '0%', opacity: 0 }}
                  animate={{ x: ['0%', '100%'], opacity: [0, 1, 1, 0] }}
                  transition={{
                    duration: PROJECTILE_DURATION,
                    delay: PROJECTILE_DELAY,
                    ease: 'easeIn',
                    opacity: { duration: PROJECTILE_DURATION + 0.05, delay: PROJECTILE_DELAY, times: [0, 0.15, 0.85, 1] },
                  }}
                >
                  <motion.svg
                    viewBox="0 0 44 44"
                    className="-ml-5 -mt-6 h-11 w-11 drop-shadow-[0_0_8px_rgba(253,224,71,0.95)]"
                    initial={{ rotate: -25 }}
                    animate={{ rotate: 20 }}
                    transition={{ duration: PROJECTILE_DURATION, delay: PROJECTILE_DELAY }}
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id={`${uid}-slash`} x1="0" y1="1" x2="1" y2="0">
                        <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.1" />
                        <stop offset="55%" stopColor="#FDE047" />
                        <stop offset="100%" stopColor="#FFFFFF" />
                      </linearGradient>
                    </defs>
                    <path d="M4 40 Q30 32 40 3 Q35 27 4 40 Z" fill={`url(#${uid}-slash)`} />
                    <path d="M10 41 Q30 35 37 15" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1" fill="none" />
                  </motion.svg>
                </motion.div>
              </div>
              {(heroStrike.critical || combo >= 2) && (
                <svg
                  key={`bolt-${heroStrike.id}`}
                  viewBox="0 0 400 180"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M90 100 L130 84 L150 104 L190 76 L214 98 L250 70 L274 92 L306 80"
                    fill="none"
                    stroke="#F59E0B"
                    strokeOpacity="0.55"
                    strokeWidth="8"
                    strokeLinejoin="round"
                    strokeDasharray="280"
                    style={{ filter: 'blur(3px)' }}
                    initial={{ strokeDashoffset: 280, opacity: 0 }}
                    animate={{ strokeDashoffset: [280, 0, 0], opacity: [0, 1, 0] }}
                    transition={{ duration: 0.5, delay: PROJECTILE_DELAY - 0.02 }}
                  />
                  <motion.path
                    d="M90 100 L130 84 L150 104 L190 76 L214 98 L250 70 L274 92 L306 80"
                    fill="none"
                    stroke="#FEF9C3"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeDasharray="280"
                    initial={{ strokeDashoffset: 280, opacity: 0 }}
                    animate={{ strokeDashoffset: [280, 0, 0], opacity: [0, 1, 0] }}
                    transition={{ duration: 0.5, delay: PROJECTILE_DELAY - 0.02 }}
                  />
                </svg>
              )}
            </>
          )}
          {bossStrike && (
            <div className="pointer-events-none absolute left-[20%] right-[24%] top-[56%] z-20 h-0">
              <motion.div
                key={`fireball-${bossStrike.id}`}
                className="flex h-0 w-full justify-end"
                initial={{ x: '0%', opacity: 0 }}
                animate={{ x: ['0%', '-100%'], opacity: [0, 1, 1, 0] }}
                transition={{
                  duration: PROJECTILE_DURATION,
                  delay: PROJECTILE_DELAY,
                  ease: 'easeIn',
                  opacity: { duration: PROJECTILE_DURATION + 0.05, delay: PROJECTILE_DELAY, times: [0, 0.15, 0.85, 1] },
                }}
              >
                <div className="relative -mr-3 -mt-3 flex items-center">
                  <span
                    className="relative z-10 h-6 w-6 rounded-full shadow-[0_0_16px_6px_rgba(249,115,22,0.7)]"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 35%, #FEF3C7 0%, #FDBA74 25%, #F97316 50%, #DC2626 80%)',
                    }}
                  />
                  <span className="-ml-2 h-3 w-12 rounded-full bg-gradient-to-r from-orange-500/90 via-rose-600/50 to-transparent blur-[2px]" />
                </div>
              </motion.div>
            </div>
          )}

          {/* Ambush critical tint */}
          {isAmbushStep && !outcome && (
            <motion.div
              aria-hidden="true"
              animate={{ opacity: [0.15, 0.4, 0.15] }}
              transition={{ repeat: Infinity, duration: 1.6 }}
              className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-inset ring-amber-300/70"
            />
          )}
        </motion.div>

        {/* Battle HUD row: potion + mute */}
        <div className="flex items-center justify-between gap-2">
          {onUsePotion ? (
            <motion.button
              type="button"
              whileTap={potionState === 'ready' ? { scale: 0.94 } : undefined}
              onClick={onUsePotion}
              disabled={potionState !== 'ready'}
              data-testid="boss-heal-potion-btn"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-display text-[11px] font-bold transition ${
                potionState === 'ready'
                  ? 'border-emerald-300/70 bg-emerald-500/20 text-emerald-100 shadow-[0_0_10px_rgba(52,211,153,0.35)] hover:bg-emerald-500/30'
                  : 'cursor-not-allowed border-white/10 bg-white/5 text-white/40'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>{t('boss.healPotion', 'Heal Potion')}</span>
              <span className="font-mono text-[10px] opacity-80">
                {potionState === 'used' ? t('boss.potionUsed', 'Used') : `+${potionHeal} HP`}
              </span>
            </motion.button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? t('boss.unmuteSfx', 'Unmute sound effects') : t('boss.muteSfx', 'Mute sound effects')}
            title={muted ? t('boss.unmuteSfx', 'Unmute sound effects') : t('boss.muteSfx', 'Mute sound effects')}
            data-testid="boss-sfx-toggle"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 transition hover:bg-white/20"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
