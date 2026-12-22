import type { HTMLAttributes, ReactNode } from 'react';
import { useThemeMode } from '../../context/ThemeModeContext';

export type GameCardVariant = 'default' | 'quest' | 'parchment' | 'command';

interface GameCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: GameCardVariant;
  children: ReactNode;
}

const GAME_CARD_STYLES: Record<GameCardVariant, string> = {
  default:
    'rounded-3xl border-2 border-slate-200 bg-white shadow-[0_4px_0_#CBD5E1]',
  quest:
    'rounded-3xl border-2 border-amber-300/90 bg-white shadow-[0_4px_0_rgba(245,158,11,0.35)]',
  parchment:
    'rounded-3xl border-2 border-slate-200 bg-white shadow-[0_4px_0_#CBD5E1]',
  command:
    'rounded-3xl border-2 border-indigo-200 bg-white shadow-[0_4px_0_rgba(99,102,241,0.28)]',
};

export function GameCard({
  variant = 'default',
  className = '',
  children,
  ...rest
}: GameCardProps) {
  const { isGameSkin } = useThemeMode();

  const surface = isGameSkin
    ? GAME_CARD_STYLES[variant]
    : 'rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]';

  return (
    <div className={`${surface} ${className}`} {...rest}>
      {children}
    </div>
  );
}
