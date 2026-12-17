import type { HTMLAttributes, ReactNode } from 'react';
import { useThemeMode } from '../../context/ThemeModeContext';

export type GameCardVariant = 'default' | 'quest' | 'parchment' | 'command';

interface GameCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: GameCardVariant;
  children: ReactNode;
}

const GAME_CARD_STYLES: Record<GameCardVariant, string> = {
  default:
    'rounded-3xl border-2 border-sky-200/90 bg-[#FFFDF8] shadow-[0_5px_0_rgba(148,163,184,0.32)]',
  quest:
    'rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-[#FFFDF5] to-[#FEF9E7] shadow-[0_5px_0_rgba(217,119,6,0.22)]',
  parchment:
    'rounded-3xl border-2 border-amber-200/90 bg-[#FFFDF7] shadow-[0_6px_0_rgba(180,142,84,0.22)]',
  command:
    'rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-[#FFFFFF] to-[#F5F3FF] shadow-[0_5px_0_rgba(99,102,241,0.22)]',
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
