import { memo } from 'react';

export type BackdropVariant = 'global' | 'login' | 'map';

interface AnimatedBackdropProps {
  variant?: BackdropVariant;
  accent?: 'student' | 'professor' | 'game' | 'classic';
}

const PARTICLES = [
  { left: '6%', top: '82%', size: 6, delay: '0s', dur: '11s' },
  { left: '16%', top: '70%', size: 8, delay: '1.8s', dur: '14s' },
  { left: '28%', top: '88%', size: 5, delay: '3.2s', dur: '12s' },
  { left: '41%', top: '76%', size: 7, delay: '0.9s', dur: '15s' },
  { left: '54%', top: '90%', size: 6, delay: '2.4s', dur: '13s' },
  { left: '67%', top: '74%', size: 9, delay: '4.1s', dur: '16s' },
  { left: '78%', top: '85%', size: 5, delay: '1.2s', dur: '11.5s' },
  { left: '89%', top: '78%', size: 7, delay: '2.9s', dur: '14.5s' },
  { left: '22%', top: '42%', size: 4, delay: '0.5s', dur: '10s' },
  { left: '73%', top: '38%', size: 5, delay: '3.6s', dur: '12.5s' },
  { left: '48%', top: '52%', size: 4, delay: '1.6s', dur: '13.5s' },
  { left: '93%', top: '46%', size: 6, delay: '0.3s', dur: '15s' },
];

const CLOUDS = [
  { top: '9%', width: 170, delay: '0s', dur: '34s', opacity: 0.55 },
  { top: '22%', width: 230, delay: '-14s', dur: '44s', opacity: 0.42 },
  { top: '38%', width: 150, delay: '-26s', dur: '38s', opacity: 0.35 },
  { top: '60%', width: 200, delay: '-8s', dur: '48s', opacity: 0.28 },
];

/**
 * Lightweight, GPU-composited ambient animated backdrop for Login, Map, and Global Shell.
 * Automatically pauses when the user prefers reduced motion.
 */
export const AnimatedBackdrop = memo(function AnimatedBackdrop({
  variant = 'global',
  accent = 'game',
}: AnimatedBackdropProps) {
  const isProfessor = accent === 'professor';
  const isClassic = accent === 'classic';

  const orbA = isClassic
    ? 'bg-sky-300/20'
    : isProfessor
      ? 'bg-violet-400/35'
      : 'bg-sky-400/30';
  const orbB = isClassic
    ? 'bg-indigo-300/15'
    : isProfessor
      ? 'bg-indigo-400/30'
      : 'bg-emerald-300/30';
  const orbC = isClassic
    ? 'bg-blue-200/20'
    : isProfessor
      ? 'bg-fuchsia-300/25'
      : 'bg-amber-300/30';
  const moteColor = isClassic
    ? 'bg-[#0056D2]/20'
    : isProfessor
      ? 'bg-violet-300/75'
      : variant === 'map'
        ? 'bg-amber-300/80'
        : 'bg-white/75';

  const positionClass =
    variant === 'global'
      ? 'pointer-events-none fixed inset-0 z-0 overflow-hidden'
      : 'pointer-events-none absolute inset-0 z-0 overflow-hidden';

  return (
    <div aria-hidden="true" className={positionClass}>
      {/* Drifting Aurora / Luminous Orbs */}
      <div
        className={`ef-orb-drift-a absolute -left-24 -top-20 h-80 w-80 rounded-full blur-3xl ${orbA}`}
      />
      <div
        className={`ef-orb-drift-b absolute -right-24 top-1/4 h-96 w-96 rounded-full blur-3xl ${orbB}`}
      />
      <div
        className={`ef-orb-drift-c absolute bottom-0 left-1/3 h-72 w-72 rounded-full blur-3xl ${orbC}`}
      />

      {/* Drifting Soft Clouds (Login + Game Global + Map) */}
      {!isClassic &&
        CLOUDS.map((c, i) => (
          <div
            key={i}
            className="ef-cloud-drift absolute -left-64"
            style={{
              top: c.top,
              width: `${c.width}px`,
              opacity: variant === 'login' ? c.opacity : c.opacity * 0.55,
              animationDuration: c.dur,
              animationDelay: c.delay,
            }}
          >
            <svg viewBox="0 0 200 70" className="h-auto w-full fill-white">
              <ellipse cx="62" cy="44" rx="46" ry="20" />
              <ellipse cx="105" cy="32" rx="44" ry="24" />
              <ellipse cx="148" cy="44" rx="38" ry="18" />
            </svg>
          </div>
        ))}

      {/* Rising Floating Sparkles / Runes */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`ef-mote-rise absolute rounded-full ${moteColor}`}
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.dur,
            boxShadow: isClassic ? undefined : '0 0 10px rgba(255,255,255,0.65)',
          }}
        />
      ))}

      {/* Subtle Animated Diagonal Shimmer Grid for Map / Classic */}
      {(variant === 'map' || isClassic) && (
        <div
          className="ef-grid-shimmer absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(circle, currentColor 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
      )}
    </div>
  );
});
