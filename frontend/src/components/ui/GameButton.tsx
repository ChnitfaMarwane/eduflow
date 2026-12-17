import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useThemeMode } from '../../context/ThemeModeContext';

export type GameButtonVariant = 'play' | 'reward' | 'nav' | 'guild' | 'danger' | 'ghost';
export type GameButtonSize = 'sm' | 'md' | 'lg';

interface GameButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
  size?: GameButtonSize;
  children: ReactNode;
}

const SIZE_CLASSES: Record<GameButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3 text-base',
};

const GAME_VARIANTS: Record<GameButtonVariant, string> = {
  play: 'bg-gradient-to-b from-emerald-400 to-emerald-500 text-white border-b-4 border-emerald-700 hover:brightness-105 shadow-md shadow-emerald-600/20',
  reward: 'bg-gradient-to-b from-amber-400 to-amber-500 text-amber-950 border-b-4 border-amber-700 hover:brightness-105 shadow-md shadow-amber-600/20',
  nav: 'bg-gradient-to-b from-sky-400 to-blue-600 text-white border-b-4 border-blue-800 hover:brightness-105 shadow-md shadow-blue-600/20',
  guild: 'bg-gradient-to-b from-violet-500 to-indigo-600 text-white border-b-4 border-indigo-800 hover:brightness-105 shadow-md shadow-indigo-600/20',
  danger: 'bg-gradient-to-b from-rose-400 to-rose-600 text-white border-b-4 border-rose-800 hover:brightness-105 shadow-md shadow-rose-600/20',
  ghost: 'bg-white text-slate-700 border-2 border-sky-200 border-b-4 border-b-sky-300 hover:bg-sky-50',
};

const CLASSIC_VARIANTS: Record<GameButtonVariant, string> = {
  play: 'bg-[#0056D2] text-white hover:bg-[#0041A3] border border-transparent',
  reward: 'bg-[#0056D2] text-white hover:bg-[#0041A3] border border-transparent',
  nav: 'bg-[#0056D2] text-white hover:bg-[#0041A3] border border-transparent',
  guild: 'bg-slate-900 text-white hover:bg-slate-800 border border-transparent',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 border border-transparent',
  ghost: 'bg-white text-slate-700 border border-[#E2E8F0] hover:bg-slate-50',
};

export function GameButton({
  variant = 'nav',
  size = 'md',
  className = '',
  children,
  ...rest
}: GameButtonProps) {
  const { isGameSkin } = useThemeMode();

  const base = isGameSkin
    ? `relative inline-flex items-center justify-center gap-2 rounded-2xl font-display font-bold tracking-wide transition-all duration-100 active:translate-y-1 active:border-b-0 disabled:opacity-50 disabled:pointer-events-none ${SIZE_CLASSES[size]} ${GAME_VARIANTS[variant]}`
    : `inline-flex items-center justify-center gap-2 rounded-lg font-sans font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none ${SIZE_CLASSES[size]} ${CLASSIC_VARIANTS[variant]}`;

  return (
    <button className={`${base} ${className}`} {...rest}>
      {isGameSkin && variant !== 'ghost' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-1 h-1.5 rounded-full bg-white/30"
        />
      )}
      {children}
    </button>
  );
}
