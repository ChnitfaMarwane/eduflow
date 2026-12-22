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
  play: 'bg-[#58CC02] text-white border-b-4 border-[#46A302] hover:brightness-105',
  reward: 'bg-[#FFC800] text-amber-950 border-b-4 border-[#D99B00] hover:brightness-105',
  nav: 'bg-[#1CB0F6] text-white border-b-4 border-[#1899D6] hover:brightness-105',
  guild: 'bg-[#7C3AED] text-white border-b-4 border-[#5B21B6] hover:brightness-105',
  danger: 'bg-[#FF4B4B] text-white border-b-4 border-[#D93636] hover:brightness-105',
  ghost: 'bg-white text-slate-700 border-2 border-slate-200 border-b-4 border-b-slate-300 hover:bg-slate-50',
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
      {children}
    </button>
  );
}
