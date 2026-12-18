import { memo } from 'react';

export type BackdropVariant = 'global' | 'login' | 'map';

interface AnimatedBackdropProps {
  variant?: BackdropVariant;
  accent?: 'student' | 'professor' | 'game' | 'classic';
}

const PARTICLES = [
  { left: '5%', top: '86%', size: 12, delay: '0s', dur: '10s', shape: 'circle', tone: 0 },
  { left: '13%', top: '72%', size: 15, delay: '1.4s', dur: '13s', shape: 'diamond', tone: 1 },
  { left: '22%', top: '90%', size: 10, delay: '2.6s', dur: '11s', shape: 'circle', tone: 2 },
  { left: '31%', top: '78%', size: 14, delay: '0.7s', dur: '14s', shape: 'ring', tone: 0 },
  { left: '42%', top: '88%', size: 12, delay: '2.1s', dur: '12s', shape: 'diamond', tone: 1 },
  { left: '52%', top: '76%', size: 16, delay: '3.4s', dur: '15s', shape: 'circle', tone: 2 },
  { left: '63%', top: '92%', size: 11, delay: '1.1s', dur: '10.5s', shape: 'ring', tone: 0 },
  { left: '72%', top: '80%', size: 14, delay: '2.8s', dur: '13.5s', shape: 'diamond', tone: 1 },
  { left: '83%', top: '88%', size: 13, delay: '0.4s', dur: '11.5s', shape: 'circle', tone: 2 },
  { left: '92%', top: '74%', size: 15, delay: '1.9s', dur: '14.5s', shape: 'ring', tone: 0 },
  { left: '18%', top: '46%', size: 11, delay: '0.9s', dur: '9.5s', shape: 'diamond', tone: 2 },
  { left: '47%', top: '42%', size: 13, delay: '2.3s', dur: '11.5s', shape: 'circle', tone: 1 },
  { left: '77%', top: '48%', size: 12, delay: '3.1s', dur: '12.5s', shape: 'diamond', tone: 0 },
  { left: '88%', top: '34%', size: 14, delay: '1.5s', dur: '13s', shape: 'ring', tone: 2 },
];

const CLOUDS = [
  { top: '6%', width: 210, delay: '0s', dur: '28s', opacity: 0.8 },
  { top: '19%', width: 280, delay: '-11s', dur: '36s', opacity: 0.65 },
  { top: '36%', width: 185, delay: '-22s', dur: '31s', opacity: 0.58 },
  { top: '56%', width: 240, delay: '-6s', dur: '40s', opacity: 0.48 },
];

/**
 * Vivid, GPU-composited ambient animated backdrop for Login, Map, and Global Shell.
 * Automatically pauses when the user prefers reduced motion.
 */
export const AnimatedBackdrop = memo(function AnimatedBackdrop({
  variant = 'global',
  accent = 'game',
}: AnimatedBackdropProps) {
  const isProfessor = accent === 'professor';
  const isClassic = accent === 'classic';

  const orbA = isClassic
    ? 'bg-blue-400/30'
    : isProfessor
      ? 'bg-violet-500/45'
      : 'bg-sky-400/50';
  const orbB = isClassic
    ? 'bg-indigo-400/25'
    : isProfessor
      ? 'bg-indigo-500/45'
      : 'bg-cyan-400/45';
  const orbC = isClassic
    ? 'bg-sky-300/30'
    : isProfessor
      ? 'bg-fuchsia-400/40'
      : 'bg-amber-400/45';

  const tones = isClassic
    ? ['bg-[#0056D2]/30 border-[#0056D2]/40', 'bg-sky-500/30 border-sky-500/40', 'bg-indigo-500/25 border-indigo-500/35']
    : isProfessor
      ? ['bg-violet-500/55 border-violet-400/70', 'bg-indigo-500/55 border-indigo-400/70', 'bg-amber-400/65 border-amber-300/80']
      : ['bg-sky-500/55 border-sky-400/70', 'bg-amber-400/65 border-amber-300/80', 'bg-indigo-500/50 border-indigo-400/70'];

  const positionClass =
    variant === 'global'
      ? 'pointer-events-none fixed inset-0 z-0 overflow-hidden'
      : 'pointer-events-none absolute inset-0 z-0 overflow-hidden';

  return (
    <div aria-hidden="true" className={positionClass}>
      {/* Animated Diagonal Light Sheen */}
      <div className="ef-sheen-sweep absolute -inset-x-1/2 inset-y-0 opacity-35" />

      {/* Vivid Drifting Aurora Orbs */}
      <div
        className={`ef-orb-drift-a absolute -left-24 -top-20 h-96 w-96 rounded-full blur-3xl ${orbA}`}
      />
      <div
        className={`ef-orb-drift-b absolute -right-24 top-1/5 h-[28rem] w-[28rem] rounded-full blur-3xl ${orbB}`}
      />
      <div
        className={`ef-orb-drift-c absolute -bottom-16 left-1/3 h-80 w-80 rounded-full blur-3xl ${orbC}`}
      />

      {/* Crisp Drifting Clouds (Login + Game Global + Map) */}
      {!isClassic &&
        CLOUDS.map((c, i) => (
          <div
            key={i}
            className="ef-cloud-drift absolute -left-72 drop-shadow-[0_6px_14px_rgba(14,165,233,0.18)]"
            style={{
              top: c.top,
              width: `${c.width}px`,
              opacity: variant === 'login' ? c.opacity : c.opacity * 0.65,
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

      {/* Clearly Visible Rising Floating Particles / Diamonds / Rings */}
      {PARTICLES.map((p, idx) => {
        const tone = tones[p.tone % tones.length];
        const shapeClass =
          p.shape === 'diamond'
            ? `rotate-45 rounded-[3px] ${tone}`
            : p.shape === 'ring'
              ? `rounded-full border-2 bg-transparent ${tone}`
              : `rounded-full ${tone}`;
        return (
          <span
            key={idx}
            className={`ef-mote-rise absolute ${shapeClass}`}
            style={{
              left: p.left,
              top: p.top,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.dur,
              boxShadow: isClassic ? undefined : '0 0 14px rgba(56,189,248,0.45)',
            }}
          />
        );
      })}

      {/* Animated Flowing Dot Grid */}
      {(variant === 'map' || isClassic) && (
        <div
          className="ef-grid-drift absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'radial-gradient(circle, #0284C7 1.5px, transparent 1.5px)',
            backgroundSize: '30px 30px',
          }}
        />
      )}
    </div>
  );
});
