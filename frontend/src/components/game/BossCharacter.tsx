import { memo, useId, type ReactNode } from 'react';
import { motion, useReducedMotion, type TargetAndTransition, type Transition } from 'framer-motion';
import {
  createBossModel3D,
  type BossAnimationState,
  type BossCharacterKey,
  type BossModel3D,
  type BossModel3DHandle,
} from './three/BossModels3D';

export type { BossAnimationState, BossCharacterKey, BossModel3D, BossModel3DHandle };
export { createBossModel3D };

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
    nameEn: 'Iron Dreadnought',
    nameFr: 'Cuirassé de Fer',
    accent: '#EF4444',
    bgGradient: 'from-slate-900 via-red-950 to-slate-950',
    maxHp: 120,
    xpReward: 150,
    coinsReward: 50,
  },
  {
    key: 'dragon',
    themeKey: 'dragon',
    avatarEmoji: '🐉',
    nameEn: 'Abyssal Frost Wyrm',
    nameFr: 'Wyrm Abyssal de Givre',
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
    nameEn: 'Void Reaper',
    nameFr: 'Faucheur du Néant',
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
    nameEn: 'Wraith of Triggers',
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
    nameEn: 'Infernal Molten Behemoth',
    nameFr: 'Béhémoth de Lave',
    accent: '#FF4500',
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
    nameEn: 'Venomous Hydra',
    nameFr: 'Hydre Venimeuse',
    accent: '#22C55E',
    bgGradient: 'from-emerald-950 via-teal-950 to-slate-950',
    maxHp: 130,
    xpReward: 160,
    coinsReward: 55,
  },
  {
    key: 'architect',
    themeKey: 'architect',
    avatarEmoji: '⚙️',
    nameEn: 'Necro-Mecha Tyrant',
    nameFr: 'Tyran Nécro-Méca',
    accent: '#F97316',
    bgGradient: 'from-stone-900 via-amber-950 to-slate-950',
    maxHp: 150,
    xpReward: 180,
    coinsReward: 65,
  },
  {
    key: 'scarab',
    themeKey: 'scarab',
    avatarEmoji: '🪲',
    nameEn: 'Pharaoh of the Sands',
    nameFr: 'Pharaon des Sables',
    accent: '#F59E0B',
    bgGradient: 'from-amber-950 via-stone-900 to-slate-950',
    maxHp: 170,
    xpReward: 230,
    coinsReward: 85,
  },
  {
    key: 'wendigo',
    themeKey: 'wendigo',
    avatarEmoji: '❄️',
    nameEn: 'Glacial Wendigo',
    nameFr: 'Wendigo Glacial',
    accent: '#38BDF8',
    bgGradient: 'from-sky-950 via-slate-900 to-indigo-950',
    maxHp: 165,
    xpReward: 220,
    coinsReward: 80,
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
  if (tk === 'serpent' || tk === 'hydra') return 'serpent';
  if (tk === 'architect') return 'architect';
  if (tk === 'scarab' || tk === 'pharaoh' || tk === 'sand' || tk === 'sahara') return 'scarab';
  if (tk === 'wendigo' || tk === 'glacial' || tk === 'winter' || tk === 'frost') return 'wendigo';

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
    case '🪲':
    case '☀️':
      return 'scarab';
    case '❄️':
    case '🦌':
      return 'wendigo';
    default:
      return 'warden';
  }
}

// ============================================================================
// 2.5D Cel-Shaded Material Palettes & Geometry Builders
// ============================================================================

const INK = '#090D16';

interface BossPalette {
  accent: string;
  glowHot: string;
  glowDeep: string;
  rim: string;
  primaryTop: string;
  primaryMid: string;
  primaryDark: string;
  primaryBounce: string;
  secondaryTop: string;
  secondaryMid: string;
  secondaryDark: string;
  wingLight: string;
  wingMid: string;
  wingDark: string;
}

const BOSS_PALETTES: Record<BossCharacterKey, BossPalette> = {
  sentinel: {
    accent: '#EF4444',
    glowHot: '#FECACA',
    glowDeep: '#7F1D1D',
    rim: '#FCA5A5',
    primaryTop: '#64748B',
    primaryMid: '#334155',
    primaryDark: '#0F172A',
    primaryBounce: '#450A0A',
    secondaryTop: '#DC2626',
    secondaryMid: '#991B1B',
    secondaryDark: '#450A0A',
    wingLight: '#B91C1C',
    wingMid: '#7F1D1D',
    wingDark: '#2A0707',
  },
  dragon: {
    accent: '#22D3EE',
    glowHot: '#ECFEFF',
    glowDeep: '#155E75',
    rim: '#A5F3FC',
    primaryTop: '#38BDF8',
    primaryMid: '#0369A1',
    primaryDark: '#0C2D48',
    primaryBounce: '#164E63',
    secondaryTop: '#E0F2FE',
    secondaryMid: '#7DD3FC',
    secondaryDark: '#0284C7',
    wingLight: '#CFFAFE',
    wingMid: '#22D3EE',
    wingDark: '#0E7490',
  },
  warden: {
    accent: '#A855F7',
    glowHot: '#F3E8FF',
    glowDeep: '#4C1D95',
    rim: '#D8B4FE',
    primaryTop: '#7E22CE',
    primaryMid: '#4C1D95',
    primaryDark: '#1E1038',
    primaryBounce: '#3B0764',
    secondaryTop: '#CBD5E1',
    secondaryMid: '#64748B',
    secondaryDark: '#1E293B',
    wingLight: '#9333EA',
    wingMid: '#581C87',
    wingDark: '#1A0933',
  },
  phantom: {
    accent: '#F59E0B',
    glowHot: '#FEF3C7',
    glowDeep: '#78350F',
    rim: '#FCD34D',
    primaryTop: '#4338CA',
    primaryMid: '#1E1B4B',
    primaryDark: '#09071A',
    primaryBounce: '#312E81',
    secondaryTop: '#FBBF24',
    secondaryMid: '#D97706',
    secondaryDark: '#78350F',
    wingLight: '#4F46E5',
    wingMid: '#1E1B4B',
    wingDark: '#0B091E',
  },
  titan: {
    accent: '#FF4500',
    glowHot: '#FEF08A',
    glowDeep: '#7C2D12',
    rim: '#FDBA74',
    primaryTop: '#57534E',
    primaryMid: '#292524',
    primaryDark: '#0C0A09',
    primaryBounce: '#7C2D12',
    secondaryTop: '#FB923C',
    secondaryMid: '#EA580C',
    secondaryDark: '#7C2D12',
    wingLight: '#F97316',
    wingMid: '#9A3412',
    wingDark: '#29150E',
  },
  overlord: {
    accent: '#FBBF24',
    glowHot: '#FEF9C3',
    glowDeep: '#991B1B',
    rim: '#FDE047',
    primaryTop: '#4F46E5',
    primaryMid: '#1E1B4B',
    primaryDark: '#0B0920',
    primaryBounce: '#312E81',
    secondaryTop: '#FEF08A',
    secondaryMid: '#F59E0B',
    secondaryDark: '#92400E',
    wingLight: '#6366F1',
    wingMid: '#312E81',
    wingDark: '#130F33',
  },
  serpent: {
    accent: '#22C55E',
    glowHot: '#DCFCE7',
    glowDeep: '#14532D',
    rim: '#86EFAC',
    primaryTop: '#4ADE80',
    primaryMid: '#15803D',
    primaryDark: '#052E16',
    primaryBounce: '#166534',
    secondaryTop: '#ECFCCB',
    secondaryMid: '#84CC16',
    secondaryDark: '#365314',
    wingLight: '#A3E635',
    wingMid: '#16A34A',
    wingDark: '#064E3B',
  },
  architect: {
    accent: '#F97316',
    glowHot: '#FFEDD5',
    glowDeep: '#7C2D12',
    rim: '#FDBA74',
    primaryTop: '#94A3B8',
    primaryMid: '#475569',
    primaryDark: '#1E293B',
    primaryBounce: '#334155',
    secondaryTop: '#FCD34D',
    secondaryMid: '#B45309',
    secondaryDark: '#451A03',
    wingLight: '#D97706',
    wingMid: '#92400E',
    wingDark: '#3E1A06',
  },
  scarab: {
    accent: '#F59E0B',
    glowHot: '#FEF9C3',
    glowDeep: '#78350F',
    rim: '#FDE047',
    primaryTop: '#334155',
    primaryMid: '#1E293B',
    primaryDark: '#090D16',
    primaryBounce: '#1E1B4B',
    secondaryTop: '#38BDF8',
    secondaryMid: '#1D4ED8',
    secondaryDark: '#172554',
    wingLight: '#FDE047',
    wingMid: '#D97706',
    wingDark: '#78350F',
  },
  wendigo: {
    accent: '#38BDF8',
    glowHot: '#F0F9FF',
    glowDeep: '#075985',
    rim: '#BAE6FD',
    primaryTop: '#64748B',
    primaryMid: '#334155',
    primaryDark: '#0F172A',
    primaryBounce: '#0C4A6E',
    secondaryTop: '#F8FAFC',
    secondaryMid: '#CBD5E1',
    secondaryDark: '#64748B',
    wingLight: '#E0F2FE',
    wingMid: '#38BDF8',
    wingDark: '#0369A1',
  },
};

function buildGearPath(
  cx: number,
  cy: number,
  outerR: number,
  rootR: number,
  teeth: number
): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.44;
    const a3 = a0 + step * 0.62;
    const p0x = cx + Math.cos(a0) * rootR;
    const p0y = cy + Math.sin(a0) * rootR;
    const p1x = cx + Math.cos(a1) * outerR;
    const p1y = cy + Math.sin(a1) * outerR;
    const p2x = cx + Math.cos(a2) * outerR;
    const p2y = cy + Math.sin(a2) * outerR;
    const p3x = cx + Math.cos(a3) * rootR;
    const p3y = cy + Math.sin(a3) * rootR;
    pts.push(
      `${i === 0 ? 'M' : 'L'} ${p0x.toFixed(1)} ${p0y.toFixed(1)}`,
      `L ${p1x.toFixed(1)} ${p1y.toFixed(1)}`,
      `L ${p2x.toFixed(1)} ${p2y.toFixed(1)}`,
      `L ${p3x.toFixed(1)} ${p3y.toFixed(1)}`
    );
  }
  pts.push('Z');
  return pts.join(' ');
}

interface BossRigDefinition {
  haloOrigin: [number, number];
  haloSpin?: boolean;
  wingOrigin: [number, number];
  offhandOrigin: [number, number];
  headOrigin: [number, number];
  weaponOrigin: [number, number];
  halo: ReactNode;
  wings: ReactNode;
  offhand: ReactNode;
  torso: ReactNode;
  head: ReactNode;
  weapon: ReactNode;
}

// ============================================================================
// Shared Cel-Shaded SVG Gradient Defs
// ============================================================================

function BossGradientDefs({ uid, palette }: { uid: string; palette: BossPalette }) {
  return (
    <defs>
      <radialGradient id={`${uid}-aura`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor={palette.glowHot} stopOpacity="0.46" />
        <stop offset="38%" stopColor={palette.accent} stopOpacity="0.28" />
        <stop offset="72%" stopColor="#0F172A" stopOpacity="0.24" />
        <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
      </radialGradient>

      <radialGradient id={`${uid}-shadow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#020617" stopOpacity="0.62" />
        <stop offset="58%" stopColor="#0F172A" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
      </radialGradient>

      <linearGradient id={`${uid}-primary`} x1="16%" y1="6%" x2="84%" y2="94%">
        <stop offset="0%" stopColor={palette.primaryTop} />
        <stop offset="42%" stopColor={palette.primaryMid} />
        <stop offset="82%" stopColor={palette.primaryDark} />
        <stop offset="100%" stopColor={palette.primaryBounce} />
      </linearGradient>

      <linearGradient id={`${uid}-secondary`} x1="12%" y1="8%" x2="88%" y2="92%">
        <stop offset="0%" stopColor={palette.secondaryTop} />
        <stop offset="50%" stopColor={palette.secondaryMid} />
        <stop offset="100%" stopColor={palette.secondaryDark} />
      </linearGradient>

      <linearGradient id={`${uid}-wing`} x1="10%" y1="5%" x2="92%" y2="95%">
        <stop offset="0%" stopColor={palette.wingLight} />
        <stop offset="52%" stopColor={palette.wingMid} />
        <stop offset="100%" stopColor={palette.wingDark} />
      </linearGradient>

      <linearGradient id={`${uid}-darkMetal`} x1="15%" y1="5%" x2="85%" y2="95%">
        <stop offset="0%" stopColor="#94A3B8" />
        <stop offset="32%" stopColor="#475569" />
        <stop offset="76%" stopColor="#1E293B" />
        <stop offset="100%" stopColor="#090D16" />
      </linearGradient>

      <linearGradient id={`${uid}-gold`} x1="12%" y1="4%" x2="88%" y2="96%">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="34%" stopColor="#FBBF24" />
        <stop offset="74%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>

      <linearGradient id={`${uid}-blade`} x1="0%" y1="0%" x2="100%" y2="85%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="35%" stopColor="#E2E8F0" />
        <stop offset="72%" stopColor="#64748B" />
        <stop offset="100%" stopColor="#1E293B" />
      </linearGradient>

      <linearGradient id={`${uid}-bone`} x1="18%" y1="6%" x2="82%" y2="96%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="44%" stopColor="#E2E8F0" />
        <stop offset="82%" stopColor="#94A3B8" />
        <stop offset="100%" stopColor="#475569" />
      </linearGradient>

      <radialGradient id={`${uid}-core`} cx="45%" cy="42%" r="58%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="36%" stopColor={palette.glowHot} />
        <stop offset="72%" stopColor={palette.accent} />
        <stop offset="100%" stopColor={palette.glowDeep} />
      </radialGradient>

      <linearGradient id={`${uid}-slash`} x1="0%" y1="12%" x2="95%" y2="88%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
        <stop offset="42%" stopColor={palette.glowHot} stopOpacity="0.92" />
        <stop offset="80%" stopColor={palette.accent} stopOpacity="0.72" />
        <stop offset="100%" stopColor={palette.accent} stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

// ============================================================================
// 1. SENTINEL — Iron Dreadnought
// Spiked obsidian-steel juggernaut, glowing crimson core, horned helm, war-blade
// ============================================================================

function buildSentinelRig(uid: string): BossRigDefinition {
  const targetRing = buildGearPath(128, 108, 76, 69, 12);
  return {
    haloOrigin: [128, 108],
    haloSpin: true,
    wingOrigin: [142, 98],
    offhandOrigin: [92, 118],
    headOrigin: [122, 72],
    weaponOrigin: [152, 114],
    halo: (
      <g opacity="0.88">
        <path d={targetRing} fill="none" stroke="#EF4444" strokeWidth="1.8" strokeOpacity="0.45" />
        <circle
          cx="128"
          cy="108"
          r="58"
          stroke="#FCA5A5"
          strokeWidth="1.6"
          strokeDasharray="10 8"
          strokeOpacity="0.55"
        />
        <polygon points="128,24 133,36 123,36" fill="#EF4444" opacity="0.8" />
        <polygon points="128,192 133,180 123,180" fill="#EF4444" opacity="0.8" />
      </g>
    ),
    wings: (
      <g>
        {/* Battle-scarred crimson war-cape */}
        <path
          d="M 134 92 C 166 96, 198 118, 214 176 L 194 170 L 188 196 L 166 180 L 154 202 L 130 166 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 146 102 C 172 112, 190 134, 200 166"
          stroke="#FCA5A5"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Dorsal obsidian reactor exhaust pylons */}
        <polygon
          points="146,88 176,42 184,54 160,98"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <polygon points="154,84 175,50 179,56 159,89" fill="#EF4444" opacity="0.85" />
        <polygon
          points="106,86 88,46 98,42 116,84"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      </g>
    ),
    offhand: (
      <g>
        {/* Spiked obsidian tower-gauntlet & buckler */}
        <path
          d="M 66 106 L 94 98 L 98 144 L 74 156 L 56 132 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon
          points="56,124 38,128 58,138"
          fill={`url(#${uid}-blade)`}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon
          points="66,108 50,98 72,102"
          fill={`url(#${uid}-blade)`}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M 70 112 L 88 106 L 90 138" stroke="#CBD5E1" strokeWidth="1.8" opacity="0.7" />
        <circle cx="77" cy="126" r="5.5" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="1.8" />
      </g>
    ),
    torso: (
      <g>
        {/* Heavy ironclad piston legs & spiked greaves */}
        <path
          d="M 96 158 L 86 206 L 108 210 L 114 164 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 134 160 L 140 210 L 164 206 L 152 158 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon points="82,208 110,212 112,198 90,196" fill={`url(#${uid}-primary)`} stroke={INK} strokeWidth="2.3" />
        <polygon points="138,210 168,208 160,196 138,198" fill={`url(#${uid}-primary)`} stroke={INK} strokeWidth="2.3" />
        <path d="M 96 176 L 106 176 M 142 178 L 154 178" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />

        {/* Armored waist tassets & crimson tabard */}
        <polygon
          points="114,154 134,154 138,194 124,204 110,194"
          fill={`url(#${uid}-secondary)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M 124 160 L 124 195" stroke="#FCA5A5" strokeWidth="1.6" opacity="0.7" />

        {/* Massive Dreadnought Obsidian Cuirass */}
        <path
          d="M 86 88 L 160 88 L 168 122 L 148 160 L 98 160 L 82 122 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.7"
          strokeLinejoin="round"
        />
        {/* Top bevel specular highlight */}
        <path
          d="M 92 93 L 154 93 L 160 114"
          stroke="#E2E8F0"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.75"
        />
        {/* Left Shoulder Pauldron */}
        <path
          d="M 70 86 C 74 70, 96 70, 104 88 L 94 110 L 66 104 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon points="72,84 56,68 82,76" fill={`url(#${uid}-blade)`} stroke={INK} strokeWidth="2" />

        {/* Blazing Hexagonal Crimson Reactor Core */}
        <polygon
          points="122,102 138,112 138,132 122,142 106,132 106,112"
          fill="#1E0505"
          stroke={INK}
          strokeWidth="2.4"
        />
        <polygon
          points="122,106 134,114 134,130 122,138 110,130 110,114"
          fill={`url(#${uid}-core)`}
        />
        {/* Iron furnace rib-bars across reactor */}
        <path
          d="M 108 117 L 136 117 M 108 127 L 136 127"
          stroke={INK}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="122" cy="122" r="5" fill="#FFFFFF" opacity="0.92" />
      </g>
    ),
    head: (
      <g>
        {/* Sweeping black-iron Dreadnought bull horns */}
        <path
          d="M 106 66 C 84 62, 68 44, 72 22 C 80 38, 94 48, 110 54 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M 138 66 C 162 60, 180 42, 178 20 C 168 38, 152 48, 134 54 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M 73 25 C 80 38, 92 47, 106 52" stroke="#FCA5A5" strokeWidth="1.6" opacity="0.7" />
        <path d="M 176 24 C 168 38, 154 47, 138 52" stroke="#CBD5E1" strokeWidth="1.6" opacity="0.7" />

        {/* Brutal Great-Helm */}
        <path
          d="M 100 56 L 122 46 L 144 56 L 146 86 L 122 96 L 98 86 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Central crimson war-crest */}
        <polygon
          points="122,34 129,52 122,64 115,52"
          fill={`url(#${uid}-secondary)`}
          stroke={INK}
          strokeWidth="2.2"
        />
        {/* Glowing V-shaped crimson visor & blazing eyes */}
        <polygon
          points="102,68 122,76 142,68 138,80 122,86 106,80"
          fill="#2A0404"
          stroke={INK}
          strokeWidth="2"
        />
        <polygon points="105,71 120,77 118,81 107,77" fill={`url(#${uid}-core)`} />
        <polygon points="139,71 124,77 126,81 137,77" fill={`url(#${uid}-core)`} />
        <circle cx="113" cy="75" r="2" fill="#FFFFFF" />
        <circle cx="131" cy="75" r="2" fill="#FFFFFF" />
      </g>
    ),
    weapon: (
      <g>
        {/* Spiked Right Dreadnought Pauldron & Gauntlet */}
        <path
          d="M 140 84 C 158 70, 182 78, 184 104 L 154 116 L 138 100 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <polygon points="168,78 192,62 180,90" fill={`url(#${uid}-blade)`} stroke={INK} strokeWidth="2.2" />

        {/* Colossal Serrated Obsidian & Crimson Runed War-Blade */}
        <path
          d="M 148 122 L 118 132"
          stroke={`url(#${uid}-darkMetal)`}
          strokeWidth="9"
          strokeLinecap="round"
        />
        {/* Crossguard */}
        <polygon
          points="116,112 126,118 112,152 102,144"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Serrated Greatsword Blade */}
        <path
          d="M 114 122 L 36 86 L 16 90 L 30 108 L 46 108 L 54 116 L 70 118 L 78 126 L 106 138 Z"
          fill={`url(#${uid}-blade)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Dark obsidian inner fuller + glowing crimson runes */}
        <path
          d="M 108 128 L 36 95 L 44 103 L 104 133 Z"
          fill="#1E293B"
        />
        <path
          d="M 102 127 L 42 99"
          stroke="#EF4444"
          strokeWidth="2.8"
          strokeDasharray="7 4"
          strokeLinecap="round"
        />
        <path d="M 110 123 L 36 89" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.9" />
      </g>
    ),
  };
}

// ============================================================================
// 2. DRAGON — Abyssal Frost Wyrm
// Horned ice-crystal dragon, sweeping crystalline wings, glowing cyan maw
// ============================================================================

function buildDragonRig(uid: string): BossRigDefinition {
  return {
    haloOrigin: [128, 106],
    haloSpin: true,
    wingOrigin: [138, 96],
    offhandOrigin: [92, 126],
    headOrigin: [106, 72],
    weaponOrigin: [118, 118],
    halo: (
      <g opacity="0.88">
        <circle
          cx="128"
          cy="106"
          r="66"
          stroke="#22D3EE"
          strokeWidth="1.6"
          strokeDasharray="12 7"
          strokeOpacity="0.52"
        />
        {/* Floating crystalline frost diamonds */}
        <polygon points="128,26 134,36 128,46 122,36" fill={`url(#${uid}-wing)`} stroke={INK} strokeWidth="1.5" />
        <polygon points="198,106 208,112 198,118 188,112" fill={`url(#${uid}-wing)`} stroke={INK} strokeWidth="1.5" />
        <polygon points="62,62 67,70 62,78 57,70" fill="#ECFEFF" opacity="0.85" />
      </g>
    ),
    wings: (
      <g>
        {/* Rear secondary ice wing */}
        <path
          d="M 124 88 C 134 52, 156 30, 178 22 L 170 56 L 186 52 L 166 86 L 136 96 Z"
          fill="#0E7490"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Prime sweeping crystalline dragon wing */}
        <path
          d="M 136 96 C 156 58, 192 34, 226 28 C 214 54, 212 72, 224 86 C 202 88, 198 104, 212 122 C 186 118, 174 130, 178 146 C 158 134, 144 124, 134 114 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Sapphire wing-arm & faceted crystal ribs */}
        <path
          d="M 136 96 C 160 64, 192 42, 224 30"
          stroke={`url(#${uid}-primary)`}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path
          d="M 176 54 L 220 84 M 164 68 L 208 118 M 150 84 L 176 142"
          stroke="#ECFEFF"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.8"
        />
        {/* Wing-joint crystal talon */}
        <polygon
          points="174,48 182,24 190,44"
          fill="#ECFEFF"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    ),
    offhand: (
      <g>
        {/* Left razor glacial dragon foreclaw */}
        <path
          d="M 96 118 L 68 128 L 54 118 L 62 136 L 48 138 L 66 146 L 94 134 Z"
          fill={`url(#${uid}-secondary)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      </g>
    ),
    torso: (
      <g>
        {/* Sinuous S-curved Wyrm body & spiked crystal whip-tail */}
        <path
          d="M 104 90 C 92 122, 100 156, 128 172 C 162 188, 196 174, 206 196 C 188 214, 138 214, 104 192 C 78 174, 78 132, 92 92 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.7"
          strokeLinejoin="round"
        />
        {/* Glacial segmented belly scales */}
        <path
          d="M 96 98 C 86 128, 92 162, 122 182 C 142 194, 168 198, 186 196"
          stroke={`url(#${uid}-secondary)`}
          strokeWidth="11"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 88 114 L 102 116 M 86 130 L 101 131 M 89 146 L 105 145 M 96 162 L 112 158 M 110 176 L 123 169"
          stroke="#0369A1"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Crystal tail-tip spear */}
        <polygon
          points="196,188 224,186 210,208 192,202"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Dorsal ice-crystal spines */}
        <polygon points="116,108 130,102 120,122" fill="#CFFAFE" stroke={INK} strokeWidth="1.9" />
        <polygon points="122,132 138,128 128,146" fill="#CFFAFE" stroke={INK} strokeWidth="1.9" />
        <polygon points="136,156 152,152 146,168" fill="#CFFAFE" stroke={INK} strokeWidth="1.9" />

        {/* Blazing Cryo-Star Chest Core */}
        <polygon
          points="100,116 110,126 100,138 90,126"
          fill={`url(#${uid}-core)`}
          stroke={INK}
          strokeWidth="2"
        />
        <circle cx="100" cy="126" r="3.5" fill="#FFFFFF" />
      </g>
    ),
    head: (
      <g>
        {/* Swept-back crystalline dragon horns */}
        <path
          d="M 110 56 C 134 42, 162 34, 184 18 C 168 42, 146 56, 120 66 Z"
          fill={`url(#${uid}-secondary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M 102 52 C 120 36, 140 26, 156 14 C 144 34, 128 48, 110 58 Z"
          fill="#ECFEFF"
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/*Glowing Cyan Inner Maw & Articulated Lower Jaw */}
        <path
          d="M 106 78 L 58 92 L 68 102 L 112 92 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M 102 74 L 54 78 L 62 90 L 104 82 Z"
          fill={`url(#${uid}-core)`}
        />

        {/* Fierce Sculpted Upper Dragon Snout & Brow */}
        <path
          d="M 122 62 L 96 52 L 50 68 L 44 78 L 78 78 L 104 82 L 122 76 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M 96 56 L 54 70" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
        {/* Gleaming Ice Fangs */}
        <polygon points="56,77 60,86 64,77" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
        <polygon points="70,77 74,85 78,77" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
        <polygon points="64,90 68,83 72,89" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />

        {/* Blazing Cyan Slit Dragon Eye */}
        <polygon points="84,64 100,60 96,70 82,69" fill="#ECFEFF" stroke={INK} strokeWidth="1.8" />
        <polygon points="90,62 93,62 92,69 89,69" fill="#0891B2" />
      </g>
    ),
    weapon: (
      <g>
        {/* Foreground raking right crystal claw + frost-lance shard */}
        <path
          d="M 118 114 L 84 130 L 66 124 L 46 136 L 68 138 L 52 152 L 76 146 L 68 160 L 92 144 L 122 128 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Floating cryo-spear crystal poised ahead */}
        <polygon
          points="20,104 52,96 44,106 54,114"
          fill="#ECFEFF"
          stroke="#0891B2"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    ),
  };
}

// ============================================================================
// 3. WARDEN — Void Reaper
// Hooded royal-violet wraith, glowing skull mask, curved arcane scythe, shards
// ============================================================================

function buildWardenRig(uid: string): BossRigDefinition {
  return {
    haloOrigin: [126, 104],
    haloSpin: true,
    wingOrigin: [134, 96],
    offhandOrigin: [90, 118],
    headOrigin: [118, 68],
    weaponOrigin: [146, 112],
    halo: (
      <g>
        <circle
          cx="126"
          cy="104"
          r="64"
          stroke="#A855F7"
          strokeWidth="1.8"
          strokeDasharray="16 8"
          strokeOpacity="0.58"
        />
        {/* 4 Orbiting Faceted Amethyst Void-Shards */}
        <polygon points="126,22 134,36 126,48 118,36" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="2" />
        <polygon points="204,104 192,112 180,104 192,96" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="2" />
        <polygon points="126,184 133,170 126,160 119,170" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="2" />
        <polygon points="50,104 62,111 74,104 62,97" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="2" />
      </g>
    ),
    wings: (
      <g>
        {/* Billowing tattered royal-violet spectral mantle */}
        <path
          d="M 132 84 C 168 84, 202 104, 218 148 L 194 142 L 202 172 L 174 158 L 176 190 L 146 164 L 128 134 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 142 94 C 170 98, 192 114, 206 142"
          stroke="#D8B4FE"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>
    ),
    offhand: (
      <g>
        {/* Skeletal silver claw conjuring a Void Singularity Orb */}
        <circle cx="62" cy="122" r="14" fill={`url(#${uid}-core)`} opacity="0.88" />
        <ellipse
          cx="62"
          cy="122"
          rx="21"
          ry="7"
          transform="rotate(-24 62 122)"
          stroke="#F3E8FF"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M 94 114 L 74 120 L 64 134 L 78 128 L 72 142 L 88 130 Z"
          fill={`url(#${uid}-bone)`}
          stroke={INK}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </g>
    ),
    torso: (
      <g>
        {/* Floating tattered void-wraith lower shroud (hovering silhouette) */}
        <path
          d="M 98 134 C 92 164, 82 188, 72 210 L 96 194 L 106 214 L 122 192 L 138 212 L 148 188 L 166 202 C 154 178, 148 156, 146 134 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Gothic Silver & Obsidian Soul-Cage Cuirass */}
        <path
          d="M 90 88 L 152 88 L 156 138 L 122 152 L 88 138 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Golden arcane stole trim */}
        <path
          d="M 96 90 L 104 146 M 146 90 L 138 146"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Swirling Violet Singularity Heart & Silver Rib-Bars */}
        <circle cx="121" cy="116" r="15" fill="#120524" stroke={INK} strokeWidth="2.2" />
        <circle cx="121" cy="116" r="12" fill={`url(#${uid}-core)`} />
        <path
          d="M 104 108 Q 121 114 138 108 M 106 122 Q 121 128 136 122"
          stroke={`url(#${uid}-secondary)`}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="121" cy="116" r="4" fill="#FFFFFF" />
      </g>
    ),
    head: (
      <g>
        {/* Pointed Royal-Violet Reaper Cowl */}
        <path
          d="M 88 86 C 86 56, 102 34, 134 26 C 128 42, 146 54, 150 86 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M 92 84 C 92 58, 106 40, 130 30"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Shadow interior & Horned Ivory Skull Mask */}
        <path
          d="M 98 56 L 134 56 L 136 86 L 116 96 L 96 84 Z"
          fill={`url(#${uid}-bone)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Skull brow horns */}
        <polygon points="98,60 80,44 104,52" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2" />
        <polygon points="134,60 152,44 128,52" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2" />
        {/* Skull teeth & nasal void */}
        <polygon points="114,76 118,83 110,83" fill={INK} />
        <path d="M 106 88 L 106 93 M 114 89 L 114 95 M 122 88 L 122 93" stroke={INK} strokeWidth="2" />
        {/* Blazing Ultraviolet Eye Sockets */}
        <polygon points="100,66 112,70 108,76 98,73" fill="#1E0938" />
        <polygon points="132,66 120,70 124,76 134,73" fill="#1E0938" />
        <circle cx="105" cy="70" r="3.2" fill="#F3E8FF" />
        <circle cx="127" cy="70" r="3.2" fill="#F3E8FF" />
      </g>
    ),
    weapon: (
      <g>
        {/* Long twisted obsidian-and-gold Scythe Shaft */}
        <path
          d="M 186 196 L 96 48"
          stroke={INK}
          strokeWidth="8.5"
          strokeLinecap="round"
        />
        <path
          d="M 186 196 L 96 48"
          stroke={`url(#${uid}-darkMetal)`}
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Skeletal Reaper Grip */}
        <circle cx="144" cy="126" r="7" fill={`url(#${uid}-gold)`} stroke={INK} strokeWidth="2.2" />

        {/* Colossal Curved Arcane Void Scythe Blade */}
        <path
          d="M 104 54 C 70 32, 30 48, 14 98 C 34 68, 68 62, 98 74 Z"
          fill={`url(#${uid}-blade)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Glowing Violet Plasma Cutting Edge */}
        <path
          d="M 96 72 C 66 60, 34 68, 16 96 C 38 76, 68 70, 94 78 Z"
          fill={`url(#${uid}-core)`}
        />
        {/* Winged Gold Scythe Collar */}
        <polygon
          points="90,44 114,50 104,76 86,62"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      </g>
    ),
  };
}

// ============================================================================
// 4. PHANTOM — Wraith of Triggers
// Spectral horned shadow-demon, burning amber eyes, floating cursed chains
// ============================================================================

function buildPhantomRig(uid: string): BossRigDefinition {
  return {
    haloOrigin: [126, 108],
    haloSpin: true,
    wingOrigin: [134, 98],
    offhandOrigin: [88, 118],
    headOrigin: [116, 70],
    weaponOrigin: [144, 116],
    halo: (
      <g opacity="0.88">
        {/* Cursed Amber Hex-Trigger Seal */}
        <polygon
          points="126,38 186,73 186,143 126,178 66,143 66,73"
          fill="none"
          stroke="#F59E0B"
          strokeWidth="1.8"
          strokeDasharray="14 6"
          strokeOpacity="0.6"
        />
        <circle cx="126" cy="108" r="50" stroke="#FCD34D" strokeWidth="1.4" strokeOpacity="0.4" />
      </g>
    ),
    wings: (
      <g>
        {/* Spectral shadow-fire dorsal tendrils */}
        <path
          d="M 132 92 C 154 62, 184 56, 198 34 C 196 64, 182 84, 206 88 C 188 104, 174 114, 150 120 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Floating Cursed Iron-and-Amber Chains arcing behind shoulders */}
        <path
          d="M 136 86 C 174 58, 214 82, 202 138"
          stroke={INK}
          strokeWidth="8"
          strokeDasharray="10 5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 136 86 C 174 58, 214 82, 202 138"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="4.2"
          strokeDasharray="10 5"
          strokeLinecap="round"
          fill="none"
        />
        {/* Spiked pendulum shackle weight */}
        <polygon
          points="202,136 214,152 202,172 190,152"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <circle cx="202" cy="153" r="4.5" fill={`url(#${uid}-core)`} />
      </g>
    ),
    offhand: (
      <g>
        {/* Elongated shadow-demon claw wreathed in amber soul-fire */}
        <path
          d="M 92 112 L 64 118 L 44 106 L 56 122 L 38 124 L 56 132 L 46 144 L 72 134 L 94 126 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M 52 104 C 46 90, 58 84, 62 72 C 68 86, 76 92, 68 108 Z"
          fill={`url(#${uid}-core)`}
          opacity="0.9"
        />
      </g>
    ),
    torso: (
      <g>
        {/* Coiled ghostly shadow-vortex tail */}
        <path
          d="M 98 138 C 96 168, 118 182, 148 188 C 170 192, 180 206, 158 214 C 122 216, 86 194, 88 158 C 88 148, 92 140, 98 138 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M 96 162 C 102 188, 130 204, 158 208"
          stroke="#818CF8"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.65"
        />
        {/* Lithe Predatory Shadow-Demon Torso */}
        <path
          d="M 84 88 L 154 86 L 144 142 L 98 142 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Iron Shackle Collar */}
        <path
          d="M 94 88 Q 118 102 144 88"
          stroke={`url(#${uid}-darkMetal)`}
          strokeWidth="7"
          strokeLinecap="round"
          fill="none"
        />
        {/* Blazing Amber Trigger-Brand Rune across chest */}
        <polygon
          points="118,98 132,114 122,118 128,136 108,118 118,114"
          fill={`url(#${uid}-core)`}
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </g>
    ),
    head: (
      <g>
        {/* Asymmetric jagged shadow-demon horns veined with amber */}
        <path
          d="M 104 58 C 86 42, 78 26, 86 12 C 92 28, 102 40, 114 50 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M 128 56 C 148 38, 168 28, 172 10 C 154 24, 138 38, 120 50 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M 88 18 L 106 48 M 168 16 L 130 48" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />

        {/* Spectral Demon Visage */}
        <path
          d="M 94 56 C 98 44, 134 44, 138 58 L 134 88 L 114 96 L 92 84 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Glowing Fanged Cheshire Trigger-Maw */}
        <path
          d="M 96 78 L 104 85 L 110 79 L 116 86 L 122 79 L 128 84 L 122 91 L 110 92 L 98 86 Z"
          fill={`url(#${uid}-core)`}
          stroke={INK}
          strokeWidth="1.5"
        />
        {/* Burning Amber Eyes with upward flame trails */}
        <path d="M 97 66 L 111 70 L 106 75 L 95 71 Z" fill="#FEF3C7" />
        <path d="M 131 66 L 119 70 L 123 75 L 133 71 Z" fill="#FEF3C7" />
        <path d="M 98 66 C 90 58, 92 50, 96 46" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 131 66 C 138 58, 138 50, 134 46" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    ),
    weapon: (
      <g>
        {/* Foreground Whipping Amber Chain & Hooked Kusarigama Scythe-Claw */}
        <path
          d="M 146 114 C 118 136, 86 134, 54 110"
          stroke={INK}
          strokeWidth="7.5"
          strokeDasharray="9 5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 146 114 C 118 136, 86 134, 54 110"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="4"
          strokeDasharray="9 5"
          strokeLinecap="round"
          fill="none"
        />
        {/* Hooked Trigger-Blade at end of chain */}
        <path
          d="M 58 112 L 22 86 L 18 106 L 40 106 L 34 128 L 58 118 Z"
          fill={`url(#${uid}-core)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </g>
    ),
  };
}

// ============================================================================
// 5. TITAN — Infernal Molten Behemoth
// Cracked volcanic armor, glowing magma fissures, massive horns, molten hammer
// ============================================================================

function buildTitanRig(uid: string): BossRigDefinition {
  return {
    haloOrigin: [128, 110],
    haloSpin: false,
    wingOrigin: [142, 92],
    offhandOrigin: [84, 126],
    headOrigin: [112, 76],
    weaponOrigin: [158, 112],
    halo: (
      <g opacity="0.88">
        <circle
          cx="128"
          cy="110"
          r="66"
          stroke="#FF4500"
          strokeWidth="2.2"
          strokeDasharray="18 10"
          strokeOpacity="0.52"
        />
        {/* Rising magma embers */}
        <circle cx="72" cy="54" r="3.5" fill="#FEF08A" />
        <circle cx="186" cy="64" r="4" fill="#FB923C" />
        <circle cx="196" cy="136" r="3" fill="#FEF08A" />
      </g>
    ),
    wings: (
      <g>
        {/* Three erupting volcanic basalt dorsal spires */}
        <polygon
          points="126,84 142,24 158,82"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M 142 28 L 142 72" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" />
        <polygon
          points="150,92 184,38 188,96"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M 181 44 L 166 86" stroke="#FB923C" strokeWidth="2.6" strokeLinecap="round" />
        <polygon
          points="98,84 90,36 114,78"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </g>
    ),
    offhand: (
      <g>
        {/* Colossal boulder-knuckled basalt left smash-fist */}
        <path
          d="M 86 106 L 54 118 L 46 148 L 72 156 L 88 136 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M 54 128 L 76 136 L 66 150" stroke="#FEF08A" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
    ),
    torso: (
      <g>
        {/* Pillar-like volcanic stone legs */}
        <path
          d="M 92 158 L 80 208 L 110 212 L 116 164 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M 136 164 L 142 212 L 174 206 L 162 156 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Ultra-wide Cracked Volcanic Basalt Behemoth Torso */}
        <path
          d="M 72 82 L 176 80 L 184 124 L 160 168 L 92 168 L 68 122 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Craggy Shoulder Boulders */}
        <polygon
          points="62,88 78,66 102,84 86,110"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Glowing Magma Fissures & Molten Furnace Belly */}
        <polygon
          points="106,110 142,110 148,136 124,152 100,136"
          fill={`url(#${uid}-core)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Jagged basalt teeth framing molten furnace core */}
        <polygon points="110,110 116,120 122,110" fill="#292524" />
        <polygon points="126,110 132,120 138,110" fill="#292524" />
        <polygon points="112,144 118,134 124,148" fill="#292524" />
        <path
          d="M 80 94 L 104 112 M 168 96 L 144 112 M 96 158 L 110 142 M 154 158 L 138 142"
          stroke="#FEF08A"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>
    ),
    head: (
      <g>
        {/* Massive Curved Ram-Bull Volcanic Horns */}
        <path
          d="M 98 68 C 68 62, 46 38, 58 16 C 68 34, 84 48, 104 54 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M 132 68 C 164 62, 188 38, 178 16 C 166 34, 148 48, 126 54 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M 62 24 C 72 40, 84 49, 98 54" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M 174 24 C 164 40, 150 49, 134 54" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" />

        {/* Craggy Titan Skull & Underbite Magma Maw */}
        <path
          d="M 92 58 L 116 48 L 138 58 L 140 94 L 114 102 L 88 92 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <polygon points="96,84 132,84 126,96 102,96" fill={`url(#${uid}-core)`} />
        {/* Underbite obsidian tusks */}
        <polygon points="94,92 90,78 100,88" fill={`url(#${uid}-bone)`} stroke={INK} strokeWidth="1.6" />
        <polygon points="134,92 138,78 128,88" fill={`url(#${uid}-bone)`} stroke={INK} strokeWidth="1.6" />
        {/* Blazing Solar-Magma Eyes */}
        <polygon points="96,68 110,73 106,78 94,74" fill="#FEF08A" />
        <polygon points="132,68 118,73 122,78 134,74" fill="#FEF08A" />
      </g>
    ),
    weapon: (
      <g>
        {/* Heavy Iron War-Haft */}
        <path
          d="M 172 152 L 56 88"
          stroke={INK}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 172 152 L 56 88"
          stroke={`url(#${uid}-darkMetal)`}
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Massive Boulder Shoulder & Arm */}
        <path
          d="M 148 82 C 172 72, 194 88, 188 116 L 154 122 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Colossal Magma-Cracked Volcanic War-Hammer Head */}
        <g transform="rotate(-26 52 88)">
          <polygon
            points="24,58 80,58 86,116 20,116 14,88"
            fill={`url(#${uid}-primary)`}
            stroke={INK}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <polygon points="26,64 78,64 74,74 30,74" fill={`url(#${uid}-secondary)`} />
          <path
            d="M 28 88 L 52 82 L 76 92 M 52 66 L 52 108"
            stroke="#FEF08A"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="52" cy="85" r="5" fill="#FFFFFF" />
        </g>
      </g>
    ),
  };
}

// ============================================================================
// 6. OVERLORD — Citadel Overlord [FINAL BOSS]
// Colossal winged dark-indigo & gold monarch, jagged royal crown,
// blazing crimson-gold eyes, floating runic halo, twin gleaming hellblades
// ============================================================================

function buildOverlordRig(uid: string): BossRigDefinition {
  const haloSpokes = [0, 45, 90, 135, 180, 225, 270, 315];
  return {
    haloOrigin: [126, 94],
    haloSpin: true,
    wingOrigin: [128, 98],
    offhandOrigin: [90, 114],
    headOrigin: [122, 62],
    weaponOrigin: [154, 112],
    halo: (
      <g>
        {/* Grand Floating Golden Runic Halo */}
        <circle cx="126" cy="94" r="68" stroke={`url(#${uid}-gold)`} strokeWidth="3" opacity="0.9" />
        <circle
          cx="126"
          cy="94"
          r="58"
          stroke="#FEF08A"
          strokeWidth="1.5"
          strokeDasharray="10 6"
          opacity="0.75"
        />
        {haloSpokes.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 126 + Math.cos(rad) * 66;
          const y1 = 94 + Math.sin(rad) * 66;
          const x2 = 126 + Math.cos(rad) * 80;
          const y2 = 94 + Math.sin(rad) * 80;
          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#FDE047"
              strokeWidth="3"
              strokeLinecap="round"
            />
          );
        })}
      </g>
    ),
    wings: (
      <g>
        {/* Upper-Left & Upper-Right Colossal Sovereign Arch-Wings */}
        <path
          d="M 112 92 C 84 54, 48 30, 16 24 C 28 48, 34 66, 22 80 C 46 80, 62 92, 56 108 C 76 102, 96 104, 110 108 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 138 92 C 166 52, 202 28, 232 20 C 222 48, 216 66, 228 82 C 204 82, 188 94, 194 112 C 174 104, 154 104, 140 108 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Golden Wing Trim & Crimson-Gold Energy Pinions */}
        <path
          d="M 110 90 C 84 54, 50 32, 18 25 M 140 90 C 166 52, 200 30, 230 22"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="4.2"
          strokeLinecap="round"
          fill="none"
        />
        {/* Lower Pair of Seraph-Monarch Pinions */}
        <path
          d="M 142 114 C 174 118, 202 136, 218 166 C 194 158, 174 158, 168 174 C 154 154, 144 138, 138 126 Z"
          fill="#1E1B4B"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    ),
    offhand: (
      <g>
        {/* Left Sovereign Gauntlet & Offhand Gleaming Hellblade */}
        <polygon
          points="80,104 98,100 96,124 78,122"
          fill={`url(#${uid}-primary)`}
          stroke={`url(#${uid}-gold)`}
          strokeWidth="2"
        />
        {/* Winged Gold Crossguard */}
        <polygon
          points="72,110 92,124 82,134 64,118"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2"
        />
        {/* Offhand Hellblade plunging forward-left */}
        <path
          d="M 76 120 L 18 162 L 26 142 L 70 112 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M 70 118 L 24 154" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    ),
    torso: (
      <g>
        {/* Regal Crimson-Lined Sovereign War-Skirt & Greaves */}
        <path
          d="M 96 140 L 80 208 L 106 202 L 122 214 L 140 202 L 166 208 L 150 140 Z"
          fill="#7F1D1D"
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M 100 142 L 88 204 L 114 194 L 116 144 Z M 146 142 L 158 204 L 132 194 L 130 144 Z"
          fill={`url(#${uid}-primary)`}
          stroke={`url(#${uid}-gold)`}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Sculpted Dark-Indigo & 24k Gold Monarch Cuirass */}
        <path
          d="M 88 84 L 158 84 L 162 118 L 146 148 L 100 148 L 84 118 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.7"
          strokeLinejoin="round"
        />
        {/* Winged Golden Pauldrons */}
        <polygon
          points="70,84 96,74 104,96 78,104"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon
          points="178,84 150,74 142,96 170,104"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* 24k Gold Breastplate Filigree */}
        <path
          d="M 94 88 L 123 102 L 152 88 M 102 144 L 123 130 L 144 144"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        {/* Blazing Crimson-Gold Sovereign Sun-Core */}
        <polygon
          points="123,96 137,114 123,132 109,114"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.2"
        />
        <polygon points="123,102 132,114 123,126 114,114" fill="#EF4444" />
        <circle cx="123" cy="114" r="4.2" fill="#FEF9C3" />
      </g>
    ),
    head: (
      <g>
        {/* Dark-Indigo Horned Monarch War-Helm */}
        <path
          d="M 100 54 L 144 54 L 142 84 L 122 94 L 102 84 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Golden Faceplate Mask */}
        <path
          d="M 104 68 L 122 76 L 140 68 L 136 84 L 122 92 L 108 84 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2"
        />

        {/* Towering Jagged 5-Spire Royal Golden Crown */}
        <polygon
          points="96,56 90,32 106,46 112,24 122,42 122,14 122,42 132,24 138,46 154,32 148,56"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Central Sovereign Crown Spire & Ruby Gem */}
        <polygon
          points="115,46 122,12 129,46"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon points="122,36 127,44 122,52 117,44" fill="#EF4444" stroke={INK} strokeWidth="1.4" />

        {/* Blazing Crimson-Gold Eyes with luminous trails */}
        <polygon points="103,62 118,67 114,72 101,67" fill="#EF4444" />
        <polygon points="141,62 126,67 130,72 143,67" fill="#EF4444" />
        <circle cx="110" cy="66" r="2.5" fill="#FEF9C3" />
        <circle cx="134" cy="66" r="2.5" fill="#FEF9C3" />
      </g>
    ),
    weapon: (
      <g>
        {/* Prime Gleaming Hellblade held high & forward */}
        <path d="M 154 114 L 122 118" stroke={`url(#${uid}-primary)`} strokeWidth="9" strokeLinecap="round" />
        {/* Ornate Winged Gold Crossguard */}
        <polygon
          points="116,96 130,104 116,138 104,128"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        {/* Gleaming Indigo-Gold-Crimson Greatsword Blade */}
        <path
          d="M 114 108 L 28 72 L 12 76 L 26 94 L 108 126 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M 108 116 L 28 82 L 34 89 L 104 121 Z" fill="#1E1B4B" />
        <path d="M 104 115 L 34 85" stroke="#EF4444" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M 112 109 L 26 74" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
      </g>
    ),
  };
}

// ============================================================================
// 7. SERPENT — Venomous Hydra
// Armored multi-fanged emerald serpent with spiked crest & toxic glow
// ============================================================================

function buildSerpentRig(uid: string): BossRigDefinition {
  return {
    haloOrigin: [128, 112],
    haloSpin: false,
    wingOrigin: [138, 114],
    offhandOrigin: [94, 170],
    headOrigin: [112, 78],
    weaponOrigin: [76, 98],
    halo: (
      <g opacity="0.86">
        <circle
          cx="128"
          cy="112"
          r="64"
          stroke="#22C55E"
          strokeWidth="1.8"
          strokeDasharray="14 8"
          strokeOpacity="0.52"
        />
        {/* Floating glowing acid venom droplets */}
        <circle cx="62" cy="56" r="4" fill="#A3E635" />
        <circle cx="192" cy="116" r="4.5" fill="#4ADE80" />
        <circle cx="72" cy="146" r="3" fill="#DCFCE7" />
      </g>
    ),
    wings: (
      <g>
        {/* Rear Right Flanking Hydra Neck & Fanged Head */}
        <path
          d="M 142 118 C 164 102, 188 76, 176 52 L 152 54 L 164 68 L 148 74 C 158 88, 144 102, 130 112 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <polygon points="176,52 198,38 188,62" fill={`url(#${uid}-wing)`} stroke={INK} strokeWidth="2" />
        <polygon points="155,55 158,63 161,55" fill="#FFFFFF" />
        <circle cx="168" cy="56" r="2.6" fill="#FEF08A" />

        {/* Upper-Left Flanking Hydra Neck & Fanged Head */}
        <path
          d="M 114 106 C 102 78, 96 52, 76 38 L 54 46 L 68 56 L 56 64 C 76 68, 90 88, 102 108 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <polygon points="76,38 90,22 88,46" fill={`url(#${uid}-wing)`} stroke={INK} strokeWidth="2" />
        <polygon points="58,47 61,55 64,48" fill="#FFFFFF" />
        <circle cx="70" cy="45" r="2.6" fill="#FEF08A" />
      </g>
    ),
    offhand: (
      <g>
        {/* Lashing Spiked Emerald Venom-Tail curling forward */}
        <path
          d="M 104 184 C 76 188, 52 178, 34 162 C 44 184, 68 202, 104 202 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <polygon points="34,162 20,152 32,174" fill={`url(#${uid}-wing)`} stroke={INK} strokeWidth="2" />
      </g>
    ),
    torso: (
      <g>
        {/* Muscular Coiled Emerald Serpent Base & Flared Chest-Hood */}
        <path
          d="M 104 92 C 142 92, 156 134, 184 156 C 206 172, 198 206, 156 210 C 110 214, 84 196, 88 168 C 92 146, 94 118, 104 92 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.7"
          strokeLinejoin="round"
        />
        {/* Chartreuse-Gold Ribbed Ventral Belly Armor */}
        <path
          d="M 106 102 C 102 136, 98 168, 122 192 C 140 204, 166 202, 180 192"
          stroke={`url(#${uid}-secondary)`}
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 98 118 L 114 120 M 96 136 L 112 138 M 96 154 L 112 154 M 102 172 L 116 168 M 114 188 L 126 180"
          stroke="#14532D"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Dorsal Razor Spines */}
        <polygon points="140,108 158,100 148,122" fill={`url(#${uid}-wing)`} stroke={INK} strokeWidth="2" />
        <polygon points="154,130 174,124 164,144" fill={`url(#${uid}-wing)`} stroke={INK} strokeWidth="2" />

        {/* Throbbing Toxic Bio-Core */}
        <circle cx="114" cy="128" r="10" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="2" />
        <circle cx="114" cy="128" r="3.5" fill="#FFFFFF" />
      </g>
    ),
    head: (
      <g>
        {/* Flared Spiked Cobra-Hydra Crest */}
        <polygon
          points="116,60 152,38 142,66 158,72 136,86 144,100 118,94"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Lower Hydra Jaw & Forked Neon Tongue */}
        <path
          d="M 114 82 L 64 102 L 74 110 L 120 94 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M 74 94 L 40 98 L 28 92 M 40 98 L 30 106"
          stroke="#A3E635"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
        {/* Prime Crowned Alpha Hydra Upper Head */}
        <path
          d="M 126 68 L 100 54 L 54 68 L 50 80 L 86 82 L 116 86 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* 4 Gleaming Curved Ivory Venom-Fangs */}
        <polygon points="58,79 62,93 67,80" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
        <polygon points="72,80 76,91 80,81" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
        <polygon points="68,101 71,92 75,99" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
        {/* Piercing Slit Golden-Emerald Eye */}
        <polygon points="84,64 100,60 96,70 82,69" fill="#FEF08A" stroke={INK} strokeWidth="1.8" />
        <polygon points="90,62 93,62 92,69 89,69" fill="#14532D" />
      </g>
    ),
    weapon: (
      <g>
        {/* Condensed Swirling Toxic Acid-Orb & Venom Splash */}
        <circle cx="38" cy="112" r="13" fill={`url(#${uid}-core)`} stroke="#15803D" strokeWidth="2" />
        <circle cx="34" cy="108" r="4" fill="#FFFFFF" opacity="0.9" />
        <path
          d="M 54 98 C 40 88, 22 94, 18 112 C 20 128, 38 136, 54 124"
          stroke="#A3E635"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="24" cy="134" r="3.5" fill="#4ADE80" />
      </g>
    ),
  };
}

// ============================================================================
// 8. ARCHITECT — Necro-Mecha Tyrant
// Clockwork-steel colossus, glowing furnace eye, rotating spiked gears
// ============================================================================

function buildArchitectRig(uid: string): BossRigDefinition {
  const backGear = buildGearPath(128, 102, 72, 62, 14);
  const shoulderGear = buildGearPath(176, 76, 30, 22, 10);
  const sawHead = buildGearPath(48, 102, 30, 21, 12);

  return {
    haloOrigin: [128, 102],
    haloSpin: true,
    wingOrigin: [142, 92],
    offhandOrigin: [86, 120],
    headOrigin: [118, 68],
    weaponOrigin: [154, 114],
    halo: (
      <g opacity="0.88">
        {/* Giant Rotating Brass Clockwork Master-Gear */}
        <path
          d={backGear}
          fill={`url(#${uid}-secondary)`}
          fillOpacity="0.28"
          stroke="#F97316"
          strokeWidth="2"
        />
        <circle cx="128" cy="102" r="46" stroke="#FCD34D" strokeWidth="1.8" strokeDasharray="12 8" opacity="0.55" />
      </g>
    ),
    wings: (
      <g>
        {/* Belching Iron Smokestacks behind shoulders */}
        <path
          d="M 102 86 L 92 38 L 106 36 L 114 84 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <ellipse cx="99" cy="37" rx="7" ry="3" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="1.6" />
        <path
          d="M 142 86 L 154 34 L 168 38 L 154 86 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <ellipse cx="161" cy="36" rx="7" ry="3" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="1.6" />

        {/* Spiked Bronze Shoulder Clockwork Gear */}
        <path
          d={shoulderGear}
          fill={`url(#${uid}-secondary)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <circle cx="176" cy="76" r="10" fill={`url(#${uid}-darkMetal)`} stroke={INK} strokeWidth="2" />
        <circle cx="176" cy="76" r="4.5" fill={`url(#${uid}-core)`} />
      </g>
    ),
    offhand: (
      <g>
        {/* Hydraulic Crusher Pincer-Claw */}
        <path
          d="M 88 112 L 62 116 L 38 104 L 46 118 L 62 122 L 44 130 L 38 142 L 66 132 L 88 126 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="64" cy="122" r="5" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="1.8" />
      </g>
    ),
    torso: (
      <g>
        {/* Heavy Industrial Iron Treads / Piston Greaves */}
        <path
          d="M 94 158 L 84 208 L 112 210 L 116 160 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 132 160 L 138 210 L 166 208 L 154 158 Z"
          fill={`url(#${uid}-darkMetal)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Riveted Clockwork-Steel Colossus Chassis */}
        <path
          d="M 82 86 L 164 86 L 170 132 L 150 164 L 96 164 L 78 130 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.7"
          strokeLinejoin="round"
        />
        {/* Brass trim & rivets */}
        <path
          d="M 86 92 L 160 92"
          stroke={`url(#${uid}-secondary)`}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="92" cy="102" r="2.2" fill="#FCD34D" />
        <circle cx="154" cy="102" r="2.2" fill="#FCD34D" />
        <circle cx="92" cy="148" r="2.2" fill="#FCD34D" />
        <circle cx="154" cy="148" r="2.2" fill="#FCD34D" />

        {/* Blazing Iron-Grated Furnace Boiler Core */}
        <circle cx="123" cy="126" r="22" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2.4" />
        <circle cx="123" cy="126" r="17" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="2" />
        <path
          d="M 115 110 L 115 142 M 123 109 L 123 143 M 131 110 L 131 142"
          stroke={INK}
          strokeWidth="2.4"
        />
        <circle cx="123" cy="126" r="5" fill="#FFFFFF" opacity="0.9" />
      </g>
    ),
    head: (
      <g>
        {/* Domed Iron Skull-Turret Helm */}
        <path
          d="M 96 68 C 96 44, 142 44, 142 68 L 140 88 L 98 88 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Brass Gear-Crest & Pressure Horns */}
        <polygon points="114,48 119,32 125,48" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2" />
        <polygon points="96,62 80,52 96,72" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2" />
        <polygon points="142,62 158,52 142,72" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2" />
        {/* Vertical Furnace Jaw Grill */}
        <rect x="106" y="76" width="26" height="10" rx="2" fill="#29150E" stroke={INK} strokeWidth="1.8" />
        <path d="M 112 77 L 112 85 M 119 77 L 119 85 M 126 77 L 126 85" stroke="#FB923C" strokeWidth="2" />
        {/* Blazing Cyclopean Furnace Eye Lens */}
        <circle cx="119" cy="64" r="10" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2.2" />
        <circle cx="119" cy="64" r="7" fill={`url(#${uid}-core)`} />
        <circle cx="117" cy="62" r="2.5" fill="#FFFFFF" />
      </g>
    ),
    weapon: (
      <g>
        {/* Piston Boom Arm */}
        <path
          d="M 156 116 L 52 102"
          stroke={INK}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 156 116 L 52 102"
          stroke={`url(#${uid}-darkMetal)`}
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Giant Molten-Bronze Clockwork Buzzsaw Axe-Head */}
        <path
          d={sawHead}
          fill={`url(#${uid}-blade)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="48" cy="102" r="14" fill={`url(#${uid}-secondary)`} stroke={INK} strokeWidth="2.2" />
        <circle cx="48" cy="102" r="7" fill={`url(#${uid}-core)`} />
        <circle cx="48" cy="102" r="2.8" fill="#FFFFFF" />
      </g>
    ),
  };
}

// ============================================================================
// 9. SCARAB — Pharaoh of the Sands
// Cursed obsidian-and-gold jackal guardian, solar eyes, radiant scepter
// ============================================================================

function buildScarabRig(uid: string): BossRigDefinition {
  return {
    haloOrigin: [126, 90],
    haloSpin: true,
    wingOrigin: [134, 102],
    offhandOrigin: [88, 120],
    headOrigin: [118, 66],
    weaponOrigin: [150, 114],
    halo: (
      <g opacity="0.9">
        {/* Radiant Egyptian Solar Sun-Disc & Hieroglyphic Ring */}
        <circle cx="126" cy="90" r="62" stroke={`url(#${uid}-gold)`} strokeWidth="2.4" opacity="0.72" />
        <circle
          cx="126"
          cy="90"
          r="52"
          stroke="#FDE047"
          strokeWidth="1.5"
          strokeDasharray="8 6"
          opacity="0.65"
        />
        <polygon points="126,18 131,30 121,30" fill="#FDE047" />
        <polygon points="198,90 186,95 186,85" fill="#FDE047" />
        <polygon points="54,90 66,95 66,85" fill="#FDE047" />
      </g>
    ),
    wings: (
      <g>
        {/* Gilded Scarab & Royal Falcon Pinions in Gold & Lapis-Lazuli */}
        <path
          d="M 138 96 C 172 72, 204 68, 226 64 C 214 84, 198 96, 216 106 C 194 112, 178 118, 188 132 C 166 128, 148 122, 136 114 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 146 104 C 174 90, 196 86, 214 84"
          stroke={`url(#${uid}-secondary)`}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M 144 112 C 168 104, 188 104, 202 106"
          stroke="#14B8A6"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>
    ),
    offhand: (
      <g>
        {/* Curved Golden Pharaoh Khopesh Sickle-Sword */}
        <path
          d="M 88 118 L 68 124 C 48 114, 34 128, 42 148 C 30 132, 34 106, 62 112 L 88 110 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M 56 113 C 38 112, 34 130, 42 144" stroke="#FEF9C3" strokeWidth="1.8" fill="none" />
      </g>
    ),
    torso: (
      <g>
        {/* Obsidian Jackal Legs with Golden Pharaoh Greaves */}
        <path
          d="M 100 156 L 90 208 L 108 210 L 114 160 Z M 134 160 L 140 210 L 158 208 L 146 156 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M 93 176 L 110 176 L 106 206 L 91 206 Z M 138 176 L 155 176 L 157 206 L 140 206 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2"
        />

        {/* Pleated Royal Shendyt Battle-Kilt & Lapis Cartouche Sash */}
        <polygon
          points="94,146 152,146 160,184 88,184"
          fill={`url(#${uid}-bone)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <polygon
          points="114,146 132,146 138,198 123,208 108,198"
          fill={`url(#${uid}-secondary)`}
          stroke={`url(#${uid}-gold)`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Polished Black-Obsidian Guardian Torso */}
        <path
          d="M 86 88 L 160 88 L 152 148 L 94 148 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Broad Gold, Lapis & Turquoise Royal Usekh Collar */}
        <path
          d="M 82 86 C 96 114, 150 114, 164 86 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.4"
        />
        <path
          d="M 90 90 C 102 106, 144 106, 156 90"
          stroke={`url(#${uid}-secondary)`}
          strokeWidth="4"
          fill="none"
        />
        {/* Gleaming Golden Scarab Chest-Emblem & Solar Core */}
        <ellipse cx="123" cy="122" rx="11" ry="14" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="2.2" />
        <path d="M 112 120 L 98 114 L 102 126 Z M 134 120 L 148 114 L 144 126 Z" fill={`url(#${uid}-gold)`} />
        <circle cx="123" cy="120" r="4" fill="#FFFFFF" />
      </g>
    ),
    head: (
      <g>
        {/* Striped Gold & Lapis Nemes Pharaoh Headdress */}
        <path
          d="M 94 52 C 96 36, 148 36, 152 54 L 162 92 L 142 94 L 138 72 L 104 72 L 100 92 L 86 88 Z"
          fill={`url(#${uid}-gold)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 94 62 L 102 62 M 90 74 L 101 74 M 140 62 L 154 62 M 141 74 L 158 74"
          stroke={`url(#${uid}-secondary)`}
          strokeWidth="4"
        />
        {/* Tall Pointed Black-Obsidian & Gold Anubis Jackal Ears */}
        <polygon
          points="106,48 98,14 116,42"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon
          points="132,46 142,12 146,48"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon points="105,42 101,22 111,40" fill={`url(#${uid}-gold)`} />
        <polygon points="136,42 141,20 142,43" fill={`url(#${uid}-gold)`} />

        {/* Sculpted Black-Obsidian Jackal Snout facing left */}
        <path
          d="M 134 52 L 102 50 L 66 68 L 70 78 L 104 80 L 132 76 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Golden Cobra Uraeus & Pharaoh Chin-Spike */}
        <circle cx="102" cy="46" r="4.5" fill={`url(#${uid}-core)`} stroke={INK} strokeWidth="1.5" />
        <polygon points="102,80 98,96 108,80" fill={`url(#${uid}-gold)`} stroke={INK} strokeWidth="1.8" />
        {/* Blazing Solar-Gold Eye */}
        <polygon points="94,60 110,58 106,66 92,65" fill="#FEF9C3" />
      </g>
    ),
    weapon: (
      <g>
        {/* Tall Radiant Solar Ankh-Scepter */}
        <path
          d="M 152 198 L 48 64"
          stroke={INK}
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M 152 198 L 48 64"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        {/* Radiant Golden Ankh & Blazing Sun-Orb Finial */}
        <g transform="translate(42, 56) rotate(-38)">
          <ellipse cx="0" cy="-12" rx="11" ry="15" stroke={`url(#${uid}-gold)`} strokeWidth="5" fill="none" />
          <line x1="-14" y1="4" x2="14" y2="4" stroke={`url(#${uid}-gold)`} strokeWidth="5" strokeLinecap="round" />
          <circle cx="0" cy="-12" r="8" fill={`url(#${uid}-core)`} />
          <circle cx="0" cy="-12" r="3.5" fill="#FFFFFF" />
        </g>
      </g>
    ),
  };
}

// ============================================================================
// 10. WENDIGO — Glacial Wendigo
// Antlered frost fiend, glowing ice-blue ribcage, frozen claws
// ============================================================================

function buildWendigoRig(uid: string): BossRigDefinition {
  return {
    haloOrigin: [128, 108],
    haloSpin: false,
    wingOrigin: [128, 74],
    offhandOrigin: [84, 120],
    headOrigin: [106, 72],
    weaponOrigin: [150, 112],
    halo: (
      <g opacity="0.86">
        <circle
          cx="128"
          cy="108"
          r="64"
          stroke="#38BDF8"
          strokeWidth="1.8"
          strokeDasharray="10 9"
          strokeOpacity="0.52"
        />
        <polygon points="196,74 206,80 196,86 186,80" fill="#E0F2FE" />
        <polygon points="62,56 68,66 62,76 56,66" fill="#BAE6FD" />
      </g>
    ),
    wings: (
      <g>
        {/* Towering Branching Permafrost Stag-Antlers */}
        <path
          d="M 104 54 C 86 38, 76 24, 74 10 C 82 22, 90 28, 98 30 L 94 14 C 102 26, 106 38, 112 48 Z"
          fill={`url(#${uid}-bone)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M 124 54 C 154 42, 184 28, 206 10 C 194 30, 180 40, 166 44 L 188 32 C 174 48, 154 56, 132 62 Z"
          fill={`url(#${uid}-bone)`}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Glowing Permafrost Back-Spikes */}
        <polygon
          points="142,84 184,54 166,94"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon
          points="154,102 198,84 172,116"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </g>
    ),
    offhand: (
      <g>
        {/* Sinewy frostbitten left arm & oversized translucent cyan ice-talons */}
        <path
          d="M 88 110 L 60 120 L 32 108 L 52 124 L 26 126 L 52 134 L 36 146 L 68 134 L 90 124 Z"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      </g>
    ),
    torso: (
      <g>
        {/* Digitigrade Clawed Beast Legs */}
        <path
          d="M 98 158 L 82 186 L 90 210 L 108 208 L 102 186 L 116 162 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M 136 160 L 154 186 L 146 210 L 166 208 L 172 184 L 154 156 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Hunched Winter-Furred Predator Upper Frame */}
        <path
          d="M 80 86 C 96 68, 152 68, 170 92 L 156 162 L 96 162 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.7"
          strokeLinejoin="round"
        />
        {/* Jagged White Winter Mane Ruff */}
        <polygon
          points="78,88 94,74 106,92 120,76 136,92 152,76 170,92 154,104 138,98 122,106 104,98"
          fill={`url(#${uid}-bone)`}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Exposed Glowing Ice-Blue Ribcage & Frozen Star-Heart */}
        <ellipse cx="123" cy="128" rx="20" ry="24" fill="#082F49" stroke={INK} strokeWidth="2.2" />
        <ellipse cx="123" cy="128" rx="15" ry="19" fill={`url(#${uid}-core)`} />
        <path
          d="M 103 114 Q 123 122 143 114 M 102 126 Q 123 134 144 126 M 105 138 Q 123 146 141 138"
          stroke={`url(#${uid}-bone)`}
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
        <line x1="123" y1="108" x2="123" y2="148" stroke="#082F49" strokeWidth="2.6" />
        <circle cx="123" cy="126" r="4.5" fill="#FFFFFF" />
      </g>
    ),
    head: (
      <g>
        {/* Jagged Frostbitten Lower Jaw & Hanging Icicles */}
        <path
          d="M 110 78 L 62 92 L 72 102 L 116 90 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon points="68,98 71,110 75,99" fill="#E0F2FE" />
        <polygon points="82,96 85,106 88,95" fill="#BAE6FD" />

        {/* Weathered Bleached Bone Stag-Beast Skull */}
        <path
          d="M 126 62 L 102 50 L 50 68 L 46 78 L 80 82 L 108 86 L 126 76 Z"
          fill={`url(#${uid}-bone)`}
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        {/* Serrated skull teeth */}
        <polygon points="56,79 60,88 64,80" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
        <polygon points="68,80 72,88 76,81" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
        {/* Deep Abyssal Eye Socket Blazing with Ice-Blue Flame */}
        <polygon points="82,62 102,58 98,70 80,69" fill="#090D16" />
        <circle cx="91" cy="64" r="3.6" fill="#38BDF8" />
        <circle cx="90" cy="64" r="1.8" fill="#FFFFFF" />
        <path d="M 94 62 C 108 56, 120 56, 132 60" stroke="#7DD3FC" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    ),
    weapon: (
      <g>
        {/* Muscular Right Beast-Arm & Colossal Permafrost Glacier-Claws */}
        <path
          d="M 146 92 C 168 88, 178 106, 162 124 L 116 128 L 112 112 Z"
          fill={`url(#${uid}-primary)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* 3 Giant Serrated Permafrost Ice-Blades */}
        <polygon
          points="116,110 22,88 46,104 114,120"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon
          points="116,118 16,112 44,124 114,126"
          fill="#F0F9FF"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <polygon
          points="116,125 28,136 56,140 114,130"
          fill={`url(#${uid}-wing)`}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      </g>
    ),
  };
}

function buildBossRig(kind: BossCharacterKey, uid: string): BossRigDefinition {
  switch (kind) {
    case 'sentinel':
      return buildSentinelRig(uid);
    case 'dragon':
      return buildDragonRig(uid);
    case 'warden':
      return buildWardenRig(uid);
    case 'phantom':
      return buildPhantomRig(uid);
    case 'titan':
      return buildTitanRig(uid);
    case 'overlord':
      return buildOverlordRig(uid);
    case 'serpent':
      return buildSerpentRig(uid);
    case 'architect':
      return buildArchitectRig(uid);
    case 'scarab':
      return buildScarabRig(uid);
    case 'wendigo':
      return buildWendigoRig(uid);
  }
}

// ============================================================================
// 5-State Combat Choreography & Articulated Framer Motion Engine
// ============================================================================

interface ArticulatedMotionSet {
  stageAnimate: TargetAndTransition;
  stageTransition: Transition;
  haloAnimate: TargetAndTransition;
  haloTransition: Transition;
  wingsAnimate: TargetAndTransition;
  wingsTransition: Transition;
  offhandAnimate: TargetAndTransition;
  offhandTransition: Transition;
  torsoAnimate: TargetAndTransition;
  torsoTransition: Transition;
  headAnimate: TargetAndTransition;
  headTransition: Transition;
  weaponAnimate: TargetAndTransition;
  weaponTransition: Transition;
}

function getBossMotion(
  state: BossAnimationState,
  haloSpin: boolean,
  reducedMotion: boolean
): ArticulatedMotionSet {
  if (reducedMotion) {
    const staticPose: Record<BossAnimationState, TargetAndTransition> = {
      idle: { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 },
      roar: { x: 0, y: -4, rotate: 2, scale: 1.05, opacity: 1 },
      attack: { x: -12, y: 0, rotate: -4, scale: 1.03, opacity: 1 },
      hit: { x: 10, y: -2, rotate: 6, scale: 0.96, opacity: 0.92 },
      defeat: { x: 12, y: 24, rotate: 14, scale: 0.86, opacity: 0.42 },
    };
    const instant: Transition = { duration: 0.15 };
    return {
      stageAnimate: staticPose[state],
      stageTransition: instant,
      haloAnimate: { rotate: 0, scale: state === 'roar' ? 1.1 : 1, opacity: state === 'defeat' ? 0.2 : 0.9 },
      haloTransition: instant,
      wingsAnimate: { rotate: state === 'roar' ? 8 : 0, scale: 1 },
      wingsTransition: instant,
      offhandAnimate: { rotate: state === 'attack' ? -12 : 0 },
      offhandTransition: instant,
      torsoAnimate: { scale: 1 },
      torsoTransition: instant,
      headAnimate: { rotate: state === 'roar' ? 6 : 0 },
      headTransition: instant,
      weaponAnimate: { rotate: state === 'attack' ? -20 : 0 },
      weaponTransition: instant,
    };
  }

  switch (state) {
    case 'roar':
      return {
        stageAnimate: { x: [0, 3, -2, 0], y: [0, -11, -7], rotate: [0, 3, 1.5], scale: [1, 1.09, 1.06], opacity: 1 },
        stageTransition: { duration: 0.65, ease: 'easeOut' },
        haloAnimate: { rotate: haloSpin ? 180 : 12, scale: [1, 1.18, 1.12], opacity: 1 },
        haloTransition: { duration: 0.7, ease: 'easeOut' },
        wingsAnimate: { rotate: [0, 14, 10], scale: [1, 1.08, 1.05] },
        wingsTransition: { duration: 0.62, ease: 'easeOut' },
        offhandAnimate: { rotate: [0, -16, -12], y: -4 },
        offhandTransition: { duration: 0.6, ease: 'easeOut' },
        torsoAnimate: { scale: [1, 1.05, 1.03] },
        torsoTransition: { duration: 0.6, ease: 'easeOut' },
        headAnimate: { rotate: [0, 10, 7], y: -3 },
        headTransition: { duration: 0.55, ease: 'easeOut' },
        weaponAnimate: { rotate: [0, 22, 16], y: -6 },
        weaponTransition: { duration: 0.6, ease: 'easeOut' },
      };

    case 'attack':
      return {
        stageAnimate: {
          x: [0, 10, -24, -14],
          y: [0, -6, 3, 1],
          rotate: [0, 5, -9, -5],
          scale: [1, 1.03, 1.07, 1.03],
          opacity: 1,
        },
        stageTransition: { duration: 0.56, times: [0, 0.22, 0.54, 1], ease: 'easeOut' },
        haloAnimate: { rotate: haloSpin ? -120 : -14, scale: [1, 1.14, 1.06], opacity: 1 },
        haloTransition: { duration: 0.56, ease: 'easeOut' },
        wingsAnimate: { rotate: [0, 12, -10, -5], scale: 1.04 },
        wingsTransition: { duration: 0.56, times: [0, 0.24, 0.58, 1], ease: 'easeOut' },
        offhandAnimate: { rotate: [0, 10, -22, -14] },
        offhandTransition: { duration: 0.56, times: [0, 0.24, 0.56, 1], ease: 'easeOut' },
        torsoAnimate: { scale: [1, 1.03, 1.01] },
        torsoTransition: { duration: 0.52 },
        headAnimate: { rotate: [0, 4, -7, -4] },
        headTransition: { duration: 0.54, times: [0, 0.22, 0.56, 1] },
        weaponAnimate: {
          rotate: [0, 24, -34, -22],
          x: [0, 4, -10, -6],
          y: [0, -6, 6, 3],
        },
        weaponTransition: { duration: 0.56, times: [0, 0.22, 0.54, 1], ease: 'easeOut' },
      };

    case 'hit':
      return {
        stageAnimate: {
          x: [0, 22, 11, 16, 8],
          y: [0, -7, 2, -2, 0],
          rotate: [0, 13, 6, 9, 4],
          scale: [1, 0.93, 0.98, 0.96, 0.98],
          opacity: 1,
        },
        stageTransition: { duration: 0.52, times: [0, 0.2, 0.48, 0.74, 1], ease: 'easeOut' },
        haloAnimate: { scale: [1, 0.88, 1.02, 0.96], opacity: [0.9, 0.45, 0.8] },
        haloTransition: { duration: 0.5 },
        wingsAnimate: { rotate: [0, 16, 7, 10] },
        wingsTransition: { duration: 0.5 },
        offhandAnimate: { rotate: [0, 18, 8] },
        offhandTransition: { duration: 0.5 },
        torsoAnimate: { scale: [1, 0.95, 0.99] },
        torsoTransition: { duration: 0.45 },
        headAnimate: { rotate: [0, 14, 6, 8] },
        headTransition: { duration: 0.5 },
        weaponAnimate: { rotate: [0, 20, 10, 12] },
        weaponTransition: { duration: 0.5 },
      };

    case 'defeat':
      return {
        stageAnimate: {
          x: [0, -10, 12, -8, 6, 0],
          y: [0, -6, 2, 12, 28],
          rotate: [0, -6, 8, -5, 16],
          scale: [1, 1.09, 1.02, 0.72, 0.16],
          opacity: [1, 1, 0.92, 0.45, 0],
        },
        stageTransition: {
          duration: 1.08,
          times: [0, 0.2, 0.42, 0.72, 1],
          ease: 'easeInOut',
        },
        haloAnimate: { scale: [1, 1.45, 1.9], opacity: [0.95, 0.75, 0], rotate: [0, 90, 180] },
        haloTransition: { duration: 0.95, ease: 'easeOut' },
        wingsAnimate: { rotate: [0, 16, -24], scale: [1, 1.08, 0.75], opacity: [1, 0.85, 0] },
        wingsTransition: { duration: 0.95, ease: 'easeOut' },
        offhandAnimate: { rotate: [0, 12, -28], y: [0, -4, 18] },
        offhandTransition: { duration: 0.9, ease: 'easeOut' },
        torsoAnimate: { scale: [1, 1.08, 0.86] },
        torsoTransition: { duration: 0.9 },
        headAnimate: { rotate: [0, 10, -22], y: [0, -6, 12] },
        headTransition: { duration: 0.9, ease: 'easeOut' },
        weaponAnimate: { rotate: [0, -14, 28], y: [0, -4, 22] },
        weaponTransition: { duration: 0.9, ease: 'easeOut' },
      };

    case 'idle':
    default:
      return {
        stageAnimate: { x: 0, y: [0, -6, 0], rotate: [0, -0.8, 0], scale: 1, opacity: 1 },
        stageTransition: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' },
        haloAnimate: haloSpin
          ? { rotate: [0, 360], scale: 1, opacity: [0.78, 0.96, 0.78] }
          : { rotate: [-3, 3, -3], scale: [0.97, 1.04, 0.97], opacity: [0.75, 0.95, 0.75] },
        haloTransition: haloSpin
          ? {
              rotate: { duration: 18, repeat: Infinity, ease: 'linear' },
              opacity: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
            }
          : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' },
        wingsAnimate: { rotate: [-3.5, 5, -3.5], scale: [0.99, 1.02, 0.99] },
        wingsTransition: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
        offhandAnimate: { rotate: [-2.5, 3.5, -2.5], y: [0, -2, 0] },
        offhandTransition: { duration: 2.9, repeat: Infinity, ease: 'easeInOut' },
        torsoAnimate: { scale: [1, 1.016, 1] },
        torsoTransition: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' },
        headAnimate: { rotate: [-1.6, 1.8, -1.6] },
        headTransition: { duration: 3.3, repeat: Infinity, ease: 'easeInOut' },
        weaponAnimate: { rotate: [-2.8, 3.2, -2.8], x: 0, y: [0, -2.5, 0] },
        weaponTransition: { duration: 2.7, repeat: Infinity, ease: 'easeInOut' },
      };
  }
}

// ============================================================================
// Component
// ============================================================================

export interface BossCharacterProps {
  themeKey?: string | null;
  avatarEmoji?: string | null;
  isFinal?: boolean;
  state?: BossAnimationState;
  facing?: 'left' | 'right';
  className?: string;
}

/**
 * Crisp, zero-lag 2.5D Cel-Shaded SVG Boss Renderer matching EduFlow's Daylight Adventure art style.
 * Supports all 10 iconic course & citadel bosses with articulated 5-state Framer Motion animations.
 */
export const BossCharacter = memo(function BossCharacter({
  themeKey,
  avatarEmoji,
  isFinal = false,
  state = 'idle',
  facing = 'left',
  className = 'h-full w-full',
}: BossCharacterProps) {
  const kind = resolveBossCharacterKey(themeKey, avatarEmoji, isFinal);
  const rawId = useId();
  const uid = `boss-${kind}-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const prefersReducedMotion = Boolean(useReducedMotion());

  const palette = BOSS_PALETTES[kind];
  const rig = buildBossRig(kind, uid);
  const anim = getBossMotion(state, Boolean(rig.haloSpin), prefersReducedMotion);

  return (
    <div
      data-testid="boss-character"
      data-boss-key={kind}
      data-boss-state={state}
      data-boss-facing={facing}
      aria-hidden="true"
      className={`${className} relative select-none`}
      style={{
        transform: facing === 'right' ? 'scaleX(-1)' : undefined,
      }}
    >
      <motion.div
        className="relative h-full w-full"
        animate={anim.stageAnimate}
        transition={anim.stageTransition}
        style={{ transformOrigin: '52% 84%' }}
      >
        <svg
          viewBox="0 0 240 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full overflow-visible"
        >
          <BossGradientDefs uid={uid} palette={palette} />

          {/* Ground Contact Shadow & Ambient Backlight Halo */}
          <ellipse cx="124" cy="218" rx="68" ry="12" fill={`url(#${uid}-shadow)`} />
          <ellipse
            cx="124"
            cy="217"
            rx="46"
            ry="6"
            stroke={palette.accent}
            strokeWidth="1.4"
            strokeOpacity={state === 'defeat' ? 0.18 : 0.48}
          />
          <circle cx="124" cy="112" r="96" fill={`url(#${uid}-aura)`} />

          {/* Layer 1: Floating Runic Halo / Gears / Orbiting Shards */}
          <motion.g
            animate={anim.haloAnimate}
            transition={anim.haloTransition}
            style={{
              originX: `${rig.haloOrigin[0]}px`,
              originY: `${rig.haloOrigin[1]}px`,
              transformBox: 'view-box',
            }}
          >
            {rig.halo}
          </motion.g>

          {/* Layer 2: Sweeping Wings / Shroud / Dorsal Spires / Secondary Heads / Antlers */}
          <motion.g
            animate={anim.wingsAnimate}
            transition={anim.wingsTransition}
            style={{
              originX: `${rig.wingOrigin[0]}px`,
              originY: `${rig.wingOrigin[1]}px`,
              transformBox: 'view-box',
            }}
          >
            {rig.wings}
          </motion.g>

          {/* Layer 3: Offhand Weapon / Buckler / Secondary Claw */}
          <motion.g
            animate={anim.offhandAnimate}
            transition={anim.offhandTransition}
            style={{
              originX: `${rig.offhandOrigin[0]}px`,
              originY: `${rig.offhandOrigin[1]}px`,
              transformBox: 'view-box',
            }}
          >
            {rig.offhand}
          </motion.g>

          {/* Layer 4: Sculpted 2.5D Torso, Armor, Coils & Emissive Power Core */}
          <motion.g
            animate={anim.torsoAnimate}
            transition={anim.torsoTransition}
            style={{
              originX: '124px',
              originY: '132px',
              transformBox: 'view-box',
            }}
          >
            {rig.torso}
          </motion.g>

          {/* Layer 5: Menacing Horned Helm / Skull / Crown & Blazing Eyes */}
          <motion.g
            animate={anim.headAnimate}
            transition={anim.headTransition}
            style={{
              originX: `${rig.headOrigin[0]}px`,
              originY: `${rig.headOrigin[1]}px`,
              transformBox: 'view-box',
            }}
          >
            {rig.head}
          </motion.g>

          {/* Layer 6: Foreground Primary Weapon & Strike Arm */}
          <motion.g
            animate={anim.weaponAnimate}
            transition={anim.weaponTransition}
            style={{
              originX: `${rig.weaponOrigin[0]}px`,
              originY: `${rig.weaponOrigin[1]}px`,
              transformBox: 'view-box',
            }}
          >
            {rig.weapon}
          </motion.g>

          {/* Dynamic Combat FX Overlay: Attack Cleave Arc */}
          {state === 'attack' && (
            <motion.g
              initial={{ opacity: 0, scale: 0.72, x: 18 }}
              animate={{ opacity: [0, 1, 0.85, 0], scale: [0.78, 1.06, 1, 0.96], x: [14, -6, -10, -14] }}
              transition={{ duration: 0.46, times: [0, 0.22, 0.68, 1], ease: 'easeOut' }}
              style={{ originX: '54px', originY: '116px', transformBox: 'view-box' }}
            >
              <path
                d="M 86 34 C 24 58, 2 132, 54 202 C 22 138, 38 78, 96 48 Z"
                fill={`url(#${uid}-slash)`}
              />
              <path
                d="M 80 40 C 26 66, 10 132, 50 194"
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <polygon points="10,94 26,88 20,100" fill={palette.glowHot} />
              <polygon points="16,148 32,144 24,156" fill="#FFFFFF" />
            </motion.g>
          )}

          {/* Dynamic Combat FX Overlay: Roar Shockwave Surge */}
          {state === 'roar' && (
            <motion.g
              initial={{ opacity: 0, scale: 0.75 }}
              animate={{ opacity: [0, 0.95, 0.55], scale: [0.8, 1.16, 1.24] }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              style={{ originX: '122px', originY: '108px', transformBox: 'view-box' }}
            >
              <circle
                cx="122"
                cy="108"
                r="82"
                stroke={palette.glowHot}
                strokeWidth="2.8"
                strokeDasharray="22 12"
              />
              <circle cx="122" cy="108" r="64" stroke={palette.accent} strokeWidth="2" opacity="0.7" />
            </motion.g>
          )}

          {/* Dynamic Combat FX Overlay: Defeat Shatter & Final Boss Supernova */}
          {state === 'defeat' && (
            <motion.g
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 1, 0.95, 0], scale: [0.4, 1.15, 1.55, 1.9] }}
              transition={{ duration: isFinal ? 1.15 : 0.85, times: [0, 0.22, 0.65, 1], ease: 'easeOut' }}
              style={{ originX: '120px', originY: '116px', transformBox: 'view-box' }}
            >
              {/* Core flash burst */}
              <circle
                cx="120"
                cy="116"
                r={isFinal ? 54 : 38}
                fill={isFinal ? '#FEF08A' : palette.glowHot}
                opacity="0.85"
              />
              {/* Expanding fracture shockwave ring */}
              <circle
                cx="120"
                cy="116"
                r="74"
                fill="none"
                stroke={isFinal ? '#FBBF24' : palette.accent}
                strokeWidth={isFinal ? 5 : 3.5}
              />
              {isFinal && (
                <>
                  {/* Outer golden supernova ring + radiating light rays for Final Boss */}
                  <circle
                    cx="120"
                    cy="116"
                    r="98"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3.5"
                    strokeDasharray="16 10"
                  />
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                    <polygon
                      key={deg}
                      points="116,116 124,116 120,18"
                      fill="#FEF08A"
                      opacity="0.72"
                      transform={`rotate(${deg} 120 116)`}
                    />
                  ))}
                </>
              )}
              {/* Flying crystalline shatter shards */}
              <polygon points="62,62 78,52 74,74" fill={isFinal ? '#FDE047' : palette.glowHot} />
              <polygon points="178,66 194,80 170,84" fill="#FFFFFF" />
              <polygon points="56,162 76,154 68,176" fill={palette.accent} />
              <polygon points="176,158 196,168 172,178" fill={isFinal ? '#F59E0B' : palette.rim} />
            </motion.g>
          )}

          {/* Dynamic Combat FX Overlay: Hit Impact Star-Flash */}
          {state === 'hit' && (
            <motion.g
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0.35, 0.75, 0], scale: [0.65, 1.18, 0.95, 1.08, 0.9] }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              style={{ originX: '112px', originY: '112px', transformBox: 'view-box' }}
            >
              <polygon
                points="112,56 120,98 164,112 120,124 112,168 102,124 58,112 102,98"
                fill="#FFFFFF"
                opacity="0.92"
              />
              <polygon
                points="112,72 117,102 148,112 117,120 112,150 106,120 76,112 106,102"
                fill="#FEF08A"
              />
            </motion.g>
          )}
        </svg>
      </motion.div>
    </div>
  );
});
