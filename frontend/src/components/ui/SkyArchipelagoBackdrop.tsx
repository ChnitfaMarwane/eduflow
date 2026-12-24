import { motion, useReducedMotion } from 'framer-motion';
import { memo, useId } from 'react';

export interface SkyArchipelagoBackdropProps {
  accent?: 'student' | 'professor';
  variant?: 'hero' | 'showcase' | 'arena' | 'auth';
  /** Optional horizontal parallax offset (px) synced to 3D showcase camera rotation */
  parallaxX?: number;
  className?: string;
}

const CLOUD_DECK = [
  { top: '8%', width: 205, dur: '38s', delay: '-6s', opacity: 0.78 },
  { top: '24%', width: 255, dur: '48s', delay: '-20s', opacity: 0.62 },
  { top: '50%', width: 185, dur: '42s', delay: '-12s', opacity: 0.46 },
];

const LIGHT_SPARKLES = [
  { left: '14%', top: '72%', size: 7, delay: '0s', dur: '10s' },
  { left: '34%', top: '80%', size: 9, delay: '1.7s', dur: '12s' },
  { left: '56%', top: '74%', size: 6, delay: '0.8s', dur: '9.5s' },
  { left: '76%', top: '82%', size: 8, delay: '2.3s', dur: '11.5s' },
  { left: '89%', top: '68%', size: 7, delay: '1.1s', dur: '10.5s' },
];

/**
 * EduFlow's hybrid Daylight Adventure backdrop:
 * Combines the lush rolling emerald/indigo hills with sunlit diagonal god-rays,
 * drifting clouds, and robust, grounded hillside stone citadel & academy architecture.
 */
export const SkyArchipelagoBackdrop = memo(function SkyArchipelagoBackdrop({
  accent = 'student',
  variant = 'hero',
  parallaxX = 0,
  className = '',
}: SkyArchipelagoBackdropProps) {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion() ?? false;
  const isProf = accent === 'professor';
  const isArena = variant === 'arena';

  const hillFar = isProf ? '#C7D2FE' : '#BBF7D0';
  const hillMid = isProf ? '#A5B4FC' : '#86EFAC';
  const hillNear = isProf ? '#818CF8' : '#4ADE80';

  const stoneLit = isProf ? '#EEF2FF' : '#F8FAFC';
  const stoneMid = isProf ? '#C7D2FE' : '#E2E8F0';
  const stoneShadow = isProf ? '#818CF8' : '#94A3B8';
  const roofAccent = isProf ? '#4F46E5' : '#0284C7';
  const roofDark = isProf ? '#3730A3' : '#0369A1';
  const goldTrim = isProf ? '#C4B5FD' : '#FBBF24';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      {/* LAYER 1: Warm Sun Halo + Diagonal Sunbeams */}
      <svg
        viewBox="0 0 1440 720"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id={`${uid}-sun`} cx="16%" cy="16%" r="36%">
            <stop offset="0%" stopColor={isProf ? '#F5F3FF' : '#FEF9C3'} stopOpacity="0.95" />
            <stop offset="44%" stopColor={isProf ? '#DDD6FE' : '#FDE68A'} stopOpacity="0.45" />
            <stop offset="100%" stopColor={isProf ? '#C7D2FE' : '#BAE6FD'} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-beam`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
            <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.07" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="1440" height="720" fill={`url(#${uid}-sun)`} />
        <polygon points="110,0 330,0 680,720 410,720" fill={`url(#${uid}-beam)`} />
        <polygon points="480,0 640,0 1040,720 840,720" fill={`url(#${uid}-beam)`} opacity="0.65" />
        <polygon points="900,0 1020,0 1390,720 1230,720" fill={`url(#${uid}-beam)`} opacity="0.42" />
      </svg>

      {/* LAYER 2: Drifting Fluffy Cloud Deck */}
      {!isArena &&
        CLOUD_DECK.map((c, idx) => (
          <div
            key={idx}
            className="ef-cloud-drift absolute -left-72"
            style={{
              top: c.top,
              width: `${c.width}px`,
              opacity: c.opacity,
              animationDuration: c.dur,
              animationDelay: c.delay,
            }}
          >
            <svg viewBox="0 0 220 76" className="h-auto w-full fill-white">
              <ellipse cx="66" cy="48" rx="50" ry="20" />
              <ellipse cx="114" cy="34" rx="48" ry="25" />
              <ellipse cx="164" cy="48" rx="40" ry="18" />
            </svg>
          </div>
        ))}

      {/* LAYER 3: Rising Light Sparkles */}
      {!isArena &&
        LIGHT_SPARKLES.map((m, idx) => (
          <span
            key={idx}
            className="ef-mote-rise absolute rotate-45 rounded-[2px] bg-white/85"
            style={{
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              animationDelay: m.delay,
              animationDuration: m.dur,
            }}
          />
        ))}

      {/* LAYER 4: Far Rolling Hills + Grounded Robust Stone Bastions (Slow Parallax) */}
      <motion.svg
        viewBox="0 0 1600 420"
        preserveAspectRatio="none"
        animate={reduced ? undefined : { x: parallaxX * 0.45 }}
        transition={{ type: 'spring', stiffness: 45, damping: 16 }}
        className="absolute inset-x-[-8%] bottom-0 h-[62%] w-[116%]"
      >
        {/* Distant sunlit rolling hills */}
        <path
          fill={hillFar}
          opacity="0.88"
          d="M0,245 C220,155 420,175 640,228 C860,280 1080,145 1320,192 C1450,218 1540,185 1600,175 L1600,420 L0,420 Z"
        />

        {/* LEFT ROBUST HILLSIDE CITADEL BASTION (anchored solidly into the left hill) */}
        <g transform="translate(55, 118)">
          {/* Thick stepped stone foundation buttresses */}
          <polygon points="0,175 215,175 200,72 18,72" fill={stoneMid} />
          <polygon points="118,175 215,175 200,72 118,72" fill={stoneShadow} opacity="0.42" />
          {/* Heavy stone battlements */}
          <rect x="12" y="56" width="194" height="18" rx="3" fill={stoneLit} />
          <rect x="20" y="44" width="24" height="14" rx="2" fill={stoneLit} />
          <rect x="58" y="44" width="24" height="14" rx="2" fill={stoneLit} />
          <rect x="136" y="44" width="24" height="14" rx="2" fill={stoneLit} />
          <rect x="174" y="44" width="24" height="14" rx="2" fill={stoneLit} />
          {/* Sturdy central keep tower */}
          <rect x="64" y="-8" width="90" height="72" fill={stoneLit} />
          <rect x="112" y="-8" width="42" height="72" fill={stoneMid} />
          {/* Pitched royal roof + gold finial */}
          <polygon points="54,-6 109,-52 164,-6" fill={roofAccent} />
          <polygon points="109,-52 164,-6 109,-6" fill={roofDark} opacity="0.7" />
          <rect x="106" y="-64" width="6" height="14" rx="2" fill={goldTrim} />
          {/* Deep arched stone doorway & windows */}
          <path d="M96,64 L96,24 Q109,12 122,24 L122,64 Z" fill={roofDark} opacity="0.6" />
          <rect x="34" y="92" width="18" height="28" rx="9" fill={stoneShadow} opacity="0.55" />
          <rect x="164" y="92" width="18" height="28" rx="9" fill={stoneShadow} opacity="0.55" />
          <rect x="14" y="72" width="190" height="4" fill={goldTrim} opacity="0.7" />
        </g>

        {/* RIGHT ROBUST ACADEMY OBSERVATORY & STONE AQUEDUCT (anchored into the right hill) */}
        <g transform="translate(1285, 112)">
          {/* Broad fortified stone base wall */}
          <polygon points="15,190 255,190 242,76 28,76" fill={stoneMid} />
          <polygon points="145,190 255,190 242,76 145,76" fill={stoneShadow} opacity="0.4" />
          {/* Heavy stone arches built into the facade */}
          <path
            d="M46,165 L46,108 Q68,90 90,108 L90,165 Z"
            fill={stoneShadow}
            opacity="0.45"
          />
          <path
            d="M114,165 L114,108 Q136,90 158,108 L158,165 Z"
            fill={stoneShadow}
            opacity="0.45"
          />
          <path
            d="M182,165 L182,108 Q204,90 226,108 L226,165 Z"
            fill={stoneShadow}
            opacity="0.45"
          />
          {/* Cornice & upper hall */}
          <rect x="22" y="64" width="228" height="14" rx="3" fill={stoneLit} />
          <rect x="52" y="6" width="166" height="58" fill={stoneLit} />
          <rect x="138" y="6" width="80" height="58" fill={stoneMid} />
          {/* Grand Academy Dome */}
          <path d="M78,6 Q135,-58 192,6 Z" fill={roofAccent} />
          <path d="M135,-58 Q170,-34 192,6 L135,6 Z" fill={roofDark} opacity="0.65" />
          <circle cx="135" cy="-30" r="8" fill={goldTrim} />
          <rect x="24" y="76" width="224" height="4" fill={goldTrim} opacity="0.7" />
        </g>
      </motion.svg>

      {/* LAYER 5: Foreground Lush Rolling Emerald/Indigo Hills hugging the buildings (Deeper Parallax) */}
      <motion.svg
        viewBox="0 0 1600 320"
        preserveAspectRatio="none"
        animate={reduced ? undefined : { x: parallaxX }}
        transition={{ type: 'spring', stiffness: 45, damping: 16 }}
        className="absolute inset-x-[-10%] bottom-0 h-[42%] w-[120%]"
      >
        <path
          fill={hillMid}
          opacity="0.94"
          d="M0,188 C240,122 460,218 720,164 C980,110 1220,204 1460,152 C1520,138 1565,146 1600,158 L1600,320 L0,320 Z"
        />
        <path
          fill={hillNear}
          opacity="0.34"
          d="M0,238 C280,186 540,256 840,214 C1120,174 1360,242 1600,206 L1600,320 L0,320 Z"
        />
      </motion.svg>
    </div>
  );
});
