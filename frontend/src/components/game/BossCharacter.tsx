import { motion } from 'framer-motion';
import { memo, useId } from 'react';

export type BossCharacterKey =
  | 'sentinel'
  | 'dragon'
  | 'warden'
  | 'phantom'
  | 'titan'
  | 'overlord'
  | 'serpent'
  | 'architect';

export interface BossPreset {
  key: BossCharacterKey;
  themeKey: string;
  avatarEmoji: string;
  nameEn: string;
  nameFr: string;
  accent: string;
  bgGradient: string;
  maxHp: number;
  xpReward: number;
  coinsReward: number;
}

export const BOSS_ROSTER: BossPreset[] = [
  {
    key: 'sentinel',
    themeKey: 'sentinel',
    avatarEmoji: '🛡️',
    nameEn: 'Iron Sentinel',
    nameFr: 'Sentinelle de Fer',
    accent: '#38BDF8',
    bgGradient: 'from-slate-800 via-sky-950 to-slate-900',
    maxHp: 120,
    xpReward: 150,
    coinsReward: 50,
  },
  {
    key: 'dragon',
    themeKey: 'dragon',
    avatarEmoji: '🐉',
    nameEn: 'Frost Hydragon',
    nameFr: 'Hydragon des Flux',
    accent: '#22D3EE',
    bgGradient: 'from-cyan-950 via-blue-950 to-slate-950',
    maxHp: 140,
    xpReward: 175,
    coinsReward: 60,
  },
  {
    key: 'warden',
    themeKey: 'warden',
    avatarEmoji: '⚔️',
    nameEn: 'Arcane Warden',
    nameFr: 'Gardien Arcanique',
    accent: '#A855F7',
    bgGradient: 'from-violet-950 via-purple-950 to-slate-950',
    maxHp: 150,
    xpReward: 200,
    coinsReward: 70,
  },
  {
    key: 'phantom',
    themeKey: 'phantom',
    avatarEmoji: '👻',
    nameEn: 'Trigger Phantom',
    nameFr: 'Spectre des Triggers',
    accent: '#F59E0B',
    bgGradient: 'from-amber-950 via-slate-900 to-indigo-950',
    maxHp: 160,
    xpReward: 225,
    coinsReward: 80,
  },
  {
    key: 'titan',
    themeKey: 'titan',
    avatarEmoji: '🔥',
    nameEn: 'Molten Titan',
    nameFr: 'Titan de Lave',
    accent: '#FB7185',
    bgGradient: 'from-rose-950 via-red-950 to-slate-950',
    maxHp: 180,
    xpReward: 250,
    coinsReward: 90,
  },
  {
    key: 'overlord',
    themeKey: 'citadel',
    avatarEmoji: '👑',
    nameEn: 'Citadel Overlord',
    nameFr: 'Souverain de la Citadelle',
    accent: '#FBBF24',
    bgGradient: 'from-amber-950 via-purple-950 to-slate-950',
    maxHp: 250,
    xpReward: 400,
    coinsReward: 150,
  },
  {
    key: 'serpent',
    themeKey: 'serpent',
    avatarEmoji: '🐍',
    nameEn: 'Arcane Serpent',
    nameFr: 'Serpent Arcanique',
    accent: '#C084FC',
    bgGradient: 'from-fuchsia-950 via-indigo-950 to-slate-950',
    maxHp: 130,
    xpReward: 160,
    coinsReward: 55,
  },
  {
    key: 'architect',
    themeKey: 'architect',
    avatarEmoji: '⚙️',
    nameEn: 'Mecha Architect',
    nameFr: 'Architecte Méca',
    accent: '#F97316',
    bgGradient: 'from-stone-900 via-amber-950 to-slate-950',
    maxHp: 150,
    xpReward: 180,
    coinsReward: 65,
  },
];

export function resolveBossCharacterKey(
  themeKey?: string | null,
  avatarEmoji?: string | null,
  isFinal?: boolean
): BossCharacterKey {
  if (isFinal) return 'overlord';
  const tk = (themeKey ?? '').toLowerCase();
  if (tk === 'sentinel' || tk === 'emerald') return 'sentinel';
  if (tk === 'dragon' || tk === 'sky') return 'dragon';
  if (tk === 'warden' || tk === 'violet') return 'warden';
  if (tk === 'phantom' || tk === 'amber') return 'phantom';
  if (tk === 'titan' || tk === 'rose') return 'titan';
  if (tk === 'citadel' || tk === 'overlord') return 'overlord';
  if (tk === 'serpent') return 'serpent';
  if (tk === 'architect') return 'architect';

  switch (avatarEmoji) {
    case '🛡️':
      return 'sentinel';
    case '🐉':
      return 'dragon';
    case '⚔️':
      return 'warden';
    case '👻':
      return 'phantom';
    case '🔥':
      return 'titan';
    case '👑':
      return 'overlord';
    case '🐍':
      return 'serpent';
    case '☕':
    case '🗄️':
    case '⚙️':
      return 'architect';
    default:
      return 'warden';
  }
}

interface BossCharacterProps {
  themeKey?: string | null;
  avatarEmoji?: string | null;
  isFinal?: boolean;
  className?: string;
}

/**
 * Full-body distinct illustrated SVG boss sprites — used in BattleStage, AdventureCourseMap, and Course Studio.
 */
export const BossCharacter = memo(function BossCharacter({
  themeKey,
  avatarEmoji,
  isFinal = false,
  className = 'h-full w-full',
}: BossCharacterProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const kind = resolveBossCharacterKey(themeKey, avatarEmoji, isFinal);

  return (
    <svg viewBox="0 0 120 124" className={`${className} overflow-visible`} aria-hidden="true">
      <defs>
        <filter id={`${uid}-g`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="60" cy="118" rx="34" ry="5" fill="rgba(0,0,0,0.42)" />

      {kind === 'sentinel' && (
        <g>
          {/* Armored Golem Sentinel with Runic Tower Shield */}
          <defs>
            <linearGradient id={`${uid}-s1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id={`${uid}-s2`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          {/* Massive Pauldrons */}
          <path d="M16 54 Q20 34 40 38 L44 64 L18 66 Z" fill={`url(#${uid}-s1)`} stroke="#38BDF8" strokeWidth="1.8" />
          <path d="M104 54 Q100 34 80 38 L76 64 L102 66 Z" fill={`url(#${uid}-s1)`} stroke="#38BDF8" strokeWidth="1.8" />
          {/* Armored Torso & Legs */}
          <rect x="38" y="88" width="16" height="24" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
          <rect x="66" y="88" width="16" height="24" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
          <path d="M32 42 L88 42 L82 94 L38 94 Z" fill={`url(#${uid}-s1)`} stroke="#94A3B8" strokeWidth="1.5" />
          {/* Core Rune */}
          <motion.polygon
            points="60,52 70,66 60,80 50,66"
            fill={`url(#${uid}-s2)`}
            filter={`url(#${uid}-g)`}
            animate={{ opacity: [0.7, 1, 0.7] }}
            transition={{ repeat: Infinity, duration: 2 }}
          />
          {/* Helmet + Glowing Visor */}
          <path d="M40 42 L44 16 L60 10 L76 16 L80 42 Z" fill="#334155" stroke="#94A3B8" strokeWidth="1.5" />
          <rect x="47" y="25" width="26" height="6" rx="3" fill="#38BDF8" filter={`url(#${uid}-g)`} />
          {/* Tower Shield */}
          <path d="M8 58 L36 52 L34 94 L20 104 L10 92 Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.4" />
          <path d="M22 60 L22 92 M14 72 L30 72" stroke="#7DD3FC" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}

      {kind === 'dragon' && (
        <g>
          {/* Winged Frost & Sky Hydragon */}
          <defs>
            <linearGradient id={`${uid}-d1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
          </defs>
          {/* Spread Wings */}
          <motion.g animate={{ rotate: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 2.2 }} style={{ transformOrigin: '44px 62px' }}>
            <path d="M46 60 L6 22 L14 58 L8 74 L42 74 Z" fill="#0369A1" stroke="#38BDF8" strokeWidth="1.5" />
          </motion.g>
          <motion.g animate={{ rotate: [0, 3, 0] }} transition={{ repeat: Infinity, duration: 2.2 }} style={{ transformOrigin: '76px 62px' }}>
            <path d="M74 60 L114 22 L106 58 L112 74 L78 74 Z" fill="#0369A1" stroke="#38BDF8" strokeWidth="1.5" />
          </motion.g>
          {/* Tail */}
          <path d="M76 96 Q104 98 108 82 Q98 92 80 86 Z" fill="#0EA5E9" />
          {/* Scaled Body */}
          <path d="M38 112 Q36 62 60 44 Q84 62 82 112 Z" fill={`url(#${uid}-d1)`} stroke="#38BDF8" strokeWidth="1.8" />
          <path d="M50 62 L70 62 M48 74 L72 74 M46 86 L74 86 M46 98 L74 98" stroke="#7DD3FC" strokeOpacity="0.65" strokeWidth="2.2" strokeLinecap="round" />
          {/* Dragon Head + Horns */}
          <path d="M46 28 L34 6 L52 20 Z" fill="#E0F2FE" />
          <path d="M74 28 L86 6 L68 20 Z" fill="#E0F2FE" />
          <path d="M40 38 Q42 16 60 16 Q78 16 80 38 L72 50 L48 50 Z" fill="#0284C7" stroke="#7DD3FC" strokeWidth="1.6" />
          {/* Glowing Eyes */}
          <polygon points="48,30 57,33 48,36" fill="#FDE047" filter={`url(#${uid}-g)`} />
          <polygon points="72,30 63,33 72,36" fill="#FDE047" filter={`url(#${uid}-g)`} />
          {/* Fangs */}
          <path d="M52 46 L55 52 L58 46 M62 46 L65 52 L68 46" fill="#FFFFFF" />
        </g>
      )}

      {kind === 'warden' && (
        <g>
          {/* Floating Arcane Spellblade Warden */}
          <defs>
            <linearGradient id={`${uid}-w1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6D28D9" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
          </defs>
          {/* Floating Runic Halo */}
          <motion.circle
            cx="60"
            cy="36"
            r="26"
            fill="none"
            stroke="#C084FC"
            strokeWidth="2"
            strokeDasharray="6 4"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 12, ease: 'linear' }}
            style={{ transformOrigin: '60px 36px' }}
          />
          {/* Twin Orbiting Blades */}
          <path d="M18 28 L24 22 L30 78 L24 84 L18 78 Z" fill="#E9D5FF" stroke="#A855F7" strokeWidth="1.5" />
          <path d="M102 28 L96 22 L90 78 L96 84 L102 78 Z" fill="#E9D5FF" stroke="#A855F7" strokeWidth="1.5" />
          {/* Cloak & Armor */}
          <path d="M30 112 Q34 58 60 44 Q86 58 90 112 L74 102 L60 114 L46 102 Z" fill={`url(#${uid}-w1)`} stroke="#C084FC" strokeWidth="1.6" />
          {/* Masked Crowned Head */}
          <path d="M44 44 L48 16 L60 8 L72 16 L76 44 L60 52 Z" fill="#1E1B4B" stroke="#C084FC" strokeWidth="1.8" />
          <circle cx="53" cy="32" r="3" fill="#F0ABFC" filter={`url(#${uid}-g)`} />
          <circle cx="67" cy="32" r="3" fill="#F0ABFC" filter={`url(#${uid}-g)`} />
          <path d="M60 58 L68 74 L60 90 L52 74 Z" fill="#A855F7" filter={`url(#${uid}-g)`} />
        </g>
      )}

      {kind === 'phantom' && (
        <g>
          {/* Spectral Trigger Phantom Wraith */}
          <defs>
            <linearGradient id={`${uid}-p1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#312E81" />
              <stop offset="100%" stopColor="#090D16" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          {/* Orbiting Ghostly Wisps */}
          <motion.circle cx="20" cy="48" r="5" fill="#FBBF24" filter={`url(#${uid}-g)`} animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2 }} />
          <motion.circle cx="100" cy="54" r="4.5" fill="#F59E0B" filter={`url(#${uid}-g)`} animate={{ y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 2.4 }} />
          {/* Tattered Spectral Body */}
          <path d="M28 106 Q26 50 60 20 Q94 50 92 106 L78 94 L68 112 L60 96 L52 112 L42 94 Z" fill={`url(#${uid}-p1)`} stroke="#F59E0B" strokeWidth="1.8" />
          {/* Spectral Hood & Skull Mask */}
          <ellipse cx="60" cy="40" rx="16" ry="18" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.5" />
          <path d="M46 28 L34 10 L52 22 Z M74 28 L86 10 L68 22 Z" fill="#F59E0B" />
          {/* Burning Eyes + Grin */}
          <circle cx="53" cy="38" r="3.4" fill="#FDE047" filter={`url(#${uid}-g)`} />
          <circle cx="67" cy="38" r="3.4" fill="#FDE047" filter={`url(#${uid}-g)`} />
          <path d="M51 48 L55 45 L60 49 L65 45 L69 48" stroke="#FDE047" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {kind === 'titan' && (
        <g>
          {/* Molten Obsidian Flame Titan */}
          <defs>
            <linearGradient id={`${uid}-t1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#450A0A" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
          </defs>
          {/* Flame Crown */}
          <motion.path
            d="M40 24 Q46 2 54 18 Q60 0 66 18 Q74 2 80 24 Z"
            fill="#F97316"
            filter={`url(#${uid}-g)`}
            animate={{ scaleY: [1, 1.15, 1] }}
            transition={{ repeat: Infinity, duration: 1.4 }}
            style={{ transformOrigin: '60px 24px' }}
          />
          {/* Hulking Obsidian Shoulders & Fists */}
          <path d="M12 52 L34 34 L42 74 L16 82 Z" fill="#292524" stroke="#FB7185" strokeWidth="2" />
          <path d="M108 52 L86 34 L78 74 L104 82 Z" fill="#292524" stroke="#FB7185" strokeWidth="2" />
          {/* Magma Torso */}
          <path d="M30 38 L90 38 L82 110 L38 110 Z" fill={`url(#${uid}-t1)`} stroke="#F97316" strokeWidth="2" />
          {/* Glowing Lava Cracks */}
          <path d="M44 54 L60 66 L76 54 M60 66 L60 96 M48 80 L60 88 L72 80" stroke="#FDBA74" strokeWidth="2.8" fill="none" filter={`url(#${uid}-g)`} />
          {/* Head */}
          <path d="M44 40 L48 18 L72 18 L76 40 Z" fill="#1C1917" stroke="#FB7185" strokeWidth="1.8" />
          <polygon points="50,28 58,31 50,34" fill="#FDE047" filter={`url(#${uid}-g)`} />
          <polygon points="70,28 62,31 70,34" fill="#FDE047" filter={`url(#${uid}-g)`} />
        </g>
      )}

      {kind === 'overlord' && (
        <g>
          {/* Regal Final Boss: Citadel Overlord */}
          <defs>
            <linearGradient id={`${uid}-o1`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#581C87" />
              <stop offset="55%" stopColor="#3B0764" />
              <stop offset="100%" stopColor="#090514" />
            </linearGradient>
          </defs>
          {/* Imperial Cape */}
          <path d="M14 114 Q20 52 60 36 Q100 52 106 114 Z" fill={`url(#${uid}-o1)`} stroke="#FBBF24" strokeWidth="2.2" />
          {/* Horns */}
          <path d="M42 28 Q22 18 18 2 Q32 14 46 20 Z" fill="#FDE68A" stroke="#B45309" strokeWidth="1" />
          <path d="M78 28 Q98 18 102 2 Q88 14 74 20 Z" fill="#FDE68A" stroke="#B45309" strokeWidth="1" />
          {/* Jeweled Crown */}
          <path d="M42 20 L46 4 L53 13 L60 1 L67 13 L74 4 L78 20 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />
          <circle cx="60" cy="11" r="2.4" fill="#F43F5E" />
          {/* Head + Glowing Eyes */}
          <path d="M42 50 Q42 20 60 18 Q78 20 78 50 L60 56 Z" fill="#120A24" stroke="#FBBF24" strokeWidth="1.6" />
          <polygon points="48,34 57,37 48,39" fill="#FDE047" filter={`url(#${uid}-g)`} />
          <polygon points="72,34 63,37 72,39" fill="#FDE047" filter={`url(#${uid}-g)`} />
          {/* Chest Crest & Scepter */}
          <polygon points="60,62 72,78 60,94 48,78" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" filter={`url(#${uid}-g)`} />
          <line x1="98" y1="24" x2="98" y2="112" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="98" cy="22" r="7" fill="#F43F5E" stroke="#FDE68A" strokeWidth="2" filter={`url(#${uid}-g)`} />
        </g>
      )}

      {kind === 'serpent' && (
        <g>
          {/* Coiled Arcane Serpent */}
          <path d="M24 108 Q60 118 96 108 Q84 92 60 96 Q36 92 24 108 Z" fill="#4C1D95" stroke="#C084FC" strokeWidth="2" />
          <path d="M32 94 Q60 102 88 94 Q78 78 60 82 Q42 78 32 94 Z" fill="#5B21B6" stroke="#C084FC" strokeWidth="1.8" />
          {/* Cobra Hood */}
          <path d="M30 46 Q30 16 60 14 Q90 16 90 46 Q82 74 60 80 Q38 74 30 46 Z" fill="#2E1065" stroke="#E879F9" strokeWidth="2" />
          <path d="M46 28 Q60 22 74 28 L68 62 L52 62 Z" fill="#6D28D9" />
          <circle cx="52" cy="38" r="3.5" fill="#FDE047" filter={`url(#${uid}-g)`} />
          <circle cx="68" cy="38" r="3.5" fill="#FDE047" filter={`url(#${uid}-g)`} />
          <path d="M54 50 L56 58 L58 50 M62 50 L64 58 L66 50" fill="#FFFFFF" />
        </g>
      )}

      {kind === 'architect' && (
        <g>
          {/* Mecha Architect Automaton */}
          <motion.circle
            cx="60"
            cy="64"
            r="38"
            fill="none"
            stroke="#F59E0B"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeDasharray="8 6"
            animate={{ rotate: -360 }}
            transition={{ repeat: Infinity, duration: 14, ease: 'linear' }}
            style={{ transformOrigin: '60px 64px' }}
          />
          <rect x="34" y="42" width="52" height="52" rx="10" fill="#1E293B" stroke="#F59E0B" strokeWidth="2.2" />
          <circle cx="60" cy="68" r="13" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx="60" cy="68" r="6" fill="#38BDF8" filter={`url(#${uid}-g)`} />
          <rect x="42" y="16" width="36" height="22" rx="6" fill="#334155" stroke="#F59E0B" strokeWidth="2" />
          <rect x="48" y="24" width="24" height="6" rx="3" fill="#FBBF24" filter={`url(#${uid}-g)`} />
          <rect x="40" y="96" width="14" height="18" rx="4" fill="#334155" stroke="#F59E0B" strokeWidth="1.4" />
          <rect x="66" y="96" width="14" height="18" rx="4" fill="#334155" stroke="#F59E0B" strokeWidth="1.4" />
        </g>
      )}
    </svg>
  );
});
