import { AnimatePresence, MotionConfig, motion, useAnimationControls } from 'framer-motion';
import { CheckCircle2, Crown, FlaskConical, Sparkles, Volume2, VolumeX, XCircle, Zap } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BossBattleStart } from '../../types/gamification';
import { BossCharacter, type BossAnimationState } from './BossCharacter';
import { HeroFighter25D, type HeroFighterState, type HeroSpellType } from './HeroFighter25D';

const SPELL_ROTATION: HeroSpellType[] = ['electric', 'flame', 'frost', 'arcane'];
const SPELL_BURST_COLOR: Record<HeroSpellType, string> = {
  electric: '#FEF08A',
  flame: '#FB923C',
  frost: '#67E8F9',
  arcane: '#C4B5FD',
};
import { SkyArchipelagoBackdrop } from '../ui/SkyArchipelagoBackdrop';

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

export type PotionState = 'hidden' | 'ready' | 'used' | 'disabled';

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

// Timeline (seconds) — hero spell travel, boss block, sleek counter-lance & impact.
const PROJECTILE_DELAY = 0.08;
const PROJECTILE_DURATION = 0.26;
const IMPACT_AT = PROJECTILE_DELAY + PROJECTILE_DURATION;
const BLOCK_AT = IMPACT_AT;
const COUNTER_DELAY = 0.58;
const COUNTER_DURATION = 0.26;
const COUNTER_IMPACT_AT = COUNTER_DELAY + COUNTER_DURATION;
const COMBO_HEAL_DELAY = 0.5;

const MUTE_STORAGE_KEY = 'eduflow.battleSfxMuted';
const HERO_MASK_PIPS = 5;

const SHARDS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + 0.25;
  return {
    id: i,
    x: Math.cos(a) * (50 + (i % 3) * 12),
    y: Math.sin(a) * (44 + (i % 2) * 14) - 12,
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
// Silksong HUD & FX primitives
// ============================================================================

/** Sculpted Silksong-style ivory Soul/Mask pip for hero vitality. */
function SoulMaskPip({ filled, pulse }: { filled: boolean; pulse?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-3 w-2.5 items-center justify-center transition-all duration-300 ${
        pulse ? 'animate-pulse' : ''
      }`}
    >
      <svg viewBox="0 0 12 15" className="h-full w-full overflow-visible">
        <path
          d="M6 1 C9.2 1 11 3.6 11 7 C11 10.6 8.8 13.8 6 14.4 C3.2 13.8 1 10.6 1 7 C1 3.6 2.8 1 6 1 Z"
          fill={filled ? '#F8FAFC' : 'rgba(15,23,42,0.55)'}
          stroke={filled ? '#7DD3FC' : 'rgba(148,163,184,0.45)'}
          strokeWidth="1.2"
          style={filled ? { filter: 'drop-shadow(0 0 4px rgba(125,211,252,0.85))' } : undefined}
        />
        {filled ? (
          <>
            <ellipse cx="4.3" cy="6.6" rx="0.95" ry="1.4" fill="#0F172A" />
            <ellipse cx="7.7" cy="6.6" rx="0.95" ry="1.4" fill="#0F172A" />
          </>
        ) : (
          <path d="M4 5.2 L8 9.2 M8 5.2 L4 9.2" stroke="rgba(148,163,184,0.45)" strokeWidth="0.9" />
        )}
      </svg>
    </span>
  );
}

/** Silksong-inspired luminous Mask/Soul HP bar with delayed golden damage-lag trail. */
function SilksongHpBar({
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
  const safeValue = Math.max(0, Math.round(value));
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  const isBoss = tone === 'boss';
  const side = isBoss ? 'right-0' : 'left-0';
  const filledMasks = Math.ceil((pct / 100) * HERO_MASK_PIPS);
  const lowHeroHp = !isBoss && pct <= 25 && pct > 0;

  return (
    <div className="w-[41%] max-w-[235px]" data-testid={testId}>
      <div className="rounded-xl border border-white/25 bg-slate-950/60 px-2.5 py-1.5 shadow-[0_6px_20px_rgba(15,23,42,0.35)] backdrop-blur-md">
        <div
          className={`mb-1 flex items-center justify-between gap-1.5 text-[10px] font-bold uppercase tracking-wider ${
            isBoss ? 'flex-row-reverse text-rose-100' : 'text-sky-100'
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            {!isBoss && (
              <span className="inline-flex shrink-0 items-center gap-0.5">
                {Array.from({ length: HERO_MASK_PIPS }, (_, idx) => (
                  <SoulMaskPip key={idx} filled={idx < filledMasks} pulse={lowHeroHp && idx === 0} />
                ))}
              </span>
            )}
            <span className="truncate">{label}</span>
          </span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-amber-100/95">
            {safeValue}/{max}
          </span>
        </div>

        {/* Ornate hairline vitality bar */}
        <div className="relative h-2 overflow-hidden rounded-full border border-white/25 bg-slate-950/85 shadow-inner">
          {/* Delayed ivory-gold damage-lag trail */}
          <motion.div
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.48, delay: 0.52, ease: 'easeOut' }}
            className={`absolute inset-y-0 ${side} rounded-full bg-amber-100/90`}
          />
          <motion.div
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.32, delay: IMPACT_AT - 0.05, ease: 'easeOut' }}
            className={`absolute inset-y-0 ${side} rounded-full bg-gradient-to-r ${
              isBoss
                ? 'from-amber-300 via-rose-500 to-rose-600 shadow-[0_0_10px_rgba(244,63,94,0.65)]'
                : 'from-sky-400 via-cyan-300 to-emerald-300 shadow-[0_0_10px_rgba(56,189,248,0.65)]'
            } ${lowHeroHp ? 'animate-pulse' : ''}`}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 rounded-full bg-white/30" />
        </div>
      </div>
    </div>
  );
}

/** Ornate Silksong-style Boss Nameplate Header with hairline filigree & glowing diamond crest. */
function SilksongBossNameplate({
  title,
  isFinal,
  isAmbush,
}: {
  title: string;
  isFinal: boolean;
  isAmbush: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-[54px] z-20 flex flex-col items-center px-6 sm:top-[58px]"
    >
      <div className="inline-flex max-w-[78%] items-center gap-2 rounded-full border border-amber-200/45 bg-slate-950/55 px-3 py-0.5 shadow-[0_4px_18px_rgba(15,23,42,0.35)] backdrop-blur-md">
        <span className="h-px w-5 bg-gradient-to-r from-transparent via-amber-200/85 to-amber-100 sm:w-8" />
        <span
          className={`h-2 w-2 shrink-0 rotate-45 border ${
            isAmbush
              ? 'animate-pulse border-amber-200 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.95)]'
              : isFinal
                ? 'border-amber-100 bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                : 'border-sky-100 bg-sky-200 shadow-[0_0_8px_rgba(186,230,253,0.85)]'
          }`}
        />
        <span className="flex min-w-0 items-center gap-1 truncate font-display text-[10px] font-bold uppercase tracking-[0.16em] text-amber-50 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] sm:text-[11px]">
          {isFinal && <Crown className="h-3 w-3 shrink-0 text-amber-300" />}
          {isAmbush && <Zap className="h-3 w-3 shrink-0 text-amber-300" />}
          <span className="truncate">{title}</span>
        </span>
        <span
          className={`h-2 w-2 shrink-0 rotate-45 border ${
            isAmbush
              ? 'animate-pulse border-amber-200 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.95)]'
              : isFinal
                ? 'border-amber-100 bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                : 'border-sky-100 bg-sky-200 shadow-[0_0_8px_rgba(186,230,253,0.85)]'
          }`}
        />
        <span className="h-px w-5 bg-gradient-to-l from-transparent via-amber-200/85 to-amber-100 sm:w-8" />
      </div>
    </div>
  );
}

/** Rotating Silksong dark-aura ground rune & ambush telegraph circle under the Boss. */
function BossGroundRune({ isFinal, isAmbush }: { isFinal: boolean; isAmbush: boolean }) {
  const strokePrimary = isAmbush ? '#FBBF24' : isFinal ? '#FB7185' : '#C084FC';
  const strokeSecondary = isAmbush ? '#FEF08A' : isFinal ? '#FDA4AF' : '#E9D5FF';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-2 left-1/2 z-0 h-12 w-[134%] -translate-x-1/2"
    >
      {/* Grounded dark contact shadow */}
      <div
        className="absolute inset-x-[12%] bottom-1.5 h-5 rounded-full blur-[5px]"
        style={{
          background: isAmbush
            ? 'radial-gradient(ellipse at center, rgba(180,83,9,0.68) 0%, rgba(15,23,42,0.5) 55%, transparent 80%)'
            : 'radial-gradient(ellipse at center, rgba(15,23,42,0.72) 0%, rgba(46,16,101,0.4) 55%, transparent 80%)',
        }}
      />
      {/* Perspective-tilted arcane rune circle */}
      <div className="absolute inset-0 flex items-center justify-center" style={{ transform: 'scaleY(0.36)' }}>
        <motion.svg
          viewBox="0 0 120 120"
          className="h-28 w-28 overflow-visible"
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: isAmbush ? 5 : 14, ease: 'linear' }}
        >
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={strokePrimary}
            strokeWidth={isAmbush ? 2.8 : 1.8}
            strokeDasharray="10 6 3 6"
            strokeOpacity={isAmbush ? 0.95 : 0.7}
          />
          <circle
            cx="60"
            cy="60"
            r="39"
            fill="none"
            stroke={strokeSecondary}
            strokeWidth={isAmbush ? 2 : 1.2}
            strokeOpacity={isAmbush ? 0.85 : 0.55}
          />
          {/* Four Silksong diamond sigils around perimeter */}
          {[0, 90, 180, 270].map((deg) => (
            <rect
              key={deg}
              x="57"
              y="5"
              width="6"
              height="6"
              transform={`rotate(${deg} 60 60) rotate(45 60 8)`}
              fill={strokeSecondary}
              fillOpacity={isAmbush ? 0.95 : 0.75}
            />
          ))}
        </motion.svg>
      </div>
      {/* Pulsing ambush telegraph expanding ring */}
      {isAmbush && (
        <motion.div
          animate={{ scale: [0.85, 1.22, 0.85], opacity: [0.35, 0.9, 0.35] }}
          transition={{ repeat: Infinity, duration: 1.35, ease: 'easeInOut' }}
          className="absolute inset-x-[6%] bottom-1 h-8 rounded-[50%] border-2 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.85)]"
        />
      )}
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
    tone === 'heal'
      ? 'text-emerald-200'
      : tone === 'crit'
        ? 'text-amber-200'
        : 'text-rose-200';
  return (
    <motion.span
      initial={{ opacity: 0, y: 6, scale: 0.7 }}
      animate={{ opacity: [0, 1, 1, 0], y: [6, -10, -24, -38], scale: [0.7, big ? 1.45 : 1.22, 1, 1] }}
      transition={{ duration: 1.15, delay, times: [0, 0.2, 0.62, 1], ease: 'easeOut' }}
      className={`pointer-events-none absolute left-1/2 top-0 z-30 -ml-20 w-40 whitespace-nowrap text-center font-display font-extrabold drop-shadow-[0_2px_4px_rgba(15,23,42,0.95)] ${color} ${
        big ? 'text-base sm:text-lg' : 'text-sm'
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
              scale: [0.4, 1.15, 0.5],
            }}
            transition={{ duration: 0.52, delay, ease: 'easeOut' }}
            className="absolute -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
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
          animate={{ opacity: [0, 0.95, 0], scale: [0.4, 1.08, 1.4] }}
          transition={{ duration: 0.85, delay: delay + d, ease: 'easeOut' }}
          className="absolute bottom-1 left-1/2 -ml-[46%] h-7 w-[92%] rounded-[50%] border-2 border-emerald-200 shadow-[0_0_18px_rgba(52,211,153,0.9)]"
        />
      ))}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.55, 0] }}
        transition={{ duration: 0.9, delay }}
        className="absolute inset-x-[12%] inset-y-[8%] rounded-full bg-gradient-to-t from-emerald-300/60 via-sky-200/45 to-amber-100/40 blur-lg"
      />
      {[18, 32, 48, 64, 78, 40, 56].map((left, i) => (
        <motion.span
          key={`${left}-${i}`}
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: [0, 1, 0], y: [-4, -56 - (i % 3) * 10] }}
          transition={{ duration: 0.92, delay: delay + 0.05 * i, ease: 'easeOut' }}
          className="absolute bottom-4 h-1.5 w-1.5 rounded-full bg-emerald-100 shadow-[0_0_8px_#6EE7B7]"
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
  potionState = 'hidden',
  potionHeal = 35,
}: BattleStageProps) {
  const { t } = useTranslation();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isFinal = battle.bossType === 'FINAL_BOSS';

  const heroCtl = useAnimationControls();
  const bossCtl = useAnimationControls();
  const arenaCtl = useAnimationControls();
  const sfx = useBattleSfx();

  const [settledFxId, setSettledFxId] = useState<number | null>(null);
  const [bossCounterPhase, setBossCounterPhase] = useState<'idle' | 'hero-fire' | 'boss-block' | 'boss-counter'>('idle');

  useEffect(() => {
    if (!fx || (fx.type !== 'heroStrike' && fx.type !== 'bossStrike')) return;
    const id = fx.id;
    if (fx.type === 'bossStrike') {
      setBossCounterPhase('hero-fire');
      const tBlock = window.setTimeout(() => setBossCounterPhase('boss-block'), Math.round(BLOCK_AT * 1000));
      const tCounter = window.setTimeout(() => setBossCounterPhase('boss-counter'), Math.round(COUNTER_DELAY * 1000));
      const tSettle = window.setTimeout(() => {
        setBossCounterPhase('idle');
        setSettledFxId(id);
      }, 1180);
      return () => {
        window.clearTimeout(tBlock);
        window.clearTimeout(tCounter);
        window.clearTimeout(tSettle);
      };
    }
    setBossCounterPhase('idle');
    const timer = window.setTimeout(() => {
      setSettledFxId(id);
    }, 840);
    return () => window.clearTimeout(timer);
  }, [fx]);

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
      // Grounded forward cast poise (no goofy cross-screen slide)
      void heroCtl.start({
        x: [0, 14, 16, 4, 0],
        y: [0, -4, -2, 0, 0],
        scale: [1, 1.03, 1.04, 1, 1],
        transition: { duration: 0.46, times: [0, 0.25, 0.5, 0.8, 1], ease: 'easeOut' },
      });
      void bossCtl.start({
        x: [0, 0, 14, -9, 5, 0],
        rotate: [0, 0, 5, -3, 1, 0],
        transition: { duration: 0.78, times: [0, 0.42, 0.54, 0.68, 0.84, 1] },
      });
      if (fx.critical || combo >= 3) {
        void arenaCtl.start({
          x: [0, 0, 5, -5, 3, -2, 0],
          y: [0, 0, -2, 2, -1, 0, 0],
          transition: { duration: 0.62, times: [0, 0.48, 0.58, 0.68, 0.78, 0.9, 1] },
        });
      }
      if (play) {
        sfx.slash(0.05);
        if (fx.critical) sfx.crit(IMPACT_AT);
        else sfx.hit(IMPACT_AT);
        if ((fx.heal ?? 0) > 0) sfx.heal(COMBO_HEAL_DELAY);
      }
    } else if (fx.type === 'bossStrike') {
      // Beat 1: Hero fires spell (grounded lean), then Beat 3: recoils when boss counter hits
      void heroCtl.start({
        x: [0, 12, 0, 0, -16, 6, 0],
        rotate: [0, 2, 0, 0, -7, 2, 0],
        transition: {
          duration: 1.12,
          times: [0, 0.14, 0.34, 0.72, 0.8, 0.9, 1],
          ease: 'easeOut',
        },
      });
      // Beat 2: Boss braces & blocks grounded on its rune, Beat 3: sleek counter surge (no goofy cross-screen slide!)
      void bossCtl.start({
        x: [0, 0, 5, 0, 6, -18, 0],
        scale: [1, 1, 1.04, 1, 1.06, 1.03, 1],
        transition: {
          duration: 0.96,
          times: [0, 0.32, 0.4, 0.54, 0.62, 0.76, 1],
          ease: 'easeOut',
        },
      });
      void arenaCtl.start({
        x: [0, 0, -6, 6, -4, 2, 0],
        y: [0, 0, 2, -2, 1, 0, 0],
        transition: { duration: 1.06, times: [0, 0.76, 0.82, 0.87, 0.92, 0.96, 1] },
      });
      if (play) {
        sfx.slash(0.04);
        sfx.whoosh(COUNTER_DELAY);
        sfx.impact(COUNTER_IMPACT_AT);
      }
    } else {
      // Silksong Silk-Bind levitation heal
      void heroCtl.start({
        y: [0, -12, 0],
        scale: [1, 1.05, 1],
        transition: { duration: 0.56, ease: 'easeOut' },
      });
      if (play) sfx.potion(0);
    }
  }, [fx, isGameSkin, combo, heroCtl, bossCtl, arenaCtl, sfx]);

  // ---- Victory shatter / defeat taunt -------------------------------------
  const lastOutcome = useRef<BattleOutcome>(null);
  useEffect(() => {
    if (!isGameSkin || outcome === lastOutcome.current) return;
    lastOutcome.current = outcome;
    if (outcome === 'victory') {
      void bossCtl.start({
        x: isFinal ? [0, -10, 10, -8, 8, 0] : [0, -6, 6, 0],
        scale: isFinal ? [1, 1.14, 1.18, 0.9, 0.2] : [1, 1.08, 0.3],
        opacity: [1, 1, 1, 0.5, 0],
        transition: { duration: isFinal ? 1.25 : 0.95, delay: 0.12, times: isFinal ? [0, 0.18, 0.42, 0.72, 1] : [0, 0.25, 0.5, 0.75, 1] },
      });
      if (isFinal) {
        void arenaCtl.start({
          x: [0, -8, 8, -6, 6, -3, 0],
          y: [0, 3, -3, 2, -2, 0, 0],
          transition: { duration: 0.85, delay: 0.15 },
        });
      }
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
  // GAME skin — Hollow Knight: Silksong Daylight Sky-Cathedral Boss Arena
  // ==========================================================================
  const heroStrike = fx?.type === 'heroStrike' ? fx : null;
  const bossStrike = fx?.type === 'bossStrike' ? fx : null;
  const strikeLive = fx !== null && fx.id !== settledFxId;
  const heroFighterState: HeroFighterState =
    outcome === 'victory'
      ? 'victory'
      : strikeLive && heroStrike
        ? 'attack'
        : strikeLive && bossStrike
          ? bossCounterPhase === 'hero-fire'
            ? 'attack'
            : bossCounterPhase === 'boss-counter'
              ? 'hit'
              : 'idle'
          : 'idle';
  const bossFighterState: BossAnimationState =
    outcome === 'victory'
      ? 'defeat'
      : strikeLive && bossStrike
        ? bossCounterPhase === 'boss-counter'
          ? 'attack'
          : bossCounterPhase === 'boss-block'
            ? 'roar'
            : 'idle'
        : strikeLive && heroStrike
          ? 'hit'
          : isAmbushStep
            ? 'roar'
            : 'idle';
  const healFx = fx && (fx.heal ?? 0) > 0 ? fx : null;
  const potionFx = fx?.type === 'potion' ? fx : null;
  const activeSpell: HeroSpellType =
    SPELL_ROTATION[(fx ? fx.id : stepIndex) % SPELL_ROTATION.length];
  const spellColor = SPELL_BURST_COLOR[activeSpell];
  const auraColor = isFinal ? 'rgba(244,63,94,0.52)' : 'rgba(139,92,246,0.48)';

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-2">
        <motion.div
          animate={arenaCtl}
          data-testid="battle-stage"
          className="relative h-56 select-none overflow-hidden rounded-2xl border-2 border-sky-200 bg-gradient-to-b from-sky-300 via-sky-200 to-emerald-100 shadow-[0_8px_0_rgba(14,165,233,0.18)] sm:h-64"
        >
          {/* 1. Unified Zero-Lag Luminous Sky Archipelago Backdrop & Limestone Terrace */}
          <SkyArchipelagoBackdrop accent="student" variant="arena" />

          {/* Sunlit Limestone & Gold Arena Terrace */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 border-t-4 border-[#34D399] bg-gradient-to-b from-[#FFFDF7] via-slate-100 to-slate-200/95"
          />

          {/* 3. Silksong Mask/Soul HP Bars & Combo Multiplier HUD */}
          <div className="absolute inset-x-2.5 top-2.5 z-20 flex items-start justify-between gap-2 sm:inset-x-3">
            <SilksongHpBar
              label={t('boss.heroLabel', 'Hero')}
              value={heroHp}
              max={heroMaxHp}
              tone="hero"
              testId="hero-hp-bar"
            />
            <div className="flex min-w-0 flex-1 justify-center pt-0.5">
              <AnimatePresence>
                {combo >= 2 && (
                  <motion.span
                    key={combo}
                    initial={{ scale: 0.5, opacity: 0, y: -6 }}
                    animate={{ scale: [0.5, 1.25, 1], opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ duration: 0.35 }}
                    data-testid="battle-combo-badge"
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-100/80 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 px-2.5 py-0.5 font-display text-[10px] font-extrabold text-amber-950 shadow-[0_0_16px_rgba(251,191,36,0.75)]"
                  >
                    <Sparkles className="h-3 w-3 text-amber-900" />
                    <span>{t('boss.comboBadge', { count: combo, defaultValue: '{{count}}x COMBO' })}</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <SilksongHpBar
              label={t('boss.bossHpLabel', 'Boss')}
              value={bossHp}
              max={battle.maxHp}
              tone="boss"
              testId="boss-hp-bar"
            />
          </div>

          {/* 4. Ornate Silksong Boss Nameplate Header */}
          <SilksongBossNameplate title={battle.title} isFinal={isFinal} isAmbush={isAmbushStep && !outcome} />

          {/* 5. Blue Champion Hero Fighter (Left Side, 2.5D Daylight Spotlight) */}
          <div className="absolute bottom-[9%] left-[4%] z-10 h-[132px] w-[140px] sm:bottom-[10%] sm:left-[6%] sm:h-[154px] sm:w-[162px]">
            {/* Grounded shadow + sunlit sky-emerald platform rim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1 left-1/2 h-3.5 w-[70%] -translate-x-1/2 rounded-full bg-slate-900/30 blur-[4px]"
            />

            <motion.div
              className="h-full w-full"
              animate={{ y: [0, -3.5, 0] }}
              transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
            >
              <motion.div
                className={`relative h-full w-full transition-[filter,opacity] duration-500 ${
                  outcome === 'defeat' ? 'opacity-60 grayscale' : ''
                }`}
                initial={{ x: 0, y: 0, rotate: 0, scale: 1 }}
                animate={heroCtl}
                style={{ transformOrigin: '50% 88%' }}
              >
                <HeroFighter25D
                  state={heroFighterState}
                  spell={activeSpell}
                  facing="right"
                  className="h-full w-full"
                />
                {bossStrike && (
                  <motion.div
                    key={bossStrike.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0, 0.78, 0] }}
                    transition={{ duration: 0.45, delay: COUNTER_IMPACT_AT - 0.08, times: [0, 0.15, 0.45, 1] }}
                    className="pointer-events-none absolute inset-[10%] rounded-full bg-rose-500/75 mix-blend-screen blur-md"
                  />
                )}
              </motion.div>
            </motion.div>

            {healFx && <HealAura key={`aura-${healFx.id}`} delay={healFx.type === 'potion' ? 0 : COMBO_HEAL_DELAY} />}
            {potionFx && (
              <Burst key={`pb-${potionFx.id}`} color="#34D399" count={14} radius={48} className="left-1/2 top-1/2" />
            )}
            {bossStrike && (
              <>
                <motion.div
                  key={`sw-${bossStrike.id}`}
                  initial={{ opacity: 0, scale: 0.3 }}
                  animate={{ opacity: [0, 1, 0], scale: [0.3, 1.05, 1.75] }}
                  transition={{ duration: 0.48, delay: COUNTER_IMPACT_AT }}
                  className="pointer-events-none absolute left-1/2 top-1/2 -ml-9 -mt-9 h-[72px] w-[72px] rounded-full border-2 border-rose-300 shadow-[0_0_18px_rgba(244,63,94,0.9)]"
                />
                <Burst key={`hb-${bossStrike.id}`} color="#FB7185" delay={COUNTER_IMPACT_AT} className="left-1/2 top-1/2" />
                <FloatText
                  key={`hd-${bossStrike.id}`}
                  text={`-${bossStrike.damage ?? 0} HP`}
                  tone="damage"
                  delay={COUNTER_IMPACT_AT}
                />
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

          {/* 6. Course Roster Boss Fighter (Right Side, framed by Silksong Ground Rune) */}
          <div className="absolute bottom-[11%] right-[5%] z-10 h-[126px] w-[118px] sm:bottom-[12%] sm:right-[7%] sm:h-[144px] sm:w-[134px]">
            <BossGroundRune isFinal={isFinal} isAmbush={isAmbushStep && !outcome} />

            <motion.div
              className="relative z-10 h-full w-full"
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
            >
              <motion.div
                className="relative h-full w-full"
                initial={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                animate={bossCtl}
                style={{ transformOrigin: '50% 85%' }}
              >
                {/* Dramatic dark-aura halo behind Boss so every 3D boss pops against bright daylight */}
                <motion.div
                  aria-hidden="true"
                  animate={{ scale: [1, 1.12, 1], opacity: [0.68, 0.98, 0.68] }}
                  transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                  className="absolute inset-[2%] rounded-full blur-md"
                  style={{
                    background: `radial-gradient(circle at 50% 56%, rgba(15,23,42,0.52) 0%, ${auraColor} 45%, transparent 74%)`,
                  }}
                />
                <BossCharacter
                  themeKey={battle.themeKey}
                  avatarEmoji={battle.avatarEmoji}
                  isFinal={isFinal}
                  state={bossFighterState}
                  facing="left"
                />
                {heroStrike && (
                  <motion.div
                    key={heroStrike.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0, 0.9, 0] }}
                    transition={{ duration: 0.72, times: [0, 0.48, 0.58, 1] }}
                    className="pointer-events-none absolute inset-[8%] rounded-full bg-amber-200/85 mix-blend-screen blur-md"
                  />
                )}
                {/* Boss Dark Arcane Block Barrier on wrong answer */}
                {bossStrike && (
                  <motion.svg
                    key={`block-arc-${bossStrike.id}`}
                    viewBox="0 0 80 120"
                    className="pointer-events-none absolute -left-5 top-1/2 z-30 h-[86%] w-12 -translate-y-1/2 overflow-visible"
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: [0, 1, 0.9, 0], scale: [0.75, 1.08, 1, 0.92] }}
                    transition={{ duration: 0.38, delay: BLOCK_AT - 0.04, times: [0, 0.25, 0.7, 1] }}
                    aria-hidden="true"
                  >
                    <path
                      d="M46 10 Q10 60 46 110"
                      fill="none"
                      stroke="#C084FC"
                      strokeWidth="10"
                      strokeLinecap="round"
                      opacity="0.45"
                    />
                    <path
                      d="M46 10 Q10 60 46 110"
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M46 16 Q16 60 46 104"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </motion.svg>
                )}
              </motion.div>
            </motion.div>

            {bossStrike && (
              <>
                <Burst
                  key={`blk-b-${bossStrike.id}`}
                  color="#E879F9"
                  count={10}
                  radius={36}
                  delay={BLOCK_AT}
                  className="left-[12%] top-[52%]"
                />
                <motion.span
                  key={`blk-lbl-${bossStrike.id}`}
                  initial={{ opacity: 0, y: 6, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [6, -6, -12, -18], scale: [0.85, 1.05, 1, 0.95] }}
                  transition={{ duration: 0.65, delay: BLOCK_AT - 0.02, times: [0, 0.2, 0.72, 1] }}
                  className="pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 rounded-full border border-fuchsia-200/80 bg-slate-950/85 px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-fuchsia-200 shadow-md"
                >
                  {t('boss.blockedLabel', 'BLOCKED')}
                </motion.span>
              </>
            )}

            {heroStrike && (
              <>
                <Burst
                  key={`bb-${heroStrike.id}`}
                  color={heroStrike.critical ? '#FDE047' : spellColor}
                  count={heroStrike.critical ? 14 : 10}
                  radius={heroStrike.critical ? 52 : 38}
                  delay={IMPACT_AT}
                  className="left-1/2 top-[52%]"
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

            {outcome === 'victory' && (
              <>
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.35 }}
                  animate={{ opacity: [0, 0.95, 0], scale: [0.35, 1.45, 2.2] }}
                  transition={{ duration: isFinal ? 1.05 : 0.75, delay: 0.2, ease: 'easeOut' }}
                  className={`pointer-events-none absolute left-1/2 top-1/2 z-20 -ml-14 -mt-14 h-28 w-28 rounded-full border-4 ${
                    isFinal
                      ? 'border-amber-300 shadow-[0_0_32px_rgba(251,191,36,0.95)]'
                      : 'border-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.85)]'
                  }`}
                />
                {isFinal && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.25 }}
                    animate={{ opacity: [0, 0.85, 0], scale: [0.25, 1.9, 2.7] }}
                    transition={{ duration: 1.2, delay: 0.32, ease: 'easeOut' }}
                    className="pointer-events-none absolute left-1/2 top-1/2 z-20 -ml-14 -mt-14 h-28 w-28 rounded-full border-2 border-white shadow-[0_0_36px_rgba(255,255,255,0.95)]"
                  />
                )}
                {SHARDS.map((s) => (
                  <motion.span
                    key={s.id}
                    aria-hidden="true"
                    initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
                    animate={{
                      x: isFinal ? s.x * 1.45 : s.x,
                      y: isFinal ? s.y * 1.45 : s.y,
                      opacity: [0, 1, 0],
                      rotate: s.r,
                    }}
                    transition={{ duration: isFinal ? 1.15 : 0.95, delay: 0.25, ease: 'easeOut' }}
                    className={`absolute left-1/2 top-1/2 z-20 ${
                      isFinal ? 'h-3.5 w-3' : 'h-2.5 w-2'
                    } bg-gradient-to-br from-amber-100 via-yellow-300 to-sky-400 shadow-[0_0_10px_rgba(253,224,71,0.9)]`}
                    style={{ clipPath: 'polygon(50% 0, 100% 100%, 0 70%)' }}
                  />
                ))}
              </>
            )}
          </div>

          {/* 7. Hero Elemental Spell Projectile (fires on BOTH right and wrong answers!) */}
          {(heroStrike || bossStrike) && (
            <>
              <div className="pointer-events-none absolute left-[24%] right-[25%] top-[56%] z-20 h-0">
                <motion.div
                  key={`slash-${(heroStrike ?? bossStrike)!.id}`}
                  className="h-0 w-full"
                  initial={{ x: '0%', opacity: 0 }}
                  animate={{ x: ['0%', '100%'], opacity: [0, 1, 1, 0] }}
                  transition={{
                    duration: PROJECTILE_DURATION,
                    delay: PROJECTILE_DELAY,
                    ease: 'easeIn',
                    opacity: {
                      duration: PROJECTILE_DURATION + 0.05,
                      delay: PROJECTILE_DELAY,
                      times: [0, 0.15, 0.85, 1],
                    },
                  }}
                >
                  {activeSpell === 'electric' && (
                    <motion.svg
                      viewBox="0 0 64 40"
                      className="-ml-8 -mt-5 h-10 w-16 drop-shadow-[0_0_12px_rgba(254,240,138,0.95)]"
                      initial={{ scale: 0.9 }}
                      animate={{ scale: 1.18 }}
                      transition={{ duration: PROJECTILE_DURATION, delay: PROJECTILE_DELAY }}
                      aria-hidden="true"
                    >
                      <polyline
                        points="4,22 20,8 30,26 44,10 60,18"
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="8"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        opacity="0.55"
                      />
                      <polyline
                        points="4,22 20,8 30,26 44,10 60,18"
                        fill="none"
                        stroke="#FEF08A"
                        strokeWidth="4"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                      <polyline
                        points="4,22 20,8 30,26 44,10 60,18"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </motion.svg>
                  )}
                  {activeSpell === 'flame' && (
                    <motion.svg
                      viewBox="0 0 56 40"
                      className="-ml-7 -mt-5 h-10 w-14 drop-shadow-[0_0_14px_rgba(251,146,60,0.95)]"
                      initial={{ scale: 0.85 }}
                      animate={{ scale: 1.22 }}
                      transition={{ duration: PROJECTILE_DURATION, delay: PROJECTILE_DELAY }}
                      aria-hidden="true"
                    >
                      <path
                        d="M2,20 C14,6 32,4 54,20 C32,36 14,34 2,20 Z"
                        fill="#EF4444"
                      />
                      <path
                        d="M12,20 C20,10 34,10 48,20 C34,30 20,30 12,20 Z"
                        fill="#FB923C"
                      />
                      <ellipse cx="32" cy="20" rx="10" ry="6" fill="#FEF9C3" />
                    </motion.svg>
                  )}
                  {activeSpell === 'frost' && (
                    <motion.svg
                      viewBox="0 0 56 40"
                      className="-ml-7 -mt-5 h-10 w-14 drop-shadow-[0_0_12px_rgba(103,232,249,0.95)]"
                      initial={{ scale: 0.9 }}
                      animate={{ scale: 1.15 }}
                      transition={{ duration: PROJECTILE_DURATION, delay: PROJECTILE_DELAY }}
                      aria-hidden="true"
                    >
                      <polygon
                        points="2,20 24,8 54,20 24,32"
                        fill="#67E8F9"
                        stroke="#FFFFFF"
                        strokeWidth="1.6"
                      />
                      <polygon points="16,20 28,13 46,20 28,27" fill="#E0F2FE" />
                    </motion.svg>
                  )}
                  {activeSpell === 'arcane' && (
                    <motion.svg
                      viewBox="0 0 48 48"
                      className="-ml-6 -mt-6 h-12 w-12 drop-shadow-[0_0_12px_rgba(196,181,253,0.95)]"
                      initial={{ rotate: -28, scale: 0.9 }}
                      animate={{ rotate: 22, scale: 1.15 }}
                      transition={{ duration: PROJECTILE_DURATION, delay: PROJECTILE_DELAY }}
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id={`${uid}-slash`} x1="0" y1="1" x2="1" y2="0">
                          <stop offset="0%" stopColor="#EDE9FE" stopOpacity="0.15" />
                          <stop offset="50%" stopColor={heroStrike?.critical ? '#FDE047' : '#A78BFA'} />
                          <stop offset="100%" stopColor="#FFFFFF" />
                        </linearGradient>
                      </defs>
                      <polygon points="24,4 32,16 44,24 32,32 24,44 16,32 4,24 16,16" fill={`url(#${uid}-slash)`} />
                    </motion.svg>
                  )}
                </motion.div>
              </div>
              {heroStrike && (activeSpell === 'electric' || heroStrike.critical || combo >= 2) && (
                <svg
                  key={`bolt-${heroStrike.id}`}
                  viewBox="0 0 400 180"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 z-[18] h-full w-full"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M95 112 L145 92 L175 110 L218 82 L248 102 L286 78 L314 96"
                    fill="none"
                    stroke={heroStrike.critical || activeSpell === 'electric' ? '#F59E0B' : spellColor}
                    strokeOpacity="0.6"
                    strokeWidth="7"
                    strokeLinejoin="round"
                    strokeDasharray="300"
                    style={{ filter: 'blur(3px)' }}
                    initial={{ strokeDashoffset: 300, opacity: 0 }}
                    animate={{ strokeDashoffset: [300, 0, 0], opacity: [0, 1, 0] }}
                    transition={{ duration: 0.48, delay: PROJECTILE_DELAY - 0.02 }}
                  />
                  <motion.path
                    d="M95 112 L145 92 L175 110 L218 82 L248 102 L286 78 L314 96"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                    strokeDasharray="300"
                    initial={{ strokeDashoffset: 300, opacity: 0 }}
                    animate={{ strokeDashoffset: [300, 0, 0], opacity: [0, 1, 0] }}
                    transition={{ duration: 0.48, delay: PROJECTILE_DELAY - 0.02 }}
                  />
                </svg>
              )}
              {/* Crisp Silksong hit-stop screen flash on critical strike */}
              {heroStrike?.critical && (
                <motion.div
                  key={`hitstop-${heroStrike.id}`}
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.55, 0] }}
                  transition={{ duration: 0.24, delay: IMPACT_AT - 0.02, ease: 'easeOut' }}
                  className="pointer-events-none absolute inset-0 z-30 bg-gradient-to-r from-amber-100/75 via-white/90 to-sky-100/75"
                />
              )}
            </>
          )}

          {/* 8. Sleek Boss Counter Energy Lance (fires AFTER blocking the hero's spell) */}
          {bossStrike && (
            <div className="pointer-events-none absolute left-[22%] right-[24%] top-[56%] z-20 h-0">
              <motion.div
                key={`counter-lance-${bossStrike.id}`}
                className="flex h-0 w-full justify-end"
                initial={{ x: '0%', opacity: 0 }}
                animate={{ x: ['0%', '-100%'], opacity: [0, 1, 1, 0] }}
                transition={{
                  duration: COUNTER_DURATION,
                  delay: COUNTER_DELAY,
                  ease: 'easeIn',
                  opacity: {
                    duration: COUNTER_DURATION + 0.05,
                    delay: COUNTER_DELAY,
                    times: [0, 0.15, 0.85, 1],
                  },
                }}
              >
                <svg
                  viewBox="0 0 84 32"
                  className="-mr-6 -mt-4 h-8 w-20 drop-shadow-[0_0_14px_rgba(244,63,94,0.9)]"
                  aria-hidden="true"
                >
                  <polygon points="0,16 32,6 82,16 32,26" fill="#E11D48" />
                  <polygon points="8,16 34,10 72,16 34,22" fill="#A855F7" />
                  <polygon points="14,16 36,13 58,16 36,19" fill="#FFF1F2" />
                </svg>
              </motion.div>
            </div>
          )}

          {/* Final Boss Victory Supernova Screen Flash */}
          {outcome === 'victory' && isFinal && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.72, 0.22, 0] }}
              transition={{ duration: 0.85, delay: 0.22, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 z-30 bg-gradient-to-r from-amber-100/80 via-white/95 to-yellow-100/80"
            />
          )}

          {/* Ambush critical golden-filigree frame pulse */}
          {isAmbushStep && !outcome && (
            <motion.div
              aria-hidden="true"
              animate={{ opacity: [0.22, 0.58, 0.22] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="pointer-events-none absolute inset-0 z-20 rounded-2xl ring-2 ring-inset ring-amber-300/85 shadow-[inset_0_0_24px_rgba(251,191,36,0.45)]"
            />
          )}
        </motion.div>

        {/* Battle HUD row: heal potion (only appears after 2 wrong answers) + mute */}
        <div className="flex min-h-[28px] items-center justify-between gap-2">
          <AnimatePresence>
            {potionState === 'ready' ? (
              <motion.div
                key="potion-ready-pill"
                initial={{ opacity: 0, scale: 0.8, x: -10 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                data-testid="boss-heal-potion-btn"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-500/25 px-3 py-1 font-display text-[11px] font-bold text-emerald-100 shadow-[0_0_14px_rgba(52,211,153,0.45)]"
              >
                <FlaskConical className="h-3.5 w-3.5 animate-bounce text-emerald-300" />
                <span>{t('boss.healPotionReady', 'Heal Potion Ready')}</span>
                <span className="font-mono text-[10px] text-emerald-200">+{potionHeal} HP</span>
              </motion.div>
            ) : (
              <span key="potion-hidden" />
            )}
          </AnimatePresence>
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
