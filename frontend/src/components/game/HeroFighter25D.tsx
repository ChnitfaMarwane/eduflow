import { motion, useReducedMotion } from 'framer-motion';
import { memo, useId } from 'react';

export type HeroFighterState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'windup'
  | 'attack'
  | 'hit'
  | 'victory';

export type HeroSpellType = 'electric' | 'flame' | 'frost' | 'arcane';

export type LegacyHeroSpellType = HeroSpellType | 'solar' | 'emerald';

export interface HeroFighter25DProps {
  state?: HeroFighterState;
  spell?: LegacyHeroSpellType;
  facing?: 'right' | 'left';
  className?: string;
}

function normalizeSpell(spell: LegacyHeroSpellType): HeroSpellType {
  if (spell === 'solar') return 'flame';
  if (spell === 'emerald') return 'electric';
  return spell;
}

const SPELL_PALETTES: Record<
  HeroSpellType,
  { core: string; mid: string; outer: string; accent: string }
> = {
  electric: { core: '#FFFFFF', mid: '#FEF08A', outer: '#38BDF8', accent: '#0EA5E9' },
  flame: { core: '#FEF9C3', mid: '#FB923C', outer: '#EF4444', accent: '#F97316' },
  frost: { core: '#F0F9FF', mid: '#67E8F9', outer: '#0284C7', accent: '#22D3EE' },
  arcane: { core: '#FFFFFF', mid: '#C4B5FD', outer: '#6366F1', accent: '#8B5CF6' },
};

/**
 * Low-Poly Flat-Shaded Faceted Spellcaster Adventurer — zero sword, zero shield, bare hands.
 * Both hands animate together to channel & cast distinctly sculpted elemental spells
 * (electric lightning, roaring flame, crystalline frost, astral arcane).
 */
export const HeroFighter25D = memo(function HeroFighter25D({
  state = 'idle',
  spell = 'arcane',
  facing = 'right',
  className = 'h-full w-full',
}: HeroFighter25DProps) {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion() ?? false;
  const activeSpell = normalizeSpell(spell);
  const pal = SPELL_PALETTES[activeSpell];

  const isAttack = state === 'attack';
  const isWindup = state === 'windup';
  const isHit = state === 'hit';
  const isVictory = state === 'victory';

  const bodyAnimate = reduced
    ? { y: 0, rotate: 0 }
    : isAttack
      ? { y: [0, -7, 0], rotate: [0, 8, 0] }
      : isWindup
        ? { y: 2, rotate: -5 }
        : isHit
          ? { y: [0, -5, 0], rotate: [0, -12, 0] }
          : isVictory
            ? { y: [0, -6, 0], rotate: 0 }
            : { y: [0, -2.5, 0], rotate: 0 };

  const bodyTransition =
    isAttack || isHit
      ? { duration: 0.42, ease: 'easeOut' as const }
      : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' as const };

  // Back/casting arm (bare hand — minimal, crisp spell gesture)
  const backArmAnimate = reduced
    ? { rotate: 0 }
    : isAttack
      ? { rotate: [0, -22, -6] }
      : isWindup
        ? { rotate: -8 }
        : isVictory
          ? { rotate: -18 }
          : isHit
            ? { rotate: 10 }
            : { rotate: [0, -2, 0] };

  // Front/channeling arm (bare hand — minimal, crisp spell gesture)
  const frontArmAnimate = reduced
    ? { rotate: 0 }
    : isAttack
      ? { rotate: [0, -18, -4] }
      : isWindup
        ? { rotate: -10 }
        : isVictory
          ? { rotate: -14 }
          : isHit
            ? { rotate: 8 }
            : { rotate: [0, 2, 0] };

  const armTransition =
    isAttack || isHit
      ? { duration: 0.32, ease: 'easeOut' as const }
      : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <svg
      viewBox="0 0 240 280"
      className={className}
      role="img"
      aria-label="EduFlow Spellcaster Adventurer"
      style={{
        transform: facing === 'left' ? 'scaleX(-1)' : undefined,
        overflow: 'visible',
      }}
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pal.core} stopOpacity="0.98" />
          <stop offset="48%" stopColor={pal.mid} stopOpacity="0.82" />
          <stop offset="100%" stopColor={pal.outer} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-flame-grad`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="45%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EF4444" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient id={`${uid}-frost-grad`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#0284C7" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={`${uid}-arcane-grad`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="50%" stopColor="#C4B5FD" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#6366F1" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      {/* Soft grounded shadow */}
      <ellipse cx="114" cy="262" rx="40" ry="7.5" fill="#0F172A" opacity="0.18" />

      <motion.g
        animate={bodyAnimate}
        transition={bodyTransition}
        style={{ transformOrigin: '114px 225px' }}
      >
        {/* ================================================================= */}
        {/* BACK BARE ARM (no wrist wrap, no shield — sculpted bare hand)     */}
        {/* ================================================================= */}
        <motion.g
          animate={backArmAnimate}
          transition={armTransition}
          style={{ transformOrigin: '132px 102px' }}
        >
          {/* Upper & lower bare arm facets */}
          <polygon points="128,96 144,100 153,128 140,132" fill="#F2C9A8" />
          <polygon points="144,100 153,128 146,133 137,106" fill="#DFAD87" />
          {/* Forearm tapering cleanly to bare wrist */}
          <polygon points="140,132 153,128 158,142 145,146" fill="#E8BA96" />
          {/* Bare open palm & splayed fingers */}
          <polygon points="145,146 158,142 167,147 165,152 155,156 144,151" fill="#F2C9A8" />
          {/* Thumb */}
          <polygon points="154,142 162,137 165,142 158,146" fill="#E8BA96" />
          {/* Subtle fingers */}
          <polygon points="164,146 173,146 172,150 163,150" fill="#DFAD87" />
          <polygon points="163,150 172,153 169,156 161,153" fill="#DFAD87" />
        </motion.g>

        {/* ================================================================= */}
        {/* BAGGY TAPERED TROUSERS & ANGULAR LOW-POLY BOOTS                   */}
        {/* ================================================================= */}
        <g>
          <polygon points="94,186 112,188 108,224 88,220" fill="#1E293B" />
          <polygon points="88,220 108,224 102,232 90,230" fill="#0F172A" />
          <polygon points="92,230 102,232 100,248 90,248" fill="#DFAD87" />
          <polygon points="86,248 104,248 112,258 82,258" fill="#3F271E" />
          <polygon points="104,248 112,258 98,258 96,248" fill="#5C3A2E" />
        </g>

        <g>
          <polygon points="114,186 136,184 140,220 118,224" fill="#334155" />
          <polygon points="126,185 136,184 140,220 130,222" fill="#1E293B" />
          <polygon points="118,224 140,220 135,232 121,232" fill="#0F172A" />
          <polygon points="123,232 134,232 134,249 124,249" fill="#F2C9A8" />
          <polygon points="122,248 138,248 150,258 120,258" fill="#5C3A2E" />
          <polygon points="136,248 150,258 136,258" fill="#3F271E" />
        </g>

        {/* ================================================================= */}
        {/* ASYMMETRIC DRAPED EMERALD-TEAL HIP WRAP                           */}
        {/* ================================================================= */}
        <g>
          <polygon points="88,144 134,142 142,182 114,196 82,184" fill="#0D9488" />
          <polygon points="88,144 114,144 118,176 82,184" fill="#14B8A6" />
          <polygon points="114,144 134,142 142,182 118,176" fill="#0F766E" />
          <polygon points="82,184 118,176 114,196" fill="#2DD4BF" opacity="0.85" />
          <polygon points="118,176 142,182 114,196" fill="#115E59" />
        </g>

        {/* ================================================================= */}
        {/* SLEEVELESS ROYAL SKY-BLUE FACETED TUNIC & GOLD WAIST SASH         */}
        {/* ================================================================= */}
        <g>
          <polygon points="92,90 116,88 118,136 90,136" fill="#38BDF8" />
          <polygon points="116,88 136,92 134,136 118,136" fill="#0EA5E9" />
          <polygon points="90,136 118,136 114,144 90,144" fill="#0284C7" />
          <polygon points="118,136 134,136 134,144 114,144" fill="#0369A1" />

          <polygon points="88,136 118,134 116,148 86,146" fill="#FBBF24" />
          <polygon points="118,134 137,138 135,150 116,148" fill="#F59E0B" />
          <polygon points="86,146 116,148 112,154 88,150" fill="#D97706" />
        </g>

        {/* ================================================================= */}
        {/* CHUNKY FOLDED WARM-GOLD NECK COWL                                 */}
        {/* ================================================================= */}
        <g>
          <polygon points="88,76 116,74 118,96 90,94" fill="#FBBF24" />
          <polygon points="116,74 139,78 136,98 118,96" fill="#F59E0B" />
          <polygon points="90,94 118,96 112,106 94,102" fill="#D97706" />
          <polygon points="118,96 136,98 128,106 112,106" fill="#B45309" />
          <polygon points="92,76 116,72 136,77 116,80" fill="#D97706" />
        </g>

        {/* ================================================================= */}
        {/* SCULPTED LOW-POLY HEAD (Clean Angular Planes, Brows, Pointed Ear) */}
        {/* ================================================================= */}
        <g>
          <polygon points="104,68 122,68 120,78 104,78" fill="#DFAD87" />
          <polygon points="98,42 128,42 132,56 100,56" fill="#F7D5B8" />
          <polygon points="100,56 122,56 120,76 104,72" fill="#F2C9A8" />
          <polygon points="122,56 132,56 130,72 120,76" fill="#E3B38E" />
          <polygon points="110,54 131,54 130,61 112,61" fill="#E5B692" />
          <polygon points="122,55 129,56 133,65 124,65" fill="#FCE1CA" />
          <polygon points="124,65 133,65 125,68" fill="#D9A37C" />
          <polygon points="112,72 124,72 120,78 114,78" fill="#E3B38E" />

          {/* Clean Dark Brows */}
          <polygon points="110,52 120,51 120,53.5 110,54" fill="#1E293B" />
          <polygon points="124,51 132,51.5 132,53.5 124,53.5" fill="#1E293B" />

          {/* Pointed Low-Poly Ear */}
          <polygon points="98,54 88,51 94,63 100,62" fill="#F2C9A8" />
          <polygon points="88,51 94,63 97,58" fill="#DFAD87" />

          {/* Chunky Faceted Swept Amber Hair */}
          <polygon points="94,46 104,28 124,28 134,42 114,44" fill="#E59856" />
          <polygon points="104,28 124,28 128,36 110,36" fill="#F3B376" />
          <polygon points="94,46 104,28 106,44 96,56" fill="#C97B3E" />
          <polygon points="96,56 106,44 102,60" fill="#B56830" />
          <polygon points="118,34 134,42 132,48 114,44" fill="#D68847" />
        </g>

        {/* ================================================================= */}
        {/* FRONT BARE ARM (animated together with back hand for casting)     */}
        {/* ================================================================= */}
        <motion.g
          animate={frontArmAnimate}
          transition={armTransition}
          style={{ transformOrigin: '96px 102px' }}
        >
          {/* Upper bare arm */}
          <polygon points="92,94 105,98 97,130 84,126" fill="#F7D5B8" />
          <polygon points="105,98 108,104 100,132 97,130" fill="#DFAD87" />
          {/* Lower bare forearm tapering to bare wrist */}
          <polygon points="84,126 97,130 96,144 82,142" fill="#F2C9A8" />
          {/* Bare open palm & splayed fingers */}
          <polygon points="82,142 96,144 97,156 88,160 78,153" fill="#F7D5B8" />
          {/* Thumb */}
          <polygon points="94,146 102,148 99,154 93,152" fill="#DFAD87" />
          {/* Fingers */}
          <polygon points="78,153 84,158 80,164 75,159" fill="#E8BA96" />
          <polygon points="84,158 91,159 89,165 83,164" fill="#DFAD87" />
        </motion.g>

        {/* ================================================================= */}
        {/* SPELL CAST SURGE ON ATTACK (STRICTLY attack-only, fades to 0)     */}
        {/* ================================================================= */}
        {isAttack && (
          <motion.g
            initial={reduced ? { opacity: 0.95 } : { opacity: 0, scaleX: 0.35, x: -8 }}
            animate={
              reduced
                ? { opacity: [0.95, 0] }
                : { opacity: [0, 1, 1, 0], scaleX: [0.45, 1.15, 1.05, 1], x: [0, 18, 28, 34] }
            }
            transition={{ duration: 0.44, times: [0, 0.16, 0.65, 1], ease: 'easeOut' }}
            style={{ transformOrigin: '164px 110px' }}
          >
            {activeSpell === 'electric' && (
              <g>
                {/* Outer sky-blue electric glow bolt */}
                <polyline
                  points="158,110 182,92 198,116 222,88 242,114 268,96"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="12"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity="0.55"
                />
                {/* Forked primary high-voltage bolt */}
                <polyline
                  points="158,110 182,92 198,116 222,88 242,114 268,96"
                  fill="none"
                  stroke="#FEF08A"
                  strokeWidth="5.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <polyline
                  points="158,110 182,92 198,116 222,88 242,114 268,96"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {/* Secondary fork branches */}
                <polyline
                  points="198,116 214,132 230,128"
                  fill="none"
                  stroke="#FEF08A"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <polyline
                  points="222,88 238,72 252,76"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                {/* Sharp electric sparks */}
                <polygon points="186,78 194,82 184,88" fill="#FEF08A" />
                <polygon points="246,126 258,132 242,138" fill="#38BDF8" />
              </g>
            )}

            {activeSpell === 'flame' && (
              <g>
                {/* Roaring outer crimson-orange flame jet */}
                <path
                  d="M156,110 C176,84 210,76 248,96 C260,103 266,110 266,110 C266,110 256,122 242,128 C206,144 176,136 156,110 Z"
                  fill={`url(#${uid}-flame-grad)`}
                />
                {/* Inner amber flame tongue */}
                <path
                  d="M162,110 C178,94 202,90 232,102 C240,106 246,110 246,110 C246,110 236,118 228,122 C202,130 178,126 162,110 Z"
                  fill="#FB923C"
                />
                {/* White-hot core */}
                <path
                  d="M166,110 C180,102 198,100 218,110 C198,120 180,118 166,110 Z"
                  fill="#FEF9C3"
                />
                {/* Trailing embers */}
                <circle cx="218" cy="78" r="4" fill="#FB923C" />
                <circle cx="242" cy="84" r="2.8" fill="#FEF08A" />
                <circle cx="232" cy="136" r="3.4" fill="#EF4444" />
                <circle cx="256" cy="122" r="2.4" fill="#FDE047" />
              </g>
            )}

            {activeSpell === 'frost' && (
              <g>
                {/* Main crystalline icicle lance */}
                <polygon
                  points="160,110 206,96 266,110 206,124"
                  fill={`url(#${uid}-frost-grad)`}
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                />
                {/* Upper angled ice shard */}
                <polygon
                  points="182,92 214,80 244,90 210,98"
                  fill="#67E8F9"
                  stroke="#F0F9FF"
                  strokeWidth="1.2"
                />
                {/* Lower angled ice shard */}
                <polygon
                  points="186,128 218,122 248,130 216,140"
                  fill="#38BDF8"
                  stroke="#F0F9FF"
                  strokeWidth="1.2"
                />
                {/* Frost diamond sparkles */}
                <polygon points="234,76 238,84 234,92 230,84" fill="#FFFFFF" />
                <polygon points="256,128 260,134 256,140 252,134" fill="#E0F2FE" />
              </g>
            )}

            {activeSpell === 'arcane' && (
              <g>
                {/* Luminous cosmic lance */}
                <polygon
                  points="160,96 244,104 266,110 244,116 160,124"
                  fill={`url(#${uid}-arcane-grad)`}
                />
                <ellipse
                  cx="206"
                  cy="110"
                  rx="14"
                  ry="26"
                  fill="none"
                  stroke="#C4B5FD"
                  strokeWidth="2.4"
                />
                <polygon points="232,82 240,94 232,102 224,94" fill="#FFFFFF" />
                <polygon points="240,120 250,130 240,138 230,130" fill="#A78BFA" />
                <polygon points="248,100 268,110 248,120 238,110" fill="#FFFFFF" />
              </g>
            )}
          </motion.g>
        )}
      </motion.g>
    </svg>
  );
});
